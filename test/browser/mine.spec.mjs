import { test, expect } from './fixtures.mjs';
test('Arcade, trial mine, pick, sale and local save', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.game-card')).toHaveCount(2);
  await page.locator('[data-action=mine]').click();
  const name = page.getByLabel('Tên thợ mỏ');
  await name.fill('Thợ123');
  await page.getByText('Bắt đầu đào').click();
  await expect(page.getByText(/Hãy dùng tên/)).toBeVisible();
  await name.fill('Mây Trắng');
  await page.getByText('Bắt đầu đào').click();
  const pit = page.locator('#pit');
  await expect(pit).toBeVisible();
  await expect(page.locator('#mode')).toContainText('xu thử');
  await page.locator('.console').screenshot({ path: info.outputPath('pit.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (let i = 1; i <= 3; i++) {
    await page.getByText('↓ Đào').click();
    await expect(page.locator('.depth')).toContainText(i + '/1.000');
    await page.getByText('↓ Đào').click();
    await expect(page.locator('.depth')).toContainText('Tầng ' + i + '/120');
  }
  await page.getByText('↑ Về shop').click();
  await page.getByText('Bán +1').click();
  await expect(page.locator('#purse')).toContainText('1 xu');
  await page.locator('#booth-dialog .close').click();
  await page.reload();
  await expect(page.locator('#purse')).toContainText('1 xu');
  await page.locator('#npc-menu').getByText('Cuốc').click();
  await expect(page.locator('#booth-dialog')).toContainText('Cuốc kim cương');
  expect(errors).toEqual([]);
});
