import { createGoogleAuth, googleErrorMessage } from './google-auth.js';
import { createFirestoreFarm } from './firestore-farm.js?v=10';
const $ = (id) => document.getElementById(id);
function el(tag, text, className) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
}
import { mineStore } from './mine-store.js?v=10';
let auth, backend, gifts;
async function loadGifts() {
  const current = gifts,
    rows = await current.listGifts();
  if (!current || gifts !== current) return;
  $('gift-admin').hidden = false;
  $('gift-list').replaceChildren();
  for (const g of rows) {
    const row = el('div', undefined, 'admin-row'),
      toggle = el('button', g.active ? 'Khóa mã' : 'Mở lại', 'btn secondary');
    row.append(
      el('strong', g.code),
      el('p', g.coins.toLocaleString('vi-VN') + ' xu · ' + g.used + '/' + g.limit + ' lượt'),
      toggle,
    );
    toggle.onclick = async () => {
      toggle.disabled = true;
      try {
        await current.toggleGift(g.code, !g.active);
        await loadGifts();
      } catch (e) {
        error(e);
      } finally {
        toggle.disabled = false;
      }
    };
    $('gift-list').append(row);
  }
}
$('random-gift').onclick = () => {
  $('new-gift').elements.code.value = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) =>
    b.toString(16).padStart(2, '0'),
  )
    .join('')
    .toUpperCase();
};
$('new-gift').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target,
    { code, coins, limit } = f.elements;
  if (
    !confirm(
      'Tạo mã ' +
        code.value.toUpperCase() +
        ' với ngân sách tối đa ' +
        (coins.value * limit.value).toLocaleString('vi-VN') +
        ' xu?',
    )
  )
    return;
  const b = f.querySelector('button.btn:not(.secondary)');
  b.disabled = true;
  try {
    await gifts.createGift(code.value, +coins.value, +limit.value);
    $('gift-status').textContent = 'Đã tạo ' + code.value.toUpperCase();
    f.reset();
    await loadGifts();
  } catch (err) {
    $('gift-status').textContent = err.message;
  } finally {
    b.disabled = false;
  }
};

function error(e) {
  $('admin-error').textContent =
    e.code === 'permission-denied'
      ? 'Tài khoản Google này chưa có quyền hoặc Rules đã cũ. Kiểm tra adminUid trong cấu hình Firestore.'
      : e.code?.startsWith('auth/')
        ? googleErrorMessage(e)
        : e.message;
}
async function load() {
  const rows = await backend.listWithdrawals();
  gifts = mineStore(backend.mine);
  loadGifts().catch(error);
  $('admin-list').replaceChildren();
  if (!rows.length) $('admin-list').append(el('p', 'Chưa có lệnh rút tiền.', 'muted'));
  for (const w of rows) {
    const row = el('article', undefined, 'admin-row');
    row.append(
      el(
        'h3',
        `${w.amount.toLocaleString('vi-VN')} VNĐ · ${{ pending: 'Chờ duyệt', paid: 'Đã chi trả', rejected: 'Đã từ chối' }[w.status]}`,
      ),
      el('p', `#${w.id}`),
      el('p', `${w.bank} · ${w.account} · ${w.holder}`),
      el('p', `UID: ${w.userId}`, 'muted'),
    );
    if (w.reference) row.append(el('p', w.reference, 'muted'));
    if (w.status === 'pending') {
      const controls = el('div', undefined, 'admin-controls'),
        input = el('input');
      input.placeholder = 'Mã giao dịch chuyển khoản / lý do từ chối';
      input.maxLength = 120;
      input.setAttribute('aria-label', `Tham chiếu lệnh ${w.id}`);
      controls.append(input);
      for (const [status, label] of [
        ['paid', 'Đã chuyển tiền'],
        ['rejected', 'Từ chối & hoàn xu'],
      ]) {
        const button = el('button', label, status === 'paid' ? 'btn' : 'btn secondary');
        button.onclick = async () => {
          if (input.value.trim().length < 3) {
            $('admin-error').textContent = 'Nhập mã giao dịch hoặc lý do từ chối (ít nhất 3 ký tự).';
            input.focus();
            return;
          }
          if (
            !confirm(
              status === 'paid'
                ? `Bạn đã chuyển ${w.amount.toLocaleString('vi-VN')} VNĐ đến ${w.bank} - ${w.account}?`
                : `Từ chối lệnh và hoàn ${w.coins.toLocaleString('vi-VN')} xu?`,
            )
          )
            return;
          button.disabled = true;
          try {
            await backend.reviewWithdrawal(w.id, status, input.value);
            $('admin-error').textContent = '';
            await load();
          } catch (e) {
            error(e);
            button.disabled = false;
          }
        };
        controls.append(button);
      }
      row.append(controls);
    }
    $('admin-list').append(row);
  }
}
async function accept(user) {
  $('admin-identity').textContent = `${user.email} · UID: ${user.uid}`;
  backend = await createFirestoreFarm(user);
  $('admin-refresh').disabled = false;
  $('admin-logout').disabled = false;
  await load();
}
$('admin-google').onclick = async () => {
  try {
    const result = auth.signIn();
    await accept(await result);
  } catch (e) {
    error(e);
  }
};
$('admin-refresh').onclick = async () => {
  try {
    $('admin-error').textContent = '';
    await load();
  } catch (e) {
    error(e);
  }
};
$('admin-logout').onclick = async () => {
  try {
    await auth.signOut();
    backend = null;
    gifts = null;
    $('gift-admin').hidden = true;
    $('gift-list').replaceChildren();
    $('gift-status').textContent = '';
    $('new-gift').reset();
    $('admin-list').replaceChildren();
    $('admin-identity').textContent = 'Đã đăng xuất.';
    $('admin-refresh').disabled = true;
    $('admin-logout').disabled = true;
    $('admin-error').textContent = '';
  } catch (e) {
    error(e);
  }
};
try {
  auth = await createGoogleAuth();
  $('admin-google').disabled = false;
  if (auth.currentUser()) await accept(auth.currentUser());
  else $('admin-identity').textContent = 'Đăng nhập bằng tài khoản Google quản trị.';
} catch (e) {
  error(e);
}
