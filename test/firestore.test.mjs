import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails } from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/firestore';
import { createFirestoreFarm } from '../public/firestore-farm.js';
const claims={email_verified:true,email:'farmer@example.test',firebase:{sign_in_provider:'google.com'}};
let env;
function user(uid){return {uid,email:`${uid}@example.test`,displayName:'Nhà Nông'};}
async function farm(uid){const db=env.authenticatedContext(uid,claims).firestore();return {db,api:await createFirestoreFarm(user(uid),{db,sdk})};}
async function seed(uid,update){await env.withSecurityRulesDisabled(async ctx=>{await sdk.updateDoc(sdk.doc(ctx.firestore(),'chickenFarms',uid),update);});}
async function forged(db,uid,kind,change,henId='0',cycles=0){const ref=sdk.doc(db,'chickenFarms',uid),before=(await sdk.getDoc(ref)).data(),event=sdk.doc(sdk.collection(ref,'events'));const n={...before,hens:Object.fromEntries(Object.entries(before.hens).map(([id,h])=>[id,{...h}])),updatedAt:sdk.serverTimestamp(),lastAction:{kind,henId,cycles,eventId:event.id,withdrawalId:''}};change(n,before);const batch=sdk.writeBatch(db);batch.set(ref,n);batch.set(event,{kind,coins:n.coins-before.coins,note:'Test proposal',createdAt:sdk.serverTimestamp()});return batch.commit();}

test('Firestore game rules enforce farm and wallet on the server',async t=>{
  env=await initializeTestEnvironment({projectId:'demo-xuvui',firestore:{host:'127.0.0.1',port:8787,rules:readFileSync('firestore.rules','utf8')}});
  try {
    await env.clearFirestore();
    const {api,db}=await farm('farmer-main');
    let state=await api.load();
    assert.equal(state.chickens.length,1);assert.equal(state.chickens[0].level,0);assert.equal(state.chickens[0].eggsPerBatch,3);assert.equal(state.user.coins,0);
    await api.load();assert.equal((await api.request('state')).ledger.length,1);
    await t.test('Google identity required, private balances and immutable history',async()=>{
      const anon=env.unauthenticatedContext().firestore(),other=env.authenticatedContext('someone-else',claims).firestore();
      await assertFails(sdk.getDoc(sdk.doc(anon,'chickenFarms','farmer-main')));
      await assertFails(sdk.getDoc(sdk.doc(other,'chickenFarms','farmer-main')));
      const password=env.authenticatedContext('password-user',{...claims,firebase:{sign_in_provider:'password'}}).firestore();
      const bad=await createFirestoreFarm(user('password-user'),{db:password,sdk});await assert.rejects(bad.load());
      await assertFails(sdk.updateDoc(sdk.doc(db,'chickenFarms','farmer-main'),{coins:999999}));
      await assertFails(sdk.deleteDoc(sdk.doc(db,'chickenFarms','farmer-main')));
      const event=(await sdk.getDocs(sdk.collection(db,'chickenFarms','farmer-main','events'))).docs[0];
      await assertFails(sdk.updateDoc(event.ref,{coins:999}));
      await assertFails(sdk.setDoc(sdk.doc(db,'chickenFarmSettings','config'),{adminUid:'farmer-main',withdrawalsEnabled:true}));
    });
    await t.test('60 minutes, offline eggs, no premature eggs and no double harvest',async()=>{
      await assert.rejects(api.request('collect'));
      await seed('farmer-main',{'hens.0.lastLaid':sdk.Timestamp.fromMillis(Date.now()-2*3600000-3000)});
      state=await api.request('state');assert.equal(state.user.eggs,6);
      state=await api.request('collect');assert.equal(state.user.coins,12);assert.equal(state.user.eggs,0);
      await assert.rejects(api.request('collect'));
      await assertFails(forged(db,'farmer-main','collect',(n,p)=>{n.hens['0'].lastLaid=new sdk.Timestamp(p.hens['0'].lastLaid.seconds+3600,p.hens['0'].lastLaid.nanoseconds);n.hens['0'].storedEggs=0;n.coins+=6;},'0',1));
    });
    await t.test('expansion required, exact prices and one new plot each time',async()=>{
      await seed('farmer-main',{coins:1000000});
      await assert.rejects(api.request('buy',{item:'nest'}),/mở rộng/);
      await assertFails(forged(db,'farmer-main','expand',n=>{n.capacity++;n.nextExpansionCost=2500;}));
      await assertFails(forged(db,'farmer-main','buy-nest',n=>{n.nests++;n.coins-=500;}));
      let coins=1000000;
      for(const [price,next]of [[1000,2500],[2500,6250],[6250,15625],[15625,39063],[39063,97658]]){state=await api.request('expand');coins-=price;assert.equal(state.user.coins,coins);assert.equal(state.user.next_expansion_cost,next);}
      assert.equal(state.user.capacity,6);
      state=await api.request('buy',{item:'nest'});assert.equal(state.user.nests,2);
      state=await api.request('buy',{item:'chicken'});assert.equal(state.chickens.length,2);assert.equal(state.chickens[1].level,0);assert.equal(state.chickens[1].pending_eggs,0);
    });
    await t.test('selected hen upgrades 0–5 at explicit costs, preserving older eggs',async()=>{
      await seed('farmer-main',{coins:1000000,'hens.0.lastLaid':sdk.Timestamp.fromMillis(Date.now()-2*3600000-3000)});
      let coins=1000000;
      for(const [i,cost]of [3000,9000,27000,81000,405000].entries()){
        state=await api.request('upgrade',{chickenId:'0'});coins-=cost;
        assert.equal(state.user.coins,coins);assert.equal(state.chickens[0].level,i+1);assert.equal(state.chickens[0].eggsPerBatch,3*2**(i+1));
        assert.equal(state.chickens[1].level,0);assert.equal(state.chickens[0].pending_eggs,6);
      }
      await assert.rejects(api.request('upgrade',{chickenId:'0'}),/tối đa/);
      await assert.rejects(api.request('upgrade',{chickenId:'missing'}));
      state=await api.request('collect');assert.equal(state.user.coins,coins+12);
      await seed('farmer-main',{'hens.0.lastLaid':sdk.Timestamp.fromMillis(Date.now()-3600000-3000)});
      state=await api.request('state');assert.equal(state.chickens[0].pending_eggs,96);
      const oldCoins=state.user.coins;state=await api.request('collect');assert.equal(state.user.coins,oldCoins+192);
      await assertFails(forged(db,'farmer-main','upgrade',(n,p)=>{n.hens['1'].level=1;n.hens['1'].eggsPerBatch=6;n.hens['0'].level=1;n.hens['0'].eggsPerBatch=6;n.coins-=3000;},'1'));
    });
    await t.test('withdrawal multiples, bank allowlist, pending lock, admin refund exactly once',async()=>{
      await assert.rejects(api.request('withdraw',{amount:2000,bank:'VCB',account:'0123456789',holder:'A B'}),/chưa mở/);
      await env.withSecurityRulesDisabled(async ctx=>sdk.setDoc(sdk.doc(ctx.firestore(),'chickenFarmSettings','config'),{adminUid:'operator-admin',withdrawalsEnabled:true}));
      await seed('farmer-main',{coins:100000});
      for(const amount of [1000,2001,3000])await assert.rejects(api.request('withdraw',{amount,bank:'VCB',account:'0123456789',holder:'A B'}));
      await assert.rejects(api.request('withdraw',{amount:2000,bank:'UNKNOWN',account:'0123456789',holder:'A B'}));
      state=await api.request('withdraw',{amount:2000,bank:'VCB',account:'0123456789',holder:'A B'});assert.equal(state.user.coins,80000);const id=state.withdrawals[0].id;
      await assert.rejects(api.request('withdraw',{amount:2000,bank:'VCB',account:'0123456789',holder:'A B'}),/chờ duyệt/);
      await assertFails(sdk.updateDoc(sdk.doc(db,'chickenWithdrawals',id),{status:'paid'}));
      const {api:admin}=await farm('operator-admin');await admin.reviewWithdrawal(id,'rejected','Thông tin chưa đúng');
      state=await api.request('state');assert.equal(state.user.coins,100000);assert.equal(state.withdrawals[0].status,'rejected');
      await assert.rejects(admin.reviewWithdrawal(id,'rejected','Thử lại'));assert.equal((await api.request('state')).user.coins,100000);
      state=await api.request('withdraw',{amount:4000,bank:'VCB',account:'0123456789',holder:'A B'});const paid=state.withdrawals.find(w=>w.status==='pending');
      await admin.reviewWithdrawal(paid.id,'paid','BANK-TRANSFER-001');state=await api.request('state');assert.equal(state.user.coins,60000);assert.equal(state.withdrawals.find(w=>w.id===paid.id).status,'paid');
    });
    await t.test('referral only at account creation, safe reload and no repeated welcome gift',async()=>{
      const {api:friend}=await farm('friend-user');await friend.load('farmer-main');
      assert.equal((await api.request('state')).friendCount,1);
      await friend.load('farmer-main');assert.equal((await api.request('state')).friendCount,1);
      const restored=await createFirestoreFarm(user('farmer-main'),{db,sdk});state=await restored.load();assert.equal(state.chickens.length,2);assert.equal(state.chickens[0].level,5);assert.equal(state.user.coins,60000);
    });
  } finally {await env.cleanup();}
});
