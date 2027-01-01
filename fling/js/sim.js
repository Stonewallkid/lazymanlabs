// The rules and flight physics. No graphics here, and no randomness once a
// course is made: the same pull, steering and dive always land in the same spot.

export const G = 14;
const GLIDE = 0.68; // overall floatiness: keeps the longest flights near 15 seconds
export const THROWS = 8;
export const POINTS = { bull: 100, yellow: 75, white: 50, red: 25, land: 10 };
export const ZONES = ['bull', 'yellow', 'white', 'red']; // from the middle out
// The painted colours and the scoring both come from these radii.
export const zoneRadii = T => [T.bull * 0.5, T.bull, T.bull + (T.ring - T.bull) * 0.5, T.ring];
export const PERFECT = 6 * POINTS.bull + (THROWS - 6) * 100;
export const SLING = { x: 0, y: 15.4, z: -7 };
export const LAUNCH_PITCH = 0.42;

/* ---------- materials ---------- */

export const SLOTS = ['nose', 'wings', 'tail'];
export const MATERIALS = {
  cardboard: {
    name: 'Cardboard',
    nose: { launch: 0.99, drift: 0, keep: 0.45, mu: 0.85, land: 'Flops down and stops soon after', adj: 'Boxy' },
    wings: { vT: 21, LD: 8.6, drift: 0.55, thermal: 0.85, note: 'Cheap and sturdy. Sinks a bit fast.', noun: 'Pigeon' },
    tail: { thread: 120, turn: 0.95, stab: 0.95, note: 'Nothing fancy. Does as it’s told.', adj: 'Plain' },
  },
  paper: {
    name: 'Paper',
    nose: { launch: 0.95, drift: 0.12, keep: 0.4, mu: 0.95, land: 'Crumples to a stop', adj: 'Crinkly' },
    wings: { vT: 17, LD: 10.5, drift: 0.95, thermal: 1.5, note: 'Floats. Wind and warm air shove it around.', noun: 'Moth' },
    tail: { thread: 128, turn: 1.0, stab: 0.65, note: 'A decent length of line, a slight wobble after.', adj: 'Fluttery' },
  },
  balsa: {
    name: 'Balsa',
    nose: { launch: 1.0, drift: 0, keep: 0.55, mu: 0.75, land: 'Slides a little', adj: 'Honest' },
    wings: { vT: 21, LD: 10.5, drift: 0.65, thermal: 1.0, note: 'The all-rounder. Goes where you point it.', noun: 'Finch' },
    tail: { thread: 130, turn: 1.0, stab: 1.1, note: 'Flies true once the line snaps.', adj: 'Steady' },
  },
  foil: {
    name: 'Foil',
    nose: { launch: 1.05, drift: -0.08, keep: 0.72, mu: 0.42, land: 'Skids a long way', adj: 'Shiny' },
    wings: { vT: 27, LD: 10, drift: 0.3, thermal: 0.55, note: 'Fast. Slices straight through wind.', noun: 'Dart' },
    tail: { thread: 108, turn: 1.4, stab: 0.85, note: 'Sharpest turns, short line.', adj: 'Twitchy' },
  },
  rubber: {
    name: 'Rubber',
    nose: { launch: 1.0, drift: -0.04, keep: 0.8, mu: 0.9, bounce: 0.5, land: 'Bounces, and skips on water', adj: 'Bouncy' },
    wings: { vT: 22, LD: 7, drift: 0.55, thermal: 0.8, launch: 1.14, note: 'Biggest launch, then sinks fairly fast.', noun: 'Bat' },
    tail: { thread: 118, turn: 0.85, stab: 0.4, kick: 7, note: 'The snap flings you forward. Wobbly after.', adj: 'Boingy' },
  },
  gum: {
    name: 'Gum',
    nose: { launch: 0.98, drift: -0.02, keep: 0, mu: 9, stick: true, land: 'Sticks where it hits', adj: 'Sticky' },
    wings: { vT: 19, LD: 5, drift: 0.55, thermal: 0.7, note: 'Comes down steeply. Good for close, awkward spots.', noun: 'Pelican' },
    tail: { thread: 98, turn: 0.8, stab: 2, note: 'Shortest line, but rock steady after it snaps.', adj: 'Chewy' },
  },
  feather: {
    name: 'Feather',
    nose: { launch: 0.93, drift: 0.08, keep: 0.25, mu: 1.2, soft: true, land: 'Dives gently, settles softly', adj: 'Gentle' },
    wings: { vT: 18.5, LD: 12.5, drift: 0.8, thermal: 1.2, note: 'Longest glide of the lot.', noun: 'Owl' },
    tail: { thread: 172, turn: 0.9, stab: 0.8, note: 'Longest line, so you steer for longer.', adj: 'Graceful' },
  },
  bubble: {
    name: 'Bubble wrap', short: 'Bubbles',
    nose: { launch: 0.96, drift: 0.05, keep: 0.3, mu: 1.1, bounce: 0.3, max: 1, noskip: true, land: 'One soft bounce, then stops dead', adj: 'Poppy' },
    wings: { vT: 18, LD: 8.2, drift: 0.75, thermal: 1.1, note: 'Slow and gentle, so there’s more time to think.', noun: 'Jellyfish' },
    tail: { thread: 142, turn: 0.95, stab: 1.5, note: 'Good line, and very calm after the snap.', adj: 'Comfy' },
  },
  can: {
    name: 'Soda can',
    nose: { launch: 1.1, drift: -0.12, keep: 0.8, mu: 0.3, land: 'Rolls for ages', adj: 'Tinny' },
    wings: { vT: 30, LD: 9.8, drift: 0.22, thermal: 0.45, note: 'Fastest of all. Wind barely touches it.', noun: 'Hornet' },
    tail: { thread: 112, turn: 1.1, stab: 1.0, fizz: 1.7, note: 'Fizzes over at the snap: a jet boost forward.', adj: 'Fizzy' },
  },
  balloon: {
    name: 'Balloon',
    nose: { launch: 0.92, drift: 0.16, keep: 0.76, mu: 1.2, bounce: 0.66, land: 'Bounces highest, and skips on water', adj: 'Squeaky' },
    wings: { vT: 14.5, LD: 11.5, drift: 1.05, thermal: 1.9, note: 'Nearly floats. Warm air takes it for a ride.', noun: 'Whale' },
    tail: { thread: 150, turn: 0.85, stab: 0.55, puff: 0.42, note: 'Puffs upward when the line snaps.', adj: 'Puffy' },
  },
  leaf: {
    name: 'Banana leaf', short: 'Leaf',
    nose: { launch: 0.96, drift: 0.06, keep: 0.3, mu: 1.05, land: 'Slaps down flat and stays put', adj: 'Leafy' },
    wings: { vT: 19, LD: 9.6, drift: 0.8, thermal: 1.45, note: 'Loves warm air. Flutters in the wind.', noun: 'Mantis' },
    tail: { thread: 136, turn: 1.2, stab: 0.6, note: 'Turns nicely, then sways about.', adj: 'Swishy' },
  },
  toast: {
    name: 'Burnt toast', short: 'Toast',
    nose: { launch: 1.04, drift: -0.05, keep: 0.5, mu: 0.7, land: 'Lands butter side down, short slide', adj: 'Crusty' },
    wings: { vT: 24, LD: 8, drift: 0.4, thermal: 0.7, launch: 1.06, note: 'Heavy and quick. Punches through wind.', noun: 'Puffin' },
    tail: { thread: 124, turn: 0.95, stab: 1.35, note: 'Very steady after the snap.', adj: 'Buttered' },
  },
  silk: {
    name: 'Kite silk', short: 'Silk',
    nose: { launch: 0.94, drift: 0.1, keep: 0.2, mu: 1.3, soft: true, land: 'Drifts down and settles', adj: 'Silky' },
    wings: { vT: 16, LD: 12, drift: 0.95, thermal: 1.7, note: 'Slow, floaty, and climbs on any warm air.', noun: 'Stingray' },
    tail: { thread: 190, turn: 0.8, stab: 0.65, note: 'The longest line there is. Slow to turn.', adj: 'Billowy' },
  },
  jelly: {
    name: 'Jelly', short: 'Jelly',
    nose: { launch: 0.97, drift: 0, keep: 0.72, mu: 3, bounce: 0.58, max: 2, splat: true, land: 'Bounces twice, then splats', adj: 'Wobbly' },
    wings: { vT: 20, LD: 6.4, drift: 0.5, thermal: 0.8, note: 'Sinks quickly, for steep drops up close.', noun: 'Blobfish' },
    tail: { thread: 120, turn: 0.9, stab: 0.3, kick: 5, puff: 0.18, note: 'Boings up and forward at the snap. Wild after.', adj: 'Jiggly' },
  },
  carbon: {
    name: 'Carbon fibre', short: 'Carbon',
    nose: { launch: 1.13, drift: -0.1, keep: 0.42, mu: 0.95, land: 'Digs in close to where it hits', adj: 'Stealthy' },
    wings: { vT: 27, LD: 12.2, drift: 0.3, thermal: 0.7, note: 'Fast and long. The serious choice.', noun: 'Falcon' },
    tail: { thread: 145, turn: 1.45, stab: 1.5, note: 'Sharp turns and a dead straight glide.', adj: 'Tuned' },
  },
  // only ever a nose, and won by hitting red centres rather than by points
  dart: {
    name: 'Lawn dart', only: 'nose',
    nose: { launch: 1.06, drift: -0.1, keep: 0.5, mu: 0.9, stick: true, dart: true, steep: -1.42, glide: 0.86, land: 'Dives straight down and sticks in the ground', adj: 'Pointy' },
  },
};
export const DART_AT = 10; // red centres

// Eight special planes, one per world. They come as a whole, can't be mixed, and are
// only ever won by landing on a mountaintop out on that world's far islands.
const special = (name, short, world, power, trick, nose, wings, tail) => ({ name, short, legend: world, power, trick, nose: { drift: 0, adj: '', land: trick, ...nose }, wings: { noun: name, note: trick, ...wings }, tail: { adj: '', note: trick, ...tail } });
Object.assign(MATERIALS, {
  clipper: special('Coconut Clipper', 'Clipper', 0, 'clipper', 'Skips across water almost forever.', { launch: 1.04, keep: 0.8, mu: 0.8, bounce: 0.5 }, { vT: 23, LD: 9.5, drift: 0.35, thermal: 0.9 }, { thread: 150, turn: 1.1, stab: 1.3 }),
  comet: special('Ice Comet', 'Comet', 1, 'comet', 'The fastest thing in the sky. Wind can’t touch it.', { launch: 1.2, keep: 0.6, mu: 0.8 }, { vT: 34, LD: 12.5, drift: 0.15, thermal: 0.4 }, { thread: 160, turn: 1.4, stab: 1.6 }),
  phoenix: special('Phoenix', 'Phoenix', 2, 'phoenix', 'Hits the water, bursts into flame, and flies again. Once.', { launch: 1.05, keep: 0.4, mu: 0.95 }, { vT: 21, LD: 11, drift: 0.55, thermal: 1.4 }, { thread: 145, turn: 1.15, stab: 1.1 }),
  cloudnine: special('Cloud Nine', 'Cloud 9', 3, 'cloudnine', 'Glides further than anything else.', { launch: 1.08, keep: 0.25, mu: 1.2, soft: true }, { vT: 20, LD: 25, drift: 0.5, thermal: 1.6 }, { thread: 160, turn: 0.95, stab: 1.3 }),
  carpet: special('Magic Carpet', 'Carpet', 4, 'carpet', 'You can still steer gently after the line snaps.', { launch: 1.0, keep: 0.35, mu: 1.1 }, { vT: 20, LD: 12, drift: 0.5, thermal: 1.2 }, { thread: 140, turn: 1.1, stab: 1.4 }),
  broom: special('Witch’s Broom', 'Broom', 5, 'broom', 'An enormous line and the sharpest turns there are.', { launch: 1.05, keep: 0.4, mu: 0.9 }, { vT: 24, LD: 9.5, drift: 0.4, thermal: 0.8 }, { thread: 330, turn: 1.8, stab: 1.2 }),
  laser: special('Laser Jet', 'Laser', 6, 'laser', 'A long rocket burn the moment the line snaps.', { launch: 1.1, keep: 0.5, mu: 0.8 }, { vT: 28, LD: 10.5, drift: 0.25, thermal: 0.5 }, { thread: 120, turn: 1.4, stab: 1.5, fizz: 2.5 }),
  saucer: special('Little Saucer', 'Saucer', 7, 'saucer', 'Its dive is a dead straight drop. Stop right over the target.', { launch: 1.0, keep: 0, mu: 9, stick: true }, { vT: 21, LD: 10.5, drift: 0.3, thermal: 0.8 }, { thread: 150, turn: 1.3, stab: 1.8 }),
});
export const LEGENDS = Object.keys(MATERIALS).filter(k => 'legend' in MATERIALS[k]);
export const PLAIN = Object.keys(MATERIALS).filter(k => !('legend' in MATERIALS[k]) && !MATERIALS[k].only);
export const legendOf = w => LEGENDS.find(k => MATERIALS[k].legend === w);
export const isLegend = b => !!b && 'legend' in (MATERIALS[b.wings] || {});

export function gliderName(b) {
  if (isLegend(b)) return MATERIALS[b.wings].name;
  return `${MATERIALS[b.tail].tail.adj} ${MATERIALS[b.nose].nose.adj} ${MATERIALS[b.wings].wings.noun}`;
}

export function derive(b) {
  const n = MATERIALS[b.nose].nose, w = MATERIALS[b.wings].wings, t = MATERIALS[b.tail].tail;
  const clT = G / (w.vT * w.vT), LD = w.LD * GLIDE * (n.glide || 1);
  return {
    nose: n, vT: w.vT, LD, clT, clMax: clT * 2.1,
    cd0: G / (2 * LD * w.vT * w.vT),
    kInd: G / (2 * LD * clT * clT * w.vT * w.vT),
    drift: Math.max(0.15, w.drift + n.drift), thermal: w.thermal,
    launch: 44.5 * n.launch * (w.launch || 1),
    thread: t.thread, turn: t.turn, stab: t.stab, kick: t.kick || 0, fizz: t.fizz || 0, puff: t.puff || 0, power: MATERIALS[b.wings].power || '',
    trimGamma: -Math.atan(1 / LD),
  };
}

// 0..1 bars for the workshop
export function stats(b) {
  const p = derive(b), k = (v, a, c) => Math.max(0.06, Math.min(1, (v - a) / (c - a)));
  return { Glide: k(p.LD, 3.5 * GLIDE, 12.5 * GLIDE), Launch: k(p.launch, 36, 56), Line: k(p.thread, 60, 172), Windproof: k(1.15 - p.drift, 0, 0.95) };
}

/* ---------- unlocks ---------- */

export const STARTERS = ['cardboard', 'balsa', 'rubber', 'gum'];
export const PILOTS = {
  penguin: 'Pip the penguin', frog: 'Fitz the frog', duckling: 'Dot the duckling', cat: 'Miso the cat', raccoon: 'Bandit the raccoon', robot: 'Bolt the robot',
  dino: 'Chomp the dino', pumpkin: 'Jack the pumpkin', alien: 'Zib the alien', ghost: 'Boo the ghost', astronaut: 'Nova the astronaut', unicorn: 'Glim the unicorn',
};
export const TRAILS = { white: 'Vapour', smoke: 'Red smoke', bubbles: 'Bubbles', sparks: 'Sparks', hearts: 'Hearts', rainbow: 'Rainbow', fire: 'Fire', stars: 'Stardust' };
// Career points: everything you ever score adds up and opens the next thing. Each step is a little longer.
export const TRACK = [
  ['pilot', 'frog'], ['mat', 'foil'], ['trail', 'smoke'], ['world', 1], ['pilot', 'duckling'], ['mat', 'bubble'], ['trail', 'bubbles'], ['mat', 'paper'], ['world', 4],
  ['pilot', 'cat'], ['mat', 'leaf'], ['trail', 'sparks'], ['world', 2], ['mat', 'can'], ['pilot', 'raccoon'], ['mat', 'toast'], ['trail', 'hearts'], ['world', 5],
  ['pilot', 'robot'], ['mat', 'balloon'], ['pilot', 'dino'], ['world', 3], ['trail', 'rainbow'], ['mat', 'jelly'], ['pilot', 'pumpkin'], ['mat', 'silk'], ['world', 6],
  ['pilot', 'alien'], ['trail', 'fire'], ['mat', 'feather'], ['pilot', 'ghost'], ['world', 7], ['trail', 'stars'], ['pilot', 'astronaut'], ['mat', 'carbon'], ['pilot', 'unicorn'],
].map(([kind, id], i) => ({ kind, id, key: `${kind}:${id}`, at: Math.round((250 * (i + 1) + 11 * i * (i + 1)) / 50) * 50 }));
// What the earlier, shorter track had opened by a given score. Nobody loses anything they had.
export const earlierUnlocks = points => [[150, 'mat:foil'], [350, 'world:1'], [600, 'mat:bubble'], [900, 'mat:paper'], [1250, 'world:2'], [1650, 'mat:can'], [2100, 'mat:balloon'], [2600, 'world:3'], [3200, 'mat:feather']].filter(t => t[0] <= points).map(t => t[1]);
const FREE = new Set(['world:0', 'pilot:penguin', 'trail:white', ...STARTERS.map(m => 'mat:' + m)]);
export const unlockAt = (kind, id) => (FREE.has(`${kind}:${id}`) ? 0 : (TRACK.find(t => t.key === `${kind}:${id}`)?.at ?? Infinity));
export const isOpen = (kind, id, points, owned = []) => unlockAt(kind, id) <= points || owned.includes(`${kind}:${id}`);
export const trackName = t => ({ mat: () => MATERIALS[t.id].name, world: () => WORLDS[t.id].name, pilot: () => PILOTS[t.id], trail: () => `${TRAILS[t.id]} trail` })[t.kind]();
export const usable = (b, points, owned) => !!b && (SLOTS.every(s => PLAIN.includes(b[s]) || MATERIALS[b[s]]?.only === s) || (LEGENDS.includes(b.nose) && b.nose === b.wings && b.wings === b.tail)) && SLOTS.every(s => Object.hasOwn(MATERIALS, b[s]) && isOpen('mat', b[s], points, owned));

/* ---------- small maths ---------- */

export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, z) => {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/* ---------- worlds ---------- */

// Same rules everywhere, plus one twist each.
export const WORLDS = [
  { name: 'Palm Bay', twist: 'Warm water and easy breezes.', moods: 4, slip: 1, wind: 1, heat: 0, miss: ['Splash!', 'Glub.', 'Fish food!'], swim: 'Went swimming' },
  { name: 'Frostbite Bay', twist: 'Icy ground, so landings slide further.', moods: 3, slip: 0.62, wind: 1, heat: 0, miss: ['Brrr!', 'Ice cold!', 'Frozen frog!'], swim: 'Took an ice bath' },
  { name: 'Ember Isles', twist: 'Hot air rises everywhere.', moods: 2, slip: 1, wind: 0.8, heat: 3, miss: ['Toasted!', 'Sizzle!', 'Extra crispy!'], swim: 'Got toasted' },
  { name: 'Cloud Kingdom', twist: 'High up, where the wind is stronger.', moods: 3, slip: 1, wind: 1.15, heat: 1, miss: ['Straight through!', 'Poof!', 'Long way down!'], swim: 'Fell through the clouds' },
  { name: 'Dune Sea', twist: 'Soft sand, so landings stop short.', moods: 3, slip: 1.6, wind: 1.1, heat: 2, miss: ['Quicksand!', 'Buried!', 'Sand in the goggles!'], swim: 'Sank in the quicksand' },
  { name: 'Spooky Hollow', twist: 'The wind swings round while you fly.', moods: 2, slip: 1, wind: 1.05, heat: 0, swirl: 0.16, miss: ['Swamped!', 'Boo!', 'Something bit it!'], swim: 'Lost in the swamp' },
  { name: 'Neon Bay', twist: 'Supercharged slingshot: every launch is stronger.', moods: 2, slip: 0.9, wind: 1, heat: 1, boost: 1.1, miss: ['Short circuit!', 'Zap!', 'Game over!'], swim: 'Fizzled out' },
  { name: 'Moonrise', twist: 'Low gravity. Everything hangs in the air.', moods: 2, slip: 0.9, wind: 0.7, heat: 0, grav: 0.72, miss: ['Moon dust!', 'Lost in space!', 'One small splat!'], swim: 'Sank in the moon dust' },
];
const NAMES = {
  sandbar: ['Sandy Bottom', 'Snowdrift', 'Ash Bank', 'Pillow Bank', 'Oasis', 'Mud Bank', 'Neon Beach', 'Dust Bank'], whale: ['Big Blue', 'Frosty Blue', 'Big Red', 'Cloud Whale', 'Sand Whale', 'Swamp Thing', 'Hologram', 'Moon Whale'],
  mesa: ['The Stump', 'The Ice Block', 'The Anvil', 'The Cake', 'Red Table', 'The Tomb', 'The Block', 'Tranquil Rock'], arch: ['The Keyhole', 'The Ice Gate', 'The Fire Gate', 'The Halo', 'Desert Gate', 'Ghost Gate', 'The Portal', 'Moon Gate'],
  volcano: ['Old Smoky', 'Cold Crater', 'The Cauldron', 'Dream Crater', 'Dust Devil', 'Witch’s Pot', 'The Reactor', 'Big Crater'], lighthouse: ['Last Light', 'North Light', 'Last Ember', 'Star Light', 'Lost Tower', 'Dead Lantern', 'Radio Tower', 'Mission Control'],
  duck: ['Big Quack', 'Chilly Quack', 'Roast Duck', 'Sky Duck', 'Mirage Duck', 'Zombie Duck', 'Disco Duck', 'Space Duck'], gap: ['The Gap', 'The Crevasse', 'The Furnace', 'The Canyon', 'Dry Canyon', 'Grave Gap', 'The Alley', 'Rille Valley'],
  bowl: ['The Dish', 'The Snow Bowl', 'The Forge', 'The Teacup', 'The Sinkhole', 'The Skull Cup', 'Satellite Dish', 'Tiny Crater'], mill: ['The Mill', 'The Polar Mill', 'The Grinder', 'The Whirligig', 'Dust Mill', 'Haunted Mill', 'Laser Mill', 'Solar Mill'],
  needle: ['The Needle', 'The Icicle', 'The Matchstick', 'The Candle', 'The Obelisk', 'The Crooked Spire', 'The Antenna', 'The Rocket'], ship: ['The Salty Gull', 'The Icebreaker', 'The Cinder', 'The Dreamboat', 'Sand Skiff', 'Ghost Ship', 'The Synthship', 'The Lunar Clipper'],
};

/* ---------- islands ---------- */

export const FLOOR = -7;
const shore = (r, from, to) => FLOOR * ss(from, to, r);

// Each shape is a height field in local coordinates:
// u runs left to right as seen from the slingshot, w runs away from it.
export const TYPES = {
  sandbar: {
    name: 'Sandy Bottom', dist: [112, 128], R: 50, bull: 4.5, ring: 10, tip: 'Big, flat and close.',
    h(u, w) {
      const r = Math.hypot(u / 1.25, w) + noise(u * 0.09, w * 0.09) * 3;
      return 2.4 * (1 - ss(8, 26, r)) + shore(r, 21, 48) + 0.18 * noise(u * 0.25, w * 0.25);
    },
  },
  whale: {
    name: 'Big Blue', dist: [150, 172], R: 40, bull: 3.8, ring: 8, tip: 'It moves. Lead it, or stick to it.', moving: true,
    h(u, w, t) {
      const q = (u - whaleOffset(t)) / 21, p = w / 8.5, d = q * q + p * p;
      return d < 1 ? 6 * Math.sqrt(1 - d) - 0.9 + whaleBob(t) : FLOOR;
    },
  },
  mesa: {
    name: 'The Stump', dist: [178, 205], R: 48, bull: 4.5, ring: 10, tip: 'Arrive high or hit the wall.',
    h(u, w) {
      const r = Math.hypot(u, w) + noise(u * 0.16 + 9, w * 0.16) * 1.5 + noise(u * 0.5, w * 0.5) * 0.4;
      const skirt = 2.4 * (1 - ss(18, 29, r)) + shore(r, 25, 47);
      return skirt + (1 - ss(15.5, 18.6, r)) * (18 + 0.2 * noise(u * 0.2, w * 0.2) - skirt);
    },
  },
  arch: {
    name: 'The Keyhole', dist: [205, 235], R: 50, bull: 4.5, ring: 10, tip: 'Come in low, under the arch.',
    h(u, w) {
      const r = Math.hypot(u, w * 0.95) + noise(u * 0.1, w * 0.1 + 5) * 2.4;
      return 2.3 * (1 - ss(12, 27, r)) + shore(r, 22, 49) + 0.12 * noise(u * 0.3, w * 0.3);
    },
  },
  volcano: {
    name: 'Old Smoky', dist: [245, 270], R: 68, bull: 4.5, ring: 9, tip: 'Drop into the crater. Mind the updraft.',
    h(u, w) {
      const r = Math.hypot(u, w) + noise(u * 0.07 + 3, w * 0.07) * 2.6 * ss(8, 24, Math.hypot(u, w)) + noise(u * 0.3, w * 0.3) * 0.5;
      const cone = 34 * Math.pow(Math.max(0, 1 - r / 46), 1.35);
      return Math.min(cone, 11 + 9.8 * ss(6, 14, r)) + shore(r, 40, 67);
    },
  },
  lighthouse: {
    name: 'Last Light', dist: [312, 335], R: 48, bull: 5, ring: 11, tip: 'A long way out. Ride the warm air.',
    h(u, w) {
      const r = Math.hypot(u, w) + noise(u * 0.13, w * 0.13 + 2) * 2.2;
      return 4.6 * (1 - ss(14, 23, r)) + shore(r, 20, 47) + 0.15 * noise(u * 0.3, w * 0.3);
    },
  },
};
const drift = (rate, across, away, t) => [across * Math.cos(t * rate), away * Math.sin(t * rate)];
// Version one put these two a little further out.
TYPES.volcano.near = [222, 244]; TYPES.lighthouse.near = [296, 316];
TYPES.whale.move = t => [whaleOffset(t), 0];
Object.assign(TYPES, {
  duck: {
    name: 'Big Quack', dist: [108, 128], R: 34, bull: 3.6, ring: 7, tip: 'Paddles in a circle. Land on its back.', moving: true,
    move: t => drift(0.24, 9, 9, t),
    h(u, w, t) {
      const [a, b] = drift(0.24, 9, 9, t), q = (u - a) / 11.5, p = (w - b) / 9.5, d = q * q + p * p;
      return d < 1 ? 5.6 * Math.sqrt(1 - d * d) - 0.6 + 0.25 * Math.sin(t * 1.1) : FLOOR;
    },
  },
  needle: {
    name: 'The Needle', dist: [138, 158], R: 42, bull: 3.8, ring: 7.4, tip: 'Tall and tiny. Come in high and dive late.',
    h(u, w) {
      const r = Math.hypot(u, w) + noise(u * 0.2 + 4, w * 0.2) * 0.9 + noise(u * 0.6, w * 0.6) * 0.3;
      const skirt = 2.2 * (1 - ss(13, 23, r)) + shore(r, 19, 41);
      return skirt + (1 - ss(8.6, 11.4, r)) * (23 + 0.15 * noise(u * 0.3, w * 0.3) - skirt);
    },
  },
  gap: {
    name: 'The Gap', dist: [170, 195], R: 54, bull: 4.5, ring: 9.5, tip: 'Two cliffs, one way in. Fly straight.',
    h(u, w) {
      const r = Math.hypot(u * 0.86, w) + noise(u * 0.1, w * 0.1 + 11) * 2.2, k = noise(u * 0.22, w * 0.22) * 1.2, a = Math.abs(u) + k;
      const beach = 2.3 * (1 - ss(20, 32, r)) + shore(r, 27, 52);
      return beach + ss(11, 13.6, a) * (1 - ss(20, 24.5, a)) * (1 - ss(13, 19, Math.abs(w) + k)) * (21 + 2.5 * noise(u * 0.12, w * 0.12));
    },
  },
  bowl: {
    name: 'The Dish', dist: [205, 235], R: 50, bull: 4.5, ring: 9, tip: 'Anything that slides ends up in the middle.',
    h(u, w) {
      const r = Math.hypot(u, w) + noise(u * 0.12 + 2, w * 0.12) * 0.8;
      const beach = 1.8 * (1 - ss(22, 30, r)) + shore(r, 26, 49);
      return r < 17 ? 3 + 10 * (r / 17) * (r / 17) : beach + (1 - ss(17, 24, r)) * (13 - beach);
    },
  },
  mill: {
    name: 'The Mill', dist: [225, 255], R: 50, bull: 4.5, ring: 9.5, tip: 'Overshoot and the blades swat you back.',
    h(u, w) {
      const r = Math.hypot(u, w * 0.95 - 2) + noise(u * 0.11 + 6, w * 0.11) * 2.2;
      return 3 * (1 - ss(15, 28, r)) + shore(r, 23, 49) + 0.14 * noise(u * 0.3, w * 0.3);
    },
  },
  ship: {
    name: 'The Salty Gull', dist: [258, 278], R: 46, bull: 4, ring: 6.6, tip: 'Under sail. Drop between the masts.', moving: true,
    move: t => [18 * Math.sin(t * 0.11), 0],
    h(u, w, t) {
      const x = u - 18 * Math.sin(t * 0.11), half = 7.4 * (1 - Math.pow(Math.max(0, Math.abs(x) - 7) / 14, 2));
      if (Math.abs(x) > 20 || Math.abs(w) > half) return FLOOR;
      return (x < -12.5 ? 8.6 : 5.4) + 0.3 * Math.sin(t * 0.8);
    },
  },
});
export const MILL = { w: 13.5, r: 3, h: 16, hubY: 15.5, hubW: 9.6, blade: 10.8, spin: 0.9 };
export const MASTS = [-9.4, 9.4];
export const DUCK_HEAD = { u: 9.2, y: 9.2, r: 4.3 };
const TIERS = [['sandbar', 'duck'], ['whale', 'mesa', 'needle', 'gap'], ['arch', 'bowl', 'mill', 'volcano'], ['lighthouse', 'ship']];
export const ORDER = ['sandbar', 'whale', 'mesa', 'arch', 'volcano', 'lighthouse'];
export const whaleOffset = t => 15 * Math.sin(t * 0.13);
export const whaleBob = t => 0.35 * Math.sin(t * 0.9);
export const ARCH = { R: 13.5, r: 2.4 };
export const LAMP = { u: -10.5, w: 10.5, r: 2.6, h: 22 };

export function homeHeight(x, z) {
  const r = Math.hypot(x, z * 0.9) + noise(x * 0.14, z * 0.14 + 7) * 1.8;
  const skirt = 1.5 * (1 - ss(14, 24, r)) + shore(r, 20, 44);
  return skirt + (1 - ss(11, 15.5, r)) * (12 - skirt);
}

// The first version of the game always dealt the same six islands. Codes from
// then still open the course they were made on (`classic`).
export function makeCourse(seed, world = 0, classic = false) {
  const rng = rngFrom(seed * 7919 + 13 + (classic ? 0 : (world + 1) * 104729)), W = WORLDS[world];
  const draw = (list, n) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
  const deal = () => [...draw(TIERS[0], 1), ...draw(TIERS[1], 2), ...draw(TIERS[2], 2), ...draw(TIERS[3], 1)].sort((a, b) => TYPES[a].dist[0] - TYPES[b].dist[0]);
  let islands, types = classic ? ORDER : null;
  for (let tries = 0; tries < (classic ? 400 : 4000); tries++) {
    if (!classic) types = deal(); // a set that doesn't fit is dealt again
    const lanes = [-37, -22, -7, 8, 23, 37];
    for (let i = 5; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [lanes[i], lanes[j]] = [lanes[j], lanes[i]]; }
    islands = types.map((type, i) => {
      const T = TYPES[type], a = ((lanes[i] + (rng() - 0.5) * 8) * Math.PI) / 180, [d0, d1] = (!classic && T.near) || T.dist, d = d0 + rng() * (d1 - d0);
      return { type, i, a, d, name: NAMES[type][world], x: Math.sin(a) * d, z: -Math.cos(a) * d, ca: Math.cos(a), sa: Math.sin(a), T };
    });
    if (islands.every((p, i) => islands.every((q, j) => j <= i || Math.hypot(p.x - q.x, p.z - q.z) > (p.T.R + q.T.R) * 0.86))) break;
  }
  const winds = Array.from({ length: THROWS }, (_, i) => {
    const s = (i === 0 ? 1.5 + rng() * 1.5 : 1.5 + rng() * 5) * W.wind, a = rng() * Math.PI * 2;
    return { x: Math.sin(a) * s, z: -Math.cos(a) * s, speed: s, angle: a };
  });
  // warm air sits short of the far island, and somewhere useful in the middle
  const far = islands[5], mid = islands[2 + Math.floor(rng() * 2)];
  const thermals = [
    { x: far.x * 0.56 + (rng() - 0.5) * 12, z: far.z * 0.56, r: 17, up: 6.5 },
    { x: mid.x * 0.6 + (rng() - 0.5) * 30, z: mid.z * 0.6, r: 14, up: 5.5 },
  ];
  const v = islands.find(I => I.type === 'volcano');
  if (v) thermals.push({ x: v.x, z: v.z, r: 11, up: 3, smoke: true });
  for (let i = 0; i < W.heat; i++) {
    const a = (-0.6 + (1.2 * (i + rng())) / W.heat), d = 110 + rng() * 130;
    thermals.push({ x: Math.sin(a) * d, z: -Math.cos(a) * d, r: 14 + rng() * 4, up: 5 + rng() * 1.5 });
  }
  thermals.push(...farThermals(world));
  return { seed, world, classic, far: farIslands(world), sky: classic ? { birds: [], balloons: [] } : makeSky(seed, world, islands, farIslands(world), thermals), key: `${classic ? 'c' : world}:${seed}`, slip: W.slip, swirl: W.swirl || 0, grav: W.grav || 1, boost: W.boost || 1, islands, winds, thermals, mood: Math.floor(rng() * (classic ? 3 : W.moods)) };
}

/* ---------- far islands ---------- */

// Seven per world, always in the same place, so a plane left on one can stay there for good.
const FAR_NAMES = [
  ['Driftwood', 'Coconut Rock', 'Lost Sock', 'Parrot Point', 'Castaway', 'Turtle Rest', 'World’s End'],
  ['Penguin Rest', 'Mitten Isle', 'Whiteout', 'Yeti’s Porch', 'Cold Toes', 'Polar Point', 'World’s End'],
  ['Cinder Rest', 'Burnt Toast', 'Hot Potato', 'Smoky Point', 'Charcoal', 'Dragon’s Nap', 'World’s End'],
  ['Marshmallow', 'Daydream', 'Sugar Lump', 'Feather Rest', 'Moon Nook', 'Sleepy Point', 'World’s End'],
  ['Camel’s Rest', 'Cactus Jack’s', 'Sunstroke', 'Lizard Point', 'Dry Well', 'Vulture Rock', 'World’s End'],
  ['Bat Nap', 'Toadstool', 'Old Bones', 'Crow Point', 'Cobweb', 'Midnight', 'World’s End'],
  ['Arcade', 'Night Diner', 'Pixel Point', 'Static', 'Rooftop', 'Afterglow', 'World’s End'],
  ['Eagle’s Rest', 'Cheese Rock', 'Golf Ball', 'Footprint', 'Quiet Sea', 'Dark Side', 'World’s End'],
];
const FAR_AT = [[505, -0.42, 60], [540, 0.36, 58], [680, -0.06, 62], [745, 0.6, 66], [830, -0.52, 68], [950, 0.2, 74], [1090, -0.16, 90]];
export const PERCH = 3.8; // radius of the flat patch on a mountaintop
const farCache = [];
export function farIslands(world) {
  if (farCache[world]) return farCache[world];
  const rng = rngFrom(4242 + world * 77), flip = world % 2 ? -1 : 1;
  return (farCache[world] = FAR_AT.map(([d0, a0, R], k) => {
    const d = d0 + (rng() - 0.5) * 24, a = (a0 + (rng() - 0.5) * 0.08) * flip, n = rng() * 50;
    // low, flat ground faces home; the hills stand at the back
    const hills = Array.from({ length: 1 + (k % 3) }, (_, i) => ({ u: (rng() - 0.5) * R * 0.9, w: R * (0.28 + rng() * 0.22), r: R * (0.3 + rng() * 0.16), h: (i ? 9 : 17) + rng() * 12 }));
    const top = hills.reduce((a, b) => (b.h > a.h ? b : a)); // the tallest gets a tiny perch
    const land = (u, w) => {
      const q = Math.hypot(u, w) / R + 0.12 * noise((u / R) * 2.6 + n, (w / R) * 2.6) + 0.03 * noise(u * 0.14 + n, w * 0.14);
      let y = 3.1 * (1 - ss(0.62, 0.95, q)) + FLOOR * ss(0.88, 1.14, q) + 0.25 * noise(u * 0.16, w * 0.16 + n);
      for (const b of hills) y += (b.h * (1 + 0.25 * noise(u * 0.09 + n, w * 0.09)) + 0) * (1 - ss(0, 1, Math.hypot(u - b.u, w - b.w) / b.r)) * (1 - ss(0.7, 0.95, q));
      return y;
    };
    // near islands have hills a tired glider can still clear; the far ones are for experts
    const tall = [13.5, 14.5, 17, 18, 19, 20, 24][k] + 1.5 * noise(n, 3), scale = (tall - 3) / Math.max(4, land(top.u, top.w) - 3);
    for (const b of hills) b.h *= scale;
    const peak = { u: top.u, w: top.w, y: land(top.u, top.w) + 0.6 };
    const h = (u, w) => { const k = 1 - ss(PERCH, PERCH + 2.4, Math.hypot(u - peak.u, w - peak.w)), y = land(u, w); return k > 0 ? y + (peak.y - y) * k : y; };
    return { peak, far: k, world, name: FAR_NAMES[world][k], a, d, R: R * 1.28, x: Math.sin(a) * d, z: -Math.cos(a) * d, ca: Math.cos(a), sa: Math.sin(a), h };
  }));
}
// Warm air on the way out, for long hauls.
const farThermals = world => { const s = world % 2 ? -1 : 1; return [[455, -0.2], [600, 0.2], [780, 0]].map(([d, a]) => ({ x: Math.sin(a * s) * d, z: -Math.cos(a * s) * d, r: 18, up: 6 })); };
export const FAR_REWARD = { first: 150, again: 50 };
export const PEAK_REWARD = { first: 300, again: 100 };

/* ---------- things to hit in the sky ---------- */

export const BIRD_POINTS = 20, STAR_BONUS = 100, NEW_THREAD = 55;
export const BALLOONS = ['boost', 'lift', 'thread', 'star'];
// Birds circle and balloons bob on the course clock, so a given throw always meets them in the same place.
export const birdAt = (b, t) => { const a = t * b.sp + b.ph; return [b.x + Math.cos(a) * b.R, b.y + Math.sin(t * 0.4 + b.ph) * 2, b.z + Math.sin(a) * b.R, a]; };
export const balloonAt = (b, t) => [b.x, b.y + Math.sin(t * 0.45 + b.ph) * 1.6, b.z];
function makeSky(seed, world, islands, far, thermals) {
  const rng = rngFrom(seed * 31 + world * 977 + 5), birds = [], balloons = [];
  for (const th of thermals) if (!th.smoke) for (let k = 0; k < 3; k++) birds.push({ x: th.x, z: th.z, y: 18 + k * 7, R: 7 + k * 2, sp: 0.5, ph: k * 2.1 });
  const clear = (x, z, gap) => islands.every(I => Math.hypot(I.x - x, I.z - z) > gap + 6) && balloons.every(b => Math.hypot(b.x - x, b.z - z) > 34);
  for (let i = 0; i < 4; i++) { const a = (rng() - 0.5) * 1.2, d = 85 + rng() * 260, ph = rng() * 6; for (let k = 0; k < 2; k++) birds.push({ x: Math.sin(a) * d, z: -Math.cos(a) * d, y: 17 + rng() * 14, R: 11 + rng() * 5, sp: 0.42, ph: ph + k * 0.45 }); }
  const spots = [[75, 150], [130, 220], [190, 290], [250, 360], [330, 430], [560, 720], [760, 930]];
  const kinds = [...BALLOONS]; for (let i = 3; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; } // one of each within easy reach
  spots.forEach(([d0, d1], i) => { for (let k = 0; k < 30; k++) { const a = (rng() - 0.5) * (i < 5 ? 1.15 : 0.9), d = d0 + rng() * (d1 - d0), x = Math.sin(a) * d, z = -Math.cos(a) * d; if (!clear(x, z, 14)) continue; balloons.push({ x, z, y: (i < 5 ? 21 : 17) + rng() * 13, ph: rng() * 6, kind: kinds[i] || BALLOONS[Math.floor(rng() * 4)] }); break; } });
  // and one fresh thread on the way to each of two far islands, for a proper go at the mountaintop
  for (const F of [far[seed % 2], far[2 + (Math.floor(seed / 2) % 3)]]) { const d = F.d - 105, a = F.a + (rng() - 0.5) * 0.02; balloons.push({ x: Math.sin(a) * d, z: -Math.cos(a) * d, y: 19 + rng() * 5, ph: rng() * 6, kind: 'thread' }); }
  return { birds, balloons };
}

/* ---------- the long haul ---------- */

// One permanent map with no targets, only distance. Balloons and warm air are strung out ahead,
// further and further apart, so a good pilot can hop from one to the next.
export const HAUL = { world: 0, seed: 20261230, throws: 5, push: 6 }; // every fresh thread comes with a push
let haulMap = null;
export function makeHaul() {
  if (haulMap) return haulMap;
  const rng = rngFrom(HAUL.seed), birds = [], balloons = [], thermals = [], far = farIslands(HAUL.world); let d = 62, a = 0, gap = 40;
  const at = (dist, ang) => [Math.sin(ang) * dist, -Math.cos(ang) * dist], clear = (x, z) => far.every(I => Math.hypot(I.x - x, I.z - z) > I.R * 0.8);
  // Blue balloons are the way: each one is a fresh thread. At first the next is always in reach. Later the
  // thread runs out before you get there, so you have to be lined up when it snaps.
  for (let i = 0; d < 4200; i++) {
    for (let k = 0; k < 30; k++) { const na = Math.max(-0.42, Math.min(0.42, a + (rng() - 0.5) * 2 * Math.min(26, 10 + i * 0.7) / d)), [x, z] = at(d, na); if (!clear(x, z)) { a += (rng() - 0.5) * 0.2; continue; } balloons.push({ x, z, y: 18 + rng() * Math.min(12, 3 + i * 0.5), ph: rng() * 6, kind: 'thread' }); a = na; break; }
    if (i % 3 === 1) { const [x, z] = at(d + gap * 0.5, a + (rng() < 0.5 ? -1 : 1) * 15 / d); if (clear(x, z)) balloons.push({ x, z, y: 21 + rng() * 6, ph: rng() * 6, kind: i % 2 ? 'lift' : 'boost' }); }
    d += gap; gap = Math.min(150, gap + 2.6);
  }
  for (let t = 260, i = 0; t < 3600; t += 340, i++) { const [x, z] = at(t, (rng() - 0.5) * 70 / t); thermals.push({ x, z, r: 16, up: 5.5 }); for (let k = 0; k < 2; k++) birds.push({ x, z, y: 18 + k * 8, R: 8 + k * 3, sp: 0.5, ph: k * 2.6 + i }); }
  const winds = Array.from({ length: THROWS }, (_, i) => { const b = (i * 2.4) % 6.283, sp = 1.2 + (i % 3) * 0.7; return { x: Math.sin(b) * sp, z: -Math.cos(b) * sp, speed: sp, angle: b }; });
  return (haulMap = { seed: HAUL.seed, world: HAUL.world, classic: false, haul: true, islands: [], winds, thermals, far, sky: { birds, balloons }, key: 'haul', slip: 1, swirl: 0, grav: 1, boost: 1, mood: 0 });
}

/* ---------- the practice island ---------- */

/* ---------- a first lesson on today's map ---------- */

export const FIRST = { nose: 'cardboard', wings: 'balsa', tail: 'balsa' };
// The first lesson's own map: the usual sunny sea with one big flat island a good way out. Nothing else to hit, no wind, no warm air.
const LESSON_FAR = 320, LESSON_SNAP = 72;
export function makeLesson() {
  const T = { ...TYPES.sandbar, bull: 6, ring: 13 }, d = LESSON_FAR;
  return { ...makeCourse(1, 0), lesson: true, key: 'lesson', mood: 0, islands: [{ type: 'sandbar', i: 0, a: 0, d, name: 'Gold Island', x: 0, z: -d, ca: 1, sa: 0, T }], winds: Array.from({ length: THROWS }, () => ({ x: 0, z: 0, speed: 0, angle: 0 })), thermals: [], sky: { birds: [], balloons: [] } };
}
// The lesson's quiet help. The line is as long as it needs to be: it snaps a fixed way short of the island however they got there, so the dive always comes at the right moment.
export function help(s, I) { s.aid = I; s.aidY = Math.max(0, I.T.h(0, 0, 0)) + 17; s.threadLeft = s.threadMax = I.d - LESSON_SNAP; return s; }
const aidTurn = s => { const e = Math.atan2(s.aid.x - s.x, s.z - s.aid.z) - s.yaw; return Math.atan2(Math.sin(e), Math.cos(e)); };
// What a dive right now would score on that island.
export function divePoints(s, I) { const g = { ...s, hits: { ...s.hits }, events: [], result: null }; dive(g); for (let k = 0; k < 420 && g.phase !== 'rest'; k++) step(g, { x: 0, y: 0 }, 1 / 60); return g.result?.island === I.i ? g.result.points : 0; }

/* ---------- today's challenge ---------- */

export const DAILY_KINDS = ['aim', 'far'];
// dayCount is the number of days since 1970, so everyone gets the same one on the same date.
export function dailyFor(dayCount, seed) {
  const kind = DAILY_KINDS[dayCount % 2], world = dayCount % WORLDS.length, rng = rngFrom(dayCount * 131 + 7), one = l => l[Math.floor(rng() * l.length)], kit = (a, b, c) => ({ nose: a, wings: b, tail: c });
  if (kind === 'far') return { kind, seed, world, throws: 5, build: kit(one(['foil', 'can', 'balsa', 'carbon']), one(['feather', 'silk', 'paper', 'balloon', 'carbon', 'balsa']), one(['can', 'rubber', 'feather', 'balloon', 'silk'])) };
  const c = makeCourse(seed, world), isl = c.islands.find(I => ['bowl', 'mill', 'arch', 'mesa', 'whale', 'gap'].includes(I.type)) || c.islands[1];
  return { kind, seed, world, throws: 5, isl: isl.i, build: kit(one(['gum', 'cardboard', 'bubble', 'feather']), one(['balsa', 'feather', 'foil', 'bubble', 'leaf']), one(['balsa', 'feather', 'bubble', 'toast', 'foil'])) };
}

// Today's map: a full round with your own glider. Always tropical, always daylight, dealt afresh every day.
// It's the first thing anyone sees, so it stays sunny; how it looks can be changed, how it flies can't.
export const topFor = (dayCount, seed) => ({ kind: 'score', top: true, seed, world: 0, throws: THROWS });

// The wind a glider feels, which in some worlds swings round during the flight.
export function windAt(course, i, age) {
  const w = course.winds[i]; if (!course.swirl) return w; const a = w.angle + course.swirl * age; return { x: Math.sin(a) * w.speed, z: -Math.cos(a) * w.speed, speed: w.speed, angle: a };
}

export const toLocal = (I, x, z) => {
  const dx = x - I.x, dz = z - I.z;
  return [dx * I.ca + dz * I.sa, dx * I.sa - dz * I.ca];
};
export const toWorld = (I, u, w) => [I.x + u * I.ca + w * I.sa, I.z + u * I.sa - w * I.ca];

const hit = { h: 0, i: -1, far: -1 };
export function ground(course, x, z, t) {
  hit.h = FLOOR; hit.i = -1; hit.far = -1;
  if (x * x + z * z < 2500) hit.h = homeHeight(x, z);
  for (const I of course.islands) {
    const dx = x - I.x, dz = z - I.z, R = I.T.R;
    if (dx * dx + dz * dz > R * R) continue;
    const h = I.T.h(dx * I.ca + dz * I.sa, dx * I.sa - dz * I.ca, t);
    if (h > hit.h) { hit.h = h; hit.i = I.i; }
  }
  if (course.far && x * x + z * z > 150000) for (const I of course.far) {
    const dx = x - I.x, dz = z - I.z;
    if (dx * dx + dz * dz > I.R * I.R) continue;
    const h = I.h(dx * I.ca + dz * I.sa, dx * I.sa - dz * I.ca);
    if (h > hit.h) { hit.h = h; hit.far = I.far; }
  }
  return hit;
}
function normalAt(course, x, z, t) {
  const e = 0.35;
  const a = ground(course, x - e, z, t).h, b = ground(course, x + e, z, t).h;
  const c = ground(course, x, z - e, t).h, d = ground(course, x, z + e, t).h;
  const nx = (a - b) / (2 * e), nz = (c - d) / (2 * e), l = Math.hypot(nx, 1, nz);
  return [nx / l, 1 / l, nz / l];
}
export function targetCentre(I, t) {
  return I.T.move ? toWorld(I, ...I.T.move(t)) : [I.x, I.z];
}

/* ---------- flight ---------- */

export function launch(build, course, throwIndex, yaw, power, time) {
  const p = derive(build), v = p.launch * course.boost * (0.5 + 0.5 * power);
  return {
    p, course, turn: throwIndex, g: G * course.grav, wind: course.winds[throwIndex], t: time, age: 0, phase: 'fly',
    x: SLING.x, y: SLING.y, z: SLING.z, v, gamma: LAUNCH_PITCH, yaw, bank: 0,
    vx: 0, vy: 0, vz: 0, threadLeft: p.thread, threadMax: p.thread, hits: {}, birds: 0, pops: 0, bonus: 0, reborn: false, onThread: true, diving: false,
    fizz: 0, skips: 0, bounces: 0, contact: false, events: [], result: null,
  };
}
export function cutThread(s) {
  if (s.phase !== 'fly' || !s.onThread) return false;
  s.onThread = false; s.v += s.p.kick; s.fizz = s.p.fizz; s.gamma += s.p.puff; s.events.push({ type: 'snap' });
  return true;
}
export function dive(s) {
  if (s.phase !== 'fly' || s.onThread || s.diving) return false;
  s.diving = true; if (s.p.power === 'saucer') s.phase = 'drop'; s.events.push({ type: 'dive' });
  return true;
}

export function step(s, input, dt) {
  if (s.phase === 'rest') return;
  s.t += dt; s.age += dt;
  if (s.phase === 'fly') { fly(s, input, dt); if (s.phase === 'fly') meet(s); }
  else if (s.phase === 'drop') drop(s, dt);
  else if (s.phase === 'tumble') tumble(s, dt);
  else slide(s, dt);
  if (s.contact && s.phase !== 'rest' && s.phase !== 'fly' && s.phase !== 'drop') { // wedged against something: call it landed
    if (s.mark === undefined || Math.hypot(s.x - s.mx, s.y - s.my, s.z - s.mz) > 0.7) { s.mx = s.x; s.my = s.y; s.mz = s.z; s.mark = s.age; }
    else if (s.age - s.mark > 1.1) finish(s, ground(s.course, s.x, s.z, s.t).h <= 0);
  }
  if (s.age > (s.course.haul ? 400 : 120) && s.phase !== 'rest') finish(s, s.y < 0.5);
}

// Birds and balloons
function meet(s) {
  const { birds, balloons } = s.course.sky;
  for (let i = 0; i < birds.length; i++) {
    const b = birds[i]; if (Math.abs(b.x - s.x) > 22 || Math.abs(b.z - s.z) > 22 || s.hits['b' + i]) continue;
    const [x, y, z] = birdAt(b, s.t); if ((x - s.x) ** 2 + ((y - s.y) * 1.1) ** 2 + (z - s.z) ** 2 > 6.2) continue;
    s.hits = { ...s.hits, ['b' + i]: 1 }; s.birds++; s.bonus += BIRD_POINTS; s.v += 3; if (!s.diving) s.gamma += 0.1; s.events.push({ type: 'bird', i });
  }
  for (let i = 0; i < balloons.length; i++) {
    const b = balloons[i]; if (Math.abs(b.x - s.x) > 8 || Math.abs(b.z - s.z) > 8 || s.hits['p' + i]) continue;
    const [x, y, z] = balloonAt(b, s.t); if ((x - s.x) ** 2 + ((y - s.y) * 0.85) ** 2 + (z - s.z) ** 2 > 33) continue;
    s.hits = { ...s.hits, ['p' + i]: 1 }; s.pops++;
    if (b.kind === 'boost') s.v += 15;
    else if (b.kind === 'lift') { s.v += 7; s.gamma = Math.max(s.gamma, 0.62); s.diving = false; }
    else if (b.kind === 'thread') { s.threadLeft = s.onThread ? s.threadLeft + NEW_THREAD : NEW_THREAD; s.threadMax = Math.max(s.threadLeft, NEW_THREAD); s.onThread = true; s.diving = false; if (s.course.haul) { s.v += HAUL.push; s.gamma = Math.max(s.gamma, 0.12); } }
    else s.bonus += STAR_BONUS;
    s.events.push({ type: 'pop', kind: b.kind, i });
  }
}
// The saucer's dive: brake hard, then straight down.
function drop(s, dt) {
  const ox = s.x, oy = s.y, oz = s.z, k = Math.exp(-7 * dt); s.vx *= k; s.vz *= k; s.vy += (-19 - s.vy) * Math.min(1, dt * 4);
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; touch(s, ox, oy, oz);
}

function fly(s, input, dt) {
  const p = s.p, cg = Math.cos(s.gamma), g = s.g, lift = s.course.grav; if (s.course.swirl) s.wind = windAt(s.course, s.turn, s.age);
  let cl, bankT = 0, bankRate = 2.6 * p.turn;
  if (s.onThread) {
    // wander for too long in the lesson and the other hand gently brings you round to the island
    const mine = s.aid ? 1 - clamp((s.age - 4.5) / 3, 0, 0.9) : 1;
    bankT = clamp(input.x * mine + (mine < 1 ? clamp(aidTurn(s) * 2, -1, 1) * (1 - mine) : 0), -1, 1) * 0.95;
    // In a first lesson someone else's hand is lightly on the stick: a little up when it gets low. It goes through the same physics as the player's own.
    const want = s.aid ? Math.max(Math.min(clamp(input.y + clamp((s.aidY - s.y) * 0.07, 0, 0.5), -1, 1), clamp((40 - s.y) * 0.1, -1, 1)), clamp((13 - s.y) * 0.16, -1, 0.5)) : clamp(input.y, -1, 1); // and it won't let you fly into the sea, or off into space
    const target = p.trimGamma + (want > 0 ? want * 0.62 : want * 0.8);
    cl = (g * cg + s.v * 3 * p.turn * (target - s.gamma)) / (s.v * s.v * Math.max(0.45, Math.cos(s.bank)));
  } else if (s.diving) {
    const steep = p.nose.steep ?? (p.nose.soft ? -0.95 : -1.2);
    cl = (g * cg + s.v * 4.2 * (steep - s.gamma)) / (s.v * s.v);
    cl = Math.max(cl, -p.clT * 3.4);
  } else {
    // nobody is flying: it hunts around its natural glide, more or less wildly
    cl = p.clT * lift + (p.stab * 1.3 * (p.trimGamma - s.gamma)) / s.v;
    bankRate = 0.55 * p.stab;
    if (p.power === 'carpet') { bankT = clamp(input.x, -1, 1) * 0.68; bankRate = 2.2; cl += (clamp(input.y, -1, 1) * 1.1) / s.v; }
  }
  cl = clamp(cl, s.diving ? -p.clT * 3.4 : -p.clMax * 0.5, p.clMax);
  s.bank += clamp(bankT - s.bank, -bankRate * dt, bankRate * dt);

  const L = cl * s.v * s.v;
  let D = p.cd0 * s.v * s.v + p.kInd * cl * cl * s.v * s.v;
  if (s.onThread) D += 0.7 * (1 - s.threadLeft / p.thread);
  if (s.fizz > 0) { D -= 13; s.fizz -= dt; }
  if (s.diving) D += (p.nose.soft ? 0.055 : 0.02) * s.v * s.v;
  s.v = Math.max(5, s.v + (-g * Math.sin(s.gamma) - D) * dt);
  s.gamma = clamp(s.gamma + ((L * Math.cos(s.bank) - g * cg) / s.v) * dt, -1.4, 1.25);
  s.yaw += ((L * Math.sin(s.bank)) / (s.v * Math.max(0.3, cg))) * dt;

  if (s.aid && !s.diving) s.v = Math.max(s.v, 24);
  if (s.aid && !s.onThread && !s.diving) { s.gamma += (clamp((s.aidY - s.y) * 0.05, -0.35, 0.45) - s.gamma) * Math.min(1, dt * 9); } // once nobody is steering, it holds its height until the dive
  if (s.aid && s.age > 0.8) { // in a first lesson, the island helps you stay lined up
    const I = s.aid; if (Math.hypot(I.x - s.x, I.z - s.z) > 8 && (I.x - s.x) * Math.sin(s.yaw) - (I.z - s.z) * Math.cos(s.yaw) > 0) { const e = Math.atan2(I.x - s.x, s.z - I.z) - s.yaw; s.yaw += clamp(Math.atan2(Math.sin(e), Math.cos(e)), -0.5, 0.5) * Math.min(1, dt * (s.onThread ? 0.8 * (1 - Math.min(1, Math.abs(input.x) * 4)) : 2.6)); }
  }
  const near = 0.45 + 0.55 * clamp(s.y / 22, 0, 1);
  let up = 0;
  for (const th of s.course.thermals) {
    const d2 = ((s.x - th.x) ** 2 + (s.z - th.z) ** 2) / (th.r * th.r);
    if (d2 < 5) up += th.up * p.thermal * Math.exp(-d2) * (1 - ss(60, 85, s.y));
  }
  if (s.diving) up *= 0.3;
  s.lift = up;
  const h = s.v * Math.cos(s.gamma);
  s.vx = Math.sin(s.yaw) * h + s.wind.x * p.drift * near;
  s.vz = -Math.cos(s.yaw) * h + s.wind.z * p.drift * near;
  s.vy = s.v * Math.sin(s.gamma) + up;
  const ox = s.x, oy = s.y, oz = s.z;
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;

  if (s.onThread) {
    s.threadLeft = s.aid ? Math.min(s.threadLeft, Math.hypot(s.aid.x - s.x, s.aid.z - s.z) - LESSON_SNAP) : s.threadLeft - s.v * dt;
    if (s.threadLeft <= 0) { s.threadLeft = 0; cutThread(s); }
  }
  touch(s, ox, oy, oz);
}

function obstacle(s) {
  for (const I of s.course.islands) {
    if (I.type === 'arch') {
      const [u, w] = toLocal(I, s.x, s.z);
      if (Math.abs(w) > 5 || Math.abs(u) > 20) continue;
      const m = Math.hypot(u, s.y) || 1e-3, q = m - ARCH.R, d = Math.hypot(q, w);
      if (d < ARCH.r + 0.5) {
        const nu = (q / d) * (u / m), nw = w / d;
        return [nu * I.ca + nw * I.sa, (q / d) * (s.y / m), nu * I.sa - nw * I.ca];
      }
    } else if (I.type === 'lighthouse') {
      const [u, w] = toLocal(I, s.x, s.z), du = u - LAMP.u, dw = w - LAMP.w, d = Math.hypot(du, dw);
      if (d < LAMP.r + 0.5 && s.y < LAMP.h + 4) {
        const nu = du / (d || 1), nw = dw / (d || 1);
        return [nu * I.ca + nw * I.sa, 0, nu * I.sa - nw * I.ca];
      }
    } else if (I.type === 'mill') {
      const [u, w] = toLocal(I, s.x, s.z), d = Math.hypot(u, w - MILL.w);
      if (d < MILL.r + 0.5 && s.y < MILL.h + 3) return [(u / d) * I.ca + ((w - MILL.w) / d) * I.sa, 0, (u / d) * I.sa - ((w - MILL.w) / d) * I.ca];
      const up = s.y - MILL.hubY, m = Math.hypot(u, up);
      if (Math.abs(w - MILL.hubW) < 0.9 && m < MILL.blade) {
        const a = Math.atan2(up, u) - s.t * MILL.spin, off = Math.abs(Math.sin(2 * a) / 2) * m; // distance from the nearest of four blades
        if (off < 1.5) { const side = s.vx * I.sa - s.vz * I.ca > 0 ? -1 : 1; return [side * I.sa, 0.25, -side * I.ca]; }
      }
    } else if (I.type === 'duck' || I.type === 'ship') {
      const [a, b] = I.T.move(s.t); let [u, w] = toLocal(I, s.x, s.z); u -= a; w -= b;
      if (I.type === 'duck') {
        const x = u - DUCK_HEAD.u, y = s.y - DUCK_HEAD.y, d = Math.hypot(x, y, w);
        if (d < DUCK_HEAD.r + 0.5) return [(x / d) * I.ca + (w / d) * I.sa, y / d, (x / d) * I.sa - (w / d) * I.ca];
      } else for (const m of MASTS) {
        const d = Math.hypot(u - m, w);
        if (d < 1 && s.y < 25) return [((u - m) / d) * I.ca + (w / d) * I.sa, 0, ((u - m) / d) * I.sa - (w / d) * I.ca];
      }
    }
  }
  return null;
}

// Did the last move hit anything? Shared by flying and tumbling.
function touch(s, ox, oy, oz) {
  const ob = obstacle(s);
  if (ob) {
    s.x = ox; s.y = oy; s.z = oz;
    if (s.p.nose.stick && !s.p.nose.dart) { s.events.push({ type: 'stick' }); return finish(s, false); }
    return deflect(s, ob, 0.35, 'bonk');
  }
  const g = ground(s.course, s.x, s.z, s.t), h = g.h;
  if (h <= 0) { if (s.y <= 0) water(s); return; }
  if (s.y > h) return;
  if (s.p.nose.stick && !s.p.nose.dart) {
    s.y = Math.max(s.y, Math.min(h, oy)); s.events.push({ type: 'stick' });
    return finish(s, false);
  }
  const n = normalAt(s.course, s.x, s.z, s.t);
  if (n[1] < 0.55) { s.x = ox; s.y = oy; s.z = oz; return deflect(s, n, 0.25, 'bonk'); }
  s.y = h;
  if (s.p.nose.dart) { s.events.push({ type: 'dart' }); return finish(s, false); } // a wall bounces it off, but the ground doesn't let go
  const vn = s.vx * n[0] + s.vy * n[1] + s.vz * n[2], b = s.p.nose.bounce;
  if (b && -vn > 2.6 && s.bounces < (s.p.nose.max ?? 8)) { s.bounces++; return deflect(s, n, b, 'bounce'); }
  if (s.p.nose.splat && s.bounces) { s.events.push({ type: 'stick' }); return finish(s, false); }
  const keep = s.p.nose.keep * (s.contact ? 0.85 : 1);
  s.vx = (s.vx - vn * n[0]) * keep; s.vy = (s.vy - vn * n[1]) * keep; s.vz = (s.vz - vn * n[2]) * keep;
  s.phase = 'slide'; s.contact = true;
  s.events.push({ type: 'thud', hard: -vn });
}
function deflect(s, n, e, type) {
  const vn = Math.min(0, s.vx * n[0] + s.vy * n[1] + s.vz * n[2]);
  const keep = type === 'bounce' ? s.p.nose.keep : 0.5;
  const tx = s.vx - vn * n[0], ty = s.vy - vn * n[1], tz = s.vz - vn * n[2];
  s.vx = tx * keep - vn * e * n[0]; s.vy = ty * keep - vn * e * n[1]; s.vz = tz * keep - vn * e * n[2];
  s.phase = 'tumble'; s.contact = true; s.onThread = false;
  s.events.push({ type, hard: -vn });
}
function water(s) {
  if (s.p.power === 'phoenix' && !s.reborn) {
    s.reborn = true; if (s.phase !== 'fly') s.yaw = Math.atan2(s.vx, -s.vz); Object.assign(s, { y: 0.6, v: 33, gamma: 0.78, bank: 0, diving: false, onThread: false, phase: 'fly', contact: false }); s.events.push({ type: 'reborn' }); return;
  }
  const vh = Math.hypot(s.vx, s.vz);
  s.y = 0;
  const clip = s.p.power === 'clipper'; // the clipper barely slows down
  if (s.p.nose.bounce && !s.p.nose.noskip && vh > (clip ? 6 : 8) && -s.vy < vh * 0.62 && s.skips < (clip ? 30 : 9)) {
    s.skips++; s.vy = 3.2 + -s.vy * 0.3; s.vx *= clip ? 0.94 : 0.84; s.vz *= clip ? 0.94 : 0.84;
    s.phase = 'tumble'; s.contact = true; s.onThread = false;
    s.events.push({ type: 'skip', n: s.skips });
    return;
  }
  s.events.push({ type: 'splash', hard: Math.hypot(s.vx, s.vy, s.vz) });
  finish(s, true);
}
function tumble(s, dt) {
  const ox = s.x, oy = s.y, oz = s.z, k = Math.exp(-0.12 * dt);
  s.vy -= s.g * 1.35 * dt; s.vx *= k; s.vz *= k;
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  touch(s, ox, oy, oz);
}
function slide(s, dt) {
  const n = normalAt(s.course, s.x, s.z, s.t), mu = s.p.nose.mu * s.course.slip, g = s.g * 1.35;
  // gravity along the slope, then friction against the motion
  s.vx += g * n[1] * n[0] * dt; s.vz += g * n[1] * n[2] * dt;
  const v = Math.hypot(s.vx, s.vz), drop = mu * g * n[1] * dt;
  const steep = Math.hypot(n[0], n[2]) / n[1];
  if (v <= drop + 0.02 && steep < mu) return finish(s, false);
  if (v > 0) { const f = Math.max(0, v - drop) / v; s.vx *= f; s.vz *= f; }
  const ox = s.x, oz = s.z;
  s.x += s.vx * dt; s.z += s.vz * dt;
  if (obstacle(s)) { s.x = ox; s.z = oz; s.vx *= -0.2; s.vz *= -0.2; return; }
  const h = ground(s.course, s.x, s.z, s.t).h;
  if (h <= 0) { s.vy = 0; s.y = 0; return water(s); }
  if (h < s.y - 0.35) { s.vy = Math.min(0, s.vy); s.phase = 'tumble'; return; }
  if (h > s.y + 0.8) { s.x = ox; s.z = oz; s.vx *= -0.2; s.vz *= -0.2; return; }
  s.vy = (h - s.y) / dt * 0.5; s.y = h;
}

function finish(s, wet) {
  s.phase = 'rest';
  let r = { island: -1, grade: 'miss', points: 0, dist: Infinity, wet };
  if (!wet) {
    // a glider stuck to a wall still belongs to the island under it
    const g = ground(s.course, s.x, s.z, s.t), far = g.far; let best = g.i;
    if (far >= 0) { const F = s.course.far[far], [u, w] = toLocal(F, s.x, s.z), d = Math.hypot(u - F.peak.u, w - F.peak.w); r = { ...r, far, grade: 'far', wet: false, peak: d <= PERCH + 0.5 && Math.abs(s.y - F.peak.y) < 1.6 }; }
    if (best < 0) for (const I of s.course.islands) if (Math.hypot(s.x - I.x, s.z - I.z) < I.T.R * 0.6) best = I.i;
    if (best >= 0) {
      const I = s.course.islands[best], [cx, cz] = targetCentre(I, s.t), d = Math.hypot(s.x - cx, s.z - cz);
      const low = Math.abs(s.y - I.T.h(...toLocal(I, s.x, s.z), s.t)) < 2.5;
      const z = low ? zoneRadii(I.T).findIndex(q => d <= q) : -1, grade = z < 0 ? 'land' : ZONES[z];
      r = { island: best, grade, points: POINTS[grade], dist: d, wet: false };
    }
  }
  s.result = r;
  s.events.push({ type: 'rest', result: r });
}

/* ---------- score ---------- */

export const newCard = (max = THROWS) => ({ best: Array(6).fill(0), used: 0, max });
export const cardDone = c => c.done || c.used >= (c.max || THROWS) || c.best.every(b => b === POINTS.bull);
export function cardScore(c) {
  const base = c.best.reduce((a, b) => a + b, 0);
  return base + (c.best.every(b => b === POINTS.bull) && (c.max || THROWS) === THROWS ? (THROWS - c.used) * 100 : 0);
}

// L is from before the colours scored separately; old codes still read correctly.
const LETTER = { 0: 'X', 10: 'D', 20: 'L', 25: 'O', 50: 'R', 75: 'Y', 100: 'B' };
const FROM = { X: 0, D: 10, L: 20, O: 25, R: 50, Y: 75, B: 100 };
export const codeFor = (R, card) => `WING${R.classic ? '' : R.world}-${R.seed.toString(36).toUpperCase()}-${card.best.map(b => LETTER[b]).join('')}-${card.used}`;
export function readCode(text) {
  const m = /WING([0-7]?)-([0-9A-Z]{1,7})-([XDLORYB]{6})-([1-8])\b/.exec(String(text).toUpperCase());
  if (!m) return null;
  const card = { best: [...m[3]].map(c => FROM[c]), used: +m[4] };
  // a genuine card is either finished on throws or perfect early
  if (!cardDone(card) || (card.best.every(b => b === 100) && card.used < 6)) return null;
  return { seed: parseInt(m[2], 36), world: +m[1], classic: m[1] === '', card, score: cardScore(card) };
}
