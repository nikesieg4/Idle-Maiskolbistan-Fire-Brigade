/* Dienst-Arbeiter: Spiel läuft auch ohne Netz, Updates kommen im Hintergrund.
   LAGER wird beim Veröffentlichen hochgezählt (siehe .github/workflows/pages.yml). */
const LAGER = 'ifb-1';
const DATEIEN = [
  './', './index.html', './manifest.webmanifest', './version.json',
  './css/spiel.css',
  './fonts/Cinzel-700.ttf',
  './bilder/wappen.svg', './bilder/wappen-negativ.svg', './bilder/flagge.svg',
  './js/main.js', './js/spiel.js', './js/daten.js', './js/szene.js',
  './js/bauteile.js', './js/fahrzeuge3d.js', './js/ui.js', './js/speichern.js',
  './js/update.js', './js/klang.js', './js/vendor/three.module.min.js',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(LAGER).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys().then((namen) => Promise.all(namen.filter((n) => n !== LAGER).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (ev) => {
  if (ev.data && ev.data.art === 'uebernehmen') self.skipWaiting();
});

self.addEventListener('fetch', (ev) => {
  const u = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || u.origin !== location.origin) return;
  // version.json immer frisch
  if (u.pathname.endsWith('/version.json')) {
    ev.respondWith(fetch(ev.request).catch(() => caches.match(ev.request)));
    return;
  }
  ev.respondWith(
    caches.match(ev.request).then((treffer) => {
      const netz = fetch(ev.request).then((antwort) => {
        if (antwort && antwort.ok) caches.open(LAGER).then((c) => c.put(ev.request, antwort.clone()));
        return antwort;
      }).catch(() => treffer);
      return treffer || netz;
    }),
  );
});
