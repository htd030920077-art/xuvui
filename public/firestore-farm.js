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
  function envelope(){
    if(!cached)return null;
    return {provider:'firestore',user:{id:user.uid,display_name:user.displayName||'Thợ mỏ',email:user.email,coins:cached.coins,created_at:cached.createdAt.toMillis()},ledger:history,withdrawals,friends,friendCount:friends.length,serverTime:now(),config:{coinsPerVnd:10,minWithdraw:2000,withdrawStep:2000,withdrawalsEnabled:settings.withdrawalsEnabled===true,admin:settings.adminUid===user.uid}};
  }
  async function readState() {
    const [p,s,h,w,f] = await Promise.all([
      getDoc(playerRef),getDoc(settingsRef),
      getDocs(query(collection(playerRef,'events'),orderBy('createdAt','desc'),limit(30))),
      getDocs(query(withdrawalsRef,where('userId','==',user.uid))),
      getDocs(query(collection(db,'chickenFriends',user.uid,'users'),orderBy('createdAt','desc')))
    ]);
    if(!p.exists())fail('Chưa có ví. Hãy đăng nhập lại.');
    cached=p.data();settings=s.exists()?s.data():{};
    history=h.docs.map(d=>({...d.data(),created_at:d.data().createdAt?.toMillis() ?? 0}));
    withdrawals=w.docs.map(d=>({id:d.id,...d.data(),created_at:d.data().createdAt?.toMillis() ?? 0})).sort((a,b)=>b.created_at-a.created_at).slice(0,30);
    friends=f.docs.map(d=>({display_name:d.data().displayName,created_at:d.data().createdAt?.toMillis() ?? 0}));
    return envelope();
  }
  async function load(referrer = '') {
    const eventRef=doc(collection(playerRef,'events'));
    await runTransaction(db,async tx=>{
      const p=await tx.get(playerRef);
      if(p.exists())return;
      const initial={schema:2,coins:0,activeWithdrawal:'',referrer:'',createdAt:serverTimestamp(),updatedAt:serverTimestamp(),lastAction:{kind:'welcome',henId:'0',cycles:0,eventId:eventRef.id,withdrawalId:''}};
      tx.set(playerRef,initial);
      tx.set(eventRef,{kind:'welcome',coins:0,note:'Mở ví Xu Vui',createdAt:serverTimestamp()});
    });
    if (typeof referrer === 'string' && /^[a-zA-Z0-9_-]{6,128}$/.test(referrer) && referrer !== user.uid) {
      const inviter = doc(db,'chickenFarms',referrer);
      const reward = doc(collection(inviter,'events'));
      const friend = doc(db,'chickenFriends',referrer,'users',user.uid);
      try {
        await runTransaction(db,async tx=>{
          if ((await tx.get(playerRef)).data().referrer) return;
          tx.update(playerRef,{referrer});
          tx.set(friend,{displayName:(user.displayName || 'Thợ mỏ').slice(0,80),createdAt:serverTimestamp()});
          tx.update(inviter,{
            coins:sdk.increment(10),updatedAt:serverTimestamp(),
            lastAction:{kind:'referral',henId:'0',cycles:0,eventId:reward.id,withdrawalId:''}
          });
          tx.set(reward,{kind:'referral',coins:10,note:'Mời bạn tham gia Xu Vui',createdAt:serverTimestamp()});
        });
      } catch (error) {
        // An expired or invalid link must not prevent wallet access.
        if (!['permission-denied','not-found'].includes(error.code)) throw error;
        return {...await readState(),inviteFailed:true};
      }
    }
    return readState();
  }
  async function perform(kind, data = {}) {
    const eventRef=doc(collection(playerRef,'events'));
    const wRef=kind==='withdraw'?doc(withdrawalsRef):null;
    await runTransaction(db,async tx=>{
      const snap=await tx.get(playerRef);
      if(!snap.exists())fail('Vui lòng đăng nhập lại để tạo ví.');
      const p=snap.data();
      let config;
      if(kind==='withdraw')config=await tx.get(settingsRef);
      const n={...p};
      const action={kind,henId:'0',cycles:0,eventId:eventRef.id,withdrawalId:''};
      let note;
      if(kind==='withdraw'){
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
    if(path==='withdraw')await perform(path,data);
    else fail('Thao tác không được hỗ trợ.');
    return readState();
  }
  async function listWithdrawals() {
    const result=await getDocs(query(withdrawalsRef,orderBy('createdAt','desc'),limit(200)));
    return result.docs.map(d=>({id:d.id,...d.data(),created_at:d.data().createdAt?.toMillis() ?? 0}));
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
