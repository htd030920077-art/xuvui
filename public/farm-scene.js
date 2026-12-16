const NS='http://www.w3.org/2000/svg';
function svg(tag,attrs={},text){const e=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;}
const bird=`<g class="hen-bob"><ellipse cx="0" cy="20" rx="27" ry="8" fill="#688547" opacity=".22"/><path d="M-7 15v17m16-17v17m-19 0h8m8 0h8" stroke="#bd7935" stroke-width="3" stroke-linecap="round"/><path d="M-19-2q-17-23-23-7 1 17 17 21" fill="#e6cfa1"/><ellipse cx="0" cy="3" rx="26" ry="22" fill="#fff9e9"/><path d="M-13-3q-8 21 14 19" fill="none" stroke="#e4d3aa" stroke-width="3"/><g class="hen-peck"><ellipse cx="18" cy="-16" rx="15" ry="18" fill="#fff9e9"/><path d="M9-30q-6-16 3-14 3 0 4 8 3-15 8-10 5 4-1 14" fill="#c55d45"/><path d="m31-18 13 5-13 5" fill="#d7a449"/><circle cx="23" cy="-19" r="2.5" fill="#304431"/><path d="M28-2q7 9 0 11-6 0-5-9" fill="#ce684d"/></g></g>`;
const background=`<svg xmlns="${NS}" viewBox="0 0 900 560" class="farm-world" role="img" aria-label="Nông trại gà 2D, gà đi lại và trứng trong từng ổ"><defs><linearGradient id="field-sky" x2="0" y2="1"><stop stop-color="#dae9df"/><stop offset="1" stop-color="#f0efcf"/></linearGradient><linearGradient id="field-green" x2="0" y2="1"><stop stop-color="#b9d18b"/><stop offset="1" stop-color="#9bbe70"/></linearGradient><g id="field-tree"><path d="M0 0v-58" stroke="#8c784f" stroke-width="9"/><ellipse cy="-69" rx="29" ry="41" fill="#729753"/><ellipse cx="-9" cy="-77" rx="22" ry="32" fill="#83a65d"/></g></defs><rect width="900" height="560" fill="url(#field-sky)"/><circle cx="735" cy="66" r="31" fill="#f1d28a"/><g class="field-cloud" fill="#fffbea" opacity=".8"><path d="M85 76q-15-20 8-24 6-25 28-16 13 5 14 21 24-5 24 11 0 11-20 11H97z"/><path d="M465 117q-10-16 8-19 7-21 25-12 12 4 12 17 19-3 20 9 0 10-20 10h-35z"/></g><path d="M0 240Q140 120 285 200T600 204T900 175V560H0" fill="#b2c98b"/><path d="M0 285Q130 214 245 254T510 251T900 238V560H0" fill="url(#field-green)"/><path d="M95 560 117 369 203 365 259 560" fill="#dfc894"/><path d="M217 419H900v39H229z" fill="#d4c38d" opacity=".55"/><use href="#field-tree" transform="translate(50 269) scale(1.15)"/><use href="#field-tree" transform="translate(842 275)"/><use href="#field-tree" transform="translate(877 311) scale(.76)"/><ellipse cx="156" cy="354" rx="112" ry="24" fill="#71934e" opacity=".2"/><path d="M66 241h180v115H66z" fill="#e9d4a4"/><path d="M66 241 155 167 246 241" fill="#f0ddb4"/><path d="m49 242 106-91 110 91-15 13-95-81-94 81z" fill="#b76844"/><path d="m155 151 110 91-15 13-95-81" fill="#c67c50"/><g stroke="#db9e70" stroke-width="3"><path d="m177 175 74 62m-70-49 55 47m-50-34 32 29"/></g><path d="M127 356v-63q27-33 55 0v63" fill="#657242"/><path d="M134 356v-59q20-24 41 0v59" fill="#4a5a37"/><path d="M82 275h27v30H82zM201 275h27v30h-27z" fill="#7c9a69" stroke="#fff1ce" stroke-width="5"/><path d="M95 274v32m119-32v32" stroke="#fff1ce" stroke-width="3"/><rect x="114" y="230" width="85" height="21" rx="5" fill="#f7e7bd"/><text x="156" y="245" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#846c3b">XU VUI</text><g stroke="#f5ebcf" stroke-width="8" stroke-linecap="round"><path d="M278 265h514M278 285h514M281 250v55m73-55v55m73-55v55m73-55v55m73-55v55m73-55v55m73-55v55m73-55v55"/></g><g fill="#7d9e58"><path d="m34 467-8-17 12 10 9-16-2 24zM256 493l-8-15 12 9 8-12-1 20zM852 490l-8-16 13 8 8-12-1 22z"/></g><g stroke="#71974e" stroke-width="3"><path d="M65 430v-25m0 12-10-7m10 0 8-6M810 438v-28m0 14-8-6m8 0 9-6"/></g><g fill="#f1d383"><circle cx="65" cy="402" r="8"/><circle cx="810" cy="406" r="8"/></g><g fill="#a07a3f"><circle cx="65" cy="402" r="3"/><circle cx="810" cy="406" r="3"/></g><g id="world-plots"></g><g id="world-hens"></g><text id="world-overflow" x="470" y="546" text-anchor="middle" fill="#678249" font-size="13" font-family="sans-serif"></text></svg>`;
export function renderFarmScene(target,state){
  const preview=!state;
  const hens=state?.chickens || [{id:'preview',level:0,pending_eggs:0}];
  const nests=state?.user.nests || 1, capacity=state?.user.capacity || 1;
  const signature=JSON.stringify([preview,nests,capacity,hens.map(h=>[h.id,h.level,h.pending_eggs])]);
  if(target.dataset.scene===signature)return;
  target.dataset.scene=signature;target.innerHTML=background;
  target.setAttribute('aria-label',preview?'Ảnh xem trước nông trại, chưa có dữ liệu người chơi':'Nông trại của bạn');
  const plots=target.querySelector('#world-plots'), birds=target.querySelector('#world-hens');
  for(let i=0;i<Math.min(capacity,12);i++){
    const x=312+(i%4)*134,y=325+Math.floor(i/4)*76;
    const plot=svg('g',{transform:`translate(${x},${y})`});
    plot.append(svg('rect',{x:-55,y:-32,width:115,height:64,rx:14,fill:i<nests?'#c6d69d':'#b5ca88',stroke:'#a0b773','stroke-width':2,'stroke-dasharray':i<nests?'0':'6 5'}));
    if(i<nests){
      plot.append(svg('ellipse',{cy:4,rx:38,ry:17,fill:'#a28a52'}),svg('ellipse',{cy:0,rx:38,ry:15,fill:'#e1c987'}));
      for(let j=0;j<5;j++)plot.append(svg('path',{d:`M${-30+j*13} 2l12 10`,stroke:'#f2dca0','stroke-width':2,'stroke-linecap':'round'}));
      const eggs=hens[i]?.pending_eggs || 0;
      if(eggs){for(let e=0;e<Math.min(eggs,5);e++)plot.append(svg('ellipse',{cx:-19+(e%3)*17,cy:-4-Math.floor(e/3)*9,rx:6,ry:9,fill:'#fff9e5',stroke:'#e8d9b5','stroke-width':1,transform:`rotate(${e%2?16:-14} ${-19+(e%3)*17} -4)`}));plot.append(svg('rect',{x:18,y:-30,width:44,height:21,rx:10,fill:'#fff9e8'}),svg('text',{x:40,y:-15,'text-anchor':'middle',fill:'#8a733a','font-size':12,'font-family':'sans-serif','font-weight':700},eggs.toLocaleString('vi-VN')));}
      plot.append(svg('text',{x:-47,y:25,fill:'#7b895b','font-size':10,'font-family':'sans-serif'},`Ổ ${i+1}`));
    } else plot.append(svg('text',{'text-anchor':'middle',y:5,fill:'#78975a','font-size':12,'font-family':'sans-serif'},'Chỗ trống'));
    plots.append(plot);
    if(hens[i]){
      const position=svg('g',{transform:`translate(${x-30},${y+27})`});
      const walking=svg('g',{class:'walking-hen'});walking.style.setProperty('--walk-x',`${i%2?40:-35}px`);walking.style.setProperty('--walk-y',`${i%3?-12:9}px`);walking.style.animationDelay=`${-i*2}s`;walking.innerHTML=bird;
      walking.append(svg('title',{},`Gà ${i+1} · Cấp ${hens[i].level} · ${hens[i].pending_eggs || 0} trứng trong ổ`));
      position.append(walking);birds.append(position);
    }
  }
  target.querySelector('#world-overflow').textContent=preview?'Ảnh xem trước · Đăng nhập và kết nối để chơi':capacity>12?`Hiển thị 12/${capacity} chỗ · Xem tất cả ổ bên dưới`:'Mỗi ổ nhỏ là một mái nhà ấm áp';
}
