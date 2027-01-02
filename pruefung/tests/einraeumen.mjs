// Ton beim Einräumen, Geldfeld und Mülltonne im Spieltag (seit 0.99.55, alles von Eisi gemeldet).
//  ton      Von Hand ins Fach gezogen klingt der alte helle Ton (`sfx.snap`), mit jeder Ware der Kombo eine Stufe höher. Gemessen wird der
//           echte Klang im Browser, nicht nur der Aufruf. Unordentlich abgestellt klingt die tiefste Stufe, umsortiert die siebte.
//           Die Sortierer sind still, eine Lieferung klingt weiter nach Karton.
//  geldfeld Zwischen dem Geldbetrag und dem Pauseknopf schaut nichts Helles hervor (bis 0.99.54 drei halb verdeckte Punkte), in jedem Markt.
//  tonne    Sie ist 20 % größer als ihr Bild, steht ganz in der Lieferzone und stößt an nichts: Helfer, Geräte, gelieferte Ware. Auch am kleinsten Handy.
//   node tests/einraeumen.mjs <port|land>    Bilder nach /tmp/t (Er<p|l>_*.png). Endet mit „ALLES OK“.
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
const [fmt = 'port'] = process.argv.slice(2);
const VP = { port: { width: 412, height: 862 }, land: { width: 862, height: 412 } }[fmt];
const tag = `Er${fmt[0]}`;
mkdirSync('/tmp/t', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'), args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await (await b.newContext({ viewport: VP, deviceScaleFactor: 2 })).newPage();
const errs = [], fails = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 600)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
const S = `window.__game.scene.getScene('Game')`;
const g = (code) => p.evaluate(`(() => { const s = ${S}; ${code} })()`);
await p.addInitScript(() => {
  // Jeder Ton, den das Spiel wirklich startet: Wellenform und Tonhöhe.
  window.__toene = [];
  const neu = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function () {
    const o = neu.call(this), setze = o.frequency.setValueAtTime.bind(o.frequency);
    o.frequency.setValueAtTime = (f, t) => { window.__toene.push([o.type, Math.round(f)]); return setze(f, t); };
    return o;
  };
});
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel&kh', { timeout: 150000 });
const M = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const stand = (o = {}) => ({ v: 3, mode: 'hof', shops: {}, stadt: 3000, know: 15, umgebung: 0,
  kh: { n: { uhr: 2, hanne: 2, regen: 2 }, neu: [], aufgaben: 0, erspielt: 0, benutzt: 0 }, story: { prolog: 'gesehen', later: 0, moments: M, notes: [], cards: [], handover: 0 }, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, music: 0, sound: 0.5, lang: 'de',
  day: 20, stars: 12, seen: 13, taler: 979, upgrades: { regal: 1 }, stock: {}, eventDay: 20, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 2000, level: 6, newSorts: [], tillAt: 0, wishSeen: true, ...o });
const seite = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k, k }; }, o);
const los = async (s) => {
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, s);
  await p.reload();
  await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Menu', 'Map'].includes(s.scene.key)), null, { timeout: 150000 });
  await p.waitForTimeout(400);
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
  for (let k = 0; k < 120; k++) {
    await p.waitForTimeout(250);
    const c = await p.evaluate(`(() => { const s = ${S}; if (!s || !s.sys.isActive()) return null; if (s.running && s.items.length > 2 && s.items.every((i) => i.st === 'pile')) return 'da'; const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
    if (c === 'da') return true;
    if (c) { const q = await seite(c); await p.mouse.click(q.x, q.y); }
  }
  check(false, 'Der Spieltag läuft und Ware liegt bereit');
  return false;
};

// ---------- ton ----------
await los(stand());
// Kein Wagen, keine Kundschaft und nichts wird sauer, während gehört wird.
await g(`s.deliver = () => false; s.age = () => {}; s.spawnOrder = () => {};`);
check(await p.evaluate(async () => { for (let k = 0; k < 40; k++) { window.__music.sfx.click(); if (window.__toene.length) return true; await new Promise((r) => setTimeout(r, 100)); } return false; }), 'Der Ton läuft');
const hz = (m) => Math.round(440 * 2 ** ((m - 69) / 12)), PENTA = [0, 2, 4, 7, 9];
const stufe = (c) => hz(72 + PENTA[c % 5] + 12 * Math.floor(c / 5));
/** Nur die Dreieckstöne des Einräumens zählen: Kasse und Helfer klingen in Sinus. Dumpfe Anschläge wären ein Sinus bei 265 Hz. */
const hoere = async (code) => { const r = await g(`window.__toene.length = 0; ${code}; return window.__toene.slice();`); return { ton: r.filter((t) => t[0] === 'triangle').map((t) => t[1]), dumpf: r.some((t) => t[1] === 265) }; };

// Erst ein echter Zug mit der Maus in ein leeres Fach.
const z = await g(`const i = s.items.find((x) => x.input?.enabled && !x.sour && !x.pack && s.shelves.some((f) => f.product === x.product && !f.items.length)); if (!i) return null;
  const f = s.shelves.find((f) => f.product === i.product); s.items.forEach((o) => { if (o !== i && o.input) o.disableInteractive(); }); s.tweens.killTweensOf(i); i.setAngle(0); i.st = 'pile'; i.restX = i.x; i.restY = i.y; window.__i = i; window.__f = f;
  const q = s.slotPos(f, 0); return { x: i.x, y: i.y, zx: q.x, zy: q.y };`);
check(!!z, 'Ware zum Ziehen da');
if (z) {
  const a = await seite(z), c = await seite({ x: z.zx, y: z.zy });
  await p.mouse.move(a.x, a.y); await p.waitForTimeout(80); await p.mouse.down(); await p.waitForTimeout(60);
  await p.mouse.move(c.x, c.y, { steps: 8 }); await p.waitForTimeout(80);
  await p.evaluate(() => { window.__toene.length = 0; });
  await p.mouse.up();
  await p.waitForFunction(() => window.__f.items.includes(window.__i), null, { timeout: 15000 }).catch(() => {});
  const t = await p.evaluate(() => window.__toene.slice());
  check(t.some(([w, f]) => w === 'triangle' && f === stufe(1)) && !t.some(([, f]) => f === 265), 'Von Hand ins Fach gezogen klingt der helle Ton', t);
}
// Danach Stück für Stück ins selbe Fach: Die Leiter steigt bis Stufe 14 und bleibt dort.
const leiter = [];
for (const c of [2, 3, 4, 7, 9, 10, 14, 15]) {
  const r = await hoere(`const f = window.__f; f.items.slice().forEach((x) => x.destroy()); f.items.length = 0; s.combo = ${c - 1}; s.comboLeft = 9;
    s.spawn(f.product, 20, 300, 600, 300, 600, 0); const i = s.items[s.items.length - 1]; window.__toene.length = 0; s.place(i, f, 0, true)`);
  leiter.push([c, r]);
}
check(leiter.every(([c, r]) => r.ton.includes(stufe(Math.min(c, 14))) && !r.dumpf), 'Mit der Kombo klettert der Ton bis Stufe 14', leiter);
const legen = (life, platz, art) => `const f = window.__f; s.spawn(f.product, ${life}, 300, 600, 300, 600, 0); const i = s.items[s.items.length - 1]; window.__toene.length = 0; s.place(i, f, ${platz}, ${art})`;
await g(`const f = window.__f; f.items.slice().forEach((x) => x.destroy()); f.items.length = 0;`);
await hoere(legen(20, 0, true));
const schief = await hoere(legen(3, 1, true));
check(schief.ton.join() === `${stufe(0)}` && !schief.dumpf, 'Unordentlich abgestellt klingt die tiefste Stufe', schief);
const um = await hoere(`const f = window.__f, i = f.items[1]; f.items.splice(1, 1); i.origin = { shelf: f, index: 1 }; window.__toene.length = 0; s.place(i, f, 0, true)`);
check(um.ton.join() === `${stufe(6)}` && !um.dumpf, 'Ordentlich umsortiert klingt die siebte Stufe', um);
const still = await hoere(legen(30, 2, false));
check(!still.ton.length && !still.dumpf, 'Ein Sortierer räumt ohne diesen Ton ein', still);
const karton = await p.evaluate(() => { window.__toene.length = 0; window.__music.sfx.lieferung(); return window.__toene.map((t) => t[1]); });
check(karton.includes(118) && karton.includes(587) && karton.includes(784), 'Die Lieferung klingt weiter nach Karton mit zwei Tönen', karton);

// ---------- geldfeld ----------
for (const mode of ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof']) {
  if (!await los(stand({ mode, sound: 0 }))) continue;
  const q = await g(`const t = s.talerText, k = s.children.getByName('pause'); return { text: t.x, knopf: k.x - 26, y: s.coin.y };`);
  // Der Streifen vom Ende der Zahl bis knapp auf den Knopf. Der Knopf ist heller als das Feld, seine Kante läuft aber senkrecht durch:
  // Verglichen wird deshalb jede Spalte nur mit sich selbst. Ein Punkt am Rand ist viel heller als der Rest seiner Spalte.
  const a = await seite({ x: q.text + 2, y: q.y - 17 }), e = await seite({ x: q.knopf + 1, y: q.y + 17 });
  const bild = await p.screenshot({ clip: { x: a.x, y: a.y, width: e.x - a.x, height: e.y - a.y } });
  const hell = await p.evaluate(async (d) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const px = x.getImageData(0, 0, c.width, c.height).data; let n = 0, meist = 0;
    for (let u = 0; u < c.width; u++) {
      const s = []; for (let v = 0; v < c.height; v++) { const k = 4 * (v * c.width + u); s.push(.3 * px[k] + .59 * px[k + 1] + .11 * px[k + 2]); }
      const mitte = s.slice().sort((l, r) => l - r)[s.length >> 1]; for (const v of s) { meist = Math.max(meist, v - mitte); if (v > mitte + 35) n++; }
    }
    return { n, von: c.width * c.height, meist: Math.round(meist) };
  }, bild.toString('base64'));
  console.log(`       ${mode}: ${JSON.stringify(hell)}`);
  check(hell.von > 60 && !hell.n, `${mode}: Zwischen Geld und Pauseknopf ist nichts Helles`, { ...hell, ...q });
  if (mode === 'hof') await p.screenshot({ path: `/tmp/t/${tag}_kopf.png` });
}
// ---------- tonne ----------
const klein = { port: { width: 360, height: 640 }, land: { width: 640, height: 360 } }[fmt];
for (const [wo, vp, mode] of [['', VP, 'hof'], ['', VP, 'bahnhof'], [' am kleinsten Handy', klein, 'hof'], [' am kleinsten Handy', klein, 'gross']]) {
  await p.setViewportSize(vp);
  if (!await los(stand({ mode, sound: 0, upgrades: { regal: 1, m_joghurt: 1, m_butter: 1, m_kaese: 1 } }))) continue;
  const r = await g(`const t = s.trashImg, k = t.scaleX;
    // Das sichtbare Bild in seinem Rahmen von 90 × 108: links 3, oben 10, rechts 87, unten 104.
    const q = { x: t.x - 42 * k, y: t.y - 44 * k, r: t.x + 42 * k, b: t.y + 50 * k };
    const box = (o, n) => { const b = o.getBounds(); return { n, x: b.x, y: b.y, r: b.right, b: b.bottom }; };
    const dinge = [...s.kh.knoepfe.flatMap((h) => [box(h.bilder[0], h.id), box(h.marke, h.id + ' Zähler')]), ...s.stations.map((h) => box(h.img, h.def.id))];
    const drauf = dinge.filter((d) => q.x < d.r && q.r > d.x && q.y < d.b && q.b > d.y).map((d) => d.n);
    const ware = []; for (let n = 0; n < 200; n++) { const w = s.freeSpot([]); if (w.x - 38 < q.r - 6 && w.x + 38 > q.x + 6 && w.y + 48 > q.y + 6) ware.push([Math.round(w.x), Math.round(w.y)]); }
    return { k, w: t.displayWidth, h: t.displayHeight, q, drauf, ware: ware.slice(0, 3), geraete: s.stations.length, hoch: s.scale.height, breit: s.scale.width };`);
  check(r.k === 1.2 && r.w === 108, `${mode}${wo}: Die Tonne ist 20 % größer`, r);
  check(r.q.x >= (fmt === 'port' ? 10 : 20) && r.q.b <= r.hoch - (fmt === 'port' ? 72 : 20) && r.geraete > 0 && !r.drauf.length, `${mode}${wo}: Sie steht frei in der Lieferzone`, r);
  check(!r.ware.length, `${mode}${wo}: Gelieferte Ware liegt nicht davor`, r);
  await p.screenshot({ path: `/tmp/t/${tag}_tonne_${mode}_${vp.width}.png` });
}
console.log('errors', errs);
if (errs.length) fails.push('Fehler im Browser');
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
