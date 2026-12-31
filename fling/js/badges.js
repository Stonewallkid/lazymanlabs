// Badges: ladders that climb with everything you've ever done, and one-off feats.
// Nothing here changes how the game plays, and badges can never be lost.
import { PLAIN, LEGENDS, WORLDS } from './sim.js';

const count = o => Object.keys(o || {}).length;
export const blankStats = () => ({ dist: 0, flights: 0, swims: 0, birds: 0, pops: 0, skips: 0, streak: 0, best: 0, lastDay: 0, mats: {}, lands: {} });

// value(s) reads from {stats, rec, levels, peaks, reached}; tiers are [how much, what it's called]
export const LADDERS = [
  { id: 'km', name: 'Total distance', icon: 'wing', unit: 'km', value: s => s.stats.dist / 1000, tiers: [[1, 'Off the ground'], [10, 'Round the block'], [100, 'Edge of space'], [1000, 'Road trip'], [10000, 'Jet lag'], [40075, 'Around the world'], [384400, 'To the Moon'], [1000000, 'Million-kilometre club']] },
  { id: 'far', name: 'One flight', icon: 'far', unit: 'm', value: s => Math.max(s.rec.far, s.rec.haul || 0), tiers: [[100, 'Baby bird'], [250, 'Airborne'], [500, 'Long hauler'], [750, 'Out of sight'], [1000, 'First kilometre'], [1250, 'Off the map'], [1500, 'Gone fishing'], [2000, 'Over the horizon'], [3000, 'Does it ever land?']] },
  { id: 'career', name: 'Career points', icon: 'star', unit: 'points', value: s => s.rec.career, tiers: [[100, 'Pocket money'], [1000, 'Four figures'], [10000, 'Serious scrap'], [50000, 'Scrap baron'], [100000, 'Junk tycoon'], [1000000, 'Scrap millionaire']] },
  { id: 'round', name: 'One round', icon: 'cup', unit: 'points', value: s => s.rec.points, tiers: [[100, 'Warm-up'], [250, 'Tidy round'], [400, 'Island hopper'], [500, 'Half a grand'], [600, 'Master of junk'], [700, 'Nearly perfect'], [800, 'Perfect round']] },
  { id: 'bulls', name: 'Red centres', icon: 'target', unit: 'hits', value: s => s.rec.bulls, tiers: [[1, 'Bullseye'], [10, 'Good eye'], [50, 'Sharpshooter'], [100, 'Hundred club'], [500, 'Laser eyes'], [1000, 'Never misses']] },
  { id: 'stars', name: 'Level stars', icon: 'stars', unit: 'stars', value: s => Object.values(s.levels).reduce((a, b) => a + b, 0), tiers: [[1, 'Star pupil'], [15, 'Twinkle'], [30, 'Bright spark'], [75, 'Constellation'], [150, 'Supernova'], [240, 'Every last star']] },
  { id: 'isles', name: 'Far islands', icon: 'island', unit: 'islands', value: s => count(s.reached), tiers: [[1, 'Land ahoy'], [5, 'Explorer'], [14, 'Mapmaker'], [28, 'Half the world'], [56, 'Been everywhere']] },
  { id: 'peaks', name: 'Mountaintops', icon: 'peak', unit: 'peaks', value: s => count(s.peaks), tiers: [[1, 'King of the hill'], [5, 'Mountain goat'], [14, 'High life'], [28, 'Thin air'], [56, 'Top of every world']] },
  { id: 'special', name: 'Special planes', icon: 'crown', unit: 'planes', value: s => LEGENDS.filter(k => s.rec.owned?.includes('mat:' + k)).length, tiers: [[1, 'Something special'], [4, 'Private collection'], [8, 'The whole hangar']] },
  { id: 'pops', name: 'Balloons popped', icon: 'balloon', unit: 'balloons', value: s => s.stats.pops, tiers: [[1, 'Pop'], [25, 'Party pooper'], [100, 'Pin cushion'], [500, 'Balloon menace']] },
  { id: 'birds', name: 'Birds bopped', icon: 'bird', unit: 'birds', value: s => s.stats.birds, tiers: [[1, 'Sorry, bird'], [25, 'Feathers everywhere'], [100, 'Flight risk'], [500, 'Wanted by birds']] },
  { id: 'skips', name: 'Water skips', icon: 'skip', unit: 'skips', value: s => s.stats.skips, tiers: [[5, 'Plip plop'], [50, 'Stone skipper'], [250, 'Walks on water'], [1000, 'Ripple effect']] },
  { id: 'swims', name: 'Ditched', icon: 'drop', unit: 'splashes', value: s => s.stats.swims, tiers: [[1, 'Just a dip'], [25, 'Doggy paddle'], [100, 'Submarine captain'], [500, 'Half fish']] },
  { id: 'flights', name: 'Launches', icon: 'sling', unit: 'launches', value: s => s.stats.flights, tiers: [[10, 'One more go'], [100, 'Just one more'], [1000, 'Send help'], [10000, 'Certified pilot']] },
  { id: 'streak', name: 'Days in a row', icon: 'flame', unit: 'days', value: s => s.stats.best, tiers: [[2, 'Back again'], [7, 'Full week'], [30, 'Habit formed'], [100, 'Part of the furniture'], [365, 'A whole year']] },
  { id: 'finds', name: 'Discoveries', icon: 'far', unit: 'finds', value: s => Object.keys(s.roam?.log || {}).length, tiers: [[1, 'Curious'], [5, 'Nosy'], [12, 'Snoop'], [24, 'Professional snoop'], [35, 'Seen everything']] },
];

// f describes the throw that just ended
export const FEATS = [
  { id: 'first', name: 'Hole in one', icon: 'target', how: 'Hit the red centre with the first throw of a round.', test: f => f.bull && f.throwNo === 1 && !f.level },
  { id: 'last', name: 'Saved the best', icon: 'target', how: 'Hit the red centre with your very last glider.', test: f => f.bull && f.left === 0 && !f.level },
  { id: 'nodive', name: 'Look, no hands', icon: 'target', how: 'Hit the red centre without diving.', test: f => f.bull && !f.dived },
  { id: 'faith', name: 'Leap of faith', icon: 'cut', how: 'Cut the thread within a second of launch, and still land in the rings.', test: f => f.ringed && f.cutAt < 1 },
  { id: 'sweep', name: 'Paint box', icon: 'rings', how: 'Land on all four ring colours in one round.', test: f => !f.level && [100, 75, 50, 25].every(p => f.roundHits.includes(p)) },
  { id: 'duck', name: 'Duck rider', icon: 'duck', how: 'Land on the giant duck.', test: f => f.type === 'duck' },
  { id: 'whale', name: 'Whale hello', icon: 'skip', how: 'Land on the whale.', test: f => f.type === 'whale' },
  { id: 'ship', name: 'Stowaway', icon: 'ship', how: 'Land on the ship’s deck.', test: f => f.type === 'ship' },
  { id: 'crater', name: 'Hot seat', icon: 'peak', how: 'Hit the red centre inside a volcano.', test: f => f.bull && f.type === 'volcano' },
  { id: 'swat', name: 'Swatted', icon: 'mill', how: 'Get whacked by the windmill and still score.', test: f => f.mill && f.points > 0 },
  { id: 'party', name: 'Full house', icon: 'balloon', how: 'Pop three different colours of balloon in one flight.', test: f => f.kinds >= 3 },
  { id: 'rewound', name: 'Rewound', icon: 'spool', how: 'Get a new thread in mid-air, then hit the red centre.', test: f => f.threads > 0 && f.bull },
  { id: 'flock', name: 'Bird bother', icon: 'bird', how: 'Bop three birds in one flight.', test: f => f.birds >= 3 },
  { id: 'skip10', name: 'Skimming stone', icon: 'skip', how: 'Skip ten times in one throw.', test: f => f.skips >= 10 },
  { id: 'dryskip', name: 'Beached', icon: 'skip', how: 'Skip across the water and up onto dry land.', test: f => f.skips > 0 && !f.wet },
  { id: 'end', name: 'World’s End', icon: 'far', how: 'Reach the furthest island in any world.', test: f => f.far === 6 },
  { id: 'gummy', name: 'Chew on this', icon: 'gum', how: 'Score with a glider made of nothing but gum.', test: f => f.points > 0 && f.build.every(m => m === 'gum') },
  { id: 'sandwich', name: 'Toast, gum and jelly', icon: 'gum', how: 'Score with a glider made of toast, gum and jelly.', test: f => f.points > 0 && ['toast', 'gum', 'jelly'].every(m => f.build.includes(m)) },
  { id: 'phoenix', name: 'Second life', icon: 'flame', how: 'Come back from the ashes and land on dry ground.', test: f => f.reborn && !f.wet },
  { id: 'all', name: 'Junk collector', icon: 'crown', how: 'Fly with every ordinary material at least once.', test: (f, s) => PLAIN.every(m => s.stats.mats[m]) },
  { id: 'tour', name: 'World tour', icon: 'island', how: 'Land on dry ground in all eight worlds.', test: (f, s) => count(s.stats.lands) >= WORLDS.length },
  { id: 'owl', name: 'Night owl', icon: 'moon', how: 'Fly between midnight and four in the morning.', test: f => f.hour < 4 },
  { id: 'early', name: 'Early bird', icon: 'bird', how: 'Fly between five and seven in the morning.', test: f => f.hour >= 5 && f.hour < 7 },
  { id: 'chain', name: 'On a string', icon: 'balloon', how: 'Pop ten balloons in one flight. Long Haul is the place for it.', test: f => f.pops >= 10 },
  { id: 'zero', name: 'Perfectly awful', icon: 'drop', how: 'Finish a round with no points at all.', test: f => !f.level && f.left === 0 && f.roundPoints === 0 },
];
export const TOTAL = LADDERS.reduce((n, l) => n + l.tiers.length, 0) + FEATS.length;
export const known = id => FEATS.some(f => f.id === id) || LADDERS.some(l => l.tiers.some((_, i) => `${l.id}-${i}` === id));

// Every badge by its id: its name, picture, metal and how it's earned. Null for anything that isn't one.
export const METAL = ['bronze', 'silver', 'gold', 'ruby', 'ice', 'jet', 'rainbow', 'rainbow'];
export function badge(id) {
  const f = FEATS.find(q => q.id === id); if (f) return { id, name: f.name, icon: f.icon, metal: 'gold', how: f.how };
  const [, k, n] = /^([a-z]+)-(\d+)$/.exec(id || '') || [], l = LADDERS.find(q => q.id === k), t = l?.tiers[+n]; if (!t) return null;
  return { id, name: t[1], icon: l.icon, metal: METAL[+n === l.tiers.length - 1 ? 7 : Math.min(7, +n)], how: `${l.name}: ${t[0].toLocaleString()} ${l.unit}.` };
}
export const ALL = [...LADDERS.flatMap(l => l.tiers.map((_, i) => `${l.id}-${i}`)), ...FEATS.map(f => f.id)];

// Adds anything newly earned to `have` and returns their names. Without a flight, only the ladders are checked.
export function award(have, s, flight, now = Date.now()) {
  const won = [], give = (id, name) => { if (!have[id]) { have[id] = now; won.push(name); } };
  for (const l of LADDERS) { const v = l.value(s) || 0; l.tiers.forEach(([need, name], i) => v >= need && give(`${l.id}-${i}`, name)); }
  if (flight) for (const f of FEATS) if (!have[f.id] && f.test(flight, s)) give(f.id, f.name);
  return won;
}
// One more day played. Missing a day starts the streak again; the best one is kept.
export function playedOn(stats, day, dayBefore) {
  if (stats.lastDay === day) return; stats.streak = stats.lastDay === dayBefore ? stats.streak + 1 : 1; stats.lastDay = day; stats.best = Math.max(stats.best, stats.streak);
}
export function mergeStats(mine, other) { // the better of two phones
  let learned = false; const o = other && typeof other === 'object' ? other : {};
  for (const k of ['dist', 'flights', 'swims', 'birds', 'pops', 'skips', 'best']) if (Number.isFinite(o[k]) && o[k] > mine[k]) { mine[k] = Math.min(1e12, o[k]); learned = true; }
  if (Number.isFinite(o.lastDay) && (o.lastDay > mine.lastDay || (o.lastDay === mine.lastDay && o.streak > mine.streak)) && Number.isFinite(o.streak)) { mine.lastDay = o.lastDay; mine.streak = o.streak; learned = true; }
  for (const k of PLAIN) if (o.mats?.[k] && !mine.mats[k]) { mine.mats[k] = 1; learned = true; } for (let w = 0; w < WORLDS.length; w++) if (o.lands?.[w] && !mine.lands[w]) { mine.lands[w] = 1; learned = true; }
  return learned;
}

const P = { // little pictures, 24 by 24
  wing: 'M2 13c6-6 13-8 20-8-2 4-5 6-9 7 2 0 3 0 5 1-3 3-8 5-16 4z', far: 'M3 19h18M5 16l5-9 4 6 2-3 3 6zM17 4l1.200 2.400 2.600.4-1.900 1.800.5 2.600', star: 'M12 2.500l2.900 6.100 6.600.8-4.900 4.600 1.300 6.600L12 17.300l-5.900 3.300 1.300-6.600L2.500 9.400l6.600-.8z', cup: 'M6 3h12v5a6 6 0 0 1-12 0zM3 4h3v4a3 3 0 0 1-3-3zM21 4h-3v4a3 3 0 0 0 3-3zM11 14h2v4h4v3H7v-3h4z',
  target: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', rings: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', stars: 'M8 3l1.700 3.600 4 .5-3 2.700.8 4L8 11.900l-3.500 1.900.8-4-3-2.700 4-.5zM17 11l1.300 2.700 3 .4-2.200 2.100.5 3L17 17.700l-2.600 1.500.5-3-2.200-2.100 3-.4z',
  island: 'M3 18c4-3 14-3 18 0v2H3zM12 16c0-4 0-6-1-8-3-1-5 0-6 2 0-4 3-6 6-4 1-3 5-4 7-1-2-.5-4 0-5 2 3 0 5 2 5 5-2-2-4-3-6-3 1 2 1 4 1 7z', peak: 'M2 20L9.500 6l3.500 6 2-3 7 11zM9.500 6V2l4 1.500z', crown: 'M3 18h18v3H3zM3 16L2 6l5.500 4L12 3l4.500 7L22 6l-1 10z', balloon: 'M12 2c5 0 8 3.500 8 7.500 0 4-4 6.500-6 8.500h-4c-2-2-6-4.500-6-8.500C4 5.500 7 2 12 2zM9.500 19h5v3h-5z',
  bird: 'M2 9c4-3 8-2 10 2 2-4 6-5 10-2-4 0-6 2-7 5-1 2-5 2-6 0-1-3-3-5-7-5z', skip: 'M2 17q2.500-3 5 0t5 0 5 0 5 0v3H2zM4 12a5 5 0 0 1 7 0l-1.500 1.500a3 3 0 0 0-4 0zM13 10a5 5 0 0 1 7 0l-1.500 1.500a3 3 0 0 0-4 0z', drop: 'M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z', sling: 'M4 2h4c0 6 1 8 4 8s4-2 4-8h4c0 8-2 11-6 12v8h-4v-8C6 13 4 10 4 2z',
  flame: 'M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-4 2-7 2 1 3 2 3 4 2-3 2-6 2-10z', cut: 'M4 4l16 13-2 2L4 8zM20 4L4 17l2 2L20 8zM5 17a3 3 0 1 0 .1 0zM19 17a3 3 0 1 0 .1 0z', duck: 'M14 3a4 4 0 0 1 4 4l4 1-4 2c0 1 2 3 2 5 0 4-4 5-9 5-6 0-9-3-9-8 3 2 6 2 8 0-1-1-1-2-1-4 0-3 2-5 5-5z', ship: 'M3 14h18l-3 6H6zM11 2h2v10h-2zM14 3l6 8h-6zM10 4v7H5z', mill: 'M10 12h4l1 10H9zM12 9l-9-6 2-2zM12 9l9-6-2-2zM12 9l-9 5 1 2zM12 9l9 5-1 2z', spool: 'M5 2h14v4H5zM5 18h14v4H5zM7 7h10v2H7zM7 11h10v2H7zM7 15h10v2H7z', gum: 'M12 3a9 9 0 1 0 .1 0zM8.500 7a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z', moon: 'M14 2a10 10 0 1 0 8 15A9 9 0 0 1 14 2z',
};
export const shape = icon => P[icon];
export const picture = icon => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${P[icon]}"/></svg>`;
