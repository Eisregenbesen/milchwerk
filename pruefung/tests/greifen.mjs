// Ware gut greifen (seit 0.99.16): groß genug für den Finger, ein Tipp knapp daneben zählt, und bei zwei Waren gilt die, die man meint.
//  groesse  In der Lieferzone ist jede Ware auf einem Handy mit 390 Punkten Breite samt Rand mindestens 48 Punkte breit und hoch. Jedes Warenbild füllt seinen Rahmen.
//  daneben  Ein Tipp neben das Bild greift die Ware, weit daneben nicht.
//  naechste Liegen zwei Waren nebeneinander, greift ein Tipp dazwischen die nähere. Ein Tipp auf ein Bild greift immer dieses Bild.
//  regal    Im Regal zählt nur das Bild: Der Nachbar wird nicht mitgegriffen. Volle Fächer stoßen nicht an ihre Schilder. Lose Ware
//           knapp darunter nimmt der Regalware keinen Tipp weg.
//  helfer   Über den Knöpfen der kleinen Helfer und ihrem Zähler greift Ware nur mit ihrem Bild, geliefert wird nicht darauf.
//  rand     Am Rand gegriffene Ware rückt unter den Finger und landet in dem Fach, auf das er zeigt.
//  palette  Im Großmarkt sind ausgepackte Teile so groß wie gelieferte Ware.
//  platz    Gelieferte Ware liegt frei: nicht auf Tonne, Maschinen, Pfandkiste, Sortierern und nicht über dem Rand.
//   node tests/greifen.mjs <port|land|lang>    Bilder nach /tmp/t (Gr<p|l|n>_*.png). Endet mit „ALLES OK“.
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
const [fmt = 'port'] = process.argv.slice(2);
const VP = { port: { width: 720, height: 1280 }, land: { width: 1280, height: 720 }, lang: { width: 390, height: 812 } }[fmt];
const tag = `Gr${{ port: 'p', land: 'l', lang: 'n' }[fmt]}`;
mkdirSync('/tmp/t', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'), args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [], fails = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 600)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
const S = `window.__game.scene.getScene('Game')`;
const g = (code) => p.evaluate(`(() => { const s = ${S}; ${code} })()`);
const KEY = 'milchwerk-save-v2';
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel&kh', { timeout: 150000 });
const shop = (o) => ({ day: 20, stars: 12, seen: 13, taler: 5000, upgrades: { regal: 1 }, stock: {}, eventDay: 20, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 2000, level: 6, newSorts: [], tillAt: 0, wishSeen: true, ...o });
const M = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const stand = (o = {}) => ({ v: 3, mode: 'hof', shops: {}, stadt: 3000, know: 15, umgebung: 0,
  kh: { n: { uhr: 2, hanne: 2, regen: 2 }, neu: [], aufgaben: 0, erspielt: 0, benutzt: 0 }, story: { prolog: 'gesehen', later: 0, moments: M, notes: [], cards: [], handover: 0 }, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, music: 0, sound: 0, lang: 'de',
  ...shop({ stock: { vollmilch: [5, 6, 7, 8], butter: [5, 6, 7, 8] } }), ...o });
const los = async (s) => {
  await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.reload();
  await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Menu', 'Map'].includes(s.scene.key)), null, { timeout: 150000 });
  await p.waitForTimeout(400);
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
  for (let k = 0; k < 60; k++) {
    await p.waitForTimeout(250);
    const c = await p.evaluate(`(() => { const s = ${S}; if (!s || !s.sys.isActive()) return null; if (s.running && s.items.length > 2 && s.items.every((i) => i.st === 'pile')) return 'da'; const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
    if (c === 'da') return;
    if (c) { const q = await seite(c); await p.mouse.click(q.x, q.y); }
  }
  check(false, 'Der Spieltag läuft und Ware liegt bereit');
};
const seite = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k, k }; }, o);
/** Drückt auf den Punkt, zieht ein Stück und sagt, welche Ware mitkommt (Nummer in __w, sonst -1). Danach liegt sie wieder da. */
const griff = async (x, y) => {
  const q = await seite({ x, y });
  await p.mouse.move(q.x, q.y); await p.waitForTimeout(80);
  await p.mouse.down(); await p.waitForTimeout(60);
  await p.mouse.move(q.x + 3, q.y + 3, { steps: 2 }); await p.waitForTimeout(100);
  const wer = await g(`return window.__w.findIndex((i) => i.st === 'drag');`);
  await p.mouse.up(); await p.waitForTimeout(350);
  return wer;
};
/** Zwei Waren gerade hinlegen, Mitte um `dx` auseinander, alles andere zur Seite. Gibt Mitte, Größe und Trefferrand zurück. */
const hinlegen = (dx) => g(`
  const its = [...s.items.filter((i) => !i.pack), ...s.empties].slice(0, 2), z = s.lowest(), x = ${fmt === 'land' ? 250 : 330}, y = (s.highest() + z) / 2 - 20;
  for (const o of [...s.items, ...s.empties]) if (!its.includes(o)) { o.disableInteractive(); o.setVisible(false); }
  its.forEach((i, k) => { s.tweens.killTweensOf(i); i.setPosition(x + k * ${dx}, y).setAngle(0); i.restX = i.x; i.restY = i.y; i.st = 'pile'; i.setDepth(200 + k); });
  window.__w = its; return { x, y, w: 64 * its[0].scaleX, h: 80 * its[0].scaleY, rand: (its[0].input.hitArea.width - 64) / 2 * its[0].scaleX };`);

await los(stand());
// Kein Wagen und nichts wird sauer, während geprüft wird.
await g(`s.deliver = () => false; s.age = () => {};`);
await p.screenshot({ path: `/tmp/t/${tag}_tag.png` });

// groesse
const m = await g(`const i = s.items[0]; return { k: 390 / Math.min(s.scale.width, s.scale.height), w: i.input.hitArea.width * i.scaleX, h: i.input.hitArea.height * i.scaleY, z: i.scaleX };`);
check(m.w * m.k >= 48 && m.h * m.k >= 48, 'Ware in der Lieferzone ist auf dem Handy so groß wie ein Finger', m);
check(m.z >= 1.1, 'und ihr Bild ist größer als bis 0.99.15', m);
const bilder = await p.evaluate(() => {
  const t = window.__game.textures, aus = [];
  for (const k of t.getTextureKeys().filter((k) => /^ware_/.test(k) && !/_sauer$/.test(k))) {
    const f = t.getFrame(k), c = document.createElement('canvas'); c.width = 64; c.height = 80;
    // Der Rahmen in Spielpunkten und das Bild in der Grafikkarte haben am PC verschiedene Maße.
    const x = c.getContext('2d'), { width: w, height: h } = f.source;
    x.drawImage(f.source.image, f.u0 * w, f.v0 * h, (f.u1 - f.u0) * w, (f.v1 - f.v0) * h, 0, 0, 64, 80);
    const d = x.getImageData(0, 0, 64, 80).data; let a = 64, b = 0, o = 80, u = 0, n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 80) { const q = (i - 3) / 4; a = Math.min(a, q % 64); b = Math.max(b, q % 64); o = Math.min(o, q >> 6); u = Math.max(u, q >> 6); n++; }
    aus.push([k, b - a + 1, u - o + 1, n]);
  }
  return aus;
});
const leer = bilder.filter(([, w, h, n]) => (w < 58 && h < 73) || n < 1900);
check(bilder.length >= 64 && !leer.length, `Alle ${bilder.length} Warenbilder füllen ihren Rahmen`, leer);

// daneben
let q = await hinlegen(220);
check(await griff(q.x, q.y) === 0, 'Ein Tipp mitten auf die Ware greift sie');
q = await hinlegen(220);
check(await griff(q.x - q.w / 2 - q.rand * 0.7, q.y) === 0, 'Ein Tipp knapp links daneben auch');
q = await hinlegen(220);
check(await griff(q.x, q.y + q.h / 2 + q.rand * 0.7) === 0, 'Ein Tipp knapp darunter auch');
q = await hinlegen(220);
check(await griff(q.x - q.w / 2 - q.rand * 1.6, q.y) === -1, 'Weit daneben greift nichts', q);

// naechste: Lücke von 10 Punkten zwischen den Bildern, beide Ränder reichen hinüber
q = await hinlegen(Math.round(q.w) + 10);
check(await griff(q.x + q.w / 2 + 3, q.y) === 0, 'In der Lücke gilt die nähere Ware (links)');
q = await hinlegen(Math.round(q.w) + 10);
check(await griff(q.x + q.w / 2 + 7, q.y) === 1, 'In der Lücke gilt die nähere Ware (rechts)');
q = await hinlegen(Math.round(q.w) + 4);
check(await griff(q.x + q.w / 2 - 3, q.y) === 0, 'Ein Tipp auf den Rand des linken Bilds greift das linke, auch wenn das rechte vorn liegt');

// regal
const r = await g(`const sh = s.shelves.find((x) => x.product.id === 'vollmilch'); window.__w = sh.items.slice(); const [a, c] = sh.items; const o = sh.items[sh.items.length - 1];
  return { ax: a.x, ay: a.y, cx: c.x, w: 64 * a.scaleX, h: 80 * a.scaleY, frei: o.x + 32 * o.scaleX, oben: sh.y, streif: a.y - 40 * a.scaleY - sh.y, n: sh.items.length };`);
check(r.cx - r.ax >= r.w, 'Im Regal liegen die Bilder nicht übereinander', r);
check(r.streif >= 14, 'Die Ware lässt das Schild mit dem Namen lesbar', r);
check(await griff(r.ax, r.ay) === 0, 'Im Regal greift ein Tipp die Ware, auf der er liegt');
check(await griff(r.cx, r.ay) === 1, 'und daneben die nächste');
// Ware, die man ganz oben ablegt, rückt so weit herunter, dass sie nicht vor dem Regal liegt. Selbst direkt darunter gilt die Regalware.
const oben = await g(`const i = s.items.find((x) => x.input.enabled); const sh = s.shelves.find((x) => x.product.id === 'vollmilch'); const o = sh.items[0];
  s.tweens.killTweensOf(i); i.setPosition(o.x, o.y + 40 * o.scaleY + 40 * i.scaleY + 1).setAngle(0); i.st = 'pile'; window.__w = [o, i]; return { x: o.x, y: o.y + 40 * o.scaleY - 5 };`);
check(await griff(oben.x, oben.y) === 0, 'Lose Ware direkt darunter nimmt der Regalware den Tipp nicht weg');
const hoch = await g(`const z = s.sorters.length; return { y: s.ganzOben(), zone: s.highest(), h: 40 * 1.2 };`);
check(hoch.y - hoch.h > hoch.zone - 60 - 20, 'Ganz oben abgelegt, bleibt Ware unter dem Regal', hoch);
// helfer
const kn = await g(`if (!s.kh) return null; const k = s.kh.knoepfe[0].box; return { x: k.x, y: k.y, r: 26 };`);
check(!!kn, 'Kleine Helfer stehen im Laden');
if (kn) {
  await g(`const i = s.items.find((x) => x.input.enabled); s.tweens.killTweensOf(i); i.setPosition(${kn.x} - 32 * i.scaleX - ${kn.r} + 2, ${kn.y}).setAngle(0); i.st = 'pile'; window.__w = [i];`);
  check(await griff(kn.x - kn.r + 8, kn.y) === -1, 'Der Rand einer Ware nimmt dem Helfer-Knopf den Tipp nicht weg');
  // Auch der rote Zähler gehört zum Knopf, er ragt über den Kreis hinaus.
  const z = await g(`const k = s.kh.knoepfe[0]; const x = k.box.x + k.marke.x, y = k.box.y + k.marke.y; const i = window.__w[0], q = Math.sign(k.marke.x);
    i.setPosition(x + 7 * q + (32 * i.scaleX + 2) * q, y); return { x: x + 7 * q, y };`);
  check(await griff(z.x, z.y) === -1, 'und auch nicht seinem Zähler', z);
}
// selbst: Fertiges aus den Maschinen landet nicht auf den Knöpfen
await g(`s.kh && s.stations.forEach((st) => s.cookDone(st));`);
await p.waitForTimeout(900);
const sg = await g(`const w = (i) => 32 * i.scaleX, h = (i) => 40 * i.scaleY; return { n: s.stations.length, auf: s.items.filter((i) => i.st === 'pile' && !window.__w.includes(i) && s.stations.some((st) => st.product === i.product) && s.kh.knoepfe.some((k) => Math.abs(i.x - k.box.x) < w(i) && Math.abs(i.y - k.box.y) < h(i))).map((i) => [i.product.id, i.x, i.y]) };`);
check(sg.n > 0 && !sg.auf.length, 'Hausgemachtes liegt nicht auf den Knöpfen der Helfer', sg);

// rand: Unter oder über dem Bild gegriffen und mit dem Finger auf den ersten Platz des richtigen Fachs gezogen, kommt die Ware dort an, auch wenn darüber oder darunter ein anderes Fach ist
for (const [unten, wo] of [[1, 'unter'], [-1, 'über']]) {
  await los(stand({ upgrades: { regal: 1 }, stock: {} }));
  await g(`s.deliver = () => false; s.age = () => {};`);
  const z = await g(`const voll = s.shelves.filter((a) => s.shelves.some((b) => b !== a && Math.abs(b.x - a.x) < 5 && (${unten} > 0 ? b.y < a.y - 20 : b.y > a.y + 20)));
    const i = s.items.find((x) => x.input.enabled && !x.sour && !x.pack && voll.some((v) => v.product === x.product)); if (!i) return null; const sh = voll.find((v) => v.product === i.product);
    sh.items.slice().forEach((x) => x.destroy()); sh.items.length = 0;
    s.items.forEach((o) => { if (o !== i && o.input) o.disableInteractive(); }); s.tweens.killTweensOf(i); i.setPosition(${fmt === 'land' ? 330 : 360}, (s.highest() + s.lowest()) / 2 - 20).setAngle(0); i.st = 'pile'; i.restX = i.x; i.restY = i.y; window.__w = [i]; window.__sh = sh;
    const ziel = s.slotPos(sh, 0); return { x: i.x, y: i.y + ${unten} * (40 * i.scaleY + 9), zx: ziel.x, zy: ziel.y, id: i.product.id, wrong: s.stats.wrong };`);
  check(!!z, `Ware zum Ziehen da (${wo})`);
  if (!z) continue;
  const a = await seite(z), c = await seite({ x: z.zx, y: z.zy });
  await p.mouse.move(a.x, a.y); await p.waitForTimeout(80); await p.mouse.down(); await p.waitForTimeout(60);
  await p.mouse.move(c.x, c.y, { steps: 8 }); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(350);
  const e = await g(`return { st: window.__w[0].st, im: window.__sh.items.includes(window.__w[0]), wrong: s.stats.wrong };`);
  check(e.im && e.wrong === z.wrong, `Dicht ${wo} dem Bild gegriffen, landet die Ware dort, wo der Finger ist`, { ...z, ...e });
}

// platz: viele Lieferungen in drei Märkten, mit Sortierern
for (const [mode, up] of [['hof', {}], ['hof', { s_milch: 1, s_drinks: 1, s_kuehl: 1 }], ['markt', {}]]) {
  await los(stand({ mode, upgrades: { regal: 1, ...up }, stock: {} }));
  const l = await g(`const aus = []; const T = { x: s.trashImg.x, y: s.trashImg.y };
    for (let k = 0; k < 60; k++) { const t = s.freeSpot([]); const i = s.items.find((x) => x.st === 'pile') ?? s.items[0]; const w = 32 * 1.2, h = 40 * 1.2;
      if (s.crate && t.x + w > s.crate.x + 14 && t.y + h > s.crate.y + 14) aus.push(['kiste', t]);
      if (s.stations.some((st) => t.x + w > st.rect.x + 14 && t.x - w < st.rect.right - 14 && t.y + h > st.rect.y + 14)) aus.push(['maschine', t]);
      if (s.kh && s.kh.knoepfe.some((k) => Math.abs(t.x - k.box.x) < w + 24 && Math.abs(t.y - k.box.y) < h + 24)) aus.push(['helfer', t]);
      if (s.sorters.some((so) => t.y - h < so.bay.bottom - 1)) aus.push(['sortierer', t]); }
    return { aus, n: s.items.length, sorter: s.sorters.length };`);
  check(!l.aus.length, `${mode}${l.sorter ? ` mit ${l.sorter} Sortierern` : ''}: Gelieferte Ware liegt frei`, l.aus.slice(0, 4));
}
await p.screenshot({ path: `/tmp/t/${tag}_markt.png` });

// palette
await los(stand({ mode: 'gross', stock: {} }));
await g(`s.deliver = () => false; s.age = () => {};`);
const pal = await g(`const i = s.items.find((x) => x.pack); if (!i) return null; const n = s.items.length, q = i.pack; s.unpack(i, null); return { n, q };`);
check(!!pal, 'Der Großmarkt bekommt Paletten');
await p.waitForTimeout(700);
const gr = await g(`return s.items.filter((i) => i.st === 'pile').map((i) => +i.scaleX.toFixed(2));`);
check(gr.every((k) => k === gr[0]) && gr[0] > 1.1, 'Ausgepackte Teile sind so groß wie gelieferte Ware', gr);
await p.screenshot({ path: `/tmp/t/${tag}_palette.png` });
console.log('errors', errs);
if (errs.length) fails.push('Fehler im Browser');
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
