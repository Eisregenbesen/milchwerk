// Milchwerk ohne Netz: Diese Datei hält das Spiel im Speicher des Geräts.
// STAND ändert sich mit jeder neuen Fassung (tools/github.mjs setzt ihn), dann holt der Browser alles neu.
const STAND = '0.99.12-37da4be628';
const CACHE = 'milchwerk-' + STAND;
// Die Bilderpakete sind groß und ändern sich selten: Sie haben ihren eigenen Speicher und bleiben über neue Fassungen hinweg liegen.
const PAKETE = ["karte3d.pack?v=f5cc27afea","stil3d.pack?v=1b7a32db83"];
const BILDER = 'milchwerk-karte';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => caches.open(BILDER))
    // Reißt ein großes Paket ab, gibt es beim ersten Mal trotzdem schon den Offline-Speicher: Titelbild und Laden gehen auch ohne sie.
    // Wer eine ältere Fassung hat, behält sie, bis die neuen ganz da sind.
    .then((c) => Promise.all(PAKETE.map((p) => c.match(p).then((da) => da || c.add(p).catch((e) => { if (self.registration.active) throw e; })))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('milchwerk-') && k !== CACHE && k !== BILDER).map((k) => caches.delete(k))))
    .then(() => caches.open(BILDER))
    .then((c) => c.keys().then((alle) => Promise.all(alle.filter((r) => !PAKETE.some((p) => r.url.endsWith(p))).map((r) => c.delete(r)))))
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
  // Bilder, Manifest und Bilderpakete: aus dem Speicher, sonst aus dem Netz. Bei den Paketen zählt die Prüfsumme in der Adresse mit.
  const pack = req.url.includes('.pack');
  e.respondWith(caches.match(req, { ignoreSearch: !pack }).then((r) => r || fetch(req).then((n) => {
    // Fehlte ein Paket noch im Speicher, kommt es jetzt hinein (ein Teilstück, Status 206, nicht).
    if (pack && n.status === 200) {
      const kopie = n.clone();
      e.waitUntil(caches.open(BILDER).then((c) => c.put(req, kopie)).catch(() => {}));
    }
    return n;
  })));
});
