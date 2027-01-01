// Turn alerts on this phone. Only on the website; the browser and the player both have to agree.
import { alerts as call, onSite } from './board.js'; import { app, push } from './native.js';
const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const installed = () => navigator.standalone === true || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches), onApple = apple;
const able = () => 'serviceWorker' in navigator && 'PushManager' in self && 'Notification' in self;
let live = false;
// on, off, blocked, install (iPhones only allow alerts from the Home Screen), or none
export const state = () => (!onSite || (app && !push?.ready) ? 'none' : push ? (push.perm === 'denied' ? 'blocked' : live && push.perm === 'granted' ? 'on' : 'off') : apple && !installed() ? 'install' : !able() ? 'none' : Notification.permission === 'denied' ? 'blocked' : live && Notification.permission === 'granted' ? 'on' : 'off');
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let mine = ''; async function linkApp() { mine = await push.address(); await call('POST', { fcm: mine }); push.choose(true); live = true; }
async function link() {
  await navigator.serviceWorker.register('./sw.js'); const reg = await navigator.serviceWorker.ready, { key } = await call('GET'); let s = await reg.pushManager.getSubscription(); const same = s?.options?.applicationServerKey && [...new Uint8Array(s.options.applicationServerKey)].join() === [...bytes(key)].join();
  if (s && !same) { await s.unsubscribe(); s = null; } s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); const j = s.toJSON(); await call('POST', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }); live = true;
}
// Call straight from a tap: the browser's question has to come from a real touch.
export async function turnOn() { if (push) { if (!(await push.ask())) return false; await linkApp(); return true; } const asked = Notification.requestPermission(); if (await asked !== 'granted') return false; await link(); return true; }
export async function turnOff() { live = false; if (push) { push.choose(false); if (mine) await call('DELETE', { endpoint: 'fcm:' + mine }).catch(() => {}); return; } const reg = await navigator.serviceWorker.getRegistration(), s = await reg?.pushManager.getSubscription(); if (s) { await call('DELETE', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } }
// The game used to live at /scrapwing/. A phone that turned alerts on there would hear everything twice.
async function forgetOld() { for (const reg of await navigator.serviceWorker.getRegistrations()) if (new URL(reg.scope).pathname === '/scrapwing/' && !location.pathname.startsWith('/scrapwing/')) { const s = await reg.pushManager.getSubscription(); if (s) { await call('DELETE', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } await reg.unregister(); } }
export async function again() { if (push && onSite) { try { push.ready = await push.able() && !!(await call('GET')).app; if (push.ready && await push.look() === 'granted' && push.on()) await linkApp(); } catch {} return; } if (onSite && 'serviceWorker' in navigator) await forgetOld().catch(() => {}); if (onSite && able() && Notification.permission === 'granted') try { await link(); } catch {} } // on later visits, without asking
