import { eggsPerBatch, elapsedBatches, LAY_INTERVAL, UPGRADE_PRICES, MAX_LEVEL, MAX_CAPACITY, nextExpansionPrice } from './farm-rules.js';

export async function createFirestoreFarm(user, injected = {}) {
  let sdk = injected.sdk, db = injected.db;
  if (!sdk) {
    const [firestore, app] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js'),
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js')
    ]);
    sdk = firestore; db = sdk.getFirestore(app.getApp());
  }
  const {doc, collection, getDoc, getDocs, query, orderBy, limit, where, runTransaction, serverTimestamp, Timestamp} = sdk;
  const playerRef = doc(db,'chickenFarms',user.uid);
  const settingsRef = doc(db,'chickenFarmSettings','config');
  const withdrawalsRef = collection(db,'chickenWithdrawals');
  let cached, settings = {}, history = [], withdrawals = [], friends = [];
  const now = injected.now || (() => Date.now());
  const fail = message => {throw new Error(message);};
  const advance = (timestamp, cycles) => new Timestamp(timestamp.seconds + cycles * 3600,timestamp.nanoseconds);
  function envelope() {
    if(!cached) return null;
    const chickens = Object.entries(cached.hens).map(([id,h]) => ({id,level:h.level,last_laid:h.lastLaid.toMillis(),pending_eggs:h.storedEggs + elapsedBatches(h.lastLaid.toMillis(),now())*h.eggsPerBatch,eggsPerBatch:h.eggsPerBatch}));
    return {provider:'firestore',user:{id:user.uid,display_name:user.displayName || 'Nhà nông',email:user.email,coins:cached.coins,eggs:chickens.reduce((sum,h)=>sum+h.pending_eggs,0),nests:cached.nests,capacity:cached.capacity,next_expansion_cost:cached.nextExpansionCost,created_at:cached.createdAt.toMillis()},chickens,ledger:history,withdrawals,friends,friendCount:friends.length,serverTime:now(),config:{baseEggs:3,layInterval:LAY_INTERVAL,upgradePrices:UPGRADE_PRICES,maxLevel:MAX_LEVEL,maxCapacity:MAX_CAPACITY,eggCoins:2,chickenCoins:100,nestCoins:500,coinsPerVnd:10,minWithdraw:2000,withdrawStep:2000,withdrawalsEnabled:settings.withdrawalsEnabled === true,admin:settings.adminUid === user.uid}};
  }
  async function readState() {
    const [p,s,h,w,f] = await Promise.all([
      getDoc(playerRef),getDoc(settingsRef),
      getDocs(query(collection(playerRef,'events'),orderBy('createdAt','desc'),limit(30))),
      getDocs(query(withdrawalsRef,where('userId','==',user.uid))),
      getDocs(query(collection(db,'chickenFriends',user.uid,'users'),orderBy('createdAt','desc'),limit(50)))
    ]);
    if(!p.exists())fail('Chưa có nông trại. Hãy đăng nhập lại.');
    cached=p.data();settings=s.exists()?s.data():{};
    history=h.docs.map(d=>({...d.data(),created_at:d.data().createdAt.toMillis()}));
    withdrawals=w.docs.map(d=>({id:d.id,...d.data(),created_at:d.data().createdAt.toMillis()})).sort((a,b)=>b.created_at-a.created_at).slice(0,30);
    friends=f.docs.map(d=>({display_name:d.data().displayName,created_at:d.data().createdAt.toMillis()}));
    return envelope();
  }
  async function load(referrer = '') {
    const eventRef=doc(collection(playerRef,'events'));
    await runTransaction(db,async tx=>{
      const p=await tx.get(playerRef);
      if(p.exists())return;
      const referral=typeof referrer==='string' && referrer.length>=6 && referrer.length<=128 && referrer!==user.uid && /^[a-zA-Z0-9_-]+$/.test(referrer) ? referrer : '';
      const initial={schema:1,coins:0,nests:1,capacity:1,nextExpansionCost:1000,nextHenId:1,activeWithdrawal:'',referrer:referral,hens:{'0':{level:0,eggsPerBatch:3,storedEggs:0,lastLaid:serverTimestamp()}},createdAt:serverTimestamp(),updatedAt:serverTimestamp(),lastAction:{kind:'welcome',henId:'0',cycles:0,eventId:eventRef.id,withdrawalId:''}};
      tx.set(playerRef,initial);
      tx.set(eventRef,{kind:'welcome',coins:0,note:'Quà chào mừng: 1 gà cấp 0 và 1 ổ đẻ',createdAt:serverTimestamp()});
      if(referral)tx.set(doc(db,'chickenFriends',referral,'users',user.uid),{displayName:(user.displayName || 'Nhà nông').slice(0,80),createdAt:serverTimestamp()});
    });
    return readState();
  }
  async function perform(kind, data = {}) {
    const eventRef=doc(collection(playerRef,'events'));
    const wRef=kind==='withdraw'?doc(withdrawalsRef):null;
    await runTransaction(db,async tx=>{
      const snap=await tx.get(playerRef);
      if(!snap.exists())fail('Vui lòng đăng nhập lại để tạo nông trại.');
      const p=snap.data();
      let config;
      if(kind==='withdraw')config=await tx.get(settingsRef);
      const n={...p,hens:Object.fromEntries(Object.entries(p.hens).map(([id,h])=>[id,{...h}]))};
      const action={kind,henId:String(data.chickenId ?? '0'),cycles:0,eventId:eventRef.id,withdrawalId:''};
      let note;
      if(kind==='buy-chicken') {
        if(Object.keys(n.hens).length>=n.nests)fail('Hãy mua thêm ổ trống trước khi đón gà.');
        if(n.coins<100)fail('Bạn chưa đủ 100 xu để mua gà.');
        action.henId=String(n.nextHenId++);
        n.hens[action.henId]={level:0,eggsPerBatch:3,storedEggs:0,lastLaid:serverTimestamp()};
        n.coins-=100; note='Mua 1 gà mái cấp 0';
      } else if(kind==='buy-nest') {
        if(n.nests>=n.capacity)fail('Hãy mở rộng nông trại trước khi mua thêm ổ.');
        if(n.coins<500)fail('Bạn chưa đủ 500 xu để mua ổ.');
        n.coins-=500;n.nests++;note='Mua 1 ổ đẻ';
      } else if(kind==='expand') {
        if(n.capacity>=MAX_CAPACITY)fail('Nông trại đã đạt tối đa 100 chỗ.');
        if(n.coins<n.nextExpansionCost)fail('Bạn chưa đủ xu để mở rộng.');
        n.coins-=n.nextExpansionCost;n.nextExpansionCost=nextExpansionPrice(n.nextExpansionCost);n.capacity++;
        note=`Mở rộng thêm 1 chỗ đặt ổ (tổng ${n.capacity} chỗ)`;
      } else if(kind==='collect' || kind==='upgrade') {
        const hen=n.hens[action.henId];if(!hen)fail('Không tìm thấy gà đã chọn.');
        action.cycles=elapsedBatches(hen.lastLaid.toMillis(),now());
        const eggs=hen.storedEggs+action.cycles*hen.eggsPerBatch;
        hen.lastLaid=advance(hen.lastLaid,action.cycles);
        if(kind==='collect') {
          if(!eggs)fail('Gà chưa có trứng để thu hoạch.');
          n.coins+=eggs*2;hen.storedEggs=0;note=`Thu hoạch ${eggs} trứng từ gà #${action.henId}`;
        } else {
          if(hen.level>=MAX_LEVEL)fail('Gà đã đạt cấp tối đa 5.');
          const price=UPGRADE_PRICES[hen.level];if(n.coins<price)fail('Bạn chưa đủ xu để nâng cấp gà đã chọn.');
          n.coins-=price;hen.storedEggs=eggs;hen.level++;hen.eggsPerBatch=eggsPerBatch(hen.level);
          note=`Nâng gà #${action.henId} lên cấp ${hen.level}`;
        }
      } else if(kind==='withdraw') {
        if(!config.exists() || config.data().withdrawalsEnabled!==true)fail('Cổng rút tiền chưa mở.');
        if(n.activeWithdrawal)fail('Bạn đang có một lệnh chờ duyệt.');
        if(!Number.isSafeInteger(data.amount) || data.amount<2000 || data.amount%2000!==0)fail('Rút từ 2.000 VNĐ, theo bội số 2.000 VNĐ.');
        if(n.coins<data.amount*10)fail('Bạn chưa đủ xu để rút số tiền này.');
        n.coins-=data.amount*10;n.activeWithdrawal=wRef.id;action.withdrawalId=wRef.id;
        tx.set(wRef,{userId:user.uid,amount:data.amount,coins:data.amount*10,bank:data.bank,account:data.account,holder:data.holder,status:'pending',reference:'',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
        note=`Tạm giữ xu cho lệnh rút #${wRef.id}`;
      } else fail('Thao tác không hợp lệ.');
      if(!Number.isSafeInteger(n.coins) || n.coins<0)fail('Số dư vượt giới hạn cho phép.');
      n.updatedAt=serverTimestamp();n.lastAction=action;
      tx.set(playerRef,n);
      tx.set(eventRef,{kind,coins:n.coins-p.coins,note,createdAt:serverTimestamp()});
    });
  }
  async function request(path,data={}) {
    if(path==='state')return readState();
    if(path==='collect') {
      const view=envelope();const due=view.chickens.filter(h=>h.pending_eggs>0);
      if(!due.length)fail('Gà chưa có trứng. Hãy quay lại khi đủ 60 phút.');
      for(const h of due)await perform('collect',{chickenId:h.id});
    } else if(path==='buy')await perform(data.item==='chicken'?'buy-chicken':data.item==='nest'?'buy-nest':'invalid',data);
    else if(['upgrade','expand','withdraw'].includes(path))await perform(path,data);
    else fail('Thao tác không được hỗ trợ.');
    return readState();
  }
  async function listWithdrawals() {
    const result=await getDocs(query(withdrawalsRef,orderBy('createdAt','desc'),limit(200)));
    return result.docs.map(d=>({id:d.id,...d.data(),created_at:d.data().createdAt.toMillis()}));
  }
  async function reviewWithdrawal(id,status,reference) {
    if(!['paid','rejected'].includes(status) || typeof reference!=='string' || reference.trim().length<3)fail('Chọn trạng thái và nhập mã giao dịch / lý do.');
    await runTransaction(db,async tx=>{
      const wRef=doc(withdrawalsRef,id),wSnap=await tx.get(wRef);
      if(!wSnap.exists() || wSnap.data().status!=='pending')fail('Lệnh không tồn tại hoặc đã xử lý.');
      const w=wSnap.data(),pRef=doc(db,'chickenFarms',w.userId),pSnap=await tx.get(pRef),p=pSnap.data();
      if(p.activeWithdrawal!==id)fail('Thông tin lệnh không khớp.');
      const eventRef=doc(collection(pRef,'events')),refund=status==='rejected'?w.coins:0;
      const kind=status==='paid'?'paid':'refund';
      tx.update(wRef,{status,reference:reference.trim(),updatedAt:serverTimestamp()});
      tx.update(pRef,{coins:p.coins+refund,activeWithdrawal:'',updatedAt:serverTimestamp(),lastAction:{kind,henId:'0',cycles:0,eventId:eventRef.id,withdrawalId:id}});
      tx.set(eventRef,{kind,coins:refund,note:`${status==='paid'?'Đã chi trả':'Hoàn xu'} lệnh #${id}: ${reference.trim()}`,createdAt:serverTimestamp()});
    });
  }
  return {mine:{sdk,db,uid:user.uid},load,request,tick:envelope,listWithdrawals,reviewWithdrawal};
}
