/* KIFAA — service worker : notifications push uniquement (aucune mise en cache de l'application). */
'use strict';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

/** Seuls les chemins internes à KIFAA sont ouverts (pas de redirection vers un autre site). */
function safePath(u) {
  return typeof u === 'string' && u.startsWith('/') && !u.startsWith('//') ? u : '/app';
}

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  const url = safePath(d.url);
  const show = self.registration.showNotification(d.title || 'KIFAA', {
    body: d.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    vibrate: [120, 60, 120],
    timestamp: Date.now(),
    data: { url }
  });
  const tell = self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((cs) => cs.forEach((c) => c.postMessage({ type: 'kifaa-push', url })));
  event.waitUntil(Promise.all([show, tell]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = safePath(event.notification.data && event.notification.data.url);
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (new URL(c.url).origin === self.location.origin) {
        await c.focus();
        c.postMessage({ type: 'kifaa-open', url });
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
