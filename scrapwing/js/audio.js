// All sound is made on the spot, so there is nothing to download.
let ctx = null, out = null, wind = null, noiseBuf = null, muted = false;
export function wake() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8; const c = ctx.createDynamicsCompressor(); out.connect(c).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8; const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); wind = { f, g };
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
export const mute = m => { muted = m; if (out) out.gain.value = m ? 0 : 0.8; };
export function air(speed) { if (!wind) return; const t = ctx.currentTime, k = Math.max(0, speed / 45); wind.g.gain.setTargetAtTime(k * k * 0.34, t, 0.15); wind.f.frequency.setTargetAtTime(260 + 1300 * k, t, 0.15); }
function tone(f0, f1, len, { type = 'sine', vol = 0.3, at = 0, attack = 0.004 } = {}) {
  if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
}
function hiss(f0, f1, len, { vol = 0.3, at = 0, q = 0.8, type = 'bandpass' } = {}) {
  if (!ctx) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + 0.05);
}
const pluck = (f, at = 0, vol = 0.22) => { tone(f, f * 0.998, 0.7, { type: 'triangle', vol, at }); tone(f * 2, f * 2, 0.25, { vol: vol * 0.4, at }); };
export const sfx = {
  tick: () => tone(900, 600, 0.05, { type: 'triangle', vol: 0.12 }),
  pick: i => pluck([330, 392, 440, 523, 587, 659][i % 6], 0, 0.18),
  creak: p => tone(90 + p * 120, 80 + p * 130, 0.07, { type: 'sawtooth', vol: 0.045 }),
  launch: p => { tone(140 + p * 60, 48, 0.45, { type: 'triangle', vol: 0.6 }); tone(420, 90, 0.18, { type: 'square', vol: 0.09 }); hiss(500, 2600, 0.5, { vol: 0.35 }); },
  snap: () => { tone(1900, 240, 0.16, { type: 'square', vol: 0.14 }); tone(660, 1320, 0.5, { vol: 0.2 }); hiss(5000, 900, 0.09, { vol: 0.4 }); },
  dive: () => { tone(900, 170, 0.9, { vol: 0.16, attack: 0.05 }); },
  bounce: h => { tone(150, 420, 0.22, { vol: 0.45 }); tone(300, 800, 0.16, { type: 'triangle', vol: 0.12 }); },
  skip: n => { hiss(1800, 500, 0.25, { vol: 0.4 }); tone(260 + n * 70, 520 + n * 130, 0.18, { vol: 0.35 }); },
  bird: () => { tone(1500, 2300, 0.09, { type: 'triangle', vol: 0.22 }); tone(2100, 1300, 0.13, { type: 'triangle', vol: 0.2, at: 0.1 }); hiss(2600, 900, 0.18, { vol: 0.18 }); },
  pop: k => { hiss(3200, 500, 0.12, { vol: 0.6 }); tone(520, 140, 0.12, { type: 'square', vol: 0.12 }); ({ boost: [392, 587, 880], lift: [440, 660, 990], thread: [523, 659, 784], star: [784, 1047, 1568] }[k] || []).forEach((f, i) => pluck(f, 0.06 + i * 0.07, 0.24)); },
  reborn: () => { hiss(300, 3000, 0.7, { vol: 0.5 }); [330, 440, 587, 880].forEach((f, i) => pluck(f, i * 0.08, 0.26)); },
  peak: () => [523, 784, 1047, 1319, 1047, 1319, 1568, 2093, 2637].forEach((f, i) => pluck(f, i * 0.11, 0.28)),
  thud: () => { tone(130, 45, 0.2, { vol: 0.6 }); hiss(700, 200, 0.3, { vol: 0.35 }); },
  bonk: () => { tone(320, 120, 0.2, { type: 'triangle', vol: 0.5 }); tone(700, 500, 0.08, { type: 'square', vol: 0.08 }); },
  stick: () => { hiss(400, 1500, 0.13, { vol: 0.55, q: 3 }); tone(220, 90, 0.16, { vol: 0.5 }); },
  splash: () => { hiss(900, 260, 0.9, { vol: 0.65, type: 'lowpass' }); hiss(3800, 1200, 0.5, { vol: 0.2, at: 0.05 }); tone(210, 60, 0.3, { vol: 0.3 }); },
  bull: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => pluck(f, i * 0.075, 0.26)),
  ring: () => [523, 659, 784].forEach((f, i) => pluck(f, i * 0.09)),
  land: () => [392, 523].forEach((f, i) => pluck(f, i * 0.1)),
  miss: () => [330, 294, 247].forEach((f, i) => pluck(f, i * 0.15, 0.16)),
  perfect: () => [523, 659, 784, 1047, 784, 1047, 1319, 1568, 2093].forEach((f, i) => pluck(f, i * 0.12, 0.28)),
};
