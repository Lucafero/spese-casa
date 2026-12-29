// Tiene l'app salvata sul telefono, così si apre anche senza rete.
const VERSION = '202612290804';
const CACHE = `spese-casa-${VERSION}`;
const FILES = ['./', 'index.html', `app.js?v=${VERSION}`, 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('spese-casa-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Firebase e font passano diretti
  if (e.request.mode === 'navigate') {
    // Con rete prende la versione nuova, senza rete quella salvata.
    e.respondWith(fetch(e.request).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || caches.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});

self.addEventListener('message', (e) => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
