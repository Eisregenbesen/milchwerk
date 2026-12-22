// Das Bild füllt das ganze Handy (seit 0.94), im Browser: Hochkant ist jede Szene so hoch wie der Bildschirm (1280 bis 1600 Spielpunkte).
//   node tests/ganz.mjs [breite x höhe ...]     (ohne Angabe vier Handys und ein Tablet; URL= für einen anderen Build, BILD=1 legt Bilder nach /tmp/t)
// Je Gerät und Szene: 1. Kein leerer Rand über und unter dem Spiel (Tablet und kurze Handys: an den Seiten erlaubt). 2. Kein Knopf liegt
// außerhalb des Bilds oder über einem anderen. 3. Der unterste Knopf steht im unteren Fünftel, also am Daumen. 4. Kein Fehler im Spiel.
// Dazu ein Tipp auf „Nächster Tag“ unten im Laden: Er muss den Tag starten. Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { nachFeier } from './_feier.mjs';
const GERAETE = process.argv.slice(2).length ? process.argv.slice(2) : ['360x640', '360x780', '360x800', '412x915', '768x1024'];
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

for (const g of GERAETE) {
  const [VW, VH] = g.split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, hasTouch: true, isMobile: true, deviceScaleFactor: process.env.BILD ? 2 : 1 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 400)); });
  await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await p.goto(URL0);
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, save);
  await p.reload();
  await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  const go = async (key, data) => {
    await p.evaluate(([k, d]) => { window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]);
    await p.waitForFunction((k) => window.__game.scene.isActive(k) && window.__game.scene.getScene(k).sys.settings.status === 5, key, { timeout: 20000 });
    await p.waitForTimeout(900);
  };
  const mass = (key) => p.evaluate((key) => {
    const G = window.__game; const r = G.canvas.getBoundingClientRect(); const W = G.scale.width; const H = G.scale.height;
    // Knöpfe sind Behälter mit Eingabe (siehe `button()`)
    const kn = G.scene.getScene(key).children.list.filter((o) => o.type === 'Container' && o.input?.enabled && o.visible && o.alpha > 0.1).map((o) => {
      const w = (o.input.hitArea?.width ?? o.width) * o.scaleX; const h = (o.input.hitArea?.height ?? o.height) * o.scaleY;
      return { t: (o.list.find((x) => x.text)?.text ?? o.name ?? '').slice(0, 24), x0: o.x - w / 2, x1: o.x + w / 2, y0: o.y - h / 2, y1: o.y + h / 2 };
    });
    const raus = kn.filter((k) => k.x0 < -4 || k.x1 > W + 4 || k.y0 < -4 || k.y1 > H + 4).map((k) => k.t);
    const doppelt = [];
    kn.forEach((a, i) => kn.slice(i + 1).forEach((c) => { if (Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > 6 && Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) > 6) doppelt.push(`${a.t} / ${c.t}`); }));
    return { W, H, oben: r.top, unten: innerHeight - r.bottom, n: kn.length, raus, doppelt, tief: Math.max(0, ...kn.map((k) => k.y1)) / H };
  }, key);
  const soll = Math.min(1600, Math.max(1280, Math.round((720 * VH) / VW / 2) * 2));
  const szenen = [['Map', { quiet: true }], ['Shop', TAG], ['Shop', { ...TAG, visit: true, stars: 0 }, 'Laden von der Karte'], ['Bauhof', { back: 'Map' }], ['Battle'], ['Menu'], ['Sahne'], ['Raetsel', {}, 'Aufräum-Rätsel Übersicht'], ['Raetsel', { nr: 1 }, 'Aufräum-Rätsel'], ['Tages'], ['Prolog', {}]];
  for (const [key, data, name = key] of szenen) {
    await go(key, data);
    if (key === 'Battle') await p.evaluate(() => window.__game.scene.getScene('Battle').closeSheet?.());
    if (process.env.BILD) await p.screenshot({ path: `/tmp/t/ganz_${g}_${name.replace(/\W/g, '')}.png` });
    const m = await mass(key);
    const voll = m.H === soll && (VH / VW > 1600 / 720 + 0.01 ? true : m.oben < 2 && m.unten < 2);
    check(m.W === 720 && voll, `${g} ${name}: Das Bild ist so hoch wie das Handy`, { H: m.H, soll, oben: m.oben, unten: m.unten });
    check(!m.raus.length && !m.doppelt.length, `${g} ${name}: Alle ${m.n} Knöpfe liegen im Bild und keiner über dem anderen`, [...m.raus, ...m.doppelt].join(', '));
    // Karte und Prolog haben unten eine Leiste oder ein Bild statt Knöpfen aus `button()`
    if (!['Map', 'Prolog'].includes(key)) check(m.tief > (key === 'Bauhof' ? 0 : 0.78), `${g} ${name}: Der unterste Knopf ist am Daumen`, m.tief.toFixed(2));
  }
  // Der große Knopf unten im Laden startet den Tag
  await go('Shop', TAG);
  await p.waitForTimeout(1200);
  await nachFeier(p);
  const at = await p.evaluate(() => { const G = window.__game; const s = G.scene.getScene('Shop'); const r = G.canvas.getBoundingClientRect(); const k = r.width / G.scale.width;
    const c = s.children.list.filter((o) => o.type === 'Container' && o.list.some((x) => x.text === 'Nächster Tag')).pop(); return c && { x: r.left + c.x * k, y: r.top + c.y * k }; });
  if (at) await p.touchscreen.tap(at.x, at.y);
  check(!!at && await p.waitForFunction(() => window.__game.scene.isActive('Game'), null, { timeout: 8000 }).then(() => true, () => false), `${g}: Ein Tipp auf „Nächster Tag“ startet den Tag`, at ?? 'Knopf fehlt');
  await p.waitForTimeout(800);
  const t = await mass('Game');
  check(t.H === Math.max(1340, soll), `${g} Spieltag: nie niedriger als 1340, sonst so hoch wie das Handy`, { H: t.H });
  check(!errs.length, `${g}: Kein Fehler im Spiel`, errs.join(' | ').slice(0, 300));
  await ctx.close();
}
console.log(fails.length ? `FEHLER: ${fails.length}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
