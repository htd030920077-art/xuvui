// Loaded only by the integration-test child process via --import.
import { readFileSync } from 'node:fs';
const originalFetch=globalThis.fetch;
globalThis.fetch=async (url,options)=>{
  if(url==='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')return new Response(readFileSync(process.env.XV_TEST_KEYS),{headers:{'Content-Type':'application/json','Cache-Control':'max-age=3600'}});
  return originalFetch(url,options);
};
