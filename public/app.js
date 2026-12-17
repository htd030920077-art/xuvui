import { initializeAdvertising } from './advertising.js';
import { createFirestoreFarm } from './firestore-farm.js?v=11';
const $ = id => document.getElementById(id);
const fmt = n => Number(n || 0).toLocaleString('vi-VN');
const date = n => new Date(n).toLocaleDateString('vi-VN');
const labels = {home:'Trang chủ',friends:'Bạn bè',mine:'Mỏ khoáng sản',wallet:'Ví tiền',profile:'Tôi'};
let state = null, page = 'home', authMode = 'register', afterAuth = null, timeOffset = 0, bankList = [], pendingWithdrawal = null, refreshing = false;
let pendingInvite = new URLSearchParams(location.search).get('ref');
if (!/^[A-Za-z0-9_-]{1,128}$/.test(pendingInvite || '')) pendingInvite = '';
try {
  if (pendingInvite) localStorage.setItem('xv-invite', pendingInvite);
  else pendingInvite = localStorage.getItem('xv-invite') || '';
} catch {}
function completeInvite(value) {
  if (pendingInvite) {
    if (value.inviteFailed) toast('Chưa ghi nhận được link mời. Vui lòng thử lại sau.');
    else {
      pendingInvite = '';
      try { localStorage.removeItem('xv-invite'); } catch {}
      const url = new URL(location.href);
      url.searchParams.delete('ref');
      history.replaceState(null,'',url);
    }
  }
  setState(value);
}
let toastTimer;
let backendUnavailable = false;
let farmBackend = null, connectingFarm = false;
let initialStateReady = false;
let googleAuth = null, googleUser = null, googleError = error => error?.message || 'Chưa thể kết nối Google.', signingInGoogle = false;
const serviceMessage = 'Đăng nhập Google để lưu tiến trình và sử dụng ví.';
function setupNotice(message) { const box=$('service-notice'); box.replaceChildren(node('p','',message)); const retry=node('button','setup-retry','Kết nối lại'); retry.type='button';retry.onclick=()=>googleUser ? connectGoogleFarm(googleUser) : askAuth(()=>go(page));box.append(retry);box.hidden=false; }
function farmError(error) { if(['permission-denied','failed-precondition','not-found'].includes(error?.code))return 'Chưa kết nối được dữ liệu trò chơi. Vui lòng thử lại sau.';if(error?.code==='unavailable')return 'Mất kết nối trò chơi. Vui lòng kiểm tra mạng rồi thử lại.';return error?.message || 'Chưa thể kết nối trò chơi.'; }
function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true,4500); }
async function api(path, data) {
  if(farmBackend && ['state','withdraw'].includes(path)) { try { return await farmBackend.request(path,data); } catch(error) {throw new Error(farmError(error));} }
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
function requireAccount(fn) { if (!state) { if (googleUser) return toast('Ví chưa kết nối. Nhấn Kết nối lại để thử lại.'); return askAuth(fn); } return fn(); }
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
 const {mountMine}=await import('./mine.js?v=11');
 if(key===mineKey)stopMine=mountMine(root,farmBackend?.mine,()=>askAuth(()=>go(location.hash.slice(1))),async()=>{const backend=farmBackend;if(backend){const value=await backend.request('state');if(backend===farmBackend)setState(value)}},!!googleUser);
 }catch(e){root.textContent='Không tải được mỏ. Vui lòng tải lại trang.';console.error(e)}
}
function navigate() {
  page=location.hash.slice(1).split('?')[0] || 'home'; if(!Object.hasOwn(labels,page)) page='home';
  document.querySelectorAll('.view').forEach(el => el.hidden = el.id !== `view-${page}`);
  document.querySelectorAll('[data-nav]').forEach(el => { const active = el.dataset.nav === (page==='mine' ? 'home' : page); el.classList.toggle('active',active); if (active) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current'); });
  $('page-label').textContent=labels[page];
  document.title=`${labels[page]} — Xu Vui`;
  if (['wallet','profile','friends'].includes(page) && !state && !(page==='profile' && googleUser)) { if (googleUser) toast('Ví chưa kết nối.'); else askAuth(null); }
  if(page==='friends' && state)refresh();
  syncMine();
  window.scrollTo(0,0);
}
function go(target) { if (location.hash === `#${target}`) navigate(); else location.hash=target; }
function render() {
  syncMine();
  const u = state?.user;
  const name = u?.display_name || googleUser?.displayName || 'bạn mới';
  textAll('[data-name]',name);textAll('[data-coins]',fmt(u?.coins));
  $('account-button').textContent = u || googleUser ? name[0].toUpperCase() : '☺';
  $('account-button').setAttribute('aria-label',u || googleUser ? `Tài khoản ${name}` : 'Đăng nhập');
  $('vnd-balance').textContent = `${fmt((u?.coins || 0)/10)} VNĐ`;
  const config = state?.config || {minWithdraw:2000,withdrawStep:2000,withdrawalsEnabled:false};
  $('withdraw-fields').disabled = !u || !config.withdrawalsEnabled;
  $('withdraw-amount').min=config.minWithdraw; $('withdraw-amount').step=config.withdrawStep;
  $('withdraw-notice').textContent = config.withdrawalsEnabled ? `Rút từ ${fmt(config.minWithdraw)} VNĐ, theo bội số 2.000 VNĐ. Mỗi 2.000 VNĐ cần 20.000 xu. Chỉ một lệnh chờ duyệt tại một thời điểm.` : 'Cổng rút tiền chưa mở: chủ trang đang thiết lập chi trả ngân hàng. Quy định: tối thiểu 2.000 VNĐ, số tiền là bội số 2.000 VNĐ; mỗi 2.000 VNĐ cần 20.000 xu.';
  $('profile-username').textContent=u?.email || googleUser?.email || (u ? `@${u.username}` : '');
  $('joined-date').textContent=u ? date(u.created_at) : googleUser?.metadata?.creationTime ? date(googleUser.metadata.creationTime) : '—'; $('farmer-id').textContent=u ? (state.provider==='firestore' ? u.id : `XV${String(u.id).padStart(6,'0')}`) : googleUser?.uid || '—';
  const link = new URL(location.pathname,location.origin);
  if (u) link.searchParams.set('ref',u.id);
  $('invite-link').value = u ? link.href : '';
  $('invite-count').textContent = fmt(state?.friendCount);
  const invited = $('invite-list');
  invited.replaceChildren();
  if (!state?.friends?.length) empty(invited,'♧','Bạn chưa mời ai.');
  for (const friend of state?.friends || [])
    invited.append(listRow(friend.display_name,date(friend.created_at),''));
  const ledger=$('ledger-list'); ledger.replaceChildren();
  if (!state?.ledger.length) empty(ledger,'🧺','Giao dịch ví và mỏ sẽ xuất hiện ở đây.');
  else for (const l of state.ledger) { const row=listRow(l.note,`${date(l.created_at)} · ${new Date(l.created_at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})}`,l.coins ? `${l.coins > 0 ? '+' : ''}${fmt(l.coins)} xu` : '—',l.coins>0); if(l.coins<0) row.lastChild.className='negative'; ledger.append(row); }
  const withdrawals=$('withdrawal-list');withdrawals.replaceChildren();
  const status={pending:'Chờ duyệt',paid:'Đã chi trả',rejected:'Đã từ chối · hoàn xu'};
  if (!state?.withdrawals.length) empty(withdrawals,'▱','Bạn chưa có yêu cầu rút tiền.');
  else for(const w of state.withdrawals) { const row=listRow(`${fmt(w.amount)} VNĐ · ${status[w.status]}`,`${w.bank} · ${w.account} · ${date(w.created_at)}${w.reference ? ` · ${w.reference}` : ''}`,`#${w.id}`,w.status==='paid');withdrawals.append(row); }
}
async function refresh() {
  if (refreshing) return;
  refreshing=true;
  try { setState(await api('state')); }
  catch(e) { if (e.status===401) {state=null;render(); if(!['home','mine'].includes(page))askAuth(null);} }
  finally { setTimeout(()=>refreshing=false,5000); }
}
window.addEventListener('hashchange',navigate);
$('copy-invite').onclick=()=>requireAccount(async()=>{
  const input = $('invite-link');
  try {
    await navigator.clipboard.writeText(input.value);
    toast('Đã sao chép link mời.');
  } catch {
    input.focus();
    input.select();
    toast('Hãy sao chép link đã chọn.');
  }
});
$('share-invite').hidden = !navigator.share;
$('share-invite').onclick=()=>requireAccount(async()=>{
  try {
    await navigator.share({title:'Xu Vui',text:'Cùng mình chơi Xu Vui nhé!',url:$('invite-link').value});
  } catch (error) {
    if(error.name !== 'AbortError') toast('Hãy sao chép link để gửi cho bạn bè.');
  }
});
document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.action.startsWith('mine')){
  if(b.dataset.action.includes('?')&&!googleUser&&backendUnavailable)return askAuth(()=>go(b.dataset.action));
  const full=document.documentElement.requestFullscreen?.({navigationUI:'hide'})
  go(b.dataset.action)
  full?.then(()=>location.hash.startsWith('#mine')&&screen.orientation?.lock?.('landscape')).catch(()=>{})
}else requireAccount(()=>go(b.dataset.action));}));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click',() => $(b.dataset.close).close()));
$('account-button').onclick=()=>{if(state || googleUser)go('profile');else askAuth(()=>go('profile'));};
function switchAuth(mode) { authMode=mode; $('name-field').hidden=mode==='login'; $('display-name').required=mode==='register'; $('register-tab').classList.toggle('selected',mode==='register'); $('login-tab').classList.toggle('selected',mode==='login'); $('password').autocomplete=mode==='register'?'new-password':'current-password'; $('auth-submit').textContent=mode==='register'?'Tạo tài khoản miễn phí →':'Đăng nhập →'; $('auth-error').textContent=''; $('auth-title').textContent=mode==='register'?'Chào mừng đến Xu Vui':'Chào mừng bạn trở lại'; $('auth-subtitle').textContent=mode==='register'?'Đăng ký miễn phí để lưu tiến trình.':'Đăng nhập để tiếp tục chơi.'; }
$('register-tab').onclick=()=>switchAuth('register'); $('login-tab').onclick=()=>switchAuth('login');
$('auth-form').onsubmit=async e=>{e.preventDefault();const b=$('auth-submit');b.disabled=true;$('auth-error').textContent='';try{const data=Object.fromEntries(new FormData(e.target));data.referrer=pendingInvite;completeInvite(await api(authMode,data));$('auth-dialog').close();$('auth-form').reset();toast(authMode==='register'?'Tạo tài khoản thành công!':'Chào mừng bạn trở lại!');const next=afterAuth;afterAuth=null;if(next)next();}catch(error){$('auth-error').textContent=error.message;}finally{b.disabled=false;}};
$('logout').onclick=async()=>{const b=$('logout');b.disabled=true;try{if(state && !farmBackend)await api('logout',{});if(googleAuth)await googleAuth.signOut();googleUser=null;state=null;farmBackend=null;afterAuth=null;render();go('home');toast('Đã đăng xuất. Hẹn gặp lại bạn!');}catch(e){toast(e.message);}finally{b.disabled=false;}};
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
  try{const backend=await createFirestoreFarm(user);const value=await backend.load(pendingInvite || '');if(googleUser?.uid!==user.uid)return;farmBackend=backend;completeInvite(value);$('service-notice').hidden=true;}
  catch(error){if(googleUser?.uid!==user.uid)return;farmBackend=null;state=null;setupNotice(farmError(error));render();}
  finally{connectingFarm=false;}
}
async function acceptGoogleUser(user, restoring = false) {
  googleUser=user;
  if(backendUnavailable)await connectGoogleFarm(user);
  else completeInvite(await api('google',{idToken:await user.getIdToken(),referrer:pendingInvite}));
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
  try{
    const current = await api('state');
    completeInvite(pendingInvite ? await api('invite',{referrer:pendingInvite}) : current);
  }catch(e){if(e.status!==401)toast(e.message);}
  initialStateReady = true;
  await googleReady;
  $('google-sign-in').disabled = false;
  if(!state && googleAuth?.currentUser()) {
    try { await acceptGoogleUser(googleAuth.currentUser(),true); }
    catch(error) { $('google-auth-error').textContent=googleError(error); }
  }
  navigate();
}
setInterval(()=>{if(state && (!farmBackend || page==='friends') && document.visibilityState==='visible')refresh();},30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible' && state)refresh();});
initializeAdvertising();
init();
