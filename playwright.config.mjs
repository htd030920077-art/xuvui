import { defineConfig, devices } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
if (!process.env.XV_E2E_DIR) process.env.XV_E2E_DIR=mkdtempSync(join(tmpdir(),'xuvui-e2e-'));
export default defineConfig({
  testDir:'./test/browser',workers:1,fullyParallel:false,
  globalTeardown:'./test/e2e-teardown.mjs',
  use:{baseURL:'http://127.0.0.1:3100',launchOptions:{executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']}},
  projects:[{name:'desktop',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:1080}}},{name:'mobile',use:{...devices['Pixel 7']}}],
  webServer:{command:'node server.mjs',port:3100,reuseExistingServer:false,env:{PORT:'3100',HOST:'0.0.0.0',DATABASE_PATH:join(process.env.XV_E2E_DIR,'farm.sqlite'),ADMIN_TOKEN:'e2e-only-admin-token-at-least-32-characters',WITHDRAWALS_ENABLED:'1',MIN_WITHDRAW_VND:'2000'}}
});
