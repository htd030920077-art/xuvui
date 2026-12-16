import { test, expect } from './fixtures.mjs';
import { readFileSync } from 'node:fs';
const assets = {
  '/public/mine.svg':['public/mine.svg','image/svg+xml'],
  '/': ['index.html','text/html'],
  '/public/style.css': ['public/style.css','text/css'],
  '/public/app.js': ['public/app.js','text/javascript'],
  '/public/farm.svg': ['public/farm.svg','image/svg+xml'],
  '/public/advertising.js': ['public/advertising.js','text/javascript'],
  '/public/ad-config.js': ['public/ad-config.js','text/javascript'],
  '/public/farm-rules.js': ['public/farm-rules.js','text/javascript'],
  '/public/farm-scene.js': ['public/farm-scene.js','text/javascript'],
  '/public/firestore-farm.js': ['public/firestore-farm.js','text/javascript'],
  '/public/google-auth.js': ['public/google-auth.js','text/javascript'],
  '/public/firebase-config.js': ['public/firebase-config.js','text/javascript'],
  '/public/banks.json': ['public/banks.json','application/json']
};
for (const prefix of ['', '/xuvui']) {
  test(`GitHub Pages loads assets and explains unavailable accounts at ${prefix || '/'}`,async({page},info)=>{
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url()),path=url.pathname;
      if(url.hostname==='www.gstatic.com')return route.fallback();
      requests.push({path,method:req.method()});
      const relative=prefix && path.startsWith(prefix+'/')?path.slice(prefix.length):path;
      const file=assets[relative];
      if(file)return route.fulfill({status:200,contentType:file[1],body:readFileSync(file[0])});
      return route.fulfill({status:404,contentType:'text/html',body:'<h1>Page not found</h1>'});
    });
    await page.goto(`${prefix}/`);
    await expect(page.locator('#service-notice')).toBeVisible();
    await expect(page.locator('#service-notice')).toContainText('Đăng nhập Google');
    expect(await page.locator('.hero-art').evaluate(e=>e.complete && e.naturalWidth>0)).toBe(true);
    expect(await page.locator('.game-card').first().evaluate(e=>getComputedStyle(e).position)).toBe('relative');
    await expect(page.locator('#bank option')).toHaveCount(71);
    await page.getByRole('button',{name:/Vào nông trại/}).click();
    await expect(page.locator('#auth-dialog')).toBeVisible();
    await expect(page.locator('#legacy-auth')).not.toBeVisible();
    await expect(page.locator('#google-sign-in')).toBeEnabled();
    if(!prefix)await page.screenshot({path:`test-results/${info.project.name}-google-login.png`});
    await page.getByRole('button',{name:'Tiếp tục với Google'}).click();
    await expect(page.locator('#auth-dialog')).not.toBeVisible();
    await expect(page.locator('#view-farm')).toBeVisible();
    await expect(page.locator('#farm-world svg')).toBeVisible();
    await expect(page.locator('#collect')).toBeDisabled();
    await page.locator('#account-button').click();
    await expect(page.locator('#view-profile')).toBeVisible();
    await expect(page.locator('#profile-username')).toHaveText('farmer@example.test');
    await expect(page.locator('#farmer-id')).toHaveText('google-test-uid');
    await expect(page.locator('.balance-chip [data-coins]')).toHaveText('0');
    await page.reload();
    await expect(page.locator('#profile-username')).toHaveText('farmer@example.test');
    await expect(page.locator('#auth-dialog')).not.toBeVisible();
    await page.getByRole('button',{name:'Đăng xuất',exact:true}).click();
    await expect(page.locator('#view-home')).toBeVisible();
    await page.locator('#account-button').click();
    await page.evaluate(()=>window.__firebaseAuthError='auth/operation-not-allowed');
    await page.getByRole('button',{name:'Tiếp tục với Google'}).click();
    await expect(page.locator('#google-auth-error')).toContainText('chưa bật đăng nhập Google');
    await expect(page.locator('#auth-dialog')).toBeVisible();
    expect(requests.some(r=>r.path===`${prefix}/public/style.css`)).toBe(true);
    expect(requests.some(r=>r.path===`${prefix}/public/app.js`)).toBe(true);
    expect(requests.some(r=>r.path===`${prefix}/public/banks.json`)).toBe(true);
    expect(requests.some(r=>r.method==='POST')).toBe(false);
    expect(errors).toEqual([]);
  });
}
