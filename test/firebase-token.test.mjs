import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyFirebaseGoogleToken } from '../firebase-token.mjs';
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'test-key',alg:'RS256'};
const now=Date.now(), seconds=Math.floor(now/1000), project='xuvui-9175f';
const claims={sub:'google-user-1',aud:project,iss:`https://securetoken.google.com/${project}`,iat:seconds-60,exp:seconds+3600,auth_time:seconds-60,email:'farmer@example.test',email_verified:true,name:'Nhà Nông',firebase:{sign_in_provider:'google.com'}};
function token(payload,header={alg:'RS256',kid:'test-key'}) {const encoded=[header,payload].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.');return `${encoded}.${sign('RSA-SHA256',Buffer.from(encoded),privateKey).toString('base64url')}`;}
const options={now,getKeys:async()=>[jwk]};
test('Google Firebase token requires signature, audience, issuer, time and verified Google identity',async()=>{
  assert.deepEqual(await verifyFirebaseGoogleToken(token(claims),project,options),{uid:claims.sub,email:claims.email,name:claims.name});
  const badClaims=[{aud:'other-project'},{iss:'https://attacker.invalid'},{exp:seconds-1},{iat:seconds+1000},{auth_time:seconds+1000},{email_verified:false},{firebase:{sign_in_provider:'password'}},{sub:''},{sub:'x'.repeat(129)},{email:null}];
  for(const bad of badClaims)await assert.rejects(verifyFirebaseGoogleToken(token({...claims,...bad}),project,options),{status:401});
  for(const header of [{alg:'none',kid:'test-key'},{alg:'HS256',kid:'test-key'},{alg:'RS256',kid:'unknown'}])await assert.rejects(verifyFirebaseGoogleToken(token(claims,header),project,options),{status:401});
  const valid=token(claims),tampered=valid.split('.');tampered[1]=Buffer.from(JSON.stringify({...claims,sub:'someone-else'})).toString('base64url');
  await assert.rejects(verifyFirebaseGoogleToken(tampered.join('.'),project,options),{status:401});
  for(const bad of ['','abc','a.b.c',null])await assert.rejects(verifyFirebaseGoogleToken(bad,project,options),{status:401});
  await assert.rejects(verifyFirebaseGoogleToken(valid,project,{getKeys:async()=>{throw new Error('offline');}}),{status:503});
});
