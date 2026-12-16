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
  await expect(page.locator('#purse')).toContainText('xu thử');
  await page.screenshot({ path: info.outputPath('pit.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (let i = 1; i <= 3; i++) {
    await page.getByRole('button', { name: 'Đào xuống' }).click();
    await expect(page.locator('.depth')).toContainText(i + '/1.000');
    await page.getByRole('button', { name: 'Đi xuống' }).click();
    if (i === 1) await page.getByRole('button', { name: 'Đặt đuốc' }).click();
    await expect(page.locator('.depth')).toContainText('Tầng ' + i + '/120');
  }
  await page.getByRole('button', { name: 'Về shop' }).click();
  await page.getByText('Bán +1').click();
  await expect(page.locator('#purse')).toContainText('1 xu');
  await page.locator('#booth-dialog .close').click();
  await page.reload();
  await expect(page.locator('#purse')).toContainText('1 xu');
  await page.locator('#camp-open').click();
  await page.locator('#npc-menu').getByText('Cuốc').click();
  await expect(page.locator('#booth-dialog')).toContainText('Cuốc kim cương');
  expect(errors).toEqual([]);
});
test('Landscape, portrait fallback, blackout, giftcode and return to main lobby', async ({
  page,
}, info) => {
  await page.goto('/#mine');
  await page.getByLabel('Tên thợ mỏ').fill('An');
  await page.getByText('Bắt đầu đào').click();
  const pit = page.locator('#pit');
  await expect(pit).toBeVisible();
  const pixel = () =>
    pit.evaluate((c) => Array.from(c.getContext('2d').getImageData(216, 250, 1, 1).data));
  expect(await pixel()).toEqual([0, 0, 0, 255]);
  for (const [width, height] of [
    [844, 390],
    [640, 320],
    [360, 740],
    [1024, 768],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    const clipped = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll('.mine-grid button,.mine-grid a,#pit,.vitals,.depth,#mine-msg'),
      )
        .filter((n) => {
          const r = n.getBoundingClientRect();
          return (
            r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5
          );
        })
        .map((n) => n.outerHTML.slice(0, 60)),
    );
    expect(clipped).toEqual([]);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByRole('button', { name: 'Đi xuống' }).click();
  await expect(page.locator('.depth')).toContainText('Trại · 0/1.000');
  await page.getByRole('button', { name: 'Đào xuống' }).click();
  await expect(page.locator('.depth')).toContainText('1/1.000');
  await page.getByRole('button', { name: 'Đi xuống' }).click();
  await page.getByRole('button', { name: 'Đào xuống' }).click();
  await expect(page.locator('#mine-msg')).toContainText('Quá tối');
  await page.getByRole('button', { name: 'Đặt đuốc' }).click();
  await expect
    .poll(() => pit.evaluate((c) => Array.from(c.getContext('2d').getImageData(216, 216, 1, 1).data)))
    .not.toEqual([0, 0, 0, 255]);
  expect(await pixel()).toEqual([0, 0, 0, 255]);
  await page.screenshot({ path: info.outputPath('torch.png') });
  await page.getByRole('button', { name: 'Giftcode' }).click();
  await expect(page.locator('#booth-body')).toContainText('đăng nhập Google');
  await page.locator('#booth-dialog .close').click();
  await page.locator('.mine-bar a').click();
  await expect(page.locator('#view-home')).toBeVisible();
  await expect(page.locator('.game-card')).toHaveCount(2);
});
