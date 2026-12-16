// IDs 0–5 are minerals, 6–10 supplies, 11–22 equipment grouped by material.
export const names = [
  'Đá',
  'Đồng',
  'Sắt',
  'Vàng',
  'Kim cương',
  'Rainbow',
  'Đuốc',
  'Thịt heo',
  'Bánh mì',
  'Nước khoáng',
  'Nước tăng lực',
  ...['da', 'bạc', 'kim cương'].flatMap((m) => ['Mũ', 'Áo', 'Quần', 'Giày'].map((s) => s + ' ' + m)),
];
export const prices = [
  1, 6, 9, 13, 20, 50, 20, 30, 25, 20, 70, 600, 1500, 700, 400, 1500, 3700, 2800, 1700, 5000, 9000, 8000,
  4600,
];
export const picks = ['Cuốc gỗ', 'Cuốc sắt', 'Cuốc kim cương'],
  cost = [0, 5000, 20000],
  times = [500, 1500, 3000, 4000, 7000, 15000];
export const colors = ['#a1abc6', '#ff8958', '#e3d8c4', '#ffca32', '#41e9ef', '#eb75ff'];
const thresholds = [
  [100, 100, 100, 100, 100],
  [90, 100, 100, 100, 100],
  [85, 100, 100, 100, 100],
  [80, 95, 100, 100, 100],
  [80, 90, 100, 100, 100],
  [78, 88, 98, 100, 100],
  [75, 83, 95, 100, 100],
  [74, 80, 90, 97, 100],
  [70, 74, 82, 92, 99],
  [68, 70, 75, 86, 96],
];
// 10 strata, each with a 4x2 cavern. Permuting the 100 solid cells preserves exact quotas.
export function cave(seed, b) {
  return ((seed + 17 * b * b) % 6) + 9 * (3 + ((Math.floor(seed / 6) + b * b + 3 * b) % 7)) + 108 * b;
}
export function ore(seed, i) {
  const b = Math.floor(i / 108),
    j = i % 108,
    d = i - cave(seed, b);
  if (d >= 0 && d <= 12 && d % 9 < 4) return -1;
  const k = j - (d >= 4 ? 4 : 0) - (d >= 13 ? 4 : 0),
    r = (k * 37 + seed + 13 * b) % 100;
  const type = thresholds[b].findIndex((t) => r < t);
  return type < 0 ? 5 : type;
}
export const empty = (p, i) => i < 0 || i in p.dug || ore(p.seed, i) < 0;
export function start(name, seed, now) {
  return {
    name,
    seed,
    round: 1,
    dug: {},
    bag: {},
    slots: 8,
    gear: ['-', '-', '-', '-'],
    pick: 0,
    coins: 0,
    last: now,
    energy: null,
    op: 'join',
    arg: 0,
    trade: '',
  };
}
export const tier = (k) => (k === '-' ? 0 : Math.floor((+k - 11) / 4) + 1);
export function stats(p, now = Date.now()) {
  const set = p.gear.map(tier),
    full = set.every((n) => n === set[0]) ? set[0] : 0;
  const bonus = Math.min(
    12,
    set.reduce((a, n) => a + [0, 1, 1.5, 4][n], 0),
  );
  const energy = (p.energy?.toMillis?.() ?? p.energy) + 60000 > now && p.energy != null;
  return {
    hp: [500, 535, 575, 650][full],
    bonus,
    energy,
    speed: ([1, 1.002, 2][p.pick] * (100 + bonus + (energy ? 20 : 0))) / 100,
  };
}
export function sale(k, count) {
  return Math.floor(count / (+k === 0 ? 3 : 1)) * prices[k];
}
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
export function apply(p, op, arg, now, trade = '') {
  const n = { ...p, op, arg, trade, bag: { ...p.bag }, gear: [...p.gear] },
    k = String(arg),
    qty = p.bag[k] || 0;
  const spend = (x) => {
    check(n.coins >= x, 'Không đủ xu trong mỏ. Chuyển xu từ ví tại quầy quặng.');
    n.coins -= x;
  };
  function take(count) {
    check(qty >= count, 'Thiếu vật phẩm.');
    if (qty === count) delete n.bag[k];
    else n.bag[k] -= count;
  }
  switch (op) {
    case 'dig': {
      const i = arg,
        t = ore(p.seed, i);
      check(i >= 0 && i < 1080 && !empty(p, i), 'Ô đã trống.');
      check(t <= [1, 3, 5][p.pick], 'Cần ' + picks[t <= 3 ? 1 : 2] + ' để đào ' + names[t] + '.');
      n.dug = { ...p.dug, [i]: true };
      n.bag[t] = (p.bag[t] || 0) + 1;
      n.last = now;
      if (Object.keys(n.dug).length === 1000) {
        n.dug = {};
        n.coins += 20;
        n.round++;
        n.seed = (p.seed + 73) % 10000;
      }
      break;
    }
    case 'sell': {
      const value = sale(k, qty);
      check(value > 0, 'Cần ít nhất 3 đá.');
      take(arg === 0 ? qty - (qty % 3) : qty);
      n.coins += value;
      break;
    }
    case 'buy':
      check(arg >= 6 && arg < 23 && (arg < 11 || !qty), 'Bạn đã có món này.');
      spend(prices[arg]);
      n.bag[k] = qty + 1;
      break;
    case 'pick':
      check(arg > p.pick && arg <= 2, 'Chỉ được nâng cấp cuốc.');
      spend(cost[arg]);
      n.pick = arg;
      break;
    case 'slot':
      check(p.slots < 20, 'Đã đủ 20 ô.');
      spend(5000);
      n.slots++;
      break;
    case 'wear': {
      check(qty && arg >= 11, 'Chưa có trang bị.');
      const s = (arg - 11) % 4;
      n.gear[s] = p.gear[s] === k ? '-' : k;
      break;
    }
    case 'use':
      check(arg >= 6 && arg <= 10, 'Vật phẩm không hợp lệ.');
      take(1);
      if (arg === 10) n.energy = now;
      break;
    case 'bank':
      check(Number.isSafeInteger(arg) && arg !== 0, 'Nhập số xu nguyên dương.');
      spend(-arg);
      break;
    default:
      throw Error('Thao tác không hợp lệ.');
  }
  check(Object.keys(n.bag).length <= n.slots, 'Balo đầy. Hãy bán quặng hoặc mở ô.');
  return n;
}
export function validName(s) {
  return (
    /^[a-zA-ZÀ-ỹĐđ ]{1,15}$/u.test(s) &&
    /^[\p{L}]+(?: [\p{L}]+)*$/u.test(s) &&
    !/(ditme|dume|duma|ducme|concac|conlon|concu|buoi|chodu|chode|dcm|^dm$|vcl|fuck|shit|cunt|sex|loz|ditcu|^dit$|concho|matlon|cak|bucu|cc$|^lon$|^cac$)/.test(
      s
        .normalize('NFD')
        .replace(/\p{M}| /gu, '')
        .toLowerCase()
        .replaceAll('đ', 'd'),
    )
  );
}
export const validChat = (s) =>
  /^[\p{L}0-9 ,!?+()\-]{1,100}$/u.test(s) && !/(https?|www|ftp|mailto)/i.test(s) && !!s.trim();
