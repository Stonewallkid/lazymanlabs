// Looking around in the air: tilt the phone where the browser allows it, or drag.
import * as THREE from 'three';

const DEG = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const now = new THREE.Quaternion(), base = new THREE.Quaternion(), rel = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
const FLAT = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), turn = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
let seen = false, centred = false, listening = false;

function onTilt(ev) {
  if (ev.alpha === null && ev.beta === null && ev.gamma === null) return;
  // the phone's own frame, corrected for how the screen is turned
  const spin = (screen.orientation?.angle ?? window.orientation ?? 0) * DEG;
  e.set((ev.beta || 0) * DEG, (ev.alpha || 0) * DEG, -(ev.gamma || 0) * DEG, 'YXZ');
  now.setFromEuler(e).multiply(FLAT).multiply(turn.setFromAxisAngle(Z, -spin)); seen = true;
}
export const recentre = () => { centred = seen; if (seen) base.copy(now); };
export const working = () => seen;
export function tilt() { // where the phone points now, compared with where it pointed at launch
  if (!seen || !listening) return null; if (!centred) recentre();
  rel.copy(base).invert().multiply(now); v.set(0, 0, -1).applyQuaternion(rel);
  const x = Math.atan2(v.x, -v.z), y = Math.asin(clamp(v.y, -1, 1)), dead = a => Math.sign(a) * Math.max(0, Math.abs(a) - 0.035);
  return { x: clamp(dead(x) * 2.6, -2.9, 2.9), y: clamp(dead(y) * 1.7, -0.75, 0.9) };
}
export function stop() { if (listening) removeEventListener('deviceorientation', onTilt); listening = false; seen = false; centred = false; }

// iPhones want this called from a tap. Resolves true once the sensor really speaks.
export async function start() {
  if (typeof DeviceOrientationEvent === 'undefined') return false;
  // Browsers disagree on what they answer here, so the only proof is a reading arriving.
  try { await DeviceOrientationEvent.requestPermission?.(); } catch {}
  if (!listening) { addEventListener('deviceorientation', onTilt); listening = true; }
  for (let i = 0; i < 12 && !seen; i++) await new Promise(r => setTimeout(r, 100));
  if (!seen) stop(); return seen;
}
// Asks the page's host first. Allowing it there reloads the page.
export async function ask() {
  try { const p = window.claude?.use && (await window.claude.use('permissions')); if (p) await p.request(['motion']); } catch {}
  return start();
}
