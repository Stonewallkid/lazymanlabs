// Fling Around & Find Out: turns, camera, input and screens.
import * as Native from './native.js'; // first: it puts saved progress back before anything reads it
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as S from './sim.js';
import { createWorld, moodOf, lookOf, swatch, mendNormals } from './world.js';
import { makeGlider, makeSlingshot, makeWindsock, makeRibbon } from './glider.js';
import * as A from './audio.js';
import * as B from './board.js';
import * as Look from './look.js';
import { LEVELS, STAR_POINTS, levelAt, loaner, loanerName, levelStars, levelText, starText } from './levels.js';
import { makePilot, TRAIL_LOOK } from './pilots.js';
import { LEGEND_ART } from './legends.js';
import * as G from './badges.js';
import * as P from './party.js';
import * as Ro from './roam.js';
import { makeRoamView, makeEngine, makeClip } from './roamview.js';
import * as Alerts from './alerts.js';
import * as Count from './count.js';
import { KEEP } from './keep.js';

const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new THREE.Vector3(x, y, z), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) k in e ? (e[k] = props[k]) : e.setAttribute(k, props[k]); e.append(...kids); return e; };

/* ---------- saved on this device ---------- */

const KEY = 'scrapwing.v1';
const blankDay = () => ({ day: 0, tLong: 0, tChal: 0, tHaul: 0, tPoints: 0, tFar: 0, tFarBuild: [], tBulls: 0, tSkips: 0, tStars: 0 });
const blankRec = () => ({ ...blankDay(), nick: '', flair: '', points: 0, haul: 0, far: 0, farBuild: [], bulls: 0, skips: 0, career: 0, day: 0, dayId: 0, stars: 0, total: 0, badges: 0, finds: 0, owned: null });
let save = { best: {}, round: null, thrown: 0, mute: false, build: null, names: [], rec: null, seen: 0, planes: {}, stats: null, badges: null, tilt: false, flip: false, levels: {}, peaks: {}, plain: null, pilot: 'penguin', trail: 'white' };
let known = {}; try { known = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; save = { ...save, ...known }; } catch {}
if (!save.rec) { // coming from the first version: old best rounds count towards unlocks
  const old = Object.values(save.best).filter(Number.isFinite); save.rec = { ...blankRec(), points: Math.max(0, ...old), career: old.reduce((a, b) => a + b, 0) }; save.best = {}; save.seen = save.rec.career;
} else save.rec = { ...blankRec(), ...save.rec };
save.roam = { scrap: 0, own: ['prop'], engine: 'prop', log: {}, best: 0, ...save.roam }; save.stats = { ...G.blankStats(), ...save.stats }; const newToBadges = !save.badges; save.badges ||= {};
// The unlock track grew and got slower. Whatever the old one had already opened stays open.
save.rec.tPoints = Math.max(save.rec.tPoints, save.rec.day); // a daily-course round was always a round played today
if (!Array.isArray(save.rec.owned)) save.rec.owned = S.earlierUnlocks(save.rec.career);
// The frog was everyone's first pilot until the penguin took over. Whoever started with him keeps him.
if (save.thrown && !save.rec.owned.includes('pilot:frog')) { save.rec.owned.push('pilot:frog'); if (!known.pilot) save.pilot = 'frog'; }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
A.mute(save.mute);
// Steering goes the way you drag. Pilot mode flips up and down, left and right, or both, for people who like it.
// Both were flipped for everyone for a short while; anyone who played then is told once that it's back.
const inverted = () => save.invert === true, mirrored = () => save.mirror === true;
save.backTold ??= save.flipTold !== undefined && save.thrown > 0 && !(inverted() && mirrored()) ? 0 : 1;
function flipNote() { if (save.backTold) return ''; save.backTold = 1; store(); return 'Steering is back to normal: drag the way you want to go. Liked it flipped? Turn on Pilot mode in the menu.'; }

/* ---------- renderer ---------- */

const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(60, 1, 0.35, 3200);
const world = createWorld(renderer), scene = world.scene;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.26, 0.55, 0.92);
const output = new OutputPass();
// One broken pixel would be smeared across the whole screen by the glow, so drop any before it gets there.
const guard = (mat, line, name) => {
  if (!mat.fragmentShader.includes(line)) throw new Error('Glow filter not applied');
  mat.fragmentShader = mat.fragmentShader.replace(line, `${line}\nfor(int i=0;i<3;i++){ if(!(${name}[i]>=0.&&${name}[i]<=40.)) ${name}[i]=${name}[i]>40.?40.:0.; }`); mat.needsUpdate = true;
};
guard(bloom.materialHighPassFilter, 'vec4 texel = texture2D( tDiffuse, vUv );', 'texel');
guard(output.material, 'gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor');
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(output);

// Start sharp, and give up detail only if this phone can't keep up.
const SHARP = [2, 1.6, 1.3, 1.05, 0.85]; let quality = 0, W = 1, H = 1;
function resize() {
  W = innerWidth; H = innerHeight; const pr = Math.min(devicePixelRatio || 1, SHARP[quality]);
  renderer.setPixelRatio(pr); renderer.setSize(W, H, false); composer.setPixelRatio(pr); composer.setSize(W, H);
  bloom.enabled = quality < 3 && !save.noGlow; camera.aspect = W / H; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
let slow = 0, frames = 0;
function pace(ms) { if (ms > 700 || window.scrapwing?.still) return; frames++; slow = lerp(slow || 16, Math.min(ms, 150), 0.05); if (frames > (slow > 45 ? 25 : 70) && slow > 23 && quality < SHARP.length - 1) { quality++; Count.mark({ rough: quality }); frames = 0; slow = 16; resize(); } }

// Phones short of memory can wipe the graphics at any moment. Wait for them to come back, then remake what only existed there.
let wiped = false;
canvas.addEventListener('webglcontextlost', () => { wiped = true; });
canvas.addEventListener('webglcontextrestored', () => { wiped = false; watch = 0; world.relight(); resize(); });

// Last resort: nothing in this world is pure black, so if most sampled points are, the glow has gone wrong here.
const gl = renderer.getContext(), px = new Uint8Array(4); let watch = 0;
function watchdog() {
  if (wiped || !bloom.enabled || quality > 3 || ++watch % 40) return; const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; let dark = 0;
  for (const [x, y] of [[0.5, 0.9], [0.2, 0.7], [0.8, 0.6], [0.5, 0.5], [0.3, 0.35]]) { gl.readPixels(w * x | 0, h * y | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[0] + px[1] + px[2] === 0) dark++; }
  if (dark >= 3) { save.noGlow = true; store(); resize(); }
}

/* ---------- props ---------- */

const rig = V(S.SLING.x, S.SLING.y, S.SLING.z), sling = makeSlingshot(), sock = makeWindsock();
sling.position.copy(rig); scene.add(sling); sock.position.set(4.6, 11.6, -7.5); scene.add(sock); mendNormals(sling);
const thread = makeRibbon(260, 0.017, '#ff3b2a', { fade: false }), trails = [0, 1].map(() => makeRibbon(46, 0.022, '#ffffff', { opacity: 0.55 }));
scene.add(thread, ...trails);
const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), 14); dots.frustumCulled = false; scene.add(dots);
const drop = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, uniforms: { o: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float o; varying vec2 u; void main(){ float r=length(u); float a=smoothstep(.62,.1,r)*.62+smoothstep(.07,.0,abs(r-.86))*.5; gl_FragColor=vec4(.01,.07,.12,a*o); }' }));
drop.renderOrder = 2; scene.add(drop);

/* ---------- state ---------- */

const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
// Today's records start again when the date changes on this phone.
const newDay = () => { const t = today(); if (save.rec.dayId !== t) Object.assign(save.rec, blankDay(), { dayId: t }); };
const freshSeed = () => 1000 + Math.floor(Math.random() * 1500000);
const DEFAULT = { nose: 'cardboard', wings: 'balsa', tail: 'balsa' };
// The lawn dart nose is won by hitting red centres, not by points.
const winDart = () => save.rec.bulls >= S.DART_AT && !save.rec.owned.includes('mat:dart') && !!save.rec.owned.push('mat:dart'); winDart();
const career = () => save.rec.career;
let screen = 'load', course = null, R = null, turn = 0, glider = null, wrecks = [], sim = null, time = 20, slowmo = 0, slot = 'wings', spin = 0.6, spinV = 0;
let sheet = 0.2, yaw = 0, pull = 0, recoil = 0, input = { x: 0, y: 0 }, keys = {}, camYaw = 0, orbit = 0, shake = 0, fov = 60, lift = 0, liftX = 0, restAt = 0, lastResult = null, lookX = 0, lookY = 0, dragX = 0, dragY = 0, beaten = false, mapRange = 345;
const me = () => R.players[turn], round = () => (R.party ? R.party.n % 8 : me().card.used);
// Flights from before badges existed weren't counted, but these ones certainly happened.
if (newToBadges) save.stats.dist = Math.max(save.rec.far, Object.values(save.planes || {}).reduce((a, p) => a + (p?.d > 0 ? p.d : 0), 0));
const proof = () => ({ stats: save.stats, rec: save.rec, levels: save.levels, peaks: save.peaks, reached: save.reached || {}, roam: save.roam });
function award(flight) { const won = G.award(save.badges, proof(), flight); save.rec.total = Math.round(save.stats.dist); save.rec.badges = Object.keys(save.badges).length; save.rec.finds = Object.keys(save.roam.log).length; return won; }
award();
const open = (kind, id) => S.isOpen(kind, id, career(), save.rec.owned);
const okBuild = b => S.usable(b, career(), save.rec.owned);
const level = () => (R?.level ? levelAt(R.level.w, R.level.n) : null);
const myBuild = () => (okBuild(save.build) ? save.build : DEFAULT);
if (!open('pilot', save.pilot)) save.pilot = 'penguin'; if (!open('trail', save.trail)) save.trail = 'white';

function show(s) { if (s !== 'done') $('again').hidden = false; screen = s; document.body.dataset.screen = s; if (s !== 'aim' && s !== 'fly') hint(''); $('stick').classList.remove('on'); dots.visible = false; }
function hint(t) { if (t) $('hint').textContent = t; $('hint').classList.toggle('on', !!t); }
function shout(t) { const s = $('shout'); s.textContent = t; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }

// Today's map can wear any scenery you've unlocked. Nothing else about it changes, so records stay fair.
const SUNNY = [0, 0, 1], sceneOn = () => (open('world', save.scene || 0) ? save.scene || 0 : 0);
function setScene(k) { save.scene = k; store(); if (screen === 'title') openTitle(); else if (isTop() && ['aim', 'shop'].includes(screen)) { setCourse(R.daily); clearWrecks(); openAim(true); } }
function setCourse({ seed, world: w = 0, classic = false, haul = false, top = false, lesson = false }) {
  const next = lesson ? S.makeLesson() : haul ? S.makeHaul() : S.makeCourse(seed, w, classic); if (top) { next.look = sceneOn(); next.mood = next.look ? next.mood : SUNNY[seed % SUNNY.length]; }
  const same = course?.key === next.key && course.look === next.look && course.mood === next.mood; if (same) return; course = next; const seen = lookOf(course); world.setCourse(course); dots.material.color.set(seen === 3 || seen === 4 ? '#ef3e2c' : '#ffffff'); makeLabels();
}
let dayMemo = null;
const daily = () => { const t = today(); if (dayMemo?.seed !== t) { const d = new Date(), n = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); dayMemo = S.dailyFor(n, t); topMemo = S.topFor(n, t); } return dayMemo; }, topToday = () => (daily(), topMemo), isTop = () => !!R?.daily?.top;
let topMemo = null;
// What today's challenge asks for, in words.
const dailyText = D => ({ score: 'Highest score', far: 'Longest flight', aim: 'Hit one target' })[D.kind];
const dailyGoal = D => D.kind === 'far' ? `Fly as far as you can. Your best of ${D.throws} counts.` : D.kind === 'aim' ? `Land on ${S.makeCourse(D.seed, D.world).islands[D.isl].name}. All ${D.throws} landings add up.` : 'Score as much as you can with eight gliders.';
const chalUnit = D => (D.kind === 'far' ? ' m' : '');
/* Planes that stay: the longest flight to each far island, kept for good. */
let parked = [];
const planeKey = k => `${course.world}-${k}`;
const okPlane = p => p && Array.isArray(p.b) && p.b.length === 3 && p.b.every(m => Object.hasOwn(S.MATERIALS, m)) && ['x', 'y', 'z', 'r', 'd'].every(k => Number.isFinite(p[k]));
function parkPlanes() {
  parked.forEach(scrap); parked = [];
  for (const I of course.far) {
    world.peakDone(I.far, !!save.peaks[planeKey(I.far)]); const p = save.planes[planeKey(I.far)]; world.claim(I.far, okPlane(p)); if (!okPlane(p)) continue;
    const g = makeGlider({ nose: p.b[0], wings: p.b[1], tail: p.b[2] }); mendNormals(g); g.position.set(p.x, Math.max(0.2, S.ground(course, p.x, p.z, time).h + 0.28), p.z); g.rotation.set(0, p.r, 0.1); if (p.b[0] === 'dart') plant(g, p.x, g.position.y - 0.28, p.z, -p.r); g.far = I.far; g.frog.visible = false; scene.add(g); parked.push(g);
  }
}
function leavePlane(k, d) {
  const key = planeKey(k), old = save.planes[key]; if (okPlane(old) && old.d >= d) return false;
  save.planes[key] = { b: S.SLOTS.map(s => me().build[s]), x: +(sim.p.nose.dart ? sim : glider.position).x.toFixed(2), y: +(sim.y + 0.28).toFixed(2), z: +(sim.p.nose.dart ? sim : glider.position).z.toFixed(2), r: +glider.rotation.y.toFixed(2), d, at: Date.now() };
  const i = parked.findIndex(g => g.far === k); if (i >= 0) scrap(parked.splice(i, 1)[0]); world.claim(k, true); sync(); return true;
}
const sync = () => B.writeProgress({ planes: save.planes, levels: save.levels, peaks: save.peaks, badges: save.badges, stats: save.stats, roam: save.roam });
function clearWrecks() { world.disown(); wrecks.forEach(scrap); wrecks = []; parkPlanes(); }
const scrap = g => { g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); };
const LOGO = { nose: 'can', wings: 'bubble', tail: 'toast' }; // the glider on the icon and the front page. Pip flies it
// Your badge, floating over your pilot's head.
let tag = null; const tagArt = {};
function hangBadge() {
  const b = G.badge(wornNow()); if (!b) { if (tag) tag.visible = false; return; }
  if (!tag) { tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })); tag.renderOrder = 5; scene.add(tag); }
  if (!tagArt[b.id]) {
    const c = document.createElement('canvas'), x = c.getContext('2d', KEEP); c.width = c.height = 128; const [a, z] = { bronze: ['#e2a06a', '#a9612e'], silver: ['#d3dde4', '#7f93a1'], gold: ['#ffdf6a', '#d99400'], ruby: ['#ff7a68', '#c4261a'], ice: ['#7fe0ee', '#1583a8'], jet: ['#5a6b78', '#141d24'] }[b.metal] || [];
    let fill; if (a) { fill = x.createLinearGradient(20, 10, 108, 118); fill.addColorStop(0, a); fill.addColorStop(1, z); } else { fill = x.createConicGradient(0, 64, 64); ['#ff5d4d', '#ffb02e', '#ffe14d', '#4cc96a', '#3aa7f0', '#9b5de5', '#ff5d4d'].forEach((q, i) => fill.addColorStop(i / 6, q)); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.fillStyle = fill; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fill(); x.translate(26, 26); x.scale(76 / 24, 76 / 24); x.fillStyle = '#fff'; x.shadowColor = '#06243a88'; x.shadowBlur = 5; x.fill(new Path2D(G.shape(b.icon)), 'evenodd'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; tagArt[b.id] = t;
  }
  if (tag.material.map !== tagArt[b.id]) { tag.material.map = tagArt[b.id]; tag.material.needsUpdate = true; } tag.visible = true;
}
function floatBadge() { if (!tag) return; tag.visible = !!wornNow() && !!glider && screen !== 'title' && ['shop', 'aim', 'fly', 'roam', 'result', 'done'].includes(screen); if (!tag.visible) return; glider.frog.getWorldPosition(tag.position); const far = camera.position.distanceTo(tag.position); const size = clamp(far * .075, .42, 1.3) * (screen === 'roam' ? Math.max(.6, grown) : 1); tag.position.y += (screen === 'roam' ? grown : 1) * 1.02 + size * .5 + Math.sin(time * 2) * .03; tag.scale.setScalar(size); const see = screen === 'fly' ? .4 : 1; tag.material.opacity += (see - tag.material.opacity) * .08; } // never in the way of the target
function newGlider(logo) { if (glider && !wrecks.includes(glider)) scrap(glider); glider = makeGlider(logo ? LOGO : R ? me().build : myBuild(), logo ? 'penguin' : (R && me().pilot) || save.pilot); mendNormals(glider); hangBadge(); scene.add(glider); }

function startRound(at, names, rival) {
  setCourse(at); clearWrecks();
  const b = myBuild(), crew = [save.pilot, ...Object.keys(S.PILOTS).filter(k => k !== save.pilot && open('pilot', k))];
  R = { seed: at.seed, world: at.world || 0, classic: !!at.classic, rival: rival || null, players: names.map((n, i) => ({ name: n, card: S.newCard(), build: { ...b }, ...(names.length > 1 ? { pilot: crew[i % crew.length] } : {}) })) }; turn = 0;
  yaw = course.islands[0].a; keep(); begin();
}
// The task is whatever a solo run is about: a level, today's challenge or the Long Haul. Free rounds have none.
const HAUL_TASK = { kind: 'far', throws: S.HAUL.throws };
const task = () => level() || R?.daily || (R?.haul ? HAUL_TASK : null), runs = () => !!(R?.haul || (R?.daily && R.daily.kind !== 'score')), lent = () => !!task()?.build || !!(R?.party && P.kitOf(R.party));
const taskText = () => { if (R?.party) return partyText(); const L = level(); return L ? [levelText(L, course), starText(L)] : isTop() ? ['Today’s map', 'Eight gliders, six targets. The closer to the red, the more points.'] : R?.daily ? [`Today: ${dailyText(R.daily).toLowerCase()}`, dailyGoal(R.daily)] : R?.haul ? ['Long Haul', `Chase the blue balloons. Each one is a fresh line. ${S.HAUL.throws} flights, longest counts.`] : null; };
// Every game opens at the slingshot. Changing the glider is one tap away, never in the way.
const begin = () => openAim(true);
function startDaily(D = { ...daily() }) {
  setCourse(D); clearWrecks(); R = { seed: D.seed, world: D.world, classic: false, rival: null, daily: D, tally: 0, flights: [], players: [{ name: 'You', card: S.newCard(D.throws), build: { ...(D.build || myBuild()) } }] }; turn = 0;
  yaw = course.islands[D.isl ?? 0].a * (D.kind === 'far' ? 0 : 1); keep(); begin();
}
const startTop = () => startDaily({ ...topToday() });
function startHaul() {
  setCourse({ haul: true }); clearWrecks(); R = { seed: S.HAUL.seed, world: S.HAUL.world, classic: false, rival: null, haul: true, tally: 0, flights: [], players: [{ name: 'You', card: S.newCard(S.HAUL.throws), build: { ...myBuild() } }] }; turn = 0; world.bestAt(save.rec.haul); yaw = 0; keep(); begin();
}
// The level Play opens: the next one without a star in the world you were last in, then in the other worlds, then any missing stars.
function nextUp() {
  const N = S.WORLDS.length, ws = Array.from({ length: N }, (_, k) => ((save.at || 0) + k) % N).filter(w => open('world', w));
  for (const want of [1, 3]) for (const w of ws) for (let n = 0; n < 10; n++) if (starsOf(w, n) < want) return [w, n]; return [ws[0], 0];
}
const isNew = () => !save.taught && save.thrown < 4; // someone who left halfway through the practice flights gets them again
function campaign() { if (isNew()) { startTutorial(); wanted = campaign; } else if (save.round?.level) resume(); else startLevel(...nextUp()); }
// The big button: a full round on today's map.
function play() { if (isNew()) { startTutorial(); wanted = startTop; } else if (save.top?.seed === today() && save.top.world === 0) resume(save.top); else startTop(); }
let wanted = null; // what a newcomer tapped, for after the tutorial
function resume(q = save.round) {
  if (q.party) return resumeParty();
  const w = q.world ?? 0, classic = q.classic ?? q.world === undefined, L = q.level && levelAt(q.level.w, q.level.n), kit = L ? loaner(L) : q.daily?.build; setCourse({ seed: q.seed, world: w, classic, haul: q.haul, top: q.daily?.top }); clearWrecks();
  R = { seed: q.seed, world: w, classic, rival: q.rival, ...(L ? { level: q.level } : {}), ...(q.daily ? { daily: q.daily } : {}), ...(q.haul ? { haul: true } : {}), ...(q.daily || q.haul ? { tally: q.tally || 0, flights: q.flights || [], longest: q.longest || 0 } : {}), ...(q.hits ? { hits: q.hits } : {}), players: q.players.map(p => ({ ...p, build: kit ? { ...kit } : okBuild(p.build) ? p.build : { ...DEFAULT } })) };
  turn = q.turn; if (S.cardDone(me().card)) turn = Math.max(0, nextTurn()); if (q.haul) world.bestAt(save.rec.haul); const T = task(); yaw = q.haul || T?.kind === 'far' ? 0 : T?.kind === 'reach' ? course.far[T.far].a : course.islands[T?.isl ?? 0].a; begin();
}
/* The first go: one throw at one gold island, with nothing else in the sea and no wind. Steer, the line snaps, dive.
   Then what the rings are worth, then today's real map, then build your own glider. It never touches a round you have saved. */
const LESSONS = [
  ['wings', 'Pick your wings', 'They decide how it glides. Tap a few and watch the bars.'],
  ['nose', 'Pick a nose', 'It decides how you land. Rubber bounces. Gum sticks where it hits.'],
  ['tail', 'Pick a tail', 'It decides how long the line is, and that’s how long you can steer.'],
];
const tut = () => R?.tut;
function startTutorial() {
  wanted = null;  Count.mark({ tut: 'begun' });
  closeModal(); tour = null; setCourse({ lesson: true }); clearWrecks(); world.own(0, '#ffc21f', true); // shimmering gold
  R = { seed: course.seed, world: 0, classic: false, rival: null, tut: { step: 0, lesson: 0, told: {} }, players: [{ name: 'Practice', card: S.newCard(99), build: { ...S.FIRST } }] }; turn = 0; yaw = 0; openAim(true);
}
// After the practice throw: what the rings are worth, then the map they're about to play. The player turns the pages.
let tour = null;
function startTour() {
  tut().step = 1; openAim(true); document.body.classList.add('touring'); hint(''); world.disown();
  const pages = [
    () => ['The middle is worth most', 'The closer to the red, the more points.', { kind: 'rings', I: course.islands[0] }],
    () => { clearWrecks(); setCourse(topToday()); flash(); return ['This is today’s map', 'Six islands, each with a target like that one. Everyone gets the same map.', { kind: 'all' }]; },
    () => ['Eight gliders a round', 'Your best landing on each island counts. The highest score of the day wins.', { kind: 'sweep', others: [...course.islands].sort((a, b) => a.a - b.a) }],
  ], page = k => { if (k >= pages.length) { coach(null); endTour(); return buildFirst(); } const [title, text, view] = pages[k](); tour = { ...view, t: 0 }; ringTags(view.kind === 'rings' ? view.I : null); coach(title, text, k < pages.length - 1 ? 'Next' : 'Build my glider'); $('co-ok').onclick = () => { A.sfx.tick(); page(k + 1); }; }; page(0);
}
function endTour() { tour = null; ringTags(null); document.body.classList.remove('touring'); }
// The points, written on the rings themselves.
function ringTags(I) { $('ringtags').replaceChildren(...(I ? [100, 75, 50, 25].map(n => el('b', { textContent: n })) : [])); }
function placeRingTags() {
  const I = tour.I, Z = S.zoneRadii(I.T), at = [0, (Z[0] + Z[1]) / 2, (Z[1] + Z[2]) / 2, (Z[2] + Z[3]) / 2]; [...$('ringtags').children].forEach((e, k) => { const x = I.x + at[k], h = Math.max(0, S.ground(course, x, I.z, time).h); pv.set(x, h + 0.2, I.z).project(camera); e.style.transform = `translate(${(pv.x + 1) / 2 * W}px,${(1 - pv.y) / 2 * H}px) translate(-50%,-50%)`; });
}
function tourView(dt) { // where the camera wants to be
  tour.t += dt; if (tour.kind === 'all') { const a = Math.sin(tour.t * 0.35) * 0.35; wantEye.set(Math.sin(a) * 60, portrait() ? 92 : 70, 78); wantLook.set(Math.sin(a) * -30, 0, -185); return 2.2; }
  if (tour.kind === 'rings') { const I = tour.I, top = Math.max(0, I.T.h(0, 0, 0)), d = I.T.ring * (portrait() ? 2.9 * Math.max(1, (H / W) * 0.62) : 3.1); wantLook.set(I.x, top, I.z + d * (portrait() ? 0.16 : 0.1)); wantEye.set(I.x, top + d * 0.86, I.z + d * 0.62); return 2.4; }
  const L = tour.others, f = tour.t * 0.4 % L.length, k = Math.floor(f), m = f - k, e = m * m * (3 - 2 * m), A1 = L[k], B1 = L[(k + 1) % L.length], x = lerp(A1.x, B1.x, e), z = lerp(A1.z, B1.z, e); wantLook.set(x, 12, z); wantEye.set(x * 0.72, 46, z + 66); return 2.4;
}
function buildFirst() { tut().lesson = 0; slot = LESSONS[0][0]; openShop(); }
function endTutorial() { endTour(); save.taught = 1; if (R?.tut) { delete R.tut; R.taught = 1; } document.body.classList.remove('tut'); coach(null); store(); }
function skipTutorial() { Count.mark({ tut: 'skipped' }); endTutorial(); afterTutorial(); }
function afterTutorial() { const go = wanted; wanted = null; if (go) go(); else openTitle(); }
// The big button in the workshop steps through the lessons first.
function toSling() {
  const t = tut(); if (!t) return openAim(false); if (t.lesson < LESSONS.length - 1) { t.lesson++; slot = LESSONS[t.lesson][0]; drawShop(); return; }
  if (!save.taught) { save.build = { ...me().build }; save.plain = { ...me().build }; } Count.mark({ tut: 'finished' }); endTutorial(); afterTutorial();
}
// A note over the flight. While it has a button, the world holds its breath.
function coach(title, text, button) {
  const c = $('coach'); holding = !!button; c.className = title ? 'on' : ''; if (!title) return; c.replaceChildren(el('b', { textContent: title }), ...(text ? [el('span', { textContent: text })] : []), ...(button ? [el('button', { id: 'co-ok', className: 'big', textContent: button, onclick: () => { coach(null); hover = null; } })] : []));
}
let holding = false, cueAt = 0;
function tutorFlight() { // called every frame of a tutorial flight
  const t = tut().told, touch = !mouse(); if (holding || t.now) return;
  if (sim.onThread) {
    if (!t.steer && sim.age > 0.4) { t.steer = 1; coach('Steer now!', Look.working() && save.tilt ? 'Lean your phone. Try left, then right.' : mirrored() ? (touch ? 'It’s like the slingshot: pull left to go right.' : 'It’s like the slingshot: move the mouse left to go right.') : touch ? 'Drag anywhere. Try left, then right.' : 'Move the mouse. Try left, then right.'); }
    else if (t.steer === 1 && sim.age > 3.6) { t.steer = 2; coach('Now head for the gold', 'Point yourself at the gold island.'); }
    else if (!t.line && sim.threadLeft < 48) { t.line = 1; coach('Your line is running out', 'When the red line ends, it snaps, and you can’t steer any more.', 'OK'); }
    return;
  }
  if (!t.snap) { t.snap = 1; coach('Wait for it…', 'No more steering. You get one dive, so save it for the target.'); }
  if (sim.phase === 'fly' && !sim.diving && time - cueAt > 0.05) { cueAt = time; const pts = S.divePoints(sim, course.islands[0]); if (pts >= 25) t.close = (t.close || 0) + 1; if (pts >= 50 || t.close > 3) { /* a good moment, or the best there's going to be */ t.now = true; $('shout').classList.remove('on'); coach('Now dive!', touch ? 'You’re right over it. Tap anywhere!' : 'You’re right over it. Click!'); A.sfx.ring(); } } // everything waits for the tap
}
// What stage of the flight you're in, always on show.
// Once you know it all, the ✕ on the label or the menu puts the flying tips away for good. The tutorial always shows them.
const tips = () => save.tips !== false;
function setTips(on) { save.tips = on; store(); stageNow = ''; if (!on) hint(''); }
let stageNow = '';
function stage() {
  const s0 = !(tips() || tut()) || !sim || sim.phase !== 'fly' || holding ? '' : steerable() ? 'steer' : sim.diving ? '' : tut() && !tut().told.now ? 'wait' : 'glide', lean = save.tilt && Look.working(), k = s0 + holding + (lean ? 'l' : '') + lastType + (save.thrown < 12 ? 'n' : ''); if (k === stageNow) return; stageNow = k; const e = $('stage'); e.className = s0; e.hidden = !s0; if (!s0) return;
  const says = s0 === 'steer' ? `Steer now${save.thrown >= 12 ? '' : lean ? ': lean your phone' : mouse() ? ': move the mouse' : ': drag anywhere'}` : s0 === 'wait' ? 'Drag to look around' : mouse() ? 'Click to dive, drag to look around' : 'Tap anywhere to dive, drag to look around';
  e.replaceChildren(says, ...(tut() ? [] : [el('button', { id: 'notips', textContent: '✕', ariaLabel: 'Don’t show flying tips', title: 'Don’t show these again', onclick: () => { A.sfx.tick(); setTips(false); stage(); shout('Tips off'); } })]));
}
function startLevel(w, n) {
  const L = levelAt(w, n); save.at = w; setCourse({ seed: L.seed, world: w }); clearWrecks();
  R = { seed: L.seed, world: w, classic: false, rival: null, level: { w, n, best: 0, landed: false }, players: [{ name: 'You', card: S.newCard(L.throws), build: { ...(loaner(L) || myBuild()) } }] }; turn = 0;
  yaw = L.kind === 'target' ? course.islands[L.isl].a : L.kind === 'reach' ? course.far[L.far].a : course.islands[0].a; keep(); begin();
}
const starsOf = (w, n) => save.levels[`${w}-${n}`] || 0, STARS = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const keep = () => { if (R?.tut || R?.taught) return store(); save[slotOf()] = R && !R.party?.over && !R.players.every(p => S.cardDone(p.card)) ? { ...R, turn } : null; store(); };
// Today's top-score round has its own place, so playing the campaign in between never loses it.
function slotOf() { return isTop() ? 'top' : 'round'; }

function hud() {
  scoreboard();
  const p = me(), many = R.players.length > 1;
  const L = level(), lv = R.level; $('total').textContent = R.party ? standing(turn).replace('–', '') : runs() ? R.tally.toLocaleString() + (task().kind === 'far' ? ' m' : '') : !L || L.kind === 'score' ? S.cardScore(p.card) : lv.best + ({ far: ' m', reach: ' m' }[L.kind] || '');
  $('who').textContent = L ? `Level ${lv.n + 1}  ${STARS(levelStars(L, lv.best, lv.landed))}` : R.party || R.tut || R.taught ? p.name : R.haul ? 'Long Haul' : isTop() ? 'Today’s map' : R.daily ? 'Today’s challenge' : many ? p.name : R.rival ? `${R.rival.score} to beat` : '';
  $('pips').replaceChildren(...Array.from({ length: R.party || R.tut || R.taught ? 0 : p.card.max || S.THROWS }, (_, i) => el('i', { className: i < p.card.used ? 'used' : '' })));
  const w = course.winds[Math.min(round(), S.THROWS - 1)]; $('windtxt').textContent = `Wind ${Math.round(w.speed * 3)} km/h`; world.setWind(w); labelText();
}

/* ---------- workshop ---------- */

const SWATCH = {
  paper: 'repeating-linear-gradient(#fffdf5 0 7px,#8fbfe2 7px 8.5px)', balsa: 'repeating-linear-gradient(94deg,#e9c48c 0 5px,#d9ac6c 5px 7px,#efcf9e 7px 12px)',
  foil: 'conic-gradient(from 20deg at 35% 40%,#fff,#9fb0bd,#eef3f6,#8496a4,#fff,#b5c3cd,#fff)', rubber: 'repeating-linear-gradient(60deg,#2b2f36 0 7px,#12151a 7px 10px)',
  leaf: 'repeating-linear-gradient(70deg,#ffffff30 0 2px,transparent 2px 8px),linear-gradient(90deg,#4c9c34,#a8dc5a 50%,#4c9c34)', toast: 'radial-gradient(ellipse at 50% 45%,#ffe882 0 16%,transparent 17%),radial-gradient(#d9985a 55%,#6c3414)',
  silk: 'linear-gradient(90deg,#ff5a4c 0 17%,#ffb02e 0 34%,#ffe45a 0 50%,#4cc88a 0 67%,#3c9cf0 0 84%,#8c5ae0 0)', jelly: 'radial-gradient(circle at 32% 26%,#fff 0 8%,#8cf0a0 18%,#3cc65c 65%,#1f9a40)',
  carbon: 'linear-gradient(#ff5a2c,#ff5a2c) 0 50%/100% 3px no-repeat,repeating-conic-gradient(#2e343e 0 25%,#0c0e12 0 50%) 0 0/9px 9px',
  cardboard: 'repeating-linear-gradient(90deg,#c4935c 0 5px,#a87843 5px 6.5px)', bubble: 'radial-gradient(circle at 40% 35%,#fff 0 18%,#bfe6f4 42%,#8fcbe2 58%,#d9f3fb 62%) 0 0/12px 12px',
  can: 'linear-gradient(90deg,#0a7d75,#5fe0d2 30%,#12a89a 55%,#0a6b64)', balloon: 'radial-gradient(circle at 34% 28%,#fff 0 8%,#ff7f9f 16%,#ff3d6e 60%,#c81c4a)',
  dart: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 66 28'%3E%3Cpath fill='%23ef3e2c' d='M4 3l17 7v8L4 25l5-11z'/%3E%3Cpath fill='%23ffd23f' d='M20 8h5v12h-5z'/%3E%3Cpath fill='%23eef3f6' d='M25 7c9-1 14 3 37 7H25z'/%3E%3Cpath fill='%238d9aa4' d='M25 21c9 1 14-3 37-7H25z'/%3E%3C/svg%3E") center/contain no-repeat,#bfe3ec`,
  gum: 'radial-gradient(circle at 32% 28%,#fff 0 7%,#ffa9cd 14%,#ff6fac 62%,#e44f91)', feather: 'repeating-linear-gradient(115deg,#ffffff40 0 2px,transparent 2px 6px),linear-gradient(#5fd0e2,#1a6fc4 70%,#12305e)',
};
const legendArt = k => `radial-gradient(circle at 35% 30%,#ffffffcc 0 9%,transparent 24%),linear-gradient(135deg,${LEGEND_ART[k][0]},${LEGEND_ART[k][1]})`;
const dartNote = () => `Hit ${S.DART_AT} red centres to win the Lawn dart. You have ${save.rec.bulls}.`;
function openShop() { document.body.classList.toggle('tut', !!tut()); show('shop'); newGlider(); drawShop(); hud(); spin = 0.6; sling.visible = true; }
function drawShop() {
  const b = me().build; $('gname').textContent = S.gliderName(b);
  $('slots').replaceChildren(...S.SLOTS.map(s => { const e = el('button', { role: 'tab', id: 'slot-' + s, onclick: () => { slot = s; A.sfx.tick(); drawShop(); } }, s[0].toUpperCase() + s.slice(1), el('span', { textContent: S.MATERIALS[b[s]].name })); e.setAttribute('aria-selected', s === slot); return e; }));
  const keys = [...S.STARTERS, ...(slot === 'nose' ? ['dart'] : []), ...S.TRACK.filter(t => t.kind === 'mat').map(t => t.id)], kit = lent(); $('shop').classList.toggle('lent', kit); const les = tut() && LESSONS[tut().lesson]; $('goal').hidden = !les; $('goal').classList.toggle('teach', !!les); $('toaim').textContent = les ? ['Next: the nose', 'Next: the tail', 'Let’s fling it!'][tut().lesson] : 'To the slingshot'; if (les) $('goal').replaceChildren(el('small', { textContent: `${tut().lesson + 1} of 3` }), el('b', { textContent: les[1] }), ` ${les[2]} `, el('button', { id: 'tut-skip', textContent: 'Skip', onclick: skipTutorial }));
  $('mats').replaceChildren(...keys.map((k, i) => {
    const sw = el('i'), need = S.unlockAt('mat', k), locked = !open('mat', k); sw.style.background = SWATCH[k];
    const e = el('button', { id: 'mat-' + k, hidden: !!tut() && !S.STARTERS.includes(k), className: locked ? 'locked' : '', onclick: () => {
      if (locked) { A.sfx.tick(); $('note').textContent = k === 'dart' ? dartNote() : `${S.MATERIALS[k].name} opens at ${need} career points. You have ${career()}.`; return; }
      if (b[slot] === k) return drawShop(); if (S.isLegend(b)) Object.assign(b, okBuild(save.plain) && !S.isLegend(save.plain) ? save.plain : DEFAULT); b[slot] = k; if (!tut() || !save.taught) { save.build = { ...b }; save.plain = { ...b }; } A.sfx.pick(i % 6); newGlider(); glider.pop(slot); drawShop(); keep();
    } }, sw, S.MATERIALS[k].short || S.MATERIALS[k].name);
    e.setAttribute('aria-pressed', b[slot] === k); if (locked) e.setAttribute('aria-label', k === 'dart' ? `Lawn dart, locked. ${dartNote()}` : `${S.MATERIALS[k].name}, locked until ${need} points`); return e;
  }));
  sheet = clamp($('shop').offsetHeight / H / 2, 0.16, 0.34);
  const mine = S.LEGENDS.filter(k => open('mat', k)); $('legends').hidden = !mine.length || kit;
  $('legends').replaceChildren(...mine.map(k => { const sw = el('i'), e = el('button', { id: 'leg-' + k, onclick: () => { if (b.wings === k) return; if (!S.isLegend(b)) save.plain = { ...b }; b.nose = b.wings = b.tail = k; save.build = { ...b }; A.sfx.pick(5); newGlider(); glider.pop(); drawShop(); keep(); } }, sw, S.MATERIALS[k].short); sw.style.background = legendArt(k); e.setAttribute('aria-pressed', b.wings === k); return e; }));
  const M = S.MATERIALS[b[slot]][slot]; $('note').textContent = kit ? `${R.party ? 'Everyone flies this one' : R.daily ? 'Everyone flies this one today' : 'This level lends you a glider'}: ${loanerName({ build: S.SLOTS.map(q => b[q]) })}.` : S.isLegend(b) ? S.MATERIALS[b.wings].trick : slot === 'nose' ? `${M.land}.` : M.note;
  const st = S.stats(b), bars = $('bars');
  if (!bars.children.length) bars.append(...Object.keys(st).map(k => el('div', { id: 'bar-' + k }, k, el('s', {}, el('i')))));
  for (const k in st) $('bar-' + k).querySelector('i').style.width = st[k] * 100 + '%';
}

// A lawn dart stands on its nose, tip in the ground at the very spot that was scored, and quivers.
let twang = 0; const DART_LEAN = -1.2, DART_LONG = 1.72;
function plant(g, x, y, z, yaw, shakeBy = 0) { const p = DART_LEAN + shakeBy; g.rotation.set(p, -yaw, 0); g.position.set(x - Math.sin(yaw) * Math.cos(p) * DART_LONG, y - Math.sin(p) * DART_LONG, z + Math.cos(yaw) * Math.cos(p) * DART_LONG); }

/* ---------- slingshot ---------- */

function openAim(newOne) {
  lookX = lookY = 0; $('aimtilt').textContent = tiltText(); $('aimtilt').hidden = !touchy; $('rebuild').hidden = lent(); $('looks').hidden = !!R.party || !!tut(); $('looks').textContent = isTop() ? 'Pilot & scenery' : 'Change pilot'; $('hand').className = tut() ? 'on' : ''; if (tut()) $('rebuild').hidden = true; $('skip').hidden = !tut(); const point = !tut() && !lent() && !R.party && !save.pointed; $('aimbar').classList.toggle('pointing', point); document.body.classList.toggle('tut', !!tut()); document.body.classList.toggle('firstgo', !!tut() && !tut().step); if (R.party) partyMarks();
  let told = false; const says = tut() ? [mouse() ? 'Pull back with the mouse, then let go' : 'Drag down, then let go', 'Land on the gold island. No wind, no rush.'] : isTop() && !point && flipNote() ? (told = true, ['Steering is back to normal', 'Drag the way you want to go. Liked it flipped? Turn on Pilot mode in the menu.']) : taskText(); $('task').hidden = !says || (isTop() && !!me().card.used && !told); if (says) $('task').replaceChildren(el('b', { textContent: says[0] }), ...(isTop() && point ? [] : [` ${says[1]}`])); drawTops(point); if (isTop() && !point) findTops();
  show('aim'); if (newOne || !glider || wrecks.includes(glider)) newGlider(); pull = 0; sim = null; hud(); world.streaks(1);
  if (point) { const a = $('rebuild').getBoundingClientRect(), b = $('point').getBoundingClientRect(); $('point').style.setProperty('--x', `${Math.round(a.left + a.width / 2 - b.left)}px`); }
  hint(tut() || told ? '' : (!isTop() && flipNote()) || (save.thrown < 2 && !point ? 'Drag down to stretch, sideways to aim. Let go to fire.' : ''));
}
function fire() {
  const aim = tut() ? course.islands[0] : null; if (tut()) { if (pull < S.LEAST_PULL) { pull = 0; shout('Pull further!'); return; } pull = 1; if (aim) yaw = clamp(yaw, -0.3, 0.3); }
  sim = S.launch(me().build, course, round(), yaw, pull, time); if (aim) S.help(sim, aim); recoil = 1; shake = calm ? 0 : 0.5; A.sfx.launch(pull);
  thread.pts.length = 0; thread.fadeTo(1); trails.forEach(t => (t.pts.length = 0)); input = { x: 0, y: 0 }; camYaw = yaw; slowmo = 0; save.thrown++; if ($('aimbar').classList.contains('pointing')) save.pointed = 1; Count.mark({ throws: 1, mode: R.tut || R.taught ? 'tutorial' : R.level ? 'levels' : isTop() ? 'top' : R.daily ? 'daily' : R.haul ? 'haul' : R.online ? 'online' : R.party || R.players.length > 1 ? 'party' : 'practice' }); lookX = lookY = dragX = dragY = 0; beaten = false; Look.recentre(); path.length = 0; world.mark(-1, null); if (R.party) partyMarks(); world.resetSky(); threadFrom.copy(rig); cut = false; trip = { kinds: {}, threads: 0, dived: false, mill: false, cutAt: 99 }; const tl = TRAIL_LOOK[save.trail] || TRAIL_LOOK.white; trails[0].look(tl.a, tl.w); trails[1].look(tl.b, tl.w); puffs = 0;
  hover = null; $('hand').className = ''; show('fly'); $('act').textContent = 'Cut the line early'; $('act').className = ''; $('act').style.visibility = tut() ? 'hidden' : ''; $('spool').style.visibility = 'visible';
  glider.frog.mood('calm'); if (tut()) hint(''); else hint(''); acc = 0;
}
function act() { if (screen !== 'fly' || !sim || holding) return; if (tut() && !tut().told.now) { if (!sim.onThread && !sim.diving) shout('Not yet!'); return; } // in the lesson the dive can't be wasted
  if (sim.onThread) S.cutThread(sim); else S.dive(sim); }

/* ---------- things that happen in flight ---------- */

const threadFrom = rig.clone(); let cut = false, trip = {};
const steerable = () => !!sim && (sim.onThread || (sim.p.power === 'carpet' && sim.phase === 'fly' && !sim.diving));
const diveReady = () => { $('act').textContent = 'Dive!'; $('act').className = 'dive'; $('act').style.visibility = ''; $('spool').style.visibility = 'hidden'; };
const POPS = { boost: 'Boost!', lift: 'Updraft!', thread: 'New line!', star: `+${S.STAR_BONUS}!` }, MIDAIR = ['snap', 'bird', 'pop', 'reborn'];
const rnd = k => (Math.random() - 0.5) * k;
const burst = (n, o) => world.fx.emit(n, i => ({ x: sim.x + rnd(0.6), y: sim.y + 0.2, z: sim.z + rnd(0.6), ...o(i) }));
const CONF = ['#ef3e2c', '#ffd23f', '#2aa7a0', '#ffffff', '#ff7fb6'];
function react(e) {
  if (e.type === 'snap' && sim.threadLeft > 0) trip.cutAt = Math.min(trip.cutAt, sim.age); if (e.type === 'dive') trip.dived = true; if (e.type === 'pop') { trip.kinds[e.kind] = 1; if (e.kind === 'thread') trip.threads++; }
  if (e.type === 'bonk') { const M = course.islands.find(I => I.type === 'mill'); if (M && Math.hypot(M.x - sim.x, M.z - sim.z) < 24) trip.mill = true; }
  const k = e.type; A.sfx[k]?.(e.kind ?? e.n ?? e.hard); try { if (k !== 'rest' && k !== 'dive') navigator.vibrate?.(k === 'snap' ? 40 : 20); } catch {}
  if (k === 'snap') { slowmo = calm ? 0 : 0.42; shout('Snap!'); if (ptr) { ptr.x = ptr.lx = ptr.nx ?? ptr.x; ptr.y = ptr.ny ?? ptr.y; ptr.look = !steerable(); } cut = true; hover = null; input = { x: 0, y: 0 }; if (!steerable()) Look.recentre(); /* however the phone is held now is straight ahead */ glider.frog.mood('panic'); $('act').textContent = 'Dive!'; $('act').className = 'dive'; $('spool').style.visibility = 'hidden'; $('stick').classList.remove('on'); hint(save.thrown <= 3 && tips() && !tut() ? 'You can’t steer now. One dive left: time it over the target. Drag to look around.' : ''); burst(10, () => ({ vx: rnd(6), vy: rnd(6), vz: rnd(6), g: 2, size: 0.18, max: 0.6, c: '#ff3b2a' })); }
  if (k === 'dive') { glider.frog.mood('dive'); hint(''); }
  if (k === 'bird') { world.hitSky('bird', e.i, sim.vx, sim.vz); shout(sim.birds > 1 ? `Bird ×${sim.birds}` : `Bird! +${S.BIRD_POINTS}`); shake = 0.12; }
  if (k === 'pop') {
    world.hitSky('pop', e.i, sim.vx, sim.vz); shout(POPS[e.kind]); shake = 0.3; if (!calm && e.kind !== 'star') fov += 12;
    if (e.kind === 'thread') { if (cut) { cut = false; Look.recentre(); lookX = lookY = 0; thread.pts.length = 0; threadFrom.set(sim.x, sim.y, sim.z); thread.fadeTo(1); } if (ptr) { ptr.x = ptr.nx ?? ptr.x; ptr.y = ptr.ny ?? ptr.y; ptr.look = false; } input = { x: 0, y: 0 }; $('act').textContent = 'Cut the line early'; $('act').className = ''; $('act').style.visibility = tut() ? 'hidden' : ''; $('spool').style.visibility = 'visible'; glider.frog.mood('calm'); if (tips() && (save.told ||= 0) < 3) { save.told++; hint('You’re back on a line. Steer!'); } }
    else if (!sim.onThread && !sim.diving) { diveReady(); glider.frog.mood('panic'); }
  }
  if (k === 'reborn') { shout('Reborn!'); diveReady(); glider.frog.mood('panic'); shake = 0.4; burst(70, () => ({ vx: rnd(12), vz: rnd(12), vy: 3 + Math.random() * 10, g: 4, drag: 1, size: 0.6, grow: 0.8, max: 1.2, a: 0.9, c: ['#ffdf5a', '#ff8a1c', '#e63a12'][Math.floor(Math.random() * 3)] })); }
  if (!MIDAIR.includes(k)) { $('act').style.visibility = 'hidden'; hint(''); $('spool').style.visibility = 'hidden'; }
  if (k === 'splash') { burst(60, () => { const a = Math.random() * 6.3, q = 1.5 + Math.random() * 4; return { vx: Math.cos(a) * q + sim.vx * 0.15, vz: Math.sin(a) * q + sim.vz * 0.15, vy: 4 + Math.random() * 8, g: 15, size: 0.45, grow: DUSTY.includes(lookOf(course)) ? 2.2 : 0.5, max: 1.1, a: 0.9, c: SPLASH[lookOf(course)][Math.random() > 0.5 ? 1 : 0] }; }); shake = 0.25; }
  if (k === 'skip') { burst(26, () => ({ vx: sim.vx * 0.3 + rnd(5), vz: sim.vz * 0.3 + rnd(5), vy: 3 + Math.random() * 4, g: 14, size: 0.36, grow: 0.4, max: 0.8, a: 0.9, c: SPLASH[lookOf(course)][0] })); shout(e.n === 1 ? 'Skip!' : `Skip ×${e.n}`); glider.frog.mood('panic'); }
  if (k === 'dart') twang = 1;
  if (['thud', 'bounce', 'bonk', 'stick', 'dart'].includes(k)) { burst(k === 'stick' ? 14 : 20, () => ({ vx: rnd(6), vz: rnd(6), vy: 1 + Math.random() * 3.5, g: 7, drag: 2, size: 0.4, grow: 0.9, max: 0.9, a: 0.6, c: k === 'stick' ? '#ff8fc0' : k === 'dart' ? '#9a6a3f' : '#f3dfb4' })); shake = Math.min(0.4, 0.1 + (e.hard || 5) * 0.02); }
  if (k === 'rest') settle(e.result);
}
const SPLASH = [['#f4feff', '#f4feff'], ['#ffffff', '#cfeefa'], ['#ff8a2a', '#ffd060'], ['#ffffff', '#ffe6f4'], ['#ffe0a4', '#e8b878'], ['#b8f07a', '#6c9c4c'], ['#38f0ff', '#ff5fd0'], ['#d8dae4', '#a8aab8']], DUSTY = [3, 4, 7];
const HEAD = { bull: ['Dead centre!', 'Right on the button!', 'Bullseye!'], yellow: ['So close!', 'Lovely!'], white: ['Nice one!', 'In the rings!'], red: ['Just inside!', 'Caught the edge!'], land: ['Dry land!', 'It counts!'], far: ['Land ahoy!', 'Explorer!', 'What a flight!'] };
const RING = { bull: ['Red centre', '#ef3e2c', '#fff'], yellow: ['Yellow ring', '#ffd23f', '#0b3344'], white: ['White ring', '#fff9ec', '#0b3344'], red: ['Outer red ring', '#ef3e2c', '#fff'], land: ['Outside the rings', '#e3eef1', '#0b3344'] };
const SOUND = { far: 'bull', yellow: 'ring', white: 'ring', red: 'land' };
function settle(r) {
  // the plane you see must sit exactly where it was scored
  if (!r.wet) { glider.position.x = sim.x; glider.position.z = sim.z; glider.position.y = sim.y + (sim.p.nose.stick ? 0.15 : 0.28); if (sim.p.nose.dart) plant(glider, sim.x, sim.y, sim.z, sim.yaw); }
  const L = level(), T = task(), run = runs(), aims = T?.kind === 'target' || T?.kind === 'aim', lv = R.level, hitI = course.islands[r.island], ringed = hitI && RING[r.grade];
  if (hitI) { const [u, w] = S.toLocal(hitI, sim.x, sim.z), [mu, mw] = hitI.T.move ? hitI.T.move(sim.t) : [0, 0]; world.mark(r.grade === 'land' ? -1 : r.island, r.grade === 'land' ? null : r.dist, u - mu, w - mw); }
  const counts = !T || T.kind === 'score' || (aims && r.island === T.isl), wrong = aims && hitI && !counts; if (!counts) r = { ...r, points: 0 };
  restAt = performance.now(); lastResult = r; const p = me(), c = p.card, old = r.island >= 0 ? c.best[r.island] : 0, was = S.cardScore(c); c.used++;
  if (r.points > old && !R.party) c.best[r.island] = r.points;
  glider.frog.mood(r.grade === 'miss' || wrong ? 'sad' : 'joy'); setTimeout(() => A.sfx[wrong ? 'land' : r.peak ? 'peak' : SOUND[r.grade] || r.grade](), 250);
  if ((r.grade === 'bull' && !wrong) || r.grade === 'far') { slowmo = 0; for (let i = 0; i < 3; i++) setTimeout(() => sim && burst(45, () => ({ vx: rnd(13), vz: rnd(13), vy: 6 + Math.random() * 9, g: 9, drag: 1.4, size: -0.42, max: 2.6, c: CONF[Math.floor(Math.random() * 5)], floor: sim.y })), i * 260); }
  wrecks.push(glider); if (wrecks.length > 12) scrap(wrecks.shift()); world.holder(r.island)?.attach(glider);
  const I = course.islands[r.island], gain = run || R.party ? r.points : S.cardScore(c) - was, flown = Math.round(Math.hypot(sim.x - rig.x, sim.z - rig.z));
  const far = r.grade === 'far' ? course.far[r.far] : null, lvNews = L ? levelUp(L, lv, r, flown) : [], stays = far && R.players.length === 1 && leavePlane(r.far, flown), lines = r.peak ? ['Top of the world!', 'King of the hill!'] : HEAD[r.grade] || S.WORLDS[lookOf(course)].miss, had = R.tally, news = [...lvNews, ...tallyUp(r, flown), ...record(r, gain, flown)];
  const head = run && T.kind === 'far' && r.grade !== 'far' ? (flown > had && had ? 'Further!' : flown > 1000 ? 'What a flight!' : flown > 500 ? 'Nice glide!' : r.grade === 'miss' ? lines[c.used % lines.length] : 'Touchdown!') : wrong ? 'Wrong island!' : lines[c.used % lines.length], text = far ? `${r.peak ? `You stuck the landing on top of ${far.name}` : `You reached ${far.name}`}, ${flown} m out.${stays ? ' Your plane stays there for good.' : R.players.length === 1 ? ` Your ${save.planes[planeKey(r.far)].d} m plane keeps its spot.` : ''}` : run && T.kind === 'far' ? `You flew ${flown.toLocaleString()} m.${had > flown ? ` Your best this time is ${had.toLocaleString()} m.` : ''}` : r.grade === 'miss' ? `${S.WORLDS[lookOf(course)].swim} ${flown} m out. No points.` : wrong ? `That’s ${I.name}. ${L ? 'This level wants' : 'Today’s target is'} ${course.islands[T.isl].name}.` : L && !counts ? `${I.name}, ${flown} m out.` : `${I.name}: ${r.points} points${r.grade === 'land' ? '' : `, ${r.dist.toFixed(1)} m from the middle`}${run ? '' : r.points <= old ? `. You already had ${old} there` : old ? `, up from ${old}` : ''}.`;
  $('rhead').textContent = gain > 0 ? `+${gain} ${head}` : head; $('rtext').textContent = text; const chip = $('rchip'); chip.hidden = !ringed || !counts; if (ringed) { chip.textContent = ringed[0]; chip.style.background = ringed[1]; chip.style.color = ringed[2]; } $('rnews').replaceChildren(...news.map(n => el('span', { textContent: n }))); if (news.length) setTimeout(() => A.sfx.perfect(), 900); keep(); hud();
  if (S.cardDone(c) && R.players.length === 1) $('rnext').textContent = L ? 'See your stars' : run ? 'See how you did' : 'See your score';
  else { const n = nextTurn(); $('rnext').textContent = n < 0 ? 'See the scores' : n === turn ? 'Throw again' : `Pass to ${R.players[n].name}`; }
  $('rbuild').hidden = nextTurn() < 0 || lent(); if (R.party) partySettle(r, flown, news); if (tut()) { coach(null); $('rbuild').hidden = true; const ok = r.points >= 25 || c.used >= 4; tut().seen = ok; $('rnext').textContent = ok ? 'Next' : 'Throw again'; $('rnews').replaceChildren(el('span', { textContent: r.points >= 25 ? 'That’s the whole game: steer, snap, dive.' : ok ? 'Good enough! You’ve got the controls.' : 'Everyone misses at first. Have another go!' })); } setTimeout(() => { if (screen === 'fly') { show('result'); } }, r.grade === 'bull' || r.grade === 'far' ? 1500 : 950);
}
// Move a level's goal along, and pay out any star not won before.
let owed = 0;
function levelUp(L, lv, r, flown) {
  const v = { target: r.points, score: S.cardScore(me().card), skips: sim.skips }[L.kind] ?? flown; lv.best = Math.max(lv.best, v); if (L.kind === 'reach' && r.far === L.far) lv.landed = true;
  (lv.tries ||= []).push(L.kind === 'score' ? r.points : v); const now = levelStars(L, lv.best, lv.landed), key = `${lv.w}-${lv.n}`, had = save.levels[key] || 0; if (now === 3) me().card.done = true; if (now <= had) return [];
  newDay(); save.rec.tStars += now - had; save.levels[key] = now; owed = (now - had) * STAR_POINTS; save.rec.stars = Object.values(save.levels).reduce((a, b) => a + b, 0); sync(); return [`${STARS(now)}  +${owed} career points`];
}
// Today's challenge and the Long Haul save after every throw, so quitting early never costs a record.
function tallyUp(r, flown) {
  if (!R.daily && !R.haul) return []; newDay(); const rec = save.rec, T = task(), v = T.kind === 'far' ? flown : r.points, news = [];
  R.flights.push(v); R.tally = T.kind === 'far' ? Math.max(R.tally, v) : T.kind === 'aim' ? R.tally + v : S.cardScore(me().card);
  if (isTop()) {
    R.longest = Math.max(R.longest || 0, flown); if (R.daily.seed !== today()) return news; rec.day = Math.max(rec.day, R.tally);
    if (flown > rec.tLong) { const all = tops.day === today() && tops.long?.value; if (flown > Math.max(150, all || 0)) news.push(all ? `Longest flight of the day! ${flown} m` : `Your longest today: ${flown} m`); rec.tLong = flown; } return news;
  }
  if (R.daily && R.daily.seed === today() && R.tally > rec.tChal) { if (rec.tChal && T.kind === 'far') news.push(`Your best today: ${R.tally.toLocaleString()}${chalUnit(T)}`); rec.tChal = R.tally; }
  if (R.haul) { rec.tHaul = Math.max(rec.tHaul, v); if (v > rec.haul) { if (rec.haul) news.push(`Long Haul record: ${v.toLocaleString()} m`); rec.haul = v; world.bestAt(v); } }
  return news;
}
// Records and unlocks. Pass-the-phone rounds earn unlocks, but records are only for solo play.
function record(r, gain, flown) {
  const rec = save.rec, solo = R.players.length === 1, news = [], before = rec.career; if (gain > 0) rec.career += gain; rec.career += owed; owed = 0;
  if (r.grade === 'far') { const key = planeKey(r.far), first = !(save.reached ||= {})[key], n = first ? S.FAR_REWARD.first : S.FAR_REWARD.again; save.reached[key] = 1; rec.career += n; news.push(`${first ? 'New island found! ' : ''}+${n} career points`); }
  if (r.peak) {
    const key = planeKey(r.far), first = !save.peaks[key], n = first ? S.PEAK_REWARD.first : S.PEAK_REWARD.again, k = S.legendOf(course.world); save.peaks[key] = 1; rec.career += n; world.peakDone(r.far, true);
    if (!open('mat', k)) { rec.owned.push('mat:' + k); news.unshift(`Special plane won: ${S.MATERIALS[k].name}! ${S.MATERIALS[k].trick}`); } news.push(`${first ? 'Mountaintop!' : 'Mountaintop again!'} +${n} career points`); sync();
  }
  if (sim.bonus) { rec.career += sim.bonus; const b = sim.birds, st = sim.bonus - b * S.BIRD_POINTS; news.push(`${[b ? `${b} bird${b > 1 ? 's' : ''}` : '', st ? 'star balloon' : ''].filter(Boolean).join(' and ')}: +${sim.bonus} career points`); }
  for (const t of S.TRACK) if (t.at > before && t.at <= rec.career && !rec.owned.includes(t.key)) news.push(`Unlocked: ${S.trackName(t)}!`);
  newDay();
  if (solo) {
    const st = save.stats, L = level(), build = S.SLOTS.map(k => me().build[k]), card = me().card, d = new Date(); st.flights++; st.dist += flown; st.birds += sim.birds; st.pops += sim.pops; st.skips += sim.skips; if (r.wet) st.swims++; else st.lands[course.world] = 1; for (const m of build) st.mats[m] = 1;
    d.setDate(d.getDate() - 1); G.playedOn(st, today(), d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate());
    if (r.grade in S.POINTS && r.points > 0) (R.hits ||= []).push(S.POINTS[r.grade]);
    trip.done = { bull: r.grade === 'bull' && r.points > 0, ringed: r.points >= 25, points: r.points, wet: !!r.wet, far: r.far ?? -1, type: course.islands[r.island]?.type, throwNo: card.used, left: (card.max || S.THROWS) - card.used, pops: sim.pops, level: !!L || runs(), roundPoints: S.cardScore(card), roundHits: R.hits || [], dived: trip.dived, cutAt: trip.cutAt, mill: trip.mill, kinds: Object.keys(trip.kinds).length, threads: trip.threads, birds: sim.birds, skips: sim.skips, reborn: sim.reborn, build, hour: new Date().getHours() };
    if (r.grade === 'bull' && gain > 0) { rec.bulls++; rec.tBulls++; } if (winDart()) news.unshift('Unlocked: the Lawn dart nose! It sticks where it lands.');
    if (!R.haul && flown > rec.tFar) { rec.tFar = flown; rec.tFarBuild = S.SLOTS.map(k => me().build[k]); } rec.tSkips = Math.max(rec.tSkips, sim.skips);
    if (!R.haul && flown > rec.far) { if (rec.far > 150) news.push(`Your longest flight: ${flown} m`); rec.far = flown; rec.farBuild = S.SLOTS.map(k => me().build[k]); }
    if (sim.skips > rec.skips) { rec.skips = sim.skips; if (sim.skips > 2) news.push(`Skip record: ${sim.skips}`); }
  }
  if (solo) { const won = award(trip.done); if (won.length) { news.push(...won.slice(0, 3).map(n => `Badge: ${n}`)); if (won.length > 3) news.push(`and ${won.length - 3} more badges`); } sync(); }
  share(); return news;
}
const share = () => B.push(save.rec);
function nextTurn() { const n = R.players.length; for (let i = 1; i <= n; i++) { const k = (turn + i) % n; if (!S.cardDone(R.players[k].card)) return k; } return -1; }
function advance(rebuild) {
  if (tut()?.seen) return startTour(); if (tut()) tut().told = {}; if (R.taught) return afterTutorial();
  if (R.party) return partyGo();
  const n = nextTurn(); if (n < 0) return finish(); const changed = n !== turn; turn = n; keep();
  if (rebuild) openShop(); else openAim(true);
}

/* ---------- end of round ---------- */

const RANK = [[S.PERFECT, 'Perfect round!'], [525, 'Master of junk!'], [400, 'Island hopper!'], [250, 'Getting the hang of it!'], [100, 'Mostly airborne!'], [0, 'A lot of swimming!']];
const nextLevel = () => { const { w, n } = R.level; if (n < 9) return [w, n + 1]; for (let k = 1; k < S.WORLDS.length; k++) { const q = (w + k) % S.WORLDS.length; if (open('world', q) && !starsOf(q, 9)) return [q, 0]; } return null; };
// Pieces the end screens are built from.
const halves = (l, r) => $('dcards').replaceChildren(el('div', { className: 'half' }, ...l.filter(Boolean)), el('div', { className: 'half' }, ...r.filter(Boolean))); // side by side on a wide screen, stacked on a phone
const statRow = items => el('div', { className: 'stats' }, ...items.filter(Boolean).map(([v, name]) => el('div', {}, el('b', { textContent: v }), el('span', { textContent: name }))));
const barRow = (list, u, name) => { const top = Math.max(1, ...list), best = list.indexOf(Math.max(...list)); return el('ol', { className: 'bars' }, ...list.map((v, i) => { const bar = el('i'); bar.style.width = `${Math.max(1.5, (v / top) * 100)}%`; return el('li', { className: i === best && v ? 'best' : '' }, el('em', { textContent: `${name} ${i + 1}` }), el('s', {}, bar), el('b', { textContent: v.toLocaleString() + u })); })); };
const portrait2 = (kind, cls = '') => { const i = el('i', { className: 'face ' + cls }); i.style.backgroundImage = `url(${face(kind)})`; return i; };
const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// Fills in where you stand on a shared board, once the new score has been sent.
function placing(id, per) {
  const p = el('p', { className: 'placing' }), b = B.BOARDS.find(q => q.id === id); (async () => { if (B.status() !== 'on') return; if (!save.rec.nick) { p.textContent = 'Add your name under Leader Boards to see how you rank.'; return; } try { await share(); await new Promise(q => setTimeout(q, 500)); const rows = await B.top(b, per, today()), at = rows ? rows.findIndex(q => q.id === B.myId()) : -1; if (at >= 0) p.textContent = `You’re ${ordinal(at + 1)}${rows.length > 1 && rows.length < 50 ? ` of ${rows.length}` : ''} on ${per === 'today' ? 'today’s' : 'the all-time'} ${b.name} board.`; } catch {} })(); return p;
}
const nextUnlock = () => { const t = S.TRACK.find(q => !open(q.kind, q.id)); return t && [`${(t.at - career()).toLocaleString()}`, `to ${S.trackName(t)}`]; };
function finishLevel() {
  const L = level(), lv = R.level, st = levelStars(L, lv.best, lv.landed), nx = st ? nextLevel() : null; save.round = null; store();
  $('dhead').textContent = ['Not this time!', 'Got one!', 'Two stars!', 'Three stars!'][st]; $('dtext').textContent = `${S.WORLDS[lv.w].name}, level ${lv.n + 1}. ${levelText(L, course)}`;
  const u = { far: ' m', reach: ' m' }[L.kind] || '', want = L.kind === 'target' ? ['Red ring', 'Yellow ring', 'Red centre'] : L.kind === 'reach' ? [`${L.goal[0]} m`, `${L.goal[1]} m`, 'Land on it'] : L.goal.map(g => g.toLocaleString() + (u || (L.kind === 'skips' ? ' skips' : ' points')));
  halves([el('div', { className: 'goals' }, ...want.map((t, i) => el('div', { className: st > i ? 'got' : '' }, el('b', { textContent: '★' }), el('span', { textContent: t })))), statRow([[Object.values(save.levels).reduce((a, b) => a + b, 0), 'stars of 240'], [career().toLocaleString(), 'career points'], nextUnlock()])], [lv.tries?.length && barRow(lv.tries, u, 'Throw')]);
  $('copytext').hidden = $('copy').hidden = true; $('nextlv').hidden = false; $('nextlv').textContent = nx ? (nx[0] === lv.w ? `Level ${nx[1] + 1}` : `On to ${S.WORLDS[nx[0]].name}`) : st ? 'Pick a level' : 'Try again';
  $('nextlv').onclick = () => { if (nx) startLevel(...nx); else if (st) openLevels(lv.w); else startLevel(lv.w, lv.n); }; if (st === 3) A.sfx.perfect(); else if (st) A.sfx.ring(); show('done');
}
function finishRun() {
  const T = task(), far = T.kind === 'far', best = R.haul ? save.rec.haul : save.rec.tChal, u = far ? ' m' : '', top = Math.max(...R.flights), show1 = v => v.toLocaleString() + u; save.round = null; store(); share();
  $('nextlv').hidden = true; $('copy').hidden = false; $('copytext').hidden = true; $('copy').textContent = 'Challenge a friend';
  $('dhead').textContent = R.haul ? (R.tally >= best ? 'Your longest haul!' : 'Long haul done!') : R.tally >= best ? 'Your best today!' : 'Challenge done!';
  $('dtext').textContent = R.haul ? `Your record is ${show1(best)}.` : `${dailyText(T)} in ${S.WORLDS[R.world].name}. Your best today is ${show1(best)}. You can try again as often as you like.`;
  const avg = Math.round(R.flights.reduce((a, b) => a + b, 0) / R.flights.length), total = R.flights.reduce((a, b) => a + b, 0);
  halves([el('p', { className: 'bigscore', textContent: show1(R.tally) }), R.haul ? placing('haul', 'all') : placing('course', 'today'), statRow([[show1(best), R.haul ? 'your record' : 'your best today'], [show1(avg), 'average'], far ? [show1(total), 'flown in all'] : (n => [n, n === 1 ? 'red centre' : 'red centres'])(R.flights.filter(v => v === 100).length)])], [barRow(R.flights, u, far ? 'Flight' : 'Throw')]);
  A.sfx.ring(); show('done');
}
function finish() {
  if (R.level) return finishLevel(); if (runs()) return finishRun(); $('nextlv').hidden = true; $('copy').hidden = false;
  const P = R.players, scores = P.map(p => S.cardScore(p.card)), top = Math.max(...scores), solo = P.length === 1, mine = scores[0];
  let topped = false, lateBadges = [];
  if (solo) {
    const rec = save.rec, k = course.key; newDay(); rec.tPoints = Math.max(rec.tPoints, mine); topped = mine > rec.points && rec.points > 0; rec.points = Math.max(rec.points, mine);
    lateBadges = award(); save.best[k] = Math.max(save.best[k] || 0, mine); const ks = Object.keys(save.best); if (ks.length > 60) delete save.best[ks[0]];
    share();
  }
  save[slotOf()] = null; store(); const live = isTop() && R.daily.seed === today();
  const win = P.filter((_, i) => scores[i] === top);
  $('dhead').textContent = solo ? RANK.find(r => mine >= r[0])[1] : win.length > 1 ? 'It’s a tie!' : `${win[0].name} wins!`;
  $('dtext').textContent = R.rival ? (mine > R.rival.score ? `You beat the ${R.rival.score} you were sent.` : mine === R.rival.score ? `Level with your friend on ${mine}.` : `${R.rival.score - mine + 10} more would have beaten your friend.`) : isTop() ? (live ? `Your best today is ${save.rec.day} points and ${save.rec.tLong} m. Play as often as you like.` : 'That map has gone. There’s a new one today.') : solo ? `${mine} out of a possible ${S.PERFECT}${topped ? '. Your best ever!' : '.'}` : `Highest possible is ${S.PERFECT}.`;
  const row = (name, card) => el('div', { className: 'pc' }, el('header', {}, name, el('b', { textContent: S.cardScore(card) })), el('ol', {}, ...card.best.map((b, i) => el('li', { className: 's' + b }, el('b', { textContent: b || '–' }), course.islands[i].name))));
  const cards = [...P.map(p => row(solo ? (R.rival ? 'You' : 'Your round') : p.name, p.card)), ...(R.rival ? [row('Your friend', R.rival.card)] : [])]; if (solo) { const c = P[0].card, n = b => c.best.filter(b).length, reds = n(b => b === 100); halves([el('p', { className: 'bigscore', textContent: mine.toLocaleString() }), isTop() ? el('div', {}, placing('day', 'today'), placing('long', 'today')) : R.daily ? placing('course', 'today') : placing('points', 'today'), statRow([[reds, reds === 1 ? 'red centre' : 'red centres'], [`${n(b => b > 0)}/6`, 'islands hit'], isTop() ? [`${R.longest || 0} m`, 'longest flight'] : [save.rec.points, 'best ever']])], cards); } else { const order = P.map((p, i) => i).sort((a, b) => scores[b] - scores[a]); halves([el('ol', { className: 'podium' }, ...order.map(i => { const b = P[i].card.best, li = el('li', { className: scores[i] === top ? 'best' : '' }, portrait2(P[i].pilot || save.pilot), el('div', {}, el('b', { textContent: P[i].name }), el('small', { textContent: `${b.filter(x => x === 100).length} red centres, ${b.filter(x => x > 0).length} of 6 islands` })), el('strong', { textContent: scores[i].toLocaleString() })); li.style.setProperty('--c', COLOURS[i]); return li; }))], cards); }
  if (lateBadges.length) $('dcards').firstChild.append(...lateBadges.map(n => el('p', { className: 'won', textContent: `Badge: ${n}` })));
  $('copytext').hidden = true; $('copy').textContent = isTop() ? 'Challenge a friend' : 'Copy a challenge for friends';
  if (top === S.PERFECT) A.sfx.perfect(); else A.sfx.ring(); show('done');
}
const SITE = self.SCRAPWING_SITE || '';
function challenge() {
  if (isTop() && SITE) return `I scored ${S.cardScore(me().card)} out of ${S.PERFECT} on today’s map in Fling Around & Find Out. Can you beat it? ${SITE}?go=top`;
  if (runs()) { const v = R.tally.toLocaleString(), t = R.haul ? `I flew ${v} m in Long Haul on Fling Around & Find Out. Can you get further?` : R.daily.kind === 'far' ? `I flew ${v} m in today’s Fling Around & Find Out challenge. Can you beat it?` : `I scored ${v} in today’s Fling Around & Find Out challenge. Can you beat it?`; return SITE ? `${t} ${SITE}?go=${R.haul ? 'haul' : 'today'}` : t; }
  const p = R.players.reduce((a, b) => (S.cardScore(b.card) > S.cardScore(a.card) ? b : a)); 
  const said = `I scored ${S.cardScore(p.card)} out of ${S.PERFECT} on Fling Around & Find Out. Beat me on the same course`, code = S.codeFor(R, p.card);
  return SITE ? `${said}: ${SITE}?c=${code}` : `${said}. Open the game, tap “Party games”, then “Enter a code from a friend”, and paste: ${code}`;
}

/* ---------- title and dialogs ---------- */

function openTitle() {
  endTour();  if (tut()) endTutorial(); document.body.classList.remove('tut'); coach(null); $('hand').className = ''; leaveRoam(); grown = 1; stopWaiting(); R = null; turn = 0; sim = null; setCourse(topToday()); clearWrecks(); newGlider(true); show('title'); world.streaks(0.5); drawTitle();
}
const upNext = () => (save.round?.level ? [save.round.level.w, save.round.level.n] : nextUp());
// Also runs when saved progress arrives from the scores service.
function drawTitle() {
  const rec = save.rec, mine = rec.dayId === today(), on = save.top?.seed === today() && save.top.world === 0 && S.THROWS - save.top.players[0].card.used;
  $('play').replaceChildren('Play', el('small', { textContent: `Today’s map, ${new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}` }), el('small', { textContent: on ? `Carry on, ${on} glider${on > 1 ? 's' : ''} left` : mine && rec.day ? `Your best today: ${rec.day}` : 'New every day' }));
  $('more').replaceChildren('Game modes', ...(save.round?.party ? [el('small', { textContent: 'Carry on' })] : []));
}
// Everything that isn't today's map, each with a line saying what it is.
function openModes() {
  const D = daily(), q = save.round, rec = save.rec, tc = rec.dayId === today() ? rec.tChal : 0, [w, n] = upNext(), found = Object.keys(save.roam.log).length, shade = 'linear-gradient(#06243a22,#06243ab0)';
  const card = (id, name, what, best, art, go) => { const e = el('button', { id, onclick: () => { closeModal(); go(); } }, el('b', { textContent: name }), el('span', { textContent: what }), el('small', { textContent: best })); e.style.backgroundImage = art; return e; };
  modal(el('h2', { textContent: 'Game modes' }), ...(q && !q.level ? [el('button', { id: 'resume', className: 'big', textContent: q.party ? `Carry on ${P.GAMES[q.party.game].name}` : q.haul ? 'Carry on your Long Haul' : q.daily ? 'Carry on the challenge' : 'Carry on your round', onclick: () => { closeModal(); resume(); } })] : []), el('div', { className: 'bscroll modes' },
    card('friends', 'Party games', 'Play with friends, on one phone or several.', `${P.GAMES.horse.name}, Island Grab and more`, 'linear-gradient(120deg,#7a3fd0,#d0449a)', openFriends),
    card('campaign', 'Campaign', '80 levels across eight worlds, each with its own goal.', `Next: ${S.WORLDS[w].name}, level ${n + 1}`, 'linear-gradient(120deg,#d93a28,#f0793c)', () => openLevels(w)),
    card('roam', 'Free Fly', 'Engines on. An endless world full of hidden surprises.', found ? `${found} of ${Ro.FINDS} found` : 'Nothing to win or lose', 'linear-gradient(120deg,#12919b,#2fae8a 60%,#8fc25a)', () => startRoam()),
    card('daily', 'Today’s challenge', D.kind === 'far' ? `Fly as far as you can with a borrowed glider.` : 'Hit one target five times with a borrowed glider.', tc ? `Your best today: ${tc.toLocaleString()}${chalUnit(D)}` : 'New today', `${shade},${swatch(D.world)}`, () => startDaily()),
    card('haul', 'Long Haul', 'One long map. Chase the blue balloons as far as you can.', rec.haul ? `Your best: ${rec.haul.toLocaleString()} m` : 'Not flown yet', `${shade},linear-gradient(#ffb36b,#ef6a4c 58%,#1c7f97 59%,#0b4a68)`, startHaul)), el('button', { id: 'more-no', textContent: 'Back', onclick: closeModal }));
}
// Today's best, by anyone: shown where you build, and worth beating.
let tops = { day: 0 }, topsAt = 0;
async function findTops() {
  if (Date.now() - topsAt > 45000 || tops.day !== today()) { if (B.status() === 'waiting') return void setTimeout(() => isTop() && findTops(), 1500); topsAt = Date.now(); const d = today(), get = async id => { try { return (await B.top(B.BOARDS.find(b => b.id === id), 'today', d))?.[0] || null; } catch { return null; } }, [score, long] = await Promise.all([get('day'), get('long')]); tops = { day: d, score, long }; }
  drawTops();
}
function drawTops(hide) {
  const box = $('records'); box.hidden = !isTop() || !!hide || $('aimbar').classList.contains('pointing'); if (box.hidden) return; const rec = save.rec, mine = rec.dayId === today(), t = tops.day === today() ? tops : {};
  const tile = (name, top, own, unit) => { const best = top && top.value >= own ? top : own ? { value: own, nick: 'You' } : null, me1 = best && (best.nick === 'You' || best.id === B.myId()); return el('div', {}, el('small', { textContent: name }), ...(best ? [el('b', { textContent: best.value.toLocaleString() + unit })] : []), el('span', {}, best ? (me1 ? 'You!' : best.nick) : 'Be the first', ...(best && !me1 ? flair(best.flair, 'tiny') : []))); };
  box.replaceChildren(tile('Top score today', t.score, mine ? rec.day : 0, ''), tile('Longest flight today', t.long, mine ? rec.tLong : 0, ' m'));
}
const modal = (...kids) => { delete $('modal').dataset.stay; $('modalcard').replaceChildren(...kids); $('modal').hidden = false; };
const closeModal = () => ($('modal').hidden = true);
$('modal').onclick = e => { if (e.target === $('modal') && !$('modal').dataset.stay) closeModal(); };
/* Little portraits, drawn once by the game's own renderer. */
const faces = {};
function face(kind) {
  if (faces[kind]) return faces[kind]; const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), m = makePilot(kind); m.y0 = 0; m.animate(1, 0.5, { x: 0, y: 0 }, 9); m.rotation.y = -0.45; sc.add(m, new THREE.HemisphereLight('#ffffff', '#c8d8d0', 2.6)); const l = new THREE.DirectionalLight('#fff4dc', 3.2); l.position.set(-2, 3, -4); sc.add(l);
  cam.position.set(0, 0.5, -2.15); cam.lookAt(0, 0.3, 0); const pr = renderer.getPixelRatio(), n = 96, c = el('canvas'); c.width = c.height = Math.round(n * pr); const old = renderer.getClearColor(new THREE.Color()).clone(), oa = renderer.getClearAlpha(), sh = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false; renderer.setClearColor('#cfeaf0', 1); renderer.setViewport(0, 0, n, n); renderer.setScissor(0, 0, n, n); renderer.setScissorTest(true); renderer.clear(); renderer.render(sc, cam);
  c.getContext('2d', KEEP).drawImage(renderer.domElement, 0, renderer.domElement.height - c.height, c.width, c.height, 0, 0, c.width, c.height);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.setClearColor(old, oa); renderer.shadowMap.enabled = sh; scrap(m); return (faces[kind] = c.toDataURL());
}
const PEAKS = () => Object.keys(save.peaks).length;
const TRAIL_ART = { white: 'linear-gradient(90deg,#ffffff00,#fff)', smoke: 'linear-gradient(90deg,#ef3e2c00,#ef3e2c)', bubbles: 'radial-gradient(circle,#ffffff00 34%,#e4fbff 38% 50%,#ffffff00 54%) 0 0/20px 20px', sparks: 'radial-gradient(circle,#fff2b0 0 16%,#ffc02e 18% 26%,#ffc02e00 30%) 0 0/16px 16px', hearts: 'radial-gradient(circle at 36% 40%,#ff4f8f 0 17%,#ff4f8f00 18%) 0 0/24px 24px,radial-gradient(circle at 64% 40%,#ff4f8f 0 17%,#ff4f8f00 18%) 0 0/24px 24px,conic-gradient(from -45deg at 50% 80%,#ff4f8f 0 90deg,#ff4f8f00 0) 0 0/24px 24px', rainbow: 'linear-gradient(#ff5a5a,#ffb84a,#ffee5a,#5ad67a,#5aa8ff,#b07ae8)', fire: 'linear-gradient(90deg,#e63a1200,#e63a12 40%,#ff8a1c 70%,#ffdf6a)', stars: 'radial-gradient(circle,#fff 0 10%,#b8a4ff 12% 18%,#b8a4ff00 22%) 0 0/18px 18px' };
const artOf = t => (t.kind === 'mat' ? SWATCH[t.id] : t.kind === 'world' ? swatch(t.id) : t.kind === 'trail' ? `${TRAIL_ART[t.id]}` : `center/cover url(${face(t.id)})`);
let shelf = 'pilot';
const lockerTabs = () => el('div', { className: 'tabs six' }, ...[['pilot', 'Pilots'], ['trail', 'Trails'], ['scene', 'Scenery'], ['special', 'Special'], ['badges', 'Badges'], ['all', 'Unlocks']].map(([k, n]) => { const e = el('button', { id: 'shelf-' + k, textContent: n, onclick: () => { A.sfx.tick(); openLocker(k); } }); e.setAttribute('aria-selected', k === shelf); return e; }));
function openLocker(which) {
  shelf = which || shelf; if (shelf === 'badges') return openBadges(); const c = career(), tabs = lockerTabs();
  const note = el('p', { id: 'l-note', className: 'small', textContent: shelf === 'all' ? `${(t => (t ? `${(t.at - c).toLocaleString()} points to ${S.trackName(t)}. ` : ''))(S.TRACK.find(t => !open(t.kind, t.id)))}Every point and star counts. You have ${c.toLocaleString()} so far. Far islands found: ${Object.keys(save.reached || {}).length} of ${S.WORLDS.length * 7}.` : shelf === 'special' ? `Land on a mountaintop, on the green patch under the star, on one of a world’s far islands. Mountaintops so far: ${PEAKS()} of ${S.WORLDS.length * 7}.` : shelf === 'pilot' ? 'Pilots don’t change how a glider flies. Pick your favourite.' : 'Trails are just for show.' }); let body;
  if (shelf === 'scene') { note.textContent = 'Changes how today’s map looks, and nothing else. Everyone still flies the same map.'; body = el('div', { className: 'worlds bscroll' }, ...S.WORLDS.map((w, i) => { const ok = open('world', i), e = el('button', { id: 'scene-' + i, className: ok ? '' : 'locked', onclick: () => { A.sfx.tick(); if (!ok) { note.textContent = `${w.name} opens at ${S.unlockAt('world', i).toLocaleString()} career points. You have ${c.toLocaleString()}.`; return; } setScene(i); openLocker('scene'); } }, el('b', { textContent: w.name }), el('span', { textContent: ok ? (i === sceneOn() ? 'On now' : '') : `${S.unlockAt('world', i).toLocaleString()} points` })); e.setAttribute('aria-pressed', i === sceneOn()); e.style.backgroundImage = `linear-gradient(#06243a00 30%,#06243acc),${swatch(i)}`; return e; })); }
  else if (shelf === 'all') body = el('ol', { className: 'list tall' }, (() => { const got = open('mat', 'dart'), sw = el('i'); sw.style.background = SWATCH.dart; return el('li', { id: 'un-dart', className: got ? 'got' : 'extra' }, sw, el('span', {}, 'Lawn dart', el('small', { textContent: `Nose. Hit ${S.DART_AT} red centres` })), el('b', { textContent: got ? 'Yours' : `${save.rec.bulls}/${S.DART_AT}` })); })(), ...S.TRACK.map(t => { const got = open(t.kind, t.id), sw = el('i'); sw.style.background = artOf(t); return el('li', { className: got ? 'got' : '' }, sw, el('span', {}, S.trackName(t), el('small', { textContent: { mat: 'Material', world: 'World and 10 levels', pilot: 'Pilot', trail: 'Trail' }[t.kind] })), el('b', { textContent: got ? 'Yours' : t.at.toLocaleString() })); }));
  else if (shelf === 'special') body = el('ol', { className: 'list tall' }, ...S.LEGENDS.map(k => { const M = S.MATERIALS[k], got = open('mat', k), sw = el('i'); sw.style.background = legendArt(k); return el('li', { id: 'sp-' + k, className: got ? 'got' : '' }, sw, el('span', {}, got ? M.name : '???', el('small', { textContent: got ? M.trick : `A mountaintop in ${S.WORLDS[M.legend].name}` })), el('b', { textContent: got ? 'Yours' : '' })); }));
  else {
    const all = shelf === 'pilot' ? S.PILOTS : S.TRAILS; body = el('div', { className: 'shelf' }, ...Object.keys(all).sort((a, b) => S.unlockAt(shelf, a) - S.unlockAt(shelf, b)).map(k => {
      const ok = open(shelf, k), sw = el('i'), e = el('button', { id: `${shelf}-${k}`, className: ok ? '' : 'locked', onclick: () => { if (!ok) { A.sfx.tick(); note.textContent = `${all[k]} opens at ${S.unlockAt(shelf, k).toLocaleString()} career points. You have ${c.toLocaleString()}.`; return; } save[shelf] = k; store(); A.sfx.pick(3); if (shelf === 'pilot' && (screen === 'title' || screen === 'shop')) newGlider(); openLocker(shelf); } }, sw, shelf === 'pilot' ? all[k].split(' the ')[0] : all[k]);
      sw.style.background = (shelf === 'trail' ? `${TRAIL_ART[k]},linear-gradient(#1668c9,#5fb8ee)` : artOf({ kind: shelf, id: k })); e.setAttribute('aria-pressed', save[shelf] === k); return e;
    }));
  }
  modal(el('h2', { textContent: 'Locker' }), tabs, note, body, el('button', { id: 't-ok', className: 'big', textContent: 'Done', onclick: closeModal })); if (shelf === 'all') body.querySelector('li:not(.got):not(.extra)')?.scrollIntoView({ block: 'center' });
}
const pretty = v => (v >= 100 || Number.isInteger(v) ? Math.floor(v) : v).toLocaleString(undefined, { maximumFractionDigits: 1 });
function medal(icon, metal) { const m = el('i', { className: `medal ${metal || 'none'}` }); m.innerHTML = G.picture(icon); return m; } // fixed drawings only, never anything typed by a player
// The one badge you wear: over your pilot, and beside your name wherever others see it.
const flair = (id, cls = 'mini') => { const b = G.badge(id); if (!b) return []; const m = medal(b.icon, b.metal); m.classList.add(cls); m.title = b.name; m.setAttribute('role', 'img'); m.setAttribute('aria-label', b.name); return [m]; };
const worn1 = () => (save.badges[save.rec.flair] ? save.rec.flair : ''), wornNow = () => (!R?.party || R.online ? worn1() : ''); // on a shared phone nobody can tell whose it would be
function wearBadge(id) { save.rec.flair = id; store(); share(); hangBadge(); }
function openWear(back) {
  const mine = G.ALL.filter(id => save.badges[id]).reverse(), pick = id => () => { A.sfx.tick(); wearBadge(id); openWear(back); }, now = worn1();
  const item = (id, kids, name) => { const e = el('button', { id: 'wear-' + (id || 'none'), className: 'got', onclick: pick(id) }, ...kids, name); e.setAttribute('aria-pressed', id === now); return e; };
  modal(el('h2', { textContent: 'Wear a badge' }), el('p', { textContent: mine.length ? 'It floats over your pilot, and others see it next to your name.' : 'You haven’t earned one yet. Your first flight will fix that.' }), el('div', { className: 'bscroll' }, el('div', { className: 'feats wear' }, ...(mine.length ? [item('', [medal('cut')], 'No badge')] : []), ...mine.map(id => { const b = G.badge(id); return item(id, [medal(b.icon, b.metal)], b.name); }))), el('button', { id: 'wear-ok', className: 'big', textContent: 'Done', onclick: back })); $('modalcard').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
}
// Everything you've ever done, in one place.
function myStats() {
  const st = save.stats, rec = save.rec, p = proof(), n = v => Math.round(v || 0).toLocaleString(), day = rec.dayId === today(), of = id => G.LADDERS.find(l => l.id === id).value(p) || 0, b = G.badge(worn1()), km = v => (v >= 1000 ? `${pretty(v / 1000)} km` : `${n(v)} m`), box = (name, items) => [el('h3', { textContent: name }), statRow(items)];
  const change = el('button', { id: 'st-badge', textContent: b ? 'Change' : 'Wear a badge', onclick: () => openWear(() => openBoards(tab, 'mine')) });
  return el('div', { className: 'bscroll mystats' }, el('div', { className: 'mecard' }, portrait2(save.pilot), el('div', {}, el('b', { textContent: rec.nick || S.PILOTS[save.pilot] }), el('small', { textContent: b ? b.name : 'No badge on show' })), ...flair(worn1(), 'worn'), change),
    ...box('Flying', [[km(st.dist), 'flown in all'], [n(st.flights), 'launches'], [st.flights ? km(st.dist / st.flights) : '–', 'average flight'], [km(rec.far), 'longest flight'], [km(rec.haul), 'Long Haul best'], [km(save.roam.best), 'Free Fly best']]),
    ...box('Scoring', [[n(rec.career), 'career points'], [n(rec.points), 'best round'], [n(day ? rec.day : 0), 'top score today'], [n(rec.bulls), 'red centres'], [`${n(of('stars'))}/240`, 'level stars'], [`${Object.keys(save.badges).length}/${G.TOTAL}`, 'badges']]),
    ...box('Exploring', [[`${of('isles')}/${S.WORLDS.length * 7}`, 'far islands'], [`${of('peaks')}/${S.WORLDS.length * 7}`, 'mountaintops'], [`${of('special')}/${S.LEGENDS.length}`, 'special planes'], [`${of('finds')}/${Ro.FINDS}`, 'secrets found']]),
    ...box('Along the way', [[n(st.birds), 'birds bopped'], [n(st.pops), 'balloons popped'], [n(st.skips), 'water skips'], [n(rec.skips), 'most in one throw'], [n(st.swims), 'splashes'], [n(st.streak), 'days in a row'], [n(st.best), 'longest streak']]));
}
function openBadges() {
  const have = save.badges, p = proof(), got = Object.keys(have).length;
  const ladders = G.LADDERS.map(l => {
    const v = l.value(p) || 0, n = l.tiers.filter((_, i) => have[`${l.id}-${i}`]).length, next = l.tiers[n], prev = n ? l.tiers[n - 1][0] : 0, bar = el('i'); bar.style.width = next ? `${Math.max(2, Math.min(100, ((v - prev) / (next[0] - prev)) * 100))}%` : '100%';
    return el('li', { id: 'bl-' + l.id, className: n ? 'got' : '' }, medal(l.icon, n && G.METAL[Math.min(7, n - 1 + (n === l.tiers.length ? 7 : 0))]), el('div', {}, el('b', { textContent: n ? l.tiers[n - 1][1] : l.name }), el('small', { textContent: next ? `${n ? l.name + '. ' : ''}${pretty(v)} of ${next[0].toLocaleString()} ${l.unit} for ${next[1]}` : `${l.name}: ${pretty(v)} ${l.unit}. All done!` }), el('s', {}, bar)), el('em', { textContent: `${n}/${l.tiers.length}` }));
  });
  const note = el('p', { id: 'bg-note', className: 'small', textContent: 'Tap one to see how it’s done.' });
  const feats = G.FEATS.map(f => el('button', { id: 'bf-' + f.id, className: have[f.id] ? 'got' : '', onclick: () => { A.sfx.tick(); note.textContent = `${f.name}: ${f.how}${have[f.id] ? ` Earned ${new Date(have[f.id]).toLocaleDateString()}.` : ''}`; } }, medal(f.icon, have[f.id] && 'gold'), f.name));
  modal(el('h2', { textContent: 'Locker' }), lockerTabs(), el('div', { className: 'mecard' }, ...flair(worn1(), 'worn'), el('div', {}, el('b', { textContent: worn1() ? G.badge(worn1()).name : 'No badge on show' }), el('small', { textContent: `${got} of ${G.TOTAL} earned` })), el('button', { id: 'bg-wear', textContent: worn1() ? 'Change' : 'Wear a badge', onclick: () => openWear(openBadges) })), el('div', { className: 'bscroll' }, el('ol', { className: 'ladders' }, ...ladders), el('h3', { textContent: 'One-off feats' }), el('div', { className: 'feats' }, ...feats)), note, el('button', { id: 'bg-ok', className: 'big', textContent: 'Done', onclick: closeModal }));
}
let atlas = 0;
function openLevels(w = atlas) {
  atlas = w; const N = S.WORLDS.length, ok = open('world', w), got = Array.from({ length: 10 }, (_, n) => starsOf(w, n)), total = Object.values(save.levels).reduce((a, b) => a + b, 0);
  const go = d => () => { A.sfx.tick(); openLevels((w + d + N) % N); }, bar = el('div', { className: 'wbar' }, el('button', { id: 'lv-prev', ariaLabel: 'Previous world', textContent: '‹', onclick: go(-1) }), el('div', {}, el('b', { textContent: S.WORLDS[w].name }), el('span', { textContent: ok ? `${got.reduce((a, b) => a + b, 0)} of 30 stars` : `Opens at ${S.unlockAt('world', w).toLocaleString()} career points` })), el('button', { id: 'lv-next', ariaLabel: 'Next world', textContent: '›', onclick: go(1) })); bar.style.backgroundImage = `linear-gradient(#06243a22,#06243aaa),${swatch(w)}`;
  const rows = el('ol', { className: 'levels' }, ...LEVELS[w].map((L, n) => { const free = ok && (n === 0 || got[n - 1] > 0), c = S.makeCourse(L.seed, w); return el('li', {}, el('button', { id: 'lv-' + n, className: free ? '' : 'locked', disabled: !free, onclick: () => { closeModal(); startLevel(w, n); } }, el('em', { textContent: n + 1 }), el('span', { textContent: levelText(L, c) }), el('b', { textContent: STARS(got[n]) }))); }));
  const [uw, un] = upNext();
  modal(el('h2', { textContent: 'Campaign' }), el('p', { className: 'small', textContent: `One star opens the next level. Every new star is worth ${STAR_POINTS} career points. You have ${total} of ${N * 30}.` }), bar, rows, el('button', { id: 'lv-go', className: 'big', textContent: `Play ${uw === w ? '' : S.WORLDS[uw].name + ', '}level ${un + 1}`, onclick: () => { closeModal(); campaign(); } }), el('button', { id: 'fresh', textContent: 'Practice on a random course', onclick: () => openWorlds(at => startRound(at, ['You'])) }), el('button', { id: 'lv-no', textContent: 'Close', onclick: () => { closeModal(); if (screen === 'done') openTitle(); } }));
}
function openFriends() {
  const mine = el('div', { className: 'mine' }); if (B.onSite) B.party().then(({ games }) => { if (games.length) mine.replaceChildren(...games.map(q => el('button', { id: 'my-' + q.code, className: q.turn ? 'up' : '', onclick: () => openMine(q.code) }, el('b', { textContent: P.GAMES[q.game].name }), el('span', { textContent: q.names.filter((_, i) => i !== q.you).join(', ') || 'Nobody’s joined yet' }), el('em', { textContent: q.lobby ? 'Not started' : q.turn ? 'Your turn' : 'Waiting' })))); }).catch(() => {});
  const card = (id, name, blurb, go) => el('button', { id, onclick: go }, el('b', { textContent: name }), el('span', { textContent: blurb }));
  modal(el('h2', { textContent: 'Party games' }), mine, el('div', { className: 'games' }, ...Object.entries(P.GAMES).map(([k, G1]) => card('pg-' + k, G1.name, G1.blurb, () => openGame(k))), card('party', 'Classic round', 'Eight gliders each, most points wins.', () => openParty())),
    el('button', { id: 'code', textContent: 'Enter a code from a friend', onclick: () => openCode() }), el('button', { id: 'f-no', textContent: 'Not now', onclick: closeModal }));
}
function openWorlds(go) {
  const c = career(); modal(el('h2', { textContent: 'Pick a world' }), el('p', { textContent: 'You’ll get a new mix of islands, wind and sky every time.' }), el('div', { className: 'worlds' }, ...S.WORLDS.map((w, i) => {
    const need = S.unlockAt('world', i), locked = !open('world', i), e = el('button', { id: 'world-' + i, className: locked ? 'locked' : '', disabled: locked, onclick: () => { closeModal(); go({ seed: freshSeed(), world: i }); } }, el('b', { textContent: w.name }), el('span', { textContent: locked ? `Opens at ${need.toLocaleString()} points` : w.twist })); e.style.backgroundImage = `linear-gradient(#06243a00 30%,#06243acc),${swatch(i)}`; return e;
  })), el('button', { id: 'w-no', textContent: 'Not now', onclick: closeModal }));
}

/* ---------- leaderboards ---------- */

let tab = 'day', period = 'today', asked = 0;
function openBoards(which, when) {
  if (which) { tab = which; period = when; }
  const pick = el('div', { className: 'period', role: 'tablist' }), tabs = el('div', { className: 'tabs', role: 'tablist' }), blurb = el('p', { className: 'small' }), list = el('ol', { className: 'list ranks' }), note = el('p', { className: 'small', id: 'b-note' }), nick = el('input', { id: 'nick', maxLength: 14, placeholder: 'Your name on the boards', autocomplete: 'off', value: save.rec.nick }), day = today();
  const who = el('button', { id: 'rename', onclick: () => { who.hidden = true; nick.hidden = false; nick.focus(); } }), named = () => { const n = save.rec.nick; who.textContent = `Playing as ${n}. Change`; who.hidden = !n; nick.hidden = !!n; };
  let saving = false; // hiding the box makes it lose focus, which would land back here
  const saveNick = () => {
    if (saving) return; saving = true; const n = B.cleanNick(nick.value), changed = n !== save.rec.nick; nick.value = n;
    if (changed) { save.rec.nick = n; store(); const w = n ? share() : B.remove(); if (w) w.then(draw); else draw(); } named(); saving = false;
  };
  nick.onblur = saveNick; nick.onkeydown = e => { if (e.key === 'Enter') nick.blur(); }; // must not return false, or the key is swallowed
  const choices = () => B.boardsFor(period), board = () => choices().find(b => b.id === tab) || choices().find(b => b.id === 'points');
  const line = (rank, r, mine) => el('li', { className: `${mine ? 'me ' : ''}${rank <= 3 ? 'top' + rank : ''}` }, el('em', { textContent: rank }), el('span', {}, r.nick, ...flair(r.flair), ...(r.extra ? [el('small', { textContent: r.extra })] : [])), el('b', { textContent: (board().scale ? (r.value / board().scale).toLocaleString(undefined, { maximumFractionDigits: 1 }) : r.value.toLocaleString()) + (board().id === 'course' ? chalUnit(daily()) : board().unit) }));
  const own = () => { const r = save.rec, b = board(); return { id: B.myId(), nick: r.nick || 'You', flair: worn1(), value: period === 'today' && r.dayId !== day ? 0 : r[B.fieldOf(b, period)] || 0, extra: B.buildOf(b, period, r) }; };
  const toggle = (box, items, on, set) => box.replaceChildren(...items.map(([id, name, key]) => { const e = el('button', { id, role: 'tab', textContent: name, onclick: () => { set(key); A.sfx.tick(); draw(); } }); e.setAttribute('aria-selected', key === on); return e; }));
  const stats = el('div', { className: 'statbox', hidden: true });
  async function draw() {
    const mine = ++asked, me2 = period === 'mine'; toggle(pick, [['per-today', 'Today', 'today'], ['per-all', 'All time', 'all'], ['per-mine', 'My stats', 'mine']], period, k => (period = k)); for (const q of [tabs, blurb, list, note]) q.hidden = me2; stats.hidden = !me2; if (me2) who.hidden = nick.hidden = true; else if (who.hidden && nick.hidden) named(); if (me2) { stats.replaceChildren(myStats()); return; }
    const b = board(), me1 = own(), none = period === 'today' ? 'No scores yet today. The top spot is free.' : 'Nobody’s on this one yet.';
    toggle(tabs, choices().map(x => ['tab-' + x.id, x.name, x.id]), b.id, k => (tab = k));
    blurb.textContent = (b.id === 'day' || b.id === 'long' ? `${b.id === 'day' ? 'Best round' : 'Longest single flight'} on today’s map. A new one every day.` : b.id === 'course' ? `${dailyText(daily())} in ${S.WORLDS[daily().world].name}. A new challenge every day.` : b.blurb) + (period === 'today' ? ' Starts fresh at midnight.' : '');
    const alone = msg => { list.replaceChildren(...(me1.value ? [line('–', me1, true)] : [])); note.textContent = msg; };
    alone(me1.value ? '' : 'Loading…');
    if (B.status() === 'waiting') { note.textContent = 'Connecting to the boards…'; setTimeout(() => mine === asked && !$('modal').hidden && draw(), 1500); return; }
    let rows = null; try { rows = await B.top(b, period, day); } catch { if (mine === asked) alone('Couldn’t reach the boards just now. Your own records are safe on this phone.'); return; }
    if (mine !== asked) return;
    if (!rows) return alone(SITE ? 'Shared boards are coming soon. For now, these are your own records.' : 'Shared boards aren’t available here, so these are your own records.');
    const at = rows.findIndex(r => r.id === B.myId()); list.replaceChildren(...rows.slice(0, 20).map((r, i) => line(i + 1, r, i === at)), ...(at < 0 && me1.value ? [line('–', me1, true)] : at >= 20 ? [line(at + 1, rows[at], true)] : []));
    note.textContent = B.problem() === 'name' ? 'That name can’t go on the boards. Try another one.' : B.status() === 'readonly' ? 'You can see the boards, but this account can’t post to them.' : !save.rec.nick ? 'Add a name to put your scores on the boards. Others who play will see it.' : rows.length || me1.value ? '' : none;
  }
  modal(el('h2', { textContent: 'Leader Boards' }), who, nick, pick, tabs, blurb, list, note, stats, el('button', { id: 'b-ok', className: 'big', textContent: 'Done', onclick: () => { closeModal(); saveNick(); } })); named(); draw();
}
// Progress follows you between phones: always keep the better of the two.
const num = v => (Number.isFinite(v) ? v : 0), isMap = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
function mergeProgress(d) { // returns [this phone learned something, this phone knew something]
  let better = false, mine = false; const planes = isMap(d.planes), levels = isMap(d.levels), peaks = isMap(d.peaks);
  for (const [k, v] of Object.entries(levels)) if (/^[0-7]-[0-9]$/.test(k) && v >= 1 && v <= 3 && !(save.levels[k] >= v)) { save.levels[k] = Math.floor(v); better = true; }
  for (const k in peaks) if (/^[0-7]-[0-6]$/.test(k) && !save.peaks[k]) { save.peaks[k] = 1; better = true; }
  for (const k in save.peaks) if (!peaks[k]) mine = true;
  for (const k in save.levels) if (!(levels[k] >= save.levels[k])) mine = true;
  if (G.mergeStats(save.stats, d.stats)) better = true; if (JSON.stringify(isMap(d.stats)) !== JSON.stringify(save.stats)) mine = true;
  for (const [k, v] of Object.entries(isMap(d.badges))) if (G.known(k) && Number.isFinite(v) && !save.badges[k]) { save.badges[k] = v; better = true; } for (const k in save.badges) if (!isMap(d.badges)[k]) mine = true;
  save.rec.stars = Object.values(save.levels).reduce((a, b) => a + b, 0);
  for (let w = 0; w < 8; w++) for (let k = 0; k < 7; k++) { const key = `${w}-${k}`, a = save.planes[key], b = planes[key]; if (okPlane(b) && !(okPlane(a) && a.d >= b.d)) { save.planes[key] = b; (save.reached ||= {})[key] = 1; better = true; } else if (okPlane(a) && !(okPlane(b) && b.d >= a.d)) mine = true; }
  const a = save.roam, b = isMap(d.roam), had = JSON.stringify(a); for (const k in isMap(b.log)) if (Ro.ALL_FINDS[k]) a.log[k] ||= 1; a.own = [...new Set([...a.own, ...(Array.isArray(b.own) ? b.own : [])])].filter(k => Ro.ENGINES[k]); a.scrap = Math.max(a.scrap, Math.min(1e6, num(b.scrap))); if (a.engine === 'prop' && a.own.includes(b.engine)) a.engine = b.engine; a.best = Math.max(a.best, num(b.best)); if (JSON.stringify(a) !== had) better = true; if (JSON.stringify(b) !== JSON.stringify(a)) mine = true;
  award(); return [better, mine];
}
function mergeRec(c) {
  const r = save.rec, parts = b => (Array.isArray(b) ? b.filter(m => S.MATERIALS[m]).slice(0, 3) : []);
  if (num(c.far) > r.far) { r.far = num(c.far); r.farBuild = parts(c.farBuild); }
  if (c.career !== undefined) r.owned = [...new Set([...r.owned, ...(Array.isArray(c.owned) ? c.owned.filter(k => typeof k === 'string').slice(0, 80) : S.earlierUnlocks(num(c.career)))])];
  for (const k of ['points', 'haul', 'finds', 'bulls', 'skips', 'career']) r[k] = Math.max(r[k], num(c[k]));
  if (num(c.dayId) > r.dayId) Object.assign(r, blankDay(), { dayId: c.dayId });
  if (c.dayId === r.dayId) {
    if (num(c.tFar) > r.tFar) r.tFarBuild = parts(c.tFarBuild);
    for (const k of ['day', 'tLong', 'tChal', 'tHaul', 'tPoints', 'tFar', 'tBulls', 'tSkips', 'tStars']) r[k] = Math.max(r[k], num(c[k])); r.tPoints = Math.max(r.tPoints, r.day);
  }
  if (!r.nick) r.nick = B.cleanNick(c.nick); if (!r.flair && G.badge(c.flair)) r.flair = c.flair; award();
}
B.connect().then(cloud => {
  if (!cloud) return;
  B.readPlanes().then(d => { if (!d) return; const [better, mine] = mergeProgress(d); if (better) { store(); if (course) parkPlanes(); if (screen === 'title') drawTitle(); } if (mine) sync(); });
  mergeRec(cloud); store(); share(); if (screen === 'title') drawTitle(); if (screen === 'shop') drawShop();
});

/* ---------- moving to another phone, or from Claude to the website ---------- */

const SAVE_TAG = 'SCRAPWING-SAVE.', KEY_TAG = 'SCRAPWING-KEY-';
const packed = () => SAVE_TAG + btoa(unescape(encodeURIComponent(JSON.stringify({ rec: save.rec, levels: save.levels, peaks: save.peaks, planes: save.planes, badges: save.badges, stats: save.stats, roam: save.roam, pilot: save.pilot, trail: save.trail })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function unpack(text) {
  const t = String(text), m = /SCRAPWING-SAVE\.([\w\s-]+)/.exec(t); if (!m) return null;
  try { const o = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/'))))); return o && isMap(o.rec) === o.rec ? o : null; } catch { return null; }
}
function openMove() {
  const mine = B.onSite && B.myKey() ? KEY_TAG + B.myKey() : packed(), box = el('textarea', { id: 'movein', placeholder: 'Paste your code here', spellcheck: false }), note = el('p', { className: 'small', id: 'mv-note' }), out = el('textarea', { id: 'moveout', readOnly: true, hidden: true, value: mine });
  const copy = el('button', { id: 'mv-copy', className: 'big', textContent: 'Copy my code', onclick: async () => { try { await navigator.clipboard.writeText(mine); copy.textContent = 'Copied'; } catch { out.hidden = false; out.select(); copy.textContent = 'Select and copy the text below'; } } });
  const load = () => {
    const key = /SCRAPWING-KEY-([A-Za-z0-9 -]+)/.exec(box.value), data = unpack(box.value);
    if (key && B.onSite && B.useKey(key[1])) { store(); note.textContent = 'Loading your progress…'; setTimeout(() => location.reload(), 300); return; }
    if (!data) { note.textContent = 'That doesn’t look like one of our codes. Copy the whole thing and try again.'; return; }
    mergeRec(data.rec); mergeProgress(data); if (open('pilot', data.pilot)) save.pilot = data.pilot; if (open('trail', data.trail)) save.trail = data.trail; store(); share(); sync(); closeModal(); openTitle(); shout('Welcome back!');
  };
  modal(el('h2', { textContent: 'Move my progress' }), el('p', { textContent: B.onSite ? 'This private code is your player. Use it on another phone to carry on there. Don’t share it.' : 'Copy your progress, then paste it into the game on another phone or on the website.' }), copy, out, el('p', { className: 'small', textContent: 'Got a code from somewhere else? Nothing you already have here is lost.' }), box, note, el('button', { id: 'mv-in', textContent: 'Bring it in', onclick: load }), el('button', { id: 'mv-no', textContent: 'Close', onclick: closeModal }));
}

const mouse = () => lastType === 'mouse';
const HELP = () => [
  ['Flying', [mouse() ? 'Pull back from the slingshot with the mouse and let go. Then just move the mouse to steer, or use the arrow keys.' : 'Drag down from the slingshot and let go. Then drag anywhere to steer, or turn on tilt.', 'Want it to feel like a real plane? Pilot mode, in the menu, flips up and down, left and right, or both.', 'You steer until the line runs out. Cut it early and you fly further.', `After it snaps you get one dive: ${mouse() ? 'click, or press Space' : 'tap, or press Dive'}. Drag to look around.`]],
  ['Scoring', ['Red centre 100, yellow 75, white 50, outer red 25, anywhere else dry 10. The dark dot shows the spot that counted.', 'In a full round you get eight gliders and six islands. Only your best landing on each island counts.', `Hit all six red centres and each spare glider is worth 100. Perfect is ${S.PERFECT}.`]],
  ['Extras', ['Balloons: red is speed, green is lift, blue is a fresh line, gold is 100 points. Birds are 20.', 'Reach an island on the horizon and your best plane stays there. Land on its mountaintop to win a special plane.', `In Free Fly, ${mouse() ? 'hold the mouse button to boost and double-click to roll' : 'hold Boost to go faster and double-tap to roll'}. The radar has hunches about secrets.`]],
];
// Everyone can see what is counted, and say no.
function countNote() {
  if (!Count.able()) return []; const b = el('button', { id: 'how-count' }), p = el('p', { className: 'small' }), draw = () => { p.textContent = Count.counting() ? 'To make the game better, we count visits, play time and which games get played. No names, and nothing that says who you are.' : 'This phone isn’t being counted.'; b.textContent = Count.counting() ? 'Don’t count me' : 'Count me again'; };
  b.onclick = () => { A.sfx.tick(); Count.set(!Count.counting(), save.thrown > 0); draw(); }; draw(); return [el('h3', { textContent: 'Privacy' }), p, b];
}
function openHow(back) { modal(el('h2', { textContent: 'How to play' }), el('div', { className: 'bscroll how' }, ...HELP().flatMap(([t, L]) => [el('h3', { textContent: t }), el('ul', {}, ...L.map(q => el('li', { textContent: q })))]), ...countNote()), el('div', { className: 'pair' }, el('button', { id: 'how-tut', textContent: 'Show me the tutorial', onclick: () => { if (F) openTitle(); startTutorial(); } }), el('button', { id: 'how-ok', className: 'big', textContent: 'Got it', onclick: back }))); }
const tiltText = () => (save.tilt ? 'Tilt: on' : 'Tilt: off');
const tiltLabels = () => { for (const id of ['m-tilt', 'aimtilt']) if ($(id)) $(id).textContent = tiltText(); };
// Runs straight from the tap, with nothing in between, or iPhones say no.
function toggleTilt() {
  if (save.tilt && Look.working()) { save.tilt = false; Look.stop(); store(); tiltLabels(); openTilt(); return; }
  const asked = Look.ask(); openTilt('Asking your phone…');
  asked.then(ok => { save.tilt = ok; store(); tiltLabels(); if (ok) Look.recentre(); if (!$('modal').hidden && $('t-dot')) openTilt(); });
}
const tiltNow = () => { const t = save.tilt ? Look.tilt() : null; return t && save.flip ? { x: -t.x, y: t.y } : t; };
let dotRun = 0;
function openTilt(msg) { // shows the phone's own movement, so you can see whether it works
  const on = save.tilt && Look.working(), r = Look.report(), dot = el('i'), pad = el('div', { id: 't-dot', className: on ? 'on' : '' }, dot), info = el('p', { className: 'small', id: 't-info' }), run = ++dotRun;
  modal(el('h2', { textContent: 'Tilt to fly' }), el('p', { textContent: msg || (on ? 'Lean your phone and the dot should follow. After launch that steers you. Once the line snaps, tilting only looks around.' : 'Lean your phone to steer after launch. Once the line snaps, tilting looks around instead.') }), pad,
    el('p', { className: 'small', id: 't-why', textContent: msg || on || !r.answer ? '' : Look.why() }), ...(on ? [el('button', { id: 't-flip', textContent: save.flip ? 'Looking around: swapped' : 'Swap left and right when looking', onclick: () => { save.flip = !save.flip; store(); openTilt(); } })] : []),
    el('button', { id: 't-on', className: on ? '' : 'big', textContent: on ? 'Turn tilt off' : 'Turn tilt on', onclick: toggleTilt }), info, el('button', { id: 't-done', className: on ? 'big' : '', textContent: on ? 'Looks good' : 'Close', onclick: () => { closeModal(); Look.recentre(); } }));
  for (const id of ['t-on']) $(id).dataset.realtap = 1; if (on) Look.recentre();
  const tick = () => { if (run !== dotRun || $('modal').hidden || !pad.isConnected) return; const t = save.tilt ? Look.steer() : null, q = Look.report(); if (t) dot.style.transform = `translate(${t.x * 52}px,${-t.y * 52}px)`; info.textContent = q.answer ? `Phone says: ${q.answer}. Readings: ${q.count}${q.source ? ` (${q.source})` : ''}.` : ''; requestAnimationFrame(tick); }; tick();
}
const touchy = navigator.maxTouchPoints > 0; // tilt is no use on a laptop
const pilotText = () => `Pilot mode: ${inverted() || mirrored() ? 'on' : 'off'}`;
function openPilot(back) {
  const row = (k, name, on, off, is) => { const draw = () => { b.setAttribute('aria-checked', is()); b.replaceChildren(el('b', { textContent: `${name}: ${is() ? 'on' : 'off'}` }), el('small', { textContent: is() ? on : off })); }, b = el('button', { id: 'p-' + k, className: 'switch', role: 'switch', onclick: () => { save[k] = !is(); hover = null; input.x = input.y = 0; store(); A.sfx.tick(); draw(); } }); b.setAttribute('role', 'switch'); draw(); return b; };
  modal(el('h2', { textContent: 'Pilot mode' }), el('p', { textContent: 'Steer like you’re holding the stick of a real plane. Turn on either one, or both.' }), row('invert', 'Up and down', 'Pull down to climb, push up to dive.', 'Drag up to climb, drag down to dive.', inverted), row('mirror', 'Left and right', 'Pull left to go right, pull right to go left.', 'Drag left to go left, drag right to go right.', mirrored), el('button', { id: 'p-ok', className: 'big', textContent: 'Done', onclick: back }));
}
const pilotButton = (id, back) => el('button', { id: id + '-pilot', textContent: pilotText(), onclick: () => openPilot(back) });
const tipsText = () => (tips() ? 'Flying tips: on' : 'Flying tips: off'), tipsButton = id => el('button', { id, textContent: tipsText(), onclick: e => { setTips(!tips()); e.target.textContent = tipsText(); } });
const soundButton = id => el('button', { id, textContent: save.mute ? 'Sound on' : 'Sound off', onclick: e => { save.mute = !save.mute; A.mute(save.mute); store(); e.target.textContent = save.mute ? 'Sound on' : 'Sound off'; } });
function openMenu() {
  modal(el('h2', { textContent: 'Paused' }), el('button', { id: 'm-go', className: 'big', textContent: 'Back to it', onclick: closeModal }),
    el('div', { className: 'pair' }, el('button', { id: 'm-how', textContent: 'How to play', onclick: () => openHow(openMenu) }), soundButton('m-mute'), pilotButton('m', openMenu), tipsButton('m-tips'), ...(touchy ? [el('button', { id: 'm-tilt', textContent: tiltText(), onclick: () => openTilt() })] : []), ...menuBell(), el('button', { id: 'm-move', textContent: 'Move my progress', onclick: openMove }), el('button', { id: 'm-quit', textContent: 'Main menu', onclick: () => { closeModal(); openTitle(); } })),
    ...(R?.online && !R.party.over ? [el('button', { id: 'm-leave', textContent: 'Leave this game for good', onclick: () => { B.party(`/${R.online.code}/leave`, {}).catch(() => {}); save.round = null; store(); R.party.over = true; closeModal(); openTitle(); } })] : []));
}
function openParty(game) {
  let n = clamp(save.names.length || 2, 2, 4); const box = el('div', { style: 'display:grid;gap:8px;width:100%' });
  const draw = () => box.replaceChildren(...Array.from({ length: n }, (_, i) => el('input', { id: 'name-' + i, maxLength: 12, placeholder: `Player ${i + 1}`, value: save.names[i] || '', autocomplete: 'off', oninput: e => (save.names[i] = e.target.value) })));
  const more = el('button', { id: 'p-more', textContent: 'Add player', onclick: () => { n = Math.min(4, n + 1); draw(); } }), less = el('button', { id: 'p-less', textContent: 'Remove', onclick: () => { n = Math.max(2, n - 1); draw(); } });
  draw(); modal(el('h2', { textContent: 'Who’s flying?' }), el('p', { textContent: game ? `${P.GAMES[game].name}: pass the phone when it’s someone else’s go.` : 'Take turns, one throw each, on a brand new course.' }), box, el('div', { className: 'row' }, less, more), el('button', { id: 'p-go', className: 'big', textContent: 'Pick a world', onclick: () => { save.names = Array.from({ length: n }, (_, i) => (save.names[i] || '').trim()); store(); closeModal(); const names = save.names.map((x, i) => x || `Player ${i + 1}`); openWorlds(at => game ? startParty(P.newGame({ game, word, len: len[game], names, ...at })) : startRound(at, names)); } }));
}
function openCode() {
  const inp = el('input', { id: 'codein', placeholder: 'ABCDE or WING-…', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false }), err = el('p', { className: 'err' }); inp.oninput = () => (err.textContent = '');
  const go = () => { const pc = /^\s*([A-Za-z]{5})\s*$/.exec(inp.value) || /[?&]party=([A-Za-z]{5})/.exec(inp.value); if (pc && B.onSite) return joinParty(pc[1].toUpperCase()); const c = S.readCode(inp.value); if (!c) { err.textContent = 'That code doesn’t look right. Paste the whole message your friend sent.'; return; } closeModal(); startRound(c, ['You'], c); };
  inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  modal(el('h2', { textContent: 'Enter a code' }), el('p', { textContent: 'Five letters joins a party game. A longer code is a challenge: same islands, same wind.' }), inp, err, el('button', { id: 'c-go', className: 'big', textContent: 'Let’s go', onclick: go }), el('button', { id: 'c-no', textContent: 'Not now', onclick: closeModal }));
}

/* ---------- party games ---------- */

const COLOURS = ['#ef3e2c', '#1c86e0', '#ffb400', '#2fae62', '#9a5be0', '#ff6fac'];
const len = Object.fromEntries(Object.entries(P.LENGTHS).map(([k, L]) => [k, L.std])); let word = P.WORDS[0], waiting = 0, sending = null, lastE = 0; // lastE: the newest event this phone has told its player about
const placeName = (i, f) => course.islands[i]?.name || course.far[f]?.name || 'the island';
const standing = p => { const g = R.party, q = g.players[p]; return g.game === 'horse' ? g.word.slice(0, q.letters) || '–' : g.game === 'closest' ? `${q.score}` : g.game === 'grab' ? `${g.owners.filter(o => o?.p === p).length}` : '♥'.repeat(q.lives) || '–'; };
const chips = () => el('div', { className: 'chips' }, ...R.party.players.map((q, i) => { const g = R.party, c = el('span', { className: `${q.out ? 'out ' : ''}${(R.online ? P.may(g).includes(i) : P.may(g)[0] === i) ? 'now' : ''}` }, el('i'), q.name, el('b', { textContent: q.out ? 'out' : standing(i) })); c.firstChild.style.background = COLOURS[i]; return c; }));
const told = (from = lastE) => R.party.events.filter(e => e.id > from).map(e => P.tell(R.party, e, placeName));
function partyText() {
  const g = R.party, s = g.shot, who = me().name;
  if (g.game === 'horse') return s ? [`Match it, ${who}`, s.f >= 0 ? `Land ${s.peak ? 'on the mountaintop of' : 'anywhere on'} ${placeName(-1, s.f)}.` : s.ring >= 25 ? `${s.ring === 100 ? 'Hit the red centre' : `${P.RINGS[s.ring][0].toUpperCase()}${P.RINGS[s.ring].slice(1)} or better`} on ${placeName(s.i)}.` : `Land in the gold circle on ${placeName(s.i)}, within 15 ft of the shot.`] : [`Set a shot, ${who}`, `Land anywhere dry and the others have to match it.${g.used.length ? ` Already used: ${g.used.map(k => placeName(k[0] === 'i' ? +k[1] : -1, k[0] === 'f' ? +k[1] : -1)).join(', ')}.` : ''}`];
  if (g.game === 'closest') return [`${who}: closest to ${placeName(P.targetOf(g))}`, g.lead ? `Beat ${g.players[g.lead.p].name}’s ${Math.round(g.lead.to * P.FEET).toLocaleString()} ft.` : g.len ? `Round ${g.n + 1} of ${g.len}. Nearest gets the point.` : `Round ${g.n + 1}. First to ${P.TO_WIN} wins.`];
  if (g.game === 'grab') return [`Grab an island, ${who}`, `Throw ${g.n + 1} of ${g.len || P.GRAB_ROUNDS}. Take a free one, or beat the ring to steal one.`];
  const f = Object.values(g.thrown); return [`Fly far, ${who}`, f.length ? `Shortest so far: ${Math.round(Math.min(...f)).toLocaleString()} m. Shortest loses a life.` : 'The shortest flight loses a life.'];
}
function partyMarks() { // what to aim at: the gold circle, the path the shot flew, or the ring it hit
  const g = R.party, s = g.shot; world.spot(null); world.trace(null);
  if (s) { world.trace(s.path); if (s.i >= 0 && s.ring >= 25) world.mark(s.i, s.d, s.u, s.w); else if (s.i >= 0) world.spot({ ...s, r: P.NEAR }); }
  else if (g.lead) world.spot({ i: -1, x: g.lead.x, z: g.lead.z, r: 1.2 });
}
const partyBeam = i => { const g = R.party; return g.game === 'horse' ? (g.shot ? g.shot.i === i : !g.used.includes('i' + i)) : g.game === 'closest' ? P.targetOf(g) === i : g.game === 'grab' ? !P.locked(g.owners[i]) : false; };
// The running score, and in Island Grab every island in its owner's colour.
function scoreboard() {
  const g = R?.party, b = $('pboard'); b.hidden = !g; if (!g) return; const next = R.online ? P.may(g) : P.may(g).slice(0, 1), top = { closest: `Round ${g.n + 1}${g.len ? ` of ${g.len}` : ''}`, grab: `Throw ${Math.min(g.n + 1, g.len || P.GRAB_ROUNDS)} of ${g.len || P.GRAB_ROUNDS}`, knockout: `Round ${g.n + 1}` }[g.game];
  b.replaceChildren(...(top && !g.over ? [el('small', { textContent: top })] : []), ...g.players.map((q, i) => { const locks = g.owners.filter(o => o?.p === i && P.locked(o)).length, d = el('div', { className: `${next.includes(i) ? 'now ' : ''}${q.out ? 'out' : ''}` }, el('i'), el('span', { textContent: q.name }), ...flair(R.online ? q.flair : '', 'tiny'), el('b', { textContent: q.out ? 'out' : standing(i) }), ...(locks ? [el('em', { textContent: locks, title: `${locks} locked`, ariaLabel: `${locks} locked` })] : [])); d.style.setProperty('--c', COLOURS[i]); return d; }));
  b.style.marginTop = ''; const under = $('menu').getBoundingClientRect().bottom + 8 - b.getBoundingClientRect().top; if (under > 0) b.style.marginTop = `${Math.ceil(under) + 9}px`; // clear of the menu button
  if (g.game === 'grab') g.owners.forEach((o, i) => world.own(i, o ? COLOURS[o.p] : null, P.locked(o)));
}
function seat(g, online) { // puts this game's players around the table, keeping each one's own glider and pilot
  const old = R?.party ? R.players : [], crew = [save.pilot, ...Object.keys(S.PILOTS).filter(k => k !== save.pilot && open('pilot', k))];
  R = { seed: g.seed, world: g.world, classic: false, rival: null, party: g, online, players: g.players.map((q, i) => { const own = old[i]?.own || { ...myBuild() }; return { name: q.name, card: old[i]?.card || S.newCard(1e9), own, build: own, pilot: online ? (i === online.you ? save.pilot : Object.keys(S.PILOTS)[(i + 1) % 12]) : crew[i % crew.length] }; }) };
}
function startParty(g, online = null) { stopWaiting(); R = null; setCourse(g); clearWrecks(); seat(g, online); lastE = online ? g.e : 0; sending = null; turn = online ? online.you : P.may(g)[0]; partyGo(); }
// The next screen: your throw, waiting for someone else, or the end.
function partyGo() {
  const g = R.party; if (g.over) return partyDone(); const can = P.may(g); if (R.online && !can.includes(R.online.you)) return openWait(); stopWaiting(); turn = R.online ? R.online.you : can[0]; lastE = g.e;
  const p = me(), kit = P.kitOf(g), s = g.shot, T = g.game === 'closest' ? P.targetOf(g) : s?.i ?? -1; p.build = kit ? { nose: kit[0], wings: kit[1], tail: kit[2] } : p.own; yaw = T >= 0 ? course.islands[T].a : s?.f >= 0 ? course.far[s.f].a : g.game === 'knockout' ? 0 : course.islands[0].a; keep();
  openAim(true);
}
function partySettle(r, flown, news) {
  const g = R.party, I = course.islands[r.island], T = course.islands[P.targetOf(g)], [mu, mw] = I?.T.move ? I.T.move(sim.t) : [0, 0], [u, w] = I ? S.toLocal(I, sim.x, sim.z) : [0, 0], [tx, tz] = T ? S.targetCentre(T, sim.t) : [0, 0], step = Math.max(1, Math.ceil(path.length / 150));
  const t = P.cleanThrow({ i: r.island, f: r.far ?? -1, ring: r.points, d: r.dist, u: u - mu, w: w - mw, x: sim.x, z: sim.z, to: T ? Math.hypot(sim.x - tx, sim.z - tz) : 0, flown, peak: !!r.peak, build: S.SLOTS.map(k => me().build[k]), path: path.filter((_, i) => i % step === 0).map(q => [q.x, q.y, q.z]) }), stamp = P.stamp(g), from = g.e;
  const next = structuredClone(g); P.throwOne(next, turn, t); R.party = next; const won = next.events.filter(e => e.id > from).map(e => e.k); // shown at once; the service has the last word when playing online
  $('rhead').textContent = won.includes('win') ? 'That’s the game!' : won.includes('letter') ? `${next.word.slice(0, next.players[turn].letters)}!` : won.includes('match') ? 'Matched it!' : won.includes('set') ? 'Match that!' : won.includes('claim') ? (r.points === 100 ? 'Locked!' : 'Yours!') : won.includes('nope') ? 'No shot!' : g.game === 'closest' && next.lead?.p === turn ? 'In the lead!' : $('rhead').textContent.replace(/^\+\d+ /, '');
  $('rtext').textContent = told(from).join(' '); lastE = next.e; $('rbuild').hidden = true;
  const can = P.may(next); $('rnext').textContent = next.over ? 'See who won' : R.online ? 'Next' : can[0] === turn ? 'Throw again' : `Pass to ${next.players[can[0]].name}`; keep(); hud();
  if (R.online) sending = sendThrow(R.online.code, { throw: t, stamp });
}
async function sendThrow(code, body) {
  for (let k = 0; k < 5; k++) { try { const v = await B.party(`/${code}/throw`, body); return v; } catch (e) { if (e?.code === 'late') { try { return await B.party('/' + code); } catch {} } } await new Promise(q => setTimeout(q, 1200 * (k + 1))); } return null;
}
const stopWaiting = () => { waiting++; };
const takeIn = v => { if (R?.online?.code !== v.code || !v.game) return; const fresh = v.seq !== R.online.seq; R.online = { ...R.online, seq: v.seq, you: v.you }; if (fresh) { const b = R.players; R.party = v.game; R.players = b; } keep(); return fresh; };
// Someone else's go. Looks for news every few seconds, only while this screen is showing.
async function openWait() {
  const run = ++waiting, code = R.online.code; turn = R.online.you; show('wait'); $('rchip').hidden = $('rbuild').hidden = true; const ok = () => run === waiting && screen === 'wait' && R?.online?.code === code; let idle = 0;
  const draw = () => {
    const g = R.party, can = P.may(g), mine = can.includes(R.online.you), names = can.map(i => g.players[i].name), lines = told().slice(-4); hud(); partyMarks();
    $('rhead').textContent = g.over ? 'That’s the game!' : mine ? 'Your turn!' : g.players[R.online.you].out ? 'You’re out!' : `${names.length > 1 ? 'Others are' : `${names[0]} is`} up`; $('rtext').textContent = lines.join(' ') || (g.shot || g.game !== 'horse' ? 'Waiting for their throw.' : 'Waiting for them to set a shot.');
    $('rnews').replaceChildren(...(!mine && !g.over ? bell('w-bell') : []), ...(idle > 600 && !mine && !g.over ? [el('button', { id: 'w-drop', textContent: `Carry on without ${names.join(' and ')}`, onclick: async () => { try { takeIn(await B.party(`/${code}/drop`, {})); } catch {} if (ok()) draw(); } })] : [])); $('rnext').hidden = !mine && !g.over; $('rnext').textContent = g.over ? 'See who won' : 'Take your throw';
    return mine || g.over;
  };
  if (sending) { $('rhead').textContent = 'Sending…'; $('rtext').textContent = ''; $('rnews').replaceChildren(); $('rnext').hidden = true; const v = await sending; if (!ok()) return; if (!v) { $('rhead').textContent = 'No connection'; $('rtext').textContent = 'Your throw hasn’t been sent. Check your signal, then try again.'; $('rnext').hidden = false; $('rnext').textContent = 'Try again'; sending = null; R.online.seq = -1; return void refresh(code); } sending = null; R.online.seq = -1; takeIn(v); }
  let ready = draw(); while (ok() && !ready) {
    await new Promise(q => setTimeout(q, 2500)); if (!ok()) return; if (document.hidden) continue; try { const v = await B.party('/' + code); if (!ok()) return; idle = v.idle; const fresh = takeIn(v); if (fresh || idle > 600) { ready = draw(); if (ready) { A.sfx.ring(); try { navigator.vibrate?.([60, 60, 60]); } catch {} } } } catch (e) { if (e?.code === 'gone' && ok()) { save.round = null; store(); openTitle(); return; } }
  }
}
async function refresh(code) { try { const v = await B.party('/' + code); if (R?.online?.code === code) takeIn(v); } catch {} }
// Who came where, and what happened in every round.
function partyResults(g) {
  const rows = g.rounds || [], N = g.players.length, all = p => rows.map(q => q.v?.[p]).filter(v => v !== undefined), nums = p => all(p).filter(Number.isFinite), wins = p => rows.filter(q => q.win === p).length, sum = L => L.reduce((a, b) => a + b, 0), sc = P.grabScores(g), plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
  const line = p => { const L = nums(p), q = g.players[p]; if (g.game === 'knockout') return L.length ? `${plural(wins(p), 'round')} won, longest ${Math.max(...L).toLocaleString()} m` : ''; if (g.game === 'closest') return L.length ? `Closest ${Math.min(...L).toLocaleString()} ft, average ${Math.round(sum(L) / L.length).toLocaleString()} ft` : ''; if (g.game === 'grab') return `${plural(q.claims || 0, 'claim')}, ${plural(q.steals || 0, 'steal')}`; const m = all(p); return `${plural(rows.filter(r => r.set === p && (r.i >= 0 || r.f >= 0)).length, 'shot')} set, ${m.filter(v => v === 'ok').length} of ${m.length} matched`; };
  const rank = p => (g.winners.includes(p) ? 1e9 : 0) + (g.players[p].left ? -1e8 : 0) + (g.game === 'closest' ? g.players[p].score * 1e4 - (g.players[p].off || 0) : g.game === 'grab' ? sc[p] * 1e4 : g.game === 'horse' ? -g.players[p].letters * 1e4 + all(p).length : all(p).length * 1e4 + sum(nums(p)) / 1e3), order = g.players.map((_, p) => p).sort((a, b) => rank(b) - rank(a));
  const score = p => ({ closest: () => plural(g.players[p].score, 'point'), grab: () => plural(g.owners.filter(o => o?.p === p).length, 'island'), horse: () => standing(p) === '–' ? 'No letters' : standing(p), knockout: () => (g.players[p].lives > 0 ? '♥'.repeat(g.players[p].lives) : 'Out') })[g.game]();
  const out = [el('ol', { className: 'podium' }, ...order.map((p, k) => { const li = el('li', { className: g.winners.includes(p) ? 'best' : '' }, portrait2(R.players[p].pilot), el('div', {}, el('b', {}, g.players[p].name, ...flair(R.online ? g.players[p].flair : '')), el('small', { textContent: g.players[p].left ? 'Left the game' : line(p) })), el('strong', { textContent: score(p) })); li.style.setProperty('--c', COLOURS[p]); li.dataset.place = ordinal(k + 1); return li; }))];
  if (g.game === 'grab') { out.push(el('h3', { textContent: 'The final map' }), el('div', { className: 'isles' }, ...g.owners.map((o, i) => { const d = el('div', {}, el('b', { textContent: placeName(i, -1) }), el('span', { textContent: o ? g.players[o.p].name : 'Nobody' }), el('small', { textContent: P.locked(o) ? 'red centre, locked' : o ? (P.RINGS[o.ring] || 'outside the rings') : 'unclaimed' })); if (o) d.style.setProperty('--c', COLOURS[o.p]); else d.className = 'none'; return d; }))); return out; }
  if (!rows.length) return out; const cols = g.players.map((_, p) => p), t = el('table', { className: 'rounds' + (N > 3 ? ' tight' : '') }), head = el('tr', {}, el('th', { textContent: g.game === 'horse' ? 'Shot' : 'Round' }), ...cols.map(p => { const h = el('th', { textContent: g.players[p].name }); h.style.setProperty('--c', COLOURS[p]); h.className = 'who'; return h; }));
  const body = rows.map((q, i) => { const label = g.game === 'horse' ? (q.i < 0 && q.f < 0 ? 'Missed' : `${placeName(q.i, q.f)}${P.RINGS[q.ring] ? `, ${P.RINGS[q.ring]}` : ''}`) : g.game === 'closest' ? `${i + 1}. ${placeName(q.i, -1)}` : `${i + 1}`;
    return el('tr', {}, el('td', { textContent: label }), ...cols.map(p => { const v = q.v?.[p]; if (g.game === 'horse') return el('td', { className: q.set === p ? (q.i < 0 && q.f < 0 ? 'lose' : 'win') : v === 'ok' ? 'ok' : v ? 'lose' : '', textContent: q.set === p ? (q.i < 0 && q.f < 0 ? '✕' : 'Set') : v === 'ok' ? '✓' : v || '' }); return el('td', { className: q.win === p ? 'win' : q.lose === p ? 'lose' : '', textContent: v === undefined ? '' : v.toLocaleString() + (N > 3 ? '' : g.game === 'closest' ? ' ft' : ' m') }); })); });
  if (g.game === 'knockout') body.push(el('tr', { className: 'sum' }, el('td', { textContent: 'Total' }), ...cols.map(p => el('td', { textContent: sum(nums(p)).toLocaleString() + (N > 3 ? '' : ' m') }))), el('tr', { className: 'sum' }, el('td', { textContent: 'Average' }), ...cols.map(p => el('td', { textContent: nums(p).length ? Math.round(sum(nums(p)) / nums(p).length).toLocaleString() + (N > 3 ? '' : ' m') : '' })))); if (g.game === 'closest') body.push(el('tr', { className: 'sum' }, el('td', { textContent: 'Points' }), ...cols.map(p => el('td', { textContent: g.players[p].score }))));
  t.append(el('thead', {}, head), el('tbody', {}, ...body)); const key = { knockout: ['Longest', 'Lost a life'], closest: ['Closest'], horse: ['Set the shot', 'Got a letter'] }[g.game]; out.push(el('div', { className: 'tablebox' }, t), el('p', { className: 'key' }, ...key.map((k, i) => el('span', { className: i ? 'lose' : 'win', textContent: k })))); return out;
}
function partyDone() {
  stopWaiting(); const g = R.party, w = g.winners.map(i => g.players[i].name); save.round = null; store(); world.spot(null); world.trace(null);
  $('dhead').textContent = w.length === 1 ? `${w[0]} wins!` : w.length ? 'It’s a tie!' : 'Game over'; $('dtext').textContent = w.length > 1 ? `${w.join(' and ')} share it.` : `${P.GAMES[g.game].name} in ${S.WORLDS[g.world].name}.`;
  { const [first, ...rest] = partyResults(g); halves([first], rest); }
  $('copy').hidden = $('copytext').hidden = true; $('nextlv').hidden = false; $('nextlv').textContent = 'Play again'; $('nextlv').onclick = () => $('again').onclick(); $('again').hidden = true; A.sfx.perfect(); show('done'); $('done').scrollTop = 0;
}
async function resumeParty() {
  const q = save.round; setCourse(q.party); clearWrecks(); R = { ...q, players: q.players.map(p => ({ ...p })) }; turn = clamp(q.turn, 0, R.players.length - 1); sending = null; lastE = q.party.e;
  if (R.online) { openWait(); await refresh(R.online.code); if (R?.online && screen === 'wait') openWait(); } else partyGo();
}
/* Turn alerts */
// A button that offers them, or nothing when they're on or can't be had.
function bell(id) {
  const st = Alerts.state(); if (!['off', 'install'].includes(st)) return []; const b = el('button', { id, className: 'bell', textContent: 'Tell me when it’s my turn', onclick: async () => {
    if (st === 'install') return openInstall(); b.disabled = true; b.textContent = 'Asking your phone…';
    try { b.textContent = (await Alerts.turnOn()) ? 'You’ll get an alert' : 'Alerts are blocked in your phone’s settings'; } catch { b.disabled = false; b.textContent = 'That didn’t work. Try again'; } tellMenu();
  } }); b.dataset.realtap = 1; return [b];
}
const bellText = () => ({ on: 'Turn alerts: on', off: 'Turn alerts: off', blocked: 'Turn alerts: blocked', install: 'Turn alerts: off' })[Alerts.state()];
const tellMenu = () => { if ($('m-bell')) $('m-bell').textContent = bellText(); };
function menuBell() {
  if (Alerts.state() === 'none') return []; const b = el('button', { id: 'm-bell', textContent: bellText(), onclick: async () => {
    const st = Alerts.state(); if (st === 'install') return openInstall(); if (st === 'blocked') { b.textContent = 'Allow notifications in your phone’s settings'; return; }
    try { if (st === 'on') await Alerts.turnOff(); else await Alerts.turnOn(); } catch {} tellMenu();
  } }); b.dataset.realtap = 1; return [b];
}
// iPhones only give alerts to games on the Home Screen, and that copy starts empty, so progress goes along by code.
function openInstall() {
  const stay = $('modal').dataset.stay, code = KEY_TAG + B.myKey(), copy = el('button', { id: 'in-copy', textContent: 'Copy my player code', onclick: async () => { try { await navigator.clipboard.writeText(code); copy.textContent = 'Copied'; } catch { copy.replaceWith(el('textarea', { readOnly: true, value: code })); } } }); if (stay) waiting++;
  modal(el('h2', { textContent: 'Get turn alerts' }), el('p', { textContent: 'iPhones only allow alerts from games on your Home Screen. It takes a minute, once.' }), copy, el('ol', { className: 'steps' }, el('li', { textContent: 'Copy your player code with the button above, so your progress comes along.' }), el('li', { textContent: 'In Safari, tap Share, then Add to Home Screen.' }), el('li', { textContent: 'Open the game from its new icon and paste your code.' }), el('li', { textContent: 'Turn on alerts in the menu, or when you’re waiting for a turn.' })), el('button', { id: 'in-ok', className: 'big', textContent: 'Got it', onclick: closeModal }));
}
/* Choosing, inviting and joining */
// Goes to one of my online games, from an alert or the list.
async function openMine(code) { try { const v = await B.party('/' + code); if (v.you < 0) return joinParty(code); closeModal(); if (v.game) startParty(v.game, { code, you: v.you, seq: v.seq }); else openLobby(v); } catch (e) { oops(e); } }
function openGame(k) {
  const G1 = P.GAMES[k], words = el('div', { className: 'period' }), draw = () => words.replaceChildren(...P.WORDS.map(w => { const e = el('button', { id: 'w-' + w, textContent: w === P.WORDS[1] ? `${w} (quick)` : w, onclick: () => { word = w; A.sfx.tick(); draw(); } }); e.setAttribute('aria-selected', w === word); return e; })); draw();
  const L = P.LENGTHS[k], lens = el('div', { className: 'period many' }), drawL = () => L && lens.replaceChildren(...L.opts.map(n => { const e = el('button', { id: 'len-' + n, textContent: n, onclick: () => { len[k] = n; A.sfx.tick(); drawL(); } }); e.setAttribute('aria-selected', n === len[k]); return e; })); drawL();
  modal(el('h2', { textContent: G1.name }), el('ul', {}, ...G1.rules.map(t => el('li', { textContent: t }))), ...(k === 'horse' ? [words] : [el('p', { className: 'ask', textContent: P.LENGTHS[k].ask }), lens]),
    ...(B.onSite ? [el('button', { id: 'g-online', className: 'big', textContent: 'Play on separate phones', onclick: () => askName(n => { closeModal(); openWorlds(at => host(k, n, at)); }) })] : []), el('button', { id: 'g-pass', className: B.onSite ? '' : 'big', textContent: 'Pass one phone around', onclick: () => openParty(k) }), ...(B.onSite ? [] : [el('p', { className: 'small', textContent: 'To play on separate phones, use the website version.' })]), el('button', { id: 'g-no', textContent: 'Back', onclick: openFriends }));
}
function askName(go) {
  if (save.rec.nick) return go(save.rec.nick); const inp = el('input', { id: 'pname', maxLength: 14, placeholder: 'Your name', autocomplete: 'off' }), err = el('p', { className: 'err' }), ok = () => { const n = B.cleanNick(inp.value); if (!n) { err.textContent = 'Your friends need to know who you are.'; return; } save.rec.nick = n; store(); share(); go(n); };
  inp.onkeydown = e => { if (e.key === 'Enter') ok(); }; modal(el('h2', { textContent: 'What’s your name?' }), el('p', { className: 'small', textContent: 'It also goes on the leaderboards.' }), inp, err, el('button', { id: 'pn-ok', className: 'big', textContent: 'That’s me', onclick: ok }), el('button', { id: 'pn-no', textContent: 'Not now', onclick: closeModal }));
}
const TROUBLE = { gone: 'That game has finished or never existed. Check the code.', started: 'That game has already started.', full: 'That game is full.', name: 'That name isn’t allowed. Change it under Boards.', many: 'That’s a lot of games for one day. Try again tomorrow.', alone: 'You need at least one friend to start.' };
const oops = e => modal(el('h2', { textContent: 'Hmm' }), el('p', { id: 'oops', textContent: TROUBLE[e?.code] || 'Couldn’t reach the game service. Check your connection and try again.' }), el('button', { id: 'o-ok', className: 'big', textContent: 'OK', onclick: closeModal }));
async function host(game, nick, at) { try { openLobby(await B.party('', { nick, flair: worn1(), game, word, len: len[game], ...at })); } catch (e) { oops(e); } }
function joinParty(code) { askName(async nick => { try { const v = await B.party(`/${code}/join`, { nick, flair: worn1() }); if (v.game) { closeModal(); startParty(v.game, { code, you: v.you, seq: v.seq }); } else openLobby(v); } catch (e) { oops(e); } }); }
async function openLobby(v) {
  const run = ++waiting, code = v.code, boss = v.you === 0, link = `${SITE}?party=${code}`, L0 = v.lobby, list = el('ol', { className: 'list who' }), go = el('button', { id: 'lb-go', className: 'big', textContent: 'Start the game' }), note = el('p', { className: 'small', id: 'lb-note' }), text = `Play ${P.GAMES[L0.game].name} with me on Fling Around & Find Out! ${link}`;
  const inv = el('button', { id: 'lb-share', className: boss ? 'big' : '', textContent: 'Invite friends', onclick: async () => { if (navigator.share) { try { await navigator.share({ text }); Count.mark({ shares: 1 }); return; } catch (e) { if (e?.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(text); Count.mark({ shares: 1 }); inv.textContent = 'Link copied. Send it to them'; } catch { note.textContent = link; } } });
  const draw = () => { list.replaceChildren(...v.lobby.names.map((n, i) => { const li = el('li', { className: i === v.you ? 'best' : '' }, el('i'), el('span', {}, n, ...flair(v.lobby.flairs?.[i])), el('b', { textContent: i ? '' : 'host' })); li.firstChild.style.background = COLOURS[i]; return li; })); go.hidden = !boss || v.lobby.names.length < 2; note.textContent = boss ? (go.hidden ? 'Waiting for someone to join…' : 'Start when everyone’s here.') : `Waiting for ${v.lobby.names[0]} to start…`; };
  const begin1 = w => { closeModal(); startParty(w.game, { code, you: w.you, seq: w.seq }); }; go.onclick = async () => { go.disabled = true; try { const w = await B.party(`/${code}/start`, {}); if (run === waiting) begin1(w); } catch (e) { go.disabled = false; note.textContent = TROUBLE[e?.code] || 'Couldn’t start just now. Try again.'; } };
  modal(el('h2', { textContent: P.GAMES[L0.game].name }), el('p', { textContent: `${L0.game === 'horse' ? `Playing to ${L0.word}. ` : L0.len ? `${L0.len} ${{ closest: 'rounds', grab: 'throws each', knockout: L0.len === 1 ? 'life each' : 'lives each' }[L0.game]}. ` : ''}${S.WORLDS[L0.world].name}.` }), el('p', { className: 'bigcode', id: 'lb-code', textContent: code }), list, inv, go, note, ...bell('lb-bell'), el('button', { id: 'lb-no', textContent: 'Leave', onclick: () => { waiting++; B.party(`/${code}/leave`, {}).catch(() => {}); closeModal(); } })); $('modal').dataset.stay = 1; draw();
  while (run === waiting && !$('modal').hidden) { await new Promise(q => setTimeout(q, 2000)); if (run !== waiting || $('modal').hidden) return; if (document.hidden) continue; try { const w = await B.party('/' + code); if (run !== waiting) return; if (w.game) return begin1(w); v = w; draw(); } catch (e) { if (e?.code === 'gone' && run === waiting) return oops(e); } }
}

/* ---------- free fly ---------- */

let F = null, view = null, motor = null, worn = {}, boost = false, foundQ = [], foundT = 0, banked = 0, chain = 0, chainT = 0, saveT = 0, tapAt = 0;
const RAINBOW = ['#ff5a5a', '#ffb84a', '#ffee5a', '#5ad67a', '#5aa8ff', '#b07ae8'], bow = RAINBOW.map(c => makeRibbon(92, 0.17, c, { opacity: 0.9 })); bow.forEach(t => { t.visible = false; t.fadeTo?.(1); scene.add(t); });
function startRoam(seed = 1 + Math.floor(Math.random() * 2e9)) {
  stopWaiting(); R = null; sim = null; course = null; wrecks.forEach(scrap); wrecks = []; parked.forEach(scrap); parked = []; labels = []; $('labels').replaceChildren(); newGlider(); lookX = lookY = dragX = dragY = 0;
  F = Ro.takeOff(seed, save.roam.engine); F.known = { ...save.roam.log }; view = makeRoamView(world, { world: F.world, mood: moodFor(F.world) }); view.sync(F, true); worn = {}; fitEngine(); banked = 0; foundQ = []; foundT = 0; boost = false; chain = 0; camYaw = 0; fov = 60; time = 20;
  for (const q of [sling, sock, thread, dots, drop]) q.visible = false; trails.forEach(t => { t.pts.length = 0; t.visible = true; }); const tl = TRAIL_LOOK[save.trail] || TRAIL_LOOK.white; trails[0].look(tl.a, tl.w); trails[1].look(tl.b, tl.w); world.streaks(1); world.setWind({ x: 1, z: -1 });
  show('roam'); shout('Free Fly!'); hint(flipNote() || ((save.roamed ||= 0) < 3 && tips() ? mouse() ? 'Move the mouse to steer. Hold the button to boost. Double-click to roll.' : 'Drag to steer. Hold Boost to go faster. Double-tap to roll.' : '')); save.roamed++; Count.mark({ mode: 'free' }); setTimeout(() => F && hint(''), 7000); eye.set(0, 34, 22); look.set(0, 26, -20); store();
}
const moodFor = w => Math.floor(Math.random() * S.WORLDS[w].moods);
function fitEngine() { motor?.removeFromParent(); motor = makeEngine(F.engine); glider.body.add(motor); for (const k in worn) if (worn[k].big) worn[k].visible = true; if (glider.parts?.wings) glider.parts.wings.visible = !motor.big; }
function leaveRoam() { if (!F) return; bank(); A.groove(0); A.engine(null); F = null; view = null; motor = null; worn = {}; for (const q of [sock, sling, thread]) q.visible = true; bow.forEach(t => { t.visible = false; t.pts.length = 0; }); course = null; foundT = 0; $('found').classList.remove('on'); }
// Everything found or picked up is yours at once, so there's no wrong time to stop.
function bank() { const q = save.roam; q.scrap += F.scrap - banked; banked = F.scrap; q.best = Math.max(q.best, Math.round(F.far)); award(); store(); }
function onRoam(e) {
  const k = e.type;
  if (k === 'scrap') { chain = chainT > 0 ? chain + 1 : 0; chainT = 1.4; A.sfx.scrap(chain); world.fx.emit(5, () => ({ x: e.x, y: e.y, z: e.z, vx: F.vx * 0.7 + rnd(8), vy: rnd(8), vz: F.vz * 0.7 + rnd(8), g: 3, size: 0.28, max: 0.5, a: 0.9, c: e.gold ? '#ffcf2e' : '#ffffff' })); }
  if (k === 'found') { const f = Ro.ALL_FINDS[e.id]; if (e.fresh) { save.roam.log[e.id] = 1; F.known[e.id] = 1; save.rec.career += 50; foundQ.push([f.name, Ro.CLIPS[e.id]?.does || `${Object.keys(save.roam.log).length} of ${Ro.FINDS} found`, true]); bank(); share(); sync(); } else if (Ro.CLIPS[e.id]) foundQ.push([f.name, Ro.CLIPS[e.id].does, false]); }
  if (k === 'clip') { A.sfx.clip(); wear(); shake = 0.2; glider.pop?.('wings'); world.fx.emit(30, i => ({ x: F.x + rnd(3), y: F.y + rnd(3), z: F.z + rnd(3), vx: F.vx * 0.8 + rnd(16), vy: rnd(14), vz: F.vz * 0.8 + rnd(16), g: 4, drag: 1.5, size: -0.4, max: 1.1, c: CONF[i % 5] })); }
  if (k === 'roll') A.sfx.whoosh(); if (k === 'fling') { A.sfx.launch(1); shout('FLIIING!'); shake = 0.6; } if (k === 'ringhit') A.sfx.scrap(e.n); if (k === 'ringmiss') A.sfx.miss(); if (k === 'under') A.sfx.whoosh(); if (k === 'cat') A.sfx.meow();
  if (k === 'bump') { A.sfx.bounce(9); shake = e.soft ? 0.1 : 0.35; glider.frog.mood('panic'); setTimeout(() => F && glider.frog.mood('calm'), 900); world.fx.emit(16, () => ({ x: F.x + rnd(2), y: F.y - 1, z: F.z + rnd(2), vx: rnd(9), vy: 2 + Math.random() * 5, vz: rnd(9), g: 7, drag: 2, size: 0.5, grow: 0.9, max: 0.8, a: 0.6, c: '#f3dfb4' })); }
  if (k === 'wonder') { ({ geese: A.sfx.honk, ufo: A.sfx.moo, ducks: A.sfx.quack, mooncat: A.sfx.meow, gold: A.sfx.peak }[e.id] || A.sfx.bull)(); }
  if (k === 'sneeze') { A.sfx.sneeze(); shout('ACHOO!'); shake = 0.9; world.fx.emit(70, () => ({ x: e.x + rnd(9), y: e.y + rnd(7), z: e.z + rnd(9), vx: F.push[0] * (0.4 + Math.random()) + rnd(14), vy: 4 + rnd(18), vz: F.push[2] * (0.4 + Math.random()) + rnd(14), g: 5, drag: 0.9, size: 0.9, grow: 1.6, max: 1.8, a: 0.75, c: Math.random() > 0.4 ? '#d6ffb0' : '#ffffff' })); }
  if (k === 'toast' && e.d < 160) A.sfx.toast(); if (k === 'gold') world.fx.emit(80, () => ({ x: e.x + rnd(6), y: e.y, z: e.z + rnd(6), vx: rnd(20), vy: 12 + Math.random() * 18, vz: rnd(20), g: 16, size: -0.7, max: 2.4, c: '#ffcf2e', floor: 0 }));
  if (k === 'bang') { A.sfx.bang(); const c1 = RAINBOW[Math.floor(Math.random() * 6)], c2 = RAINBOW[Math.floor(Math.random() * 6)]; world.fx.emit(64, i => { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - u * u), v = 26 + Math.random() * 6; return { x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * q * v, vy: u * v, vz: Math.sin(a) * q * v, g: 7, drag: 1.3, size: 1.5, max: 1.7, a: 1, c: i % 3 ? c1 : c2 }; }); }
  if (k === 'world' || k === 'jump') { flash(k === 'jump' ? '#ffffff' : ''); world.roamLook(e.world, moodFor(e.world)); shout(S.WORLDS[e.world].name); if (k === 'jump') { A.sfx.warp(); view.sync(F, true); [...trails, ...bow].forEach(t => (t.pts.length = 0)); eye.set(F.x - Math.sin(F.yaw) * 20, F.y + 8, F.z + Math.cos(F.yaw) * 20); look.set(F.x, F.y, F.z); } else A.sfx.ring(); }
}
const flash = c => { const f = $('flash'); f.style.background = c || '#fffaf0'; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); };
function wear() { for (const k in worn) if (!F.clips[k]) { worn[k].removeFromParent(); delete worn[k]; } for (const k in F.clips) if (!worn[k]) { worn[k] = makeClip(k, F.clips[k]); mendNormals(worn[k]); glider.body.add(worn[k]); } }
let grown = 1; const rq = new THREE.Vector3();
function roamFrame(dt, real) {
  if (!$('modal').hidden) dt = 0; const lean = !ptr && save.tilt ? Look.steer() : null;
  if (lean) { input.x = lean.x; input.y = lean.y; leanDot(lean); } else if (hover) { input.x = soften(hover.ix || 0); input.y = soften(hover.iy || 0); } else if (!ptr) { const kx = (keys.ArrowRight || keys.d || 0) - (keys.ArrowLeft || keys.a || 0), ky = (keys.ArrowUp || keys.w || 0) - (keys.ArrowDown || keys.s || 0); input.x = lerp(input.x, kx, 0.15); input.y = lerp(input.y, climb(ky), 0.15); }
  acc += dt; let n = 0; while (acc >= DT && n++ < 24) { acc -= DT; Ro.step(F, { x: input.x, y: input.y, boost: boost || !!keys[' '] }, DT); while (F.events.length) onRoam(F.events.shift()); }
  time += dt; view.sync(F); view.tick(F, time, dt); chainT -= dt; if ((saveT += dt) > 6) { saveT = 0; if (F.scrap !== banked) bank(); }
  // the glider
  const big = F.clips.tiny ? 0.4 : F.clips.huge ? 2.7 : 1; grown = lerp(grown, big, 1 - Math.exp(-dt * 3)); glider.position.set(F.x, F.y, F.z); glider.scale.setScalar(grown); const spinR = F.roll > 0 ? (1 - F.roll) ** 0.8 * Math.PI * 2 : 0; glider.rotation.set(F.pitch, -F.yaw, -F.bank * 1.1 - spinR); glider.animate(time, dt, input, F.v); motor.tick?.(time, dt, F.v); for (const k in worn) worn[k].tick?.(time, dt, input);
  if (motor.big && F.clips.wings) motor.visible = true;
  glider.updateMatrixWorld(true); const hot = F.boosting || F.flung > 0; if (dt && motor.tail) for (const p of motor.tail) { const col = motor.fire || motor.puff; if (!col || (!hot && Math.random() > 0.45)) continue; rq.set(...p).applyMatrix4(glider.matrixWorld); world.fx.emit(hot ? 4 : 1, i => ({ x: rq.x - F.vx * dt * i * 0.25, y: rq.y - F.vy * dt * i * 0.25, z: rq.z - F.vz * dt * i * 0.25, vx: F.vx * 0.6 + rnd(motor.puff ? 7 : 1.5), vy: rnd(motor.puff ? 5 : 1.5), vz: F.vz * 0.6 + rnd(motor.puff ? 7 : 1.5), g: motor.puff ? 2 : 0, drag: 1.5, size: (motor.fat || 1) * grown * (hot ? 0.34 : 0.2), grow: motor.puff ? 0 : -0.16, max: hot ? 0.3 : 0.18, a: 0.95, c: col[Math.floor(Math.random() * col.length)] })); }
  bow.forEach((t, i) => { t.visible = !!F.clips.rainbow; if (!t.visible) return; if (dt) { t.pts.push(V((i - 2.5) * 0.3, -0.05, 1.5).applyMatrix4(glider.matrixWorld)); if (t.pts.length > 90) t.pts.shift(); } t.draw(camera); });
  if (dt && F.clips.butterfly && Math.random() < 0.5) world.fx.emit(1, () => ({ x: F.x + rnd(3), y: F.y + rnd(1), z: F.z + rnd(3), vx: F.vx * 0.5, vz: F.vz * 0.5, vy: -1, g: 1, size: 0.25, max: 1, a: 1, c: RAINBOW[Math.floor(Math.random() * 6)] }));
  if (dt && F.wet) world.fx.emit(2, () => ({ x: F.x + rnd(2), y: 0.3, z: F.z + rnd(2), vx: F.vx * 0.3 + rnd(5), vy: 3 + Math.random() * 5, vz: F.vz * 0.3 + rnd(5), g: 13, size: 0.5, grow: 0.6, max: 0.8, a: 0.8, c: SPLASH[F.world][0] }));
  if (dt) trails.forEach((t, i) => { t.pts.push(V((i ? 1 : -1) * 1.2, 0.35, 0.1).applyMatrix4(glider.matrixWorld)); if (t.pts.length > 44) t.pts.shift(); t.fadeTo(0.15 + clamp((F.v - 20) / 50, 0, 1) * 0.5); }); trails.forEach(t => t.draw(camera));
  // the camera hangs back further the faster and the bigger you are
  const da = Math.atan2(Math.sin(F.yaw - camYaw), Math.cos(F.yaw - camYaw)); camYaw += da * (1 - Math.exp(-dt * 4)); fwd(camYaw); const back = 5 + 3.4 * Math.max(0.55, grown) + clamp((F.v - 25) / 40, 0, 2), rise = 2 + grown * 0.9;
  wantEye.set(F.x - tmp.x * back, F.y + rise - F.pitch * 3, F.z - tmp.z * back); wantLook.set(F.x + tmp.x * 14, F.y + F.pitch * 8 - 0.2, F.z + tmp.z * 14); wantEye.y = Math.max(wantEye.y, Ro.groundAt(F, wantEye.x, wantEye.z, wantEye.y) + 1.4, 1.2);
  const lag = 1 - Math.exp(-dt * 13); if (dt) { eye.x += F.vx * dt; eye.y += F.vy * dt * 0.9; eye.z += F.vz * dt; look.x += F.vx * dt; look.y += F.vy * dt; look.z += F.vz * dt; } eye.lerp(wantEye, lag * 0.6); look.lerp(wantLook, lag * 0.8); fov = lerp(fov, (portrait() ? 66 : 54) + (calm ? 0 : clamp((F.v - 30) / 60, 0, 1.4) * 16), 1 - Math.exp(-dt * 3)); lift = lerp(lift, portrait() ? 0.05 : 0, 0.1); liftX = lerp(liftX, 0, 0.1);
  camera.position.copy(eye); camera.lookAt(look); shake *= Math.exp(-dt * 6); if (shake > 0.01) { camera.position.x += rnd(shake); camera.position.y += rnd(shake); } camera.fov = fov; camera.setViewOffset(W, H, liftX * W, lift * H, W, H); camera.updateMatrixWorld(); floatBadge();
  { const h = Ro.groundAt(F, F.x, F.z, F.y), hy = F.y - h; drop.visible = hy < 90; drop.quaternion.setFromUnitVectors(V(0, 0, 1), V(0, 1, 0)); drop.position.set(F.x, h + 0.14, F.z); drop.scale.setScalar((1.5 + clamp(hy * 0.05, 0, 2)) * grown); drop.material.uniforms.o.value = clamp(1 - hy * 0.012, 0, 0.8); }
  focus.set(F.x, F.y * 0.6, F.z); world.update(time, dt, camera, focus); A.air(F.v * 0.55); A.groove(dt ? F.dance : 0); A.engine(dt ? F.engine : null, F.v);
  // what's on the glass
  const km = F.far >= 1000 ? `${(F.far / 1000).toFixed(1)} km` : `${Math.round(F.far)} m`; if ($('r-far').textContent !== km) $('r-far').textContent = km; const sc = `${save.roam.scrap + F.scrap - banked}`; if ($('r-scrap').textContent !== sc) $('r-scrap').textContent = sc; if ($('r-where').textContent !== S.WORLDS[F.world].name) $('r-where').textContent = S.WORLDS[F.world].name;
  $('r-fuel').style.transform = `scaleX(${F.energy})`; $('boost').classList.toggle('on', hot); foundT -= real; if (foundT < 0 && foundQ.length) { const [a, b, fresh] = foundQ.shift(); $('found').replaceChildren(el('small', { textContent: fresh ? 'Discovered' : 'Clipped on' }), el('b', { textContent: a }), el('span', { textContent: b })); $('found').classList.add('on'); foundT = foundQ.length ? 1.8 : 3.4; if (fresh) A.sfx.ring(); } else if (foundT < 0.3) $('found').classList.remove('on');
  radar();
}
function radar() {
  const x = $('radar').getContext('2d'), n = 208, k = n / 1100, ca = Math.cos(camYaw), sa = Math.sin(camYaw), at = (px, pz) => { const u = px - F.x, v = pz - F.z; return [n / 2 + (u * ca + v * sa) * k, n * 0.62 + (-u * sa + v * ca) * k]; }; x.fillStyle = '#0a5c80'; x.fillRect(0, 0, n, n);
  for (const c of F.cells.values()) { const I = c.isle; if (I) { const [a, b] = at(I.x, I.z); x.fillStyle = I.lift ? '#ffffff66' : LAND[I.world]; x.beginPath(); x.arc(a, b, I.R * 0.72 * k, 0, 7); x.fill(); } for (const q of c.scrap) if (!q.got && q === c.scrap[0]) { const [a, b] = at(q.x, q.z); x.fillStyle = q.gold ? '#ffcf2e' : '#ffffffcc'; x.fillRect(a - 2, b - 2, 4, 4); } }
  x.font = '900 30px "Nunito Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const q of Ro.hunches(F)) { let [a, b] = at(q.x, q.z); a = clamp(a, 14, n - 14); b = clamp(b, 16, n - 16); x.globalAlpha = 0.55 + 0.45 * Math.sin(time * 4); x.fillStyle = '#ffd23f'; x.fillText('?', a, b); x.globalAlpha = 1; }
  x.fillStyle = '#ef3e2c'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(n / 2, n * 0.62 - 12); x.lineTo(n / 2 + 8, n * 0.62 + 8); x.lineTo(n / 2 - 8, n * 0.62 + 8); x.closePath(); x.stroke(); x.fill();
}
function openRoamMenu() {
  bank(); modal(el('h2', { textContent: 'Free Fly' }), el('p', { textContent: `${(F.far / 1000).toFixed(1)} km so far, ${save.roam.scrap.toLocaleString()} scrap in the bank.` }), el('button', { id: 'rm-go', className: 'big', textContent: 'Keep flying', onclick: closeModal }), el('div', { className: 'pair' }, el('button', { id: 'rm-hangar', textContent: 'Engines', onclick: openHangar }), el('button', { id: 'rm-log', textContent: 'Logbook', onclick: openLog }), el('button', { id: 'rm-how', textContent: 'How to play', onclick: () => openHow(openRoamMenu) }), soundButton('rm-mute'), pilotButton('rm', openRoamMenu), ...(touchy ? [el('button', { id: 'rm-tilt', textContent: tiltText(), onclick: () => openTilt() })] : []), el('button', { id: 'rm-quit', textContent: 'Main menu', onclick: () => { closeModal(); sync(); openTitle(); } })));
}
function openHangar() {
  const q = save.roam; modal(el('h2', { textContent: 'Engines' }), el('p', { className: 'small', textContent: `You have ${q.scrap.toLocaleString()} scrap. Pick it up as you fly, or find secrets for more.` }), el('ol', { className: 'engines' }, ...Object.entries(Ro.ENGINES).map(([k, E]) => { const own = q.own.includes(k), on = q.engine === k, can = q.scrap >= E.price; return el('li', { className: on ? 'best' : '' }, el('div', {}, el('b', { textContent: E.name }), el('small', { textContent: E.blurb }), el('s', {}, Object.assign(el('i'), { style: `width:${(E.boost / 120) * 100}%` }))), el('button', { id: 'en-' + k, disabled: !own && !can, textContent: on ? 'Fitted' : own ? 'Fit' : E.price.toLocaleString(), onclick: () => { if (on) return; if (!own) { if (!can) return; q.scrap -= E.price; q.own.push(k); A.sfx.peak(); } else A.sfx.clip(); q.engine = k; if (F) { F.engine = k; fitEngine(); } store(); sync(); openHangar(); } })); })), el('button', { id: 'en-ok', className: 'big', textContent: 'Done', onclick: () => (F ? openRoamMenu() : closeModal()) }));
}
function openLog() {
  const L = save.roam.log, part = (title, set) => [el('h3', { textContent: title }), el('ol', { className: 'log' }, ...Object.entries(set).map(([k, f]) => el('li', { id: 'lg-' + k, className: L[k] ? 'got' : '' }, el('b', { textContent: L[k] ? f.name : '???' }), el('small', { textContent: L[k] ? f.does || 'Found it.' : f.hint }))))];
  modal(el('h2', { textContent: 'Logbook' }), el('p', { className: 'small', textContent: `${Object.keys(L).length} of ${Ro.FINDS} found. The rest are only clues.` }), el('div', { className: 'bscroll' }, ...part('Things out there', Ro.WONDERS), ...part('Things to clip on', Ro.CLIPS), ...part('Things to do', Ro.DEEDS)), el('button', { id: 'lg-ok', className: 'big', textContent: 'Done', onclick: () => (F ? openRoamMenu() : closeModal()) }));
}

/* ---------- buttons ---------- */



const on = (id, fn) => ($(id).onclick = e => { A.wake(); A.sfx.tick(); fn(e); });
on('play', play); on('more', openModes); on('r-menu', openRoamMenu); { const b = $('boost'), off = () => (boost = false); b.addEventListener('pointerdown', e => { e.stopPropagation(); A.wake(); boost = true; try { b.setPointerCapture(e.pointerId); } catch {} }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, off); }  on('boards', () => openBoards()); on('dboards', () => R?.haul ? openBoards('haul', 'all') : isTop() ? openBoards('day', 'today') : R?.daily ? openBoards('course', 'today') : openBoards());   on('locker', () => openLocker()); on('looks', () => openLocker('pilot')); on('menu', openMenu);

on('toaim', toSling); on('aimtilt', () => openTilt());
// A new visit has to ask the phone again, and the ask must come from a real touch.
document.addEventListener('touchend', () => { if (save.tilt && !Look.working() && screen !== 'load') Look.start().then(ok => ok && Look.recentre()); }, true); on('rebuild', () => { save.pointed = 1; openShop(); }); on('skip', skipTutorial); on('rnext', () => { $('rnext').hidden = false; advance(false); }); on('rbuild', () => advance(true));
on('again', () => R.level ? startLevel(R.level.w, R.level.n) : R.party ? (R.online ? openGame(R.party.game) : startParty(P.newGame({ ...R.party, names: R.party.players.map(q => q.name), seed: freshSeed() }))) : R.haul ? startHaul() : isTop() ? startTop() : R.daily ? startDaily() : startRound(R, R.players.map(p => p.name), R.rival)); on('home', openTitle);
on('copy', async () => { const t = challenge(); if (SITE && navigator.share) { try { await navigator.share({ text: t }); Count.mark({ shares: 1 }); return; } catch (e) { if (e?.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(t); Count.mark({ shares: 1 }); $('copy').textContent = 'Copied. Paste it to a friend'; } catch { $('copytext').hidden = false; $('copytext').value = t; $('copytext').select(); $('copy').textContent = 'Select and copy the text below'; } });
$('act').addEventListener('pointerdown', e => { e.stopPropagation(); A.wake(); act(); });

// After a quick steering flick, browsers swallow the click of the next tap. So buttons
// answer to the finger lifting, and the browser's own late click is dropped.
let held = null, real = null, answered = -1e9; // `real`: a button that needs the browser's own click, pressed just now
document.addEventListener('pointerdown', e => { const b = e.pointerType === 'mouse' ? null : e.target.closest?.('button'); held = b && !b.dataset.realtap ? b : null; real = b?.dataset.realtap ? b : null; }, true);
document.addEventListener('pointerup', e => {
  const b = held; held = null; if (!b || !b.isConnected) return; const r = b.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
  answered = performance.now(); b.click();
}, true);
document.addEventListener('pointercancel', () => (held = null), true);
document.addEventListener('click', e => { if (e.isTrusted && e.detail && performance.now() - answered < 500 && !(real && real.contains(e.target))) { e.stopPropagation(); e.preventDefault(); } }, true);

/* ---------- touch and keys ---------- */

let ptr = null, lastType = matchMedia('(pointer:fine)').matches ? 'mouse' : 'touch', at0 = { x: 0, y: 0 }, hover = null, clickAt = 0; const RAD = 66, REACH = 105;
// A mouse or trackpad steers by moving, with nothing held down. The middle is wherever the pointer was when you took off.
const flying = () => (screen === 'fly' && steerable()) || (screen === 'roam' && $('modal').hidden);
function hoverFrom() { const room = (a, max) => clamp(Math.min(REACH, max), 46, REACH); hover = { x: at0.x, y: at0.y, l: room(0, at0.x - 6), r: room(0, W - at0.x - 6), u: room(0, at0.y - 6), d: room(0, H - at0.y - 6) }; }
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return; lastType = 'mouse'; const dx0 = e.clientX - at0.x, dy0 = e.clientY - at0.y; if (!flying()) { at0 = { x: e.clientX, y: e.clientY }; hover = null; return; }
  if (!hover) { if (Math.hypot(dx0, dy0) < 3) return; hoverFrom(); } at0 = { x: e.clientX, y: e.clientY }; let dx = at0.x - hover.x, dy = at0.y - hover.y; const sx = dx < 0 ? hover.l : hover.r, sy = dy < 0 ? hover.u : hover.d; if (Math.abs(dx) > sx) { hover.x = at0.x - Math.sign(dx) * sx; dx = Math.sign(dx) * sx; } if (Math.abs(dy) > sy) { hover.y = at0.y - Math.sign(dy) * sy; dy = Math.sign(dy) * sy; }
  hover.ix = side(dx / sx); hover.iy = climb(-dy / sy); const q = $('stick'); q.classList.add('on'); q.style.transform = `translate(${hover.x}px,${hover.y}px)`; q.firstElementChild.style.transform = `translate(${(dx / sx) * RAD * 0.8}px,${(dy / sy) * RAD * 0.8}px)`;
});
const climb = v => (inverted() ? -v : v), side = v => (mirrored() ? -v : v); // left and right only flip for a finger or mouse: an arrow key goes the way it points, and a phone leaning right turns right
const soften = v => Math.sign(v) * Math.max(0, Math.abs(v) - 0.06) / 0.94; // a little rest in the middle
canvas.addEventListener('pointerdown', e => {
  A.wake(); lastType = e.pointerType; if (e.pointerType === 'mouse' && flying()) { if (screen === 'roam') { boost = true; const t = performance.now(); if (t - clickAt < 320) Ro.roll(F); clickAt = t; try { canvas.setPointerCapture(e.pointerId); } catch {} } return; }
  if (ptr) return; try { canvas.setPointerCapture(e.pointerId); } catch {}
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, nx: e.clientX, ny: e.clientY, t: performance.now(), look: screen === 'fly' && sim && !steerable(), orbit, yaw, spin };
});
canvas.addEventListener('pointermove', e => {
  if (!ptr || e.pointerId !== ptr.id) return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.nx = e.clientX; ptr.ny = e.clientY; if (Math.hypot(dx, dy) > 12) ptr.moved = true;
  if (ptr.look && screen === 'fly') { dragX = clamp(-dx * 0.011, -3.1, 3.1); dragY = clamp(dy * 0.006, -0.75, 0.9); return; }
  if (screen === 'result') { orbit = ptr.orbit - dx * 0.01; return; }
  if (screen === 'shop') { spin = ptr.spin + dx * 0.012; spinV = (e.clientX - ptr.lx) * 0.012; ptr.lx = e.clientX; }
  if (screen === 'aim') { const o = pull; document.body.classList.toggle('pulling', dy > 30); yaw = clamp(ptr.yaw - (dx / Math.min(W, 520)) * 1.25, -1, 1); pull = clamp((dy - 14) / (Math.min(H, 900) * 0.3), 0, 1); if (Math.abs(pull - o) > 0.02) A.sfx.creak(pull); if (pull > 0.12) hint(''); }
  if ((screen === 'fly' && steerable()) || screen === 'roam') {
    let k = Math.hypot(dx, dy) / RAD; if (k > 1) { ptr.x = e.clientX - dx / k; ptr.y = e.clientY - dy / k; }
    const over = clamp((e.clientX - ptr.x) / RAD, -1, 1); input.x = side(over); const down = clamp((e.clientY - ptr.y) / RAD, -1, 1); input.y = climb(-down);
    const s = $('stick'); s.classList.add('on'); s.style.transform = `translate(${ptr.x}px,${ptr.y}px)`; s.firstElementChild.style.transform = `translate(${over * RAD * 0.8}px,${down * RAD * 0.8}px)`;
  }
});
const up = e => {
  if (e.pointerType === 'mouse' && screen === 'roam') boost = false;
  if (!ptr || e.pointerId !== ptr.id) return; const was = ptr; ptr = null;
  // a quick tap in the air is the dive; a drag was only a look around
  if (was.look) { if (e.type === 'pointerup' && !was.moved && performance.now() - was.t < 350) act(); return; }
  $('stick').classList.remove('on'); input.x = input.y = 0;
  if (screen === 'roam' && !was.moved && performance.now() - was.t < 260) { const t = performance.now(); if (t - tapAt < 380) { Ro.roll(F); tapAt = 0; } else tapAt = t; return; }
  document.body.classList.remove('pulling'); if (screen === 'aim') { if (e.type !== 'pointercancel' && pull > 0.04) fire(); else pull = 0; }
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
addEventListener('keydown', e => {
  if (/^Arrow|^[wasd]$/.test(e.key)) hover = null; // the keys take over until the mouse moves again
  if (!$('modal').hidden) { if (e.key === 'Escape' && !$('modal').dataset.stay) closeModal(); return; } if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; keys[e.key] = 1;
  if (screen === 'roam' && e.key === 'r') Ro.roll(F); if (e.key === ' ' && screen === 'roam') e.preventDefault(); if (e.key === ' ' && (screen === 'fly' || screen === 'aim')) { e.preventDefault(); if (e.repeat) return; A.wake(); if (screen === 'fly') act(); }
});
addEventListener('keyup', e => { keys[e.key] = 0; if (e.key === ' ' && screen === 'aim' && pull > 0.04) fire(); });
document.addEventListener('gesturestart', e => e.preventDefault());

/* ---------- map and labels ---------- */

const mapC = $('map').getContext('2d'), LAND = ['#ffe6a8', '#ffffff', '#5a3a38', '#ffd6ea', '#a85a3a', '#7f8c5a', '#6c50c4', '#e4e6ee'];
function drawMap() {
  const x = mapC, n = 208, away = sim && (screen === 'fly' || screen === 'result') ? Math.hypot(sim.x - rig.x, sim.z - rig.z) : 0, M = moodOf(course); mapRange = lerp(mapRange, Math.max(345, away * 1.18 + 60), 0.08); const k = 176 / mapRange, zs = Math.max(0.45, 345 / mapRange); x.fillStyle = M.mode === 2 ? M.deep : M.sea; x.fillRect(0, 0, n, n); const X = q => n / 2 + q * k, Y = q => n - 20 + q * k;
  if (R) { const a = screen === 'fly' && sim ? sim.yaw : yaw, o = screen === 'fly' && sim ? sim : rig; x.fillStyle = '#ffffff30'; x.beginPath(); x.moveTo(X(o.x), Y(o.z)); x.arc(X(o.x), Y(o.z), 190, a - Math.PI / 2 - 0.13, a - Math.PI / 2 + 0.13); x.fill(); }
  for (const t of course.thermals) if (!t.smoke) { x.strokeStyle = '#ffffffb0'; x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i < 40; i++) { const a = i * 0.32, r = (i / 40) * t.r * k * 1.25; x.lineTo(X(t.x) + Math.cos(a) * r, Y(t.z) + Math.sin(a) * r); } x.stroke(); }
  for (const I of course.far) { x.fillStyle = LAND[lookOf(course)]; x.beginPath(); x.arc(X(I.x), Y(I.z), I.R * 0.7 * k, 0, 7); x.fill(); if (save.planes[planeKey(I.far)]) { x.fillStyle = '#ffd23f'; x.strokeStyle = '#0b3344'; x.lineWidth = 2; x.beginPath(); x.arc(X(I.x), Y(I.z), 5, 0, 7); x.fill(); x.stroke(); } }
  for (const I of course.islands) { const [ix, iz] = S.targetCentre(I, time), b = R ? me().card.best[I.i] : 0, mv = !!I.T.moving, r = (mv ? 8 : I.type === 'volcano' ? 17 : 11) * zs; x.fillStyle = mv ? '#12304a' : LAND[lookOf(course)]; x.beginPath(); x.ellipse(X(ix), Y(iz), r * (mv ? 1.5 : 1), r * (mv ? 0.8 : 1), I.a, 0, 7); x.fill(); x.fillStyle = R?.party ? (R.party.owners[I.i] ? COLOURS[R.party.owners[I.i].p] : R.party.game !== 'grab' && partyBeam(I.i) ? '#ffd23f' : '#ffffff') : b === 100 ? '#ffd23f' : b ? '#ff9d3f' : '#ef3e2c'; x.beginPath(); x.arc(X(ix), Y(iz), 6 * zs, 0, 7); x.fill(); x.lineWidth = 2 * zs; x.strokeStyle = '#fff'; x.stroke(); }
  course.sky.balloons.forEach((b, i) => { if (sim?.hits['p' + i] && screen !== 'aim') return; x.fillStyle = { boost: '#ff6a4c', lift: '#5fdc7c', thread: '#6cb8ff', star: '#ffd23f' }[b.kind]; x.strokeStyle = '#0b3344'; x.lineWidth = 1.5; x.beginPath(); x.arc(X(b.x), Y(b.z), 4.5, 0, 7); x.fill(); x.stroke(); });
  x.fillStyle = '#fff'; x.beginPath(); x.arc(X(0), Y(0), 6, 0, 7); x.fill();
  if (sim && screen !== 'shop' && screen !== 'aim') { x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); for (const p of path) x.lineTo(X(p.x), Y(p.z)); x.stroke(); x.fillStyle = '#ef3e2c'; x.beginPath(); x.arc(X(sim.x), Y(sim.z), 6, 0, 7); x.fill(); x.stroke(); }
}
const path = []; let labels = [];
function makeLabels() { labels = [...course.islands, ...(course.lesson ? [] : course.far)].map(I => { const s = el('small'), e = el('div', { className: 'lab' }, I.name, s); e.style.display = 'none'; return { I, e, s }; }); $('labels').replaceChildren(...labels.map(l => l.e)); }
function labelText() { for (const l of labels) { const b = l.I.T ? me().card.best[l.I.i] : 0; l.e.className = l.I.T ? 'lab s' + b : 'lab' + (save.planes[planeKey(l.I.far)] ? ' s50' : ''); l.b = b; l.tag = null; } }
const pv = V(0, 0, 0), HI = { sandbar: 12, whale: 13, mesa: 30, arch: 23, volcano: 33, lighthouse: 32, duck: 19, needle: 33, gap: 33, bowl: 21, mill: 33, ship: 33 };
function placeLabels() {
  const vis = R && (!tour || tour.kind === 'all') && (screen === 'aim' || (screen === 'fly' && sim && sim.phase === 'fly'));
  const list = [];
  for (const l of labels) {
    const [x, z] = l.I.T ? S.targetCentre(l.I, time) : [l.I.x, l.I.z], o = sim && screen === 'fly' ? sim : rig, d = Math.hypot(x - o.x, z - o.z); pv.set(x, l.I.T ? HI[l.I.type] : 22, z).project(camera);
    const ok = vis && !(course.lesson && screen === 'fly') && pv.z < 1 && Math.abs(pv.x) < 1.02 && Math.abs(pv.y) < 1.05 && (l.I.T ? screen === 'aim' || (d > 55 && d < 420) : screen === 'fly' && d < 460 && d > 70); l.e.style.display = ok ? '' : 'none'; if (!ok) continue;
    const own = l.I.T && R.party?.owners[l.I.i], t = own ? `${R.party.players[own.p].name}, ${P.locked(own) ? 'locked' : P.RINGS[own.ring] || 'no ring'}` : screen === 'aim' ? `${Math.round(d)} m${l.b ? `, ${l.b} points` : ''}` : `${Math.round(d)} m${!l.I.T && save.planes[planeKey(l.I.far)] ? ', your plane' : ''}`; if (l.t !== t) { l.s.textContent = l.t = t; l.w = l.e.offsetWidth; l.h = l.e.offsetHeight + 6; }
    const tag = own ? COLOURS[own.p] : ''; if (l.tag !== tag) { l.tag = tag; l.e.classList.toggle('owned', !!tag); l.e.style.setProperty('--c', tag || 'transparent'); }
    list.push({ l, x: (pv.x * 0.5 + 0.5) * W, y: (0.5 - pv.y * 0.5) * H, d });
  }
  // the nearer label keeps its place; others step aside, and none hide behind the score or map
  const huds = [...document.querySelectorAll('.score,.right')].map(e => e.getBoundingClientRect()), set = [];
  const hits = (a, r) => a.x + a.w / 2 > r.left - 4 && a.x - a.w / 2 < r.right + 4 && a.y > r.top - 2 && a.y - a.h < r.bottom + 2;
  list.sort((a, b) => a.d - b.d);
  list.forEach((a, i) => {
    a.w = a.l.w; a.h = a.l.h; a.x = clamp(a.x, a.w / 2 + 6, W - a.w / 2 - 6); const y0 = a.y;
    const free = y => { a.y = y; return y - a.h > 2 && ![...huds, ...set].some(r => hits(a, r)); };
    const spots = [y0, ...set.flatMap(r => [r.top - 3, r.bottom + a.h + 3]), ...huds.map(r => r.bottom + a.h + 4)].sort((p, q) => Math.abs(p - y0) - Math.abs(q - y0));
    a.y = spots.find(free) ?? y0; set.push({ left: a.x - a.w / 2, right: a.x + a.w / 2, top: a.y - a.h, bottom: a.y });
    a.l.e.style.transform = `translate(-50%,-100%) translate(${a.x.toFixed(1)}px,${(a.y - 6).toFixed(1)}px)`; a.l.e.style.zIndex = 9 - i;
  });
}

/* ---------- camera and frame ---------- */

const eye = V(0, 30, 20), look = V(0, 10, -40), wantEye = V(0, 0, 0), wantLook = V(0, 0, 0), focus = V(0, 0, 0), tmp = V(0, 0, 0), tip = V(0, 0, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = V(0, 1, 0);
let acc = 0, last = performance.now(), titleA = 0; const DT = 1 / 120, portrait = () => W < H;
const fwd = (a, out = tmp) => out.set(Math.sin(a), 0, -Math.cos(a));

function pose(dt) {
  if (screen === 'title' || !R) { titleA += dt * 0.09; const cx = 10, cz = -165, r = 74; glider.position.set(cx + Math.sin(titleA) * r, 33 + Math.sin(titleA * 5) * 2, cz + Math.cos(titleA) * r); glider.rotation.set(0.05 + Math.sin(titleA * 5) * 0.06, titleA - Math.PI / 2 , 0.28 + Math.sin(titleA * 7) * 0.07); glider.animate(time, dt, { x: Math.sin(titleA * 9) * 0.4, y: 0 }, 22); return; }
  if (screen === 'shop') { if (!ptr) { spin += (0.45 + spinV * 20) * dt; spinV *= Math.exp(-dt * 3); } glider.position.set(rig.x, rig.y + 1.7 + Math.sin(time * 1.6) * 0.08, rig.z); glider.rotation.set(0.12, spin, 0.1); glider.animate(time, dt, { x: 0, y: 0 }, 5); sling.stretch(V(0, 0.1, 0.35)); return; }
  if (screen === 'aim') {
    fwd(yaw); const back = 0.5 + pull * 2.9; glider.position.set(rig.x - tmp.x * back, rig.y + 0.25 - pull * 0.95, rig.z - tmp.z * back); glider.rotation.set(0.12 + pull * 0.3, -yaw, 0); glider.animate(time, dt, { x: 0, y: pull * 1.5 }, 6 + pull * 6);
    sling.rotation.y = -yaw; sling.stretch(V(0, 0.2 - pull * 0.95, back + 0.75)); return;
  }
  if (!sim) return;
  if (sim.phase === 'fly') { glider.position.set(sim.x, sim.y, sim.z); glider.rotation.set(sim.gamma + 0.06, -sim.yaw, -sim.bank * 1.1); }
  else if (sim.phase === 'drop') { glider.position.set(sim.x, sim.y, sim.z); const e = 1 - Math.exp(-dt * 8); glider.rotation.x *= 1 - e; glider.rotation.z *= 1 - e; }
  else if (sim.phase === 'tumble') { glider.position.set(sim.x, sim.y + 0.3, sim.z); glider.rotation.x -= dt * (sim.skips ? 0 : 5.5); if (sim.skips) glider.rotation.x = clamp(sim.vy * 0.05, -0.4, 0.4); glider.rotation.z *= Math.exp(-dt * 4); }
  else if (sim.phase === 'slide') { glider.position.set(sim.x, sim.y + 0.28, sim.z); settleRot(dt, 9); glider.rotation.y += Math.hypot(sim.vx, sim.vz) * dt * 0.12; }
  else if (screen === 'fly' || screen === 'result') {
    if (lastResult?.wet) { glider.position.y = lookOf(course) === 3 ? Math.max(-6, glider.position.y - dt * 3) : DUSTY.includes(course.world) ? Math.max(-0.35, glider.position.y - dt * 0.3) : -0.12 + Math.sin(time * 1.7) * 0.1; settleRot(dt, 4); glider.rotation.z = Math.sin(time * 1.1) * 0.12; } 
    else if (sim.p.nose.dart) { if (glider.parent === scene) { twang *= Math.exp(-dt * 3.2); plant(glider, sim.x, sim.y, sim.z, sim.yaw, Math.sin(time * 34) * twang * 0.13); } }
    else if (!sim.p.nose.stick && glider.parent === scene) { glider.position.y = sim.y + 0.28; settleRot(dt, 9); }
  }
  recoil *= Math.exp(-dt * 5); sling.stretch(V(0, 0.2 + Math.sin(recoil * 30) * recoil * 0.3, 0.3 - Math.cos(recoil * 34) * recoil * 1.3));
  glider.animate(time, dt, input, sim.phase === 'rest' ? 0 : Math.hypot(sim.vx, sim.vy, sim.vz));
}
function settleRot(dt, k) { const e = 1 - Math.exp(-dt * k); glider.rotation.x = Math.atan2(Math.sin(glider.rotation.x), Math.cos(glider.rotation.x)); glider.rotation.x += (0 - glider.rotation.x) * e; glider.rotation.z += (0.1 - glider.rotation.z) * e; }

function shoot(dt) {
  let stiff = 6, wantFov = portrait() ? 64 : 50, wl = 0, wx = 0; const land = !portrait() && H < 600;
  if (tour && R) { stiff = tourView(dt); wl = portrait() ? 0.12 : 0; wx = portrait() ? 0 : 0.2; wantFov = portrait() ? 62 : 48; }
  else if (screen === 'title' || !R) { const a = titleA + (portrait() ? 0.45 : 0.5); wantEye.copy(glider.position).add(tmp.set(Math.sin(titleA) * 4.6 + Math.cos(titleA) * 5.6, 1.5, Math.cos(titleA) * 4.6 - Math.sin(titleA) * 5.6)); wantLook.copy(glider.position); stiff = 60; wl = portrait() ? -0.01 : land ? 0.2 : 0; wantFov = portrait() ? 58 : 46; }
  else if (screen === 'shop') { const d = portrait() ? 6.6 + Math.max(0, sheet - 0.2) * 24 : 6; fwd(yaw); wantEye.set(rig.x - tmp.x * d, rig.y + 2.9, rig.z - tmp.z * d); wantLook.set(rig.x, rig.y + 1.55, rig.z); wl = land ? 0 : sheet; wx = land ? 0.24 : 0; }
  else if (screen === 'aim' || (screen === 'wait' && !sim)) { fwd(yaw); const d = 10 + pull * 4.4; wantEye.set(rig.x - tmp.x * d, rig.y + 4.1 + pull * 0.7, rig.z - tmp.z * d); wantLook.set(rig.x + tmp.x * 40, rig.y - 2.5, rig.z + tmp.z * 40); stiff = 11; wantFov += pull * 5; wl = portrait() ? 0.17 : 0.04; }
  else if (screen === 'done') { orbit += dt * 0.1; wantEye.set(Math.sin(orbit) * 90, 62, -150 + Math.cos(orbit) * 150); wantLook.set(0, 8, -165); stiff = 1.6; wl = portrait() ? 0.26 : 0; }
  else if (sim && sim.phase !== 'rest') {
    if (sim.phase === 'fly') { const da = Math.atan2(Math.sin(sim.yaw - camYaw), Math.cos(sim.yaw - camYaw)); camYaw += da * (1 - Math.exp(-dt * 5)); } else camYaw += clamp(Math.atan2(Math.sin(Math.atan2(sim.vx, -sim.vz) - camYaw), Math.cos(Math.atan2(sim.vx, -sim.vz) - camYaw)), -1, 1) * dt * 1.5;
    fwd(camYaw); const loose = sim.onThread ? 0 : 1, sp = clamp((sim.v - 15) / 30, 0, 1), d = 7.4 + loose * 2.2, g = clamp(sim.gamma, -0.9, 0.6);
    wantEye.set(sim.x - tmp.x * d, sim.y + 2.7 + loose * 1.5 - g * 2.4, sim.z - tmp.z * d); wantLook.set(sim.x + tmp.x * 9, sim.y + g * 5 - 0.4 - loose * 1.6, sim.z + tmp.z * 9); stiff = 16; wantFov += calm ? 0 : sp * 12;
    // look around: swing the camera about the glider
    const t = steerable() ? null : tiltNow(), e = 1 - Math.exp(-dt * 9); if (!ptr?.look) { const back = Math.exp(-dt * 4); dragX *= back; dragY *= back; }
    lookX = lerp(lookX, clamp((t?.x || 0) + dragX, -3.1, 3.1), e); lookY = lerp(lookY, clamp((t?.y || 0) + dragY, -0.8, 0.95), e);
    if (Math.abs(lookX) + Math.abs(lookY) > 0.002) {
      const side = V(Math.cos(camYaw), 0, Math.sin(camYaw)); q1.setFromAxisAngle(UP, -lookX).multiply(q2.setFromAxisAngle(side, lookY)); focus.set(sim.x, sim.y, sim.z);
      wantEye.sub(focus).applyQuaternion(q1).add(focus); wantLook.sub(focus).applyQuaternion(q1).add(focus);
    }
    orbit = Math.atan2(wantEye.x - sim.x, wantEye.z - sim.z);
  } else if (sim) { if (!ptr) orbit += dt * 0.22; const d = 10.5; glider.getWorldPosition(focus); wantEye.set(focus.x + Math.sin(orbit) * d, focus.y + 5.2, focus.z + Math.cos(orbit) * d); wantLook.copy(focus); stiff = 3; wl = portrait() ? 0.11 : 0; }
  const h = S.ground(course, wantEye.x, wantEye.z, time).h; wantEye.y = Math.max(wantEye.y, Math.max(h, 0) + 1.4);
  const k = 1 - Math.exp(-dt * stiff); eye.lerp(wantEye, k); look.lerp(wantLook, k); fov = lerp(fov, wantFov, 1 - Math.exp(-dt * 4)); lift = lerp(lift, wl, 1 - Math.exp(-dt * 6)); liftX = lerp(liftX, wx, 1 - Math.exp(-dt * 6));
  camera.position.copy(eye); camera.lookAt(look); shake *= Math.exp(-dt * 7); if (shake > 0.01) { camera.position.x += rnd(shake); camera.position.y += rnd(shake); }
  camera.fov = fov; camera.setViewOffset(W, H, liftX * W, lift * H, W, H); camera.updateMatrixWorld(); if (tour?.kind === 'rings') placeRingTags();
}

function ribbons() {
  const flying = sim && (sim.phase !== 'rest') && screen === 'fly';
  if (flying && sim.phase === 'fly') {
    glider.updateMatrixWorld(true);
    if (sim.onThread) { tip.set(0, 0.03, 1.3).applyMatrix4(glider.matrixWorld); const P = thread.pts; if (!P.length) P.push(threadFrom.clone(), tip.clone()); P[P.length - 1].copy(tip); if (P.length < 2 || P[P.length - 2].distanceTo(tip) > 0.9) P.push(tip.clone()); }
    trails.forEach((t, i) => { t.pts.push(V((i ? 1 : -1) * 1.2, 0.35, 0.1).applyMatrix4(glider.matrixWorld)); if (t.pts.length > 44) t.pts.shift(); });
    const v = clamp((sim.v - 16) / 24, 0, 1); trails.forEach(t => t.fadeTo(0.15 + v * 0.5));
  } else trails.forEach(t => { if (t.pts.length) t.pts.shift(); });
  if (sim && !sim.onThread) { const P = thread.pts, n = P.length; for (let i = 0; i < n; i++) { const p = P[i]; p.y = Math.max(0.05, p.y - (0.03 + 0.1 * Math.sin((i / n) * 3.1)) * 1.2); p.x += Math.sin(i * 0.4 + time * 3) * 0.012; } thread.fadeTo(clamp(1.2 - (sim.t - snapT) * 0.3, 0, 1)); }
  thread.visible = !!sim && screen !== 'shop' && screen !== 'aim' && screen !== 'title' && screen !== 'done'; trails.forEach(t => (t.visible = thread.visible)); if (thread.visible) { thread.draw(camera); trails.forEach(t => t.draw(camera)); }
}
let snapT = 0, meter = -1, meterNote = null; const m4 = new THREE.Matrix4();
function preview() {
  dots.visible = screen === 'aim' && pull > 0.04; if (!dots.visible) return;
  const s = S.launch(me().build, course, round(), yaw, pull, time); for (let i = 0; i < 14; i++) { for (let k = 0; k < 9; k++) S.step(s, { x: 0, y: 0 }, DT); const z = 1 - i * 0.045; dots.setMatrixAt(i, m4.makeScale(z, z, z).setPosition(s.x, s.y, s.z)); } dots.instanceMatrix.needsUpdate = true;
}
function shadowDisc() {
  const on = sim && screen === 'fly' && sim.phase !== 'rest'; drop.visible = !!on; if (!on) return; const e = 0.6, g = (x, z) => Math.max(0, S.ground(course, x, z, time).h), h = g(sim.x, sim.z), hy = sim.y - h;
  tmp.set(g(sim.x - e, sim.z) - g(sim.x + e, sim.z), 2 * e, g(sim.x, sim.z - e) - g(sim.x, sim.z + e)).normalize(); drop.quaternion.setFromUnitVectors(V(0, 0, 1), tmp); drop.position.set(sim.x, h + 0.12, sim.z).addScaledVector(tmp, 0.05); drop.scale.setScalar(1.5 + clamp(hy * 0.05, 0, 2)); drop.material.uniforms.o.value = clamp(1.15 - hy * 0.012, 0.4, 0.9);
}

const gust = () => (sim && screen === 'fly' ? S.windAt(course, sim.turn, sim.phase === 'rest' ? 0 : sim.age) : course.winds[R ? Math.min(round(), 7) : 0]);
let puffs = 0;
const leanDot = t => { const q = $('stick'), k = RAD * 0.8; q.classList.add('on'); q.style.transform = portrait() ? `translate(${W - 66}px,${H - 300}px) scale(.72)` : `translate(74px,${H - 74}px) scale(.72)`; q.firstElementChild.style.transform = `translate(${t.x * k}px,${-t.y * k}px)`; };
function frame(real) { if (wiped) real = 0;
  let dt = real; if (slowmo > 0) { slowmo -= real; dt = real * 0.22; }
  if (!$('modal').hidden && screen === 'fly') dt = 0;
  if (tut() && screen === 'fly' && sim && sim.phase !== 'rest') { tutorFlight(); if (holding) dt = 0; else if (tut().told.now && !sim.diving) dt = 0; else if (tut().told.now) { tut().told.now = false; coach(null); } }
  if (screen === 'fly') stage();
  if (screen === 'roam') { roamFrame(dt, real); return paint(real); }
  if (sim && sim.phase !== 'rest' && screen === 'fly') {
    const tl = TRAIL_LOOK[save.trail]; if (tl?.puff && sim.phase === 'fly') for (puffs += dt * 60 * tl.rate * 0.55; puffs >= 1; puffs--) { const back = Math.random() * 0.05; world.fx.emit(1, () => ({ x: sim.x - sim.vx * (0.05 + back) + rnd(1.1), y: sim.y - sim.vy * (0.05 + back) + rnd(0.5), z: sim.z - sim.vz * (0.05 + back) + rnd(1.1), vx: rnd(1), vy: (tl.rise || 0) + rnd(0.8), vz: rnd(1), g: tl.fall || 0, drag: 0.8, size: tl.size, grow: tl.grow, max: 1.1 + Math.random() * 0.6, a: 0.85, heart: tl.heart, c: tl.puff[Math.floor(Math.random() * tl.puff.length)] })); }
    if (sim.fizz > 0 && !sim.onThread) world.fx.emit(2, () => ({ x: sim.x - sim.vx * 0.05, y: sim.y, z: sim.z - sim.vz * 0.05, vx: -sim.vx * 0.2 + rnd(3), vy: rnd(3), vz: -sim.vz * 0.2 + rnd(3), g: 3, size: 0.3, grow: 0.5, max: 0.6, a: 0.85, c: Math.random() > 0.5 ? '#ffffff' : '#ffe3a8' }));
    const lean = steerable() && !ptr && save.tilt ? Look.steer() : null; // a finger on the screen always wins
    if (lean) { input.x = lean.x; input.y = lean.y; leanDot(lean); }
    else if (hover && steerable()) { input.x = soften(hover.ix || 0); input.y = soften(hover.iy || 0); }
    else if (steerable() && !ptr) { const kx = (keys.ArrowRight || keys.d || 0) - (keys.ArrowLeft || keys.a || 0), ky = (keys.ArrowUp || keys.w || 0) - (keys.ArrowDown || keys.s || 0); input.x = lerp(input.x, kx, 0.18); input.y = lerp(input.y, climb(ky), 0.18); }
    acc += dt; let n = 0; while (acc >= DT && n++ < 24) { acc -= DT; S.step(sim, input, DT); if (sim.onThread) snapT = sim.t; time = sim.t; while (sim.events.length) react(sim.events.shift()); if (sim.phase === 'rest') break; }
    $('spool').querySelector('i').style.transform = `scaleX(${sim.threadLeft / sim.threadMax})`; $('spool').className = sim.threadLeft < sim.threadMax * 0.28 ? 'low' : ''; if (!path.length || Math.hypot(path[path.length - 1].x - sim.x, path[path.length - 1].z - sim.z) > 3) path.push({ x: sim.x, y: sim.y, z: sim.z });
  } else time += dt;
  if (screen === 'aim') { path.length = 0; if (!ptr) { yaw = clamp(yaw + ((keys.ArrowRight || 0) - (keys.ArrowLeft || 0)) * real * 0.7, -1, 1); if (keys[' ']) pull = Math.min(1, pull + real * 0.6); } }
  A.air(sim && screen === 'fly' && sim.phase === 'fly' ? sim.v : 0);
  pose(dt); shoot(real || 0.001); floatBadge(); glider.getWorldPosition(focus); if (screen === 'done') focus.set(0, 5, -165); else if (sim && screen === 'fly') focus.y *= 0.6;
  world.update(time, dt, camera, focus); if (course) sock.blow(gust(), time); if (course.swirl) world.setWind(gust());
  ribbons(); preview(); shadowDisc(); placeLabels();
  const T0 = R && task(); for (const t of world.targets) t.beam.material.uniforms.o.value = R && screen !== 'done' ? (tut() ? (tour?.kind === 'rings' ? 0 : course.lesson ? 0.25 + 2.6 * clamp((Math.hypot(t.I.x - camera.position.x, t.I.z - camera.position.z) - 70) / 130, 0, 1) /* a blaze from afar that fades as you arrive */ : 1) : R.party ? (partyBeam(t.I.i) ? 1 : 0) : me().card.best[t.I.i] === 100 || (T0 && T0.kind !== 'score' && T0.isl !== t.I.i) ? 0 : screen === 'result' ? 0.2 : 1) : 0;
  if (sim && (screen === 'fly' || screen === 'result')) {
    const d = Math.round(Math.hypot(sim.x - rig.x, sim.z - rig.z)), best = R.haul ? save.rec.haul : isTop() ? save.rec.tLong : R.daily?.kind === 'far' ? save.rec.tChal : save.rec.far; if (meter !== d) { meter = d; $('dnow').textContent = `${d} m`; }
    if (screen === 'fly' && sim.phase !== 'rest') {
      if (!beaten && best > 0 && d > best && R.players.length === 1) { beaten = true; if (best > 100) { shout('New record!'); A.sfx.ring(); } }
      const t = tut() ? '' : beaten ? (isTop() || R.daily?.kind === 'far' ? 'Your longest today' : 'Longest flight yet') : best && R.players.length === 1 ? `Best ${best} m` : ''; if (meterNote !== t) $('dbest').textContent = meterNote = t; $('dist').className = beaten && !tut() ? 'record' : '';
    }
  }
  for (const g of parked) g.visible = g.position.distanceTo(camera.position) < 300;
  if (R && screen !== 'done') { drawMap(); const w = gust(); $('wind').firstElementChild.style.transform = `rotate(${w.angle - (screen === 'fly' ? camYaw + lookX : yaw)}rad)`; }
  paint(real);
}
function paint(real) {
  if (window.scrapwing.quiet) return;
  if (quality < 4) { composer.render(real); watchdog(); } else renderer.render(scene, camera);
}
function loop(now) { requestAnimationFrame(loop); const ms = now - last; last = now; if (window.scrapwing.still) return; pace(ms); if (!document.hidden) Count.tick(ms); frame(Math.min(0.05, ms / 1000)); }

addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) { A.air(0); A.groove(0); A.engine(null); } });
// A small handle for automated checks.
window.scrapwing = { still: false, tilting: Look.working, frame, S, startLevel, startTutorial, startRoam, Ro, get roam() { return F; }, get roamView() { return view; }, boost(on) { boost = on; }, startParty, P, startDaily: () => startDaily(), startTop, startHaul, nextUp, daily, openLevels, openLocker, get state() { return { lookX, lookY, parked: parked.map(g => [g.far, ...g.position.toArray().map(Math.round)]), planes: save.planes, glow: bloom.enabled, screen, sim, R, turn, yaw, pull, course, time, level: quality }; }, set(o) { if ('yaw' in o) yaw = o.yaw; if ('pull' in o) pull = o.pull; if ('input' in o) input = o.input; if ('level' in o) { quality = o.level; resize(); } }, fire, act, startRound, snapCamera() { shoot(5); }, renderer, gl: { scene, camera, renderer } };
try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); } catch {}
openTitle(); shoot(5); requestAnimationFrame(loop); requestAnimationFrame(() => requestAnimationFrame(Native.ready));
Native.onBack(() => { const m = $('modal'); if (!m.hidden) { if (!m.dataset.stay) closeModal(); return true; } if (screen === 'title') return false; (F ? openRoamMenu : openMenu)(); return true; });
// A friend's link opens straight on their challenge.
const invite = SITE && S.readCode(new URLSearchParams(location.search).get('c') || '');
const cameBy = new URLSearchParams(location.search); Count.begin({ before: save.thrown > 0 || (save.roamed || 0) > 0, phone: matchMedia('(pointer: coarse)').matches, via: (cameBy.get('c') ? 1 : 0) | (cameBy.get('party') ? 2 : 0) });
const seatCode = SITE && /^[A-Za-z]{5}$/.exec(new URLSearchParams(location.search).get('party') || '')?.[0].toUpperCase();
if (seatCode) { history.replaceState(null, '', location.pathname); modal(el('h2', { textContent: 'You’re invited!' }), el('p', { textContent: 'A friend wants to play a party game with you.' }), el('button', { id: 'i-go', className: 'big', textContent: 'Join in', onclick: () => joinParty(seatCode) }), el('button', { id: 'i-no', textContent: 'Not now', onclick: closeModal })); }
else if (invite) {
  history.replaceState(null, '', location.pathname);
  modal(el('h2', { textContent: 'You’ve been challenged!' }), el('p', { textContent: `Your friend scored ${invite.score} in ${S.WORLDS[invite.world].name}. Same islands, same wind. Can you beat it?` }), el('button', { id: 'i-go', className: 'big', textContent: 'Take the challenge', onclick: () => { closeModal(); startRound(invite, ['You'], invite); } }), el('button', { id: 'i-no', textContent: 'Just look around', onclick: closeModal }));
}
const go = new URLSearchParams(location.search).get('go');
if (!invite && !seatCode && ['today', 'haul', 'top'].includes(go)) {
  history.replaceState(null, '', location.pathname);
  modal(el('h2', { textContent: { haul: 'Long Haul', today: 'Today’s challenge', top: 'Today’s map' }[go] }), el('p', { textContent: go === 'haul' ? 'One long map, the same for everyone. How far can you fly?' : go === 'top' ? `Eight gliders, six islands, highest score wins.` : `${dailyText(daily())} in ${S.WORLDS[daily().world].name}. The same for everyone.` }), el('button', { id: 'i-go', className: 'big', textContent: 'Take the challenge', onclick: () => { closeModal(); go === 'haul' ? startHaul() : go === 'top' ? play() : startDaily(); } }), el('button', { id: 'i-no', textContent: 'Just look around', onclick: closeModal }));
}
// Turn alerts: keep this phone signed up, and go to the right game when one is tapped.
B.connect && Alerts.again().then(tellMenu); const tapped = SITE && /^[A-Za-z]{5}$/.exec(new URLSearchParams(location.search).get('play') || '')?.[0].toUpperCase(); if (tapped) { history.replaceState(null, '', location.pathname); openMine(tapped); }
const goTo = c => { if (/^[A-Z]{5}$/.test(c) && !(R?.online?.code === c && screen !== 'title')) { stopWaiting(); openMine(c); } }; navigator.serviceWorker?.addEventListener('message', e => goTo(String(e.data?.play || ''))); Native.push?.opened(goTo);
// A fresh Home Screen copy on an iPhone starts empty: offer to bring the player over.
if (SITE && (Native.app || (Alerts.onApple && Alerts.installed())) && !save.thrown && !save.greeted) { save.greeted = 1; store(); modal(el('h2', { textContent: 'Played before?' }), el('p', { textContent: Native.app ? 'If you’ve played on the website, bring your progress with you. There, open Menu, Move my progress, and copy your code.' : 'This copy starts fresh. If you copied your player code in Safari, bring your progress over now.' }), el('button', { id: 'gr-yes', className: 'big', textContent: 'Paste my code', onclick: openMove }), el('button', { id: 'gr-no', textContent: 'I’m new here', onclick: closeModal })); }
