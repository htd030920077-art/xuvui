import { test, expect } from './fixtures.mjs';
test('Arcade, trial mine, pick, sale and local save', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.game-card')).toHaveCount(1);
  expect(
    await page
      .locator('.game-card')
      .evaluate(
        (c) =>
          c.querySelector('p').getBoundingClientRect().bottom <=
          c.querySelector('b').getBoundingClientRect().top,
      ),
  ).toBe(true);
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
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('xv.mine.v1.trial')).p.bag[0]))
      .toBe(i);
    await page.getByRole('button', { name: 'Đi xuống' }).click();
    if (i === 1) await page.getByRole('button', { name: 'Đặt đuốc' }).click();
    await expect(page.locator('.depth')).toContainText('Tầng ' + i + '/170');
  }
  await page.getByRole('button', { name: 'Về shop' }).click();
  await page.getByText('Bán +1').click();
  await expect(page.locator('#purse')).toContainText('1 xu');
  await page.locator('#booth-dialog .close').click();
  await page.reload();
  await expect(page.locator('#purse')).toContainText('1 xu');
  await page.locator('#camp-open').click();
  await expect(page.locator('#ad-reward-items')).toHaveText('3 đuốc1 bánh mì1 nước lọc');
  await expect(page.locator('#watch-rewarded-ad')).toBeDisabled();
  await expect(page.locator('#ad-reward-status')).toContainText('chưa sẵn sàng');
  await page.screenshot({path:info.outputPath('supply-pack.png')});
  await page.locator('#npc-menu').getByText('Cuốc').click();
  await expect(page.locator('#booth-dialog')).toContainText('Cuốc kim cương');
  expect(errors).toEqual([]);
});
test('Landscape, portrait fallback, light and map, giftcode and return to main lobby', async ({
  page,
}, info) => {
  await page.goto('/#mine');
  await page.getByLabel('Tên thợ mỏ').fill('An');
  await page.getByText('Bắt đầu đào').click();
  const pit = page.locator('#pit');
  await expect(pit).toBeVisible();
  const pixel = () =>
    pit.evaluate((c) => Array.from(c.getContext('2d').getImageData(216, 250, 1, 1).data));
  expect(await pixel()).not.toEqual([0, 0, 0, 255]);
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
  await expect(page.locator('.depth')).toContainText('Trại · Ô 5');
  await page.getByRole('button', { name: 'Đào xuống' }).click();
  await expect(page.locator('#mine-msg')).toContainText('vào balo');
  await page.getByRole('button', { name: 'Đi xuống' }).click();
  await page.getByRole('button', { name: 'Đào xuống' }).click();
  await expect(page.locator('#mine-msg')).toContainText('vào balo');
  await page.getByRole('button', { name: 'Đặt đuốc' }).click();
  await expect
    .poll(() => pit.evaluate((c) => Array.from(c.getContext('2d').getImageData(216, 216, 1, 1).data)))
    .not.toEqual([0, 0, 0, 255]);
  expect(await pixel()).not.toEqual([0, 0, 0, 255]);
  await expect(page.locator('.quick')).toContainText('×19');
  await page.screenshot({ path: info.outputPath('torch.png') });
  await page.locator('#map-open').click();
  await page.locator('#map-list button').nth(1).click();
  await expect(page.locator('#mine-msg')).toContainText('Cuốc');
  await page.locator('#preferences').click();
  await page.locator('[name=hand]').selectOption('left');
  await page.locator('[name=fps]').selectOption('30');
  await page.locator('[name=light]').fill('125');
  await expect(pit).toHaveCSS('filter', 'brightness(1.25)');
  await page.locator('#mine-prefs .close').click();
  await page.locator('#community-open').click();
  await expect(page.locator('#social-status')).toContainText('Đăng nhập Google');
  await page.locator('#social .close').click();
  await expect(page.locator('#room-no')).toContainText('Mỏ riêng');
  await expect(page.locator('.quick')).toContainText('×19');
  await expect(page.locator('#mine-clock')).toHaveText(/↻ \d\d:\d\d/);

  await page.getByRole('button', { name: 'Giftcode' }).click();
  await expect(page.locator('#booth-body')).toContainText('đăng nhập Google');
  await page.locator('#booth-dialog .close').click();
  await page.locator('.mine-bar a').click();
  await expect(page.locator('#view-home')).toBeVisible();
  await expect(page.locator('.game-card')).toHaveCount(1);
  expect(
    await page
      .locator('.game-card')
      .evaluate(
        (c) =>
          c.querySelector('p').getBoundingClientRect().bottom <=
          c.querySelector('b').getBoundingClientRect().top,
      ),
  ).toBe(true);
});

test('A new round clears the shaft and teleports the miner while keeping inventory', async ({
  page,
}, info) => {
  await page.clock.setFixedTime(new Date('2026-08-01T11:39:59Z'));
  await page.goto('/#mine');
  await page.getByLabel('Tên thợ mỏ').fill('Nắng');
  await page.getByText('Bắt đầu đào').click();
  await expect(page.locator('#mine-clock')).toContainText('00:01');
  await page.getByRole('button', { name: 'Đào xuống' }).click();
  await expect(page.locator('#mine-msg')).toContainText('vào balo');
  await page.getByRole('button', { name: 'Đi xuống' }).click();
  await page.getByRole('button', { name: 'Đặt đuốc' }).click();
  await expect(page.locator('.quick')).toContainText('×19');
  await page.clock.setFixedTime(new Date('2026-08-01T11:40:00Z'));
  await expect(page.locator('#mine-clock')).toContainText('20:00');
  await expect(page.locator('.depth')).toContainText('Trại · Ô 5');
  await expect(page.locator('.quick')).toContainText('×19');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('xv.mine.v1.trial')));
  expect(saved.p.dug).toEqual({});
  expect(saved.p.torches).toEqual({});
  expect(saved.p.bag[0]).toEqual(1);
  await page.setViewportSize({ width: 920, height: 460 });
  await page.locator('#map-open').click();
  await page.screenshot({ path: info.outputPath('map.png') });
  await page.locator('#map-list button').nth(1).click();
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('.depth')).toContainText('Ô 12');
  await page.keyboard.up('ArrowRight');
  await expect(page.locator('#mine-msg')).toContainText('Đã tới quầy');
  await page.locator('#preferences').click();
  await page.screenshot({ path: info.outputPath('prefs.png') });
});
