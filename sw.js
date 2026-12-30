const C = 'planner-38';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'store.js', 'motion.js', 'planner.js', 'manifest.json', 'icons/icon-192.png'].map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('planner-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const net = fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(async r => { if (r.ok) await (await caches.open(C)).put(e.request, r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || net).catch(() => caches.match('./')));
});
self.addEventListener('push', e => {
  let d; try { d = e.data.json(); } catch { d = { t: 'Planner', s: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.t || 'Planner', { body: d.s || '', tag: d.id || undefined, icon: 'icons/icon-192.png' }));
});
self.addEventListener('notificationclick', e => { const id = e.notification.tag; e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l[0] ? (l[0].postMessage(id ? { taak: id } : 'vandaag'), l[0].focus()) : self.clients.openWindow(id ? './#taak-' + encodeURIComponent(id) : './#vandaag'))); });
