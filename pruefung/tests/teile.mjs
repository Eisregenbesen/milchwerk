// Teile des Titelbilds als große Bilder (0.91), im Browser:
//   node tests/teile.mjs          Endet mit „ALLES OK“. (URL=… für eine andere Fassung)
// Das Werkzeug `milchwerk-app/tools/logo-teile.mjs` holt sich über `window.__teile` Jackis Kopf, Jacki, die Sonne, die Wolke und das
// Wortbild in beliebiger Feinheit; daraus setzt `milchwerk-app/tools/icons.mjs` App-Symbol, Startbild, Feature-Grafik und die Symbole der
// Web-App zusammen. Geprüft wird:
// 1. Alle fünf Teile sind da und kommen als PNG in der Größe Maß × Feinheit (bei 1 und bei 2), mit durchsichtigen Ecken und Inhalt, der
//    den Rand nirgends berührt (sonst sähe die Wolke unten und die Sonne an den Strahlen abgeschnitten aus).
// 2. Doppelte Feinheit heißt doppelte Größe und denselben Inhaltsrahmen (bis auf einen Bildpunkt).
// 3. Jacki mit und ohne Blinzeln sind zwei verschiedene Bilder, der Kopf hat helle Fläche (Fell), die Sonne gelbe Fläche, das Wortbild
//    dunkelblauen Rand und helle Buchstaben.
// 4. Nichts bleibt liegen: Die Bildablage hat nach den Aufrufen dieselben Schlüssel (außer dem Wortbild in der neuen Feinheit, das
//    wie im Spiel einmal gebacken stehen bleibt), und das Menü läuft ohne Fehler weiter.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const BASE = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const save = { v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, music: 0, sound: 0, lang: 'de', day: 6, stars: 12, seen: 13, taler: 300, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, story: { prolog: 'gesehen', later: 0, moments: [], notes: [], cards: [], handover: 0 } };

await p.goto(BASE + '?titel');
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, save);
await p.goto(BASE + '?titel');
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Menu') && window.__teile, null, { timeout: 15000 }).catch(() => console.log('MENU ODER __teile NICHT GEFUNDEN'));
await p.waitForTimeout(1500);

const hat = await p.evaluate(() => { const t = window.__teile; return t ? { namen: ['kopf', 'jacki', 'sonne', 'wolke', 'wortbild'].filter((n) => typeof t[n] === 'function'), mass: t.teile } : null; });
check(!!hat && hat.namen.length === 5, 'window.__teile hat alle fünf Teile', hat && hat.namen);
const MASS = hat ? hat.mass : {};

/** Malt ein Teil bei Feinheit k und misst das Bild: Größe, Ecken, Inhaltsrahmen (Alpha > 8), Farben. */
const messe = (name, arg) => p.evaluate(async ([n, a]) => {
  const t = window.__teile;
  const keysVor = window.__game.scene.getScenes(true)[0].textures.getTextureKeys().length;
  const url = n === 'jacki' ? t.jacki(a[0], a[1]) : t[n](a[0]);
  const im = new Image(); im.src = url; await im.decode();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const W = im.width; const H = im.height; const d = x.getImageData(0, 0, W, H).data;
  let x0 = W; let x1 = -1; let y0 = H; let y1 = -1; let n1 = 0; let hell = 0; let gelb = 0; let navy = 0;
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const i = (yy * W + xx) * 4; if (d[i + 3] <= 8) continue;
    n1++; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
    if (d[i + 3] > 200) { const r = d[i]; const g = d[i + 1]; const bl = d[i + 2]; if (r > 235 && g > 235 && bl > 225) hell++; if (r > 230 && g > 170 && g < 235 && bl < 110) gelb++; if (r < 90 && bl > 70 && bl < 150) navy++; }
  }
  const ecke = (xx, yy) => d[(yy * W + xx) * 4 + 3];
  return { url: url.slice(0, 22), W, H, bbox: [x0, y0, x1, y1], n: n1, hell, gelb, navy, ecken: [ecke(0, 0), ecke(W - 1, 0), ecke(0, H - 1), ecke(W - 1, H - 1)], key: keysVor, hash: url.length + ':' + url.slice(-48) };
}, [name, arg]);

// Im Titelbild entsteht schon der Spieltag (seit 0.99.15, `src/vorab.ts`): Erst wenn das fertig ist, zählt, was die Teile selbst ablegen.
await p.waitForFunction(() => !window.__vorab?.offen(), null, { timeout: 120000 });
const keysVorher = await p.evaluate(() => window.__game.scene.getScenes(true)[0].textures.getTextureKeys().slice().sort());
const teile = {};
for (const n of ['kopf', 'jacki', 'sonne', 'wolke']) {
  const m1 = MASS[n]; if (!m1) { check(false, `Maß für ${n} da`); continue; }
  const a = await messe(n, [1]); const z = await messe(n, [2]);
  teile[n] = { a, z };
  check(a.url === 'data:image/png;base64,' || a.url.startsWith('data:image/png'), `${n}: PNG als Daten-Adresse`, a.url);
  check(a.W === Math.ceil(m1.w) && a.H === Math.ceil(m1.h), `${n}: Größe bei Feinheit 1 ist ${m1.w} × ${m1.h}`, [a.W, a.H]);
  check(z.W === Math.ceil(m1.w * 2) && z.H === Math.ceil(m1.h * 2), `${n}: Größe bei Feinheit 2 ist doppelt so groß`, [z.W, z.H]);
  check(a.ecken.every((v) => v === 0) && z.ecken.every((v) => v === 0), `${n}: Ecken sind durchsichtig`, [a.ecken, z.ecken]);
  const frei = (m) => m.bbox[0] > 0 && m.bbox[1] > 0 && m.bbox[2] < m.W - 1 && m.bbox[3] < m.H - 1;
  check(frei(a) && frei(z), `${n}: Inhalt berührt den Rand nicht (nichts abgeschnitten)`, [a.bbox, z.bbox]);
  const dx = Math.abs(z.bbox[0] - a.bbox[0] * 2); const dy = Math.abs(z.bbox[1] - a.bbox[1] * 2);
  const dx2 = Math.abs(z.bbox[2] - a.bbox[2] * 2); const dy2 = Math.abs(z.bbox[3] - a.bbox[3] * 2);
  check(Math.max(dx, dy, dx2, dy2) <= 3, `${n}: bei doppelter Feinheit derselbe Inhaltsrahmen (bis auf wenige Punkte)`, { a: a.bbox, z: z.bbox });
}
if (teile.kopf) check(teile.kopf.z.hell > 4000, 'Kopf: helle Fellfläche da', teile.kopf.z.hell);
if (teile.sonne) check(teile.sonne.z.gelb > 3000, 'Sonne: gelbe Scheibe da', teile.sonne.z.gelb);
if (teile.jacki) {
  const bl = await messe('jacki', [1, true]);
  check(bl.hash !== teile.jacki.a.hash, 'Jacki blinzelnd ist ein anderes Bild als Jacki mit offenen Augen', [bl.hash, teile.jacki.a.hash]);
  check(bl.W === teile.jacki.a.W && bl.H === teile.jacki.a.H, 'Jacki blinzelnd hat dieselbe Größe');
  const f = MASS.jacki && MASS.jacki.foot;
  check(!!f && f.x > 0 && f.x < MASS.jacki.w && f.y > 0 && f.y < MASS.jacki.h, 'Jacki: Fußpunkt liegt im Bild', f);
  check(!!f && teile.jacki.a.bbox[3] >= f.y - 4 && teile.jacki.a.bbox[3] <= f.y + 6, 'Jacki: Hufe enden am Fußpunkt (Inhalt unten bei Fußpunkt)', [teile.jacki.a.bbox, f]);
}

// Wortbild: Feinheit 1 und 3 (die Werkzeuge nehmen 3), 700 × 250 Punkte
const w1 = await messe('wortbild', [1]); const w3 = await messe('wortbild', [3]);
check(w1.W === MASS.wortbild.w && w1.H === MASS.wortbild.h, `wortbild: Größe bei Feinheit 1 ist ${MASS.wortbild.w} × ${MASS.wortbild.h}`, [w1.W, w1.H]);
check(w3.W === MASS.wortbild.w * 3 && w3.H === MASS.wortbild.h * 3, 'wortbild: Größe bei Feinheit 3 ist dreimal so groß', [w3.W, w3.H]);
check(w3.ecken.every((v) => v === 0), 'wortbild: Ecken sind durchsichtig', w3.ecken);
check(w3.bbox[0] > 0 && w3.bbox[1] > 0 && w3.bbox[2] < w3.W - 1 && w3.bbox[3] < w3.H - 1, 'wortbild: Inhalt berührt den Rand nicht', w3.bbox);
check(w3.hell > 20000, 'wortbild: helle Buchstaben', w3.hell);
check(w3.navy > 10000, 'wortbild: dunkelblauer Rand', w3.navy);

// Nichts bleibt liegen
const keysNachher = await p.evaluate(() => window.__game.scene.getScenes(true)[0].textures.getTextureKeys().slice().sort());
const neu = keysNachher.filter((k) => !keysVorher.includes(k));
const weg = keysVorher.filter((k) => !keysNachher.includes(k));
check(weg.length === 0, 'keine Bilder aus der Ablage verschwunden', weg);
check(neu.every((k) => /^wortbild@/.test(k)), 'neu in der Ablage nur das Wortbild in der neuen Feinheit', neu);
await p.waitForTimeout(500);
check(await p.evaluate(() => window.__game.scene.isActive('Menu')), 'das Menü läuft weiter');
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}\n${fails.join('\n')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
