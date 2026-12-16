import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
const assets = {
  '/': ['index.html','text/html'],
  '/public/style.css': ['public/style.css','text/css'],
  '/public/app.js': ['public/app.js','text/javascript'],
  '/public/farm.svg': ['public/farm.svg','image/svg+xml'],
  '/public/banks.json': ['public/banks.json','application/json']
};
for (const prefix of ['', '/xuvui']) {
  test(`GitHub Pages loads assets and explains unavailable accounts at ${prefix || '/'}`,async({page})=>{
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const req=route.request(),path=new URL(req.url()).pathname;
      requests.push({path,method:req.method()});
      const relative=prefix && path.startsWith(prefix+'/')?path.slice(prefix.length):path;
      const file=assets[relative];
      if(file)return route.fulfill({status:200,contentType:file[1],body:readFileSync(file[0])});
      return route.fulfill({status:404,contentType:'text/html',body:'<h1>Page not found</h1>'});
    });
    await page.goto(`${prefix}/`);
    await expect(page.locator('#service-notice')).toBeVisible();
    await expect(page.locator('#service-notice')).toContainText('đang được thiết lập');
    expect(await page.locator('.hero-art').evaluate(e=>e.complete && e.naturalWidth>0)).toBe(true);
    expect(await page.locator('.hero').evaluate(e=>getComputedStyle(e).position)).toBe('relative');
    await expect(page.locator('#bank option')).toHaveCount(71);
    await page.getByRole('button',{name:'Vào nông trại'}).click();
    await expect(page.locator('#auth-dialog')).not.toBeVisible();
    expect(requests.some(r=>r.path===`${prefix}/public/style.css`)).toBe(true);
    expect(requests.some(r=>r.path===`${prefix}/public/app.js`)).toBe(true);
    expect(requests.some(r=>r.path===`${prefix}/public/banks.json`)).toBe(true);
    expect(requests.some(r=>r.method==='POST')).toBe(false);
    expect(errors).toEqual([]);
  });
}
