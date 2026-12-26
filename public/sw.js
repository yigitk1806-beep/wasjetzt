// WasJetzt – Service Worker nur für Mitteilungen. Kein Offline-Cache:
// Pläne brauchen frische Daten, ein alter Stand wäre irreführend.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let daten = {};
  try {
    daten = event.data ? event.data.json() : {};
  } catch {
    daten = { title: 'WasJetzt', body: event.data ? event.data.text() : '' };
  }
  const titel = daten.title || 'WasJetzt';
  event.waitUntil(
    self.registration.showNotification(titel, {
      body: daten.body || '',
      icon: '/icon.png',
      badge: '/icon.png',
      tag: daten.tag,
      renotify: Boolean(daten.tag),
      data: { url: daten.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const ziel = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const fenster = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const f of fenster) {
        if (f.url.split('#')[0] === ziel.split('#')[0] && 'focus' in f) {
          await f.focus();
          if ('navigate' in f) await f.navigate(ziel);
          return;
        }
      }
      await self.clients.openWindow(ziel);
    })(),
  );
});
