import { generateKeyPairSync, sign, scryptSync } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const temp=mkdtempSync(join(tmpdir(),'xuvui-test-')), path=join(temp,'test.sqlite'), token='test-admin-token-with-at-least-32-characters';
const googleKeys=generateKeyPairSync('rsa',{modulusLength:2048});
writeFileSync(join(temp,'keys.json'),JSON.stringify({keys:[{...googleKeys.publicKey.export({format:'jwk'}),kid:'integration-key',alg:'RS256'}]}));
function googleToken(uid='integration-google-uid') {
  const now=Math.floor(Date.now()/1000);
  const claims={sub:uid,aud:'xuvui-9175f',iss:'https://securetoken.google.com/xuvui-9175f',iat:now-10,exp:now+3600,auth_time:now-10,email:'google@example.test',email_verified:true,name:'Nhà Nông Google',firebase:{sign_in_provider:'google.com'}};
  const parts=[{alg:'RS256',kid:'integration-key'},claims].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.');
  return `${parts}.${sign('RSA-SHA256',Buffer.from(parts),googleKeys.privateKey).toString('base64url')}`;
}
const legacy = new DatabaseSync(path);
legacy.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,username TEXT UNIQUE NOT NULL,display_name TEXT NOT NULL,password TEXT NOT NULL,salt TEXT NOT NULL,coins INTEGER NOT NULL DEFAULT 0,eggs INTEGER NOT NULL DEFAULT 0,nests INTEGER NOT NULL DEFAULT 1,referrer INTEGER REFERENCES users(id),created_at INTEGER NOT NULL);
CREATE TABLE chickens(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),last_laid INTEGER NOT NULL);`);
legacy.prepare('INSERT INTO users VALUES(1,?,?,?,?,1234,7,2,NULL,?)').run('legacy_user','Legacy',scryptSync('legacy-password','legacy-salt',64).toString('hex'),'legacy-salt',Date.now());
legacy.prepare('INSERT INTO chickens VALUES(1,1,?),(2,1,?)').run(Date.now(),Date.now());
legacy.close();
let server,base,db;
async function start(enabled='1') {
  server=spawn(process.execPath,['--import','./test/mock-firebase-keys.mjs','server.mjs'],{env:{...process.env,PORT:'0',FIREBASE_PROJECT_ID:'xuvui-9175f',XV_TEST_KEYS:join(temp,'keys.json'),DATABASE_PATH:path,ADMIN_TOKEN:token,WITHDRAWALS_ENABLED:enabled,MIN_WITHDRAW_VND:'2000'},stdio:['ignore','pipe','pipe']});
  await new Promise((resolve,reject)=>{let output='';const timeout=setTimeout(()=>reject(new Error('Server timed out')),10000);server.stdout.on('data',d=>{output+=d;const match=output.match(/port (\d+)/);if(match){base=`http://127.0.0.1:${match[1]}`;clearTimeout(timeout);resolve();}});server.on('exit',code=>{clearTimeout(timeout);reject(new Error(`Server exited ${code}`));});});
}
async function stop(){if(!server || server.exitCode!==null)return;await new Promise(resolve=>{server.once('exit',resolve);server.kill();});}
async function req(route,data,cookie='',admin=false){const r=await fetch(base+route,{method:data===undefined?'GET':'POST',headers:{...(data===undefined?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{}),...(admin?{Authorization:`Bearer ${token}`}:{})},body:data===undefined?undefined:JSON.stringify(data)});const body=await r.json();return {status:r.status,body,cookie:r.headers.get('set-cookie')?.split(';')[0]};}

test('server-authoritative farm, accounts, shop and withdrawals',async t=>{
  try {
    await start();db=new DatabaseSync(path);
    assert.equal((await req('/api/state')).status,401);
    await t.test('migration preserves existing coins, eggs, nests and capacity',async()=>{
      const result=await req('/api/login',{username:'legacy_user',password:'legacy-password'});
      assert.equal(result.status,200);assert.equal(result.body.user.coins,1234);assert.equal(result.body.user.eggs,7);assert.equal(result.body.user.nests,2);assert.equal(result.body.user.capacity,2);assert.equal(result.body.chickens[0].level,0);
    });
    await t.test('verified Google account, one welcome gift and no client-supplied identity',async()=>{
      assert.equal((await req('/api/google',{idToken:'forged',uid:'victim',email:'victim@example.test'})).status,401);
      const first=await req('/api/google',{idToken:googleToken(),uid:'not-the-signed-uid',coins:999999});
      assert.equal(first.status,200);assert.equal(first.body.user.email,'google@example.test');assert.equal(first.body.user.coins,0);assert.equal(first.body.chickens.length,1);
      const second=await req('/api/google',{idToken:googleToken()});assert.equal(second.status,200);assert.equal(second.body.user.id,first.body.user.id);assert.equal(second.body.chickens.length,1);assert.equal(second.body.ledger.filter(l=>l.kind==='gift').length,1);
      assert.equal((await req('/api/state',undefined,second.cookie)).status,200);
      await req('/api/logout',{},second.cookie);assert.equal((await req('/api/state',undefined,second.cookie)).status,401);
    });

    const registered=await req('/api/register',{username:'farmer',name:'Nhà Nông',password:'farm-password'});
    assert.equal(registered.status,200);const cookie=registered.cookie,id=registered.body.user.id;
    assert.equal(registered.body.user.coins,0);assert.equal(registered.body.user.nests,1);assert.equal(registered.body.chickens.length,1);
    assert.equal((await req('/api/register',{username:'farmer',name:'Trùng',password:'farm-password'})).status,400);
    assert.equal((await req('/api/login',{username:'farmer',password:'wrong-password'})).status,401);
    assert.equal((await req('/api/collect',{eggs:999999,coins:999999},cookie)).status,400);
    assert.equal((await req('/api/buy',{item:'chicken',price:0,coins:999999},cookie)).status,400);
    await t.test('full hours, offline accrual and no double collection',async()=>{
      db.prepare('UPDATE chickens SET last_laid=? WHERE user_id=?').run(Date.now()-2*3600000-1000,id);
      const s=await req('/api/state',undefined,cookie);assert.equal(s.body.user.eggs,6);assert.equal(s.body.user.coins,0);
      const results=await Promise.all([req('/api/collect',{},cookie),req('/api/collect',{},cookie)]);
      assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);assert.equal((await req('/api/state',undefined,cookie)).body.user.coins,12);
    });
    await t.test('nest capacity, fixed prices and new hen starts at purchase time',async()=>{
      db.prepare('UPDATE users SET coins=3000 WHERE id=?').run(id);
      assert.equal((await req('/api/buy',{item:'nest'},cookie)).status,400);
      const expanded=await req('/api/expand',{},cookie);assert.equal(expanded.body.user.capacity,2);assert.equal(expanded.body.user.coins,2000);assert.equal(expanded.body.user.next_expansion_cost,2500);
      assert.equal((await req('/api/buy',{item:'chicken'},cookie)).status,400);
      const nest=await req('/api/buy',{item:'nest'},cookie);assert.equal(nest.body.user.nests,2);assert.equal(nest.body.user.coins,1500);
      const chicken=await req('/api/buy',{item:'chicken',price:1},cookie);assert.equal(chicken.body.chickens.length,2);assert.equal(chicken.body.user.coins,1400);assert.equal(chicken.body.user.eggs,0);
      const newest=chicken.body.chickens.at(-1);assert.ok(Math.abs(newest.last_laid-Date.now())<5000);
      assert.equal((await req('/api/buy',{item:'gold'},cookie)).status,400);
    });
    await t.test('selected hen upgrades, fixed final price, old eggs preserved and no other owner access',async()=>{
      db.prepare('UPDATE users SET coins=1000000 WHERE id=?').run(id);
      const hens=(await req('/api/state',undefined,cookie)).body.chickens;
      db.prepare('UPDATE chickens SET last_laid=? WHERE id=?').run(Date.now()-2*3600000-1000,hens[0].id);
      let coins=1000000;
      for(const [i,price]of [3000,9000,27000,81000,405000].entries()){
        const result=await req('/api/upgrade',{chickenId:hens[0].id,price:0},cookie);coins-=price;
        assert.equal(result.status,200);assert.equal(result.body.user.coins,coins);assert.equal(result.body.chickens[0].level,i+1);assert.equal(result.body.chickens[0].eggsPerBatch,3*2**(i+1));assert.equal(result.body.chickens[0].pending_eggs,6);assert.equal(result.body.chickens[1].level,0);
      }
      assert.equal((await req('/api/upgrade',{chickenId:hens[0].id},cookie)).status,400);
      const foreign=db.prepare('SELECT id FROM chickens WHERE user_id!=? LIMIT 1').get(id).id;
      assert.equal((await req('/api/upgrade',{chickenId:foreign},cookie)).status,404);
      const collected=await req('/api/collect',{},cookie);assert.equal(collected.body.user.coins,coins+12);
    });
    await t.test('bank allowlist, minimum, multiples, pending lock and refund exactly once',async()=>{
      db.prepare('UPDATE users SET coins=100000 WHERE id=?').run(id);
      const b={amount:2000,bank:'VCB',account:'0123456789',holder:'NGUYEN VAN A'};
      for(const amount of [0,1999,2001,3000,-2000,2000.5]) assert.equal((await req('/api/withdraw',{...b,amount},cookie)).status,400);
      assert.equal((await req('/api/withdraw',{...b,bank:'fake-bank'},cookie)).status,400);
      const parallel=await Promise.all([req('/api/withdraw',b,cookie),req('/api/withdraw',b,cookie)]);assert.deepEqual(parallel.map(r=>r.status).sort(),[200,400]);
      const state=(await req('/api/state',undefined,cookie)).body;assert.equal(state.user.coins,80000);const w=state.withdrawals[0];assert.equal(w.bank,'Vietcombank');assert.equal(w.status,'pending');
      assert.equal((await req('/api/admin/withdrawals')).status,403);
      assert.equal((await req('/api/admin/review',{id:w.id,status:'rejected',reference:'Sai thông tin'},'',true)).status,200);
      assert.equal((await req('/api/state',undefined,cookie)).body.user.coins,100000);
      assert.equal((await req('/api/admin/review',{id:w.id,status:'rejected',reference:'Thử lại'},'',true)).status,409);
      assert.equal((await req('/api/state',undefined,cookie)).body.user.coins,100000);
      const next=await req('/api/withdraw',{...b,amount:4000},cookie);const paid=next.body.withdrawals[0];assert.equal(next.body.user.coins,60000);
      assert.equal((await req('/api/admin/review',{id:paid.id,status:'paid',reference:'BANK-TRANSFER-001'},'',true)).status,200);
      const after=(await req('/api/state',undefined,cookie)).body;assert.equal(after.withdrawals[0].status,'paid');assert.equal(after.user.coins,60000);
      db.prepare('UPDATE users SET coins=0 WHERE id=?').run(id);assert.equal((await req('/api/withdraw',b,cookie)).status,400);
    });
    await t.test('referrals, private data and logout',async()=>{
      const friend=await req('/api/register',{username:'friend',name:'Bạn Gà',password:'farm-password',referrer:id});assert.equal(friend.status,200);
      const s=(await req('/api/state',undefined,cookie)).body;assert.equal(s.friendCount,1);assert.equal(s.friends[0].display_name,'Bạn Gà');assert.equal(s.user.password,undefined);assert.equal(s.user.salt,undefined);
      for(const route of ['/data/farm.sqlite','/server.mjs','/admin-bimat-vcl.html','/.env','/public/../server.mjs'])assert.equal((await fetch(base+route)).status,404);
      const cross=await fetch(base+'/api/collect',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie,Origin:'https://attacker.invalid'},body:'{}'});assert.equal(cross.status,403);
      await req('/api/logout',{},cookie);assert.equal((await req('/api/state',undefined,cookie)).status,401);
    });
    await stop(); await start('0');
    await t.test('data persists across restarts; withdrawal disabled until configured',async()=>{
      const legacyLogin=await req('/api/login',{username:'legacy_user',password:'legacy-password'});assert.equal(legacyLogin.body.user.eggs,7);assert.equal(legacyLogin.body.user.coins,1234);
      const login=await req('/api/login',{username:'farmer',password:'farm-password'});assert.equal(login.status,200);assert.equal(login.body.chickens.length,2);assert.equal(login.body.config.withdrawalsEnabled,false);
      assert.equal((await req('/api/withdraw',{amount:2000,bank:'VCB',account:'0123456789',holder:'A B'},login.cookie)).status,503);
    });
  } finally {db?.close();await stop();rmSync(temp,{recursive:true,force:true});}
});
