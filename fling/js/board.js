// Shared leaderboards, for today and for all time.
// Two homes: on its own website (or in the phone apps) the game talks to the scores service
// named by SCRAPWING_API; as a Claude artifact it uses the artifact's own storage.
// Everyone reads all rows; each player can write only their own.
// Without a connection the game still plays, and records stay on the phone.
import { MATERIALS } from './sim.js';

// `field` holds the all-time record, `today` the same thing for the current day only.
export const BOARDS = [
  { id: 'day', name: 'Top score', today: 'day', unit: '', blurb: '' }, // so are these two
  { id: 'long', name: 'Longest flight', today: 'tLong', unit: ' m', blurb: '' },
  { id: 'course', name: 'Challenge', today: 'tChal', unit: '', blurb: '' }, // main.js fills in what today's challenge is
  { id: 'haul', name: 'Long Haul', field: 'haul', today: 'tHaul', unit: ' m', blurb: 'Longest flight on the Long Haul map. It’s the same map for everyone, every day.' },
  { id: 'points', name: 'Points', field: 'points', unit: '', blurb: 'Highest score in one round.' },
  { id: 'far', name: 'Distance', field: 'far', build: ['farBuild'], unit: ' m', blurb: 'Longest single flight, wet or dry, anywhere but Long Haul.' },
  { id: 'bulls', name: 'Bullseyes', field: 'bulls', today: 'tBulls', unit: '', blurb: 'Red centres hit.' },
  { id: 'stars', name: 'Stars', field: 'stars', today: 'tStars', unit: '', blurb: 'Stars won in the levels.' },
  { id: 'total', name: 'Total km', field: 'total', scale: 1000, unit: ' km', blurb: 'Every flight added together.' },
  { id: 'badges', name: 'Badges', field: 'badges', unit: '', blurb: 'Badges earned.' },
  { id: 'finds', name: 'Finds', field: 'finds', unit: '', blurb: 'Secrets discovered in Free Fly.' },
  { id: 'skips', name: 'Skips', field: 'skips', today: 'tSkips', unit: '', blurb: 'Most water skips in one throw.' },
];
export const boardsFor = period => BOARDS.filter(b => b[period === 'today' ? 'today' : 'field']);
export const fieldOf = (b, period) => b[period === 'today' ? 'today' : 'field'];
export const buildOf = (b, period, d) => { const f = b.build?.[period === 'today' ? 1 : 0]; return f && Array.isArray(d[f]) ? buildName(d[f]) : ''; };
const num = v => (Number.isFinite(v) && v > 0 && v < 1e13 ? Math.round(v) : 0);
export const buildName = b => [...new Set(b.filter(m => Object.hasOwn(MATERIALS, m)).map(m => MATERIALS[m].name))].join(', ');
export const cleanNick = t => String(t ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);

export const API = self.SCRAPWING_API || '';
const KEY = 'scrapwing.key', SHAPE = /^[A-Z0-9]{20,40}$/;
let key = '', kept = null, refused = '';
export const onSite = !!API, problem = () => refused, myKey = () => key;
function phoneKey() { // a random private key, made once per player, never shown on the boards
  try { key = localStorage.getItem(KEY) || ''; } catch {}
  if (!SHAPE.test(key)) { const abc = '23456789ABCDEFGHJKMNPQRSTVWXYZ', b = crypto.getRandomValues(new Uint8Array(24)); key = [...b].map(x => abc[x % 30]).join(''); try { localStorage.setItem(KEY, key); } catch {} }
}
export function useKey(k) { const c = String(k).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!SHAPE.test(c)) return false; try { localStorage.setItem(KEY, c); } catch { return false; } return true; }
async function ask(path, method = 'GET', body) {
  const r = await within(fetch(API + path, { method, headers: { authorization: 'Bearer ' + key, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }), 10000), j = await r.json().catch(() => ({}));
  if (!r.ok) throw { code: j.error || 'server' }; return j;
}
async function connectSite() {
  phoneKey();
  for (let k = 0; k < 6; k++) { try { const r = await ask('/me'); id = r.id; kept = r.progress || {}; db = true; state = 'on'; return r.me || {}; } catch { await pause(3000 * (k + 1)); } }
  state = 'off'; return null;
}
const put = body => (chain = chain.then(async () => { try { await ask('/me', 'PUT', body); refused = ''; } catch (e) { sent = ''; refused = e?.code === 'name' ? 'name' : ''; } }));

let db = null, id = null, state = 'waiting', chain = Promise.resolve(), sent = '';
export const status = () => state; // waiting, on, readonly, off
export const myId = () => id;

const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no({ code: 'slow' }), ms))]);
const pause = ms => new Promise(r => setTimeout(r, ms));
// Nothing is written until this player's saved row has been read for certain, so a
// bad connection can never replace good records with older ones from this phone.
export async function connect() {
  if (API) return connectSite();
  let d, u;
  try { if (!window.claude?.use) throw 0; [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); id = u ? await u.id() : null; } catch {}
  if (!d || !id) { state = 'off'; return null; }
  db = d;
  for (let k = 0; k < 6; k++) {
    try {
      const snap = await within(d.doc('scores/' + id).get(), 12000);
      if (snap.exists || !snap.metadata?.fromCache) { state = 'on'; return snap.exists ? snap.data() : {}; }
    } catch (e) { if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e?.code)) break; }
    await pause(3000 * (k + 1));
  }
  state = 'off'; return null;
}

// Only called when a record really changed. Writes go one at a time.
export function push(rec) {
  if (!db || state !== 'on' || (!rec.nick && !API)) return;
  const body = JSON.stringify(rec); if (body === sent) return; sent = body;
  if (API) return put({ rec });
  chain = chain.then(async () => {
    try { await db.doc('scores/' + id).set(JSON.parse(body)); }
    catch (e) { if (e?.code === 'invalid_argument') state = 'readonly'; else if (sent === body) sent = ''; }
  });
  return chain;
}

// Planes left on far islands: a private note only this player can read.
const planesPath = () => `data/users/${id}/planes`;
export async function readPlanes() { if (API) return state === 'on' ? kept : null; if (!db || state !== 'on') return null; try { const s = await within(db.doc(planesPath()).get(), 12000); return s.exists ? s.data() : s.metadata?.fromCache ? null : {}; } catch { return null; } }
export function writeProgress(p) { if (!db || state !== 'on') return; if (API) return void put({ progress: JSON.parse(JSON.stringify(p)) }); const body = JSON.parse(JSON.stringify(p)); chain = chain.then(() => db.doc(planesPath()).set(body)).catch(() => {}); }

// Party games on several phones: create, join, start, throw, leave. Only on the website and apps.
export const party = (path = '', body) => { if (!key) phoneKey(); return ask('/party' + path, body ? 'POST' : 'GET', body); };

export const alerts = (method, body) => { if (!key) phoneKey(); return ask('/push', method, body); };

// Clearing your name takes your row off the boards.
export function remove() { if (!db || state !== 'on') return; sent = ''; if (API) return (chain = chain.then(() => ask('/me', 'DELETE')).catch(() => {})); chain = chain.then(() => db.doc('scores/' + id).delete()).catch(() => {}); return chain; }

// period 'today' only looks at rows whose player has played on this day.
export async function top(board, period, day) {
  if (!db) return null;
  if (API) { const f = fieldOf(board, period), { rows } = await ask(`/top?by=${f}${period === 'today' ? '&day=' + day : ''}`); return rows.map(r => ({ id: r.id, flair: r.flair, nick: cleanNick(r.nick) || 'Someone', value: num(r.value), extra: board.build && Array.isArray(r.build) ? buildName(r.build) : '' })).filter(r => r.value > 0); }
  const f = fieldOf(board, period), col = db.collection('scores'), q = period === 'today' ? col.where('dayId', '==', day) : col;
  const snap = await within(q.orderBy(f, 'desc').limit(50).get(), 10000);
  return snap.docs.map(x => ({ id: x.id, d: x.data() || {} })).map(({ id: k, d }) => ({ id: k, flair: d.flair, nick: cleanNick(d.nick) || 'Someone', value: num(d[f]), extra: buildOf(board, period, d) })).filter(r => r.value > 0);
}
