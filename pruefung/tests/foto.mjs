// Fotomodus mit Postkarte (Idee 7, seit 0.73), im Browser:
// 1. In der Übersicht der Stadtkarte sitzt der Knopf „Foto“ (seit 0.99.3, vorher auf der Karte). Ein Tipp: Leiste, Knöpfe, Schilder und Blasen verschwinden,
//    auch was erst währenddessen auftaucht. Es bleiben Hinweis, Auslöser, „Fertig“, „+“ und „−“.
// 2. Die Karte lässt sich auch ganz oben ziehen, ein Tipp öffnet kein Blatt.
// 3. Auslöser: Eine Tafel zeigt die Postkarte (Foto ohne Knöpfe, Rahmen, „Grüße aus …!“, Datum, Briefmarke mit Jacki).
//    Im Browser gibt es „Speichern“ (Download), mit Teilen-Weg der App auch „Teilen“ (Bild als Base64, Text mit Link).
// 4. „Noch ein Foto“ führt zurück in den Fotomodus, „Fertig“ zurück zur gewöhnlichen Karte: Alles ist wieder da.
// Mit „handy“ läuft alles in der Schärfe eines A54: Das Foto muss dann die ganze Karte zeigen, nicht nur zwei Drittel (seit 0.99.54).
//   node tests/foto.mjs <port|land> <de|en|es|ru> [handy]     Bilder nach /tmp/t (Fo<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import fs from 'node:fs';
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de', art = ''] = process.argv.slice(2);
const HANDY = art === 'handy';
const MASS = HANDY ? [412, 891] : [720, 1280];
const VP = fmt === 'port' ? { width: MASS[0], height: MASS[1] } : { width: MASS[1], height: MASS[0] };
const tag = `Fo${fmt[0]}_${L}${HANDY ? '_handy' : ''}`;
fs.mkdirSync('/tmp/t', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP, acceptDownloads: true, ...(HANDY ? { deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' } : {}) });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URLT = 'file:///home/user/milchwerk/dist-single/index.html?titel&jacki' + (HANDY ? '&grafik=webgl' : ''); // Ohne echte Grafikkarte zeichnet das Spiel sonst ohne WebGL, dann gibt es keine Handy-Schärfe
await p.goto(URLT);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const seed = (s) => laden(p, KEY, s, { url: URLT, ms: 1500 });
const go = async (key, data) => { await p.evaluate(([k, d]) => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d), [key, data ?? null]); await p.waitForTimeout(2200); };
const st = (de, ...a) => p.evaluate(([de, a]) => window.__album.st(de, ...a), [de, a]);
const M = `window.__game.scene.getScene('Map')`;
const probe = () => p.evaluate(`${M}.photoProbe()`);
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const story = (notes) => ({ prolog: 'gesehen', later: 0, moments: MOMENTS, notes, cards: [], handover: 99 });
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const city = {
  goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'bauernhaus', 'wachhaus'],
  made: { kuhweide: 10 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {},
};
const SAVE = { v: 3, mode: 'markt', shops: { hof: shop({ taler: 3000 }), dorf: shop({ upgrades: {}, taler: 4000 }) }, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: L, ...shop({ taler: 9000 }), story: story(['grundlagen']), city };
const toMap = async () => {
  await go('Map');
  await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND'));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.closeCard?.(false); });
};
await seed(SAVE);
await toMap();
const GW = await p.evaluate(() => window.__game.scale.width);
const GH = await p.evaluate(() => window.__game.scale.height);

// ---------- 1. Knopf „Foto“ und Fotomodus ----------
const q0 = await probe();
check(!q0.on && q0.seen > 3, 'Fotomodus aus, Leiste und Knöpfe sind da', q0);
const fotoKnopf = async () => {
  await p.evaluate(`${M}.openOverview()`); await p.waitForTimeout(700);
  return p.evaluate(`${M}.overviewBtns.find((x) => x.kind === 'foto') || null`);
};
// Den Blick auf den Hofladen, für den Tipp-Versuch später
const hof = await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); const s = m.stopAt(m.src.current()); m.setView(s.x, s.y - 40, 1.2); const a = m.toScreen(s.x, s.y - 20); return a; });
await p.waitForTimeout(300);
const knob = await fotoKnopf();
check(!!knob && knob.x > 0 && knob.x < GW && knob.y > 0 && knob.y < GH, 'Der Knopf „Foto“ sitzt in der Übersicht', knob);
await shot('1_uebersicht');
await tap(knob, 700);
let q = await probe();
check(q.on && q.seen === 0 && q.ui === 5, 'Fotomodus an: Leiste, Knöpfe und Schilder weg, eigene Knöpfe da', q);
// Was erst jetzt auftaucht, bleibt auch versteckt
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); window.__probeRect = m.add.rectangle(100, 300, 60, 60, 0xff0000).setDepth(120); });
await p.waitForTimeout(250);
check((await probe()).seen === 0 && !(await p.evaluate(() => window.__probeRect.visible)), 'Auch Neues (etwa ein Hinweis) bleibt im Fotomodus versteckt');
await shot('2_fotomodus');
// ---------- 2. Ziehen und Tippen ----------
await tap(hof, 500);
check(!(await p.evaluate(`!!${M}.card`)), 'Ein Tipp auf den Hofladen öffnet im Fotomodus kein Blatt');
const v0 = await p.evaluate(`({ ...${M}.view })`);
const a0 = await page({ x: GW / 2, y: 30 });
const a1 = await page({ x: GW / 2 + 140, y: 260 });
await p.mouse.move(a0.x, a0.y);
await p.mouse.down();
for (let k = 1; k <= 8; k++) { await p.mouse.move(a0.x + ((a1.x - a0.x) * k) / 8, a0.y + ((a1.y - a0.y) * k) / 8); await p.waitForTimeout(30); }
await p.waitForTimeout(150);
await p.mouse.up();
await p.waitForTimeout(400);
const v1 = await p.evaluate(`({ ...${M}.view })`);
check(Math.abs(v1.x - v0.x) + Math.abs(v1.y - v0.y) > 30, 'Ziehen ganz oben (wo sonst die Leiste ist) verschiebt die Karte', { v0, v1 });
// Zoom-Knöpfe des Fotomodus
const zs = await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); return m.photo.ui.filter((o) => o.list && o.list.some((c) => c.text === '+' || c.text === '−')).map((o) => ({ x: o.x, y: o.y, t: o.list.find((c) => c.text).text })); });
const plus = zs.find((z) => z.t === '+');
const z0 = (await p.evaluate(`${M}.view.z`));
await tap(plus, 600);
check((await p.evaluate(`${M}.view.z`)) > z0 + 0.05 || z0 > 1.7, 'Mit „+“ zoomt die Karte heran', { z0, z: await p.evaluate(`${M}.view.z`) });

// ---------- 3. Auslöser und Postkarte ----------
const shutter = await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); const s = m.photo.ui.find((o) => o.name === 'ausloeser'); return { x: s.x, y: s.y }; });
// Die echte Fläche ist auf dem Handy feiner als die Spielpunkte, die Phaser unter `canvas.width` sieht. Auf einem langsamen Rechner stellt das
// Spiel sie gröber, auch mitten im Foto: Hier bleibt sie fest, wie auf einem Handy, das mitkommt.
if (HANDY) { await p.evaluate(() => window.__hidpi.set(1.5)); await p.waitForTimeout(400); }
const flaeche = () => p.evaluate(() => ['width', 'height'].map((k) => Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, k).get.call(window.__game.canvas)));
const cv = await flaeche();
await tap(shutter, 100);
await p.waitForFunction(() => window.__foto.isOpen(), null, { timeout: 10000 }).catch(() => 0);
check(await p.evaluate(() => window.__foto.isOpen()), 'Nach dem Auslösen zeigt die Tafel die Postkarte');
await p.waitForTimeout(500);
const last = await p.evaluate(() => ({ ...window.__foto.last }));
const rand = Math.round(Math.min(cv[0], cv[1]) * 0.045) * 2;
check(!HANDY || cv[0] > GW * 1.2, 'In Handy-Schärfe ist die Zeichenfläche feiner als die Spielpunkte', { cv, GW });
check(last.w === cv[0] + rand && last.h > cv[1] && last.h - cv[1] > rand, 'Die Karte ist das ganze Bild mit Rand und Leiste unten', { last, cv });
await p.waitForFunction(() => window.__foto.last.bytes > 0, null, { timeout: 5000 }).catch(() => 0);
last.bytes = await p.evaluate(() => window.__foto.last.bytes);
check(/^milchwerk-postkarte-\d{4}-\d\d-\d\d-\d{4}\.jpg$/.test(last.name) && last.bytes > 20000, 'Dateiname und Größe passen', last);
const img = await p.evaluate(() => { const i = document.querySelector('.mw-postkarte img'); const r = i.getBoundingClientRect(); return { nw: i.naturalWidth, nh: i.naturalHeight, x: r.left, y: r.top, r: r.right, b: r.bottom, h: r.height }; });
check(img.nw === last.w && img.x >= -4 && img.y >= -4 && img.r <= VP.width + 4 && img.b <= VP.height + 4 && img.h > VP.height * 0.3, 'Die Tafel zeigt die Karte ganz und groß genug', img);
// Was ist auf dem Foto? Kein Auslöser, keine Leiste, aber Farbe.
const px = await p.evaluate(([shx, shy, gw, cw, ch]) => {
  const i = document.querySelector('.mw-postkarte img');
  const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(i, 0, 0);
  const pad = Math.round(Math.min(cw, ch) * 0.045);
  const k = cw / gw;
  const at = (x, y) => Array.from(g.getImageData(Math.round(pad + x * k), Math.round(pad + y * k), 1, 1).data).slice(0, 3);
  const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 60;
  // Oberer Streifen, wo sonst die Leiste ist (braun 5b3d2a)
  let brown = 0; let n = 0;
  for (let x = 5; x < gw - 5; x += 9) { n++; if (near(at(x, 30), [0x5b, 0x3d, 0x2a])) brown++; }
  // Bunte Vielfalt im Foto
  const set = new Set();
  for (let y = 0; y < ch / k; y += 23) for (let x = 0; x < gw; x += 23) set.add(at(x, y).map((v) => v >> 4).join(','));
  return { pink: near(at(shx, shy), [0xf0, 0x6c, 0x9b]), brown: brown / n, colors: set.size, corner: Array.from(g.getImageData(4, 4, 1, 1).data).slice(0, 3) };
}, [shutter.x, shutter.y, GW, ...cv]);
check(!px.pink && px.brown < 0.3 && px.colors > 40, 'Auf dem Foto: Karte ohne Auslöser und ohne Leiste', px);
check(px.corner[0] > 230 && px.corner[1] > 230 && px.corner[2] > 210, 'Cremefarbener Rand', px.corner);
fs.writeFileSync(`/tmp/t/${tag}_karte.jpg`, Buffer.from((await p.evaluate(() => document.querySelector('.mw-postkarte img').src)).split(',')[1], 'base64'));
const alt = await p.evaluate(() => document.querySelector('.mw-postkarte img').alt);
check(alt === (await st('Viele Grüße aus meiner Stadt!')), 'Ohne Stadtnamen grüßt die Karte aus „meiner Stadt“', alt);
const btns = await p.evaluate(() => [...document.querySelectorAll('.mw-postkarte button')].map((x) => x.textContent));
const want = await Promise.all(['Speichern', 'Noch ein Foto', 'Fertig'].map((x) => st(x)));
check(want.every((w) => btns.includes(w)) && !btns.includes(await st('Teilen')), 'Im Browser: Speichern, Noch ein Foto, Fertig (ohne Teilen-Weg kein Teilen)', btns);
await shot('3_postkarte');
// Wird das Fenster kleiner, liegt die Tafel gleich wieder in der Mitte (Phaser ändert seine Größe erst ein Bild später)
const mittig = () => p.evaluate(() => { const q = document.querySelector('.mw-postkarte > div').getBoundingClientRect(); return [(q.left + q.right) / 2 - innerWidth / 2, (q.top + q.bottom) / 2 - innerHeight / 2, q.width / innerWidth].map((v) => Math.round(v * 100) / 100); });
await p.setViewportSize({ width: Math.round(VP.width * 0.7), height: Math.round(VP.height * 0.7) });
await p.waitForTimeout(700);
const lage = await mittig();
check(Math.abs(lage[0]) < 3 && Math.abs(lage[1]) < 3 && lage[2] <= 1, 'Nach einer neuen Fenstergröße liegt die Postkarte wieder in der Mitte', lage);
await p.setViewportSize(VP);
await p.waitForTimeout(700);
// Speichern = Download
const dl = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
await p.evaluate((t) => [...document.querySelectorAll('.mw-postkarte button')].find((x) => x.textContent === t).click(), want[0]);
const d = await dl;
check(!!d && d.suggestedFilename() === last.name, 'Speichern lädt die Karte als Bild herunter', d ? d.suggestedFilename() : null);
await p.waitForTimeout(300);
check((await p.evaluate(() => window.__foto.last.how)) === 'link', 'Die Tafel merkt sich: heruntergeladen');
// Noch ein Foto
await p.evaluate((t) => [...document.querySelectorAll('.mw-postkarte button')].find((x) => x.textContent === t).click(), want[1]);
await p.waitForTimeout(400);
q = await probe();
check(!(await p.evaluate(() => window.__foto.isOpen())) && q.on && !q.shooting && q.seen === 0, '„Noch ein Foto“: zurück im Fotomodus', q);
// ---------- 4. Fertig ----------
const done = await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); const s = m.photo.ui.find((o) => o.name === 'foto-fertig'); return { x: s.x, y: s.y }; });
await tap(done, 600);
q = await probe();
const hudOk = await p.evaluate(`${M}.kasseText.visible && !${M}.card`);
check(!q.on && q.seen >= Math.min(q0.seen, 4) && hudOk, '„Fertig“: Leiste, Knöpfe und Schilder sind wieder da', { q, q0, hudOk });
await p.evaluate(() => window.__probeRect.destroy());
// Ein Tipp öffnet wieder etwas (Hofladen)
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); const s = m.stopAt(m.src.current()); m.setView(s.x, s.y - 40, 1.2); });
await p.waitForTimeout(300);
await shot('4_zurueck');
// Zweite Runde: Fertig in der Tafel beendet auch den Fotomodus
await p.evaluate(`${M}.enterPhoto()`);
await p.waitForTimeout(300);
await p.evaluate(`${M}.shoot()`);
await p.waitForFunction(() => window.__foto.isOpen(), null, { timeout: 10000 }).catch(() => 0);
await p.evaluate((t) => [...document.querySelectorAll('.mw-postkarte button')].find((x) => x.textContent === t).click(), want[2]);
await p.waitForTimeout(400);
check(!(await probe()).on && !(await p.evaluate(() => window.__foto.isOpen())), '„Fertig“ in der Tafel: Fotomodus aus');

// ---------- 5. Teilen wie in der App ----------
await p.addInitScript(() => { window.__mwShareFile = async (d) => { window.__shared = { name: d.name, len: d.base64.length, title: d.title, text: d.text, head: d.base64.slice(0, 8) }; }; });
await p.goto(URLT);
await p.waitForTimeout(1200);
await p.evaluate(() => { window.__save().city.name = 'Milchhausen'; });
await toMap();
await p.evaluate(`${M}.enterPhoto()`);
await p.waitForTimeout(300);
await p.evaluate(`${M}.shoot()`);
await p.waitForFunction(() => window.__foto.isOpen(), null, { timeout: 10000 }).catch(() => 0);
const btns2 = await p.evaluate(() => [...document.querySelectorAll('.mw-postkarte button')].map((x) => x.textContent));
const shareT = await st('Teilen');
check(btns2.includes(shareT), 'Mit Teilen-Weg der App gibt es „Teilen“', btns2);
await p.evaluate((t) => [...document.querySelectorAll('.mw-postkarte button')].find((x) => x.textContent === t).click(), shareT);
await p.waitForFunction(() => !!window.__shared, null, { timeout: 8000 }).catch(() => 0);
const sh = await p.evaluate(() => window.__shared);
const town = await p.evaluate(() => window.__town.city?.city.name);
check(!!sh && sh.head.startsWith('/9j/') && sh.len > 20000 && /\.jpg$/.test(sh.name), 'Teilen gibt der App das Bild (JPEG, Base64)', sh && { ...sh, text: undefined });
check(town === 'Milchhausen' && !!sh && sh.text.includes('https://eisregenbesen.github.io/milchwerk/') && sh.text.startsWith(await st('Grüße aus {0}!', town)) && sh.title === (await st('Grüße aus {0}!', town)), 'Der Text dazu grüßt aus der Stadt und nennt den Link zur Web-App', { town, text: sh?.text, title: sh?.title });
fs.writeFileSync(`/tmp/t/${tag}_karte2.jpg`, Buffer.from((await p.evaluate(() => document.querySelector('.mw-postkarte img').src)).split(',')[1], 'base64'));
await p.waitForTimeout(300);
check((await p.evaluate(() => window.__foto.last.how)) === 'geteilt', 'Die Tafel merkt sich: geteilt');
await shot('5_geteilt');
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
check(!(await p.evaluate(() => window.__foto.isOpen())) && (await probe()).on, 'Escape schließt die Tafel, zurück im Fotomodus');
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
check(!(await probe()).on, 'Escape beendet den Fotomodus');

// ---------- Zum Schluss ----------
const miss = await p.evaluate(() => [...window.__i18n.missing]);
check(miss.length === 0, 'Keine fehlenden Übersetzungen', miss);
check((await p.evaluate(() => window.__i18n.checkTable())).length === 0, 'Übersetzungstabellen vollständig');
check(errs.length === 0, 'Keine Fehler im Browser', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
