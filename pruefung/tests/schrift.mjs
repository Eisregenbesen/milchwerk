// Größere Schrift (seit 0.95), im Browser: Hochkant ist auf dem Handy (360 Punkte breit) kaum noch ein Text kleiner als 7,5 Punkte.
//   node tests/schrift.mjs [breite x höhe]     (Vorgabe 360x780 wie das A54; URL= für einen anderen Build, LISTE=1 nennt alle kleinen Texte)
// 1. Je Szene der Anteil kleiner Texte. 2. Im Regal stößt kein Name an die Zahl daneben. 3. Auf den Bestellungen bleibt alles auf der Karte.
// 4. Die Schrift eines Knopfs steht nie über. 5. „Große Schrift“ macht weiter alles noch größer. In vier Sprachen. Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [VW, VH] = (process.argv[2] ?? '360x780').split('x').map(Number);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache', 'khelfer'], notes: [], cards: [], handover: 99 };
const city = { goals: Array.from({ length: 7 }, (_, i) => i < 2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [], built: { kuhweide: 2, baeckerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus', 'wachhaus'], made: {}, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {}, wishes: [], wishId: 901 };
const shops = {}; for (const id of ['hof', 'dorf', 'markt', 'bio']) shops[id] = shop({ taler: 3000 });
const save = { v: 3, mode: 'gross', shops, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: 'de', story: STORY,
  ...shop({ stars: 12, seen: 13, day: 20, taler: 5000, level: 6, xp: 2000, upgrades: { regal: 1, h_leitung: 1, s_milch: 1 } }), city };
// Ein ausgefüllter Kassenbon mit vielen Zeilen
const TAG = { rank: 13, total: 12, done: false, sahne: 0, stadt: 85, sorted: 214, tidy: 120, wrong: 3, served: 61, bonusSales: 22, missed: 2, soured: 3, made: 0, homemadeSold: 0, leftSour: 0, earned: 1240, bestCombo: 18, stars: 2,
  bonus: 120, penalty: 6, lost: 0, rent: 0, closed: false, bankrupt: false, pfand: 4, untidy: 0, kasse: 9, korb: 0, wishes: 0, wishTotal: 0, inspect: 0, goal: 900, goalBonus: 90, bioSold: 0, bioSour: 0, seal: 0, won: false, xp: 340, newSorts: [], auto: 88, cafes: 2, cafeTotal: 3 };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 400)); });
await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });
await p.goto(URL0);
const start = async (more) => {
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, { ...save, ...more });
  await p.reload();
  await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
};
const go = async (key, data) => {
  await p.evaluate(([k, d]) => { window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]);
  await p.waitForFunction((k) => window.__game.scene.isActive(k) && window.__game.scene.getScene(k).sys.settings.status === 5, key, { timeout: 20000 });
  await p.waitForTimeout(900);
};
/** Alle sichtbaren Texte mit ihrer Höhe auf dem Bildschirm (Punkte). */
const texte = (key) => p.evaluate((key) => {
  const G = window.__game; const k = G.canvas.getBoundingClientRect().width / G.scale.width; const o = [];
  const walk = (l, sc, vis) => l.forEach((c) => { const v = vis && c.visible && c.alpha > 0.05; if (c.list) return walk(c.list, sc * Math.abs(c.scaleY), v);
    if (c.type === 'Text' && v && c.text) o.push({ px: parseFloat(c.style.fontSize) * Math.abs(c.scaleY) * sc * k, t: c.text.slice(0, 40) }); });
  walk(G.scene.getScene(key).children.list, 1, true); return o; }, key);
const knoepfe = (key) => p.evaluate((key) => window.__game.scene.getScene(key).children.list.filter((o) => o.type === 'Container' && o.input?.enabled && o.list.length === 2 && o.list[0].type === 'NineSlice' && o.list[1].type === 'Text')
  .filter((o) => o.list[1].displayWidth > o.width - 12).map((o) => o.list[1].text), key);
const klein = {};
for (const lang of ['de', 'en', 'es', 'ru']) {
  await start({ lang });
  // Anteil kleiner Texte, der bleiben darf: Preisschilder, „vorn“, Zahlen an Zeichen, lange Namen auf schmalen Schildern
  for (const [key, data, darf] of [['Map', { quiet: true }, 0.12], ['Shop', TAG, 0.04], ['Bauhof', { back: 'Map' }, 0.05], ['Battle', undefined, 0.06], ['Menu', undefined, 0.15], ['Sahne', undefined, 0.05], ['Tages', undefined, 0.05]]) {
    await go(key, data);
    if (key === 'Battle') await p.evaluate(() => window.__game.scene.getScene('Battle').closeSheet?.());
    const t = await texte(key); const k = t.filter((x) => x.px < 7.5);
    klein[`${lang} ${key}`] = k.length;
    check(k.length <= t.length * darf, `${lang} ${key}: ${k.length} von ${t.length} Texten sind kleiner als 7,5 Punkte`, process.env.LISTE || k.length > t.length * darf ? k.map((x) => `${x.px.toFixed(1)} ${x.t}`).join(' | ') : '');
    if (key === 'Bauhof') {
      // Die Namen der sieben Märkte an den Rampen einzeln: Früher war „Feinkost-Kaufhaus“ dort nur vier Punkte hoch.
      const ramp = await p.evaluate(() => { const G = window.__game; const k = G.canvas.getBoundingClientRect().width / G.scale.width;
        return G.scene.getScene('Bauhof').children.list.filter((o) => o.name.startsWith('rampe-')).map((o) => [o.text, +(parseFloat(o.style.fontSize) * Math.abs(o.scaleY) * k).toFixed(1)]); });
      check(ramp.length === 7 && ramp.every(([, px]) => px >= 9), `${lang} Bauhof: Jeder Marktname an den Rampen ist mindestens 9 Punkte hoch`, ramp.map((x) => x.join(' ')).join(' | '));
    }
    const zu = await knoepfe(key);
    check(!zu.length, `${lang} ${key}: Keine Schrift steht über ihren Knopf hinaus`, zu.join(' | '));
  }
  await go('Game');
  await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); const ps = g.products; g.running = false;
    const mk = (slot, kind, counts, title) => { if (g.orders[slot]) { g.orders[slot].box.destroy(); g.orders[slot] = null; } g.addOrder({ slot, kind, pay: 1248, counts, patience: 60, max: 80, title, face: `face_${slot + 2}` }); };
    mk(0, 'normal', [[ps[0], 2], [ps[3], 1]], 'Frau Wassiljewa-Kowalski'); mk(1, 'eil', [[ps[1], 1], [ps[4], 2], [ps[6], 1]], 'Eilbestellung'); mk(2, 'gross', [[ps[0], 3], [ps[2], 2], [ps[5], 2], [ps[7], 1]], 'Großkunde'); });
  await p.waitForTimeout(500);
  if (process.env.BILD) await p.screenshot({ path: `/tmp/t/schrift_${lang}.png` });
  const r = await p.evaluate(() => {
    const g = window.__game.scene.getScene('Game'); const T = g.children.list.filter((o) => o.type === 'Text');
    const stoss = g.shelves.filter((s) => { s.count.setText('8/8\u2009✓'); const c = s.count.getBounds(); const n = T.find((o) => o !== s.count && Math.abs(o.y - s.count.y) < 1 && o.x > s.x && o.x < s.x + 60 && o.text !== '%'); return !n || n.getBounds().right > c.left - 1; }).map((s) => s.product.name);
    const raus = g.orders.filter(Boolean).flatMap((o) => { const B = { l: o.box.x - o.box.width / 2, r: o.box.x + o.box.width / 2, t: o.box.y - o.box.height / 2, b: o.box.y + o.box.height / 2 };
      return o.box.list.filter((c) => c.type === 'Text').filter((c) => { const q = c.getBounds(); return q.left < B.l - 3 || q.right > B.r + 3 || q.top < B.t - 3 || q.bottom > B.b - 12; }).map((c) => c.text); });
    return { n: g.shelves.length, stoss, raus };
  });
  check(r.n >= 6 && !r.stoss.length, `${lang}: Kein Name im Regal stößt an die Zahl daneben (${r.n} Fächer)`, r.stoss.join(' | '));
  check(!r.raus.length, `${lang}: Auf den Bestellungen bleibt alles auf der Karte`, r.raus.join(' | '));
}
const k = await p.evaluate(() => [12, 13, 14, 15, 16, 18, 20].map((n) => window.__sehen.textBoost(n) * n));
check(k.every((x, i) => !i || x >= k[i - 1] - 0.01) && k[0] >= 13.7, 'Kleine Schrift wird gehoben, die Reihenfolge der Größen bleibt', k.map((x) => x.toFixed(1)).join(' '));
await start({ bigText: true });
const g2 = await p.evaluate(() => [12, 13, 14, 15, 16, 18, 20].map((n) => window.__sehen.textBoost(n) * n));
check(g2.every((x, i) => x > k[i]), '„Große Schrift“ macht jede Größe noch größer', g2.map((x) => x.toFixed(1)).join(' '));
check(!errs.length, 'Kein Fehler im Spiel', errs.join(' | ').slice(0, 300));
console.log(fails.length ? `FEHLER: ${fails.length}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
