import { test as base, expect } from '@playwright/test';
const appModule = 'export function initializeApp(config) { return { config }; } export function getApp() { return {}; }';
const authModule = `
const key='xuvui.test.google';
function user() { const raw=localStorage.getItem(key); return raw ? { ...JSON.parse(raw), getIdToken: async () => 'test-token' } : null; }
export function getAuth() { return { get currentUser() { return user(); }, authStateReady: async () => {} }; }
export const browserLocalPersistence={};
export async function setPersistence() {}
export class GoogleAuthProvider { setCustomParameters() {} }
export async function signInWithPopup() {
  if(window.__firebaseAuthError) throw Object.assign(new Error('Firebase test error'),{code:window.__firebaseAuthError});
  localStorage.setItem(key,JSON.stringify({uid:'google-test-uid',displayName:'Nhà Nông Google',email:'farmer@example.test',metadata:{creationTime:'2026-01-01T00:00:00Z'}}));
  return {user:user()};
}
export async function signOut() { localStorage.removeItem(key); }
`;
export const test = base.extend({
  page: async ({page}, use) => {
    await page.route('https://www.gstatic.com/firebasejs/**', route => route.fulfill({
      contentType:'text/javascript', headers:{'Access-Control-Allow-Origin':'*'},
      body:route.request().url().endsWith('firebase-app.js') ? appModule : route.request().url().endsWith('firebase-firestore.js') ? `export function getFirestore(){throw Object.assign(new Error('Not configured'),{code:'permission-denied'})}` : authModule
    }));
    await use(page);
  }
});
export { expect };
