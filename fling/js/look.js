// Tilting the phone: leaning it steers, then once the thread is gone it looks around.
import * as THREE from 'three';

const DEG = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const raw = new THREE.Quaternion(), now = new THREE.Quaternion(), base = new THREE.Quaternion(), rel = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), w = new THREE.Vector3();
const FLAT = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), turn = new THREE.Quaternion(), step = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
const smooth = new THREE.Quaternion(), before = new THREE.Quaternion();
let source = '', centred = false, answer = '', count = 0, last = 0, wired = [], odd = 0, angle = null, readAt = 0;

function settle(q) {
  const a = self.screen.orientation?.angle ?? self.orientation ?? 0; if (a !== angle) { angle = a; centred = false; } // the screen turned: start from here again
  now.copy(q).multiply(turn.setFromAxisAngle(Z, -a * DEG));
}
// Only ever ONE of these is used. Phones often offer two direction sensors that disagree about
// where zero is, and listening to both throws the view back and forth between them.
const onTilt = ev => {
  if (source !== ev.type) { if (source || (ev.alpha === null && ev.beta === null && ev.gamma === null)) return; source = ev.type; odd = 9; }
  e.set((ev.beta || 0) * DEG, (ev.alpha || 0) * DEG, -(ev.gamma || 0) * DEG, 'YXZ'); step.setFromEuler(e).multiply(FLAT); count++;
  if (step.angleTo(before) > 0.7 && odd < 3) { odd++; return; } // nobody turns a phone 40 degrees between two readings: ignore it, unless it keeps saying so
  odd = 0; before.copy(step); settle(raw.copy(step));
};
const onMotion = ev => { // last resort: add up how fast the phone is turning
  const r = ev.rotationRate; if ((source && source !== ev.type) || !r || (r.alpha === null && r.beta === null && r.gamma === null)) return;
  const t = ev.timeStamp || performance.now(), dt = clamp((t - last) / 1000, 0, 0.1); last = t; source = ev.type; count++;
  w.set(r.beta || 0, r.gamma || 0, r.alpha || 0); const speed = w.length() * DEG; if (speed > 0.02) raw.multiply(step.setFromAxisAngle(w.normalize(), speed * dt)); settle(raw);
};
export const recentre = () => { centred = !!source; if (source) { base.copy(now); smooth.copy(now); stance(base, lean0); } };
// How the phone is being held, measured against gravity: is its right edge low, is its back facing up?
const right = new THREE.Vector3(), back = new THREE.Vector3(), lean0 = { roll: 0, nose: 0 }, lean1 = { roll: 0, nose: 0 };
function stance(q, out) { right.set(1, 0, 0).applyQuaternion(q); back.set(0, 0, -1).applyQuaternion(q); out.roll = -Math.asin(clamp(right.y, -1, 1)); out.nose = Math.asin(clamp(back.y, -1, 1)); return out; }
const steady = () => { const t = performance.now(), dt = Math.min(100, t - readAt); readAt = t; smooth.slerp(now, 1 - Math.exp(-dt / 70)); };
const soft = (a, full) => { const m = Math.max(0, Math.abs(a) - 0.045) / full; return Math.sign(a) * Math.min(1, m); };
export function steer() { // right edge down turns right; tipping the top towards you climbs
  if (!source) return null; if (!centred) recentre(); steady();
  if (source === 'devicemotion') { rel.copy(base).invert().multiply(smooth); return { x: soft(2 * (rel.y - rel.z), 0.3), y: soft(2 * rel.x, 0.28) }; }
  stance(smooth, lean1); return { x: soft(lean1.roll - lean0.roll, 0.3), y: soft(lean1.nose - lean0.nose, 0.28) };
}
export const working = () => !!source;
export const report = () => ({ answer, count, source });
export function tilt() { // where the phone points now, compared with where it pointed last time we centred
  if (!source) return null; if (!centred) recentre();
  steady(); // calms a shaky hand
  rel.copy(base).invert().multiply(smooth); v.set(0, 0, -1).applyQuaternion(rel);
  const x = Math.atan2(v.x, -v.z), y = Math.asin(clamp(v.y, -1, 1)), dead = a => Math.sign(a) * Math.max(0, Math.abs(a) - 0.03);
  return { x: clamp(dead(x) * 2.6, -2.9, 2.9), y: clamp(dead(y) * 1.7, -0.75, 0.9) };
}
const listen = (type, f) => { if (wired.some(q => q[0] === type)) return; self.addEventListener(type, f); wired.push([type, f]); }, unlisten = keep => { wired = wired.filter(q => q[0] === keep || (self.removeEventListener(...q), false)); };
export function stop() { unlisten(''); source = ''; centred = false; count = 0; }

// Must be called straight from a real tap: iPhones refuse anything else.
// Browsers disagree on what they answer, so the only proof is a reading arriving.
export function start() {
  const ask = [self.DeviceOrientationEvent, self.DeviceMotionEvent].filter(k => typeof k?.requestPermission === 'function').map(k => { try { return k.requestPermission(); } catch (err) { return Promise.reject(err); } });
  return (async () => {
    const said = await Promise.allSettled(ask); answer = said.length ? (said.some(s => s.value === 'granted') ? 'granted' : said.find(s => s.value)?.value || 'refused') : 'not needed';
    // best sensor first, the next only if it stays silent
    for (const [type, f, wait] of [['deviceorientation', onTilt, 9], ['deviceorientationabsolute', onTilt, 6], ['devicemotion', onMotion, 8]]) { if (source) break; listen(type, f); for (let i = 0; i < wait && !source; i++) await new Promise(r => setTimeout(r, 100)); }
    if (!source) { stop(); return false; } unlisten(source); return true;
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
