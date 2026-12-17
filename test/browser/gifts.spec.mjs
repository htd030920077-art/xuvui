import { test, expect } from './fixtures.mjs';
import { readFileSync } from 'node:fs';
test('Setup page offers the full wallet and mine rules including giftcodes', async ({ page }) => {
  await page.goto('/public/setup-firestore.html');
  await expect(page.locator('#copy-rules')).toBeEnabled();
  expect(await page.locator('#rules-text').inputValue()).toEqual(
    readFileSync('firestore.rules', 'utf8'),
  );
});
test('Admin can generate, budget, pause and hide codes on logout', async ({ page }) => {
  await page.route('**/public/firestore-farm.js*', (r) =>
    r.fulfill({
      contentType: 'text/javascript',
      body: 'export function createFirestoreFarm(){return {mine:{},listWithdrawals:async()=>[]}}',
    }),
  );
  await page.route('**/public/mine-store.js*', (r) =>
    r.fulfill({
      contentType: 'text/javascript',
      body: `
 const gifts=[]
 export function mineStore(){return {
   createGift(code,coins,limit){gifts.push({code,coins,limit,active:true,used:0})},
   listGifts(){return gifts},
   toggleGift(code,active){gifts.find(g=>g.code===code).active=active}
 }}`,
    }),
  );
  await page.goto('/public/admin-firebase.html');
  await expect(page.locator('#gift-admin')).toBeHidden();
  await page.locator('#admin-google').click();
  await page.locator('#random-gift').click();
  const code = await page.locator('[name=code]').inputValue();
  expect(code).toMatch(/^[0-9A-F]{16}$/);
  await page.locator('[name=coins]').fill('25');
  await page.locator('[name=limit]').fill('4');
  const dialog = page.waitForEvent('dialog').then(async (d) => {
    const message = d.message();
    await d.accept();
    return message;
  });
  await page.getByText('Tạo giftcode', { exact: true }).click();
  expect(await dialog).toContain('100 xu');
  await expect(page.locator('#gift-list')).toContainText(code);
  await page.getByText('Khóa mã', { exact: true }).click();
  await expect(page.locator('#gift-list')).toContainText('Mở lại');
  await page.locator('#admin-logout').click();
  await expect(page.locator('#gift-admin')).toBeHidden();
  await expect(page.locator('#gift-list')).toBeEmpty();
});

test('Setup blocks copying stale or truncated Firestore rules', async ({page})=>{
  const current=readFileSync('firestore.rules','utf8');
  for(const body of [current.replace('XU VUI V10','XU VUI V7'),current.split('// XU VUI V10 END')[0]]){
    await page.route('**/firestore.rules*',r=>r.fulfill({body}));
    await page.goto('/public/setup-firestore.html');
    await expect(page.locator('#setup-status')).toContainText('Chưa tải đủ bản V10');
    await expect(page.locator('#copy-rules')).toBeDisabled();
    await expect(page.locator('#rules-text')).toHaveValue('');
    await page.unroute('**/firestore.rules*');
  }
});
