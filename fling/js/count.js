// Counting visits, so we can tell whether people come back. No names, scores or messages.
// The id is random, made on this phone, and is not the one behind the leaderboards, so the two can't be matched.
const API = self.SCRAPWING_API || '', KEY = 'scrapwing.visits';
export const MODES = { levels: 1, free: 2, daily: 4, haul: 8, party: 16, online: 32, practice: 64, tutorial: 128, top: 256 };
export const TUT = { begun: 1, skipped: 2, finished: 4 };
const FRESH = { secs: 0, throws: 0, modes: 0, tut: 0, shares: 0, via: 0, rough: 0 };
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5); // the player's own calendar day
let v = null, dirty = false, sentAt = 0, touched = 0, ms = 0;

// Automatic checks drive the game too, and must never look like players.
export const able = () => !!API && (!navigator.webdriver || !!self.COUNT_TEST);
export const counting = () => !!v && !v.off;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const post = body => fetch(API + '/seen', { method: 'POST', body: JSON.stringify(body), keepalive: true, credentials: 'omit' }).catch(() => {});

export function begin({ before, phone, via }) {
  if (!able()) return;
  try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  if (!v || (!v.off && !/^[0-9a-f]{24}$/.test(v.id))) v = { id: newId(), old: before ? 1 : 0 };
  if (v.off) return;
  v.dev = phone ? 1 : 2; touched = performance.now();
  for (const k of ['pointerdown', 'pointermove', 'keydown']) addEventListener(k, () => { touched = performance.now(); }, { passive: true, capture: true });
  addEventListener('visibilitychange', () => { if (document.hidden) send(true); }); addEventListener('pagehide', () => send(true));
  mark({ via: via || 0 }); send(true);
}
// Everything is a running tally for the day, so a message that arrives twice, or never, does no harm.
export function mark(o) {
  if (!counting()) return; const d = today(); if (v.day !== d) { send(true); Object.assign(v, FRESH, { day: d }); }
  v.throws += o.throws || 0; v.shares += o.shares || 0; v.modes |= o.mode ? MODES[o.mode] : 0; v.tut |= o.tut ? TUT[o.tut] : 0; v.via |= o.via || 0; v.rough = Math.max(v.rough, o.rough || 0); dirty = true; keep();
}
export function tick(dt) { // only time someone is really there: visible, and touched in the last minute
  if (!counting() || dt > 1000 || performance.now() - touched > 60000) return;
  ms += dt; if (ms < 5000) return; const s = Math.round(ms / 1000); ms = 0; mark({}); v.secs += s; keep(); send();
}
function send(now) { if (!counting() || !v.day || !dirty || (!now && performance.now() - sentAt < 45000)) return; dirty = false; sentAt = performance.now(); const { off, ...b } = v; post(b); }
// Turning it off also wipes what was counted.
export function set(on, before) { if (!able()) return; if (on) { v = null; try { localStorage.removeItem(KEY); } catch {} begin({ before, phone: matchMedia('(pointer: coarse)').matches }); } else { if (v?.id) post({ id: v.id, off: 1 }); v = { off: 1 }; keep(); } }
