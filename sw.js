// Offline (PLAN 16.12.2026 „v1.0 Offline“): alle Dateien des Spiels im Gerät zwischenspeichern.
// Netz zuerst (immer die neueste Version), ohne Netz aus dem Zwischenspeicher. Es wird nichts hochgeladen.
const CACHE = 'traktor-sim-2.2';
const DATEIEN = [
  './', './index.html', './version.json', './manifest.webmanifest',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
  './vendor/three/three.module.js', './vendor/three/addons/objects/Sky.js', './vendor/three/addons/geometries/RoundedBoxGeometry.js',
  './vendor/barlow/barlow-latin-500-normal.woff2', './vendor/barlow/barlow-latin-600-normal.woff2', './vendor/barlow/barlow-latin-700-normal.woff2',
  './src/main.js', './src/texte.js', './src/welt.js', './src/traktor.js', './src/gestalten.js', './src/getriebe.js', './src/steuerung.js',
  './src/ton.js', './src/lader.js', './src/auftrag.js', './src/anhaenger.js', './src/spiegel.js', './src/laden.js', './src/speicher.js',
  './src/form.js', './src/aufgaben.js', './src/wirtschaft.js', './src/tiere.js', './src/aussteigen.js', './src/anprobe.js',
  './src/zusammenfassen.js', './src/gebaeude.js', './src/landschaft.js', './src/cockpit.js', './src/motorraum.js', './src/bilder.js', './src/kabine.js', './src/verstecke.js', './src/verkehr.js', './src/karte.js', './src/tipps.js',
  './src/leitung.js', './src/mitspieler.js', './src/zusammen.js', './src/rennen.js', './src/mitnehmen.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('traktor-sim-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(
    fetch(r).then(antwort => {
      if (antwort.ok) { const kopie = antwort.clone(); caches.open(CACHE).then(c => c.put(r, kopie)); }
      return antwort;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(a => a || caches.match('./index.html')))
  );
});
