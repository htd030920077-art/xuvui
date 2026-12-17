// Run in the owner's Google Cloud Shell. Only the default Firestore rules are targeted.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const project = 'projects/xuvui-9175f';
const release = project + '/releases/cloud.firestore';
const endpoint = 'https://firebaserules.googleapis.com/v1/';
const content = readFileSync(new URL('firestore.rules', import.meta.url), 'utf8');
const source = { files: [{ name: 'firestore.rules', content }] };

function cloudShell() {
  // The access token stays in memory and is sent only to Google's Rules API.
  const token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8' }).trim();
  if (!token) throw Error('Chưa đăng nhập Google Cloud Shell.');
  return async (method, path, data) => {
    const result = await fetch(endpoint + path, {
      method,
      redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: data && JSON.stringify(data),
      signal: AbortSignal.timeout(45000),
    });
    if (result.status === 404 && path === release && method === 'GET') return null;
    const body = await result.json();
    if (!result.ok) {
      const tip = [401, 403].includes(result.status)
        ? 'Kiểm tra tài khoản quản trị Firebase và quyền đăng Rules của dự án xuvui-9175f. '
        : '';
      throw Error(tip + (body.error?.message || 'HTTP ' + result.status));
    }
    return body;
  };
}

function checkName(name) {
  if (!/^projects\/(xuvui-9175f|655275789249)\/rulesets\/[a-zA-Z0-9_-]+$/.test(name))
    throw Error('Không xác định được phiên bản Rules của Xu Vui.');
  return name;
}

export async function publish(api, write, log = console.log) {
  if (!content.startsWith("rules_version = '2';\n// XU VUI V10") ||
      !content.trimEnd().endsWith('// XU VUI V10 END')) throw Error('Tệp Rules V10 không đầy đủ.');
  const current = await api('GET', release);
  if (current) {
    const old = await api('GET', checkName(current.rulesetName));
    if (!old.source?.files?.length) throw Error('Không đọc được bản cũ để sao lưu.');
    if (old.source.files.length === 1 && old.source.files[0].content === content) {
      log('Xu Vui V10 đã được đăng trước đó.');
      return;
    }
    log('Đã lưu Rules cũ tại ' + write(old));
  }
  const result = await api('POST', project + ':test', { source });
  const errors = (result.issues || []).filter(i => i.severity === 'ERROR');
  if (errors.length)
    throw Error(errors.map(i => 'Dòng ' + i.sourcePosition?.line + ' — ' + i.description).join('\n'));
  const created = await api('POST', project + '/rulesets', { source });
  const rulesetName = checkName(created.name);
  const latest = await api('GET', release);
  if (latest?.rulesetName !== current?.rulesetName)
    throw Error('Đã có người cập nhật Rules trong lúc kiểm tra. Chưa thay bản đang dùng.');
  const update = { name: release, rulesetName };
  if (current) await api('PATCH', release, { release: update });
  else await api('POST', project + '/releases', update);
  const active = await api('GET', release);
  if (active?.rulesetName !== rulesetName)
    throw Error('Chưa xác nhận được phiên bản đang dùng. Kiểm tra lại tab Rules.');
  const verified = await api('GET', rulesetName);
  if (verified.source?.files?.[0]?.content !== content)
    throw Error('Nội dung trên Firebase chưa khớp với tệp V10. Kiểm tra lại tab Rules.');
  log('Đã đăng và kiểm tra Xu Vui V10 trên xuvui-9175f (default).');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv[2] !== 'publish') {
    console.log('Dùng node rules.mjs publish để thay toàn bộ Firestore Rules trên xuvui-9175f (default).');
  } else {
    try {
      console.log('Đang kiểm tra quyền Google Cloud và Rules của xuvui-9175f (default)…');
      const { writeFileSync } = await import('node:fs');
      const { homedir } = await import('node:os');
      await publish(cloudShell(), old => {
        const path = resolve(homedir(), 'xu-vui-rules-' + Date.now() + '.json');
        writeFileSync(path, JSON.stringify(old, null, 2), { flag: 'wx', mode: 0o600 });
        return path;
      });
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
