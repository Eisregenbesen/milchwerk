// Milchwerk ohne Netz: Diese Datei hält das Spiel im Speicher des Geräts.
// STAND ändert sich mit jeder neuen Fassung (tools/github.mjs setzt ihn), dann holt der Browser alles neu.
const STAND = '0.99.55-74015d4d25';
const CACHE = 'milchwerk-' + STAND;
// Bilder und Musik sind groß und ändern sich selten: Sie haben ihren eigenen Speicher und bleiben über neue Fassungen hinweg liegen.
const PAKETE = ["karte3d.pack?v=7469d825b4","stil3d.pack?v=3856197bb5"];
// Die ersten zwei Lieder (Karte und Laden in der voreingestellten Art) kommen gleich nach den Bildern, die übrigen, wenn das Spiel sie lädt.
// Hat eine neue Fassung ein Lied geändert, das schon da war, kommt es auch gleich mit.
const MUSIK = ["musik-gemuetlich_karte.pack?v=0e5634450f","musik-gemuetlich.pack?v=c546c0080c","musik-gemuetlich_laden.pack?v=8ded8fda62","musik-gemuetlich_wache.pack?v=b706ea5117","musik-techno.pack?v=63929692eb","musik-techno_karte.pack?v=4942038ae4","musik-techno_laden.pack?v=694e37f980","musik-techno_wache.pack?v=43c8d2cf5d"];
const BILDER = 'milchwerk-karte';
/** So lange (ms) wartet der Offline-Speicher höchstens auf die Musik, bevor er loslegt. */
const GEDULD = 60000;
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

async function lied(c, adresse, immer) {
  if (await c.match(adresse)) return;
  if (immer || await c.match(adresse, { ignoreSearch: true })) await c.add(adresse).catch(() => {});
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => caches.open(BILDER))
    // Reißt ein großes Paket ab, gibt es beim ersten Mal trotzdem schon den Offline-Speicher: Titelbild und Laden gehen auch ohne sie.
    // Wer eine ältere Fassung hat, behält sie, bis die neuen ganz da sind.
    .then((c) => Promise.all(PAKETE.map((p) => c.match(p).then((da) => da || c.add(p).catch((e) => { if (self.registration.active) throw e; }))))
      // Ohne Musik geht es zur Not auch: Sie kommt dann in den Speicher, sobald das Spiel sie lädt.
      .then(() => Promise.race([Promise.all(MUSIK.map((m, i) => lied(c, m, i < 2))), new Promise((ok) => setTimeout(ok, GEDULD))])))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('milchwerk-') && k !== CACHE && k !== BILDER).map((k) => caches.delete(k))))
    .then(() => caches.open(BILDER))
    .then((c) => c.keys().then((alle) => Promise.all(alle.filter((r) => ![...PAKETE, ...MUSIK].some((p) => r.url.endsWith(p))).map((r) => c.delete(r)))))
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
  // Bilder, Manifest und Pakete: aus dem Speicher, sonst aus dem Netz. Bei den Paketen zählt die Prüfsumme in der Adresse mit.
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
