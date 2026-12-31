// Turn alerts on this phone. Only on the website; the browser and the player both have to agree.
import { alerts as call, onSite } from './board.js'; import { app } from './native.js';
const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const installed = () => navigator.standalone === true || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches), onApple = apple;
const able = () => 'serviceWorker' in navigator && 'PushManager' in self && 'Notification' in self;
let live = false;
// on, off, blocked, install (iPhones only allow alerts from the Home Screen), or none
export const state = () => (!onSite || app ? 'none' : apple && !installed() ? 'install' : !able() ? 'none' : Notification.permission === 'denied' ? 'blocked' : live && Notification.permission === 'granted' ? 'on' : 'off');
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function link() {
  await navigator.serviceWorker.register('./sw.js'); const reg = await navigator.serviceWorker.ready, { key } = await call('GET'); let s = await reg.pushManager.getSubscription(); const same = s?.options?.applicationServerKey && [...new Uint8Array(s.options.applicationServerKey)].join() === [...bytes(key)].join();
  if (s && !same) { await s.unsubscribe(); s = null; } s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); const j = s.toJSON(); await call('POST', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }); live = true;
}
// Call straight from a tap: the browser's question has to come from a real touch.
export async function turnOn() { const asked = Notification.requestPermission(); if (await asked !== 'granted') return false; await link(); return true; }
export async function turnOff() { live = false; const reg = await navigator.serviceWorker.getRegistration(), s = await reg?.pushManager.getSubscription(); if (s) { await call('DELETE', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } }
// The game used to live at /scrapwing/. A phone that turned alerts on there would hear everything twice.
async function forgetOld() { for (const reg of await navigator.serviceWorker.getRegistrations()) if (new URL(reg.scope).pathname === '/scrapwing/' && !location.pathname.startsWith('/scrapwing/')) { const s = await reg.pushManager.getSubscription(); if (s) { await call('DELETE', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } await reg.unregister(); } }
export async function again() { if (onSite && 'serviceWorker' in navigator) await forgetOld().catch(() => {}); if (onSite && able() && Notification.permission === 'granted') try { await link(); } catch {} } // on later visits, without asking
