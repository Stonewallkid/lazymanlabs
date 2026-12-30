// Looking around: tilt the phone where the browser allows it, or drag.
import * as THREE from 'three';

const DEG = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const raw = new THREE.Quaternion(), now = new THREE.Quaternion(), base = new THREE.Quaternion(), rel = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), w = new THREE.Vector3();
const FLAT = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), turn = new THREE.Quaternion(), step = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
let source = '', centred = false, listening = false, answer = '', count = 0, last = 0;

const settle = q => now.copy(q).multiply(turn.setFromAxisAngle(Z, -(self.screen.orientation?.angle ?? self.orientation ?? 0) * DEG)); // however the screen is turned
function onTilt(ev) { // the usual source: which way the phone points
  if (ev.alpha === null && ev.beta === null && ev.gamma === null) return;
  if (source === 'motion') centred = false; source = 'orientation'; count++;
  e.set((ev.beta || 0) * DEG, (ev.alpha || 0) * DEG, -(ev.gamma || 0) * DEG, 'YXZ'); settle(raw.setFromEuler(e).multiply(FLAT));
}
function onMotion(ev) { // backup: add up how fast the phone is turning
  const r = ev.rotationRate; if (source === 'orientation' || !r || (r.alpha === null && r.beta === null && r.gamma === null)) return;
  const t = ev.timeStamp || performance.now(), dt = clamp((t - last) / 1000, 0, 0.1); last = t; source = 'motion'; count++;
  w.set(r.beta || 0, r.gamma || 0, r.alpha || 0); const speed = w.length() * DEG; if (speed > 0.01) raw.multiply(step.setFromAxisAngle(w.normalize(), speed * dt)); settle(raw);
}
export const recentre = () => { centred = !!source; if (source) base.copy(now); };
export const working = () => !!source;
export const report = () => ({ answer, count, source });
export function tilt() { // where the phone points now, compared with where it pointed last time we centred
  if (!source || !listening) return null; if (!centred) recentre();
  rel.copy(base).invert().multiply(now); v.set(0, 0, -1).applyQuaternion(rel);
  const x = Math.atan2(v.x, -v.z), y = Math.asin(clamp(v.y, -1, 1)), dead = a => Math.sign(a) * Math.max(0, Math.abs(a) - 0.03);
  return { x: clamp(dead(x) * 2.6, -2.9, 2.9), y: clamp(dead(y) * 1.7, -0.75, 0.9) };
}
const wire = on => { for (const [k, f] of [['deviceorientation', onTilt], ['deviceorientationabsolute', onTilt], ['devicemotion', onMotion]]) self[on ? 'addEventListener' : 'removeEventListener'](k, f); listening = on; };
export function stop() { if (listening) wire(false); source = ''; centred = false; count = 0; }

// Must be called straight from a real tap: iPhones refuse anything else.
// Browsers disagree on what they answer, so the only proof is a reading arriving.
export function start() {
  const ask = [self.DeviceOrientationEvent, self.DeviceMotionEvent].filter(k => typeof k?.requestPermission === 'function').map(k => { try { return k.requestPermission(); } catch (err) { return Promise.reject(err); } });
  return (async () => {
    const said = await Promise.allSettled(ask); answer = said.length ? (said.some(s => s.value === 'granted') ? 'granted' : said.find(s => s.value)?.value || 'refused') : 'not needed';
    if (!listening) wire(true); for (let i = 0; i < 20 && !source; i++) await new Promise(r => setTimeout(r, 100));
    if (!source) stop(); return !!source;
  })();
}
// Inside Claude, the page's host has to agree first. Allowing it there reloads the page.
export function ask() {
  if (!self.claude?.use) return start();
  return (async () => { try { const p = await self.claude.use('permissions'); if (p) await p.request(['motion']); } catch {} return start(); })();
}
export const why = () => {
  const phone = /iPhone|iPad/.test(navigator.userAgent) ? 'Close this tab, open the game again, tap this once more and choose Allow.' : 'In Chrome, tap the icon beside the web address, then Permissions, and allow Motion sensors.';
  return !self.DeviceOrientationEvent ? 'This browser has no motion support.' : answer === 'granted' || answer === 'not needed' ? 'The browser said yes, but no readings came from the phone. Battery saver or a privacy browser can stop them. Try Chrome or Safari.' : `Your browser is blocking motion. ${phone}`;
};
