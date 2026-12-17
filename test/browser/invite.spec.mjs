import { test, expect } from './fixtures.mjs';

test('Friends link records one referral across repeated visits', async ({page}, info) => {
  const register = async name => {
    const response = await page.request.post('/api/register', {
      data: {username:name + info.project.name, name, password:'example-password'}
    });
    expect(response.ok()).toBeTruthy();
  };
  await register('host');
  await page.goto('/');
  await page.locator('[data-action="friends"]').click();
  const link = page.locator('#invite-link');
  await expect(link).toHaveValue(/\?ref=\d+$/);
  const url = await link.inputValue();
  await page.request.post('/api/logout',{data:{}});
  await register('guest');
  for (let i = 0; i < 2; i++) {
    await page.goto(url);
    await expect(page).toHaveURL(/\/$/);
  }
  await page.request.post('/api/login', {
    data:{username:'host' + info.project.name,password:'example-password'}
  });
  await page.goto('/#friends');
  await expect(page.locator('#invite-count')).toHaveText('1');
  await expect(page.locator('#invite-list')).toContainText('guest');
  await expect(page.locator('[data-coins]').first()).toHaveText('10');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
