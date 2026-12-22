// Milchwerk ohne Netz: Diese Datei hält das Spiel im Speicher des Geräts.
// STAND ändert sich mit jeder neuen Fassung (tools/github.mjs setzt ihn), dann holt der Browser alles neu.
const STAND = '0.99.2-5f291e142c';
const CACHE = 'milchwerk-' + STAND;
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('milchwerk-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Das Spiel selbst: zuerst aus dem Netz (immer die neueste Fassung), ohne Netz oder bei sehr langsamem Netz aus dem Speicher.
function page(req) {
  const net = fetch(req);
  const slow = new Promise((ok) => setTimeout(ok, 4000));
  const stored = () => caches.match('./', { cacheName: CACHE });
  return Promise.race([net, slow.then(() => stored().then((r) => r || net))])
    .catch(() => stored().then((r) => r || Response.error()));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
  // Bilder und Manifest: aus dem Speicher, sonst aus dem Netz.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req)));
});
