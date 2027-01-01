// Everything you look at except the glider: sky, sea, islands, whale, weather.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as S from './sim.js';
import { KEEP } from './keep.js';

const { ss, noise } = S;
const TAU = Math.PI * 2;
const C = h => new THREE.Color(h);

/* Each world has its own skies. The course picks one.
   mode: 0 water, 1 lava, 2 a sea of cloud. */
const MOODS = [
  [
    { name: 'Trade wind', top: '#1668c9', mid: '#5fb8ee', hor: '#d9f1ee', sun: '#fff0cf', sunI: 3.5, el: 40, az: 38, sky: '#bfe3ff', ground: '#c9b58a', deep: '#04507f', sea: '#0a86a8', shallow: '#4fe0cf', cloud: '#ffffff', shade: '#a9c8e6' },
    { name: 'Golden hour', top: '#2f6fb0', mid: '#f0b48c', hor: '#ffd58c', sun: '#ffc27a', sunI: 4, el: 15, az: 24, sky: '#ffd9b8', ground: '#a77a5a', deep: '#0c5a80', sea: '#1f92a4', shallow: '#78e6c8', cloud: '#fff4de', shade: '#dba49c' },
    { name: 'Pink dusk', top: '#3a4aa6', mid: '#e58bb0', hor: '#ffc59a', sun: '#ffae8c', sunI: 3.6, el: 12, az: -26, sky: '#f3c3e0', ground: '#7d6a94', deep: '#2a4c93', sea: '#3f86bb', shallow: '#86dedb', cloud: '#ffe9e0', shade: '#b48fc4' },
    { name: 'Full moon', top: '#0b1a4e', mid: '#23508f', hor: '#7fb0c9', sun: '#d6e6ff', sunI: 2.9, el: 27, az: 14, sky: '#8fb4f0', ground: '#5f7396', deep: '#062a5c', sea: '#0f5f8c', shallow: '#4fd0cf', cloud: '#b4cbe8', shade: '#48639c', stars: 1 },
  ],
  [
    { name: 'Northern lights', top: '#0a1748', mid: '#1c4a7e', hor: '#74b9c4', sun: '#d8ebff', sunI: 2.8, el: 30, az: 34, sky: '#93bdf0', ground: '#7d95b8', deep: '#04304f', sea: '#0d5a7c', shallow: '#8fe6ee', cloud: '#a6c8de', shade: '#446c98', stars: 1, aurora: 1 },
    { name: 'Crisp morning', top: '#3c8ce0', mid: '#a5d9f6', hor: '#f4faff', sun: '#fff4e0', sunI: 2.9, el: 26, az: -34, sky: '#d2eaff', ground: '#b9cde0', deep: '#0b4f78', sea: '#2a8fae', shallow: '#a8ecef', cloud: '#ffffff', shade: '#b4cfe8' },
    { name: 'Polar sunset', top: '#4a5cb4', mid: '#eea4bc', hor: '#ffdcb4', sun: '#ffc09a', sunI: 3.2, el: 13, az: 22, sky: '#f0cfe6', ground: '#a9a6cc', deep: '#27497f', sea: '#4a86ad', shallow: '#b4e8ea', cloud: '#ffece6', shade: '#b79ccc' },
  ],
  [
    { name: 'Lava night', top: '#170a1f', mid: '#5c1a26', hor: '#e4602a', sun: '#ffb27a', sunI: 2.7, el: 22, az: 28, sky: '#ffa07c', ground: '#ff7a3c', deep: '#1a0a10', sea: '#c23a12', shallow: '#ffb03a', cloud: '#8a4440', shade: '#321823', stars: 0.5, mode: 1 },
    { name: 'Ash sunset', top: '#4b2c50', mid: '#c4583e', hor: '#ffb860', sun: '#ffcf8a', sunI: 3.3, el: 16, az: -22, sky: '#ffc09a', ground: '#e8763f', deep: '#24101a', sea: '#d04a18', shallow: '#ffc04a', cloud: '#e08a68', shade: '#6b3a48', mode: 1 },
  ],
  [
    { name: 'Sugar morning', top: '#4d9df0', mid: '#ffc6e4', hor: '#fff1d2', sun: '#fff0d0', sunI: 2.9, el: 34, az: 32, sky: '#e6e2ff', ground: '#ffd6ea', deep: '#c3a2dc', sea: '#fff2f8', shallow: '#ffffff', cloud: '#ffffff', shade: '#e2bfe2', mode: 2 },
    { name: 'Honey light', top: '#6a8ae0', mid: '#ffb596', hor: '#ffe7a4', sun: '#ffd48a', sunI: 3.3, el: 16, az: -24, sky: '#ffe0c4', ground: '#f2b8a6', deep: '#d78a9c', sea: '#ffe4c0', shallow: '#fff6e4', cloud: '#fff2d8', shade: '#e2a2a4', mode: 2 },
    { name: 'Dream night', top: '#12174e', mid: '#4a48a2', hor: '#c08ad2', sun: '#e6dcff', sunI: 2.8, el: 30, az: 18, sky: '#aaa6f4', ground: '#8f7cc8', deep: '#38387e', sea: '#aaa4ea', shallow: '#d9ccff', cloud: '#c3b8f2', shade: '#5b55a8', stars: 1, mode: 2 },
  ],
  [
    { name: 'High noon', top: '#2a7fd0', mid: '#8fcbe8', hor: '#fbe6bd', sun: '#fff2d0', sunI: 3.4, el: 38, az: 30, sky: '#d8ecff', ground: '#e8b878', deep: '#d79a55', sea: '#eebf7c', shallow: '#ffe0a4', cloud: '#fffaf0', shade: '#e2c4a4', mode: 3 },
    { name: 'Caravan dusk', top: '#4a4f9e', mid: '#ef9a78', hor: '#ffd488', sun: '#ffb877', sunI: 3.8, el: 13, az: -24, sky: '#ffd6c0', ground: '#d98a5c', deep: '#b8633f', sea: '#e59a5e', shallow: '#ffc98a', cloud: '#ffe6cc', shade: '#c98488', mode: 3 },
    { name: 'Desert stars', top: '#0c1244', mid: '#2f3f86', hor: '#b98a9c', sun: '#dfe6ff', sunI: 2.8, el: 28, az: 18, sky: '#9fb2f0', ground: '#8a7c98', deep: '#4c4672', sea: '#8a7f9c', shallow: '#b8a8b4', cloud: '#9c9cc8', shade: '#4c4c86', stars: 1, mode: 3 },
  ],
  [
    { name: 'Witching hour', top: '#150c33', mid: '#3d2a68', hor: '#7fae6a', sun: '#d6ffb8', sunI: 2.6, el: 24, az: -16, sky: '#a596e0', ground: '#5f7a4c', deep: '#12241f', sea: '#2f5a3c', shallow: '#9fd65a', cloud: '#7d6fae', shade: '#2d2350', stars: 0.8 },
    { name: 'Pumpkin dusk', top: '#2b1b4c', mid: '#8a3f66', hor: '#ff9d4a', sun: '#ffb468', sunI: 3.1, el: 14, az: 26, sky: '#e8a8b8', ground: '#7a5a4c', deep: '#1f1d30', sea: '#4c3f52', shallow: '#c98a4c', cloud: '#c97a7c', shade: '#4c2c54', stars: 0.4 },
  ],
  [
    { name: 'Midnight drive', top: '#0a0628', mid: '#3a1470', hor: '#ff4fa8', sun: '#ff9ad6', sunI: 2.6, el: 17, az: 0, sky: '#a88cff', ground: '#ff5fb8', deep: '#0b0726', sea: '#1c1050', shallow: '#38f0ff', cloud: '#7a3fb0', shade: '#25104c', stars: 0.8, mode: 4 },
    { name: 'Laser dawn', top: '#101a5c', mid: '#5a3fc0', hor: '#ffb36a', sun: '#ffd08a', sunI: 3, el: 14, az: 4, sky: '#b8b0ff', ground: '#ff8fa0', deep: '#0d1040', sea: '#24307c', shallow: '#ff5fd0', cloud: '#b87fd8', shade: '#3c2c8c', stars: 0.4, mode: 4 },
  ],
  [
    { name: 'Earthrise', top: '#03040c', mid: '#080b1c', hor: '#1a2038', sun: '#ffffff', sunI: 3.7, el: 30, az: 42, sky: '#9fb4d8', ground: '#8c8c98', deep: '#5c5e6a', sea: '#8e909c', shallow: '#c4c6d0', cloud: '#0a0c18', shade: '#05060e', stars: 1.4, mode: 3, space: 1 },
    { name: 'Far side', top: '#0a0420', mid: '#1c0f44', hor: '#4a3580', sun: '#f0e4ff', sunI: 3.3, el: 24, az: -32, sky: '#b4a4f0', ground: '#8c7cb0', deep: '#4c4470', sea: '#7c72a4', shallow: '#b8aee0', cloud: '#150c30', shade: '#0a0620', stars: 1.4, mode: 3, space: 1 },
  ],
];
// A course can wear another world's scenery: `look` is what you see, `world` is how it flies.
export const lookOf = c => c.look ?? c.world;
export const moodOf = c => { const M = MOODS[lookOf(c)]; return M[c.mood % M.length]; };
export const swatch = w => `linear-gradient(${MOODS[w][0].top},${MOODS[w][0].mid} 48%,${MOODS[w][0].hor} 66%,${MOODS[w][0].sea} 67%,${MOODS[w][0].deep})`;

/* ---------- shared textures and uniforms ---------- */

function makeNoiseTexture() {
  const n = 256, data = new Uint8Array(n * n * 4), rnd = S.rngFrom(77);
  const grids = [8, 16, 32, 64].map(g => ({ g, v: Float32Array.from({ length: g * g }, rnd), v2: Float32Array.from({ length: g * g }, rnd) }));
  const sample = (key, x, y) => {
    let s = 0, a = 0.5;
    for (const G of grids) {
      const u = (x / n) * G.g, v = (y / n) * G.g, i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j;
      const p = f * f * (3 - 2 * f), q = h * h * (3 - 2 * h), at = (a1, b1) => G[key][((b1 + G.g) % G.g) * G.g + ((a1 + G.g) % G.g)];
      s += a * (at(i, j) * (1 - p) * (1 - q) + at(i + 1, j) * p * (1 - q) + at(i, j + 1) * (1 - p) * q + at(i + 1, j + 1) * p * q);
      a *= 0.5;
    }
    return s / 0.9375;
  };
  const H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = sample('v', x, y);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4, dx = H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)], dy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x];
    data[k] = H[y * n + x] * 255; data[k + 1] = 127.5 - dx * 900; data[k + 2] = 127.5 - dy * 900; data[k + 3] = sample('v2', x, y) * 255;
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

const U = {
  uTime: { value: 0 }, uNoise: { value: null }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: C('#fff') },
  uTop: { value: C('#fff') }, uMid: { value: C('#fff') }, uHor: { value: C('#fff') }, uGust: { value: new THREE.Vector2(1, 0) }, uStars: { value: 0 }, uAurora: { value: 0 },
};
const SKY = /* glsl */`
uniform vec3 uTop,uMid,uHor,uSun,uSunCol; uniform sampler2D uNoise; uniform float uTime;
vec3 skyCol(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uHor,uMid,smoothstep(0.,.2,h)); c=mix(c,uTop,smoothstep(.1,.72,h));
  float s=max(dot(d,uSun),0.);
  return c+uSunCol*(pow(s,6.)*.13+pow(s,60.)*.3);
}`;
const TONE = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// Pinched triangles give zero-length normals, which some phone chips turn into broken pixels.
export function mendNormals(root) {
  root.traverse(o => {
    const n = o.geometry?.attributes.normal; if (!n) return;
    for (let i = 0; i < n.count; i++) { const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i)); if (!(l > 0.01)) { n.setXYZ(i, 0, 1, 0); n.needsUpdate = true; } }
  });
}

/* ---------- sky ---------- */

function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: SKY + /* glsl */`varying vec3 d; uniform float uStars,uAurora;
    float h3(vec3 p){ p=fract(p*vec3(.1031,.103,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
    void main(){ vec3 v=normalize(d); vec3 c=skyCol(v);
      if(uStars>0.){ vec3 g=v*95., id=floor(g), f=fract(g)-.5; float k=h3(id); float tw=.65+.35*sin(uTime*2.+k*400.); c+=vec3(.9,.95,1.)*step(.955,k)*smoothstep(.36,.0,length(f))*tw*uStars*(.8+2.2*fract(k*91.))*smoothstep(.02,.14,v.y); }
      if(uAurora>0.&&v.y>.02){ vec2 w=v.xz/(v.y+.22); float wob=texture2D(uNoise,w*.05+uTime*.004).r;
        for(int i=0;i<2;i++){ float fi=float(i); float y=w.y*.42+wob*2.6+fi*.55+w.x*.1; float b=1.-abs(fract(y)-.5)*2.; b=pow(clamp(b,0.,1.),5.);
          float ray=.45+.55*texture2D(uNoise,vec2(w.x*.35+wob+fi*.3,uTime*.012)).r; vec3 q=mix(vec3(.12,1.,.55),vec3(.62,.25,1.),clamp(v.y*1.5+fi*.25,0.,1.)); c+=q*b*ray*1.25*uAurora*smoothstep(.015,.12,v.y)*smoothstep(1.,.45,v.y); } }
      float s=dot(v,uSun); c+=uSunCol*smoothstep(.9991,.9996,s)*3.;
      vec2 q=v.xz/(v.y+.18); float n=texture2D(uNoise,q*.09+uTime*.0006).r*texture2D(uNoise,q*vec2(.05,.21)-uTime*.0009).a;
      c=mix(c,mix(uHor,vec3(1.),.55),smoothstep(.25,.52,n)*.5*smoothstep(.04,.35,v.y));
      gl_FragColor=vec4(c,1.); ${TONE} }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), m);
  sky.frustumCulled = false; sky.renderOrder = -10;
  return sky;
}

/* Cumulus: a pile of soft balls eaten away by noise, lit by comparing density towards the sun. */
function cloudTexture(seed) {
  const W = 256, H = 144, r = S.rngFrom(seed), puffs = [];
  const n = 13 + r() * 8;
  for (let i = 0; i < n; i++) {
    const x = (r() + r()) / 2, rad = 0.09 + 0.17 * r() * (1 - Math.abs(x - 0.5) * 1.5);
    puffs.push([0.12 + x * 0.76, 0.22 + rad * 0.55 + r() * 0.34 * (1 - Math.abs(x - 0.5) * 2), rad]);
  }
  const D = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, X = u * 9 + seed * 3.1, Y = v * 5;
    let d = 0;
    for (const [px, py, pr] of puffs) { const q = Math.hypot((u - px) * 1.15, (v - py) * 0.66) / pr; if (q < 1) d = Math.max(d, 1 - q * q); }
    d -= 0.2 + 0.26 * (noise(X, Y) * 0.55 + noise(X * 2.3, Y * 2.3) * 0.3 + noise(X * 5, Y * 5) * 0.22);
    D[y * W + x] = d * ss(0.13, 0.27, v);
  }
  const px = new Uint8Array(W * H * 4), at = (x, y) => D[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let occ = 0; for (let k = 1; k <= 6; k++) occ += Math.max(0, at(x + k * 2, y + k * 4));
    const k = (y * W + x) * 4, a = Math.pow(ss(0.0, 0.42, at(x, y)), 0.85);
    px[k] = 255 * Math.max(0, Math.min(1, 1.12 - occ * 0.17 + (y / H - 0.5) * 0.45 + 0.35 * at(x, y))); px[k + 1] = px[k + 2] = 0; px[k + 3] = a * 255;
  }
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
function makeClouds() {
  const g = new THREE.Group(), r = S.rngFrom(5), tex = [1, 2, 3, 4, 5].map(cloudTexture);
  const uC = { value: C('#fff') }, uS = { value: C('#fff') };
  const mats = tex.map(t => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...U, t: { value: t }, uC, uS },
    vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: SKY + `uniform sampler2D t; uniform vec3 uC,uS; varying vec2 u; varying vec3 w;
    void main(){ vec4 c=texture2D(t,u); vec3 d=normalize(w); vec3 k=mix(uS,uC,smoothstep(.0,.95,c.r));
      k+=uSunCol*pow(max(dot(d,uSun),0.),10.)*(1.-c.a)*.9; k=mix(k,skyCol(normalize(vec3(d.x,max(d.y,.02),d.z))),clamp(length(w)/2600.,0.,.62));
      gl_FragColor=vec4(k,c.a*.96); ${TONE} }`,
  }));
  const list = [];
  for (let i = 0; i < 26; i++) {
    const far = i < 17, a = far ? (i / 17) * TAU + r() * 0.3 : (r() - 0.5) * 2.4, d = far ? 950 + r() * 700 : 420 + r() * 260;
    const w = far ? 330 + r() * 360 : 110 + r() * 110;
    list.push({ x: Math.sin(a) * d, y: far ? w * 0.13 + r() * 120 : 120 + r() * 110, z: -Math.cos(a) * d, w, m: mats[i % 5], d });
  }
  list.sort((a, b) => b.d - a.d).forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.56), c.m);
    m.position.set(c.x, c.y, c.z); m.scale.setScalar(c.w); m.lookAt(0, c.y * 0.5, 0); m.renderOrder = -5 + i * 0.01; m.frustumCulled = true;
    g.add(m);
  });
  g.mats = mats; g.tint = M => { uC.value.set(M.cloud); uS.value.set(M.shade); };
  return g;
}

/* ---------- sea ---------- */

const MAP = { x: 0, z: -180, size: 620, n: 768 };
function depthMap(course) {
  const { n, size } = MAP, d = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = MAP.x + (i / (n - 1) - 0.5) * size, z = MAP.z + (j / (n - 1) - 0.5) * size;
    let h = x * x + z * z < 2500 ? S.homeHeight(x, z) : S.FLOOR;
    for (const I of course.islands) {
      if (I.T.moving) continue;
      const dx = x - I.x, dz = z - I.z;
      if (dx * dx + dz * dz < I.T.R * I.T.R) h = Math.max(h, I.T.h(...S.toLocal(I, x, z), 0));
    }
    d[j * n + i] = Math.max(0, Math.min(255, ((h + 7) / 9) * 255));
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
const FARMAP = { x: 0, z: -640, size: 2500, n: 1024 }, farMaps = [];
function farDepth(world) {
  if (farMaps[world]) return farMaps[world];
  const { n, size } = FARMAP, d = new Uint8Array(n * n), step = size / (n - 1);
  for (const I of S.farIslands(world)) {
    const i0 = Math.floor((I.x - I.R - FARMAP.x + size / 2) / step), j0 = Math.floor((I.z - I.R - FARMAP.z + size / 2) / step), m = Math.ceil((2 * I.R) / step) + 1;
    for (let j = j0; j <= j0 + m; j++) for (let i = i0; i <= i0 + m; i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const x = FARMAP.x - size / 2 + i * step, z = FARMAP.z - size / 2 + j * step; if ((x - I.x) ** 2 + (z - I.z) ** 2 > I.R * I.R) continue;
      d[j * n + i] = Math.max(d[j * n + i], Math.min(255, Math.max(0, ((I.h(...S.toLocal(I, x, z)) + 7) / 9) * 255)));
    }
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return (farMaps[world] = t);
}
function makeSea() {
  const u = { ...U, uDepth: { value: null }, uFar: { value: null }, uDeep: { value: C('#000') }, uSea: { value: C('#000') }, uShallow: { value: C('#000') }, uMov: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 9999, 1, 0)) }, uMovS: { value: [0, 1, 2].map(() => new THREE.Vector2(1, 1)) }, uMode: { value: 0 }, uSand: { value: C('#ffe6b0') }, uBlob: { value: new THREE.Vector4(0, 0, 0, 0) }, uRoam: { value: new THREE.Vector4(0, 0, 1, 0) } };
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: SKY + /* glsl */`
    uniform sampler2D uDepth,uFar; uniform vec3 uDeep,uSea,uShallow,uSand; uniform vec4 uMov[3]; uniform vec2 uMovS[3]; uniform float uMode; uniform vec4 uBlob,uRoam; varying vec3 w;
    void main(){
      vec3 toCam=cameraPosition-w; float dist=length(toCam); vec3 V=toCam/dist; vec2 p=w.xz; float t=uTime;
      vec4 a=texture2D(uNoise,p*.021+vec2(t*.008,t*.005)), b=texture2D(uNoise,p*.063-vec2(t*.014,-t*.009)), c=texture2D(uNoise,p*.19+vec2(-t*.03,t*.024)), e=texture2D(uNoise,p*.0045+t*.0012);
      float near=1./(1.+dist*.012);
      vec2 nn=(a.gb-.5)*.55+(b.gb-.5)*.5*sqrt(near)+(c.gb-.5)*.5*near;
      vec3 N=normalize(vec3(nn.x*.62,1.,nn.y*.62));
      vec2 m=(p-vec2(${MAP.x.toFixed(1)},${MAP.z.toFixed(1)}))/${MAP.size.toFixed(1)}+.5;
      float h=-7.; if(uRoam.w>.5){ vec2 m3=(p-uRoam.xy)/uRoam.z+.5; if(m3.x>0.&&m3.x<1.&&m3.y>0.&&m3.y<1.) h=texture2D(uFar,m3+nn*.0005).r*9.-7.; } else if(m.x>0.&&m.x<1.&&m.y>0.&&m.y<1.) h=texture2D(uDepth,m+nn*.0012).r*9.-7.; else { vec2 m2=(p-vec2(${FARMAP.x.toFixed(1)},${FARMAP.z.toFixed(1)}))/${FARMAP.size.toFixed(1)}+.5; if(m2.x>0.&&m2.x<1.&&m2.y>0.&&m2.y<1.) h=texture2D(uFar,m2+nn*.0004).r*9.-7.; }
      float depth=max(-h,0.);
      float wd=9.; for(int i=0;i<3;i++){ vec4 m4=uMov[i]; vec2 o=p-m4.xy; wd=min(wd,length(vec2(o.x*m4.z+o.y*m4.w,o.x*m4.w-o.y*m4.z)/uMovS[i])); }
      vec3 col;
      if(uMode<.5){
      vec3 body=mix(uSea,uDeep,smoothstep(2.6,6.9,depth)); body=mix(uShallow,body,smoothstep(.5,4.6,depth)); body=mix(uSand,body,smoothstep(-.1,1.5,depth)*.75+.25);
      body*=.82+.36*e.r;                                        // cloud shadows drifting over the sea
      float web=1.-abs(b.r-c.a)*5.; body+=uSunCol*smoothstep(.55,1.,web)*.16*exp(-depth*.5);   // caustics
      body+=uShallow*max(a.r-.5,0.)*.5*near;                    // light through the swell
      float f=.03+.97*pow(clamp(1.-dot(N,V),0.,1.),5.); f=min(f,.72);
      vec3 R=reflect(-V,N); R.y=abs(R.y)+.02; col=mix(body,skyCol(normalize(R)),f);
      vec3 H=normalize(V+uSun); float gl=pow(max(dot(normalize(vec3(nn.x*1.5,1.,nn.y*1.5)),H),0.),420.);
      col+=uSunCol*min(gl*5.,3.);
      float line=smoothstep(.34,.06,depth+(b.r-.5)*.7);
      float roll=smoothstep(.72,1.,sin(depth*2.6+t*1.05+a.r*7.))*smoothstep(4.2,.6,depth)*smoothstep(.36,.6,c.r+.1);
      float wf=smoothstep(1.22,1.0,wd+(b.r-.5)*.3)+smoothstep(.8,1.,sin(wd*17.-t*1.6))*smoothstep(1.9,1.1,wd)*.5*c.a;
      float caps=smoothstep(.7,.8,a.r*.6+b.r*.45)*.35*near;
      col=mix(col,mix(vec3(1.),uHor,.25),clamp(line+roll*.7+wf+caps,0.,1.)*.92);
      } else if(uMode<1.5){ // lava: dark crust, bright cracks, hottest against the rocks
        vec2 fl=p+(a.gb-.5)*16.; float k1=texture2D(uNoise,fl*.017+vec2(t*.0025,0.)).r, k2=texture2D(uNoise,fl*.0062-vec2(0.,t*.0015)).a;
        float crack=(1.-smoothstep(0.,.035+.02*near,abs(k1-.5)))*.85+(1.-smoothstep(0.,.05,abs(k2-.5)))*.75;
        float hot=clamp(crack*(.75+.35*sin(t*.8+a.r*11.))+smoothstep(3.4,.3,depth+(b.r-.5)*2.)+smoothstep(1.5,1.,wd)*.9,0.,1.);
        vec3 crust=uDeep*(.7+1.5*c.r)+uSea*.05; crust+=skyCol(normalize(vec3(-V.x,abs(V.y)+.1,-V.z)))*pow(clamp(1.-V.y,0.,1.),5.)*.35;
        col=mix(crust,mix(uSea,uShallow*1.55,hot*hot),smoothstep(.08,.75,hot));
      } else if(uMode>3.5){ // neon: black glass with a glowing grid
        vec3 Rn=reflect(-V,N); Rn.y=abs(Rn.y)+.02; col=mix(uDeep*(.7+.6*e.r),skyCol(normalize(Rn)),clamp(.12+pow(clamp(1.-V.y,0.,1.),4.)*.6,0.,.7));
        vec2 gp=(p+nn*.9)/14., gw=fwidth(gp)*1.2+.012; vec2 gl2=abs(fract(gp-.5)-.5); vec2 ln=1.-smoothstep(vec2(0.),gw+.014,gl2); float grid=max(ln.x,ln.y)*exp(-dist*.0032);
        float pulse=.65+.6*pow(max(sin(length(p)*.045-t*1.6),0.),6.); vec3 gc=mix(uShallow,uHor,.5+.5*sin(p.x*.012+p.y*.008)); col+=gc*grid*pulse*1.15;
        float rim=smoothstep(1.7,.2,depth)+smoothstep(1.3,1.02,wd)+smoothstep(.85,1.,sin(wd*17.-t*2.))*smoothstep(2.1,1.1,wd)*.5; col+=uShallow*clamp(rim,0.,1.)*1.1;
      } else if(uMode>2.5){ // sand or moon dust: long ripples, no reflections
        float w1=sin(p.x*.11+p.y*.05+a.r*9.+e.r*14.), w2=sin(p.x*.75+p.y*.34+a.r*8.)*near; vec3 M=normalize(vec3(cos(p.x*.11+p.y*.05+a.r*9.+e.r*14.)*.34+(b.g-.5)*.9*near+cos(p.x*.75+p.y*.34+a.r*8.)*.2*near,1.,(e.b-.5)*1.4+(b.b-.5)*.9*near));
        float li=clamp(dot(M,uSun)*1.5+.12,0.,1.3); col=mix(uDeep,uSea,smoothstep(.1,.75,li)); col=mix(col,uShallow,smoothstep(.7,1.25,li)*.8); col*=.86+.28*e.r; col+=uSunCol*smoothstep(.74,.8,c.r)*near*.12;
        col=mix(col,uShallow,clamp(smoothstep(2.6,.1,depth+(b.r-.5)*1.4)*.7+smoothstep(1.35,1.,wd+(b.r-.5)*.3)*.8,0.,1.));
      } else { // cloud: soft heaps, lit from the side
        vec3 M=normalize(vec3((a.g-.5)*1.5+(e.g-.5)*2.4+(b.g-.5)*.6*near,1.,(a.b-.5)*1.5+(e.b-.5)*2.4+(b.b-.5)*.6*near));
        float n=e.r*.5+a.r*.35+b.r*.15, li=dot(M,uSun); col=mix(uDeep,uSea,smoothstep(.36,.66,n+(li-.4)*.3)); col+=uSunCol*pow(max(li,0.),3.)*.13;
        col=mix(col,uShallow,clamp(smoothstep(3.6,.2,depth+(b.r-.5)*2.6)+smoothstep(1.45,1.02,wd+(b.r-.5)*.4),0.,1.)*.75);
      }
      if(uBlob.w>0.){ float s=length(p-uBlob.xy)/uBlob.z; col*=1.-uBlob.w*smoothstep(1.,.25,s); }
      vec3 d=-V; col=mix(col,skyCol(normalize(vec3(d.x,.004,d.z))),1.-exp(-pow(dist*.00115,2.)));
      gl_FragColor=vec4(col,1.); ${TONE} }`,
  });
  const g = new THREE.CircleGeometry(2600, 48); g.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(g, m); sea.frustumCulled = false; sea.u = u;
  return sea;
}

/* ---------- land ---------- */

const LOOK = [
  {
    home: { sand: '#f3dba4', gA: '#6fa83a', gB: '#a5cb52', rA: '#b98a62', rB: '#8c5f4a', grass: 1 },
    sandbar: { sand: '#ffe3a6', gA: '#7fae45', gB: '#b4cf62', rA: '#e6c58c', rB: '#cda571', grass: 0.25 },
    mesa: { sand: '#f6d9a0', gA: '#5f9e3c', gB: '#9cc650', rA: '#d98455', rB: '#a4513a', grass: 1 },
    arch: { sand: '#fbe0ab', gA: '#74a944', gB: '#a9cb5c', rA: '#d8c3a2', rB: '#a38c78', grass: 0.5 },
    volcano: { sand: '#5a4c4b', gA: '#4f8a3d', gB: '#86b14a', rA: '#6a5550', rB: '#3f3436', grass: 0.8, hot: 1 },
    lighthouse: { sand: '#e9d3a4', gA: '#6ba244', gB: '#a3c65a', rA: '#a7a39c', rB: '#77736f', grass: 0.8 },
    needle: { sand: '#f6d9a0', gA: '#5f9e3c', gB: '#a8cf58', rA: '#e2b06e', rB: '#b06a42', grass: 1 },
    gap: { sand: '#fbe0ab', gA: '#6aa53f', gB: '#a2c854', rA: '#c98a68', rB: '#8d5348', grass: 1 },
    bowl: { sand: '#fbe0ab', gA: '#79b040', gB: '#b8d864', rA: '#cfc0a8', rB: '#988878', grass: 1 },
    mill: { sand: '#f3dba4', gA: '#74ae3e', gB: '#b9d65c', rA: '#c4b292', rB: '#94806c', grass: 0.8 },
  },
  {
    home: { sand: '#dbeaf6', gA: '#f6fbff', gB: '#d5e6f5', rA: '#86b4d8', rB: '#4d7fb0', grass: 1 },
    mesa: { sand: '#d3e6f4', gA: '#ffffff', gB: '#dcebf8', rA: '#8fd0ea', rB: '#4a94c8', grass: 1 },
    volcano: { sand: '#c6d6e4', gA: '#ffffff', gB: '#d5e4f2', rA: '#7d93ad', rB: '#56698a', grass: 1 },
    needle: { sand: '#d3e6f4', gA: '#ffffff', gB: '#dcebf8', rA: '#a6e4f2', rB: '#58a6d6', grass: 1 },
  },
  {
    home: { sand: '#4a3a3c', gA: '#6a4a3c', gB: '#8f5f3a', rA: '#5c484a', rB: '#2e2329', grass: 0.8, glow: 1 },
    mesa: { sand: '#43353a', gA: '#7a4c36', gB: '#a8653a', rA: '#6b4a48', rB: '#33242b', grass: 0.8, glow: 1 },
    volcano: { sand: '#33282d', gA: '#4a3432', gB: '#63423a', rA: '#4a383b', rB: '#241a20', grass: 0.5, hot: 1, glow: 1.6 },
    sandbar: { sand: '#6a5552', gA: '#7a5340', gB: '#9a6a48', rA: '#5c484a', rB: '#2e2329', grass: 0.3 },
  },
  {
    home: { sand: '#ffeaf3', gA: '#8fdcae', gB: '#cdf0b4', rA: '#ecc6ea', rB: '#b594df', grass: 1 },
    mesa: { sand: '#fff3e0', gA: '#ff9fc8', gB: '#ffc9e0', rA: '#fff0d4', rB: '#d9905e', grass: 1 },
    volcano: { sand: '#f0dcf6', gA: '#a4e0d0', gB: '#d6f2c6', rA: '#c9b0ee', rB: '#8f7bd0', grass: 0.8, hot: 1 },
    needle: { sand: '#fff3e0', gA: '#ffd36a', gB: '#ffe9a0', rA: '#ffffff', rB: '#ff8fb4', grass: 1 },
    gap: { sand: '#ffeaf3', gA: '#8fdcae', gB: '#cdf0b4', rA: '#a9d6f4', rB: '#8a9be4', grass: 1 },
  },
  {
    home: { sand: '#f4d294', gA: '#e6b96e', gB: '#d9c07a', rA: '#d98a56', rB: '#a8543a', grass: 0.7 },
    sandbar: { sand: '#f8dca0', gA: '#7fae45', gB: '#b4cf62', rA: '#e6c58c', rB: '#cda571', grass: 0.8 },
    mesa: { sand: '#f4d294', gA: '#dca860', gB: '#e8c582', rA: '#e07a48', rB: '#9c4030', grass: 0.8 },
    needle: { sand: '#f4d294', gA: '#ffd67a', gB: '#ffe6a4', rA: '#f0cc8c', rB: '#c4915a', grass: 0.8 },
  },
  {
    home: { sand: '#6a5f52', gA: '#4c6238', gB: '#7f8c46', rA: '#6c5f7c', rB: '#3c3450', grass: 1 },
    mesa: { sand: '#6a5f52', gA: '#46603a', gB: '#76884a', rA: '#80789a', rB: '#4a4268', grass: 1 },
    volcano: { sand: '#4a4440', gA: '#3f5434', gB: '#667a3c', rA: '#4a4058', rB: '#2a2438', grass: 0.8, hot: 1, glow: 1.2, vein: '#7dff3c' },
  },
  {
    home: { sand: '#3a2c74', gA: '#2c2a6c', gB: '#4a3a9c', rA: '#3c2a7a', rB: '#1c1444', grass: 1, glow: 0.9, vein: '#ff3fb4' },
    mesa: { sand: '#3a2c74', gA: '#2a3c84', gB: '#3f62b8', rA: '#2f2470', rB: '#170f3c', grass: 1, glow: 1.2, vein: '#38e8ff' },
    volcano: { sand: '#2a1f5c', gA: '#3c2a7a', gB: '#5a3fa0', rA: '#2c2060', rB: '#150d36', grass: 0.7, hot: 1, glow: 1.6, vein: '#8cff4c' },
    needle: { sand: '#3a2c74', gA: '#4a3a9c', gB: '#6c50c4', rA: '#3c2a7a', rB: '#1c1444', grass: 1, glow: 1.5, vein: '#ffd23f' },
  },
  {
    home: { sand: '#b4b6c0', gA: '#9c9ea8', gB: '#c8cad2', rA: '#8c8e9a', rB: '#5c5e6a', grass: 0.8 },
    mesa: { sand: '#a8aab4', gA: '#b4b6c0', gB: '#d4d6de', rA: '#9a9ca8', rB: '#62646f', grass: 1 },
    volcano: { sand: '#8c8e9a', gA: '#a4a6b0', gB: '#c0c2cc', rA: '#84869a', rB: '#50525e', grass: 0.8, hot: 1 },
    needle: { sand: '#a8aab4', gA: '#e8eaf2', gB: '#ffffff', rA: '#f4f4f8', rB: '#d9482f', grass: 1 },
  },
];
function landMaterial(key, world) {
  const L = LOOK[world][key] || LOOK[world].home, u = {};
  for (const k of ['sand', 'gA', 'gB', 'rA', 'rB']) u['u_' + k] = { value: C(L[k]) };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.55 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uNoise: U.uNoise });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D uNoise; uniform vec3 u_sand,u_gA,u_gB,u_rA,u_rB; float gRock;')
      .replace('#include <color_fragment>', /* glsl */`
      vec3 wn=vWN/max(length(vWN),.001); vec4 big=texture2D(uNoise,vW.xz*.013), mid=texture2D(uNoise,vW.xz*.07), fine=texture2D(uNoise,vW.xz*.31);
      vec4 side=texture2D(uNoise,vec2((vW.x+vW.z)*.05,vW.y*.09));
      float strata=sin(vW.y*1.5+side.r*7.)*.5+.5;
      vec3 rock=mix(u_rA,u_rB,smoothstep(.2,.8,strata*.6+side.a*.5)); rock*=.72+.56*texture2D(uNoise,vec2((vW.x-vW.z)*.13,vW.y*.2)).r;
      vec3 grass=mix(u_gA,u_gB,smoothstep(.3,.7,mid.r*.6+big.r*.4)); grass*=.82+.36*fine.r;
      vec3 sand=u_sand*(.9+.2*fine.r); sand*=mix(.72,1.,smoothstep(.1,.75,vW.y+(mid.r-.5)*.5));
      float g=smoothstep(1.5,2.3,vW.y+(mid.r-.5)*2.4)*step(.01,float(${L.grass.toFixed(2)}))*smoothstep(1.-float(${L.grass.toFixed(2)})-.12,1.-float(${L.grass.toFixed(2)})+.12,big.a*.5+mid.a*.5+${L.grass > 0.7 ? '.5' : '.12'});
      ${L.hot ? 'g*=smoothstep(17.,9.,vW.y+mid.r*6.);' : ''}
      vec3 k=mix(sand,grass,g); gRock=smoothstep(.86,.68,wn.y+(mid.r-.5)*.22); ${L.hot ? 'gRock=max(gRock,smoothstep(8.,15.,vW.y+mid.r*5.));' : ''}
      k=mix(k,rock,gRock); diffuseColor.rgb=k;`)
      .replace('#include <normal_fragment_maps>', `vec4 dn=texture2D(uNoise,mix(vW.xz,vec2(vW.x+vW.z,vW.y),gRock)*.12); vec4 dn2=texture2D(uNoise,mix(vW.xz,vec2(vW.x-vW.z,vW.y),gRock)*.37);
      normal=normalize(normal+(viewMatrix*vec4(vec3(dn.g-.5,0.,dn.b-.5)*.9+vec3(dn2.g-.5,0.,dn2.b-.5)*.6,0.)).xyz*(.25+gRock*.75));`);
    // embers showing through the rock
    if (L.glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `float vein=1.-smoothstep(0.,.05,abs(texture2D(uNoise,vec2((vW.x+vW.z)*.035,vW.y*.05+vW.x*.01)).r-.5)); totalEmissiveRadiance+=vec3(${(L.vein ? C(L.vein).multiplyScalar(1.5) : new THREE.Color(1.9, 0.42, 0.05)).toArray().map(v => v.toFixed(3)).join(',')})*vein*(.25+.75*gRock)*${(L.glow * 0.8).toFixed(2)};`);
  };
  m.customProgramCacheKey = () => 'land' + key + world;
  return m;
}

// A disc whose rings bunch up where the ground is steep, so cliffs stay crisp.
function landGeometry(h, R, place, rings = 84, seg = 128) {
  const prof = [0]; let last = h(0, 0);
  const K = 400;
  for (let i = 1; i <= K; i++) {
    const r = (i / K) * R; let s = 0; for (let a = 0; a < 6; a++) s += h(Math.cos(a) * r, Math.sin(a) * r) / 6;
    prof.push(prof[i - 1] + Math.hypot(R / K, (s - last) * 1.2) * (s < -2.5 ? 0.15 : 1)); last = s;
  }
  const radii = []; let k = 0;
  for (let i = 1; i <= rings; i++) { const want = (i / rings) * prof[K]; while (k < K && prof[k] < want) k++; radii.push((k / K) * R); }
  const pos = [], idx = [], push = (u, w) => { const [x, z] = place(u, w); pos.push(x, h(u, w), z); };
  push(0, 0);
  for (const r of radii) for (let a = 0; a < seg; a++) push(Math.cos((a / seg) * TAU) * r, Math.sin((a / seg) * TAU) * r);
  for (let a = 0; a < seg; a++) idx.push(0, 1 + a, 1 + ((a + 1) % seg));
  for (let i = 0; i < rings - 1; i++) for (let a = 0; a < seg; a++) {
    const p = 1 + i * seg + a, q = 1 + i * seg + ((a + 1) % seg); idx.push(p, p + seg, q, q, p + seg, q + seg);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
const landMats = {};
export const landMat = (k, w) => (landMats[k + w] ??= landMaterial(k, w));

/* ---------- plants and rocks ---------- */

const paint = (g, fn) => {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(k, p.getX(i), p.getY(i), p.getZ(i), i); k.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
};
const strip = g => { for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n); return g.index ? g.toNonIndexed() : g; };

function palmGeometry() {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -0.6, 0), new THREE.Vector3(0.2, 3, 0), new THREE.Vector3(1.5, 6.6, 0.2));
  const trunk = new THREE.TubeGeometry(curve, 14, 0.24, 7, false), tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) { // taper, with rings
    const r = Math.floor(i / 8), c = curve.getPoint(r / 14), k = (1.15 - r * 0.042) * (r % 2 ? 0.86 : 1.06);
    tp.setXYZ(i, c.x + (tp.getX(i) - c.x) * k, tp.getY(i), c.z + (tp.getZ(i) - c.z) * k);
  }
  trunk.computeVertexNormals();
  paint(trunk, (k, x, y) => k.set('#9a7350').multiplyScalar(0.75 + 0.35 * ((y * 2.1) % 1)));
  const parts = [strip(trunk)], top = curve.getPoint(1);
  for (let f = 0; f < 11; f++) {
    const a = (f / 11) * TAU + (f % 2) * 0.2, L = 3.1 + (f % 3) * 0.35, lift = f % 2 ? 0.75 : 0.35, pos = [], idx = [], n = 9;
    for (let i = 0; i <= n; i++) {
      const s = i / n, x = L * s * (1 - 0.16 * s), y = lift * Math.sin(s * 2) * 1.2 - 2.5 * s * s * (f % 2 ? 0.7 : 1), w = 0.62 * Math.sin(Math.PI * Math.min(1, s * 0.9 + 0.12)) * (i % 2 ? 1 : 0.72);
      for (const e of [-1, 0, 1]) { const lx = x - Math.abs(e) * 0.1, lz = e * w, ly = y - Math.abs(e) * w * 0.55; pos.push(top.x + Math.cos(a) * lx - Math.sin(a) * lz, top.y + ly, top.z + Math.sin(a) * lx + Math.cos(a) * lz); }
      if (i < n) { const b = i * 3; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    paint(g, (k, x, y, z, i) => k.set(i % 3 === 1 ? '#a8cc58' : '#4f9440').multiplyScalar(0.72 + 0.4 * (Math.floor(i / 3) / n)));
    parts.push(strip(g));
  }
  for (let i = 0; i < 4; i++) { const n = new THREE.IcosahedronGeometry(0.24, 1); n.translate(top.x + Math.cos(i * 1.6) * 0.3, top.y - 0.28, top.z + Math.sin(i * 1.6) * 0.3); parts.push(strip(paint(n, k => k.set('#7a4e2c')))); }
  return mergeGeometries(parts);
}
function pineGeometry() {
  const parts = [strip(paint(new THREE.CylinderGeometry(0.2, 0.3, 2.2, 7).translate(0, 0.6, 0), k => k.set('#6b4a3a')))];
  for (let i = 0; i < 4; i++) {
    const R = 1.75 - i * 0.38, g = new THREE.ConeGeometry(R, 1.9, 14, 4), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const x = p.getX(j), z = p.getZ(j), y = p.getY(j), q = Math.hypot(x, z) / R; p.setXYZ(j, x * (1 + 0.12 * noise(x * 4 + i, z * 4)), y + 2 + i * 1.12 - q * q * 0.25, z * (1 + 0.12 * noise(z * 4, x * 4 + i))); }
    g.computeVertexNormals(); parts.push(strip(paint(g, (k, x, y, z) => k.set('#2c6a62').lerp(C('#ffffff'), ss(0.15, 0.75, (y - 1.3 - i * 1.12) / 1.7 + 0.28 * noise(x * 3, z * 3))))));
  }
  return mergeGeometries(parts);
}
function charredGeometry() {
  const parts = [], limb = (a, b, c, r0) => { const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, b, c), 8, r0, 6), p = g.attributes.position, cv = new THREE.QuadraticBezierCurve3(a, b, c); for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 7) / 8, o = cv.getPoint(t), k = 1 - t * 0.75; p.setXYZ(i, o.x + (p.getX(i) - o.x) * k, o.y + (p.getY(i) - o.y) * k, o.z + (p.getZ(i) - o.z) * k); } g.computeVertexNormals(); parts.push(strip(paint(g, (k, x, y) => k.set('#2b2024').lerp(new THREE.Color(2.4, 0.62, 0.08), ss(3.4, 5.8, y) * 0.9)))); };
  const v = (x, y, z) => new THREE.Vector3(x, y, z); limb(v(0, -0.4, 0), v(0.3, 1.8, 0.1), v(0, 4.4, 0), 0.3);
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, y = 1.9 + i * 0.4, L = 1.7 - i * 0.12; limb(v(0.1, y, 0), v(Math.cos(a) * L * 0.6, y + 0.4, Math.sin(a) * L * 0.6), v(Math.cos(a) * L, y + 1.6, Math.sin(a) * L), 0.13); }
  return mergeGeometries(parts);
}
function candyTreeGeometry() {
  const parts = [strip(paint(new THREE.CylinderGeometry(0.17, 0.27, 4, 10, 12).translate(0, 1.5, 0), (k, x, y) => k.set(Math.sin(y * 5 + Math.atan2(x, 0.1) * 1.5) > 0 ? '#fff6ee' : '#ff8fb8')))];
  for (const [x, y, z, q] of [[0, 4.2, 0, 1.35], [1.05, 3.7, 0.3, 0.9], [-0.95, 3.8, 0.4, 0.95], [0.1, 3.7, -1, 0.92], [0.2, 5.3, 0, 0.85]]) {
    const g = new THREE.IcosahedronGeometry(q, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.1 * noise(p.getX(i) * 3 + x * 7, p.getY(i) * 3 + p.getZ(i) * 3); p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k + y, p.getZ(i) * k + z); }
    g.computeVertexNormals(); parts.push(strip(paint(g, (k, X, Y) => k.set('#e87fc0').lerp(C('#ffe3f2'), ss(2.9, 5.6, Y)))));
  }
  return mergeGeometries(parts);
}
function cactusGeometry() {
  const parts = [], rib = (x, y, z, q, h, rx = 0, rz = 0) => { const g = new THREE.CapsuleGeometry(q, h, 6, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.1 * Math.cos(a * 10); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.rotateX(rx).rotateZ(rz).translate(x, y, z); g.computeVertexNormals(); parts.push(strip(paint(g, (k, X, Y, Z, i) => k.set('#3f8f4c').lerp(C('#9ccc62'), 0.25 + 0.25 * Math.sin(i * 1.3) + ss(2, 6, Y) * 0.35)))); };
  rib(0, 2.2, 0, 0.62, 3.8); rib(1.05, 2.3, 0, 0.32, 0.9, 0, 1.57); rib(1.65, 3.1, 0, 0.34, 1.4); rib(-0.95, 1.7, 0, 0.3, 0.8, 0, 1.57); rib(-1.45, 2.3, 0, 0.32, 1.1);
  const f = new THREE.IcosahedronGeometry(0.3, 1).translate(0, 4.8, 0); parts.push(strip(paint(f, k => k.set('#ff5f8f')))); return mergeGeometries(parts);
}
function pumpkinGeometry() {
  const g = new THREE.SphereGeometry(0.85, 30, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.09 * Math.cos(a * 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.78 + 0.55, p.getZ(i) * k); } g.computeVertexNormals();
  const parts = [strip(paint(g, (k, x, y, z) => k.set('#c4500f').lerp(C('#ff9a2e'), 0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 9)))), strip(paint(new THREE.CylinderGeometry(0.08, 0.15, 0.4, 7).translate(0.05, 1.35, 0), k => k.set('#5a6a2c')))];
  const glow = new THREE.Color(3, 1.9, 0.3); for (const [x, y, w, h] of [[-0.28, 0.72, 0.2, 0.2], [0.28, 0.72, 0.2, 0.2], [0, 0.34, 0.62, 0.15]]) parts.push(strip(paint(new THREE.BoxGeometry(w, h, 0.12).translate(x, y, 0.84), k => k.copy(glow)))); return mergeGeometries(parts);
}
function graveGeometry() {
  const s1 = new THREE.Shape(); s1.moveTo(-0.5, 0); s1.lineTo(-0.5, 1); s1.absarc(0, 1, 0.5, Math.PI, 0, true); s1.lineTo(0.5, 0); const g = new THREE.ExtrudeGeometry(s1, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 10 }).translate(0, -0.1, -0.1);
  return mergeGeometries([strip(paint(g, (k, x, y) => k.set('#6c6a84').lerp(C('#a9a8bc'), ss(0, 1.5, y)))), strip(paint(new THREE.BoxGeometry(0.12, 0.7, 0.06).translate(0, 0.9, 0.2), k => k.set('#4a4860'))), strip(paint(new THREE.BoxGeometry(0.44, 0.12, 0.06).translate(0, 1.02, 0.2), k => k.set('#4a4860')))]);
}
function dishGeometry() { // a little moon-base antenna
  const parts = [], put = (g, c) => parts.push(strip(paint(g, k => k.set(c)))); put(new THREE.CylinderGeometry(0.12, 0.18, 3.6, 8).translate(0, 1.6, 0), '#d6d8e2'); put(new THREE.SphereGeometry(1.5, 24, 10, 0, TAU, 0, 1.15).rotateX(2.2).translate(0, 4.6, 0.5), '#f4f5fa'); put(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6).rotateX(2.2 + Math.PI).translate(0, 4.4, 0.2), '#ff7a3c'); put(new THREE.SphereGeometry(0.16, 10, 8).translate(0, 5, 0.95), '#ff4a3c');
  for (let i = 0; i < 3; i++) put(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6).rotateZ(0.75).translate(-0.6, 0.55, 0).rotateY(i * 2.1), '#a4a6b4'); return mergeGeometries(parts);
}
const tint = (g, fn) => { const c = g.attributes.color, k = new THREE.Color(), p = g.attributes.position; for (let i = 0; i < c.count; i++) { k.fromBufferAttribute(c, i); fn(k, p.getY(i)); c.setXYZ(i, k.r, k.g, k.b); } return g; };
function crystalGeometry(a, b) {
  const parts = []; for (let i = 0; i < 6; i++) { const h = 1 + (i % 3) * 0.75, g = new THREE.CylinderGeometry(0.02, 0.3, h, 5).translate(0, h / 2 - 0.1, 0); g.rotateZ(i ? 0.5 : 0).rotateY(i * 1.26); parts.push(strip(paint(g, (k, x, y) => k.copy(a).lerp(b, ss(0, 1.8, y))))); }
  const g = mergeGeometries(parts); g.deleteAttribute('normal'); g.computeVertexNormals(); return g;
}
function penguinGeometry() {
  const parts = [], ball = (c, x, y, z, a, b, d) => parts.push(strip(paint(new THREE.SphereGeometry(1, 14, 10).scale(a, b, d).translate(x, y, z), k => k.set(c))));
  ball('#22303f', 0, 0.72, 0, 0.42, 0.72, 0.38); ball('#ffffff', 0, 0.64, 0.12, 0.32, 0.58, 0.3); ball('#22303f', 0, 1.48, 0, 0.29, 0.28, 0.28); ball('#ffffff', 0, 1.43, 0.1, 0.2, 0.19, 0.2); ball('#ff9d2e', 0, 1.42, 0.33, 0.09, 0.06, 0.16);
  for (const e of [-1, 1]) { ball('#22303f', e * 0.44, 0.8, 0, 0.09, 0.42, 0.2); ball('#ff9d2e', e * 0.17, 0.04, 0.14, 0.15, 0.06, 0.24); ball('#0b1218', e * 0.11, 1.52, 0.24, 0.045, 0.05, 0.04); }
  return mergeGeometries(parts);
}
const HOT = [new THREE.Color(0.5, 0.08, 0.05), new THREE.Color(3, 0.9, 0.12)];
const PLANTS = [
  () => ({ palm: palmGeometry(), bush: bushGeometry('#2f7a3b', '#9ccb4f'), rock: rockGeometry('#8d8078', '#c9bba6'), tuft: tuftGeometry('#4f8f36', '#c3dd70') }),
  () => ({ palm: pineGeometry(), bush: crystalGeometry(C('#4a9fd8'), C('#e6fbff')), rock: rockGeometry('#6f94b8', '#ffffff'), tuft: tuftGeometry('#8fb6cf', '#ffffff'), penguin: penguinGeometry() }),
  () => ({ palm: charredGeometry(), bush: crystalGeometry(...HOT), rock: rockGeometry('#2c2228', '#6b5250'), tuft: tuftGeometry('#3a2420', '#e8702c') }),
  () => ({ palm: candyTreeGeometry(), bush: bushGeometry('#c58fe0', '#fff0fa'), rock: rockGeometry('#a48fd8', '#ffe6f4'), tuft: tuftGeometry('#5fc090', '#fff0b0') }),
  () => ({ palm: cactusGeometry(), bush: bushGeometry('#8a7a3a', '#d4c878'), rock: rockGeometry('#a8603c', '#eab07a'), tuft: tuftGeometry('#a08a48', '#f0dc98') }),
  () => ({ palm: tint(charredGeometry(), (k, y) => k.set('#241c30').lerp(C('#6a5a80'), ss(1, 6, y))), bush: pumpkinGeometry(), rock: rockGeometry('#3a3448', '#7c7690'), tuft: tuftGeometry('#3a4a2c', '#a8b85a'), penguin: graveGeometry() }),
  () => ({ palm: tint(palmGeometry(), (k, y) => (y > 5.2 ? k.setRGB(0.12, 1.7, 1.9).lerp(new THREE.Color(2.1, 0.2, 1.3), Math.min(1, (y - 5.2) / 1.8)) : k.set('#3a2470'))), bush: crystalGeometry(new THREE.Color(0.5, 0.05, 0.5), new THREE.Color(0.3, 2, 2.4)), rock: rockGeometry('#1c1444', '#5a48a8'), tuft: tuftGeometry('#2a1f70', '#ff5fd0') }),
  () => ({ palm: dishGeometry(), bush: crystalGeometry(C('#6a6cf0'), C('#e8f0ff')), rock: rockGeometry('#6c6e7a', '#dcdee6'), tuft: tuftGeometry('#7c7e8a', '#d8dae4') }),
];
function bushGeometry(lo, hi) {
  const parts = [];
  for (const [x, y, z, r] of [[0, 0.7, 0, 1.05], [0.85, 0.45, 0.25, 0.72], [-0.75, 0.42, 0.35, 0.75], [0.1, 0.4, -0.8, 0.7], [0.1, 1.35, 0.1, 0.62]]) {
    const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.13 * noise(p.getX(i) * 4 + x * 9, p.getY(i) * 4 + p.getZ(i) * 4); p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k + y, p.getZ(i) * k + z); }
    parts.push(strip(paint(g, (k, X, Y) => k.set(lo).lerp(C(hi), ss(0, 1.8, Y))))); 
  }
  const g = mergeGeometries(parts); 
  const p = g.attributes.position, n = g.attributes.normal; // rounder shading than the facets give
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i) - 0.3, p.getZ(i)).normalize().lerp(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)), 0.35).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
function rockGeometry(lo, hi) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.3 * noise(x * 1.5 + 4, y * 1.5 + z * 1.2) + 0.09 * noise(x * 5, z * 5 + y * 4); p.setXYZ(i, x * k * 1.2, y * k * 0.8, z * k); }
  g.computeVertexNormals(); return paint(strip(g), (k, x, y) => k.set(lo).lerp(C(hi), ss(-0.4, 0.8, y)));
}
function tuftGeometry(lo, hi) {
  const pos = [], col = [], nor = [], a = C(lo), b = C(hi);
  for (let i = 0; i < 6; i++) {
    const t = i * 1.05, dx = Math.cos(t), dz = Math.sin(t), h = 0.55 + (i % 3) * 0.17, w = 0.075;
    pos.push(-dz * w + dx * 0.1, 0, dx * w + dz * 0.1, dz * w + dx * 0.1, 0, -dx * w + dz * 0.1, dx * 0.36, h, dz * 0.36);
    for (const k of [a, a, b]) { col.push(k.r, k.g, k.b); nor.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function plantMaterial(sway) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  if (sway) m.onBeforeCompile = s => {
    s.uniforms.uTime = U.uTime; s.uniforms.uGust = U.uGust;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uGust;')
      .replace('#include <project_vertex>', `vec4 mvPosition=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      mvPosition=instanceMatrix*mvPosition; vec3 o=instanceMatrix[3].xyz;
      #else
      vec3 o=vec3(0.);
      #endif
      float hh=max(position.y,0.)*${sway.toFixed(3)}; float ph=o.x*.35+o.z*.27; float g=.5+.5*sin(uTime*1.7+ph)+.35*sin(uTime*4.1+ph*2.+position.x);
      mvPosition.xz+=uGust*hh*hh*(.35+g*.5);
      mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;`);
  };
  m.customProgramCacheKey = () => 'plant' + sway;
  return m;
}

/* ---------- landmarks ---------- */

export function makeArch(world) {
  const g = new THREE.TorusGeometry(S.ARCH.R, S.ARCH.r, 26, 110, Math.PI * 1.1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = Math.hypot(x, y), cx = (x / m) * S.ARCH.R, cy = (y / m) * S.ARCH.R;
    const k = 0.98 + 0.2 * noise(x * 0.35 + 3, y * 0.35 + z * 0.3) + 0.12 * noise(x * 1.1, y * 1.1 + z) + 0.35 * ss(6, -2, y);
    p.setXYZ(i, cx + (x - cx) * k, cy + (y - cy) * k, z * k);
  }
  g.rotateZ(-Math.PI * 0.05); g.computeVertexNormals();
  return new THREE.Mesh(g, landMat('arch', world));
}
export function makeLighthouse() {
  const g = new THREE.Group(), std = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
  for (let i = 0; i < 5; i++) {
    const a = 2.5 - i * 0.2, m = new THREE.Mesh(new THREE.CylinderGeometry(a - 0.2, a, 3.4, 32), std(i % 2 ? '#fdf6ea' : '#e23b2e')); m.position.y = 1.7 + i * 3.4; g.add(m);
  }
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
  add(new THREE.CylinderGeometry(2.3, 1.9, 0.5, 32), std('#2f3b46'), 17.2);
  for (let i = 0; i < 14; i++) { const r = add(new THREE.CylinderGeometry(0.05, 0.05, 1, 5), std('#2f3b46'), 17.9); r.position.x = Math.cos(i / 14 * TAU) * 2.15; r.position.z = Math.sin(i / 14 * TAU) * 2.15; }
  const rail = add(new THREE.TorusGeometry(2.15, 0.06, 6, 36), std('#2f3b46'), 18.4); rail.rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(1.15, 1.15, 2.1, 20), new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffc84a', emissiveIntensity: 2.2, roughness: 0.2 }), 18.5);
  add(new THREE.ConeGeometry(1.75, 1.7, 28), std('#e23b2e'), 20.4); add(new THREE.SphereGeometry(0.22, 12, 8), std('#ffd23f'), 21.4);
  const door = add(new THREE.BoxGeometry(1.1, 2, 0.3), std('#2f6f8f'), 1.3); door.position.z = 2.4;
  const hut = add(new THREE.BoxGeometry(4.2, 2.6, 3.4), std('#fdf6ea'), 1.2); hut.position.x = -4.2;
  const roof = add(new THREE.ConeGeometry(3.6, 1.8, 4), std('#c8463a'), 3.4); roof.position.x = -4.2; roof.rotation.y = Math.PI / 4; roof.scale.z = 0.85;
  return g;
}
export function makeWhale(world) {
  const [cA, cB, cS, cD] = [['#1f5c86', '#3f8fb5', '#a9dbe0', '#1a4f76'], ['#2c6f98', '#8cc7de', '#ffffff', '#24608a'], ['#4a2226', '#8a3324', '#ffb347', '#3a1a20'], ['#8a78d6', '#c9b0f2', '#ffffff', '#7a68c8'], ['#b87a44', '#e2b070', '#fff0c8', '#a0663a'], ['#3c5a48', '#7fae7a', '#d8ffb0', '#2f4a3c'], ['#1c1450', '#4a2fa8', '#38f0ff', '#2a1c70'], ['#8c8ea0', '#d0d2e0', '#ffffff', '#74768a']][world];
  const g = new THREE.Group(), skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.35 });
  const b = new THREE.SphereGeometry(1, 72, 48), p = b.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 21, p.getY(i) * 6, p.getZ(i) * 8.5);
  b.computeVertexNormals();
  paint(b, (k, x, y, z) => { const n = noise(x * 0.4, z * 0.4 + y * 0.3), s = noise(x * 1.5 + 8, z * 1.5); k.set(cA).lerp(C(cB), ss(-0.6, 0.7, n)); if (s > 0.62) k.lerp(C(cS), 0.75); k.lerp(C('#e8f2ec'), ss(1.2, -0.6, y + noise(x * 0.25, 3) * 0.8)); });
  const body = new THREE.Mesh(b, skin); body.position.y = -0.9; g.add(body);
  const flat = paintOne => { const m = new THREE.MeshPhysicalMaterial({ color: paintOne, roughness: 0.4, clearcoat: 0.5 }); return m; };
  const tail = new THREE.Group(), stock = new THREE.Mesh(new THREE.ConeGeometry(2.6, 13, 20), flat(cA)); stock.rotation.z = Math.PI / 2; stock.scale.set(1, 1, 0.8); stock.position.x = -4; tail.add(stock);
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(1, 2.5, 3, 5.4, 6.2, 6.6); sh.bezierCurveTo(6, 4, 5.2, 1.6, 3.6, 0); sh.bezierCurveTo(5.2, -1.6, 6, -4, 6.2, -6.6); sh.bezierCurveTo(3, -5.4, 1, -2.5, 0, 0);
  const fluke = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.2, bevelSegments: 3, curveSegments: 14 }), flat(cD));
  fluke.rotation.set(-Math.PI / 2, 0, Math.PI); fluke.position.x = -8.6; tail.add(fluke); tail.position.set(-17, 0.6, 0); g.add(tail);
  for (const s of [-1, 1]) {
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), new THREE.MeshStandardMaterial({ color: '#fdfdf6', roughness: 0.25 })); white.position.set(15.6, 1.35, s * 5.0); white.scale.set(1, 1, 0.6); g.add(white);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshStandardMaterial({ color: '#0b1c26', roughness: 0.1 })); pup.position.set(15.85, 1.45, s * 5.33); g.add(pup);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.85, 20, 10, 0, TAU, 0, Math.PI * 0.36), flat(cD)); lid.position.copy(white.position); lid.rotation.x = s * 0.35; g.add(lid);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), flat(cD)); fin.scale.set(2.2, 0.35, 4.6); fin.position.set(8, -0.4, s * 9.4); fin.rotation.set(s * 0.25, s * -0.5, 0); g.add(fin); fin.side = s; (g.fins ??= []).push(fin);
  }
  g.tail = tail; return g;
}
export function makeDuck(world) {
  const g = new THREE.Group(), [col, wing, beak] = [['#ffc21a', '#f7a400', '#ff7a1f'], ['#ffc52a', '#f7ab10', '#ff7a1f'], ['#c8642a', '#9a4420', '#ffb347'], ['#ffe3f1', '#ffbfe0', '#ffb454'], ['#ffd27a', '#f0b04c', '#d9662a'], ['#8fbf5a', '#6c9c44', '#d98a2c'], ['#ff4fc0', '#38e0ff', '#ffe04a'], ['#f2f3f8', '#c8cad8', '#ff8a3c']][world];
  const skin = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, emissive: c, emissiveIntensity: 0.16 }), M = skin(col), W = skin(wing), B = skin(beak);
  const b = new THREE.SphereGeometry(1, 56, 40), p = b.attributes.position; // its back matches the landing surface in sim.js
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.min(1, Math.hypot(x, z)); p.setXYZ(i, x * 11.5, Math.sign(y) * 5.6 * Math.sqrt(1 - q ** 4) - 0.6, z * 9.5); }
  b.computeVertexNormals(); g.add(new THREE.Mesh(b, M));
  const ball = (m, x, y, z, a, h, d) => { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), m); q.position.set(x, y, z); q.scale.set(a, h, d); g.add(q); return q; }, D = S.DUCK_HEAD;
  ball(M, D.u - 0.6, 5, 0, 3.4, 3.4, 3.2); ball(M, D.u, D.y, 0, D.r, D.r, D.r);
  ball(B, D.u + 4.5, D.y - 0.5, 0, 2.3, 0.6, 1.9).rotation.z = 0.18; ball(B, D.u + 4.2, D.y - 1.3, 0, 1.8, 0.45, 1.5).rotation.z = -0.12;
  for (const e of [-1, 1]) { ball(skin('#ffffff'), D.u + 2.7, D.y + 1.5, e * 2.55, 0.95, 1.15, 0.75); ball(skin('#101820'), D.u + 3.25, D.y + 1.55, e * 2.95, 0.55, 0.7, 0.45); ball(W, -1.5, 2.2, e * 8.6, 5.6, 2.7, 1.5).rotation.z = 0.2; }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6, 20), M); tail.position.set(-10.8, 4.2, 0); tail.rotation.z = 0.95; tail.scale.z = 1.3; g.add(tail);
  return g;
}
export function makeMill(world) {
  const g = new THREE.Group(), std = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, side: THREE.DoubleSide }), [wall, roof, sail] = [['#fff6e6', '#d9482f', '#fff9ec'], ['#e6f1fa', '#2f7fb0', '#ffffff'], ['#5a4648', '#c23a1c', '#ffb866'], ['#fff0f8', '#b07fe0', '#ffd3ea'], ['#f0cf9a', '#b8512f', '#fff0d0'], ['#5c5470', '#2c2440', '#a8a0b8'], ['#2a1c70', '#ff3fb4', '#38f0ff'], ['#e8eaf2', '#4a5a8c', '#5c8cff']][world];
  const put = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
  put(new THREE.CylinderGeometry(2.4, 3.4, S.MILL.h, 10), std(wall), 0, S.MILL.h / 2, 0); put(new THREE.CylinderGeometry(3.15, 3.5, 1.2, 10), std(roof), 0, 0.6, 0);
  put(new THREE.ConeGeometry(3.1, 3.4, 10), std(roof), 0, S.MILL.h + 1.6, 0); put(new THREE.BoxGeometry(1.5, 2.7, 0.4), std(roof), 0, 1.9, 3.2);
  for (const y of [6, 10]) { const w = put(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 14), std('#2f5b74'), 0, y, 3.4 - y * 0.07); w.rotation.x = Math.PI / 2; }
  const off = S.MILL.w - S.MILL.hubW, axle = put(new THREE.CylinderGeometry(0.32, 0.32, off, 10), std('#7a5236'), 0, S.MILL.hubY, off / 2); axle.rotation.x = Math.PI / 2;
  const rotor = new THREE.Group(); rotor.position.set(0, S.MILL.hubY, off); g.add(rotor); const hub = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), std(roof)); rotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Group(), L = S.MILL.blade; a.rotation.z = i * Math.PI / 2; rotor.add(a); const add = (x, y, w, h, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), m); q.position.set(x, y, 0); a.add(q); }, wood = std('#7a5236');
    add(L / 2, 0, L, 0.26, wood); add(L * 0.58, 0.75, L * 0.74, 1.25, std(sail)); add(L * 0.58, 1.42, L * 0.76, 0.14, wood); for (let k = 0; k < 6; k++) add(L * (0.22 + k * 0.145), 0.72, 0.13, 1.4, wood);
  }
  g.rotor = rotor; return g;
}
let planks = null; // the same wood on every ship
function makePlanks() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', KEEP), rr = S.rngFrom(6); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(0,0,0,${0.04 + rr() * 0.14})`; x.fillRect(0, i * 32, 256, 32); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, i * 32, 256, 2.5); x.fillRect(rr() * 256, i * 32, 2.5, 32); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
export function makeShip(world) {
  const g = new THREE.Group(), [hull, trim, sail, flag] = [['#8a5230', '#ffd23f', '#fff6e4', '#1c2a33'], ['#3f6f96', '#ffffff', '#f2faff', '#d9402e'], ['#3a2a2e', '#ff8a2a', '#ffcf9a', '#d93a1a'], ['#d79be0', '#fff2c4', '#ffffff', '#ff7fb6'], ['#b8703c', '#ffe0a4', '#fff0d0', '#2f8f8a'], ['#4a5a50', '#9fd65a', '#c8d8b8', '#e8e8d8'], ['#2a1c80', '#38f0ff', '#ff5fd0', '#ffe04a'], ['#c8cad8', '#ff8a3c', '#ffffff', '#3c6cff']][world];
  const tex = (planks ??= makePlanks());
  const wood = (k, o) => new THREE.MeshStandardMaterial({ color: k, map: tex, roughness: 0.75, side: THREE.DoubleSide, ...o }), plain = k => new THREE.MeshStandardMaterial({ color: k, roughness: 0.7, side: THREE.DoubleSide });
  const half = X => 7.4 * (1 - Math.pow(Math.max(0, Math.abs(X) - 7) / 14, 2));
  const loft = (x0, x1, prof, mat, cap) => { // sweep a cross-section along the hull
    const n = 36, pos = [], uv = [], idx = [], P = prof(0).length; for (let i = 0; i <= n; i++) { const X = x0 + (x1 - x0) * i / n; prof(X).forEach(([y, z], k) => { pos.push(X, y, z); uv.push(X * 0.09, k * 0.42); }); }
    for (let i = 0; i < n; i++) for (let k = 0; k < P - 1; k++) { const a = i * P + k; idx.push(a, a + 1, a + P, a + 1, a + P + 1, a + P); } if (cap) for (const o of [0, n * P]) for (let k = 1; k < P - 1; k++) idx.push(o, o + k, o + k + 1);
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); g.add(new THREE.Mesh(q, mat));
  };
  for (const e of [-1, 1]) { loft(-20, 21, X => { const h = half(X); return [[-1.5, 0], [-0.6, e * h * 0.62], [2, e * h * 0.94], [4.4, e * (h + 0.25)], [6.4 + (X / 21) ** 2 * 1.4, e * (h + 0.35)], [6.4 + (X / 21) ** 2 * 1.4, e * h], [5.4, e * h]]; }, wood(hull)); loft(-20, 21, X => [[6.3 + (X / 21) ** 2 * 1.4, e * (half(X) + 0.55)], [6.75 + (X / 21) ** 2 * 1.4, e * (half(X) + 0.55)], [6.75 + (X / 21) ** 2 * 1.4, e * (half(X) - 0.1)]], plain(trim)); }
  loft(-20, 20, X => [[5.4, -half(X)], [5.4, 0], [5.4, half(X)]], wood('#d9b184')); loft(-20.4, -12.5, X => [[5.3, -half(X)], [8.6, -half(X) - 0.2], [8.6, half(X) + 0.2], [5.3, half(X)]], wood(hull), true);
  loft(-20.4, -12.5, X => [[8.62, -half(X)], [8.62, half(X)]], wood('#d9b184'));
  const rod = (r0, L, X, Y, Z, m, rx = 0, rz = 0) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.75, r0, L, 12), m); q.position.set(X, Y, Z); q.rotation.set(rx, 0, rz); g.add(q); return q; };
  for (const X of S.MASTS) { rod(0.5, 20, X, 15, 0, wood('#8a5a38')); for (const [y, L] of [[13.5, 11], [19, 8]]) { rod(0.22, L, X, y, 0, wood('#8a5a38'), Math.PI / 2); const f = rod(0.75, L * 0.92, X + 0.35, y - 0.65, 0, plain(sail), Math.PI / 2); f.scale.x = 1.15; } const nest = rod(1.1, 1.1, X, 22, 0, wood(hull)); nest.scale.set(1.2, 1, 1.2); }
  rod(0.35, 9, 23.5, 9, 0, wood('#8a5a38'), 0, -1.15); const fl = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.6, 10, 1), plain(flag)); fl.position.set(-9.4 + 2.3, 24, 0); g.add(fl); g.flag = fl;
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const w = rod(0.62, 0.35, -8 + i * 4, 3.1, e * (half(-8 + i * 4) * 0.98 + 0.12), plain('#2a1c18'), Math.PI / 2); w.scale.set(1, 1, 1); }
  return g;
}
// Power-up balloons. The colour and the picture on the side say what's inside.
export const BALLOON_LOOK = { boost: ['#ef3e2c', '#ff8a5a'], lift: ['#2fae5c', '#8ce07a'], thread: ['#2f7fe0', '#8cc8ff'], star: ['#f2a900', '#ffe27a'] };
function balloonTexture(kind) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d', KEEP), [a, b] = BALLOON_LOOK[kind];
  for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * 64, 0, 65, 512); } x.fillStyle = '#fffaf0'; x.fillRect(0, 118, 1024, 215); x.fillStyle = a; x.fillRect(0, 110, 1024, 10); x.fillRect(0, 331, 1024, 10);
  for (let k = 0; k < 4; k++) { x.save(); x.translate(128 + k * 256, 226); x.fillStyle = a; x.strokeStyle = a; x.lineWidth = 17; x.lineJoin = x.lineCap = 'round'; x.beginPath();
    if (kind === 'boost') { [[14, -84], [-46, 14], [-4, 14], [-16, 84], [48, -20], [6, -20]].forEach(q => x.lineTo(...q)); x.fill(); }
    if (kind === 'lift') { [[0, -82], [66, -10], [28, -10], [28, 76], [-28, 76], [-28, -10], [-66, -10]].forEach(q => x.lineTo(...q)); x.fill(); }
    if (kind === 'star') { for (let i = 0; i < 10; i++) { const q = i % 2 ? 36 : 86, w = -Math.PI / 2 + (i * Math.PI) / 5; x.lineTo(Math.cos(w) * q, Math.sin(w) * q); } x.fill(); }
    if (kind === 'thread') { x.fillRect(-58, -78, 116, 24); x.fillRect(-58, 54, 116, 24); x.lineWidth = 13; for (let i = -2; i < 3; i++) { x.moveTo(-40, i * 21 - 5); x.lineTo(40, i * 21 + 6); } x.stroke(); } x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const balloonMats = {};
export function makeAirship(kind) {
  const g = new THREE.Group(), b = new THREE.SphereGeometry(4.7, 36, 24), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = 1 - 0.34 * (y / -4.7) ** 1.6; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.22); } }
  b.computeVertexNormals(); const t = (balloonMats[kind] ??= (() => { const map = balloonTexture(kind); return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 0.55 }); })()); g.add(new THREE.Mesh(b, t));
  const bk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.4, 1.9), new THREE.MeshStandardMaterial({ color: '#b07a48', roughness: 0.9 })); bk.position.y = -8.6; g.add(bk); for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3, 4), bk.material); q.position.set(x, -6.7, z); g.add(q); }
  return g;
}
const starGeo = (() => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 0.62 : 1.4, w = Math.PI / 2 + (i * Math.PI) / 5; i ? sh.lineTo(Math.cos(w) * q, Math.sin(w) * q) : sh.moveTo(Math.cos(w) * q, Math.sin(w) * q); } return new THREE.ExtrudeGeometry(sh, { depth: 0.34, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 }).translate(0, 0, -0.17); })();
function makePeak(I) { // the green patch and its star
  const g = new THREE.Group(), n = 40, pos = [0, 0, 0], col = [], idx = [], P = I.peak, c = new THREE.Color(); const put = (u, w) => pos.push(u, I.h(P.u + u, P.w + w) - P.y + 0.07, -w); pos.length = 0; put(0, 0);
  for (const f of [0.55, 1]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = S.PERCH * f * (f === 1 ? 1 + 0.06 * Math.sin(a * 7) + 0.04 * Math.sin(a * 13) : 1); put(Math.cos(a) * q, Math.sin(a) * q); }
  for (let i = 0; i < 1 + n * 2; i++) { c.set(i <= n ? '#9be04a' : '#4fae34').toArray(col, col.length); } for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + ((i + 1) % n); idx.push(0, a, b, a, a + n, b, b, a + n, b + n); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(idx); q.computeVertexNormals();
  const patch = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, emissive: '#3f8f2c', emissiveIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); patch.receiveShadow = true;
  const star = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb400', emissiveIntensity: 0.75, metalness: 0.35, roughness: 0.3 })); star.position.y = 7; g.add(patch, star); g.star = star; g.I = I; const [x, z] = S.toWorld(I, P.u, P.w); g.position.set(x, P.y, z); g.rotation.y = -I.a; return g;
}
function makeFlag() {
  const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 8, 10), new THREE.MeshStandardMaterial({ color: '#fff9ec', roughness: 0.5 })); pole.position.y = 4; pole.castShadow = true;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9, 10, 1).translate(1.75, 0, 0), new THREE.MeshStandardMaterial({ color: '#ef3e2c', side: THREE.DoubleSide, roughness: 0.75 })); cloth.position.y = 6.9; cloth.castShadow = true;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.3 })); knob.position.y = 8.1; g.add(pole, cloth, knob); g.cloth = cloth; return g;
}
function makePyramid() { const g = new THREE.ConeGeometry(1, 0.72, 4, 26).toNonIndexed(); g.translate(0, 0.36, 0).rotateY(Math.PI / 4); g.computeVertexNormals(); paint(g, (k, x, y) => k.set(Math.floor(y * 36) % 2 ? '#e8bd7c' : '#d4a262').lerp(C('#fff0c0'), y > 0.62 ? 1 : 0)); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); }
function makeSkyline(r) { // far towers with lit windows
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d', KEEP); x.fillStyle = '#05030f'; x.fillRect(0, 0, 128, 256); for (let j = 0; j < 30; j++) for (let i = 0; i < 9; i++) if (r() > 0.45) { x.fillStyle = ['#38f0ff', '#ff5fd0', '#ffe08a', '#8c7cff'][Math.floor(r() * 4)]; x.globalAlpha = 0.35 + r() * 0.65; x.fillRect(5 + i * 14, 6 + j * 8.4, 8, 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const n = 70, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#0c0828', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.3, roughness: 0.4 }), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const a = -1.45 + (2.9 * (i + r())) / n, d = 1380 + r() * 260; o.position.set(Math.sin(a) * d, -2, -Math.cos(a) * d); o.rotation.y = -a; o.scale.set(34 + r() * 46, 40 + r() * r() * 260, 40); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.frustumCulled = false; m.windows = t; return m;
}
function makeSkyDisc(kind) { // a striped sun, or the Earth
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uNoise: U.uNoise }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: kind === 'sun' ? `varying vec2 u; void main(){ float r=length(u); float a=1.-smoothstep(.985,1.,r); float k=(1.-u.y)*.5; float gap=step(.42,k)*step(fract(k*11.),(k-.42)*1.1+.08); gl_FragColor=vec4(mix(vec3(1.5,1.1,.25),vec3(1.5,.12,.6),smoothstep(.1,.9,k)),a*(1.-gap)); ${TONE} }`
      : `varying vec2 u; uniform sampler2D uNoise; uniform float uTime; void main(){ float r=length(u); if(r>1.) discard; vec3 n=vec3(u,sqrt(max(0.,1.-r*r))); vec2 q=vec2(atan(n.x,n.z)*.32+uTime*.0012,n.y*.5); float l=texture2D(uNoise,q*.55).r; float c=texture2D(uNoise,q*1.3+vec2(uTime*.001,.3)).a; vec3 k=mix(vec3(.03,.16,.5),vec3(.12,.36,.12),smoothstep(.5,.54,l)); k=mix(k,vec3(.95),smoothstep(.52,.66,c)*.85+smoothstep(.8,.92,abs(n.y))); float li=clamp(dot(n,normalize(vec3(.75,.35,.45))),0.,1.); k*=.03+li*1.35; k+=vec3(.2,.5,1.)*pow(r,7.)*li*.8; gl_FragColor=vec4(k,1.-smoothstep(.985,1.,r)); ${TONE} }` }));
  m.renderOrder = -8; m.frustumCulled = false; return m;
}
function makeBats() { const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: '#0d0818', side: THREE.DoubleSide }); for (let i = 0; i < 9; i++) { const b = new THREE.Group(); for (const e of [-1, 1]) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.4, e * 1.1, 0.3, -0.6, e * 0.7, 0, 0.3, 0, 0, -0.4, e * 0.7, 0, 0.3, 0, 0, 0.6, e * 1.1, 0.3, -0.6, e * 2.1, 0, 0.3, e * 0.7, 0, 0.3], 3)); const w = new THREE.Mesh(q, mat); w.s = e; b.add(w); } b.k = i; g.add(b); } return g; }
function makeRainbow() {
  const m = new THREE.Mesh(new THREE.RingGeometry(330, 392, 90, 1, 0, Math.PI), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 p; void main(){ float k=clamp((length(p.xy)-330.)/62.,0.,1.); vec3 c=clamp(abs(mod((1.-k)*.8*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); gl_FragColor=vec4(mix(c,vec3(1.),.25),smoothstep(0.,.18,k)*smoothstep(1.,.82,k)*.42*smoothstep(-10.,120.,p.y)); ${TONE} }` }));
  m.position.set(-60, -40, -950); m.renderOrder = -3; return m;
}
function makeBoat(c) {
  const g = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(-3, 0); sh.quadraticCurveTo(0, 2, 3.8, 0); sh.quadraticCurveTo(0, -2, -3, 0);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15 }), new THREE.MeshStandardMaterial({ color: '#fdf6ea', roughness: 0.5 })); hull.rotation.x = -Math.PI / 2; hull.position.y = -0.3; g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 9, 8), new THREE.MeshStandardMaterial({ color: '#8a5a33' })); mast.position.set(0.3, 5, 0); g.add(mast);
  const sail = (w, h, x, col) => { const n = 8, pos = [], idx = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const v = i / n, u = (j / n) * (1 - v); pos.push(x + u * w, 1.6 + v * h, Math.sin(u * Math.PI) * 0.9 * (1 - v * 0.5)); if (i < n && j < n) { const a = i * (n + 1) + j; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); g.add(new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 0.8 }))); };
  sail(-3.4, 7.4, 0.1, c); sail(3, 5.8, 0.6, '#fff8ea'); return g;
}

// Four colours, drawn at exactly the radii sim.js scores with.
export const ZONE_PAINT = ['#ef3e2c', '#ffd23f', '#fff9ec', '#ef3e2c'];
function targetTexture(T) {
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', KEEP), m = n / 2, r = S.rngFrom(9), px = q => (q / (T.ring * 1.04)) * m;
  const Z = S.zoneRadii(T), disc = (rad, col) => { x.fillStyle = col; x.beginPath(); x.arc(m, m, rad, 0, TAU); x.fill(); };
  disc(m, '#0b4a5c'); for (let i = 3; i >= 0; i--) { disc(px(Z[i]), ZONE_PAINT[i]); x.lineWidth = px(0.14); x.strokeStyle = '#0b4a5c'; x.beginPath(); x.arc(m, m, px(Z[i]), 0, TAU); x.stroke(); }
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 200; i++) { x.globalAlpha = 0.05 + r() * 0.16; x.beginPath(); x.ellipse(r() * n, r() * n, 2 + r() * 12, 2 + r() * 4, r() * 3, 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function makeTarget(I) {
  const T = I.T, pos = [], uv = [], idx = [], rings = 20, seg = 72, O = I.T.ring * 1.04, [mu, mw] = T.move ? T.move(0) : [0, 0];
  const push = (r, a) => { const u = Math.cos(a) * r, w = Math.sin(a) * r, h = T.h(u + mu, w + mw, 0); if (T.move) pos.push(u, h + 0.07, -w); else { const [x, z] = S.toWorld(I, u, w); pos.push(x, h + 0.07, z); } uv.push(0.5 + u / O / 2, 0.5 + w / O / 2); };
  push(0, 0);
  for (let i = 1; i <= rings; i++) for (let a = 0; a < seg; a++) push((i / rings) * O, (a / seg) * TAU);
  for (let a = 0; a < seg; a++) idx.push(0, 1 + a, 1 + ((a + 1) % seg));
  for (let i = 0; i < rings - 1; i++) for (let a = 0; a < seg; a++) { const p = 1 + i * seg + a, q = 1 + i * seg + ((a + 1) % seg); idx.push(p, p + seg, q, q, p + seg, q + seg); }
  const tex = targetTexture(T), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.34, color: '#c4c4c4', transparent: true, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, depthWrite: false }));
  m.receiveShadow = true; m.renderOrder = 1;
  // after a landing: the ring you hit lights up, with a dot on the exact spot that was scored
  const hl = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { uTime: U.uTime, zone: { value: new THREE.Vector2(0, 0) }, spot: { value: new THREE.Vector2(9, 9) } }, vertexShader: `varying vec2 q; void main(){ q=(uv-.5)*2.*${O.toFixed(3)}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime; uniform vec2 zone,spot; varying vec2 q; void main(){ float r=length(q),p=.5+.5*sin(uTime*7.); float a=step(zone.x,r)*step(r,zone.y)*(.12+.3*p); float e=min(abs(r-zone.y),abs(r-zone.x)+step(zone.x,.01)*9.); a=max(a,(1.-smoothstep(.0,.22,e))*.95); float d=length(q-spot); vec3 c=vec3(1.); float k=1.-smoothstep(.3,.4,d); float o=1.-smoothstep(.05,.14,abs(d-.95)); if(k>0.||o>0.){ c=mix(c,vec3(.03,.2,.27),max(k,o)); a=max(a,max(k,o)); } gl_FragColor=vec4(c,a); ${TONE} }` }));
  hl.visible = false; hl.renderOrder = 3; m.add(hl); m.hl = hl; return m;
}
function makeBeam(rad, solid) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, c: { value: C(solid ? '#ffb400' : '#ffd23f') }, o: { value: 1 } },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime,o; uniform vec3 c; varying vec2 u; void main(){ float a=pow(clamp(1.-u.y,0.,1.),2.2)*(.3+.12*sin(uTime*2.+u.y*14.)); gl_FragColor=vec4(c,a*o); ${TONE} }`,
  });
  const g = new THREE.CylinderGeometry(rad, rad * 0.92, 42, 40, 1, true); g.translate(0, 21, 0);
  const b = new THREE.Mesh(g, m); b.renderOrder = 4; return b;
}

/* ---------- warm air, wind streaks, birds ---------- */

// A coat of a player's colour over a whole island, or anything else. Locked ones shimmer.
const makeCoat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3, uniforms: { uTime: U.uTime, c: { value: C('#fff') }, lock: { value: 0 }, o: { value: 0 } },
  vertexShader: 'varying vec3 w,n; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; n=normalize(mat3(modelMatrix)*normal+vec3(0.,1e-5,0.)); gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `uniform float uTime,lock,o; uniform vec3 c; varying vec3 w,n; float h(vec2 p){ p=fract(p*vec2(.1031,.103)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  void main(){ float d=length(cameraPosition-w), li=.62+.38*clamp(n.y,0.,1.); vec3 k=c*li*1.12; float a=.78+.05*sin(uTime*2.4); float sea=smoothstep(-.4,.9,w.y); a*=sea;
    if(lock>.5){ float q=dot(w,vec3(.09,.16,.07))-uTime*1.5; float band=pow(max(sin(q),0.),14.)+.55*pow(max(sin(q*1.7+2.),0.),22.); vec2 g=floor(w.xz*.9+w.y*.9); float tw=step(.93,h(g))*pow(max(sin(uTime*3.+h(g+7.)*40.),0.),6.); k=mix(k,vec3(1.,.97,.85)*1.35,clamp(band*.85+tw,0.,1.)); a=max(a,(band*.8+tw)*sea); }
    gl_FragColor=vec4(k,a*o*(1.-smoothstep(500.,900.,d)*.5)); ${TONE} }`,
});
const coatOn = (mesh, m) => { const q = new THREE.Mesh(mesh.geometry, m); q.renderOrder = 1; q.isCoat = true; mesh.add(q); };

function makeThermal(th) {
  const g = new THREE.Group(), smoke = th.smoke;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, c: { value: C(smoke ? '#f4e6e0' : '#fff6d8') } },
    vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; uniform vec3 c; varying vec2 u; varying vec3 n,v;
    void main(){ float a=texture2D(uNoise,vec2(u.x*2.+u.y*.9,u.y*.55-uTime*.055)).r*texture2D(uNoise,vec2(u.x*5.+u.y*2.,u.y*1.1-uTime*.11)).a;
      float e=abs(dot(normalize(n),normalize(v))); a=smoothstep(.24,.5,a)*smoothstep(0.,.12,u.y)*smoothstep(1.,.55,u.y)*smoothstep(.0,.55,e)*${smoke ? '.5' : '.3'}; gl_FragColor=vec4(c,a); ${TONE} }`,
  });
  const base = smoke ? 12 : 1, H = smoke ? 48 : 64;
  for (const k of [1, 0.6]) { const q = new THREE.CylinderGeometry(th.r * k * (smoke ? 0.95 : 1), th.r * k * (smoke ? 0.4 : 0.6), H, 40, 1, true); q.translate(0, H / 2 + base, 0); const x = new THREE.Mesh(q, m); x.rotation.y = k * 4; x.renderOrder = 5; g.add(x); }
  g.position.set(th.x, 0, th.z);
  return g;
}
const BIRD = [['#fffdf6', '#4a5560'], ['#ffffff', '#9fc4e0'], ['#ffb02e', '#e0321c'], ['#ffd6ec', '#b07ae8'], ['#8a6a4a', '#3c2c20'], ['#4a3a6c', '#1c1230'], ['#38f0ff', '#ff3fb4'], ['#e8ecf6', '#5c8cff']];
const birdMats = [];
export function makeBird(world) {
  const [birdMat, birdTip] = (birdMats[world] ??= BIRD[world].map((c, i) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, side: THREE.DoubleSide, emissive: c, emissiveIntensity: world === 6 ? 0.9 : 0.12 })));
  const b = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), birdMat); body.scale.set(0.9, 0.8, 2.5); b.add(body);
  b.wings = [-1, 1].map(s => {
    const w = new THREE.Group(), tri = (pts, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); w.add(new THREE.Mesh(g, mat)); };
    tri([0, 0, -0.4, s * 1.2, 0.15, -0.5, 0, 0, 0.35, s * 1.2, 0.15, -0.5, s * 1.2, 0.15, 0.1, 0, 0, 0.35], birdMat); tri([s * 1.2, 0.15, -0.5, s * 2.3, 0, 0.2, s * 1.2, 0.15, 0.1], birdTip);
    b.add(w); w.s = s; return w;
  });
  return b;
}
function makeStreaks() {
  const n = 46, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0], 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, S.rngFrom(3)), 4)); g.instanceCount = n;
  const u = { uTime: U.uTime, uWind: { value: new THREE.Vector3(1, 0, 0) }, uC: { value: new THREE.Vector3() }, uO: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 uWind,uC; varying float a; varying float x;
    void main(){ float sp=length(uWind.xz)+.01; vec3 d=vec3(uWind.x,0.,uWind.z)/sp; float life=fract(uTime*(.16+.1*seed.w)+seed.x*7.);
      vec3 box=vec3(90.,34.,90.); vec3 c=(fract(vec3(seed.x,seed.y,seed.z)+d*(uTime*sp*1.5)/box-uC/box)-.5)*box+uC; c.y=max(c.y,2.5+seed.y*6.);
      float L=2.+sp*1.5; vec3 p=c+d*(position.x-.5)*L; p.y+=sin(position.x*3.+seed.w*6.+uTime)*.3; vec3 up=cross(d,normalize(p-cameraPosition+vec3(0.,.001,0.))); up/=max(length(up),.001); p+=up*position.y*.075;
      a=sin(life*3.14159)*smoothstep(3.,14.,distance(p,cameraPosition)); x=position.x; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uO; varying float a,x; void main(){ gl_FragColor=vec4(1.,1.,1.,a*sin(x*3.14159)*.5*uO); ${TONE} }`,
  });
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 6; s.u = u; return s;
}

/* ---------- particles ---------- */

function makeParticles(N = 420) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(N * 3), Cc = new Float32Array(N * 4), Z = new Float32Array(N), list = Array.from({ length: N }, () => ({ life: 0 }));
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('c', new THREE.BufferAttribute(Cc, 4)); g.setAttribute('z', new THREE.BufferAttribute(Z, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { px: { value: 900 } },
    vertexShader: 'attribute vec4 c; attribute float z; uniform float px; varying vec4 k; varying float sq; varying vec2 ro; void main(){ float an=fract(z*977.)*6.28+position.y*1.7; ro=vec2(cos(an),sin(an)); k=c; sq=step(z,0.); vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=abs(z)*px/max(-p.z,.5); gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec4 k; varying float sq; varying vec2 ro; void main(){ vec2 q=gl_PointCoord-.5; vec2 e=abs(vec2(q.x*ro.x-q.y*ro.y,q.x*ro.y+q.y*ro.x)); float al=k.a; float a=mix(smoothstep(.5,.2,length(q)),step(e.x,.36)*step(e.y,.18),sq); if(al>1.5){ al-=2.; vec2 h=vec2(abs(q.x)*2.5,-q.y*2.5+.2); float hd=h.y-.62*sqrt(max(h.x,0.)); a=1.-smoothstep(.8,.9,h.x*h.x+hd*hd*1.25); } if(a*al<.01) discard; gl_FragColor=vec4(k.rgb,a*al); ${TONE} }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; let head = 0; const col = new THREE.Color();
  pts.emit = (n, fn) => { for (let i = 0; i < n; i++) { const p = list[head]; head = (head + 1) % N; Object.assign(p, { vx: 0, vy: 0, vz: 0, g: 9, drag: 0.6, size: 0.4, grow: 0, a: 1, max: 1, floor: -9 }, fn(i)); p.life = p.max; p.kind = p.heart ? 1 : 0; col.set(p.c); p.r = col.r; p.gg = col.g; p.b = col.b; } };
  pts.tick = dt => {
    for (let i = 0; i < N; i++) {
      const p = list[i]; if (p.life <= 0) { Cc[i * 4 + 3] = 0; continue; }
      p.life -= dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor) { p.y = p.floor; p.vx = p.vz = p.vy = 0; }
      const f = Math.max(0, p.life / p.max); P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; Z[i] = (Math.abs(p.size) + p.grow * (1 - f)) * Math.sign(p.size); Cc[i * 4] = p.r; Cc[i * 4 + 1] = p.gg; Cc[i * 4 + 2] = p.b; Cc[i * 4 + 3] = p.a * Math.min(1, f * 2.5) + (p.kind ? 2 : 0);
    }
    for (const n of ['position', 'c', 'z']) g.attributes[n].needsUpdate = true;
  };
  pts.u = m.uniforms; return pts;
}

/* ---------- the world ---------- */

export function createWorld(renderer) {
  const scene = new THREE.Scene();
  U.uNoise.value = makeNoiseTexture();
  const sky = makeSky(), clouds = makeClouds(), sea = makeSea(), streaks = makeStreaks(), fx = makeParticles();
  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#888', 0.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 260 });
  scene.add(sky, clouds, sea, streaks, fx, sun, sun.target, hemi); scene.fog = new THREE.FogExp2('#fff', 0.00115);

  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(), envSky = makeSky(); envScene.add(envSky);
  const envSea = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial()); envSea.rotation.x = -Math.PI / 2; envSea.position.y = -1; envScene.add(envSea);
  let env = null;

  const plants = {}; let geo = null;
  const mat = { palm: plantMaterial(0.075), bush: plantMaterial(0.12), rock: plantMaterial(0), tuft: plantMaterial(0.55), penguin: plantMaterial(0) };
  let group = null, course = null, movers = [], flags = [], peaks = [], sky2 = { birds: [], balloons: [] }, rainbow = null, disc = null, bats = null, mill = null, crater = null, thermals = [], targets = [], boats = [], M = null;

  function scatter(key, items) {
    if (!items.length) return;
    const m = new THREE.InstancedMesh(geo[key], mat[key], items.length), o = new THREE.Object3D(), k = new THREE.Color();
    items.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.r, 0); o.scale.setScalar(q.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, k.setScalar(0.82 + q.k * 0.3)); });
    m.castShadow = key !== 'tuft'; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m);
  }

  /* Distance markers for the Long Haul: a line of buoys and a sign every 250 m, and your own gold line. */
  const signs = {}, buoyGeo = new THREE.ConeGeometry(1.1, 3.6, 10), LANE = 0.36; let bestLine = null;
  const sign = (text, back, ink) => signs[text + back] ??= (() => { const e = document.createElement('canvas'); e.width = 512; e.height = 160; const x = e.getContext('2d', KEEP); x.fillStyle = back; x.beginPath(); x.roundRect(8, 8, 496, 144, 40); x.fill(); x.fillStyle = ink; x.font = '96px Knewave, "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 86, 460); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }); })();
  function line(d, text, colors, back, ink) {
    const g = new THREE.Group(), n = Math.min(41, Math.round((d * LANE * 2) / 22) | 1), m = new THREE.InstancedMesh(buoyGeo.clone(), new THREE.MeshStandardMaterial({ roughness: 0.5 }), n), o = new THREE.Object3D(), k = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = ((i / (n - 1)) * 2 - 1) * LANE; o.position.set(Math.sin(a) * d, 1.2, -Math.cos(a) * d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, k.set(colors[i % colors.length])); } m.frustumCulled = false; g.add(m);
    for (const a of d > 600 ? [-0.2, 0, 0.2] : [0]) { const q = new THREE.Sprite(sign(text, back, ink)); q.scale.set(23, 7.2, 1); q.position.set(Math.sin(a) * d, 9, -Math.cos(a) * d); g.add(q); }
    return g;
  }

  const glow = new THREE.MeshBasicMaterial({ color: '#ffd23f', fog: false }), hoop = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 10, 8), glow, 30), crumbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.8, fog: false }), 160), dot4 = new THREE.Matrix4(); let spotAt = null;
  hoop.visible = crumbs.visible = false; hoop.frustumCulled = false; scene.add(hoop, crumbs);
  function placeSpot(t) { // drapes over the ground, and rides along with anything that moves
    if (!spotAt) return; let { x, z } = spotAt; const I = course.islands[spotAt.i]; if (I) { const [mu, mw] = I.T.move ? I.T.move(t) : [0, 0]; [x, z] = S.toWorld(I, spotAt.u + mu, spotAt.w + mw); }
    for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU, q = i < 28 ? spotAt.r : 0, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; hoop.setMatrixAt(i, dot4.makeScale(i < 28 ? 1 : 1.8, i < 28 ? 1 : 1.8, i < 28 ? 1 : 1.8).setPosition(px, Math.max(0, S.ground(course, px, pz, t).h) + 0.25, pz)); } hoop.instanceMatrix.needsUpdate = true;
  }

  function dress(c) { // sky, light and sea colours
    const world = lookOf(c); geo = plants[world] ??= PLANTS[world](); M = moodOf(c); U.uStars.value = M.stars || 0; U.uAurora.value = M.aurora || 0; sea.u.uMode.value = M.mode || 0;
    sea.u.uSand.value.set(['#ffe6b0', '#dff4fb', '#ffb03a', '#ffffff', '#ffe0a4', '#9aa65c', '#38f0ff', '#c4c6d0'][world]); sea.u.uMov.value.forEach(v => v.set(0, 9999, 1, 0));
    const el = (M.el * Math.PI) / 180, az = (M.az * Math.PI) / 180;
    U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    U.uSunCol.value.set(M.sun); U.uTop.value.set(M.top); U.uMid.value.set(M.mid); U.uHor.value.set(M.hor);
    sun.color.set(M.sun); sun.intensity = M.sunI; hemi.color.set(M.sky); hemi.groundColor.set(M.ground); hemi.intensity = 1.75;
    scene.fog.color.set(M.hor).lerp(C(M.mid), 0.25); clouds.tint(M);
    sea.u.uDeep.value.set(M.deep); sea.u.uSea.value.set(M.sea); sea.u.uShallow.value.set(M.shallow);
  }

  function setCourse(c) {
    spotAt = null; hoop.visible = crumbs.visible = false;
    course = c; sea.u.uRoam.value.w = 0; if (roamMap) { roamMap.dispose(); roamMap = null; }
    if (group) { scene.remove(group); group.traverse(o => { o.windows?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.geometry && !Object.values(plants).some(p => Object.values(p).includes(o.geometry))) o.geometry.dispose(); }); }
    for (const t of targets) for (const m of [t.decal.material, t.decal.hl.material]) { m.map?.dispose(); m.dispose(); } // the old map's rings, or they pile up in memory
    group = new THREE.Group(); scene.add(group); thermals = []; targets = []; boats = []; movers = []; mill = null; rainbow = null; disc = bats = null; crater = c.islands.find(I => I.type === 'volcano') || null;
    const world = lookOf(c); dress(c);
    sea.u.uDepth.value?.dispose(); sea.u.uDepth.value = depthMap(c); sea.u.uFar.value = farDepth(c.world);
    envSea.material.color.set(M.sea); env?.dispose(); env = pmrem.fromScene(envScene, 0.02, 0.1, 50); scene.environment = env.texture; scene.environmentIntensity = 0.8;

    const r = S.rngFrom(c.seed + 99), put = { palm: [], bush: [], rock: [], tuft: [], penguin: [] };
    const drop = (kind, x, z, h, s) => put[kind].push({ x, y: h, z, s, r: r() * TAU, k: r() });
    const seedLand = (h, R, place, plan, clear, far) => {
      const slope = (u, w) => Math.hypot(h(u + 0.5, w) - h(u - 0.5, w), h(u, w + 0.5) - h(u, w - 0.5));
      for (const [kind, n, lo, hi, s0, s1] of plan) for (let i = 0, got = 0; i < n * 9 && got < n; i++) {
        const a = r() * TAU, q = Math.sqrt(r()) * R, u = Math.cos(a) * q, w = Math.sin(a) * q, y = h(u, w);
        if (y < lo || y > hi || clear(u, w, kind) || slope(u, w) > (kind === 'rock' ? 0.9 : 0.55)) continue;
        const [x, z] = place(u, w); drop(kind, x, z, y - 0.06, s0 + r() * (s1 - s0)); got++;
      }
    };

    bestLine = null; if (c.haul) for (let d = 250; d <= 4000; d += 250) group.add(line(d, `${d.toLocaleString()} m`, ['#ef3e2c', '#fff9ec'], d % 1000 ? '#fff9ec' : '#ef3e2c', d % 1000 ? '#0b3344' : '#ffffff'));
    const flush = () => { for (const k in put) { scatter(k, put[k]); put[k] = []; } };
    const land = (key, h, R, place, rings) => { const m = new THREE.Mesh(landGeometry(h, R, place, rings, key === 'gap' ? 220 : 128), landMat(key, world)); m.receiveShadow = m.castShadow = true; group.add(m); return m; };
    const same = (x, z) => [x, z];
    land('home', S.homeHeight, 36, same);
    seedLand(S.homeHeight, 14, same, [['tuft', 420, 11, 14, 0.7, 1.3], ['bush', 5, 11, 14, 0.6, 1], ['rock', 7, 11, 14, 0.3, 0.8]], (x, z, k) => k === 'tuft' ? Math.hypot(x, z + 5) < 1.6 : z < 3.5 && Math.abs(x) < 6.5);
    seedLand(S.homeHeight, 28, same, [['rock', 14, -0.4, 1.6, 0.8, 2.2]], () => false);
    for (const [x, z, s] of [[-7.5, 1.5, 1], [8, 3, 0.85], [-5, 7, 0.75]]) drop('palm', x, z, S.homeHeight(x, z) - 0.1, s);

    const PLAN = {
      sandbar: [['palm', 7, 1, 3, 0.8, 1.25], ['tuft', 260, 1.5, 3, 0.7, 1.3], ['rock', 9, -0.3, 2, 0.4, 1.1], ['bush', 4, 1.6, 3, 0.7, 1.1]],
      mesa: [['tuft', 420, 16, 22, 0.8, 1.4], ['bush', 9, 16, 22, 0.8, 1.4], ['palm', 4, 0.9, 2.6, 0.8, 1.1], ['rock', 22, -0.5, 2.5, 0.7, 2.2]],
      arch: [['palm', 5, 1, 3, 0.8, 1.1], ['tuft', 320, 1.3, 3, 0.8, 1.3], ['rock', 14, -0.4, 2, 0.6, 1.8], ['bush', 6, 1.5, 3, 0.7, 1.2]],
      volcano: [['palm', 14, 1, 6, 0.8, 1.3], ['bush', 34, 1.5, 11, 0.9, 1.8], ['tuft', 300, 1.5, 10, 0.9, 1.5], ['rock', 22, -0.4, 15, 0.6, 1.8]],
      lighthouse: [['tuft', 340, 1.8, 6, 0.8, 1.3], ['rock', 26, -0.5, 3, 0.8, 2.4], ['bush', 7, 2.4, 6, 0.7, 1.2]],
    };
    Object.assign(PLAN, {
      needle: [['tuft', 170, 20, 26, 0.8, 1.3], ['palm', 4, 0.9, 2.6, 0.8, 1.1], ['rock', 24, -0.5, 2.5, 0.6, 2]],
      gap: [['tuft', 420, 1.3, 30, 0.8, 1.4], ['bush', 12, 14, 30, 0.8, 1.4], ['palm', 7, 1, 2.8, 0.8, 1.2], ['rock', 20, -0.4, 2.5, 0.6, 1.9]],
      bowl: [['tuft', 420, 1.2, 14, 0.8, 1.3], ['palm', 6, 0.9, 2.4, 0.8, 1.1], ['bush', 9, 1, 13, 0.7, 1.2], ['rock', 14, -0.4, 2, 0.6, 1.6]],
      mill: [['tuft', 420, 1.4, 4, 0.8, 1.4], ['palm', 5, 1, 3.4, 0.8, 1.1], ['bush', 8, 1.6, 4, 0.7, 1.2], ['rock', 14, -0.4, 2, 0.6, 1.6]],
    });
    if (world === 5) for (const k in PLAN) PLAN[k].push(['penguin', k === 'mesa' ? 9 : 5, 1, 30, 0.9, 1.5]);
    if (world === 7) for (const k in PLAN) { PLAN[k].find(q => q[0] === 'tuft')[1] *= 0.1; const q = PLAN[k].find(q => q[0] === 'palm'); if (q) q[1] = Math.min(q[1], 3); }
    if (world === 1) for (const k in PLAN) { PLAN[k].find(q => q[0] === 'tuft')[1] *= 0.16; PLAN[k].push(['penguin', 4, 1, 30, 0.8, 1.15]); }
    for (const I of c.islands) {
      const place = (u, w) => S.toWorld(I, u, w), T = I.T, decal = makeTarget(I), beam = makeBeam(c.lesson ? T.ring : T.bull, c.lesson || world === 3 || (world === 4 && !M.stars)); let skin = null;
      if (T.move) {
        const m = { whale: makeWhale, duck: makeDuck, ship: makeShip }[I.type](world), hub = new THREE.Group(); hub.add(m, decal); hub.model = m; hub.I = I; hub.rotation.y = -I.a; hub.h0 = T.h(...T.move(0), 0);
        m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); group.add(hub); movers.push(hub); skin = m; sea.u.uMovS.value[movers.length - 1].set(...{ whale: [21, 8.6], duck: [11.6, 9.6], ship: [20.5, 7.2] }[I.type]);
      }
      else {
        const h = (u, w) => T.h(u, w, 0);
        skin = land(I.type, h, T.R, place, I.type === 'volcano' ? 100 : I.type === 'gap' ? 130 : 84);
        seedLand(h, T.R, place, PLAN[I.type], (u, w, k) => { const d = Math.hypot(u, w); if (k === 'tuft') return d < T.ring + 0.6; if (d < T.ring + 3) return true; if (I.type === 'lighthouse' && Math.hypot(u - S.LAMP.u, w - S.LAMP.w) < 7) return true; if (I.type === 'mill' && Math.hypot(u, w - S.MILL.w) < 5) return true; if (I.type === 'gap' && k === 'palm' && Math.abs(u) < 12) return true; if (k === 'penguin') return d > T.ring + 9; return k === 'palm' && w < -4 && Math.abs(u) < 14; });
        group.add(decal);
      }
      flush();
      if (I.type === 'arch') { const a = makeArch(world); a.position.set(I.x, 0, I.z); a.rotation.y = -I.a; a.castShadow = a.receiveShadow = true; group.add(a); }
      if (I.type === 'lighthouse') { const a = makeLighthouse(), [x, z] = place(S.LAMP.u, S.LAMP.w); a.position.set(x, T.h(S.LAMP.u, S.LAMP.w) - 0.4, z); a.rotation.y = -I.a; a.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); group.add(a); }
      if (I.type === 'mill') { mill = makeMill(world); const [x, z] = place(0, S.MILL.w); mill.position.set(x, T.h(0, S.MILL.w) - 0.3, z); mill.rotation.y = -I.a; mill.rotor.position.y = S.MILL.hubY - mill.position.y; mill.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); group.add(mill); }
      beam.position.set(I.x, T.move ? 0 : T.h(0, 0, 0), I.z); if (c.lesson) beam.scale.y = 2.4; group.add(beam); targets.push({ I, beam, decal, skin, gold: beam.material.uniforms.c.value.clone() });
    }
    flush();
    for (const th of c.thermals) { const t = makeThermal(th); thermals.push(t); group.add(t); }
    flags = []; peaks = []; sky2 = { birds: [], balloons: [] };
    for (const b of c.sky.birds) { const m = makeBird(world); m.scale.setScalar(1.15); m.d = b; sky2.birds.push(m); group.add(m); }
    for (const b of c.sky.balloons) { const m = makeAirship(b.kind); m.d = b; sky2.balloons.push(m); group.add(m); }
    for (const I of c.far) {
      const place = (u, w) => S.toWorld(I, u, w), m = new THREE.Mesh(landGeometry(I.h, I.R, place, 56, 88), landMat(I.far % 3 ? 'home' : 'mesa', world)); m.receiveShadow = m.castShadow = true; group.add(m);
      seedLand(I.h, I.R * 0.8, place, [['palm', 9, 1.6, 9, 0.9, 1.5], ['bush', 7, 1.8, 14, 0.9, 1.6], ['tuft', world === 1 || world === 7 ? 14 : 130, 1.8, 14, 0.9, 1.5], ['rock', 14, -0.4, 12, 0.8, 2.6], ...(world === 1 ? [['penguin', 5, 1.4, 4, 0.9, 1.2]] : [])], (u, w, k) => k !== 'tuft' && Math.hypot(u, w + I.R * 0.2) < I.R * 0.34);
      flush();
      const pk = makePeak(I); peaks.push(pk); group.add(pk);
      const f = makeFlag(), [x, z] = place(-I.R * 0.2, -I.R * 0.38); f.position.set(x, I.h(-I.R * 0.2, -I.R * 0.38) - 0.2, z); f.I = I; flags.push(f); group.add(f);
    }
    // a couple of sails, for life
    const clear = (x, z, d) => !c.far.some(I => Math.hypot(x - I.x, z - I.z) < I.R + d) && !c.islands.some(I => Math.hypot(x - I.x, z - I.z) < I.T.R + d);
    if (world === 1) { // drifting ice
      const floes = []; for (let k = 0; k < 150 && floes.length < 46; k++) { const a = (r() - 0.5) * 1.9, d = 60 + r() * 420, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (clear(x, z, -6)) floes.push([x, z, 1.5 + r() * 5]); }
      const m = new THREE.InstancedMesh(geo.rock, mat.rock, floes.length), o = new THREE.Object3D(); floes.forEach(([x, z, q], i) => { o.position.set(x, 0.05, z); o.rotation.y = r() * TAU; o.scale.set(q * 1.3, 0.55 + q * 0.12, q); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); group.add(m);
    }
    if (world === 3) { // heaps of cloud standing up out of the cloud sea
      for (let k = 0, n = 0; k < 260 && n < 44; k++) { const a = (r() - 0.5) * 2.1, d = 70 + r() * 480, x = Math.sin(a) * d, z = -Math.cos(a) * d, w = 26 + r() * 34 + d * 0.05; if (!clear(x, z, -12 + w * 0.42)) continue; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.56), clouds.mats[k % 5]); m.position.set(x, w * 0.1, z); m.scale.set(w, w * 0.62, w); m.lookAt(0, w * 0.1, 0); m.renderOrder = 3; group.add(m); n++; }
      rainbow = makeRainbow(); group.add(rainbow); }
    if (world === 4) { [[-0.35, 1330, 300], [-0.12, 1480, 210], [0.55, 1400, 260]].forEach(([a, d, q]) => { const m = makePyramid(); m.position.set(Math.sin(a) * d, -4, -Math.cos(a) * d); m.scale.setScalar(q); group.add(m); }); }
    if (world === 5) { bats = makeBats(); group.add(bats); }
    if (world === 6) { group.add(makeSkyline(r)); disc = makeSkyDisc('sun'); disc.scale.setScalar(620); disc.at = [0.02, 1900, 250]; group.add(disc); }
    if (world === 7) { disc = makeSkyDisc('earth'); disc.scale.setScalar(360); disc.at = [-0.3, 1800, 560]; group.add(disc); }
    clouds.visible = !M.space;
    if ([0, 1, 5].includes(world)) for (let i = 0; i < 3; i++) for (let k = 0; k < 40; k++) {
      const a = (r() - 0.5) * 1.5, d = 90 + r() * 300, x = Math.sin(a) * d, z = -Math.cos(a) * d;
      if (!clear(x, z, 12)) continue;
      const b = makeBoat(['#ef3e2c', '#ffd23f', '#2aa7a0'][i]); b.position.set(x, 0, z); b.rotation.y = r() * TAU; b.x0 = x; b.z0 = z; b.traverse(o => { if (o.isMesh) o.castShadow = true; }); boats.push(b); group.add(b); break;
    }
    mendNormals(group);
  }

  /* Free Fly: an empty sea, which roamview.js fills and clears as you go. */
  let roamMap = null; const RN = 512, RSIZE = 2100;
  function enterRoam(world, mood) {
    setCourse({ seed: 1, world, mood, islands: [], far: [], thermals: [], sky: { birds: [], balloons: [] }, winds: [], slip: 1 });
    for (const o of [...group.children]) { group.remove(o); o.traverse(q => { if (q.geometry && !Object.values(plants).some(p => Object.values(p).includes(q.geometry))) q.geometry.dispose(); }); } boats = [];
    roamMap = new THREE.DataTexture(new Uint8Array(RN * RN), RN, RN, THREE.RedFormat); roamMap.magFilter = roamMap.minFilter = THREE.LinearFilter; roamMap.needsUpdate = true; sea.u.uFar.value = roamMap; sea.u.uRoam.value.set(0, 0, RSIZE, 1); return group;
  }
  function roamLook(world, mood) { course.world = world; course.look = undefined; course.mood = mood; dress(course); envSea.material.color.set(M.sea); env?.dispose(); env = pmrem.fromScene(envScene, 0.02, 0.1, 50); scene.environment = env.texture; clouds.visible = !M.space; }
  // shallows round the islands near you. Each island keeps its own small map, so this is only copying.
  function roamDepth(isles, x, z) {
    const step = RSIZE / (RN - 1), d = roamMap.image.data; x = Math.round(x / step) * step; z = Math.round(z / step) * step; d.fill(0);
    for (const I of isles) { if (I.lift) continue; const n = I.shoal?.n || Math.ceil((2 * I.R) / step) + 1; I.shoal ??= (() => { const q = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = -I.R + i * step, w = -I.R + j * step; q[j * n + i] = u * u + w * w > I.R * I.R ? 0 : Math.min(255, Math.max(0, ((I.h(u, w) + 7) / 9) * 255)); } return Object.assign(q, { n }); })();
      const i0 = Math.round((I.x - I.R - x + RSIZE / 2) / step), j0 = Math.round((I.z - I.R - z + RSIZE / 2) / step); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i0 + i, b = j0 + j; if (a < 0 || b < 0 || a >= RN || b >= RN) continue; const k = b * RN + a, q = I.shoal[j * n + i]; if (q > d[k]) d[k] = q; } }
    roamMap.needsUpdate = true; sea.u.uRoam.value.x = x; sea.u.uRoam.value.y = z;
  }
  const plantsOf = w => (plants[w] ??= PLANTS[w]());

  const v = new THREE.Vector3(); let puff = 0, spout = 4, spark = 0;
  function update(t, dt, camera, focus) {
    U.uTime.value = t; sky.position.copy(camera.position); { const k = roamMap ? 1 : 0.85; clouds.position.set(camera.position.x * k, 0, camera.position.z * k); } if (rainbow) rainbow.position.set(-60 + camera.position.x * 0.9, -40, -950 + camera.position.z * 0.9);
    if (disc) { const [a, d, y] = disc.at; disc.position.set(camera.position.x + Math.sin(a) * d, y, camera.position.z - Math.cos(a) * d); disc.lookAt(camera.position.x, y, camera.position.z); }
    if (bats) bats.children.forEach(b => { const a = t * 0.35 + b.k * 0.8, q = 26 + b.k * 7; b.position.set(Math.cos(a) * q, 34 + Math.sin(t * 0.7 + b.k * 2) * 6 + b.k * 2, -110 + Math.sin(a) * q * 1.6); b.rotation.y = -a; b.children.forEach(w => (w.rotation.z = w.s * Math.sin(t * 13 + b.k) * 0.7)); });
    for (const f of flags) { if (Math.abs(f.position.z - camera.position.z) > 420) continue; const g = U.uGust.value; f.cloth.rotation.y = Math.atan2(-g.y, g.x); const p = f.cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2 - t * 7) * 0.2 * p.getX(i) * 0.4); p.needsUpdate = true; } sea.position.set(camera.position.x, 0, camera.position.z);
    streaks.u.uC.value.copy(camera.position);
    sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(U.uSun.value, 130);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()); fx.u.px.value = size.y / (2 * Math.tan((camera.fov * Math.PI) / 360));
    movers.forEach((hub, i) => {
      const I = hub.I, T = I.T, [u, w] = T.move(t), [x, z] = S.toWorld(I, u, w), m = hub.model, top = T.h(u, w, t); hub.position.set(x, top - hub.h0, z); sea.u.uMov.value[i].set(x, z, I.ca, I.sa);
      targets.find(q => q.I === I).beam.position.set(x, top, z);
      if (I.type === 'whale') {
        m.tail.rotation.z = Math.sin(t * 1.3) * 0.16 - 0.1; m.fins.forEach(f => (f.rotation.x = f.side * (0.2 + 0.18 * Math.sin(t * 1.1))));
        spout -= dt; if (spout < 0) { if (spout < -1.1) spout = 7; const [sx, sz] = S.toWorld(I, u + 12.5, w); fx.emit(2, () => ({ x: sx, y: 4.2, z: sz, vx: (Math.random() - 0.5) * 2.4, vz: (Math.random() - 0.5) * 2.4, vy: 11 + Math.random() * 4, g: 14, size: 0.5, grow: 1.5, a: 0.8, max: 1.5, c: ['#f2fdff', '#f2fdff', '#ff9a3a', '#ffffff', '#ffe0a4', '#b8ff7a', '#38f0ff', '#e8eaf2'][course.world] })); }
      }
      if (m.flag) { const p = m.flag.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 1.6 - t * 6) * 0.25 * (p.getX(k) + 2.2) * 0.4); p.needsUpdate = true; }
    });
    if (mill) mill.rotor.rotation.z = t * S.MILL.spin;
    if ((course && lookOf(course)) === 2 && dt > 0) { spark -= dt; if (spark < 0) { spark = 0.06; fx.emit(1, () => ({ x: camera.position.x + (Math.random() - 0.5) * 70, y: Math.random() * 14, z: camera.position.z + (Math.random() - 0.5) * 70, vy: 2 + Math.random() * 3, vx: Math.random() * 2 - 1, g: -0.6, drag: 0.2, size: 0.13, max: 4, a: 0.95, c: Math.random() > 0.4 ? '#ff8a2a' : '#ffd060' })); } }
    if ((course && lookOf(course)) === 1 && dt > 0) { spark -= dt; if (spark < 0) { spark = 0.07; fx.emit(1, () => ({ x: camera.position.x + (Math.random() - 0.5) * 60, y: camera.position.y + 6 + Math.random() * 12, z: camera.position.z + (Math.random() - 0.5) * 60, vy: -1.6, vx: U.uGust.value.x * 2, vz: U.uGust.value.y * 2, g: 0.1, drag: 0.05, size: 0.14, max: 6, a: 0.9, c: '#ffffff', floor: 0 })); } }
    for (const m of sky2.birds) {
      if (m.gone !== undefined) { // bopped: tumbles off, dazed but fine
        m.gone += dt; m.visible = m.gone < 1.6; m.position.x += m.vx * dt; m.position.z += m.vz * dt; m.position.y += (9 - m.gone * 9) * dt; m.rotation.x += dt * 9; m.rotation.z += dt * 6; continue;
      }
      const [x, y, z, a] = S.birdAt(m.d, t); m.position.set(x, y, z); m.rotation.set(0, -a + Math.PI, 0.3); const f = Math.sin(t * 0.9 + m.d.ph * 2) > 0.2 ? Math.sin(t * 11 + m.d.ph) * 0.5 : 0.12; m.wings.forEach(w => (w.rotation.z = w.s * f));
    }
    for (const m of sky2.balloons) if (m.visible) { m.position.set(...S.balloonAt(m.d, t)); m.rotation.y = t * 0.35 + m.d.ph; }
    for (const p of peaks) { p.star.rotation.y = t * 1.8; p.star.position.y = 7 + Math.sin(t * 2 + p.I.far) * 0.4; }
    boats.forEach((b, i) => { if (b.air) { b.position.y = b.y0 + Math.sin(t * 0.4 + i * 2) * 2.5; b.rotation.y = t * 0.1 + i; return; } b.position.y = Math.sin(t * 1.1 + i) * 0.15; b.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.05; b.rotation.x = Math.sin(t * 0.7 + i) * 0.06; });
    puff -= dt; if (puff < 0 && crater) { puff = 0.5; const I = crater; if (camera.position.distanceTo(v.set(I.x, 20, I.z)) < 330) fx.emit(1, () => ({ x: I.x + (Math.random() - 0.5) * 9, y: 17, z: I.z + (Math.random() - 0.5) * 9, vy: 4.5, vx: U.uGust.value.x * 1.4, vz: U.uGust.value.y * 1.4, g: -0.4, drag: 0.1, size: 3, grow: 9, a: 0.26, max: 7, c: '#efe2de' })); }
    if (dt > 0) for (const q of targets) if (q.owner?.lock && Math.random() < dt * 7) { const [x, z] = S.targetCentre(q.I, t), a = Math.random() * TAU, d = Math.random() * 26; if (camera.position.distanceTo(v.set(x, 8, z)) < 480) fx.emit(1, () => ({ x: x + Math.cos(a) * d, y: 3 + Math.random() * 16, z: z + Math.sin(a) * d, vy: 2.5, g: -0.4, drag: 0.4, size: 1.1, grow: -0.7, max: 1.3, a: 1, c: Math.random() > 0.5 ? '#ffffff' : q.owner.colour })); }
    fx.tick(dt); placeSpot(t);
  }
  return {
    scene, sun, fx, sea, setCourse, update, enterRoam, roamLook, roamDepth, plantsOf, plantMats: mat, get targets() { return targets; }, get group() { return group; }, holder: i => movers.find(m => m.I.i === i) || null,
    resetSky() { for (const m of sky2.birds) { m.gone = undefined; m.visible = true; } for (const m of sky2.balloons) m.visible = true; },
    hitSky(type, i, vx, vz) {
      const m = (type === 'bird' ? sky2.birds : sky2.balloons)[i]; if (!m) return; const { x, y, z } = m.position, n = k => (Math.random() - 0.5) * k;
      if (type === 'bird') { m.gone = 0; m.vx = vx * 0.5 + n(6); m.vz = vz * 0.5 + n(6); const c = BIRD[lookOf(course)]; fx.emit(16, i => ({ x, y, z, vx: vx * 0.3 + n(8), vy: n(6) + 2, vz: vz * 0.3 + n(8), g: 2.5, drag: 2.2, size: -0.3, max: 1.6, c: c[i % 3 ? 0 : 1] })); }
      else { m.visible = false; const c = BALLOON_LOOK[m.d.kind]; fx.emit(60, i => ({ x: x + n(6), y: y + n(6), z: z + n(6), vx: vx * 0.35 + n(16), vy: n(12) + 3, vz: vz * 0.35 + n(16), g: 7, drag: 1.4, size: -0.55, max: 1.9, c: i % 4 ? c[i % 2] : '#fffaf0' })); }
    },
    peakDone(k, done) { const p = peaks[k]; if (p) { p.star.material.color.set(done ? '#c8d0dc' : '#ffd23f'); p.star.material.emissive.set(done ? '#6c7484' : '#ffb400'); p.star.scale.setScalar(done ? 0.7 : 1); } },
    mark(i, d, u, w) { // light up the ring that was hit on island i
      for (const t of targets) t.decal.hl.visible = false; const t = targets[i]; if (!t || d === null) return; const Z = S.zoneRadii(t.I.T), z = Z.findIndex(q => d <= q); if (z < 0) return;
      const uu = t.decal.hl.material.uniforms; uu.zone.value.set(z ? Z[z - 1] : 0, Z[z]); uu.spot.value.set(u, w); t.decal.hl.visible = true;
    },
    claim(k, mine) { const f = flags.find(q => q.I.far === k); if (f) f.cloth.material.color.set(mine ? '#ffd23f' : '#ef3e2c'); },
    setWind(w) { U.uGust.value.set(w.x, w.z).multiplyScalar(0.22); streaks.u.uWind.value.set(w.x, 0, w.z); },
    // Party games: a circle on the ground (for FLING, 15 ft around the shot) and the path a shot flew.
    spot(s) { spotAt = s; hoop.visible = !!s; }, trace(all) { const path = all?.filter(q => Math.hypot(q[0], q[2]) > 22); crumbs.visible = !!path?.length; if (!crumbs.visible) return; crumbs.count = Math.min(160, path.length); for (let i = 0; i < crumbs.count; i++) crumbs.setMatrixAt(i, dot4.makeTranslation(...path[i])); crumbs.instanceMatrix.needsUpdate = true; crumbs.computeBoundingSphere(); },
    relight() { env?.dispose(); env = pmrem.fromScene(envScene, 0.02, 0.1, 50); scene.environment = env.texture; }, // after a graphics wipe: reflections are made on the chip, so they have to be made again
    bestAt(d) { if (bestLine) { group.remove(bestLine); bestLine.children[0].geometry.dispose(); } bestLine = null; if (course.haul && d > 60) group.add(bestLine = line(d, 'Your best', ['#ffd23f'], '#ffd23f', '#0b3344')); },
    // Island Grab: paint island i in its owner's colour, or give it back with null.
    own(i, colour, lock) {
      const t = targets[i]; if (!t) return; if (!colour) { if (t.coat) t.coat.uniforms.o.value = 0; t.beam.material.uniforms.c.value.copy(t.gold); t.owner = null; return; }
      if (!t.coat) { t.coat = makeCoat(); const L = []; t.skin?.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isCoat && !o.material.transparent) L.push(o); }); L.forEach(o => coatOn(o, t.coat)); }
      t.coat.uniforms.c.value.set(colour); t.coat.uniforms.o.value = 1; t.coat.uniforms.lock.value = lock ? 1 : 0; t.beam.material.uniforms.c.value.set(colour); t.owner = { colour, lock };
    },
    disown() { targets.forEach((_, i) => this.own(i, null)); },
    streaks(o) { streaks.u.uO.value = o; },
    blob(x, z, r, a) { sea.u.uBlob.value.set(x, z, r, a); },
  };
}
