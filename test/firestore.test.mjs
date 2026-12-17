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

    await t.test('Mine inventory, money, chat and timed two-party exchange',async()=>{
      const {mineStore}=await import('../public/mine-store.js');
      const a=await farm('minerA'),b=await farm('minerB');await a.api.load();await b.api.load();
      const A=mineStore(a.api.mine),B=mineStore(b.api.mine);
      const ref=sdk.doc(a.db,'miners','minerA'),read=async()=> (await sdk.getDoc(ref)).data();
      await A.join('Hà Lan');await B.join('Mây');
      await assertFails(sdk.getDoc(sdk.doc(b.db,'miners','minerA')));
      await assertFails(sdk.updateDoc(ref,{coins:999,op:'bank',arg:999}));
      await seed('minerA',{coins:40000});await seed('minerB',{coins:2000});
      const round=await A.enter(1);await B.enter(1);
      const act=async(op,k)=>A.act({round},op,k);
      await A.position(await read(),{x:3,y:-1,face:1,round});
      await assert.rejects(A.enter(31));
      await assertFails(sdk.updateDoc(ref,{starter:100}));

      await act('bank',35000);await act('pick',1);await act('pick',2);await act('slot',0);
      await act('buy',11);await act('wear',11);await act('buy',10);await act('use',10);
      for(let i=0;i<3;i++){await new Promise(r=>setTimeout(r,300));await act('dig',i)}
      await assert.rejects(act('dig',0));
      await act('sell',0);await act('bank',-1);assert.equal((await a.api.request('state')).user.coins,5001);
      await A.send('Hà Lan','Chào bạn!');
      await assertFails(sdk.addDoc(sdk.collection(a.db,'minerChat'),{uid:'minerA',name:'Hà Lan',text:'https://test.vn',at:sdk.serverTimestamp()}));
      await act('wear',11);await B.act({},'bank',1000);
      await A.offer(await read(),'mây','11','-',500);
      const list=await sdk.getDocs(sdk.query(sdk.collection(a.db,'minerTrades'),sdk.where('members','array-contains','minerA')));
      const id=list.docs[0].id;
      await assert.rejects(A.respond(id,'waiting'));await B.respond(id,'waiting');
      await assert.rejects(A.respond(id,'done'));
      await env.withSecurityRulesDisabled(async ctx=>sdk.updateDoc(sdk.doc(ctx.firestore(),'minerTrades',id),{at:sdk.Timestamp.fromMillis(Date.now()-11000)}));
      await A.respond(id,'done');await assert.rejects(B.respond(id,'done'));
      assert.equal((await read()).coins,4830);assert.equal((await sdk.getDoc(sdk.doc(b.db,'miners','minerB'))).data().bag['11'],1);
      await B.offer((await sdk.getDoc(sdk.doc(b.db,'miners','minerB'))).data(),'Hà Lan','11','-',500);
      const findNew=async()=> (await sdk.getDocs(sdk.query(sdk.collection(a.db,'minerTrades'),sdk.where('members','array-contains','minerA')))).docs.find(d=>d.data().status==='open').id;
      const canceled=await findNew();await A.respond(canceled,'waiting');await B.respond(canceled,'cancel');
      await assert.rejects(A.respond(canceled,'done'));
      await act('buy',14);await A.offer(await read(),'Mây','14','11',0);
      const swap=await findNew();await B.respond(swap,'waiting');
      await env.withSecurityRulesDisabled(async ctx=>sdk.updateDoc(sdk.doc(ctx.firestore(),'minerTrades',swap),{at:sdk.Timestamp.fromMillis(Date.now()-11000)}));
      await B.respond(swap,'done');
      assert.deepEqual((await read()).bag,{'11':1});
      await act('torch',0);
      assert.equal((await read()).starter,19);
      await assert.rejects(act('torch',0));
      await assert.rejects(act('dig',6760));
      await assert.rejects(act('dig',800));
      const race=await Promise.allSettled([act('dig',9),B.act({round},'dig',9)]);
      assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
      const layer=sdk.doc(a.db,'mineRooms/1/layers/0');
      assert.deepEqual((await sdk.getDoc(layer)).data().torches,{0:true});
      await assertFails(sdk.updateDoc(layer,{'dug.20':true}));
      await A.enter(30);
      assert.equal((await read()).starter,19);
      await assertFails(sdk.getDoc(layer));
      await act('dig',0);
      await A.leave();
      await assert.rejects(act('dig',1));
      await env.withSecurityRulesDisabled(async ctx=>{
        const members=Object.fromEntries(Array.from({length:20},(_,i)=>['user'+i,sdk.Timestamp.now()]));
        await sdk.setDoc(sdk.doc(ctx.firestore(),'mineRooms/25'),{members,remove:''});
      });
      await assert.rejects(A.enter(25),/đã đầy/);
      await env.withSecurityRulesDisabled(async ctx=>sdk.updateDoc(sdk.doc(ctx.firestore(),'mineRooms/25'),{'members.user2':sdk.Timestamp.fromMillis(Date.now()-100000)}));
      await A.enter(25);
      assert.equal(Object.keys((await sdk.getDoc(sdk.doc(a.db,'mineRooms/25'))).data().members).length,20);
      await A.leave();await B.leave();
      await assertFails(sdk.updateDoc(ref,{op:'dig',arg:0,'bag.5':500,'dug.0':true,last:sdk.serverTimestamp()}));
    });
    await t.test('Live room, last seat race, migration and final-block reward',async()=>{
      const {mineStore}=await import('../public/mine-store.js');
      const {ore,seedFor}=await import('../public/mine-core.js');
      const a=await farm('minerA'), b=await farm('minerB');
      const A=mineStore(a.api.mine),B=mineStore(b.api.mine);
      const id='29', room=sdk.doc(a.db,'mineRooms',id);
      const me=sdk.doc(a.db,'miners','minerA');
      const read=async()=> (await sdk.getDoc(me)).data();
      await env.withSecurityRulesDisabled(async ctx=>{
        const db=ctx.firestore();
        const members=Object.fromEntries(Array.from({length:19},(_,i)=>['busy'+i,sdk.Timestamp.now()]));
        await sdk.setDoc(sdk.doc(db,room.path),{members,remove:''});
        await sdk.updateDoc(sdk.doc(db,me.path),{starter:sdk.deleteField(),session:sdk.deleteField(),room:sdk.deleteField(),dug:{56:true}});
      });
      const race=await Promise.allSettled([A.enter(29),B.enter(29)]);
      assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
      assert.equal(Object.keys((await sdk.getDoc(room)).data().members).length,20);
      await A.leave();await B.leave();
      const round=await A.enter(18);
      assert.equal((await read()).starter,20);
      await B.enter(18);
      // Emulator snapshots can arrive in any order, especially on a shared CI worker.
      let stop,timeout;
      const seen=new Promise((resolve,reject)=>{
        timeout=setTimeout(()=>reject(new Error('Timed out waiting for the shared layer and peer position')),12000);
        stop=A.listen(({peers,layers})=>{
          if(peers.some(p=>p.x===7)&&layers.some(l=>l.dug[7]))resolve();
        },reject);
      });
      try{
        await Promise.all([seen,(async()=>{
          await B.position({name:'Mây'},{x:7,y:-1,face:-1,round});
          await B.act({round},'dig',7);
        })()]);
        await A.act({round},'dig',8);
        await assert.rejects(A.act({round:round-1},'dig',9));
      }finally{clearTimeout(timeout);stop()}
      const seed=seedFor(18,round),dug={};let last;
      for(let i=6240;i<6760;i++){
        const type=ore(seed,i);
        if(type===5&&last===undefined)last=i;else if(type>=0)dug[i]=true;
      }
      await env.withSecurityRulesDisabled(async ctx=>{
        const db=ctx.firestore(),at=sdk.Timestamp.fromMillis(Date.now()-30000);
        await sdk.updateDoc(sdk.doc(db,me.path),{last:at,starter:0,'bag.6':1});
        await sdk.setDoc(sdk.doc(db,'mineRooms/18/layers/12'),{round,dug,torches:{},i:6240,at,by:'minerB'});
        await sdk.setDoc(sdk.doc(db,'mineRooms/18/progress/complete'),{round,done:Object.fromEntries(Array.from({length:12},(_,i)=>[i,true])),at,b:'11'});
      });
      const before=await read();
      await A.act({round},'dig',last);
      assert.equal((await read()).coins,before.coins+20);
      assert.equal((await read()).bag[5],(before.bag[5]||0)+1);
      await A.act({round},'torch',last);
      assert.equal((await read()).bag[6],undefined);
      await assert.rejects(A.act({round},'torch',7));
      await A.leave();await B.leave();
    });
    await t.test('Only admin creates gift codes, unique claims, atomic budget and pause',async()=>{
      const {mineStore}=await import('../public/mine-store.js');
      const admin=mineStore((await farm('operator-admin')).api.mine)
      const a=await farm('minerA'), A=mineStore(a.api.mine), B=mineStore((await farm('minerB')).api.mine)
      const gift=sdk.doc(a.db,'mineGifts','WELCOME'),me=sdk.doc(a.db,'miners','minerA')
      await assert.rejects(A.createGift('WELCOME',100,2))
      await admin.createGift('WELCOME',100,2)
      await assert.rejects(A.listGifts())
      await assert.rejects(A.toggleGift('WELCOME',false))
      await assertFails(sdk.updateDoc(me,{op:'gift',trade:'WELCOME',arg:0,coins:sdk.increment(100)}))
      await assertFails(sdk.updateDoc(gift,{used:1}))
      await admin.toggleGift('WELCOME',false)
      await assert.rejects(A.redeem('WELCOME'))
      await admin.toggleGift('WELCOME',true)
      const before=(await sdk.getDoc(me)).data().coins
      assert.equal(await A.redeem('welcome'),100)
      await assert.rejects(A.redeem('WELCOME'))
      assert.equal((await sdk.getDoc(me)).data().coins,before+100)
      await B.redeem('WELCOME')
      await admin.createGift('SINGLE',20,1)
      const race=await Promise.allSettled([A.redeem('SINGLE'),B.redeem('SINGLE')])
      assert.equal(race.filter(r=>r.status==='fulfilled').length,1)
      assert.equal((await admin.listGifts()).find(g=>g.code==='SINGLE').used,1)
    });
    await t.test('V8 private data, mine aliases and plain-text chat',async()=>{
      const {mineStore}=await import('../public/mine-store.js');
      const a=await farm('farmer-new'), b=await farm('second-new');
      const A=mineStore(a.api.mine), B=mineStore(b.api.mine);
      await assert.rejects(A.join('Hoa Đào'));
      await a.api.load();await b.api.load();
      await A.join('Hoa Đào');
      await assert.rejects(B.join('hoa đào'));
      await B.join('Sơn');
      await assertFails(sdk.getDocs(sdk.collection(a.db,'minerNames')));
      await assertFails(sdk.getDocs(sdk.collection(a.db,'chickenFarms')));
      await assertFails(sdk.getDocs(sdk.collection(a.db,'chickenFarmSettings')));
      const chat=sdk.collection(a.db,'minerChat');
      const msg=(text,name='Hoa Đào')=>sdk.addDoc(chat,{uid:'farmer-new',name,text,at:sdk.serverTimestamp()});
      for (const s of ['    ','https://abc.test','a'.repeat(101)]) await assertFails(msg(s));
      await assertFails(msg('Xin chào','Sơn'));
      await msg('A'.repeat(100));
      const feed=await sdk.getDocs(sdk.query(sdk.collection(b.db,'minerChat'),sdk.orderBy('at','desc'),sdk.limit(40)));
      assert.ok(feed.docs.some(d=>d.data().name==='Hoa Đào'));
      await assertFails(sdk.getDocs(chat));
      await assertFails(sdk.updateDoc(sdk.doc(a.db,'miners','farmer-new'),{op:'bank',arg:999,coins:999}));
      await assertFails(sdk.updateDoc(sdk.doc(a.db,'miners','farmer-new'),{op:'slot',arg:0,slots:20}));
    });
    await t.test('V8 exchange binding, stock and spending limits',async()=>{
      const {mineStore}=await import('../public/mine-store.js');
      const a=await farm('farmer-new'), A=mineStore(a.api.mine);
      await seed('farmer-new',{coins:100000});
      await A.act({},'bank',90000);
      const me=sdk.doc(a.db,'miners','farmer-new');
      const current=async()=>(await sdk.getDoc(me)).data();
      for (let i=0;i<12;i++) await A.act({},'slot',0);
      assert.equal((await current()).slots,20);
      await assertFails(sdk.updateDoc(me,{op:'slot',arg:0,slots:21,coins:25000}));
      for(const k of [6,7,8,9,10]){
        await A.act({},'buy',k);
        if(k>6)await A.act({},'use',k);else await assert.rejects(A.act({},'use',6));
      }
      await A.act({},'buy',11);await A.act({},'wear',11);
      const offer={a:'farmer-new',b:'second-new',members:['farmer-new','second-new'],from:'Hoa Đào',to:'Sơn',give:'11',want:'-',amount:300,status:'open',at:sdk.serverTimestamp()};
      await assertFails(sdk.addDoc(sdk.collection(a.db,'minerTrades'),offer));
      await A.act({},'wear',11);
      await assertFails(sdk.addDoc(sdk.collection(a.db,'minerTrades'),{...offer,amount:299}));
      await assertFails(sdk.addDoc(sdk.collection(a.db,'minerTrades'),{...offer,amount:1201}));
      await sdk.addDoc(sdk.collection(a.db,'minerTrades'),offer);
      const coins=(await current()).coins;
      await A.act({},'bank',-coins);
      assert.equal((await current()).coins,0);
      assert.equal((await a.api.request('state')).user.coins,10000+coins);
    });
  } finally {await env.cleanup();}
});
