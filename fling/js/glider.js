// The glider, its frog, the slingshot, and the ribbons that trail behind.
import * as THREE from 'three';
import { noise, rngFrom, ss } from './sim.js';
import { makePilot } from './pilots.js';
import { makeLegend } from './legends.js';
import { isLegend } from './sim.js';
import { KEEP } from './keep.js';

const TAU = Math.PI * 2;

/* ---------- material skins ---------- */

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', KEEP), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function crumple(scale, amp) {
  const n = 128, d = new Uint8Array(n * n * 4), h = (x, y) => Math.abs(noise((x / n) * scale + 3, (y / n) * scale)) + 0.5 * Math.abs(noise((x / n) * scale * 2.3, (y / n) * scale * 2.3 + 7));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; d[k] = 128 + (h(x - 1, y) - h(x + 1, y)) * amp; d[k + 1] = 128 + (h(x, y - 1) - h(x, y + 1)) * amp; d[k + 2] = 225; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
let skins = null;
export function getSkins() {
  if (skins) return skins;
  const r = rngFrom(4);
  const paper = canvas(512, 256, (x, w, h) => {
    x.fillStyle = '#fffdf5'; x.fillRect(0, 0, w, h); x.lineWidth = 2.5; x.strokeStyle = '#7fb4dc';
    for (let y = 20; y < h; y += 22) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
    x.strokeStyle = '#ec6a6a'; x.lineWidth = 3; for (const k of [0.16, 0.84]) { x.beginPath(); x.moveTo(w * k, 0); x.lineTo(w * k, h); x.stroke(); }
    x.strokeStyle = '#3b57a8'; x.lineWidth = 3; x.lineJoin = 'round'; // a bit of homework
    for (let l = 0; l < 6; l++) { x.beginPath(); let px = w * (l % 2 ? 0.55 : 0.2), py = 38 + l * 34; x.moveTo(px, py); for (let i = 0; i < 26; i++) { px += 4 + r() * 3; x.lineTo(px, py - r() * 13); } x.stroke(); }
  });
  const balsa = canvas(256, 256, (x, w, h) => {
    x.fillStyle = '#e9c48c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 130; i++) { x.strokeStyle = `rgba(${140 + r() * 40},${84 + r() * 30},${36 + r() * 24},${0.06 + r() * 0.2})`; x.lineWidth = 0.6 + r() * 2.2; const y = r() * h; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * 0.3, y + r() * 9 - 4, w * 0.6, y - r() * 9 + 4, w, y); x.stroke(); }
    x.fillStyle = '#e23b2e'; x.fillRect(w * 0.1, 0, 12, h); x.fillRect(w * 0.86, 0, 12, h); x.fillStyle = '#1c5f86'; x.fillRect(w * 0.165, 0, 5, h); x.fillRect(w * 0.82, 0, 5, h);
  });
  const rubber = canvas(256, 256, (x, w, h) => {
    x.fillStyle = '#2b2f36'; x.fillRect(0, 0, w, h); x.strokeStyle = '#12151a'; x.lineWidth = 9;
    for (let i = -8; i < 24; i++) { x.beginPath(); x.moveTo(i * 26, 0); x.lineTo(i * 26 + 70, h / 2); x.lineTo(i * 26, h); x.stroke(); }
    x.fillStyle = '#ef4a36'; x.fillRect(0, h * 0.45, w, 24);
  });
  const feather = canvas(128, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f3fbff'); g.addColorStop(0.3, '#48c1d8'); g.addColorStop(0.78, '#1a6fc4'); g.addColorStop(0.9, '#12305e'); g.addColorStop(1, '#fff7e0'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let y = -40; y < h; y += 3.4) { x.strokeStyle = `rgba(${r() > 0.5 ? '255,255,255' : '6,30,70'},${0.08 + r() * 0.2})`; x.lineWidth = 1.3; x.beginPath(); x.moveTo(w / 2, y); x.lineTo(0, y + 34); x.moveTo(w / 2, y); x.lineTo(w, y + 34); x.stroke(); }
    for (const y of [120, 150, 180]) { x.fillStyle = 'rgba(12,34,80,.55)'; x.fillRect(0, y, w, 9); }
    x.fillStyle = '#fff6e2'; x.fillRect(w / 2 - 3, 0, 6, h);
  });
  const cardboard = canvas(256, 256, (x, w, h) => {
    x.fillStyle = '#c4935c'; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 7) { x.fillStyle = `rgba(90,52,20,${0.1 + r() * 0.12})`; x.fillRect(i, 0, 2.5, h); }
    for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${r() > 0.5 ? '255,230,190' : '80,45,15'},.12)`; x.fillRect(r() * w, r() * h, 3, 2); }
    x.fillStyle = 'rgba(238,214,160,.85)'; x.fillRect(w * 0.44, 0, 30, h); x.fillStyle = '#5a3414'; x.font = '900 30px sans-serif'; x.fillText('FRAGILE', 6, 150); x.fillText('UP ▲', 164, 90);
  });
  const can = canvas(256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e9eef2'); g.addColorStop(0.12, '#17b3a3'); g.addColorStop(0.88, '#0c8f86'); g.addColorStop(1, '#e9eef2'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, 160); x.bezierCurveTo(80, 90, 170, 200, w, 110); x.lineTo(w, 140); x.bezierCurveTo(170, 230, 80, 120, 0, 190); x.fill(); x.font = 'italic 900 58px sans-serif'; x.fillText('FLING', 34, 105); x.fillStyle = '#ffd23f'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(r() * w, r() * h, 2 + r() * 6, 0, 7); x.fill(); }
  });
  const leaf = canvas(256, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#5cb03c'); g.addColorStop(0.5, '#a8dc5a'); g.addColorStop(1, '#4c9c34'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 44; i++) { x.strokeStyle = `rgba(${i % 2 ? '30,90,24' : '220,250,150'},.45)`; x.lineWidth = 2; x.beginPath(); x.moveTo(i * 6, 0); x.lineTo(i * 6 + (i * 6 < w / 2 ? -26 : 26), h); x.stroke(); } x.fillStyle = '#d8f09a'; x.fillRect(0, h * 0.32, w, 9); });
  const toast = canvas(256, 256, (x, w, h) => { x.fillStyle = '#d9985a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${r() > 0.5 ? '90,44,14' : '255,220,160'},${0.1 + r() * 0.3})`; x.beginPath(); x.arc(r() * w, r() * h, 1 + r() * 4, 0, 7); x.fill(); } x.lineWidth = 34; x.strokeStyle = '#6c3414'; x.strokeRect(0, 0, w, h); x.fillStyle = 'rgba(40,18,6,.5)'; for (let i = 0; i < 4; i++) x.fillRect(w * (0.16 + i * 0.2), h * 0.12, 15, h * 0.76); x.fillStyle = 'rgba(255,232,130,.9)'; x.beginPath(); x.ellipse(w * 0.5, h * 0.45, 40, 30, 0.4, 0, 7); x.fill(); });
  const silk = canvas(256, 256, (x, w, h) => { const c = ['#ff5a4c', '#ffb02e', '#ffe45a', '#4cc88a', '#3c9cf0', '#8c5ae0']; for (let i = 0; i < 12; i++) { x.fillStyle = c[i < 6 ? i : 11 - i]; x.fillRect((i * w) / 12, 0, w / 12 + 1, h); } x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 3; for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo((i * w) / 12, 0); x.lineTo((i * w) / 12, h); x.stroke(); } });
  const carbon = canvas(128, 128, (x, w, h) => { x.fillStyle = '#15181e'; x.fillRect(0, 0, w, h); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { x.fillStyle = (i + j) % 4 < 2 ? '#2e343e' : '#0c0e12'; x.fillRect(i * 8, j * 8, 7.5, 7.5); } x.fillStyle = '#ff5a2c'; x.fillRect(0, 56, w, 5); }); carbon.repeat.set(3, 1);
  const std = o => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
  const bubN = (() => { const n = 128, c = 16, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const row = Math.floor(y / c), u = (((x + (row % 2) * c / 2) % c) / c - 0.5) * 2, v = ((y % c) / c - 0.5) * 2, q = Math.hypot(u, v), k = (y * n + x) * 4, a = q < 0.85 ? 118 : 0; d[k] = 128 + u * a; d[k + 1] = 128 + v * a; d[k + 2] = 210; d[k + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.5); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
  const foilN = crumple(9, 330), gumN = crumple(4, 90), paperN = crumple(3, 60);
  return (skins = {
    paper: std({ map: paper, roughness: 0.85, normalMap: paperN, normalScale: new THREE.Vector2(0.5, 0.5) }),
    balsa: std({ map: balsa, roughness: 0.62 }),
    foil: std({ color: '#eef3f7', metalness: 1, roughness: 0.2, normalMap: foilN, normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 2 }),
    rubber: std({ map: rubber, roughness: 0.55 }),
    dart: new THREE.MeshStandardMaterial({ color: '#d7dee4', metalness: 0.9, roughness: 0.24 }),
    gum: new THREE.MeshPhysicalMaterial({ color: '#ff7fb6', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.16, normalMap: gumN, normalScale: new THREE.Vector2(0.5, 0.5), emissive: '#ff3f86', emissiveIntensity: 0.22, envMapIntensity: 0.45, side: THREE.DoubleSide }),
    feather: std({ map: feather, roughness: 0.7 }),
    leaf: std({ map: leaf, roughness: 0.55 }), toast: std({ map: toast, roughness: 0.95 }), silk: std({ map: silk, roughness: 0.38 }),
    carbon: new THREE.MeshPhysicalMaterial({ map: carbon, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0.3, side: THREE.DoubleSide, envMapIntensity: 1.2 }),
    jelly: new THREE.MeshPhysicalMaterial({ color: '#4cd66a', roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.72, emissive: '#1fae4a', emissiveIntensity: 0.3, side: THREE.DoubleSide, envMapIntensity: 1.3 }),
    cardboard: std({ map: cardboard, roughness: 0.92 }),
    can: std({ map: can, metalness: 0.75, roughness: 0.24, envMapIntensity: 1.7 }),
    bubble: new THREE.MeshPhysicalMaterial({ color: '#d5f1fb', roughness: 0.12, clearcoat: 1, normalMap: bubN, normalScale: new THREE.Vector2(1.5, 1.5), transparent: true, opacity: 0.82, side: THREE.DoubleSide, envMapIntensity: 1.3 }),
    balloon: new THREE.MeshPhysicalMaterial({ color: '#ff3d6e', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#ff1f50', emissiveIntensity: 0.12, envMapIntensity: 0.9, side: THREE.DoubleSide }),
  });
}

/* ---------- shapes ---------- */

const SHAPES = { // root chord, tip chord, sweep, dihedral, camber, thickness, ragged edge, droop
  paper: { root: 1.5, tip: 0.12, sweep: 1.15, di: 0.26, cam: 0.03, th: 0.018, rag: 0 },
  balsa: { root: 0.82, tip: 0.5, sweep: 0.12, di: 0.24, cam: 0.075, th: 0.05, rag: 0, round: 1 },
  foil: { root: 0.95, tip: 0.3, sweep: 0.92, di: 0.08, cam: 0.04, th: 0.035, rag: 0.055 },
  rubber: { root: 0.86, tip: 0.7, sweep: 0.28, di: 0.14, cam: 0.05, th: 0.13, rag: 0 },
  leaf: { root: 0.9, tip: 0.34, sweep: 0.35, di: 0.2, cam: 0.1, th: 0.02, rag: 0.05, round: 1, droop: 0.16 },
  toast: { root: 1.15, tip: 0.95, sweep: 0.05, di: 0.1, cam: 0.02, th: 0.11, rag: 0.015 },
  silk: { root: 1.25, tip: 0.1, sweep: 0.7, di: 0.3, cam: 0.16, th: 0.012, rag: 0 },
  jelly: { root: 0.95, tip: 0.75, sweep: 0.12, di: 0.1, cam: 0.08, th: 0.24, rag: 0.02, round: 1, droop: 0.12 },
  carbon: { root: 0.8, tip: 0.16, sweep: 1.15, di: 0.1, cam: 0.04, th: 0.035, rag: 0 },
  cardboard: { root: 1.05, tip: 0.72, sweep: 0.26, di: 0.12, cam: 0.02, th: 0.04, rag: 0 },
  bubble: { root: 1.1, tip: 0.8, sweep: 0.15, di: 0.16, cam: 0.08, th: 0.1, rag: 0.03, round: 1 },
  can: { root: 0.85, tip: 0.26, sweep: 0.86, di: 0.05, cam: 0.03, th: 0.06, rag: 0 },
  balloon: { root: 0.86, tip: 0.72, sweep: 0.1, di: 0.22, cam: 0.05, th: 0.3, rag: 0, round: 1 },
  gum: { root: 0.95, tip: 0.55, sweep: 0.2, di: -0.02, cam: 0.12, th: 0.15, rag: 0.07, round: 1, droop: 0.34 },
};
function wingGeometry(kind, span, scale, half) {
  const K = SHAPES[kind], S = half ? 14 : 28, N = 12, pos = [], uv = [], idx = [];
  for (const side of [1, -1]) for (let i = 0; i <= S; i++) for (let j = 0; j <= N; j++) {
    const s = half ? i / S : (i / S) * 2 - 1, a = Math.abs(s), c = j / N;
    let chord = (K.root + (K.tip - K.root) * a) * scale; if (K.round) chord *= Math.sqrt(Math.max(0.02, 1 - Math.pow(a, 5)));
    const rag = K.rag * scale * noise(s * 6 + 5, c * 4);
    const z = K.sweep * a * scale + (K.round ? (1 - Math.sqrt(Math.max(0.02, 1 - Math.pow(a, 5)))) * K.root * 0.35 * scale : 0) + c * chord - K.root * 0.42 * scale + rag;
    const y = K.di * a * span * 0.5 * (K.droop ? 1 : 1) - (K.droop || 0) * a * a * a * scale + K.cam * scale * 4 * c * (1 - c) + side * K.th * scale * Math.sqrt(Math.max(0, 4 * c * (1 - c))) * (a > 0.985 ? 0.2 : 1) + rag * 0.6;
    pos.push(s * span * 0.5, y, z); uv.push(half ? s : (s + 1) / 2, c);
  }
  const off = (S + 1) * (N + 1);
  for (let i = 0; i < S; i++) for (let j = 0; j < N; j++) {
    const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); const p = a + off, q = b + off; idx.push(p, q, p + 1, q, q + 1, p + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
let leafCache = null;
function leaf() { // one feather, lying along +z
  if (leafCache) return leafCache;
  const n = 16, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const s = i / n, w = 0.17 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.86 + 0.1)), 0.6) * (0.55 + 0.6 * s) * (s > 0.97 ? 0.45 : 1); for (const e of [-1, -0.5, 0, 0.5, 1]) { pos.push(e * w, -Math.abs(e) * w * 0.22 - s * s * 0.06, s + Math.abs(e) * 0.03); uv.push(0.5 + e / 2, 1 - s); } if (i < n) for (let k = 0; k < 4; k++) { const a = i * 5 + k; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return (leafCache = g);
}
function feathers(list) {
  const g = new THREE.Group(); for (const f of list) { const m = new THREE.Mesh(leaf(), getSkins().feather); m.position.set(f.x || 0, f.y || 0, f.z || 0); m.rotation.set(f.rx || 0, f.ry || 0, f.rz || 0, 'YXZ'); m.scale.set(f.w || 1, 1, f.l || 1); g.add(m); } return g;
}

function buildWings(k) {
  if (k === 'feather') {
    const L = []; for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const t = i / 8; L.push({ x: s * (0.12 + t * 0.86), y: 0.05 + t * 0.2 + i * 0.004, z: -0.3 + t * 0.06, ry: s * (0.1 + t * 1.12), l: 0.8 + t * 0.38, w: 1.35, rz: s * 0.12 }); } for (let i = 0; i < 6; i++) { const t = i / 5; L.push({ x: s * (0.1 + t * 0.72), y: 0.1 + t * 0.19, z: -0.36 + t * 0.06, ry: s * (0.12 + t * 0.95), l: 0.48, w: 1.2, rz: s * 0.12 }); } }
    return feathers(L);
  }
  const span = { paper: 2.3, balsa: 3, foil: 2.45, rubber: 2.5, gum: 2.5, cardboard: 2.6, bubble: 2.8, can: 2.35, balloon: 2.9, leaf: 2.9, toast: 2.3, silk: 3, jelly: 2.4, carbon: 2.7 }[k];
  return new THREE.Mesh(wingGeometry(k, span, 1), getSkins()[k]);
}
function buildTail(k) {
  const g = new THREE.Group();
  if (k === 'feather') g.add(feathers([-2, -1, 0, 1, 2].map(i => ({ x: i * 0.05, y: 0.02 - Math.abs(i) * 0.006, z: -0.25, ry: i * 0.3, l: 0.95, w: 1.1 })).concat([{ y: 0.05, z: -0.2, rx: 0.75, rz: Math.PI / 2, l: 0.55 }])));
  else {
    g.add(new THREE.Mesh(wingGeometry(k, { paper: 0.95, balsa: 1.15, foil: 1, rubber: 1, gum: 1, cardboard: 1.1, bubble: 1.1, can: 0.95, balloon: 1.1, leaf: 1.1, toast: 1, silk: 1.2, jelly: 1, carbon: 1.05 }[k], 0.46), getSkins()[k]));
    const fin = new THREE.Mesh(wingGeometry(k, 1.05, 0.5, true), getSkins()[k]); fin.rotation.z = Math.PI / 2; fin.position.y = 0.02; g.add(fin);
  }
  g.position.set(0, 0.03, 0.98); return g;
}
function buildNose(k) {
  const g = new THREE.Group(), M = getSkins()[k]; let m;
  const lump = (r, sx, sy, sz, amp, f) => { const q = new THREE.IcosahedronGeometry(r, 5), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + amp * noise(x * f + 3, y * f + z * f * 0.8); p.setXYZ(i, x * n * sx, y * n * sy, z * n * sz); } q.computeVertexNormals(); return new THREE.Mesh(q, M); };
  if (k === 'paper') { m = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.8, 5), M); m.rotation.x = -Math.PI / 2; m.position.z = -0.25; }
  else if (k === 'balsa') { m = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.34, 8, 18), M); m.rotation.x = Math.PI / 2; m.position.z = -0.08; }
  else if (k === 'leaf') { m = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.85, 9), M); m.rotation.x = -Math.PI / 2; m.position.z = -0.25; m.scale.y = 1; }
  else if (k === 'toast') { m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.13), M); m.position.z = -0.05; }
  else if (k === 'silk') { m = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), M); m.scale.set(0.85, 0.7, 1.5); m.position.z = -0.12; }
  else if (k === 'jelly') { m = lump(0.31, 1.02, 0.95, 1.1, 0.05, 3); }
  else if (k === 'carbon') { m = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.05, 20), M); m.rotation.x = -Math.PI / 2; m.position.z = -0.34; }
  else if (k === 'cardboard') { m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.55), M); m.position.z = -0.05; }
  else if (k === 'can') { m = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.62, 28), M); m.rotation.x = Math.PI / 2; m.position.z = -0.1; const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 8, 28), getSkins().foil); rim.position.z = -0.41; g.add(rim); }
  else if (k === 'bubble') m = lump(0.31, 1, 0.95, 1.15, 0.08, 5);
  else if (k === 'balloon') { m = lump(0.36, 1, 1, 1.12, 0, 1); m.position.z = -0.12; const knot = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 12), M); knot.rotation.x = -Math.PI / 2; knot.position.z = 0.32; g.add(knot); }
  else if (k === 'foil') m = lump(0.25, 1, 0.9, 1.35, 0.42, 7);
  else if (k === 'dart') { // a weighted steel tip in a plastic collar
    m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.98], [0.018, 0.94], [0.05, 0.72], [0.075, 0.5], [0.16, 0.34], [0.19, 0.16], [0.17, 0], [0.1, -0.1], [0, -0.12]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 28), M); m.rotation.x = -Math.PI / 2;
    const plastic = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 }), collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.24, 24), plastic('#ef3e2c')), ring = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.035, 10, 28), plastic('#ffd23f')); collar.rotation.x = -Math.PI / 2; collar.position.z = 0.1; ring.position.z = -0.03; g.add(collar, ring); }
  else if (k === 'gum') m = lump(0.29, 1.05, 0.92, 1.15, 0.3, 4);
  else if (k === 'rubber') { m = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.115, 16, 36), M); M.map.repeat.set(1, 1); const hub = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), getSkins().balsa); hub.scale.z = 1.5; g.add(hub); }
  else { m = feathers([0, 1, 2, 3, 4, 5, 6].map(i => ({ rz: (i / 7) * TAU, rx: 0.32, l: 0.62, w: 0.95, z: -0.22 }))); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), getSkins().balsa); tip.position.z = -0.2; tip.scale.z = 1.7; g.add(tip); }
  g.add(m); g.position.z = -1.12; return g;
}

export function makeGlider(build, pilot = 'frog') {
  if (isLegend(build)) {
    const g = new THREE.Group(), body = makeLegend(build.wings), frog = makePilot(pilot); frog.y0 = body.seat[1]; frog.position.set(...body.seat); frog.scale.setScalar(1.18); body.add(frog);
    body.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; });
    let jump = 0; g.add(body); g.rotation.order = 'YXZ'; Object.assign(g, { body, frog, parts: {}, build: { ...build }, pop: () => (jump = 1) });
    g.animate = (t, dt, inp, speed) => { frog.animate(t, dt, inp, speed); body.move?.(t, speed); jump = Math.max(0, jump - dt * 2.4); body.scale.setScalar(1 + Math.sin(jump * 12) * 0.22 * jump); };
    return g;
  }
  const g = new THREE.Group(), body = new THREE.Group(), stick = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 2.15, 6, 12), getSkins().balsa);
  stick.rotation.x = Math.PI / 2; body.add(stick);
  const parts = { nose: buildNose(build.nose), wings: buildWings(build.wings), tail: buildTail(build.tail) };
  parts.wings.position.set(0, 0.05, -0.18);
  for (const k in parts) body.add(parts[k]);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: '#ef3e2c', roughness: 0.6 })); band.position.set(0, 0.09, 0.3); body.add(band);
  const frog = makePilot(pilot); frog.y0 = 0.13; frog.position.set(0, 0.13, 0.02); frog.scale.setScalar(1.18); body.add(frog);
  body.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  g.add(body); g.rotation.order = 'YXZ'; g.body = body; g.frog = frog; g.parts = parts; g.build = { ...build };
  g.pop = slot => { parts[slot].userData.pop = 1; };
  g.animate = (t, dt, inp, speed) => {
    frog.animate(t, dt, inp, speed);
    for (const k in parts) { const u = parts[k].userData; if (u.pop > 0) { u.pop = Math.max(0, u.pop - dt * 2.4); const e = u.pop; parts[k].scale.setScalar(1 + Math.sin(e * 12) * 0.28 * e); } }
    if (['gum', 'feather', 'balloon', 'bubble', 'jelly', 'silk', 'leaf'].includes(build.wings)) parts.wings.rotation.x = Math.sin(t * 7) * 0.02 * Math.min(1, speed / 15);
  };
  return g;
}

/* ---------- slingshot and windsock ---------- */

export function makeSlingshot() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ map: canvas(128, 256, (x, w, h) => { const r = rngFrom(8); x.fillStyle = '#a8693c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${60 + r() * 50},${28 + r() * 24},12,${0.1 + r() * 0.25})`; x.lineWidth = 1 + r() * 3; const X = r() * w; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + 8, h * 0.3, X - 8, h * 0.7, X, h); x.stroke(); } }), roughness: 0.75 });
  const limb = (pts, r) => { const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, r, 14); g.add(new THREE.Mesh(t, wood)); };
  limb([[0, -4.4, 0], [0.05, -3, 0], [0, -1.9, 0]], 0.34);
  const stone = new THREE.MeshStandardMaterial({ color: '#a3968a', roughness: 0.95, flatShading: true });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34 + (i % 3) * 0.1, 0), stone); m.position.set(Math.cos(a) * 0.72, -3.3, Math.sin(a) * 0.72); m.rotation.set(i, i * 2, i); m.scale.y = 0.75; g.add(m); }
  for (const s of [-1, 1]) {
    limb([[0, -2.1, 0], [s * 0.7, -1.3, 0], [s * 1.35, -0.5, 0], [s * 1.5, 0.55, 0]], 0.25);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 12), wood); cap.position.set(s * 1.5, 0.58, 0); g.add(cap);
    for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 8, 20), new THREE.MeshStandardMaterial({ color: '#ef3e2c', roughness: 0.6 })); w.rotation.x = Math.PI / 2; w.position.set(s * 1.49, 0.12 + i * 0.09, 0); g.add(w); }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const bands = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8), new THREE.MeshStandardMaterial({ color: '#e2452f', roughness: 0.5 })); m.castShadow = true; g.add(m); return m; });
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshStandardMaterial({ color: '#7a4527', roughness: 0.9 })); pouch.scale.set(1.5, 0.8, 0.5); pouch.castShadow = true; g.add(pouch);
  const a = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  g.stretch = p => { // p: pouch position in local space
    pouch.position.copy(p);
    bands.forEach((b, i) => { const tip = a.set((i ? 1 : -1) * 1.5, 0.3, 0), d = p.clone().sub(tip), L = d.length(); b.position.copy(tip).addScaledVector(d, 0.5); b.quaternion.setFromUnitVectors(up, d.normalize()); const w = 1.25 / Math.sqrt(0.6 + L * 0.35); b.scale.set(w, L, w); });
  };
  g.rotation.order = 'YXZ'; return g;
}
export function makeWindsock() {
  const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 6, 10), new THREE.MeshStandardMaterial({ color: '#fdf6ea', roughness: 0.5 })); pole.position.y = 3; pole.castShadow = true; g.add(pole);
  const sock = new THREE.Group(); sock.position.y = 5.85; g.add(sock); const segs = []; let p = sock;
  for (let i = 0; i < 6; i++) { const s = new THREE.Group(); s.position.z = i ? -0.52 : 0; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.36 - i * 0.04, 0.4 - i * 0.04, 0.54, 18, 1, true), new THREE.MeshStandardMaterial({ color: i % 2 ? '#fff9ec' : '#ef3e2c', side: THREE.DoubleSide, roughness: 0.8 })); m.rotation.x = -Math.PI / 2; m.position.z = -0.27; m.castShadow = true; s.add(m); p.add(s); segs.push(s); p = s; }
  sock.rotation.order = 'YXZ';
  g.blow = (w, t) => { sock.rotation.y = Math.atan2(-w.x, -w.z); const droop = Math.max(0, 1 - w.speed / 5.5); segs.forEach((s, i) => { s.rotation.x = -droop * (i ? 0.2 : 0.55) + Math.sin(t * (4 + w.speed) - i * 0.9) * 0.05; s.rotation.y = Math.sin(t * (3 + w.speed * 0.7) - i * 0.8) * 0.06; }); };
  return g;
}

/* ---------- ribbons: thread and wingtip trails ---------- */

export function makeRibbon(max, width, color, { fade = true, opacity = 1, add = false } = {}) {
  const pos = new Float32Array(max * 6), al = new Float32Array(max * 2), idx = []; for (let i = 0; i < max - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(al, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { rb: { value: 0 }, c: { value: new THREE.Color(color) }, o: { value: opacity } }, vertexShader: 'attribute float al; varying float a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float o,rb; varying float a; void main(){ vec3 k=mix(c,clamp(abs(mod(a*7.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.),rb); gl_FragColor=vec4(k,a*o); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.pts = [];
  const d = new THREE.Vector3(), v = new THREE.Vector3(), s = new THREE.Vector3(); let wide = 1;
  mesh.draw = cam => {
    const P = mesh.pts, n = Math.min(P.length, max); g.setDrawRange(0, Math.max(0, (n - 1) * 6)); if (n < 2) return;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], q = P[i]; d.subVectors(b, a); v.subVectors(q, cam.position); const dist = v.length(); s.crossVectors(d, v).normalize().multiplyScalar(width * wide * Math.max(1, dist * 0.055));
      pos[i * 6] = q.x + s.x; pos[i * 6 + 1] = q.y + s.y; pos[i * 6 + 2] = q.z + s.z; pos[i * 6 + 3] = q.x - s.x; pos[i * 6 + 4] = q.y - s.y; pos[i * 6 + 5] = q.z - s.z; al[i * 2] = al[i * 2 + 1] = fade ? Math.pow(i / n, 1.4) : 1;
    }
    g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true;
  };
  mesh.look = (c, w = 1) => { m.uniforms.c.value.set(c === 'rainbow' ? '#fff' : c); m.uniforms.rb.value = c === 'rainbow' ? 1 : 0; wide = w; };
  mesh.fadeTo = o => (m.uniforms.o.value = o); return mesh;
}
