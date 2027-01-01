// The phone apps. The very same game runs on the website, on Android and on iPhones; this file is the only
// part that knows about the difference. On the website it does nothing at all.
const C = self.Capacitor, N = C?.Plugins || {};
export const app = !!C?.isNativePlatform?.() && !!N.App, platform = app ? C.getPlatform() : 'web';
const KEYS = ['scrapwing.v1', 'scrapwing.key', 'scrapwing.visits'], within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]), quiet = p => Promise.resolve(p).catch(() => {});

if (app) {
  // Phones may clear a web page's storage when space is short, so the app keeps a second copy. Put back before the game reads it.
  if (N.Preferences && !localStorage.getItem(KEYS[1])) await within(Promise.all(KEYS.map(async key => { try { const { value } = await N.Preferences.get({ key }); if (value && !localStorage.getItem(key)) localStorage.setItem(key, value); } catch {} })), 2500);
  const last = {}, copy = () => { for (const key of KEYS) { const value = localStorage.getItem(key); if (value && value !== last[key]) { last[key] = value; quiet(N.Preferences?.set({ key, value })); } } };
  setInterval(copy, 30000); addEventListener('visibilitychange', () => { if (document.hidden) copy(); }); addEventListener('pagehide', copy);
  // Fill in what the built-in browser lacks, so the rest of the game needn't care.
  if (!navigator.share && N.Share) navigator.share = async ({ text, url }) => { try { await N.Share.share({ text, url }); } catch (e) { throw /cancel/i.test(e?.message || '') ? new DOMException('Cancelled', 'AbortError') : e; } };
  if (!navigator.vibrate && N.Haptics) navigator.vibrate = p => { const ms = Array.isArray(p) ? p[0] : p; quiet(N.Haptics.impact({ style: ms > 40 ? 'HEAVY' : ms > 15 ? 'MEDIUM' : 'LIGHT' })); return true; };
  // A friend's link opens the app: carry on exactly as the website would with the same address.
  N.App.addListener('appUrlOpen', ({ url }) => { try { const u = new URL(url); if (/^(www\.)?lazymanlabs\.com$/.test(u.hostname) && /^\/(fling|scrapwing)(\/|$)/.test(u.pathname) && u.search) location.replace(location.pathname + u.search); } catch {} });
}

// Android's back button. `go` says whether the game had something to go back from; if not, the app steps aside.
export function onBack(go) { if (platform === 'android') N.App.addListener('backButton', () => { if (!go()) quiet(N.App.minimizeApp()); }); }

// Turn alerts in the app. The phone hands us its own address for messages; the scores service does the sending.
const M = platform === 'android' && N.PushNotifications;
export const push = M ? {
  // Apps numbered below this were built without Firebase's file: asking them for an address would crash them.
  from: 3, async able() { return Number((await N.App.getInfo()).build) >= this.from; },
  ready: false, perm: 'prompt', on: () => localStorage.getItem('scrapwing.alerts') === '1', choose: y => localStorage.setItem('scrapwing.alerts', y ? '1' : '0'),
  async look() { this.perm = (await M.checkPermissions()).receive; return this.perm; },
  async ask() { this.perm = (await M.requestPermissions()).receive; return this.perm === 'granted'; },
  async address() { await M.createChannel({ id: 'turns', name: 'Your turn', description: 'When it’s your go in a game with friends', importance: 4, visibility: 1 }); const got = new Promise((yes, no) => { M.addListener('registration', t => yes(t.value)); M.addListener('registrationError', e => no(Error(e.error))); setTimeout(() => no(Error('slow')), 15000); }); await M.register(); return got; },
  opened(go) { M.addListener('pushNotificationActionPerformed', a => { const c = String(a.notification?.data?.play || ''); if (/^[A-Z]{5}$/.test(c)) go(c); }); M.removeAllDeliveredNotifications().catch(() => {}); },
} : null;

/* New versions of the game come from our own website, so all three homes stay on the same one.
   The app downloads it quietly and starts using it the next time it is opened, never in the middle of a game.
   `needs` is the oldest installed app that can run it: a change to the apps themselves has to go through the stores. */
const FEED = (self.SCRAPWING_SITE || '') + 'app/version.json', U = N.CapacitorUpdater; let looked = 0, busy = false;
export async function check() {
  if (!app || !U || busy || Date.now() - looked < 3 * 36e5) return 'later'; busy = true;
  try {
    const r = await fetch(FEED, { cache: 'no-store' }); if (!r.ok) return 'none'; const v = await r.json(); looked = Date.now();
    if (!(v.build > (self.FLING_BUILD || 0))) return 'latest'; if (v.needs > Number((await N.App.getInfo()).build)) return 'store';
    const version = String(v.build), had = (await U.list()).bundles.find(b => b.version === version && (b.status === 'success' || b.status === 'pending'));
    const got = had || await U.download({ url: new URL(v.file, FEED).href, version, checksum: v.sha256 }); await U.setMultiDelay({ delayConditions: [{ kind: 'kill' }] }); await U.next({ id: got.id }); return 'ready';
  } catch { return 'failed'; } finally { busy = false; }
}
// Called once the game is really on screen. If a new version never gets this far, the phone goes back to the last good one.
export function ready() { if (!app) return; quiet(N.SplashScreen?.hide()); quiet(U?.notifyAppReady()); setTimeout(check, 6000); addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); }
