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
  1, 6, 9, 13, 20, 3000, 20, 30, 25, 20, 70, 600, 1500, 700, 400, 1500, 3700, 2800, 1700, 5000, 9000,
  8000, 4600,
];
export const picks = ['Cuốc gỗ', 'Cuốc sắt', 'Cuốc kim cương'],
  cost = [0, 5000, 20000],
  times = [500, 1500, 3000, 4000, 7000, 15000];
export const colors = ['#a1abc6', '#ff8958', '#e3d8c4', '#ffca32', '#41e9ef', '#eb75ff'];
export const WIDTH = 40,
  HEIGHT = 170,
  FLOOR = 6760,
  LAYER = 520,
  PERIOD = 1200000,
  LEASE = 90000;
export const epoch = (now) => Math.floor(now / PERIOD);
export const seedFor = (room, round) => (round * 73 + Number(room) * 397) % 10000;
export const stock = (p) => (p.starter ?? 20) + (p.bag[6] || 0);
export function terrain(room, round, layers = [], base = room) {
  const dug = {},
    torches = {};
  for (const layer of layers)
    if (layer.round === round) {
      Object.assign(dug, layer.dug);
      Object.assign(torches, layer.torches);
    }
  return { room, round, seed: seedFor(base, round), dug, torches };
}
// Each band of 13 rows contains a 5 × 4 cavern and 500 solid cells.
const thresholds = [
  [500, 500, 500, 500, 500],
  [475, 500, 500, 500, 500],
  [465, 500, 500, 500, 500],
  [435, 480, 500, 500, 500],
  [420, 475, 500, 500, 500],
  [400, 460, 490, 500, 500],
  [395, 450, 485, 500, 500],
  [380, 435, 475, 495, 500],
  [370, 420, 465, 490, 500],
  [357, 402, 452, 482, 497],
  [340, 380, 435, 470, 495],
  [333, 363, 413, 455, 490],
  [330, 355, 395, 445, 485],
];
export function cave(seed, b) {
  return (
    b * LAYER + ((seed + 17 * b * b) % 36) + 40 * (4 + ((Math.floor(seed / 36) + b * b + 3 * b) % 5))
  );
}
export function ore(seed, i) {
  if (i >= FLOOR) return 6;
  if (i < 0) return -1;
  const b = Math.floor(i / LAYER),
    d = i - cave(seed, b);
  if (d >= 0 && d <= 124 && d % 40 < 5) return -1;
  const k =
    (i % LAYER) - 5 * Number(d >= 5) - 5 * Number(d >= 45) - 5 * Number(d >= 85) - 5 * Number(d >= 125);
  const r = (((k * 137 + seed + 13 * b) % 500) * 173 + (seed % 19) * b) % 500;
  const t = thresholds[b].findIndex((v) => r < v);
  // Floors are one-indexed. One candidate per eligible round, never inside a cave.
  if (seed % 4 === 0 && i === 6440 + (Math.floor(seed / 4) % 320)) return 5;
  if (t >= 3 || t < 0) {
    if (i < 5160) return 0;
    return i >= 5960 && (t === 4 || t < 0) ? 4 : 3;
  }
  return t;
}
// A generated cavern stays behind stone until a tunnel touches its perimeter.
export function seenCave(p, i) {
  const start = cave(p.seed, Math.floor(i / LAYER));
  const x = start % 40;
  for (let n = 0; n < 5; n++) if (start - 40 + n in p.dug || start + 160 + n in p.dug) return true;
  for (let n = 0; n < 4; n++)
    if ((x && start + 40 * n - 1 in p.dug) || (x < 35 && start + 40 * n + 5 in p.dug)) return true;
  return false;
}
export const empty = (p, i) => i < FLOOR && (i < 0 || i in p.dug || ore(p.seed, i) < 0);
export function revealed(p, i) {
  return i in p.dug || (i >= 0 && empty(p, i) && seenCave(p, i));
}
export function start(name, seed, now) {
  return {
    name,
    starter: 20,
    room: '',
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
      check(i >= 0 && Number.isInteger(i) && i < FLOOR && !empty(p, i), 'Ô đã trống.');
      check(t <= [1, 3, 5][p.pick], 'Cần ' + picks[t <= 3 ? 1 : 2] + ' để đào ' + names[t] + '.');
      n.dug = { ...p.dug, [i]: true };
      n.bag[t] = (p.bag[t] || 0) + 1;
      n.last = now;
      if (Object.keys(n.dug).length === 6500) n.coins += 20;
      break;
    }
    case 'torch': {
      check(
        Number.isInteger(arg) && arg >= 0 && arg < FLOOR && empty(p, arg),
        'Hãy chọn ô trống trong mỏ.',
      );
      check(!p.torches?.[arg], 'Ô này đã có đuốc.');
      check(stock(p) > 0, 'Đã hết đuốc. Mua thêm tại quầy Đồ dùng.');
      if (n.starter > 0) n.starter--;
      else if (n.bag[6] === 1) delete n.bag[6];
      else n.bag[6]--;
      n.torches = { ...p.torches, [arg]: true };
      n.last = now;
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
      check(arg >= 7 && arg <= 10, 'Vật phẩm không hợp lệ.');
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
