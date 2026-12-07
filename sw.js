// Statedoku, minimal service worker
// Handles notification clicks, and nothing else.
//
// It has no fetch handler and keeps no cache, on purpose (checked on
// 7 December 2026): every request of the installed app goes to the network
// exactly as in a browser tab, so the app can never hold on to an old
// game.js or data file after a version bump. Pages are served no-cache and
// each asset carries ?v=N. Adding a cache here would need a version in every
// cached address and a clean-up on activate; without both, players keep the
// old game. skipWaiting and clients.claim make a new copy of this file take
// over at once.

self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => self.clients.claim());

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clients) => {
      // A window already on the game first, then any window of the site.
      const game = clients.find((c) => /^\/((fr|es)\/)?$/.test(new URL(c.url).pathname));
      const open = game || clients[0];
      if (open) return open.focus();
      return self.clients.openWindow('/');
    })
  );
});
