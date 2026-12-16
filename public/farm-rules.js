export const LAY_INTERVAL = 60 * 60 * 1000;
export const BASE_EGGS = 3;
export const EGG_COINS = 2;
export const CHICKEN_PRICE = 100;
export const NEST_PRICE = 500;
export const UPGRADE_PRICES = Object.freeze([3000, 9000, 27000, 81000, 405000]);
export const MAX_LEVEL = 5;
export const MAX_CAPACITY = 100;
export function eggsPerBatch(level = 0) {
  if (!Number.isInteger(level) || level < 0 || level > MAX_LEVEL) throw new Error('Cấp gà không hợp lệ.');
  return BASE_EGGS * 2 ** level;
}
export function nextExpansionPrice(price) {
  const next = Math.ceil(price * 2.5);
  if (!Number.isSafeInteger(next)) throw new Error('Đã đạt giới hạn giá mở rộng.');
  return next;
}
export function elapsedBatches(lastLaid, now = Date.now()) {
  return Math.max(0, Math.floor((now - lastLaid) / LAY_INTERVAL));
}
