// Party games: the rules, and nothing else. The phone and the scores service both run this file,
// so a game played across several phones always agrees with itself. It must not import anything.

export const FEET = 3.28084, NEAR = 15 / FEET; // how close a FLING match has to land, in metres
export const GAMES = {
  horse: { name: 'FLING', blurb: 'Match the shot or get a letter.', rules: ['One player sets a shot, with any glider. It has to land dry.', 'If it’s in the rings, everyone else has to hit that ring or better. Outside the rings, they have to land within 15 ft of it. On a far island, landing anywhere on it counts.', 'Everyone gets the same glider and wind, and can see the path it flew.', 'Miss and you get a letter. Spell the word and you’re out.', 'The setter keeps going until they miss, but can’t use the same island twice.'] },
  closest: { name: 'Closest', blurb: 'One target. Nearest gets the point.', rules: ['Every round picks a target and a glider, the same for everyone.', 'You get one throw each. Closest to the middle wins the point, even if you’re in the water.', 'Most points at the end wins. A tie goes to whoever was closer overall.'] },
  grab: { name: 'Island Grab', blurb: 'Claim islands. Steal them back.', rules: ['Land on an island to claim it.', 'Hit a better ring to steal it from someone else.', 'A red centre locks it. Nobody can take it off you.', 'When the throws run out, most islands wins.'] },
  knockout: { name: 'Knockout', blurb: 'Shortest flight loses a life.', rules: ['Everyone flies the same glider as far as they can.', 'The shortest flight each round loses a life.', 'Last one flying wins.'] },
};
// How long a game lasts. The host picks; the middle one is what you get otherwise.
export const LENGTHS = { closest: { ask: 'How many rounds?', opts: [3, 5, 10], std: 5 }, grab: { ask: 'How many throws each?', opts: [3, 5, 8], std: 5 }, knockout: { ask: 'How many lives?', opts: [1, 2, 3, 5], std: 2 } };
export const lengthOf = (game, n) => { const L = LENGTHS[game]; return L ? (L.opts.includes(n) ? n : L.std) : 0; };
export const WORDS = ['FLING', 'FAFO'], MOST_PLAYERS = 6, GRAB_ROUNDS = 5, TO_WIN = 3;
const KITS = [['gum', 'balsa', 'foil'], ['cardboard', 'balsa', 'balsa'], ['bubble', 'feather', 'balsa'], ['foil', 'balsa', 'rubber'], ['gum', 'feather', 'feather'], ['balsa', 'leaf', 'balsa'], ['cardboard', 'bubble', 'feather'], ['toast', 'balsa', 'foil']];
const FAR_KITS = [['foil', 'feather', 'can'], ['can', 'balloon', 'can'], ['foil', 'silk', 'rubber'], ['carbon', 'balsa', 'can'], ['rubber', 'paper', 'can'], ['balsa', 'leaf', 'can']];

export const alive = g => g.players.map((_, i) => i).filter(i => !g.players[i].out);
// Who may throw right now. Most rounds can be thrown in any order; Island Grab has to take turns.
export const may = g => (g.over ? [] : g.game === 'grab' ? g.queue.slice(0, 1) : g.queue);
// The glider everyone gets, or null when the thrower picks their own.
export const kitOf = g => (g.game === 'horse' ? g.shot?.build || null : g.game === 'knockout' ? FAR_KITS[(g.seed + g.n) % FAR_KITS.length] : KITS[(g.seed + g.n * 3) % KITS.length]);
export const targetOf = g => (g.game === 'closest' ? ((g.seed >>> 3) + g.n * 5) % 6 : -1);
export const stamp = g => `${g.n}${g.shot ? 'b' : 'a'}`; // which throw this is, so one sent twice only counts once

export function newGame({ game, word, names, flairs, seed, world, len }) {
  len = lengthOf(game, len);
  const g = { game, word: WORDS.includes(word) ? word : WORDS[0], seed, world, len, rounds: [], n: 0, e: 0, events: [], over: false, winners: [], queue: [], thrown: {}, shot: null, lead: null, setter: 0, used: [], owners: Array(6).fill(null), players: names.map((name, i) => ({ name, flair: flairs?.[i] || '', out: false, letters: 0, score: 0, lives: game === 'knockout' ? len : 0 })) };
  startRound(g); return g;
}
const note = (g, k, p, more) => { g.events.push({ id: ++g.e, k, p, ...more }); if (g.events.length > 12) g.events.shift(); };
const after = (g, p) => { for (let k = 1; k <= g.players.length; k++) { const i = (p + k) % g.players.length; if (!g.players[i].out) return i; } return p; };
// What happened, round by round, for the results at the end.
const jot = (g, row) => { (g.rounds ||= []).push(row); if (g.rounds.length > 60) g.rounds.shift(); };
function startRound(g) {
  g.thrown = {}; g.shot = null; g.lead = null; const a = alive(g);
  if (g.game === 'horse') { if (g.players[g.setter].out) { g.setter = after(g, g.setter); g.used = []; } g.queue = [g.setter]; }
  else { const k = g.n % a.length; g.queue = [...a.slice(k), ...a.slice(0, k)]; } // take turns at going first
}
function win(g, who) { g.over = true; g.winners = who; g.queue = []; note(g, 'win', who[0]); }
const pass = g => { g.setter = after(g, g.setter); g.used = []; g.n++; startRound(g); };

// Does throw t match shot s? Also how far apart they landed, in metres.
export function matches(s, t) {
  const same = s.i >= 0 ? t.i === s.i : t.f === s.f, d = same && s.i >= 0 ? Math.hypot(t.u - s.u, t.w - s.w) : Math.hypot(t.x - s.x, t.z - s.z);
  if (s.f >= 0) return { ok: same && (!s.peak || t.peak), d }; if (s.ring >= 25) return { ok: same && t.ring >= s.ring, d }; return { ok: same && d <= NEAR, d };
}
export const locked = o => !!o && o.ring === 100;
const countUp = g => { const s = grabScores(g), top = Math.max(...alive(g).map(p => s[p])); win(g, alive(g).filter(p => s[p] === top)); };
const PLAY = {
  horse(g, p, t) {
    if (!g.shot) {
      const key = t.i >= 0 ? 'i' + t.i : t.f >= 0 ? 'f' + t.f : '';
      if (!key || g.used.includes(key)) { note(g, 'nope', p, { why: key ? 'used' : 'wet', i: t.i, f: t.f }); jot(g, { set: p, i: -1, f: -1, v: {} }); return pass(g); }
      g.shot = { ...t, by: p }; g.used.push(key); g.queue = []; for (let i = after(g, p); i !== p; i = after(g, i)) g.queue.push(i); note(g, 'set', p, { i: t.i, f: t.f, ring: t.ring, peak: t.peak }); jot(g, { set: p, i: t.i, f: t.f, ring: t.ring, v: {} }); return;
    }
    const m = matches(g.shot, t), P = g.players[p], ft = g.shot.ring >= 25 || g.shot.f >= 0 ? null : Math.round(m.d * FEET);
    const row = g.rounds?.at(-1); if (row?.v) row.v[p] = m.ok ? 'ok' : g.word[P.letters];
    if (m.ok) return note(g, 'match', p, { ft }); note(g, 'letter', p, { ft, letter: g.word[P.letters] }); P.letters++;
    if (P.letters >= g.word.length) { P.out = true; note(g, 'out', p); }
  },
  closest(g, p, t) { g.thrown[p] = t.to; note(g, 'near', p, { ft: Math.round(t.to * FEET) }); if (!g.lead || t.to < g.lead.to) g.lead = { p, to: t.to, x: t.x, z: t.z }; },
  knockout(g, p, t) { g.thrown[p] = t.flown; note(g, 'flew', p, { m: Math.round(t.flown) }); },
  grab(g, p, t) {
    const o = t.i >= 0 && g.owners[t.i]; if (t.i < 0) return note(g, 'wet', p);
    if (o && (o.p === p ? t.ring <= o.ring : t.ring <= o.ring)) return note(g, 'held', p, { i: t.i, from: o.p, ring: o.ring });
    g.owners[t.i] = { p, ring: t.ring }; { const P = g.players[p]; P.claims = (P.claims || 0) + 1; if (o && o.p !== p) P.steals = (P.steals || 0) + 1; } note(g, 'claim', p, { i: t.i, ring: t.ring, from: o && o.p !== p ? o.p : -1 }); if (g.owners.every(q => locked(q))) countUp(g); // nothing left to fight over
  },
};
const END = {
  horse(g) { if (g.used.length >= 6) g.used = []; },
  closest(g) { const ps = Object.keys(g.thrown).map(Number).filter(p => !g.players[p].out).sort((a, b) => g.thrown[a] - g.thrown[b]); if (!ps.length) return; const T = g.thrown; g.players[ps[0]].score++; for (const p of ps) g.players[p].off = (g.players[p].off || 0) + T[p]; note(g, 'point', ps[0]); jot(g, { i: targetOf(g), win: ps[0], v: Object.fromEntries(ps.map(p => [p, Math.round(T[p] * FEET)])) });
    if (!g.len) { if (g.players[ps[0]].score >= TO_WIN) win(g, [ps[0]]); return; } // a game started before lengths could be chosen
    if (g.n + 1 >= g.len) { const top = Math.max(...alive(g).map(p => g.players[p].score)); win(g, alive(g).filter(p => g.players[p].score === top).sort((a, b) => (g.players[a].off || 0) - (g.players[b].off || 0)).slice(0, 1)); } },
  knockout(g) { const ps = Object.keys(g.thrown).map(Number).filter(p => !g.players[p].out).sort((a, b) => g.thrown[a] - g.thrown[b]); if (!ps.length) return; const P = g.players[ps[0]]; P.lives--; jot(g, { win: ps.at(-1), lose: ps[0], v: Object.fromEntries(ps.map(p => [p, Math.round(g.thrown[p])])) }); note(g, 'life', ps[0], { left: P.lives }); if (P.lives <= 0) { P.out = true; note(g, 'out', ps[0]); } },
  grab(g) { if (g.n + 1 < (g.len || GRAB_ROUNDS)) return; countUp(g); },
};
// Islands first; the rings they were won with only break ties.
export const grabScores = g => g.players.map((_, p) => g.owners.reduce((a, o) => a + (o?.p === p ? 1 + o.ring / 1000 : 0), 0));
function carryOn(g) {
  if (g.over) return true; const a = alive(g); if (a.length <= 1) { win(g, a); return true; }
  if (!g.queue.length) { END[g.game](g); if (g.over) return true; const b = alive(g); if (b.length <= 1) { win(g, b); return true; } g.n++; startRound(g); }
  return true;
}
export function throwOne(g, p, t) { if (!may(g).includes(p)) return false; g.queue = g.queue.filter(q => q !== p); PLAY[g.game](g, p, t); return carryOn(g); }
export function quit(g, p) { // someone leaves, or is dropped for being away too long
  const P = g.players[p]; if (g.over || !P || P.out) return false; P.out = P.left = true; const setting = g.game === 'horse' && !g.shot && g.setter === p; g.queue = g.queue.filter(q => q !== p); delete g.thrown[p]; if (g.lead?.p === p) g.lead = null; g.owners = g.owners.map(o => (o?.p === p ? null : o)); note(g, 'quit', p);
  if (setting && alive(g).length > 1) { pass(g); return true; } return carryOn(g);
}

// Whatever a phone sends is squeezed into this shape before it's believed.
export function cleanThrow(t) {
  if (!t || typeof t !== 'object') return null; const n = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null), out = { i: n(t.i, -1, 5), f: n(t.f, -1, 6), ring: [100, 75, 50, 25, 10].includes(t.ring) ? t.ring : 0, d: n(t.d, 0, 9999) ?? 0, u: n(t.u, -9999, 9999), w: n(t.w, -9999, 9999), x: n(t.x, -9999, 9999), z: n(t.z, -9999, 9999), to: n(t.to, 0, 99999), flown: n(t.flown, 0, 6000), peak: t.peak === true };
  if (Object.values(out).includes(null) || !Number.isInteger(out.i) || !Number.isInteger(out.f)) return null;
  out.build = Array.isArray(t.build) && t.build.length === 3 && t.build.every(m => typeof m === 'string' && /^[a-z]{2,12}$/.test(m)) ? t.build : null; if (!out.build) return null;
  out.path = Array.isArray(t.path) ? t.path.filter(q => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite)).slice(0, 160).map(q => q.map(v => Math.round(Math.max(-9999, Math.min(9999, v))))) : []; return out;
}

/* ---------- words ---------- */

export const RINGS = { 100: 'red centre', 75: 'yellow ring', 50: 'white ring', 25: 'outer red ring' };
// place(i, f) gives an island's name
export function tell(g, e, place) {
  const N = g.players[e.p]?.name ?? 'Nobody', at = () => place(e.i ?? -1, e.f ?? -1);
  switch (e.k) {
    case 'set': return e.f >= 0 ? `${N} reached ${at()}${e.peak ? ', right on the mountaintop' : ''}.` : e.ring >= 25 ? `${N} hit the ${RINGS[e.ring]} on ${at()}.` : `${N} landed on ${at()}, outside the rings.`;
    case 'nope': return e.why === 'used' ? `${N} already used ${at()}, so that’s a miss.` : `${N} didn’t land a shot.`;
    case 'match': return `${N} matched it${e.ft === null ? '' : `, ${e.ft} ft away`}.`;
    case 'letter': return `${N} missed${e.ft === null ? '' : `, ${e.ft.toLocaleString()} ft away,`} and gets ${'GDYP'.includes(e.letter) ? 'a' : 'an'} ${e.letter}.`;
    case 'near': return `${N} landed ${e.ft.toLocaleString()} ft from the middle.`;
    case 'point': return `${N} was closest and gets the point.`;
    case 'flew': return `${N} flew ${e.m.toLocaleString()} m.`;
    case 'life': return `${N} was shortest${e.left > 0 ? ` and has ${e.left} ${e.left === 1 ? 'life' : 'lives'} left` : ''}.`;
    case 'wet': return `${N} missed every island.`;
    case 'held': return e.from === e.p ? `${N} already holds ${at()}.` : e.ring === 100 ? `${at()} is locked. ${g.players[e.from].name} hit the red centre.` : `${g.players[e.from].name} keeps ${at()}. ${N} needed better than ${RINGS[e.ring] ? `the ${RINGS[e.ring]}` : 'that'}.`;
    case 'claim': return (e.from >= 0 ? `${N} stole ${at()} from ${g.players[e.from].name}` : `${N} claimed ${at()}`) + (e.ring === 100 ? ' and locked it!' : e.from >= 0 ? '!' : '.');
    case 'out': return `${N} is out!`; case 'quit': return `${N} left the game.`; case 'win': return g.winners.length > 1 ? 'It’s a tie!' : `${N} wins!`;
  }
  return '';
}
// What a turn alert says to player p.
export function nudge(g, p) {
  const name = GAMES[g.game].name, P = g.players[p]; if (g.over) return { title: g.winners.includes(p) ? (g.winners.length > 1 ? 'It’s a tie!' : 'You win!') : `${g.players[g.winners[0]]?.name ?? 'Nobody'} wins!`, body: `That’s the end of your ${name} game.` };
  const body = g.game === 'horse' ? (g.shot ? `${g.players[g.shot.by].name} set a shot. Match it or get a letter.` : 'It’s your turn to set the shot.') : g.game === 'closest' ? `Round ${g.n + 1}${g.len ? ` of ${g.len}` : ''}. ${g.lead ? `${g.players[g.lead.p].name} leads with ${Math.round(g.lead.to * FEET)} ft.` : 'Closest to the target wins the point.'}` : g.game === 'grab' ? `Throw ${g.n + 1} of ${g.len || GRAB_ROUNDS}. Go and grab an island.` : `Shortest flight loses a life. You have ${P.lives}.`;
  return { title: `Your turn in ${name}`, body };
}
