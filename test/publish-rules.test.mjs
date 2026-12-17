import test from 'node:test';
import assert from 'node:assert/strict';
import { publish } from '../rules.mjs';

const project='projects/xuvui-9175f';
const release=project+'/releases/cloud.firestore';
const old=project+'/rulesets/old', fresh=project+'/rulesets/new';
const quiet=()=>{};
function fake({invalid=false,conflict=false,missing=false}={}){
  let active=missing?null:old,created;
  const calls=[];
  async function api(method,path,body){
    calls.push([method,path]);
    if(method==='GET' && path===release)
      return active && {rulesetName:conflict && created ? fresh : active};
    if(method==='GET' && path===old)return {source:{files:[{content:'old'}]}};
    if(method==='GET' && path===fresh)return created;
    if(method==='POST' && path===project+':test')
      return invalid ? {issues:[{severity:'ERROR',description:'Lỗi',sourcePosition:{line:10}}]} : {};
    if(method==='POST' && path===project+'/rulesets'){
      assert.match(body.source.files[0].content,/XU VUI V10 END/);
      created=body;
      return {name:fresh};
    }
    if((method==='PATCH' && path===release)||(method==='POST' && path===project+'/releases')){
      const update=method==='PATCH'?body.release:body;
      assert.deepEqual(update,{name:release,rulesetName:fresh});
      active=fresh;
      return update;
    }
    assert.fail('Unexpected '+method+' '+path);
  }
  return {api,calls};
}
test('Rules tool backs up the default release, publishes, verifies and skips duplicates',async()=>{
  const {api,calls}=fake();
  let saved;
  await publish(api,data=>saved=data,quiet);
  assert.equal(saved.source.files[0].content,'old');
  await publish(api,()=>assert.fail(),quiet);
  assert.equal(calls.filter(([method])=>method==='PATCH').length,1);
  assert.equal(calls.filter(([method])=>method==='POST').length,2);
});
test('Rules tool stops on API errors, compilation failure or a concurrent deployment',async()=>{
  for(const options of [{invalid:true},{conflict:true}]){
    const {api,calls}=fake(options);
    await assert.rejects(publish(api,quiet,quiet),options.invalid?/Dòng 10/:/Đã có người/);
    assert.equal(calls.some(([method])=>method==='PATCH'),false);
  }
  await assert.rejects(publish(async()=>{throw Error('403')},quiet,quiet),/403/);
  await assert.rejects(publish(fake().api,()=>{throw Error('disk')},quiet),/disk/);
});
test('First release targets only default Firestore',async()=>{
  const {api,calls}=fake({missing:true});
  await publish(api,()=>assert.fail(),quiet);
  assert.ok(calls.some(([method,path])=>method==='POST'&&path===project+'/releases'));
});
