// Offline-Speicher der Umzugsseite (alte Adresse). Ersetzt den des Spiels: leert dessen Zwischenspeicher, Spielstände bleiben.
const CACHE = 'traktor-sim-umzug-2';
const DATEIEN = ['./', './index.html', './icons/icon-180.png', './icons/icon-192.png', './vendor/barlow/barlow-latin-500-normal.woff2', './vendor/barlow/barlow-latin-700-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('traktor-sim-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).catch(() => caches.match(r, { ignoreSearch: true }).then(a => a || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
