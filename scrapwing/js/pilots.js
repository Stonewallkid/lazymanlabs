// Twelve pilots on one shared skeleton, so they all steer, panic, dive and celebrate.
import * as THREE from 'three';

const std = (c, o) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, clearcoat: 0.5, ...o });
const COLORS = { // skin, belly, scarf, goggles
  frog: ['#58b83a', '#e6efa0', '#f0412d', '#8a4a2c'], penguin: ['#27384a', '#ffffff', '#2fa8d8', '#f0a02c'], duckling: ['#ffd02e', '#fff0a8', '#3c7ce0', '#8a4a2c'], cat: ['#f0963c', '#fff0dc', '#3fae7a', '#5a3a8a'],
  raccoon: ['#8c93a0', '#e4e6ea', '#d9482f', '#2c3038'], robot: ['#b4c4d0', '#5c7484', '#ffb02e', '#2f4a5c'], dino: ['#3fae9c', '#d8f0b4', '#ff7a3c', '#5a3a2c'], pumpkin: ['#f0842a', '#d9661a', '#6c4ab0', '#2c1c3c'],
  alien: ['#8ce04a', '#c8f59a', '#c84ae0', '#3a2a6c'], ghost: ['#f4f6ff', '#ffffff', '#7a5ae0', '#4a4468'], astronaut: ['#f2f3f8', '#d4d8e4', '#ff7a2c', '#c8cad4'], unicorn: ['#fff4fb', '#ffffff', '#ff6fb4', '#b07ae8'],
};

export function makePilot(kind = 'frog') {
  if (!COLORS[kind]) kind = 'frog';
  const g = new THREE.Group(), [cSkin, cBelly, cScarf, cStrap] = COLORS[kind];
  const metal = kind === 'robot', skin = std(cSkin, metal ? { metalness: 0.7, roughness: 0.3 } : kind === 'ghost' ? { transparent: true, opacity: 0.82, emissive: '#8f9cff', emissiveIntensity: 0.28 } : {}), belly = std(cBelly, metal ? { metalness: 0.5 } : {});
  const dark = std('#14222b', { roughness: 0.1 }), white = std('#ffffff'), strapM = std(cStrap, { clearcoat: 0.1 }), red = new THREE.MeshStandardMaterial({ color: cScarf, side: THREE.DoubleSide, roughness: 0.8 });
  const mesh = (geo, m, p, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); p.add(q); return q; };
  const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1, p = g) => { const q = mesh(new THREE.SphereGeometry(r, 20, 14), m, p, x, y, z); q.scale.set(sx, sy, sz); return q; };
  const cone = (r, h, m, p, x, y, z, rx = 0, rz = 0, n = 14) => mesh(new THREE.ConeGeometry(r, h, n), m, p, x, y, z, rx, 0, rz);
  const head = new THREE.Group(); head.position.set(0, 0.34, -0.03); g.add(head);

  if (metal) { mesh(new THREE.BoxGeometry(0.3, 0.27, 0.26), skin, g, 0, 0.13, 0.02); mesh(new THREE.BoxGeometry(0.17, 0.12, 0.02), belly, g, 0, 0.14, -0.12); mesh(new THREE.BoxGeometry(0.38, 0.29, 0.31), skin, head, 0, 0.01, 0); }
  else { ball(0.17, skin, 0, 0.14, 0.03, 1, 1.05, 1.05); ball(0.14, belly, 0, 0.12, -0.05, 0.95, 1, 0.95); }
  if (!metal) ball(0.185, skin, 0, 0, 0, kind === 'frog' ? 1.16 : 1.06, kind === 'frog' ? 0.84 : 0.98, 1, head);

  // eyes: on top for the frog, in front for everyone else
  const top = kind === 'frog', ex = top ? 0.117 : kind === 'alien' ? 0.085 : 0.078, ey = top ? 0.145 : 0.045, ez = top ? -0.045 : -0.155, er = kind === 'alien' ? 0.075 : top ? 0.072 : 0.058, pupils = [];
  if (top) { ball(0.165, belly, 0, -0.055, -0.03, 1.08, 0.6, 1, head); for (const s of [-1, 1]) ball(0.088, skin, s * 0.115, 0.135, -0.01, 1, 1, 1, head); }
  if (kind === 'raccoon') ball(0.186, dark, 0, 0.045, -0.012, 1.07, 0.36, 1.0, head);
  for (const s of [-1, 1]) {
    if (kind === 'pumpkin') { const e = cone(0.062, 0.08, new THREE.MeshBasicMaterial({ color: '#ffe04a' }), head, s * 0.08, 0.045, -0.165, 0, 0, 3); e.scale.z = 0.4; pupils.push(e); continue; }
    ball(er, kind === 'alien' ? dark : metal ? new THREE.MeshBasicMaterial({ color: '#6cf0ff' }) : white, s * ex, ey, ez, 1, kind === 'alien' ? 1.35 : 1, metal ? 0.5 : 1, head);
    if (kind !== 'alien') pupils.push(ball(er * 0.5, dark, s * ex, ey + 0.005, ez - er * 0.82, 1, 1, 0.6, head)); else pupils.push(ball(0.016, white, s * ex + 0.02, ey + 0.05, ez - 0.066, 1, 1, 1, head));
    if (kind !== 'astronaut') mesh(new THREE.TorusGeometry(er + 0.012, 0.014, 8, 22), strapM, head, s * ex, ey, ez - 0.012);
  }
  if (kind !== 'astronaut') { const st = mesh(new THREE.TorusGeometry(0.2, 0.02, 6, 30), strapM, head, 0, top ? 0.085 : 0.055, 0.0, Math.PI / 2 - (top ? 0.25 : 0.06)); st.scale.set(metal ? 1.12 : 1.02, metal ? 1 : 0.95, 1); }
  const my = kind === 'frog' ? -0.03 : -0.06, mouth = mesh(new THREE.TorusGeometry(kind === 'frog' ? 0.085 : 0.05, 0.011, 6, 16, Math.PI), dark, head, 0, my, -0.18, 0, 0, Math.PI), gasp = ball(0.05, dark, 0, -0.075, -0.17, 1, 1.2, 0.4, head);
  const beak = c => { const m = std(c); const b = ball(0.075, m, 0, -0.03, -0.205, 1.05, 0.42, 1.25, head); mouth.scale.setScalar(0.001); return b; };

  // what makes each one itself, mostly seen from behind
  const wiggly = []; const wig = (m, amp = 0.2, sp = 5) => { m.w = [m.rotation.x, m.rotation.z, amp, sp]; wiggly.push(m); return m; };
  if (kind === 'penguin') { beak('#ff9d2e'); ball(0.09, belly, 0, -0.04, -0.11, 1.4, 1, 0.8, head); }
  if (kind === 'duckling') { beak('#ff7a1f').scale.set(1.35, 0.4, 1.4); for (const a of [-0.35, 0, 0.35]) wig(cone(0.022, 0.13, skin, head, a * 0.12, 0.22, 0.02, 0.3, -a), 0.3, 9); cone(0.07, 0.16, skin, g, 0, 0.12, 0.24, 1.1); }
  if (kind === 'cat' || kind === 'raccoon') {
    for (const s of [-1, 1]) { cone(0.075, 0.15, skin, head, s * 0.125, 0.185, 0.01, 0, -s * 0.28); cone(0.042, 0.09, kind === 'cat' ? std('#ffb4b4') : dark, head, s * 0.125, 0.18, -0.03, 0, -s * 0.28); if (kind === 'cat') for (const k of [-1, 0, 1]) mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 4), white, head, s * 0.16, -0.045 + k * 0.022, -0.14, 0, 0, Math.PI / 2 + k * 0.16); }
    ball(0.07, belly, 0, -0.05, -0.145, 1.25, 0.8, 0.9, head); ball(0.024, kind === 'cat' ? std('#ff7a8a') : dark, 0, -0.022, -0.21, 1.2, 0.8, 0.8, head);
    const tail = new THREE.Group(); tail.position.set(0.04, 0.08, 0.2); for (let i = 0; i < 7; i++) ball(kind === 'cat' ? 0.042 : 0.062 - Math.abs(i - 3) * 0.004, kind === 'raccoon' && i % 2 ? dark : skin, Math.sin(i * 0.5) * 0.05, i * 0.062, 0.03 + i * 0.022, 1, 1, 1, tail); g.add(tail); wig(tail, 0.25, 4);
    if (kind === 'cat') for (let i = 0; i < 3; i++) ball(0.05, std('#c4661e'), 0, 0.13 - i * 0.05, 0.12 + i * 0.035, 1.9, 0.28, 0.8, head);
  }
  if (metal) { mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), strapM, head, 0, 0.23, 0); const b = ball(0.035, new THREE.MeshBasicMaterial({ color: '#ff5a3c' }), 0, 0.32, 0, 1, 1, 1, head); wig(b, 0, 0); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14), strapM, head, s * 0.21, 0.02, 0, 0, 0, Math.PI / 2); mesh(new THREE.BoxGeometry(0.18, 0.16, 0.06), strapM, g, 0, 0.15, 0.17); }
  if (kind === 'dino') { const sp = std('#ff9a3c'); for (let i = 0; i < 4; i++) cone(0.05 - i * 0.004, 0.11, sp, head, 0, 0.19 - i * 0.055, 0.02 + i * 0.058, 0.5 + i * 0.35, 0, 4); for (let i = 0; i < 3; i++) cone(0.045, 0.1, sp, g, 0, 0.24 - i * 0.07, 0.18 + i * 0.03, 1.4, 0, 4); ball(0.1, skin, 0, -0.045, -0.12, 1.05, 0.75, 1.1, head); const t = new THREE.Group(); t.position.set(0, 0.07, 0.18); for (let i = 0; i < 5; i++) ball(0.075 - i * 0.012, skin, 0, -i * 0.006, i * 0.062, 1, 1, 1.2, t); g.add(t); wig(t, 0.2, 5); }
  if (kind === 'pumpkin') { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; ball(0.1, skin, Math.sin(a) * 0.1, 0, Math.cos(a) * 0.1, 0.9, 1.75, 0.9, head); } mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.1, 8), std('#4c7a2c'), head, 0, 0.2, 0, 0, 0, 0.25); const lf = ball(0.06, std('#5c9a38'), 0.07, 0.17, 0.02, 1.3, 0.2, 0.7, head); wig(lf, 0.2, 7); mouth.material = gasp.material = new THREE.MeshBasicMaterial({ color: '#ffe04a' }); mouth.scale.setScalar(1.3); mouth.position.z = -0.2; gasp.position.z = -0.195; }
  if (kind === 'alien') { ball(0.15, skin, 0, 0.09, 0.03, 1.35, 0.95, 1.15, head); for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.08, 0.2, 0.02); mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.18, 6), skin, a, 0, 0.09, 0); ball(0.034, new THREE.MeshBasicMaterial({ color: '#ff6fe0' }), 0, 0.2, 0, 1, 1, 1, a); a.rotation.z = -s * 0.35; head.add(a); wig(a, 0.25, 6); } }
  if (kind === 'ghost') { for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ball(0.062, skin, Math.sin(a) * 0.12, -0.01, 0.04 + Math.cos(a) * 0.12, 1, 1.25, 1); } const t = cone(0.1, 0.34, skin, g, 0, 0.06, 0.26, 1.9); wig(t, 0.25, 4); }
  if (kind === 'astronaut') { ball(0.25, new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.26, roughness: 0.03, clearcoat: 1, metalness: 0.1 }), 0, 0.02, -0.01, 1, 0.98, 1, head); head.children[0].material = std('#c98a5c'); ball(0.17, std('#4a2c1c'), 0, 0.045, 0.035, 1.05, 0.95, 1, head); mesh(new THREE.TorusGeometry(0.17, 0.035, 10, 28), std('#ff7a2c'), g, 0, 0.225, -0.01, Math.PI / 2); mesh(new THREE.BoxGeometry(0.26, 0.28, 0.12), skin, g, 0, 0.17, 0.2); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 12), std('#ff7a2c'), g, s * 0.08, 0.17, 0.28); }
  if (kind === 'unicorn') { const h = cone(0.04, 0.24, std('#ffd86a', { metalness: 0.4 }), head, 0, 0.24, -0.1, -0.45); h.castShadow = true; for (const s of [-1, 1]) cone(0.04, 0.12, skin, head, s * 0.12, 0.18, 0.02, 0, -s * 0.2); ball(0.085, std('#ffe0ee'), 0, -0.055, -0.13, 1.1, 0.85, 1, head); const M = ['#ff6fb4', '#ffb84a', '#6fd68c', '#5cb4ff', '#b07ae8']; M.forEach((c, i) => wig(ball(0.065, std(c), (i % 2 ? 0.03 : -0.03), 0.19 - i * 0.07, 0.09 + i * 0.032 - (i > 3 ? 0.02 : 0), 1, 1.15, 1, head), 0.1, 6)); const t = new THREE.Group(); t.position.set(0, 0.12, 0.2); M.forEach((c, i) => ball(0.045, std(c), (i - 2) * 0.03, -i * 0.012, 0.04 + i * 0.05, 1, 1, 1.4, t)); g.add(t); wig(t, 0.3, 5); }

  const knot = mesh(new THREE.TorusGeometry(0.13, 0.04, 8, 24), red, g, 0, 0.235, 0, Math.PI / 2); knot.visible = kind !== 'astronaut';
  const armM = kind === 'penguin' || kind === 'duckling' ? skin : skin, arms = [-1, 1].map(s => { const a = new THREE.Group(), flat = kind === 'penguin' || kind === 'duckling', u = mesh(new THREE.CapsuleGeometry(0.034, 0.2, 4, 10), armM, a, 0, -0.1, 0); if (flat) u.scale.set(0.7, 1, 2); ball(0.055, metal ? strapM : skin, 0, -0.23, 0, flat ? 0.6 : 1.2, 0.8, 1.2, a); a.position.set(s * 0.15, 0.21, -0.02); g.add(a); a.s = s; return a; });
  if (kind !== 'ghost') for (const s of [-1, 1]) { const feet = kind === 'penguin' || kind === 'duckling' ? std('#ff9d2e') : metal ? strapM : skin; ball(0.085, metal ? belly : skin, s * 0.17, 0.05, 0.05, 0.8, 0.75, 1.7); ball(0.06, feet, s * 0.2, 0, -0.1, 1.2, 0.45, 1.5); }
  const N = 9, sg = new THREE.PlaneGeometry(0.1, 1, 1, N), scarf = new THREE.Mesh(sg, red); scarf.frustumCulled = false; g.add(scarf);
  g.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });

  let mood = 'calm', since = 0; const grin = mouth.scale.x;
  g.mood = m => { if (m !== mood) { mood = m; since = 0; } };
  g.animate = (t, dt, inp, speed) => {
    since += dt; const pan = mood === 'panic', joy = mood === 'joy', sad = mood === 'sad', L = 1 - Math.exp(-dt * 14);
    gasp.visible = pan || mood === 'dive'; mouth.visible = !gasp.visible && grin > 0.01; mouth.rotation.z = sad ? 0 : Math.PI; mouth.position.y = my + (sad ? -0.05 : 0);
    g.position.y = g.y0 + (joy ? Math.abs(Math.sin(since * 9)) * 0.32 * Math.max(0.3, 1 - since * 0.18) : kind === 'ghost' ? 0.05 + Math.sin(t * 3) * 0.03 : 0);
    head.rotation.y += ((pan ? Math.sin(t * 9) * 0.5 : -inp.x * 0.35) - head.rotation.y) * L; head.rotation.x += ((mood === 'dive' ? -0.35 : sad ? -0.3 : inp.y * 0.2) - head.rotation.x) * L;
    for (const a of arms) {
      let x = 1.15, z = a.s * 0.25; // reaching for the controls
      if (pan) { x = Math.sin(t * 17 + a.s) * 0.7; z = a.s * (2.5 + Math.sin(t * 21 + a.s * 2) * 0.35); }
      else if (joy) { x = 0; z = a.s * (2.6 + Math.sin(t * 14) * 0.3); } else if (mood === 'dive') { x = 2.4; z = a.s * 0.12; } else if (sad) { x = 0.3; z = a.s * 0.3; } else z += inp.x * 0.35;
      a.rotation.x += (x - a.rotation.x) * L; a.rotation.z += (z - a.rotation.z) * L;
    }
    for (const p of pupils) p.scale.setScalar(pan ? 0.62 : 1);
    wiggly.forEach((m, i) => { const [rx, rz, amp, sp] = m.w; m.rotation.x = rx + Math.sin(t * sp + i) * amp * 0.4 * (0.4 + speed / 30); m.rotation.z = rz + Math.sin(t * sp * 0.8 + i * 2) * amp * (0.4 + speed / 30); });
    const p = sg.attributes.position, f = Math.min(1, speed / 24);
    for (let i = 0; i <= N; i++) { const s = i / N, w = 0.05 * (1 + s * 0.5), y = 0.25 - (1 - f) * s * s * 0.35 + Math.sin(t * (6 + f * 13) - s * 7) * 0.075 * s, z = 0.1 + s * (0.25 + 0.6 * f), x = Math.sin(t * (5 + f * 8) - s * 5) * 0.06 * s; p.setXYZ(i * 2, x - w, y, z); p.setXYZ(i * 2 + 1, x + w, y + 0.03 * s, z); }
    p.needsUpdate = true; sg.computeVertexNormals();
  };
  return g;
}

/* Trails: two wingtip ribbon colours, and sometimes something scattered behind. */
export const TRAIL_LOOK = {
  white: { a: '#ffffff', b: '#ffffff', w: 1 }, smoke: { a: '#ef3e2c', b: '#ef3e2c', w: 2.2, puff: ['#ef3e2c', '#ff8a7a'], size: 0.5, grow: 1.2, rate: 1 },
  bubbles: { a: '#bff0ff', b: '#bff0ff', w: 1, puff: ['#e4fbff', '#a8e4ff', '#ffe4fa'], size: 0.24, grow: 0.12, rate: 1, rise: 1.4 }, sparks: { a: '#ffd23f', b: '#ffd23f', w: 1.2, puff: ['#fff2b0', '#ffc02e', '#ff8a2c'], size: 0.13, grow: -0.06, rate: 3, fall: 6 },
  hearts: { a: '#ff8fc0', b: '#ff8fc0', w: 1.4, puff: ['#ff4f8f', '#ff9ac4'], size: 0.4, grow: 0.1, rate: 0.5, rise: 0.8, heart: 1 }, rainbow: { a: 'rainbow', b: 'rainbow', w: 3 },
  fire: { a: '#ff7a1c', b: '#ffc02e', w: 2.4, puff: ['#ffdf6a', '#ff8a1c', '#e63a12'], size: 0.42, grow: -0.2, rate: 3, rise: 1 }, stars: { a: '#c8b8ff', b: '#8fe4ff', w: 1.3, puff: ['#ffffff', '#ffe89a', '#b8a4ff', '#8fe4ff'], size: 0.17, grow: 0, rate: 3 },
};
