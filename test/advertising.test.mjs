import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateDirectCreative} from '../public/advertising.js';
const base='https://example.test/xuvui/';
test('direct banners reject executable URLs, credentials and third-party image tracking',()=>{
  const valid=validateDirectCreative({imageUrl:'./public/banner.png',destinationUrl:'https://advertiser.example/',advertiser:'Nhà tài trợ',alt:'Nội dung tài trợ'},base);
  assert.equal(valid.imageUrl,'https://example.test/xuvui/public/banner.png');assert.equal(valid.destinationUrl,'https://advertiser.example/');
  for(const imageUrl of ['https://tracker.invalid/banner.png','javascript:alert(1)','data:image/svg+xml,test','file:///tmp/image.png','https://user:secret@example.test/banner.png'])assert.equal(validateDirectCreative({imageUrl,destinationUrl:'https://advertiser.example/'},base),null);
  for(const destinationUrl of ['javascript:alert(1)','data:text/html,test','http://advertiser.example/','https://user:secret@advertiser.example/','/relative'])assert.equal(validateDirectCreative({imageUrl:'./public/banner.png',destinationUrl},base),null);
  assert.equal(validateDirectCreative(null,base),null);
});
