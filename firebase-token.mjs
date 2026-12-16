import { createPublicKey, verify } from 'node:crypto';
const CERT_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let cachedKeys = [], expiresAt = 0, pendingKeys;
async function getKeys() {
  if (Date.now() < expiresAt && cachedKeys.length) return cachedKeys;
  if (!pendingKeys) pendingKeys = (async () => {
    const response = await fetch(CERT_URL, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Cannot load Firebase public keys');
    const data = await response.json();
    if (!Array.isArray(data.keys) || !data.keys.length) throw new Error('Invalid Firebase public keys');
    cachedKeys = data.keys;
    const ttl = Math.min(21600, Number(/max-age=(\d+)/.exec(response.headers.get('cache-control') || '')?.[1] || 3600));
    expiresAt = Date.now() + ttl * 1000;
    return cachedKeys;
  })().finally(() => { pendingKeys = undefined; });
  return pendingKeys;
}

export async function verifyFirebaseGoogleToken(token, projectId, options = {}) {
  const invalid = () => Object.assign(new Error('Phiên Google không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.'), { status: 401 });
  let header, claims, parts;
  try {
    if (typeof token !== 'string' || token.length > 12000) throw invalid();
    parts = token.split('.');
    if (parts.length !== 3 || parts.some(part => !/^[a-zA-Z0-9_-]+$/.test(part))) throw invalid();
    header = JSON.parse(Buffer.from(parts[0], 'base64url'));
    claims = JSON.parse(Buffer.from(parts[1], 'base64url'));
    const now = Math.floor((options.now ?? Date.now()) / 1000);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !projectId ||
      claims.aud !== projectId || claims.iss !== `https://securetoken.google.com/${projectId}` ||
      typeof claims.sub !== 'string' || !claims.sub.length || claims.sub.length > 128 ||
      !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
      !Number.isSafeInteger(claims.iat) || claims.iat > now + 60 || claims.iat >= claims.exp ||
      !Number.isSafeInteger(claims.auth_time) || claims.auth_time > now + 60 ||
      claims.firebase?.sign_in_provider !== 'google.com' || claims.email_verified !== true ||
      typeof claims.email !== 'string' || !claims.email.includes('@') || claims.email.length > 320) throw invalid();
  } catch { throw invalid(); }
  let keys;
  try { keys = await (options.getKeys || getKeys)(); }
  catch { throw Object.assign(new Error('Chưa thể xác thực Google. Vui lòng thử lại sau.'), { status: 503 }); }
  try {
    const jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA' && (!key.alg || key.alg === 'RS256'));
    if (!jwk || !verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'))) throw invalid();
  } catch { throw invalid(); }
  return { uid: claims.sub, email: claims.email, name: typeof claims.name === 'string' ? claims.name.slice(0, 40) : 'Nhà nông Google' };
}
