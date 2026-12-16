import { advertisingConfig } from './ad-config.js';

export function validateDirectCreative(creative,baseUrl) {
  if (!creative || typeof creative.imageUrl!=='string' || typeof creative.destinationUrl!=='string') return null;
  try {
    const base=new URL(baseUrl),image=new URL(creative.imageUrl,base),destination=new URL(creative.destinationUrl);
    if(image.origin!==base.origin || !['http:','https:'].includes(image.protocol) || destination.protocol!=='https:' || image.username || image.password || destination.username || destination.password) return null;
    return {imageUrl:image.href,destinationUrl:destination.href,advertiser:typeof creative.advertiser==='string'?creative.advertiser.slice(0,80):'',alt:typeof creative.alt==='string'?creative.alt.slice(0,160):'Nội dung quảng cáo'};
  }catch{return null;}
}
export function initializeAdvertising(config=advertisingConfig) {
  const preview=new URLSearchParams(location.search).get('ad-preview')==='1';
  const slots=[...document.querySelectorAll('[data-ad-placement]')];
  const element=(tag,className,text)=>{const e=document.createElement(tag);if(className)e.className=className;if(text)e.textContent=text;return e;};
  function update() {
    const page=location.hash.slice(1).split('?')[0] || 'home';
    for(const slot of slots) {
      const placement=slot.dataset.adPlacement;
      if(placement!==page || slot.dataset.adFailed==='1'){slot.hidden=true;continue;}
      const creative=config.enabled===true && config.provider==='direct' ? validateDirectCreative(config.placements?.[placement],document.baseURI):null;
      if(!preview && !creative){slot.hidden=true;continue;}
      slot.hidden=false;
      if(slot.dataset.adRendered)continue;
      slot.append(element('div','ad-label','Quảng cáo'));
      if(preview) {
        const box=element('div','ad-preview');box.append(element('strong','','Vị trí quảng cáo'),element('span','','Xem trước bố cục · chưa phát quảng cáo, chưa có doanh thu'));slot.append(box);
      }else {
        const link=element('a','ad-creative');link.href=creative.destinationUrl;link.target='_blank';link.rel='sponsored noopener noreferrer';
        const img=element('img');img.src=creative.imageUrl;img.alt=creative.alt;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
        img.addEventListener('error',()=>{slot.dataset.adFailed='1';slot.hidden=true;});link.append(img);slot.append(link);
        if(creative.advertiser)slot.append(element('small','ad-advertiser',creative.advertiser));
      }
      slot.dataset.adRendered='1';
    }
  }
  window.addEventListener('hashchange',update);update();
  return ()=>window.removeEventListener('hashchange',update);
}
