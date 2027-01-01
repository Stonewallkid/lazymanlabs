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
  dart: () => { hiss(300, 900, 0.09, { vol: 0.7, q: 2 }); tone(150, 60, 0.14, { vol: 0.7 }); for (let i = 0; i < 5; i++) setTimeout(() => tone(330 - i * 8, 300 - i * 8, 0.05, { vol: 0.2 - i * 0.035 }), 60 + i * 55); },
  stick: () => { hiss(400, 1500, 0.13, { vol: 0.55, q: 3 }); tone(220, 90, 0.16, { vol: 0.5 }); },
  splash: () => { hiss(900, 260, 0.9, { vol: 0.65, type: 'lowpass' }); hiss(3800, 1200, 0.5, { vol: 0.2, at: 0.05 }); tone(210, 60, 0.3, { vol: 0.3 }); },
  bull: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => pluck(f, i * 0.075, 0.26)),
  ring: () => [523, 659, 784].forEach((f, i) => pluck(f, i * 0.09)),
  land: () => [392, 523].forEach((f, i) => pluck(f, i * 0.1)),
  miss: () => [330, 294, 247].forEach((f, i) => pluck(f, i * 0.15, 0.16)),
  perfect: () => [523, 659, 784, 1047, 784, 1047, 1319, 1568, 2093].forEach((f, i) => pluck(f, i * 0.12, 0.28)),
};
// The dance party: a beat that fades in as you get close. Set every frame; 0 is silence.
let deck = null;
export function groove(level) {
  if (!ctx || (!deck && level < 0.02)) return; const now = ctx.currentTime, STEP = 60 / 128 / 4;
  if (!deck) { deck = { g: ctx.createGain(), at: now + 0.05, n: 0 }; deck.g.gain.value = 0; deck.g.connect(out); }
  deck.g.gain.setTargetAtTime(level * 0.75, now, 0.15); if (level < 0.02 && deck.g.gain.value < 0.01) { deck.g.disconnect(); deck = null; return; } if (deck.at < now) deck.at = now + 0.02;
  const hit = (f0, f1, len, vol, type = 'sine') => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, deck.at); o.frequency.exponentialRampToValueAtTime(f1, deck.at + len); g.gain.setValueAtTime(vol, deck.at); g.gain.exponentialRampToValueAtTime(0.0001, deck.at + len); o.connect(g).connect(deck.g); o.start(deck.at); o.stop(deck.at + len + 0.02); };
  const noise = (len, vol, f) => { const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; q.type = 'highpass'; q.frequency.value = f; g.gain.setValueAtTime(vol, deck.at); g.gain.exponentialRampToValueAtTime(0.0001, deck.at + len); s.connect(q).connect(g).connect(deck.g); s.start(deck.at, Math.random()); s.stop(deck.at + len + 0.02); };
  while (deck.at < now + 0.12) { const n = deck.n % 64, b = n % 16, root = [55, 55, 65.4, 49][Math.floor(n / 16)]; if (b % 4 === 0) hit(150, 42, 0.22, 0.9); if (b % 8 === 4) noise(0.14, 0.3, 1500); if (b % 4 === 2) noise(0.05, 0.22, 7000); if ([2, 3, 6, 7, 10, 11, 14].includes(b)) hit(root * 2, root * 1.98, 0.12, 0.26, 'sawtooth'); if ([0, 3, 6, 9, 12].includes(b)) for (const k of [4, 4.76, 6]) hit(root * k * (n >= 48 ? 1.122 : 1), root * k, 0.16, 0.07, 'square'); deck.at += STEP; deck.n++; }
}
// An engine note that follows your speed.
let motor = null; const VOICE = { prop: ['triangle', 58, 0.05], blower: ['sawtooth', 96, 0.028], twin: ['triangle', 72, 0.055], jetpack: ['sawtooth', 44, 0.035], flap: ['sine', 30, 0.05], rocket: ['sawtooth', 34, 0.05], saucer: ['sine', 210, 0.03] };
export function engine(id, v) {
  if (!ctx) return; const t = ctx.currentTime; if (!id) { if (motor) { motor.g.gain.setTargetAtTime(0, t, 0.1); motor.o.stop(t + 0.6); motor = null; } return; } const [type, f, vol] = VOICE[id] || VOICE.prop;
  if (!motor || motor.id !== id) { if (motor) motor.o.stop(t + 0.1); const o = ctx.createOscillator(), g = ctx.createGain(), q = ctx.createBiquadFilter(); o.type = type; q.type = 'lowpass'; q.frequency.value = 700; g.gain.value = 0; o.connect(q).connect(g).connect(out); o.start(); motor = { id, o, g }; }
  motor.o.frequency.setTargetAtTime(f * (0.7 + v / 45) * (id === 'saucer' ? 1 + Math.sin(t * 9) * 0.12 : 1), t, 0.08); motor.g.gain.setTargetAtTime(vol, t, 0.2);
}
Object.assign(sfx, { scrap: (n = 0) => pluck([659, 740, 831, 880, 988, 1109, 1175, 1319][n % 8], 0, 0.13), clip: () => { hiss(3000, 700, 0.14, { vol: 0.4 }); [440, 660, 880, 1320].forEach((f, i) => pluck(f, i * 0.06, 0.24)); }, honk: () => { tone(330, 280, 0.16, { type: 'sawtooth', vol: 0.12 }); tone(300, 250, 0.2, { type: 'sawtooth', vol: 0.12, at: 0.2 }); }, moo: () => tone(150, 105, 1, { type: 'sawtooth', vol: 0.12, attack: 0.15 }), sneeze: () => { tone(200, 520, 0.4, { vol: 0.25, attack: 0.2 }); hiss(2600, 500, 0.8, { vol: 0.9, at: 0.42 }); }, bang: () => { hiss(900, 120, 0.6, { vol: 0.5, type: 'lowpass' }); hiss(6000, 2500, 0.7, { vol: 0.12, at: 0.12 }); }, quack: () => { for (const a of [0, 0.17]) tone(620, 420, 0.12, { type: 'square', vol: 0.07, at: a }); }, meow: () => { tone(520, 900, 0.25, { type: 'triangle', vol: 0.22, attack: 0.06 }); tone(900, 480, 0.45, { type: 'triangle', vol: 0.22, at: 0.25 }); }, warp: () => { tone(120, 1800, 0.9, { type: 'sawtooth', vol: 0.12, attack: 0.1 }); hiss(300, 5000, 1, { vol: 0.4 }); }, toast: () => { tone(1200, 1190, 0.35, { type: 'triangle', vol: 0.2 }); tone(180, 420, 0.12, { vol: 0.3 }); }, whoosh: () => hiss(500, 2400, 0.45, { vol: 0.35 }) });
