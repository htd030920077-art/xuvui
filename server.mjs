import { LAY_INTERVAL, eggsPerBatch, UPGRADE_PRICES, MAX_LEVEL, MAX_CAPACITY, nextExpansionPrice } from './public/farm-rules.js';
import { verifyFirebaseGoogleToken } from './firebase-token.mjs';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DATABASE_PATH || resolve(root, 'data/farm.sqlite');
mkdirSync(dirname(resolve(dbPath)), { recursive: true });
const db = new DatabaseSync(dbPath);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, display_name TEXT NOT NULL, password TEXT NOT NULL, salt TEXT NOT NULL, coins INTEGER NOT NULL DEFAULT 0 CHECK(coins>=0), eggs INTEGER NOT NULL DEFAULT 0 CHECK(eggs>=0), nests INTEGER NOT NULL DEFAULT 1, referrer INTEGER REFERENCES users(id), created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS chickens(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), last_laid INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS chickens_user ON chickens(user_id);
CREATE TABLE IF NOT EXISTS google_accounts(firebase_uid TEXT PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id), email TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), kind TEXT NOT NULL, coins INTEGER NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS withdrawals(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), amount INTEGER NOT NULL, coins INTEGER NOT NULL, bank TEXT NOT NULL, account TEXT NOT NULL, holder TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', reference TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
`);
// Preserve previous balances and banked eggs when upgrading existing SQLite files.
db.exec('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY)');
if (!db.prepare('SELECT name FROM migrations WHERE name=?').get('farm-levels-v2')) {
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const [table, name, definition] of [
      ['chickens','level','INTEGER NOT NULL DEFAULT 0'],
      ['chickens','pending_eggs','INTEGER NOT NULL DEFAULT 0'],
      ['users','capacity','INTEGER NOT NULL DEFAULT 1'],
      ['users','next_expansion_cost','INTEGER NOT NULL DEFAULT 1000']
    ]) if (!db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    db.exec(`UPDATE chickens SET pending_eggs=pending_eggs+COALESCE((SELECT eggs FROM users WHERE id=chickens.user_id),0) WHERE id IN (SELECT MIN(id) FROM chickens GROUP BY user_id);
      UPDATE users SET eggs=0,capacity=MAX(capacity,nests);
      INSERT INTO migrations VALUES('farm-levels-v2'); COMMIT;`);
  } catch (error) { db.exec('ROLLBACK'); throw error; }
}
const banks = JSON.parse(readFileSync(resolve(root, 'public/banks.json'), 'utf8'));
const HOUR = LAY_INTERVAL;
const MIN = Number(process.env.MIN_WITHDRAW_VND || 2000);
if (!Number.isSafeInteger(MIN) || MIN < 2000 || MIN % 2000 !== 0 || MIN > 100000000) throw new Error('MIN_WITHDRAW_VND không hợp lệ');
const adminToken = process.env.ADMIN_TOKEN || '';
const withdrawalsEnabled = process.env.WITHDRAWALS_ENABLED === '1' && adminToken.length >= 32;
const hash = v => createHash('sha256').update(v).digest('hex');
const run = (sql, ...args) => db.prepare(sql).run(...args);
const get = (sql, ...args) => db.prepare(sql).get(...args);
const all = (sql, ...args) => db.prepare(sql).all(...args);
function fail(message, status = 400) { throw Object.assign(new Error(message), { status }); }
function tx(fn) { db.exec('BEGIN IMMEDIATE'); try { const result = fn(); db.exec('COMMIT'); return result; } catch (e) { db.exec('ROLLBACK'); throw e; } }
function ledger(id, kind, coins, note, now = Date.now()) { run('INSERT INTO ledger(user_id,kind,coins,note,created_at) VALUES(?,?,?,?,?)', id, kind, coins, note, now); }
function settle(id, now = Date.now()) {
  for (const chicken of all('SELECT * FROM chickens WHERE user_id=?', id)) {
    const hours = Math.max(0, Math.floor((now - chicken.last_laid) / HOUR));
    if (hours) run('UPDATE chickens SET last_laid=?,pending_eggs=pending_eggs+? WHERE id=?', chicken.last_laid + hours * HOUR, hours * eggsPerBatch(chicken.level), chicken.id);
  }
}
function state(id) {
  return tx(() => {
    settle(id);
    const u = get('SELECT u.id,u.username,u.display_name,u.coins,u.eggs,u.nests,u.created_at,u.capacity,u.next_expansion_cost,g.email FROM users u LEFT JOIN google_accounts g ON g.user_id=u.id WHERE u.id=?', id);
    const chickens = all('SELECT id,last_laid,level,pending_eggs FROM chickens WHERE user_id=? ORDER BY id', id).map(c => ({...c, eggsPerBatch:eggsPerBatch(c.level)}));
    u.eggs = chickens.reduce((total,c) => total+c.pending_eggs,0);
    return { user: u, chickens, ledger: all('SELECT kind,coins,note,created_at FROM ledger WHERE user_id=? ORDER BY id DESC LIMIT 30', id), withdrawals: all('SELECT id,amount,bank,account,holder,status,reference,created_at FROM withdrawals WHERE user_id=? ORDER BY id DESC LIMIT 30', id), friends: all('SELECT display_name,created_at FROM users WHERE referrer=? ORDER BY id DESC LIMIT 50', id), friendCount: get('SELECT count(*) AS n FROM users WHERE referrer=?', id).n, serverTime: Date.now(), config: { baseEggs:3, layInterval:HOUR, upgradePrices:UPGRADE_PRICES, maxLevel:MAX_LEVEL, maxCapacity:MAX_CAPACITY, eggCoins: 2, chickenCoins: 100, nestCoins: 500, coinsPerVnd: 10, minWithdraw: MIN, withdrawStep: 2000, withdrawalsEnabled } };
  });
}
const attempts = new Map();
function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  let a = attempts.get(key);
  if (!a || a.until < now) { a = { n: 0, until: now + windowMs }; attempts.set(key, a); }
  if (++a.n > limit) fail('Bạn thao tác quá nhanh. Vui lòng thử lại sau.', 429);
}
setInterval(() => { const now = Date.now(); for (const [key,a] of attempts) if (a.until < now) attempts.delete(key); run('DELETE FROM sessions WHERE expires < ?', now); }, 60000).unref();
function authenticate(req) {
  const token = /(?:^|;\s*)xv_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  const s = token && get('SELECT user_id FROM sessions WHERE token=? AND expires>?', hash(token), Date.now());
  if (!s) fail('Vui lòng đăng nhập để tiếp tục.', 401);
  return s.user_id;
}
function safeEqual(a, b) { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x,y); }
function checkAdmin(req) {
  if (adminToken.length < 32 || !safeEqual(req.headers.authorization || '', `Bearer ${adminToken}`)) fail('Không có quyền quản trị.', 403);
}
function textInput(v, min, max, name) { if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max || /[\x00-\x1f]/.test(v)) fail(`${name} không hợp lệ.`); return v.trim(); }
async function body(req) { let value = ''; for await (const part of req) { value += part; if (Buffer.byteLength(value) > 8192) fail('Dữ liệu quá lớn.', 413); } try { return JSON.parse(value || '{}'); } catch { fail('Dữ liệu không hợp lệ.'); } }
function issueSession(id) {
  const token = randomBytes(32).toString('hex');
  run('INSERT INTO sessions VALUES(?,?,?)',hash(token),id,Date.now()+30*86400000);
  return `xv_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.COOKIE_SECURE === '1' ? '; Secure' : ''}`;
}
const staticFiles = { '/': ['index.html','text/html; charset=utf-8'], '/index.html': ['index.html','text/html; charset=utf-8'], '/farm.svg': ['public/farm.svg','image/svg+xml'], '/banks.json': ['public/banks.json','application/json; charset=utf-8'], '/style.css': ['public/style.css','text/css; charset=utf-8'], '/app.js': ['public/app.js','text/javascript; charset=utf-8'], '/admin': ['public/admin.html','text/html; charset=utf-8'], '/admin.js': ['public/admin.js','text/javascript; charset=utf-8'] };
for (const asset of ['style.css', 'app.js', 'farm.svg', 'banks.json']) staticFiles[`/public/${asset}`] = staticFiles[`/${asset}`];
for (const asset of ['google-auth.js', 'firebase-config.js', 'farm-rules.js', 'firestore-farm.js', 'farm-scene.js', 'admin-firebase.js', 'setup-firestore.js', 'ad-config.js', 'advertising.js','mine-core.js','mine-store.js','mine.js','mine-art.js','mine-world.js']) staticFiles[`/public/${asset}`] = [`public/${asset}`, 'text/javascript; charset=utf-8'];
staticFiles['/public/mine.svg']=['public/mine.svg','image/svg+xml'];
staticFiles['/firestore.rules'] = ['firestore.rules','text/plain; charset=utf-8'];
staticFiles['/public/setup-firestore.html'] = ['public/setup-firestore.html','text/html; charset=utf-8'];
staticFiles['/public/admin-firebase.html'] = ['public/admin-firebase.html','text/html; charset=utf-8'];
const server = http.createServer(async (req, res) => {
  const headers = { 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'same-origin', 'X-Frame-Options':'DENY', 'Cache-Control':'no-store', 'Content-Security-Policy': "default-src 'self'; script-src 'self' https://www.gstatic.com https://apis.google.com; style-src 'self'; img-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://firestore.googleapis.com https://xuvui-9175f.firebaseapp.com; frame-src https://xuvui-9175f.firebaseapp.com https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };
  const send = (status, data, extra = {}) => { res.writeHead(status, { ...headers, 'Content-Type':'application/json; charset=utf-8', ...extra }); res.end(JSON.stringify(data)); };
  try {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) {
      if (!['GET','HEAD'].includes(req.method)) return send(405,{error:'Phương thức không hợp lệ.'});
      const file = staticFiles[url.pathname];
      if (!file) return send(404,{error:'Không tìm thấy trang.'});
      res.writeHead(200,{...headers, 'Content-Type':file[1]}); return res.end(req.method === 'HEAD' ? undefined : readFileSync(resolve(root,file[0])));
    }
    rateLimit(`api:${req.socket.remoteAddress}`, 300, 60000);
    if (req.method === 'POST') {
      if (req.headers['sec-fetch-site'] === 'cross-site') fail('Yêu cầu không hợp lệ.',403);
      if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) fail('Yêu cầu không hợp lệ.',403);
      if (!(req.headers['content-type'] || '').startsWith('application/json')) fail('Yêu cầu JSON.',415);
    }
    if (req.method === 'POST' && url.pathname === '/api/google') {
      rateLimit(`auth:${req.socket.remoteAddress}`,20,15*60000);
      const b = await body(req);
      const identity = await verifyFirebaseGoogleToken(b.idToken, process.env.FIREBASE_PROJECT_ID || 'xuvui-9175f');
      const id = tx(() => {
        const existing = get('SELECT user_id FROM google_accounts WHERE firebase_uid=?',identity.uid);
        if (existing) { run('UPDATE google_accounts SET email=? WHERE firebase_uid=?',identity.email,identity.uid); return existing.user_id; }
        const now = Date.now(), salt = randomBytes(16).toString('hex');
        const referrer = Number.isSafeInteger(Number(b.referrer)) ? get('SELECT id FROM users WHERE id=?',Number(b.referrer))?.id : null;
        // Namespace cannot be registered using the legacy username form.
        const username = `google:${hash(identity.uid)}`;
        const r = run('INSERT INTO users(username,display_name,password,salt,referrer,created_at) VALUES(?,?,?,?,?,?)', username, identity.name || 'Nhà nông Google', randomBytes(64).toString('hex'), salt, referrer || null, now);
        const userId = Number(r.lastInsertRowid);
        run('INSERT INTO google_accounts(firebase_uid,user_id,email) VALUES(?,?,?)',identity.uid,userId,identity.email);
        run('INSERT INTO chickens(user_id,last_laid) VALUES(?,?)',userId,now);
        ledger(userId,'gift',0,'Quà chào mừng: 1 gà mái và 1 ổ đẻ',now);
        return userId;
      });
      return send(200,state(id),{'Set-Cookie':issueSession(id)});
    }
    if (req.method === 'POST' && ['/api/register','/api/login'].includes(url.pathname)) {
      rateLimit(`auth:${req.socket.remoteAddress}`,20,15*60000);
      const b = await body(req);
      const username = textInput(b.username,3,32,'Tên đăng nhập').toLowerCase();
      if (!/^[a-z0-9_]+$/.test(username)) fail('Tên đăng nhập chỉ gồm chữ không dấu, số và dấu gạch dưới.');
      if (typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 128) fail('Mật khẩu cần từ 8 đến 128 ký tự.');
      let id;
      if (url.pathname === '/api/register') {
        const name = textInput(b.name,2,40,'Tên hiển thị');
        id = tx(() => {
          if (get('SELECT id FROM users WHERE username=?',username)) fail('Tên đăng nhập đã được sử dụng.');
          const referrer = Number.isSafeInteger(Number(b.referrer)) ? get('SELECT id FROM users WHERE id=?',Number(b.referrer))?.id : null;
          const salt = randomBytes(16).toString('hex'), now = Date.now();
          const r = run('INSERT INTO users(username,display_name,password,salt,referrer,created_at) VALUES(?,?,?,?,?,?)',username,name,scryptSync(b.password,salt,64).toString('hex'),salt,referrer || null,now);
          const newId = Number(r.lastInsertRowid);
          run('INSERT INTO chickens(user_id,last_laid) VALUES(?,?)',newId,now);
          ledger(newId,'gift',0,'Quà chào mừng: 1 gà mái và 1 ổ đẻ',now);
          return newId;
        });
      } else {
        const u = get('SELECT * FROM users WHERE username=?',username);
        const derived = scryptSync(b.password,u?.salt || 'invalid-user-salt',64).toString('hex');
        if (!u || !safeEqual(derived,u.password)) fail('Tên đăng nhập hoặc mật khẩu chưa đúng.',401);
        id = u.id;
      }
      return send(200,state(id),{'Set-Cookie':issueSession(id)});
    }
    if (url.pathname.startsWith('/api/admin/')) {
      checkAdmin(req);
      if (url.pathname === '/api/admin/withdrawals' && req.method === 'GET') return send(200,{withdrawals:all('SELECT w.*,u.username FROM withdrawals w JOIN users u ON u.id=w.user_id ORDER BY w.id DESC LIMIT 200')});
      if (url.pathname === '/api/admin/review' && req.method === 'POST') {
        const b = await body(req);
        if (!['paid','rejected'].includes(b.status)) fail('Trạng thái không hợp lệ.');
        const reference = textInput(b.reference,3,120,'Mã giao dịch / lý do');
        tx(() => {
          const w = get('SELECT * FROM withdrawals WHERE id=?', Number(b.id));
          if (!w || w.status !== 'pending') fail('Lệnh không tồn tại hoặc đã được xử lý.',409);
          run('UPDATE withdrawals SET status=?,reference=?,updated_at=? WHERE id=?',b.status,reference,Date.now(),w.id);
          if (b.status === 'rejected') { run('UPDATE users SET coins=coins+? WHERE id=?',w.coins,w.user_id); ledger(w.user_id,'refund',w.coins,`Hoàn xu lệnh #${w.id}: ${reference}`); }
          else ledger(w.user_id,'paid',0,`Đã chi trả lệnh #${w.id} · ${reference}`);
        });
        return send(200,{ok:true});
      }
      return send(404,{error:'Không tìm thấy API.'});
    }
    const id = authenticate(req);
    if (req.method === 'GET' && url.pathname === '/api/state') return send(200,state(id));
    if (req.method !== 'POST') return send(404,{error:'Không tìm thấy API.'});
    const b = await body(req);
    if (url.pathname === '/api/logout') {
      const token = /xv_session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
      if (token) run('DELETE FROM sessions WHERE token=?',hash(token));
      return send(200,{ok:true},{'Set-Cookie':'xv_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'});
    }
    if (url.pathname === '/api/collect') tx(() => {
      settle(id); const eggs = get('SELECT COALESCE(SUM(pending_eggs),0) AS n FROM chickens WHERE user_id=?',id).n;
      if (!eggs) fail('Gà chưa đẻ trứng. Hãy quay lại khi đủ 1 giờ nhé!');
      run('UPDATE users SET coins=coins+? WHERE id=?',eggs*2,id);
      run('UPDATE chickens SET pending_eggs=0 WHERE user_id=?',id);
      ledger(id,'collect',eggs*2,`Thu hoạch ${eggs} trứng × 2 xu`);
    });
    else if (url.pathname === '/api/buy') tx(() => {
      if (!['chicken','nest'].includes(b.item)) fail('Vật phẩm không hợp lệ.');
      settle(id); const u = get('SELECT * FROM users WHERE id=?',id), price = b.item === 'chicken' ? 100 : 500;
      if (u.coins < price) fail('Bạn chưa đủ xu. Hãy thu hoạch thêm trứng nhé!');
      if (b.item === 'chicken') {
        const count = get('SELECT count(*) AS n FROM chickens WHERE user_id=?',id).n;
        if (count >= u.nests) fail('Mỗi gà cần 1 ổ đẻ. Hãy mua thêm ổ trước.');
        run('INSERT INTO chickens(user_id,last_laid) VALUES(?,?)',id,Date.now());
      } else { if (u.nests >= u.capacity) fail('Hãy mở rộng nông trại trước khi mua thêm ổ.'); if (u.nests >= 100) fail('Nông trại đã đạt tối đa 100 ổ.'); run('UPDATE users SET nests=nests+1 WHERE id=?',id); }
      run('UPDATE users SET coins=coins-? WHERE id=?',price,id);
      ledger(id,'purchase',-price,b.item === 'chicken' ? 'Mua 1 gà mái' : 'Mua 1 ổ đẻ');
    });
    else if (url.pathname === '/api/upgrade') tx(() => {
      if (!Number.isSafeInteger(b.chickenId)) fail('Vui lòng chọn gà cần nâng cấp.');
      settle(id);
      const chicken = get('SELECT * FROM chickens WHERE user_id=? AND id=?',id,b.chickenId);
      if (!chicken) fail('Không tìm thấy gà của bạn.',404);
      if (chicken.level >= MAX_LEVEL) fail('Gà đã đạt cấp tối đa 5.');
      const price = UPGRADE_PRICES[chicken.level];
      const u = get('SELECT coins FROM users WHERE id=?',id);
      if (u.coins < price) fail('Bạn chưa đủ xu để nâng cấp gà này.');
      run('UPDATE users SET coins=coins-? WHERE id=?',price,id);
      run('UPDATE chickens SET level=level+1 WHERE id=?',chicken.id);
      ledger(id,'upgrade',-price,`Nâng gà #${chicken.id} lên cấp ${chicken.level+1}`);
    });
    else if (url.pathname === '/api/expand') tx(() => {
      const u = get('SELECT * FROM users WHERE id=?',id);
      if (u.capacity >= MAX_CAPACITY) fail('Nông trại đã đạt tối đa 100 chỗ.');
      const nextPrice = nextExpansionPrice(u.next_expansion_cost);
      if (u.coins < u.next_expansion_cost) fail('Bạn chưa đủ xu để mở rộng nông trại.');
      run('UPDATE users SET coins=coins-?,capacity=capacity+1,next_expansion_cost=? WHERE id=?',u.next_expansion_cost,nextPrice,id);
      ledger(id,'expand',-u.next_expansion_cost,`Mở rộng: thêm 1 chỗ đặt ổ (tổng ${u.capacity+1} chỗ)`);
    });
    else if (url.pathname === '/api/withdraw') {
      if (!withdrawalsEnabled) fail('Cổng rút tiền chưa mở. Chủ trang đang thiết lập phương thức chi trả.',503);
      const amount = Number(b.amount);
      if (!Number.isSafeInteger(amount) || amount < MIN || amount % 2000 !== 0 || amount > 100000000) fail(`Số tiền rút tối thiểu ${MIN.toLocaleString('vi-VN')}đ và phải là bội số của 2.000đ.`);
      const selectedBank = banks.find(bank => bank.code === b.bank);
      if (!selectedBank) fail('Vui lòng chọn ngân hàng trong danh sách.');
      const bank = selectedBank.shortName, account = textInput(b.account,6,30,'Số tài khoản'), holder = textInput(b.holder,2,60,'Tên người nhận');
      if (!/^[0-9]+$/.test(account)) fail('Số tài khoản chỉ gồm chữ số.');
      tx(() => {
        const u = get('SELECT coins FROM users WHERE id=?',id), coins = amount*10;
        if (u.coins < coins) fail('Số dư xu không đủ.');
        if (get("SELECT id FROM withdrawals WHERE user_id=? AND status='pending'",id)) fail('Bạn đang có lệnh chờ duyệt. Vui lòng đợi xử lý.');
        run('UPDATE users SET coins=coins-? WHERE id=?',coins,id);
        const now = Date.now();
        const w = run('INSERT INTO withdrawals(user_id,amount,coins,bank,account,holder,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',id,amount,coins,bank,account,holder,now,now);
        ledger(id,'withdraw',-coins,`Tạm giữ xu cho lệnh rút #${w.lastInsertRowid}`);
      });
    }
    else return send(404,{error:'Không tìm thấy API.'});
    send(200,state(id));
  } catch (e) { if (!e.status) console.error(e); send(e.status || 500,{error:e.status ? e.message : 'Máy chủ gặp lỗi. Vui lòng thử lại.'}); }
});
server.listen(Number(process.env.PORT || 3000),process.env.HOST || '0.0.0.0',() => console.log(`Xu Vui running on port ${server.address().port}`));
