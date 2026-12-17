import { initializeAdvertising } from './advertising.js';
import { renderFarmScene } from './farm-scene.js';
import { createFirestoreFarm } from './firestore-farm.js';
import { UPGRADE_PRICES, MAX_LEVEL, LAY_INTERVAL, eggsPerBatch } from './farm-rules.js';
const $ = id => document.getElementById(id);
const fmt = n => Number(n || 0).toLocaleString('vi-VN');
const date = n => new Date(n).toLocaleDateString('vi-VN');
const labels = {home:'Trang chủ',mine:'Mỏ khoáng sản',farm:'Nông trại',friends:'Bạn bè',wallet:'Ví tiền',profile:'Tôi'};
let state = null, page = 'home', authMode = 'register', afterAuth = null, timeOffset = 0, bankList = [], pendingWithdrawal = null, refreshing = false;
let toastTimer;
let backendUnavailable = false;
let farmBackend = null, connectingFarm = false;
let initialStateReady = false;
let googleAuth = null, googleUser = null, googleError = error => error?.message || 'Chưa thể kết nối Google.', signingInGoogle = false;
const serviceMessage = 'Đăng nhập Google để lưu tiến trình và sử dụng ví.';
function setupNotice(message) { const box=$('service-notice'); box.replaceChildren(node('p','',message)); const retry=node('button','setup-retry','Kết nối lại'); retry.type='button';retry.onclick=()=>googleUser ? connectGoogleFarm(googleUser) : askAuth(()=>go(page));box.append(retry);box.hidden=false; }
function farmError(error) { if(['permission-denied','failed-precondition','not-found'].includes(error?.code))return 'Chưa kết nối được dữ liệu trò chơi. Vui lòng thử lại sau.';if(error?.code==='unavailable')return 'Mất kết nối nông trại. Vui lòng kiểm tra mạng rồi thử lại.';return error?.message || 'Chưa thể kết nối nông trại.'; }
function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true,4500); }
async function api(path, data) {
  if(farmBackend && ['state','collect','buy','upgrade','expand','withdraw'].includes(path)) { try { return await farmBackend.request(path,data); } catch(error) {throw new Error(farmError(error));} }
  let res;
  try { res = await fetch(`/api/${path}`, {method:data === undefined ? 'GET' : 'POST',headers:data === undefined ? {} : {'Content-Type':'application/json'},body:data === undefined ? undefined : JSON.stringify(data)}); }
  catch { throw new Error('Không kết nối được máy chủ. Vui lòng thử lại.'); }
  let value;
  if (res.status === 404 || !(res.headers.get('content-type') || '').includes('application/json')) {
    backendUnavailable = true;
    setupNotice(serviceMessage);
    throw new Error(serviceMessage);
  }
  try { value = await res.json(); } catch { throw new Error('Dịch vụ tạm gián đoạn. Vui lòng thử lại sau.'); }
  if (!res.ok) { const e = new Error(value.error || 'Không thể thực hiện thao tác.'); e.status = res.status; throw e; }
  return value;
}
function setState(value) { state = value; timeOffset = value.serverTime - Date.now(); render(); }
function textAll(selector, value) { document.querySelectorAll(selector).forEach(el => el.textContent = value); }
function node(tag, className, text) { const n = document.createElement(tag); if (className) n.className=className; if (text !== undefined) n.textContent=text; return n; }
function empty(target, icon, text) { target.replaceChildren(); const e = node('div','empty'); e.append(node('span','',icon),document.createTextNode(text)); target.append(e); }
function listRow(title, subtitle, amount, positive = false) { const r = node('div','list-row'), body=node('div'); body.append(node('div','',title),node('small','',subtitle)); r.append(body,node('strong',positive ? 'positive' : '',amount)); return r; }
function askAuth(next) { afterAuth=next; $('auth-error').textContent=''; $('legacy-auth').hidden=backendUnavailable; if(backendUnavailable)$('auth-subtitle').textContent='Chọn tài khoản Google để chơi miễn phí.'; if (!$('auth-dialog').open) $('auth-dialog').showModal(); }
function requireAccount(fn) { if (!state) { if (googleUser) return toast('Nông trại chưa kết nối. Nhấn Kết nối lại để thử lại.'); return askAuth(fn); } return fn(); }
let stopMine, mineKey;
async function syncMine(){
 const key=page==='mine'?(state?.user.id||googleUser?.uid||'guest')+':'+!!farmBackend:null;
 if(key===mineKey)return;
 mineKey=key;stopMine?.();stopMine=null;
 const root=$('view-mine');root.replaceChildren();
 if(!key){
   if(document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{})
   try{screen.orientation?.unlock?.()}catch{}
   return
 }
 try{
 const {mountMine}=await import('./mine.js?v=9');
 if(key===mineKey)stopMine=mountMine(root,farmBackend?.mine,()=>askAuth(()=>go('mine')),async()=>{const backend=farmBackend;if(backend){const value=await backend.request('state');if(backend===farmBackend)setState(value)}},!!googleUser);
 }catch(e){root.textContent='Không tải được mỏ. Vui lòng tải lại trang.';console.error(e)}
}
function navigate() {
  page = location.hash.slice(1).split('?')[0] || 'home'; if (!(page in labels)) page='home';
  document.querySelectorAll('.view').forEach(el => el.hidden = el.id !== `view-${page}`);
  document.querySelectorAll('[data-nav]').forEach(el => { const active = el.dataset.nav === (['farm','mine'].includes(page) ? 'home' : page); el.classList.toggle('active',active); if (active) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current'); });
  $('page-label').textContent=labels[page];
  document.title=`${labels[page]} — Xu Vui`;
  if (['farm','friends','wallet','profile'].includes(page) && !state && !(page==='profile' && googleUser)) { if (googleUser) {if(page!=='farm')toast('Nông trại chưa kết nối. Bạn có thể xem trước trang trại.');} else askAuth(null); }
  syncMine();
  window.scrollTo(0,0);
}
function go(target) { if (location.hash === `#${target}`) navigate(); else location.hash=target; }
function render() {
  syncMine();
  const u = state?.user;
  const name = u?.display_name || googleUser?.displayName || 'bạn mới';
  textAll('[data-name]',name); textAll('[data-coins]',fmt(u?.coins)); textAll('[data-eggs]',fmt(u?.eggs)); textAll('[data-chickens]',state ? fmt(state.chickens.length) : '—'); textAll('[data-nests]',state ? fmt(u.nests) : '—');
  $('account-button').textContent = u || googleUser ? name[0].toUpperCase() : '☺';
  $('account-button').setAttribute('aria-label',u || googleUser ? `Tài khoản ${name}` : 'Đăng nhập');
  $('collect-value').textContent = `${fmt((u?.eggs || 0)*2)} xu`;
  $('collect').disabled = !u || !u.eggs;
  $('vnd-balance').textContent = `${fmt((u?.coins || 0)/10)} VNĐ`;
  $('nest-capacity').textContent = state ? `${state.chickens.length}/${u.nests} ổ có gà · ${u.capacity} chỗ` : 'Xem trước nông trại';
  $('farm-capacity').textContent=state ? fmt(u.capacity) : '—';
  $('farm-production').textContent=state ? `${fmt(state.chickens.reduce((sum,c)=>sum+eggsPerBatch(c.level || 0),0))} trứng` : '—';
  renderFarmScene($('farm-world'),state);
  const nestList=$('nest-list'); nestList.replaceChildren();
  const count = u?.nests || 0, chickens = state?.chickens || [];
  if(!state)empty(nestList,'🌱','Nông trại sẽ xuất hiện khi dịch vụ sẵn sàng.');
  for(let i=0;i<count;i++) {
    const c=chickens[i],e=node('div',`nest${c?.pending_eggs ? ' egg-ready':''}`);
    e.append(node('span','',c?'🐔':'🪹'),node('b','',`Ổ đẻ ${i+1}`));
    if(c){e.append(node('small','nest-level',`Cấp ${c.level || 0} · ${eggsPerBatch(c.level || 0)} trứng/60p`));if(c.pending_eggs)e.append(node('span','egg-badge',`🥚 ${fmt(c.pending_eggs)} trứng`));else e.append(node('small','','Đang chờ lứa trứng mới'));}
    else e.append(node('small','','Chờ đón gà mới'));
    nestList.append(e);
  }
  const config = state?.config || {minWithdraw:2000,withdrawStep:2000,withdrawalsEnabled:false};
  $('withdraw-fields').disabled = !u || !config.withdrawalsEnabled;
  $('withdraw-amount').min=config.minWithdraw; $('withdraw-amount').step=config.withdrawStep;
  $('withdraw-notice').textContent = config.withdrawalsEnabled ? `Rút từ ${fmt(config.minWithdraw)} VNĐ, theo bội số 2.000 VNĐ. Mỗi 2.000 VNĐ cần 20.000 xu. Chỉ một lệnh chờ duyệt tại một thời điểm.` : 'Cổng rút tiền chưa mở: chủ trang đang thiết lập chi trả ngân hàng. Quy định: tối thiểu 2.000 VNĐ, số tiền là bội số 2.000 VNĐ; mỗi 2.000 VNĐ cần 20.000 xu.';
  $('profile-username').textContent=u?.email || googleUser?.email || (u ? `@${u.username}` : '');
  $('joined-date').textContent=u ? date(u.created_at) : googleUser?.metadata?.creationTime ? date(googleUser.metadata.creationTime) : '—'; $('farmer-id').textContent=u ? (state.provider==='firestore' ? u.id : `XV${String(u.id).padStart(6,'0')}`) : googleUser?.uid || '—';
  $('invite-url').value=u ? `${new URL('./',location.href).href}?ref=${encodeURIComponent(u.id)}#home` : '';
  $('friend-count').textContent=`${fmt(state?.friendCount)} người bạn`;
  const friends=$('friend-list'); friends.replaceChildren();
  if (!state?.friends.length) empty(friends,'🌱','Chưa có bạn bè tham gia. Chia sẻ liên kết để rủ bạn nhé!');
  else for (const f of state.friends) friends.append(listRow(f.display_name,`Tham gia ${date(f.created_at)}`,'✿'));
  const ledger=$('ledger-list'); ledger.replaceChildren();
  if (!state?.ledger.length) empty(ledger,'🧺','Hoạt động thu hoạch và mua sắm sẽ xuất hiện ở đây.');
  else for (const l of state.ledger) { const row=listRow(l.note,`${date(l.created_at)} · ${new Date(l.created_at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})}`,l.coins ? `${l.coins > 0 ? '+' : ''}${fmt(l.coins)} xu` : '—',l.coins>0); if(l.coins<0) row.lastChild.className='negative'; ledger.append(row); }
  const withdrawals=$('withdrawal-list');withdrawals.replaceChildren();
  const status={pending:'Chờ duyệt',paid:'Đã chi trả',rejected:'Đã từ chối · hoàn xu'};
  if (!state?.withdrawals.length) empty(withdrawals,'▱','Bạn chưa có yêu cầu rút tiền.');
  else for(const w of state.withdrawals) { const row=listRow(`${fmt(w.amount)} VNĐ · ${status[w.status]}`,`${w.bank} · ${w.account} · ${date(w.created_at)}${w.reference ? ` · ${w.reference}` : ''}`,`#${w.id}`,w.status==='paid');withdrawals.append(row); }
  document.querySelectorAll('[data-buy]').forEach(b => { const chicken=b.dataset.buy==='chicken'; b.disabled=!u || u.coins<(chicken?100:500) || (chicken && state.chickens.length>=u.nests) || (!chicken && u.nests>=u.capacity); });
  $('expand-price').textContent=`${fmt(u?.next_expansion_cost || 1000)} xu`;
  $('expand-farm').disabled=!u || u.coins<u.next_expansion_cost || u.capacity>=100;
  $('shop-capacity').textContent=state ? `${u.capacity} chỗ đặt ổ · ${u.nests} ổ · ${state.chickens.length} gà. Mở rộng trước khi mua thêm ổ.` : 'Kết nối nông trại để mua sắm.';
  const selected=$('upgrade-chicken').value; $('upgrade-chicken').replaceChildren();
  for(const [index,c]of (state?.chickens || []).entries()){const option=node('option','',`Gà ${index+1} · Cấp ${c.level || 0} · ${eggsPerBatch(c.level || 0)} trứng/60p`);option.value=c.id;$('upgrade-chicken').append(option);}
  if((state?.chickens || []).some(c=>String(c.id)===selected))$('upgrade-chicken').value=selected;
  $('upgrade-chicken').disabled=!state;
  renderUpgrade();
  updateClock();
}
function renderUpgrade() {
  const hen=state?.chickens.find(c=>String(c.id)===$('upgrade-chicken').value), preview=$('upgrade-preview');preview.replaceChildren();
  if(!hen){preview.textContent='Chọn gà sau khi kết nối nông trại.';$('upgrade-hen').disabled=true;return;}
  const level=hen.level || 0, max=level>=MAX_LEVEL;
  preview.append(node('span','',`Cấp ${level} · ${eggsPerBatch(level)} trứng`),node('span','',max?'★':'→'),node('strong','',max?'Đã đạt cấp tối đa':`Cấp ${level+1} · ${eggsPerBatch(level+1)} trứng`));
  $('upgrade-hen').textContent=max?'Đã đạt cấp 5':`Nâng cấp · ${fmt(UPGRADE_PRICES[level])} xu`;
  $('upgrade-hen').disabled=max || state.user.coins<UPGRADE_PRICES[level];
}
function updateClock() {
  if (!state) return;
  if(farmBackend){const tick=farmBackend.tick();if(tick && tick.user.eggs!==state.user.eggs){state=tick;render();return;}}
  const now = Date.now()+timeOffset;
  const next = Math.min(...state.chickens.map(c => c.last_laid + (farmBackend ? Math.max(0,Math.floor((now-c.last_laid)/LAY_INTERVAL))+1 : 1)*LAY_INTERVAL));
  const remaining=Math.max(0,next-now), seconds=Math.ceil(remaining/1000);
  $('countdown').textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(v=>String(v).padStart(2,'0')).join(':');
  $('egg-progress').style.width=`${Math.min(100,Math.max(0,(1-remaining/LAY_INTERVAL)*100))}%`;
  if(remaining===0 && !refreshing && !farmBackend) refresh();
}
async function refresh() {
  if (refreshing) return;
  refreshing=true;
  try { setState(await api('state')); }
  catch(e) { if (e.status===401) {state=null;render(); if(!['home','mine'].includes(page))askAuth(null);} }
  finally { setTimeout(()=>refreshing=false,5000); }
}
window.addEventListener('hashchange',navigate);
document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click',()=>{if(b.dataset.action==='mine'){
  const full=document.documentElement.requestFullscreen?.({navigationUI:'hide'})
  go('mine')
  full?.then(()=>location.hash==='#mine'&&screen.orientation?.lock?.('landscape')).catch(()=>{})
}else if(b.dataset.action==='farm' && googleUser)go('farm');else requireAccount(()=>go(b.dataset.action));}));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click',() => $(b.dataset.close).close()));
$('account-button').onclick=()=>{if(state || googleUser)go('profile');else askAuth(()=>go('profile'));};
$('open-shop').onclick=()=>requireAccount(()=>{ $('shop-error').textContent=''; $('shop-dialog').showModal(); });
function switchAuth(mode) { authMode=mode; $('name-field').hidden=mode==='login'; $('display-name').required=mode==='register'; $('register-tab').classList.toggle('selected',mode==='register'); $('login-tab').classList.toggle('selected',mode==='login'); $('password').autocomplete=mode==='register'?'new-password':'current-password'; $('auth-submit').textContent=mode==='register'?'Tạo tài khoản miễn phí →':'Đăng nhập →'; $('auth-error').textContent=''; $('auth-title').textContent=mode==='register'?'Chào mừng đến Xu Vui':'Chào mừng bạn trở lại'; $('auth-subtitle').textContent=mode==='register'?'Đăng ký miễn phí để lưu tiến trình.':'Đăng nhập để tiếp tục chơi.'; }
$('register-tab').onclick=()=>switchAuth('register'); $('login-tab').onclick=()=>switchAuth('login');
$('auth-form').onsubmit=async e=>{e.preventDefault();const b=$('auth-submit');b.disabled=true;$('auth-error').textContent='';try{const data=Object.fromEntries(new FormData(e.target));data.referrer=new URLSearchParams(location.search).get('ref');setState(await api(authMode,data));$('auth-dialog').close();$('auth-form').reset();toast(authMode==='register'?'Tạo tài khoản thành công!':'Chào mừng bạn trở lại!');const next=afterAuth;afterAuth=null;if(next)next();}catch(error){$('auth-error').textContent=error.message;}finally{b.disabled=false;}};
$('logout').onclick=async()=>{const b=$('logout');b.disabled=true;try{if(state && !farmBackend)await api('logout',{});if(googleAuth)await googleAuth.signOut();googleUser=null;state=null;farmBackend=null;afterAuth=null;render();go('home');toast('Đã đăng xuất. Hẹn gặp lại bạn!');}catch(e){toast(e.message);}finally{b.disabled=false;}};
$('collect').onclick=async()=>{const b=$('collect');b.disabled=true;try{const before=state.user.coins;setState(await api('collect',{}));toast(`Đã thu hoạch! +${fmt(state.user.coins-before)} xu vào ví.`);}catch(e){toast(e.message);}finally{render();}};
document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=async()=>{b.disabled=true;$('shop-error').textContent='';try{setState(await api('buy',{item:b.dataset.buy}));$('shop-dialog').close();toast(b.dataset.buy==='chicken'?'Đã đón thêm một bạn gà! Lứa trứng đầu sau 1 giờ.':'Đã thêm một ổ đẻ. Bạn có thể mua thêm gà rồi!');}catch(e){$('shop-error').textContent=e.message;}finally{render();}});
$('upgrade-chicken').onchange=renderUpgrade;
$('upgrade-hen').onclick=async()=>{
  const b=$('upgrade-hen');b.disabled=true;$('shop-error').textContent='';
  try{const id=$('upgrade-chicken').value;setState(await api('upgrade',{chickenId:state.provider==='firestore' ? id : Number(id)}));toast('Đã nâng cấp gà. Năng suất mỗi 60 phút tăng gấp đôi!');}
  catch(error){$('shop-error').textContent=error.message;}finally{renderUpgrade();}
};
$('expand-farm').onclick=async()=>{
  const b=$('expand-farm');b.disabled=true;$('shop-error').textContent='';
  try{setState(await api('expand',{}));toast('Đã mở rộng thêm 1 chỗ. Bạn có thể mua ổ mới!');}
  catch(error){$('shop-error').textContent=error.message;}finally{render();}
};
$('copy-invite').onclick=()=>requireAccount(async()=>{try{await navigator.clipboard.writeText($('invite-url').value);toast('Đã sao chép liên kết mời bạn.');}catch{$('invite-url').select();toast('Hãy sao chép liên kết đang được chọn.');}});
$('withdraw-amount').oninput=()=>{$('withdraw-cost').textContent=`Cần ${fmt(Number($('withdraw-amount').value)*10)} xu · Số dư ${fmt(state?.user.coins)} xu`;};
$('withdraw-form').onsubmit=e=>{e.preventDefault();requireAccount(()=>{const data=Object.fromEntries(new FormData(e.target));data.amount=Number(data.amount);if(data.amount<state.config.minWithdraw || data.amount%2000!==0)return toast('Rút từ 2.000 VNĐ và phải là bội số của 2.000 VNĐ.');if(data.amount*10>state.user.coins)return toast('Bạn chưa đủ xu để rút số tiền này.');pendingWithdrawal=data;$('withdraw-summary').textContent=`${fmt(data.amount)} VNĐ = ${fmt(data.amount*10)} xu\nNgân hàng: ${bankList.find(b=>b.code===data.bank)?.shortName || data.bank}\nTài khoản: ${data.account}\nNgười nhận: ${data.holder}`;$('withdraw-error').textContent='';$('withdraw-confirm').showModal();});};
$('confirm-withdraw').onclick=async()=>{const b=$('confirm-withdraw');b.disabled=true;try{setState(await api('withdraw',pendingWithdrawal));pendingWithdrawal=null;$('withdraw-confirm').close();$('withdraw-form').reset();$('withdraw-cost').textContent='Xu sẽ được tạm giữ khi gửi lệnh.';toast('Đã gửi yêu cầu rút tiền. Lệnh đang chờ quản trị viên duyệt.');}catch(e){$('withdraw-error').textContent=e.message;}finally{b.disabled=false;}};
async function loadGoogleAuth() {
  try {
    const module = await import(new URL('./public/google-auth.js',document.baseURI));
    googleError = module.googleErrorMessage;
    googleAuth = await module.createGoogleAuth();
    $('google-sign-in').disabled = !initialStateReady;
    $('google-button-label').textContent = 'Tiếp tục với Google';
  } catch {
    $('google-sign-in').disabled = !initialStateReady;
    $('google-button-label').textContent = 'Thử kết nối lại Google';
    $('google-auth-error').textContent = 'Không tải được đăng nhập Google. Kiểm tra mạng và thử lại.';
  }
}
async function connectGoogleFarm(user) {
  if(connectingFarm)return;
  connectingFarm=true;setupNotice('Đang kết nối trò chơi…');$('service-notice').querySelector('button').disabled=true;
  try{const backend=await createFirestoreFarm(user);const value=await backend.load(new URLSearchParams(location.search).get('ref') || '');if(googleUser?.uid!==user.uid)return;farmBackend=backend;setState(value);$('service-notice').hidden=true;}
  catch(error){if(googleUser?.uid!==user.uid)return;farmBackend=null;state=null;setupNotice(farmError(error));render();}
  finally{connectingFarm=false;}
}
async function acceptGoogleUser(user, restoring = false) {
  googleUser=user;
  if(backendUnavailable)await connectGoogleFarm(user);
  else setState(await api('google',{idToken:await user.getIdToken(),referrer:new URLSearchParams(location.search).get('ref')}));
  render();
  if ($('auth-dialog').open) $('auth-dialog').close();
  if (!restoring) {
    const next=afterAuth;afterAuth=null;
    toast(state?'Đăng nhập thành công!':'Đã đăng nhập Google. Đang chờ kết nối dữ liệu.');
    if(next)next();else go('home');
  }
}
$('google-sign-in').onclick = async () => {
  if(signingInGoogle) return;
  $('google-auth-error').textContent='';
  if(!googleAuth) { await loadGoogleAuth(); return; }
  signingInGoogle=true; $('google-sign-in').disabled=true;
  try {
    // Start the popup before awaiting token exchange or other network calls.
    const signingIn = googleAuth.signIn();
    const user = await signingIn;
    await acceptGoogleUser(user);
  } catch(error) { $('google-auth-error').textContent=googleError(error); }
  finally { signingInGoogle=false; $('google-sign-in').disabled=false; }
};
async function init(){
  render();
  const googleReady=loadGoogleAuth();
  try { const res=await fetch(new URL('./public/banks.json', document.baseURI));if(!res.ok)throw new Error();bankList=await res.json();for(const bank of bankList){const o=node('option','',`${bank.shortName} — ${bank.name}`);o.value=bank.code;$('bank').append(o);} }catch{toast('Chưa tải được danh sách ngân hàng. Vui lòng tải lại trang.');}
  try{setState(await api('state'));}catch(e){if(e.status!==401)toast(e.message);}
  initialStateReady = true;
  await googleReady;
  $('google-sign-in').disabled = false;
  if(!state && googleAuth?.currentUser()) {
    try { await acceptGoogleUser(googleAuth.currentUser(),true); }
    catch(error) { $('google-auth-error').textContent=googleError(error); }
  }
  navigate();
}
setInterval(updateClock,1000);
setInterval(()=>{if(state && !farmBackend && document.visibilityState==='visible')refresh();},30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible' && state)refresh();});
initializeAdvertising();
init();
