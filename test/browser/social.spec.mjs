import { test, expect } from './fixtures.mjs';
test('Lobby, slow mode, trading, idle exit, friends, direct chat and shared mine', async ({
  page,
}, info) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const start = new Date('2026-08-01T11:30:00Z');
  await page.clock.setFixedTime(start);
  await page.route('**/public/mine-store.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
 import {start,epoch} from './mine-core.js?v=10';
 export function mineStore(){
   const joined={isEqual:()=>true},members={A:{name:'Mây',joined},B:{name:'Hà Lan',joined}};
   let room, log, dm;
   const stop=()=>{};
   return {uid:'A',session:'one',base:1,host:'Hà Lan',now:Date.now,active:Object.keys,alive:Boolean,
   player:fn=>{queueMicrotask(()=>fn({...start('Mây',1,Date.now()),session:'one'}));return stop},
   enter:async id=>{room=id;return epoch(Date.now())},leave:async()=>{},
   position:async()=>{},listen:fn=>{fn({members:room==='A'?{A:{}}:members,layers:[],peers:[]});return stop},
   links:fn=>{fn([{name:'Hà Lan',other:'B',id:'A~B',status:'friends'}]);return stop},
   inviteFriend:async()=>{},direct:(id,fn)=>{dm=fn;fn([]);return stop},whisper:async(id,name,text)=>dm([{uid:'A',name,text}]),
   enterLobby:async()=>({joined,members,last:0}),leaveLobby:async()=>{},touchLobby:async()=>{},lobbyMembers:()=>stop,
   offers:()=>stop,messages:fn=>{log=fn;fn([{uid:'B',name:'Hà Lan',text:'Có ai muốn đào chung không?'}]);return stop},
   send:async(name,text)=>log([{uid:'A',name,text}])}
 }`,
    }),
  );
  await page.route('**/api/state', (r) => r.fulfill({ status: 404, body: '' }));
  await page.addInitScript(() =>
    localStorage.setItem(
      'xuvui.test.google',
      JSON.stringify({ uid: 'A', displayName: 'Mây', email: 'may@example.test' }),
    ),
  );
  await page.route('**/public/firestore-farm.js*', (r) =>
    r.fulfill({
      contentType: 'text/javascript',
      body: `export function createFirestoreFarm(){
     return {mine:{uid:'A'},load:async()=>({provider:'firestore',user:{id:'A',display_name:'Mây',coins:0,created_at:Date.now()},serverTime:Date.now(),ledger:[],withdrawals:[]})}
    }`,
    }),
  );
  await page.goto('/');
  await expect(page.locator('#farmer-id')).toHaveText('A');
  await page.locator('[data-action="mine?hall"]').click();
  await expect(page.locator('#online-count')).toContainText('2/100');
  await page.screenshot({ path: info.outputPath('hall.png') });
  await page.locator('#hall-members button').click();
  await expect(page.getByPlaceholder('Tên thợ mỏ nhận đề nghị')).toHaveValue('Hà Lan');
  await page.locator('#booth-dialog .close').click();
  await page.getByLabel('Tin nhắn chung').fill('Đi cùng mình nhé!');
  const send = page.locator('#chat-form button');
  await send.click();
  await expect(send).toBeDisabled();
  await page.clock.setFixedTime(new Date(+start + 5000));
  await expect(send).toBeEnabled();
  await page.clock.setFixedTime(new Date(+start + 301000));
  await expect(page.locator('#social')).not.toBeVisible();
  await expect(page.locator('#mine-msg')).toContainText('5 phút');
  await page.locator('#community-open').click();
  await page.locator('#friend-tab').click();
  await page.getByText('Nhắn tin', { exact: true }).click();
  await page.getByLabel('Tin nhắn riêng').fill('Chào bạn');
  await page.locator('#dm-form button').click();
  await expect(page.locator('#dm-log')).toContainText('Chào bạn');
  await page.locator('#dm-back').click();
  await page.getByText('Mời vào mỏ', { exact: true }).click();
  await expect(page.locator('#social-status')).toContainText('Đã mời Hà Lan');
  await page.locator('#link-list').getByText('Vào mỏ', { exact: true }).click();
  await expect(page.locator('#room-no')).toContainText('2/5');
  await page.locator('#community-open').click();
  await page.locator('#return-mine').click();
  await expect(page.locator('#room-no')).toHaveText('Mỏ riêng');
  expect(errors).toEqual([]);
});
