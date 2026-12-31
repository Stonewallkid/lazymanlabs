// Shows "your turn" alerts. It never stores or changes the game itself.
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => e.waitUntil((async () => {
  let m = {}; try { m = e.data.json(); } catch {} const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent), here = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).some(c => c.visibilityState === 'visible');
  if (here && !apple) return; // already looking at the game. Apple insists on showing every one.
  await self.registration.showNotification(m.title || 'Your turn!', { body: m.body || 'Open the game to take your throw.', tag: m.code || 'turn', renotify: true, icon: 'icon-192.png', badge: 'icon-192.png', data: { code: m.code } });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => {
  const code = e.notification.data?.code || '', open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
  if (open) { await open.focus(); open.postMessage({ play: code }); } else await self.clients.openWindow('./?play=' + code);
})()); });
