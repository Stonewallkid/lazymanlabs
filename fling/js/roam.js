// Free Fly: an endless world, made up as you go. This file is the rules only: what is where, how you fly, what you find.
// Everything is worked out from the flight's seed, in squares, so nothing has to be remembered once it's behind you.
import { noise, ss, rngFrom, FLOOR, ARCH, WORLDS } from './sim.js';

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const CELL = 320, WCELL = 740, SEE = 960, CEILING = 270;

/* ---------- what you fly with ---------- */

export const ENGINES = {
  prop: { name: 'Propeller', blurb: 'A rubber band and hope.', price: 0, v: 27, boost: 42, turn: 1, climb: 0.5 },
  blower: { name: 'Leaf blower', blurb: 'Borrowed from next door. Turns on a leaf.', price: 60, v: 29, boost: 46, turn: 1.3, climb: 0.5 },
  twin: { name: 'Twin props', blurb: 'Twice the rubber bands.', price: 150, v: 34, boost: 54, turn: 1.05, climb: 0.55 },
  jetpack: { name: 'Jetpack', blurb: 'Climbs like it’s late for something.', price: 350, v: 39, boost: 66, turn: 1.2, climb: 0.85 },
  flap: { name: 'Flapping wings', blurb: 'Silly. Wonderful in corners.', price: 600, v: 36, boost: 58, turn: 1.7, climb: 0.75 },
  rocket: { name: 'Rocket', blurb: 'Very fast. Corners are your problem.', price: 1000, v: 50, boost: 98, turn: 0.85, climb: 0.7 },
  saucer: { name: 'Saucer drive', blurb: 'Nobody is asking where you got it.', price: 2500, v: 56, boost: 120, turn: 1.6, climb: 1 },
};
export const enginePrice = id => ENGINES[id]?.price ?? Infinity;

/* ---------- what there is to find ---------- */

// `hint` is all the logbook says until it's found.
export const CLIPS = {
  wings: { name: 'Monster wings', hint: 'Bigger is better.', does: 'You turn and climb better.' },
  butterfly: { name: 'Butterfly wings', hint: 'It used to be a caterpillar.', does: 'Tight turns and glitter.' },
  magnet: { name: 'Magnet hat', hint: 'Attractive headwear.', does: 'Scrap comes to you.' },
  tiny: { name: 'Shrinking pill', hint: 'Drink me, but it’s a pill.', does: 'You’re tiny. Everything else isn’t.' },
  huge: { name: 'Growing pill', hint: 'Side effects include everything.', does: 'You’re enormous.' },
  duck: { name: 'Hitchhiker', hint: 'Somebody wants a lift.', does: 'A duck is coming with you.' },
  banner: { name: 'Rude banner', hint: 'Something to say.', does: 'You’re towing a message.' },
  bubble: { name: 'Bubble', hint: 'Don’t pop it.', does: 'You bounce off everything.' },
  rainbow: { name: 'Rainbow paint', hint: 'Leave your mark, in seven colours.', does: 'You leave a rainbow behind you.' },
};
export const WONDERS = {
  dance: { name: 'Glider dance party', hint: 'Follow the bass. Stay for a song.' },
  whale: { name: 'Leaping whale', hint: 'Big splash. Wait for it.' },
  geese: { name: 'Honorary goose', hint: 'They fly in a V. There’s a gap in it.' },
  ufo: { name: 'Borrowed cow', hint: 'Somebody’s taking the cattle.' },
  sling: { name: 'The Big Fling', hint: 'You’ve seen a small one.' },
  ducks: { name: 'Duck parade', hint: 'Mum’s at the front.' },
  skyship: { name: 'Sky pirates', hint: 'That’s not where ships go.' },
  giant: { name: 'Sleeping giant', hint: 'Don’t tickle its nose.' },
  toaster: { name: 'Breakfast', hint: 'Ready in two minutes.' },
  rings: { name: 'Ring run', hint: 'All of them, in one go.' },
  gold: { name: 'End of the rainbow', hint: 'Everyone knows what’s there.' },
  portal: { name: 'Hole in the sky', hint: 'It goes somewhere else.' },
  tea: { name: 'Balloon tea party', hint: 'Four o’clock, somewhere.' },
  henge: { name: 'Glidehenge', hint: 'Nobody knows who built it.' },
  fireworks: { name: 'Fireworks barge', hint: 'Please don’t fly too close.' },
  serpent: { name: 'Sea serpent', hint: 'Three humps, or was it four?' },
  laundry: { name: 'Giant’s laundry', hint: 'It’s a good drying day.' },
  jelly: { name: 'Sky jellyfish', hint: 'Lost, but glowing.' },
  paper: { name: 'Paper planes', hint: 'They think you’re their leader.' },
  mooncat: { name: 'Moon cat', hint: 'Stay as high as you can, for a while.' },
};
export const DEEDS = {
  skim: { name: 'Wet feet', hint: 'Low. Lower. Hold it.' },
  arch: { name: 'Mind your head', hint: 'Go under, not over.' },
  roll: { name: 'Show-off', hint: 'Tap twice. Then do it again. And again.' },
  worlds: { name: 'Border hopper', hint: 'Five worlds, one flight.' },
  long: { name: 'Long way home', hint: 'Ten kilometres without stopping.' },
  dressed: { name: 'Overdressed', hint: 'Wear four things at once.' },
};
export const ALL_FINDS = { ...WONDERS, ...CLIPS, ...DEEDS }, FINDS = Object.keys(ALL_FINDS).length, FIND_PAY = 25;
export const BANNERS = ['HONK IF YOU’RE GLIDING', 'STUDENT PILOT', 'HOW’S MY FLYING?', 'JUST MARRIED', 'WASH ME', 'SEND SNACKS', 'WRONG WAY', 'NO BRAKES'];

/* ---------- the map ---------- */

const mix = (s, a, b, k) => { let h = Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(a + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(b ^ 0x165667b1, 0x27d4eb2f) ^ Math.imul(k + 11, 0x1b873593); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return ((h >>> 0) % 2147483646) + 1; };
const BIOME = 1900;
// Which world this spot belongs to: a patchwork of irregular regions.
export function biomeAt(seed, x, z) {
  const cx = Math.floor(x / BIOME), cz = Math.floor(z / BIOME); let best = 1e9, w = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const r = rngFrom(mix(seed, cx + i, cz + j, 1)), sx = (cx + i + 0.15 + r() * 0.7) * BIOME, sz = (cz + j + 0.15 + r() * 0.7) * BIOME, d = Math.hypot(x - sx, z - sz); if (d < best) { best = d; w = Math.floor(r() * WORLDS.length); } }
  return w;
}
const KINDS = [['hills', 0.44], ['mesa', 0.6], ['spires', 0.74], ['atoll', 0.86], ['volcano', 1]];
function makeIsle(r, x, z, world, floating) {
  const n = r() * 60, kind = floating ? 'float' : KINDS[(q => KINDS.findIndex(k => q < k[1]))(r())][0], R = floating ? 26 + r() * 26 : { hills: 48 + r() * 46, mesa: 40 + r() * 34, spires: 40 + r() * 26, atoll: 62 + r() * 34, volcano: 58 + r() * 34 }[kind], lift = floating ? 62 + r() * 70 : 0;
  const bumps = Array.from({ length: kind === 'spires' ? 3 + Math.floor(r() * 4) : 1 + Math.floor(r() * 3) }, () => { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.55; return { u: Math.cos(a) * d, w: Math.sin(a) * d, r: kind === 'spires' ? 7 + r() * 7 : R * (0.28 + r() * 0.24), h: kind === 'spires' ? 24 + r() * 42 : floating ? 4 + r() * 9 : 10 + r() * 26 }; }), top = 14 + r() * 22;
  const h = (u, w) => {
    const d = Math.hypot(u, w), q = d / R + 0.13 * noise((u / R) * 2.5 + n, (w / R) * 2.5) + 0.03 * noise(u * 0.14 + n, w * 0.14);
    if (floating) { if (d > R) return -999; let y = 2.6 + 0.8 * noise(u * 0.12, w * 0.12 + n) - 3 * ss(0.8, 1.02, q); for (const b of bumps) y += b.h * (1 - ss(0, 1, Math.hypot(u - b.u, w - b.w) / b.r)) * (1 - ss(0.65, 0.9, q)); return lift + y; }
    let y = 3 * (1 - ss(0.62, 0.95, q)) + FLOOR * ss(0.88, 1.14, q) + 0.3 * noise(u * 0.16, w * 0.16 + n);
    if (kind === 'hills') for (const b of bumps) y += b.h * (1 + 0.25 * noise(u * 0.09 + n, w * 0.09)) * (1 - ss(0, 1, Math.hypot(u - b.u, w - b.w) / b.r)) * (1 - ss(0.7, 0.95, q));
    else if (kind === 'mesa') y += top * (1 - ss(0.52, 0.66, q)) + (1 - ss(0.3, 0.6, q)) * 1.6 * noise(u * 0.1, w * 0.1 + n);
    else if (kind === 'spires') for (const b of bumps) { const e = Math.hypot(u - b.u, w - b.w) + 1.4 * noise(u * 0.3 + n, w * 0.3); y += b.h * (1 - ss(b.r * 0.62, b.r, e)); }
    else if (kind === 'atoll') y -= 9 * (1 - ss(0.4, 0.62, q));
    else y += (top + 14) * (1 - ss(0.05, 0.8, q)) ** 1.3 - 16 * (1 - ss(0, 0.17, q));
    return y;
  };
  return { x, z, R: floating ? R : R * 1.28, kind, world, lift, h, n, look: { mesa: 'mesa', spires: 'needle', volcano: 'volcano', float: 'mesa' }[kind] || 'home', seed: Math.floor(r() * 1e9) + 1 };
}
export const isleHeight = (I, x, z) => { const u = x - I.x, w = z - I.z; return u * u + w * w > I.R * I.R ? -999 : I.h(u, w); };

// One square of the world: maybe an island or an arch, a trail of scrap, now and then something to clip on.
export function makeCell(seed, cx, cz) {
  const r = rngFrom(mix(seed, cx, cz, 2)), x0 = (cx + 0.5) * CELL, z0 = (cz + 0.5) * CELL, home = Math.hypot(x0, z0) < CELL * 0.8, x = x0 + (r() - 0.5) * 150, z = z0 + (r() - 0.5) * 150, world = biomeAt(seed, x, z), c = { key: `${cx},${cz}`, cx, cz, isle: null, arch: null, scrap: [], clip: null, world };
  const roll = r(); if (!home) { if (roll < 0.52) c.isle = makeIsle(r, x, z, world, false); else if (roll < 0.66) c.isle = makeIsle(r, x, z, world, true); else if (roll < 0.76) c.arch = { x, z, a: r() * Math.PI, s: 1.5 + r() * 0.9, world }; }
  const ground = (px, pz) => (c.isle ? Math.max(0, isleHeight(c.isle, px, pz)) : 0);
  if (r() < 0.62) { // scrap, in lines that lead somewhere
    const n = 6 + Math.floor(r() * 7), a = r() * TAU, curl = (r() - 0.5) * 0.16, gold = r() < 0.1; let px = x0 + (r() - 0.5) * 200, pz = z0 + (r() - 0.5) * 200, b = a, y = 10 + r() * 34; const rise = (r() - 0.45) * 2.2;
    for (let i = 0; i < n; i++) { px += Math.sin(b) * 11; pz -= Math.cos(b) * 11; b += curl; y = clamp(y + rise, 6, 120); c.scrap.push({ x: px, z: pz, y: Math.max(y, ground(px, pz) + 5), gold }); }
  }
  if (!home && r() < 0.1) { // tucked away: behind things, on top of things, or very low
    const kinds = Object.keys(CLIPS), k = kinds[Math.floor(r() * kinds.length)], I = c.isle; let px = x, pz = z, y = 7;
    if (c.arch) y = 6; else if (I) { const a = r() * TAU, d = I.lift ? 0 : I.R * 0.62; px += Math.cos(a) * d; pz += Math.sin(a) * d; y = Math.max(0, isleHeight(I, px, pz)) + 6; } else y = r() < 0.5 ? 5 : 130 + r() * 60;
    c.clip = { k, x: px, z: pz, y };
  }
  return c;
}
const PLACE = Object.keys(WONDERS).filter(k => k !== 'mooncat'); // the cat comes to you
export function makeWonder(seed, cx, cz) {
  const r = rngFrom(mix(seed, cx, cz, 3)), x0 = (cx + 0.5) * WCELL, z0 = (cz + 0.5) * WCELL; if (Math.hypot(x0, z0) < 500 || r() > 0.6) return null;
  return wonder(PLACE[Math.floor(r() * PLACE.length)], x0 + (r() - 0.5) * 380, z0 + (r() - 0.5) * 380, r, `${cx},${cz}`);
}
const HIGH = { dance: 58, geese: 46, ufo: 74, skyship: 78, toaster: 34, rings: 40, portal: 62, tea: 66, laundry: 58, jelly: 48, paper: 40, mooncat: 210 };
export const wonder = (id, x, z, r, key) => { const w = { id, key, x, z, y: (HIGH[id] || 0) + (HIGH[id] ? r() * 22 : 0), a: r() * TAU, k: r(), born: 0, stay: 0, got: 0, x0: x, z0: z }; if (id === 'rings') { w.rings = []; let px = x, pz = z, a = w.a, y = w.y; const bend = (w.k - 0.5) * 0.5; for (let i = 0; i < 8; i++) { w.rings.push({ x: px, y, z: pz, a }); a += bend; px += Math.sin(a) * 46; pz -= Math.cos(a) * 46; y = clamp(y + Math.sin(i * 1.3 + w.k * 6) * 9, 22, 110); } } return w; };
const FLAT = { whale: 34, giant: 60, ducks: 60, henge: 40, fireworks: 30, serpent: 60, gold: 60, sling: 45 }; // these need open sea

/* ---------- flying ---------- */

export function takeOff(seed, engine = 'prop') {
  const s = { seed, engine, t: 0, x: 0, y: 26, z: 0, yaw: 0, pitch: 0.1, bank: 0, v: 20, roll: 0, rolls: 0, energy: 1, far: 0, scrap: 0, clips: {}, found: [], worlds: { [biomeAt(seed, 0, 0)]: 1 }, world: biomeAt(seed, 0, 0), edge: 0, cells: new Map(), wonders: new Map(), taken: new Set(), done: new Set(), skim: 0, high: 0, flung: 0, lift: 0, push: [0, 0, 0], hitch: null, dance: 0, log: {}, events: [] };
  look(s); return s;
}
// Keeps the squares around you ready and forgets the ones behind.
export function look(s) {
  const cx = Math.floor(s.x / CELL), cz = Math.floor(s.z / CELL), n = Math.ceil(SEE / CELL), k = `${cx},${cz}`; if (s.at === k) return; s.at = k;
  for (const [key, c] of s.cells) if (Math.hypot((c.cx + 0.5) * CELL - s.x, (c.cz + 0.5) * CELL - s.z) > SEE + CELL * 1.2) s.cells.delete(key);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const key = `${cx + i},${cz + j}`; if (!s.cells.has(key) && Math.hypot((cx + i + 0.5) * CELL - s.x, (cz + j + 0.5) * CELL - s.z) < SEE + CELL * 0.6) s.cells.set(key, makeCell(s.seed, cx + i, cz + j)); }
  const wx = Math.floor(s.x / WCELL), wz = Math.floor(s.z / WCELL);
  for (const [key, w] of s.wonders) if (Math.hypot(w.x - s.x, w.z - s.z) > 1500) s.wonders.delete(key);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const key = `${wx + i},${wz + j}`; if (s.wonders.has(key) || s.done.has(key)) continue; const w = makeWonder(s.seed, wx + i, wz + j); if (w && Math.hypot(w.x - s.x, w.z - s.z) < 1300) { w.born = s.t; settle(s, w); s.wonders.set(key, w); } }
}
function settle(s, w) { const need = FLAT[w.id]; if (!need) return; for (let k = 0; k < 14; k++) { let bad = null; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const I = makeCell(s.seed, Math.floor(w.x / CELL) + i, Math.floor(w.z / CELL) + j); for (const q of [I.isle && !I.isle.lift ? I.isle : null, I.arch && { ...I.arch, R: 30 }]) if (q && Math.hypot(q.x - w.x, q.z - w.z) < q.R + need) bad = q; } if (!bad) break; const a = Math.atan2(w.x - bad.x, w.z - bad.z) + (k % 3 - 1) * 0.5; w.x += Math.sin(a) * 45; w.z += Math.cos(a) * 45; } w.x0 = w.x; w.z0 = w.z; }
export function groundAt(s, x, z, y = 1e9) { let h = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const I = s.cells.get(`${Math.floor(x / CELL) + i},${Math.floor(z / CELL) + j}`)?.isle; if (!I || (I.lift && y < I.lift - 4)) continue; h = Math.max(h, isleHeight(I, x, z)); } return h; }
const say = (s, type, more) => s.events.push({ type, ...more });
export function find(s, id) { if (s.log[id]) return false; s.log[id] = 1; s.found.push(id); const fresh = !s.known?.[id]; s.scrap += fresh ? FIND_PAY : 5; say(s, 'found', { id, fresh }); return true; }

export function roll(s) { if (s.roll > 0) return false; s.roll = 1; s.rolls++; say(s, 'roll'); if (s.rolls >= 3) find(s, 'roll'); return true; }
export const stats = s => { const E = ENGINES[s.engine], c = s.clips; return { v: E.v * (c.tiny ? 0.9 : 1) * (c.huge ? 1.12 : 1), boost: E.boost, turn: E.turn * (c.wings ? 1.25 : 1) * (c.butterfly ? 1.45 : 1), climb: E.climb * (c.wings ? 1.3 : 1) }; };

export function step(s, input, dt) {
  s.t += dt; const P = stats(s), x = clamp(input.x, -1, 1), y = clamp(input.y, -1, 1), boosting = input.boost && s.energy > 0.02; s.boosting = boosting; s.energy = clamp(s.energy + (boosting ? -dt / 5 : dt / 7), 0, 1);
  s.flung = Math.max(0, s.flung - dt); const want = s.flung > 0 ? 150 : boosting ? P.boost : P.v - Math.sin(s.pitch) * 9; s.v += (want - s.v) * (1 - Math.exp(-dt * (s.flung > 0 ? 5 : want > s.v ? 1.6 : 0.9)));
  s.bank += (x * 0.95 - s.bank) * (1 - Math.exp(-dt * 4.5)); s.yaw += Math.sin(s.bank) * P.turn * 1.05 * dt * (s.flung > 0 ? 0.35 : 1);
  let aim = y > 0 ? y * P.climb : y * 0.75; if (s.y > CEILING - 40) aim = Math.min(aim, (CEILING - s.y) / 60); s.pitch += (aim - s.pitch) * (1 - Math.exp(-dt * 3.2));
  if (s.roll > 0) s.roll = Math.max(0, s.roll - dt / 0.85);
  const ch = Math.cos(s.pitch), fade = Math.exp(-dt * 1.1); s.push = s.push.map(p => p * fade); s.lift = Math.max(0, s.lift - dt); s.vx = Math.sin(s.yaw) * ch * s.v + s.push[0]; s.vz = -Math.cos(s.yaw) * ch * s.v + s.push[2]; s.vy = Math.sin(s.pitch) * s.v + s.push[1] + (s.lift > 0 ? 34 : 0);
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.far += Math.hypot(s.vx, s.vz) * dt; look(s);
  // the sea and the land push back, but never end the flight
  const low = s.clips.huge ? 3.2 : 1.3, g = groundAt(s, s.x, s.z, s.y); s.wet = false;
  if (g > 0.4 && s.y < g + low) { const deep = g + low - s.y, soft = s.clips.bubble; s.y = g + low; if (s.pitch < 0.25 || deep > 0.4) { s.pitch = Math.max(s.pitch, soft ? 0.7 : 0.45); s.push[1] = Math.max(s.push[1], soft ? 24 : 10 + Math.min(16, deep * 5)); if (s.v > 14) { s.v *= soft ? 1 : 0.62; say(s, 'bump', { soft: !!soft }); } } }
  else if (s.y < low) { s.y = low; s.pitch = Math.max(s.pitch, 0); if (s.push[1] < 0) s.push[1] = 0; }
  if (g <= 0.4 && s.y < low + 1.7) { s.wet = true; s.skim += dt; if (s.skim > 6) find(s, 'skim'); } else s.skim = 0;
  if (s.y > CEILING - 45) { s.high += dt; if (s.high > 7 && !s.cat) { s.cat = 1; const w = wonder('mooncat', s.x + Math.sin(s.yaw) * 330, s.z - Math.cos(s.yaw) * 330, rngFrom(9), 'cat'); w.y = CEILING - 30; w.a = s.yaw; w.born = s.t; s.wonders.set('cat', w); say(s, 'cat'); } } else s.high = 0;
  // another world, once you're properly inside it
  const b = biomeAt(s.seed, s.x, s.z); if (b !== s.world) { s.edge += dt; if (s.edge > 1.1) { s.world = b; s.edge = 0; s.worlds[b] = 1; say(s, 'world', { world: b }); if (Object.keys(s.worlds).length >= 5) find(s, 'worlds'); } } else s.edge = 0;
  if (s.far > 10000) find(s, 'long');
  gather(s, dt); s.dance = Math.max(0, s.dance - dt * 0.8); for (const w of s.wonders.values()) RULES[w.id](s, w, dt, Math.hypot(w.x - s.x, w.y - s.y, w.z - s.z), Math.hypot(w.x - s.x, w.z - s.z)); if (s.hitch) hitch(s, dt);
}
function gather(s, dt) {
  const cx = Math.floor(s.x / CELL), cz = Math.floor(s.z / CELL), reach = s.clips.huge ? 9 : 4.6;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const c = s.cells.get(`${cx + i},${cz + j}`); if (!c) continue;
    for (const q of c.scrap) { if (q.got) continue; const dx = s.x - q.x, dy = s.y - q.y, dz = s.z - q.z, d = Math.hypot(dx, dy, dz); if (s.clips.magnet && d < 42) { const k = Math.min(1, (dt * (60 + s.v)) / d); q.x += dx * k; q.y += dy * k; q.z += dz * k; } if (d < reach) { q.got = 1; s.scrap += q.gold ? 5 : 1; say(s, 'scrap', { gold: q.gold, x: q.x, y: q.y, z: q.z }); } }
    const p = c.clip; if (p && !p.got && Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z) < reach + 3.2) { p.got = 1; if (p.k === 'tiny') delete s.clips.huge; if (p.k === 'huge') delete s.clips.tiny; if (p.k === 'wings') delete s.clips.butterfly; if (p.k === 'butterfly') delete s.clips.wings; s.clips[p.k] = 1 + Math.floor(Math.abs(p.x)) % BANNERS.length; say(s, 'clip', { k: p.k }); find(s, p.k); if (Object.keys(s.clips).length >= 4) find(s, 'dressed'); }
    const A = c.arch; if (A && !A.done) { const u = (s.x - A.x) * Math.cos(A.a) + (s.z - A.z) * Math.sin(A.a), w = -(s.x - A.x) * Math.sin(A.a) + (s.z - A.z) * Math.cos(A.a); if (Math.abs(w) < 4 && Math.hypot(u, s.y) < (ARCH.R - ARCH.r) * A.s) { A.done = 1; say(s, 'under'); find(s, 'arch'); } }
  }
}
function hitch(s, dt) { s.hitch.t -= dt; if (s.hitch.t < 0) s.hitch = null; }

/* What each wonder does. d is the distance to it, f the same on the flat. */
const spot = (s, w, id = w.id) => { if (!w.got) { w.got = s.t || 0.01; say(s, 'wonder', { id, x: w.x, y: w.y, z: w.z }); } find(s, id); };
export const whaleAt = (w, t) => { const T = 9, p = ((t + w.k * T) % T) / T, up = clamp((p - 0.3) / 0.45, 0, 1), along = (up - 0.5) * 60; return { up, x: w.x0 + Math.sin(w.a) * along, z: w.z0 - Math.cos(w.a) * along, y: Math.sin(up * Math.PI) * 34 - 9, pitch: Math.cos(up * Math.PI) * 1.05 }; };
export const slots = 7; // geese, in a V. The empty place is behind the leader, on the left.
export const gooseAt = (w, i) => { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, ca = Math.cos(w.a), sa = Math.sin(w.a), u = side * row * 5.2, v = -row * 5.4; return [w.x + ca * u + sa * v, w.y - row * 0.3, w.z + sa * u - ca * v]; };
const RULES = {
  dance(s, w, dt, d) { if (d < 75) s.dance = Math.min(1, s.dance + dt * 1.6); if (d < 48) { w.stay += dt; if (w.stay > 4) spot(s, w); } },
  whale(s, w, dt, d, f) { const q = whaleAt(w, s.t); w.up = q.up; if (q.up > 0.05 && q.up < 0.95 && Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) < 85) spot(s, w); },
  geese(s, w, dt) { const v = clamp(ENGINES[s.engine].v * 0.92, 22, 48); w.a += Math.sin(s.t * 0.13 + w.k * 9) * 0.05 * dt; w.x += Math.sin(w.a) * v * dt; w.z -= Math.cos(w.a) * v * dt; const [x, y, z] = gooseAt(w, 2), near = Math.hypot(x - s.x, y - s.y, z - s.z); w.near = near; if (near < 13) { w.stay += dt; if (w.stay > 3) spot(s, w); } else w.stay = Math.max(0, w.stay - dt * 0.4); },
  ufo(s, w, dt, d, f) { w.cow = (w.cow || 0) + dt; if (f < 13 && s.y < w.y) { spot(s, w); s.lift = 1.3; } },
  sling(s, w, dt, d, f) { if (f < 17 && s.y < 46 && !w.shot) { w.shot = s.t; s.flung = 3.4; s.pitch = 0.32; say(s, 'fling'); spot(s, w); } if (w.shot && s.t - w.shot > 6) w.shot = 0; },
  ducks(s, w, dt, d, f) { w.a += 0.05 * dt; w.x += Math.sin(w.a) * 3 * dt; w.z -= Math.cos(w.a) * 3 * dt; if (f < 42 && s.y < 34) spot(s, w); },
  skyship(s, w, dt, d) { w.x += Math.sin(w.a) * 7 * dt; w.z -= Math.cos(w.a) * 7 * dt; if (d < 42) spot(s, w); },
  giant(s, w, dt, d, f) { const nx = w.x + Math.sin(w.a) * 30, nz = w.z - Math.cos(w.a) * 30; w.awake = Math.max(0, (w.awake || 0) - dt); if (!w.awake && Math.hypot(nx - s.x, nz - s.z) < 26 && s.y < 44) { w.awake = 5; s.push = [Math.sin(w.a) * 55, 30, -Math.cos(w.a) * 55]; say(s, 'sneeze', { x: nx, y: 18, z: nz }); spot(s, w); } },
  toaster(s, w, dt, d, f) { const T = 5, p = ((s.t + w.k * T) % T) / T; if (p < (w.p ?? 1)) { w.pop = s.t; say(s, 'toast', { d }); } w.p = p; if (f < 24 && s.y > w.y && s.y < w.y + 70) spot(s, w); },
  rings(s, w, dt) { const i = w.next || 0; w.since = (w.since || 0) + dt; if (i && w.since > 9) { w.next = 0; say(s, 'ringmiss'); return; } if (i >= 8) return; for (const k of i ? [i] : [0, 7]) { const q = w.rings[w.back ? 7 - k : k]; if (Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) < 8.5) { if (!i) { w.back = k === 7; } w.next = i + 1; w.since = 0; say(s, 'ringhit', { n: i + 1 }); if (i + 1 === 8) { s.scrap += 15; spot(s, w); } break; } } },
  gold(s, w, dt, d, f) { if (f < 20 && s.y < 40 && !w.paid) { w.paid = 1; s.scrap += 40; say(s, 'gold', { x: w.x, y: 8, z: w.z }); spot(s, w); } },
  portal(s, w, dt, d) { if (d < 13 && !w.used) { w.used = 1; spot(s, w); s.x += 30000 * (Math.random() < 0.5 ? 1 : -1); s.z += 9000; if (Math.abs(s.x) > 60000) s.x -= Math.sign(s.x) * 60000; s.at = ''; look(s); s.world = biomeAt(s.seed, s.x, s.z); s.worlds[s.world] = 1; s.y = Math.max(s.y, groundAt(s, s.x, s.z) + 40); say(s, 'jump', { world: s.world }); } },
  tea(s, w, dt, d) { if (d < 32) spot(s, w); },
  henge(s, w, dt, d, f) { if (f < 17 && s.y < 26) spot(s, w); },
  fireworks(s, w, dt, d, f) { if (f < 150) { w.fuse = (w.fuse ?? 0) - dt; if (w.fuse < 0) { w.fuse = 0.35 + 0.5 * Math.abs(Math.sin(s.t * 7)); say(s, 'bang', { x: w.x + Math.sin(s.t * 9) * 26, y: 46 + 26 * Math.abs(Math.sin(s.t * 3.7)), z: w.z + Math.cos(s.t * 11) * 26 }); } } if (f < 60) spot(s, w); },
  serpent(s, w, dt, d, f) { w.a += 0.12 * dt; w.x += Math.sin(w.a) * 9 * dt; w.z -= Math.cos(w.a) * 9 * dt; if (f < 40 && s.y < 36) spot(s, w); },
  laundry(s, w, dt, d) { if (d < 22) spot(s, w); },
  jelly(s, w, dt, d) { w.x += Math.sin(w.a) * 2 * dt; w.z -= Math.cos(w.a) * 2 * dt; if (d < 36) spot(s, w); },
  paper(s, w, dt, d) { if (d < 34 && !w.lead) { w.lead = s.t; spot(s, w); } if (w.lead) { const k = 1 - Math.exp(-dt * 1.7); w.x += (s.x - Math.sin(s.yaw) * 12 - w.x) * k; w.y += (s.y + 1 - w.y) * k; w.z += (s.z + Math.cos(s.yaw) * 12 - w.z) * k; w.a = s.yaw; } },
  mooncat(s, w, dt, d) { if (d < 120) spot(s, w); if (s.t - w.born > 90) { s.wonders.delete(w.key); s.cat = 0; } },
};
// What the radar hints at: things close by that this flight hasn't found, without saying what they are.
export function hunches(s, reach = 520) { const o = []; for (const w of s.wonders.values()) if (!w.got) { const f = Math.hypot(w.x - s.x, w.z - s.z); if (f < reach) o.push({ x: w.x, z: w.z, f }); } for (const c of s.cells.values()) if (c.clip && !c.clip.got) { const f = Math.hypot(c.clip.x - s.x, c.clip.z - s.z); if (f < reach * 0.6) o.push({ x: c.clip.x, z: c.clip.z, f }); } return o; }
