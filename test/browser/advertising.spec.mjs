import {test,expect} from './fixtures.mjs';
test('ads are disabled without a sponsor; layout preview makes no reward requests',async({page})=>{
  const rewardRequests=[];page.on('request',r=>{if(r.method()==='POST' && /\/api\/(collect|buy|upgrade|expand|withdraw)/.test(r.url()))rewardRequests.push(r.url());});
  await page.goto('/');await expect(page.locator('[data-ad-placement="home"]')).toBeHidden();
  await expect(page.locator('[data-ad-placement="farm"]')).toBeHidden();
  await page.goto('/?ad-preview=1');
  await expect(page.locator('[data-ad-placement="home"]')).toBeVisible();
  await expect(page.locator('.ad-preview')).toContainText('chưa có doanh thu');
  await expect(page.locator('.ad-creative')).toHaveCount(0);
  await page.goto('/?ad-preview=1#farm');
  await expect(page.locator('#auth-dialog')).toBeVisible();await page.locator('[data-close="auth-dialog"]').click();
  await expect(page.locator('[data-ad-placement="home"]')).toBeHidden();
  await expect(page.locator('[data-ad-placement="farm"]')).toBeVisible();
  const distance=await page.evaluate(()=>document.querySelector('[data-ad-placement="farm"]').getBoundingClientRect().top-document.querySelector('.farm-layout').getBoundingClientRect().bottom);
  expect(distance).toBeGreaterThanOrEqual(150);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(rewardRequests).toEqual([]);
});
test('contracted direct banner has clear label, secure external link and no game reward',async({page})=>{
  await page.goto('/');
  await page.evaluate(async()=>{const {initializeAdvertising}=await import('/public/advertising.js');initializeAdvertising({enabled:true,provider:'direct',placements:{home:{imageUrl:'./public/farm.svg',destinationUrl:'https://advertiser.example/',advertiser:'Nhà tài trợ thử nghiệm',alt:'Banner thử nghiệm'}}});});
  const slot=page.locator('[data-ad-placement="home"]');await expect(slot).toBeVisible();
  await expect(slot.locator('.ad-label')).toHaveText('Quảng cáo');
  await expect(slot.locator('a')).toHaveAttribute('href','https://advertiser.example/');
  await expect(slot.locator('a')).toHaveAttribute('rel','sponsored noopener noreferrer');
  await expect(slot.locator('img')).toHaveAttribute('loading','lazy');
  await expect(page.locator('.balance-chip [data-coins]')).toHaveText('0');
});
