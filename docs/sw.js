// Milchwerk ohne Netz: Diese Datei hält das Spiel im Speicher des Geräts.
// STAND ändert sich mit jeder neuen Fassung (tools/github.mjs setzt ihn), dann holt der Browser alles neu.
const STAND = '0.99.8-e439942428';
const CACHE = 'milchwerk-' + STAND;
// Das Kartenpaket ist groß und ändert sich selten: Es hat seinen eigenen Speicher und bleibt über neue Fassungen hinweg liegen.
const KARTE = 'karte3d.pack?v=f5cc27afea';
const KARTEN = 'milchwerk-karte';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => caches.open(KARTEN))
    // Reißt das große Paket ab, gibt es beim ersten Mal trotzdem schon den Offline-Speicher: Titelbild und Laden brauchen es nicht.
    // Wer eine ältere Fassung hat, behält sie, bis die neue ganz da ist.
    .then((c) => c.match(KARTE).then((da) => da || c.add(KARTE).catch((e) => { if (self.registration.active) throw e; })))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('milchwerk-') && k !== CACHE && k !== KARTEN).map((k) => caches.delete(k))))
    .then(() => caches.open(KARTEN))
    .then((c) => c.keys().then((alle) => Promise.all(alle.filter((r) => !r.url.endsWith(KARTE)).map((r) => c.delete(r)))))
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
  // Bilder, Manifest und Kartenpaket: aus dem Speicher, sonst aus dem Netz. Beim Paket zählt die Prüfsumme in der Adresse mit.
  const pack = req.url.includes('.pack');
  e.respondWith(caches.match(req, { ignoreSearch: !pack }).then((r) => r || fetch(req).then((n) => {
    // Fehlte das Paket noch im Speicher, kommt es jetzt hinein (ein Teilstück, Status 206, nicht).
    if (pack && n.status === 200) {
      const kopie = n.clone();
      e.waitUntil(caches.open(KARTEN).then((c) => c.put(req, kopie)).catch(() => {}));
    }
    return n;
  })));
});
