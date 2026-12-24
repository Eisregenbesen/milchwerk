// Mehr Klang (Idee 8 nach 0.77): Umgebungsgeräusche auf der Karte, Regler „Umgebung“, zweites Lied je Ort.
// node tests/klang.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Kl<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
// 1. Alter Spielstand ohne Umgebung: Stufe mittel. Auf der Karte läuft die Umgebung nach Uhr und Jahreszeit (feste Uhr:
//    Sommerabend mit Grillen, Wintermittag mit Wind, Nacht mit Eule), Kühe nur bei den Weiden, Drehen unterbricht nichts.
// 2. Nur auf der Karte: Laden, Spieltag, Milchwache und Titelbild sind still, zurück auf der Karte geht es weiter.
// 3. Regler unter „Töne“ in den Einstellungen der Karte und in der Pause: zeigt die Stufe, ein Tipp eine Stufe weiter
//    (gespeichert, für alle Spielstände), mit Meise zum Reinhören, „aus“ macht die Karte still, Texte bleiben in der Tafel.
// 4. Zweites Lied: beim Betreten abwechselnd, Laden und Spieltag spielen dasselbe weiter.
// 5. Mit `?titel`: nichts Neues (kein Regler, keine Umgebung, nur das erste Lied).
// 6. Nur mit Sprache de (der Klang hängt nicht an der Sprache): offline gerechnet. Umgebung nie stumm, sehr leise gegen die Musik,
//    kein Übersteuern (auch mit Musik), wenig Klangquellen; zweite Lieder wie die ersten; Wechsel nach einem Durchlauf ohne Loch.
//    KLANG_FPS=1 misst zusätzlich die Bildrate der Karte mit und ohne Umgebung.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `Kl${fmt[0]}_${L}`;
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(450); };
const KEY = 'milchwerk-save-v2';
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'oeffnung-dorf'], notes: [], cards: [], handover: 99 };
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0.5, sound: 0.3, lang: L, story: STORY, ...shop({}), ...o });
const cityA = {
  goals: [true, false, false, false, false, false, false], shipped: ['hof', 'dorf'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus'],
  made: {}, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {},
};
const done = v3({ mode: 'dorf', stars: 12, seen: 6, stadt: 40000, taler: 900, sahne: 4, miles: ['hof-sterne'], shops: { hof: shop({ taler: 300 }) }, city: cityA });
const load = async (s, url = URL0) => {
  await p.goto('about:blank');
  await p.goto(url);
  await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(url);
  await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
};
const on = async (key) => { await p.waitForFunction((key) => { const g = window.__game; return g.scene.isActive(key) && g.scene.getScene(key).sys.settings.status === 5; }, key, { timeout: 30000 }).catch(() => console.log('BILD NOT FOUND', key)); await p.waitForTimeout(500); };
const amb = () => p.evaluate(() => { const n = window.__klang.ambient.now(); delete n.heard; return n; });
const ambOn = async (want, ms = 6000) => { await p.waitForFunction((w) => window.__klang.ambient.now().on === w, want, { timeout: ms }).catch(() => 0); return (await amb()).on; };
const mus = () => p.evaluate(() => window.__music.music.now());
const playing = async (id) => { await p.waitForFunction((id) => window.__music.music.now().song === id, id, { timeout: 4000 }).catch(() => 0); return (await mus()).song; };
// Ein Tag, an dem die Karte diese Jahreszeit hat (sie wechselt alle drei Tage), um diese Uhrzeit.
const setClock = (se, h) => p.evaluate(([se, h]) => {
  let d = null;
  for (let k = 1; k < 40 && !d; k++) { const x = new Date(2026, 11, k, h, 20); if (window.__city.seasonAt(x).season === se) d = x; }
  window.__town.clock = () => new Date(d.getTime());
  return d.toString();
}, [se, h]);
const waitMix = (zeit, season) => p.waitForFunction(([z, s]) => { const n = window.__klang.ambient.now(); return n.zeit === z && n.season === s; }, [zeit, season], { timeout: 6000 }).catch(() => 0);
const M = `window.__game.scene.getScene('Map')`;
// Wartet, bis die Umgebung zur Lage passt (die Karte meldet alle Viertelsekunde, unter Last auch seltener).
const until = (fn, ms = 6000) => p.waitForFunction(`(() => { const a = window.__klang.ambient.now(); return (${fn})(a); })()`, null, { timeout: ms, polling: 150 }).catch(() => 0);
const look = (x, y, z) => p.evaluate(`(() => { const m = ${M}; m.vel = { x: 0, y: 0 }; m.setView(${x}, ${y}, ${z}); })()`);

// ---------- 1. Umgebung auf der Karte ----------
await load(done);
await on('Map');
check((await p.evaluate(() => window.__save().umgebung)) === 2, 'alter Spielstand ohne Umgebung: Stufe mittel');
// (Ob vor dem ersten Tipp schon Ton läuft, entscheidet der Browser; der Prüf-Chrome erlaubt ihn sofort.)
await p.keyboard.press('q');
check(await ambOn(true), 'nach einer Taste: die Umgebung läuft auf der Karte', await amb());
await setClock('sommer', 20);
await waitMix('abend', 'sommer');
// Seit 0.99.14 rechnet ein eigener Faden die Klänge: Die Grillen beginnen, sobald sie fertig sind.
await until('(a) => (a.beds.grillen ?? 0) > 0');
let a = await amb();
check(a.zeit === 'abend' && a.season === 'sommer' && (a.beds.grillen ?? 0) > 0, 'Sommerabend: Grillen zirpen', a.beds);
await until('(a) => (a.beds.grillen ?? 0) > (a.beds.wind ?? 0)', 4000);
a = await amb();
check((a.beds.grillen ?? 0) > (a.beds.wind ?? 0), 'am Sommerabend sind die Grillen lauter als der Wind', a.beds);
await setClock('winter', 13);
await waitMix('tag', 'winter');
await until('(a) => (a.beds.wind ?? 0) > 0.05 && !(a.beds.grillen > 0.0005)', 4000);
a = await amb();
check((a.beds.wind ?? 0) > 0.05 && !(a.beds.grillen > 0.0005), 'Wintermittag: Wind, keine Grillen', a.beds);
check(a.rufe.some((r) => r.id === 'rotkehlchen') && !a.rufe.some((r) => r.id === 'fink'), 'im Winter singt das Rotkehlchen', a.rufe.map((r) => r.id));
await setClock('sommer', 7);
await waitMix('morgen', 'sommer');
a = await amb();
const birds = a.rufe.filter((r) => ['meise', 'amsel', 'fink', 'spatz', 'rotkehlchen', 'kuckuck'].includes(r.id)).reduce((s, r) => s + r.perMin, 0);
check(birds >= 12, 'Sommermorgen: viele Vögel', birds);
await setClock('herbst', 23);
await waitMix('nacht', 'herbst');
a = await amb();
check(a.rufe.some((r) => r.id === 'eule') && !a.rufe.some((r) => r.id === 'amsel' || r.id === 'meise'), 'Herbstnacht: die Eule ruft, keine Singvögel', a.rufe.map((r) => r.id));
// Kühe: nur bei den Weiden. Blick nah auf die erste Weide, dann weit weg.
await setClock('sommer', 13);
await waitMix('tag', 'sommer');
const ears = await p.evaluate(`(() => { const h = ${M}.hearing(); return { kuh: h.kuh, hof: h.hof, teich: h.teich, view: h.view }; })()`);
await look(ears.kuh[0].x, ears.kuh[0].y, 1);
await until("(a) => a.rufe.some((r) => r.id === 'kuh' && r.vol > 0.3)");
a = await amb();
check(a.rufe.some((r) => r.id === 'kuh' && r.vol > 0.3), 'nah bei der Weide: Kühe muhen', a.rufe);
await shot('1_weide');
const farX = ears.kuh[0].x > 3000 ? 600 : 5400;
await look(farX, ears.kuh[0].y - 1200, 1);
await until("(a) => !a.rufe.some((r) => r.id === 'kuh')");
a = await amb();
const hv = (await p.evaluate(`${M}.hearing().view`));
const kuhNah = await p.evaluate(([v, k]) => window.__klang.rules.naehe(v, k).n, [hv, ears.kuh]);
check(!a.rufe.some((r) => r.id === 'kuh') || kuhNah >= 0.08, 'weit weg von den Weiden: keine Kühe', { rufe: a.rufe.map((r) => r.id), kuhNah });
// Hofladen am Morgen: Hühner und der Hahn.
await setClock('sommer', 7);
await waitMix('morgen', 'sommer');
await look(ears.hof.x, ears.hof.y, 1);
await until("(a) => a.rufe.some((r) => r.id === 'huhn') && a.rufe.some((r) => r.id === 'hahn')");
a = await amb();
check(a.rufe.some((r) => r.id === 'huhn') && a.rufe.some((r) => r.id === 'hahn'), 'am Hofladen am Morgen: Hühner und Hahn', a.rufe.map((r) => r.id));
// Rufe kommen wirklich: nach ein paar Sekunden am Morgen sind Vögel erklungen (zufällig, im Mittel alle zwei bis drei
// Sekunden ein Ruf; höchstens 15 Sekunden warten, damit der Test nicht vom Zufall abhängt).
await p.waitForFunction(() => Object.values(window.__klang.ambient.now().count).reduce((s, n) => s + n, 0) >= 1, null, { timeout: 15000, polling: 250 }).catch(() => 0);
a = await amb();
const heardCount = Object.values(a.count).reduce((s, n) => s + n, 0);
check(heardCount >= 1 && a.sources >= 2, 'es erklingen Rufe', a.count);
// Schon der erste Zug zischt beim Halten und pfeift bei der Abfahrt (seit 0.99.14 rechnet ein eigener Faden die Klänge, sie dürfen dabei
// nicht verloren gehen). Die Karte steht solange still, damit nur dieser Zug gemeldet wird.
const zug = await p.evaluate(async () => {
  const a = window.__klang.ambient, m = window.__game.scene.getScene('Map'), h = a.now().heard, vor = a.now().count;
  m.scene.pause();
  for (const halt of [false, true, false]) for (const bis = performance.now() + 2600; performance.now() < bis;) { a.hear({ ...h, zug: { x: h.view.x, y: h.view.y, halt } }); await new Promise((r) => setTimeout(r, 100)); }
  const nach = a.now().count;
  m.scene.resume();
  return { zischt: (nach.dampf ?? 0) - (vor.dampf ?? 0), pfeift: (nach.pfiff ?? 0) - (vor.pfiff ?? 0) };
});
check(zug.zischt >= 1 && zug.pfeift >= 1, 'schon der erste Zug zischt und pfeift', zug);
// Drehen: Die Karte baut sich neu auf, die Umgebung läuft weiter.
await p.setViewportSize({ width: VH, height: VW });
await p.waitForTimeout(1800);
await on('Map');
check(await ambOn(true), 'nach dem Drehen: die Umgebung läuft weiter');
await p.setViewportSize({ width: VW, height: VH });
await p.waitForTimeout(1800);
await on('Map');
await p.evaluate(() => { window.__town.clock = () => new Date(); });

// ---------- 2. Nur auf der Karte ----------
const music1 = await mus();
await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map')));
await on('Shop');
check(!(await ambOn(false, 3000)), 'im Laden: keine Umgebung', await amb());
const shopSong = await mus();
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Game'));
await on('Game');
await p.waitForTimeout(1200);
check(!(await amb()).on, 'im Spieltag: keine Umgebung');
const gameSong = await mus();
check(gameSong.song === shopSong.song && gameSong.nr === shopSong.nr, 'Laden und Spieltag spielen dasselbe Lied weiter', { shopSong, gameSong });
await p.evaluate(() => window.__game.scene.getScene('Game').scene.start('Map'));
await on('Map');
check(await ambOn(true), 'zurück auf der Karte: die Umgebung kommt wieder');
const music2 = await mus();
check(music2.song === 'karte' && music1.song === 'karte' && music2.nr !== music1.nr, 'Karte: beim nächsten Betreten das andere Lied', { vorher: music1.nr, jetzt: music2.nr });
await p.evaluate(() => window.__town.doors.wachhaus.go(window.__game.scene.getScene('Map')));
await on('Battle');
check(!(await ambOn(false, 3000)), 'in der Milchwache: keine Umgebung');
check((await playing('wache')) === 'wache', 'in der Milchwache spielt ihr Marsch');
await p.evaluate(() => window.__game.scene.getScene('Battle').scene.start('Map'));
await on('Map');
check(await ambOn(true), 'aus der Wache zurück: die Umgebung kommt wieder');
// Titelbild (Hofladen noch nicht geschafft): keine Umgebung.
await load(v3({ stars: 12, seen: 6 }));
await on('Menu');
await p.keyboard.press('q');
await p.waitForTimeout(1500);
check(!(await amb()).on, 'im Titelbild: keine Umgebung');

// ---------- 3. Regler ----------
const panel = (key) => p.evaluate((key) => {
  const s = window.__game.scene.getScene(key);
  const zone = s.children.list.find((o) => o.name === 'umgebung');
  const style = s.children.list.find((o) => o.name === 'musikart');
  if (!zone) return null;
  const texts = [];
  s.children.list.forEach((o) => { if (o.type === 'Text' && o.visible && o.depth >= 5000) { const bb = o.getBounds(); texts.push({ t: o.text, l: bb.left, r: bb.right, top: bb.top, bot: bb.bottom }); } });
  const boxes = s.children.list.filter((o) => o.type === 'Container' && o.depth === 5002 && Math.abs(o.x - zone.x) < 2 && o.list.some((c) => c.type === 'Text'));
  const box = boxes.find((o) => o.list.some((c) => c.type === 'Text' && c.text === window.__sichern.tr('Umgebung')));
  const pill = box ? box.list.find((c) => c.type === 'Text') : null;
  const W = s.scale.width;
  return {
    zone: { x: zone.x, y: zone.y, w: zone.width, h: zone.height }, style: style ? { x: style.x, y: style.y, w: style.width, h: style.height } : null,
    pill: pill ? { t: pill.text, w: pill.displayWidth, bx: box.x, by: box.y } : null, texts, left: W / 2 - 300, right: W / 2 + 300,
  };
}, key);
const tone = await p.evaluate(() => window.__sichern.tr('Töne'));
const checkPanel = async (key, where) => {
  const pn = await panel(key);
  check(!!pn && !!pn.pill, `${where}: Feld „Umgebung“ unter „Töne“`, pn && pn.zone);
  if (!pn || !pn.pill) return pn;
  check(pn.pill.w <= 80, `${where}: der Text passt ins Feld (${pn.pill.t})`, pn.pill);
  const out = pn.texts.filter((x) => x.l < pn.left - 1 || x.r > pn.right + 1);
  check(out.length === 0, `${where}: alle Texte bleiben in der Tafel`, out);
  check(pn.zone.x + pn.zone.w / 2 < pn.left + 300 - 120 - 17, `${where}: Feld und Regler überlappen nicht`, pn.zone);
  check(!pn.style || pn.style.y + pn.style.h / 2 <= pn.zone.y - pn.zone.h / 2 + 0.5, `${where}: Feld der Musik-Art und Feld „Umgebung“ überlappen nicht`, { style: pn.style, zone: pn.zone });
  const tt = pn.texts.find((x) => x.t === tone);
  check(!!tt && tt.bot <= pn.pill.by - 12 + 1, `${where}: „${tone}“ steht über dem Feld`, { tt, pill: pn.pill });
  return pn;
};
await load(done);
await on('Map');
await p.keyboard.press('q');
await ambOn(true);
await p.evaluate(() => { const s = window.__game.scene.getScene('Map'); window.__town.menu().items.find((i) => i.id === 'settings').go(s); });
await p.waitForTimeout(700);
let pn = await checkPanel('Map', 'Einstellungen auf der Karte');
await shot('2_einstellungen');
const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)).umgebung, KEY);
if (pn) {
  await tap({ x: pn.zone.x, y: pn.zone.y });
  check((await p.evaluate(() => window.__save().umgebung)) === 3 && (await saved()) === 3, 'ein Tipp: Stufe laut, gespeichert');
  check((await amb()).probe === 3, 'zum Reinhören singt eine Meise in der neuen Stufe');
  await shot('3_laut');
  await tap({ x: pn.zone.x, y: pn.zone.y });
  check((await p.evaluate(() => window.__save().umgebung)) === 0, 'noch ein Tipp: aus');
  check(!(await ambOn(false, 3000)), 'aus: die Karte ist still', await amb());
  await shot('4_aus');
  await tap({ x: pn.zone.x, y: pn.zone.y });
  check((await p.evaluate(() => window.__save().umgebung)) === 1 && (await ambOn(true)), 'noch ein Tipp: leise, die Umgebung läuft wieder');
  // Die Stufe gilt für alle Spielstände, wie Lautstärke und Musik-Art, und bleibt nach dem Neuladen.
  await p.goto('about:blank'); await p.goto(URL0);
  await on('Map');
  check((await p.evaluate(() => window.__save().umgebung)) === 1, 'nach dem Neuladen: weiter leise');
}
// Pause im Spieltag: dasselbe Feld.
await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map')));
await on('Shop');
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Game'));
await on('Game');
await p.keyboard.press('q');
for (let k = 0; k < 8; k++) {
  const st = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; });
  if (!st) break;
  await tap(st);
}
await p.waitForFunction(() => window.__game.scene.getScene('Game').running === true, null, { timeout: 15000 }).catch(() => console.log('SCHICHT NOT FOUND'));
await p.evaluate(() => window.__game.scene.getScene('Game').pause());
await p.waitForTimeout(700);
pn = await checkPanel('Game', 'Pause im Spieltag');
await shot('5_pause');
if (pn) await tap({ x: pn.zone.x, y: pn.zone.y });
check((await p.evaluate(() => window.__save().umgebung)) === 2, 'in der Pause: eine Stufe weiter (mittel)');
check(!(await amb()).on, 'im Spieltag bleibt es trotzdem ohne Umgebung');
const missing = await p.evaluate(() => [...window.__i18n.missing]);
check(missing.length === 0, 'keine fehlenden Übersetzungen', missing);

// ---------- 5. Mit ?titel nichts Neues ----------
const T = URL0 + (URL0.includes('?') ? '&' : '?') + 'titel';
await load(v3({ mode: 'dorf', stars: 12, seen: 6, shops: { hof: shop({}) }, city: cityA, miles: ['hof-sterne'] }), T);
await p.waitForTimeout(1500);
check(await p.evaluate(() => !window.__town.hear && !window.__klang.klangConfig.on && !window.__klang.liedConfig.zwei), '?titel: keine Umgebung, keine zweiten Lieder');
const key0 = await p.evaluate(() => window.__game.scene.getScenes(true)[0]?.scene.key);
await p.evaluate((k) => { const s = window.__game.scene.getScene(k); window.__sehen.settings(s, {}); }, key0);
await p.waitForTimeout(600);
check((await panel(key0)) === null, `?titel: kein Feld „Umgebung“ in den Einstellungen (${key0})`);

// ---------- 6. Klang, offline gerechnet ----------
if (L === 'de') {
  await load(done);
  await on('Map');
  const SECS = 24;
  // Szenen wie in den Regeln, mit echten Orten der Karte.
  const scene = (se, h, where, z = 1, zug = null) => p.evaluate(([se, h, where, z, zug]) => {
    let d = null;
    for (let k = 1; k < 40 && !d; k++) { const x = new Date(2026, 11, k, h, 20); if (window.__city.seasonAt(x).season === se) d = x; }
    const hb = window.__game.scene.getScene('Map').hearing();
    const at = where === 'kuh' ? hb.kuh[0] : where === 'hof' ? hb.hof : where === 'teich' ? hb.teich[0] : { x: hb.kuh[0].x + 2500, y: hb.kuh[0].y - 1500 };
    return { ...hb, at: d.toISOString(), view: { ...hb.view, x: at.x, y: at.y, z, hw: 1280 / (2 * z) }, zug };
  }, [se, h, where, z, zug]);
  const render = (sz, o = {}) => p.evaluate(([sz, o]) => window.__klang.renderAmbient(sz.map((s) => ({ from: s.from, h: { ...s.h, at: new Date(s.h.at) } })), o.secs ?? 24, o), [sz, o]);
  const PEGEL = await p.evaluate(() => window.__klang.rules.UMGEBUNG_PEGEL);
  const music = await p.evaluate(() => window.__renderMusic('karte', 16));
  const mRms = music.rms.slice(1).reduce((s, x) => s + x, 0) / (music.rms.length - 1);
  const techno = await p.evaluate(() => window.__renderMusic('techno:hof', 16));
  console.log('info  Musik der Karte: Effektivwert', mRms.toFixed(4), 'Spitze', music.peak, 'Klangquellen je Sekunde', music.sources);
  const scenes = {
    'Sommermorgen am Hofladen': [await scene('sommer', 7, 'hof')],
    'Sommerabend am Teich': [await scene('sommer', 20, 'teich')],
    'Frühlingsmorgen bei den Kühen': [await scene('fruehling', 8, 'kuh')],
    'Wintermittag': [await scene('winter', 13, 'leer', 0.7)],
    'Herbstnacht': [await scene('herbst', 23, 'leer', 0.7)],
  };
  for (const [name, sz] of Object.entries(scenes)) {
    const szen = sz.map((h) => ({ from: 0, h }));
    const lo = await render(szen, { level: 3, seed: 3 });
    const mid = await render(szen, { level: 2, seed: 3 });
    const avg = (r) => r.rms.reduce((s, x) => s + x, 0) / r.rms.length;
    // Nie ganz still: in jedem Stück von 4 Sekunden etwas (Wind, Grillen, Wasser oder ein Ruf), gemessen am Pegel „mittel“.
    check(Math.min(...mid.rms) > 0.0011 * PEGEL[2], `${name}: nie stumm (je 4 Sekunden)`, mid.rms.join(' '));
    check(lo.peak < 0.25 && mid.peak < 0.2, `${name}: kein Übersteuern (Spitze ${mid.peak}, laut ${lo.peak})`);
    check(avg(mid) < mRms * 0.3, `${name}: sehr leise gegen die Musik (mittel ${(20 * Math.log10(avg(mid) / mRms)).toFixed(1)} dB)`);
    check(avg(lo) < mRms * 0.45, `${name}: auch laut deutlich unter der Musik (${(20 * Math.log10(avg(lo) / mRms)).toFixed(1)} dB)`);
    check(lo.sources <= 2.5, `${name}: wenig Klangquellen (${lo.sources} je Sekunde, Musik ${music.sources})`);
  }
  // Stufe aus: still.
  const off = await render(scenes['Sommermorgen am Hofladen'].map((h) => ({ from: 0, h })), { level: 0, secs: 8 });
  check(off.peak === 0, 'Stufe aus: still');
  // Der Zug fährt vorbei, hält, pfeift und fährt weiter.
  const zugSz = [];
  const zbase = await scene('sommer', 13, 'kuh', 0.9);
  for (let t = 0; t < 20; t += 0.5) {
    const x = zbase.view.x - 900 + 110 * Math.min(t, 8) + (t > 12 ? 110 * (t - 12) : 0);
    zugSz.push({ from: t, h: { ...zbase, zug: { x, y: zbase.view.y, halt: t > 8 && t <= 12 } } });
  }
  const zr = await render(zugSz, { level: 3, secs: 20, seed: 5 });
  check(zr.count.pfiff === 1 && zr.count.dampf === 1 && zr.peak < 0.25, 'Zug: zischt beim Halten, pfeift bei der Abfahrt, kein Übersteuern', { count: zr.count, peak: zr.peak });
  // Mit Musik zusammen (Musik ganz laut, Umgebung laut): kein Übersteuern.
  const both = await p.evaluate(async ([sz]) => window.__klang.renderAmbient(sz.map((s) => ({ from: 0, h: { ...s, at: new Date(s.at) } })), 16, { level: 3, music: 'bio', seed: 9 }), [scenes['Frühlingsmorgen bei den Kühen']]);
  check(both.peak < 0.9, `Musik und Umgebung zusammen: kein Übersteuern (${both.peak})`);

  // Zweite Lieder: wie die ersten nie stumm, kein Übersteuern, so laut wie Techno, nicht mehr Klangquellen.
  const tRms = techno.rms.slice(1).reduce((s, x) => s + x, 0) / (techno.rms.length - 1);
  for (const id of await p.evaluate(() => Object.keys(window.__klang.LIEDER2))) {
    const x = await p.evaluate((id) => window.__renderMusic(`${id}2`, 16), id);
    const body = x.rms.slice(1);
    const avg = body.reduce((s, v) => s + v, 0) / body.length;
    check(Math.min(...x.rms) > 0.012 && x.peak < 0.9, `${id} (zweites Lied): nie stumm, kein Übersteuern (Spitze ${x.peak})`, x.rms.join(' '));
    check(avg > tRms * 0.6 && avg < tRms * 1.5, `${id} (zweites Lied): etwa so laut wie Techno (${avg.toFixed(4)} zu ${tRms.toFixed(4)})`);
    check(x.sources <= Math.max(techno.sources, 20) * 1.05, `${id} (zweites Lied): ${x.sources} Klangquellen je Sekunde`);
    check(x.log[0][1] === id && x.log[0][2] === 1, `${id}: es spielt wirklich das zweite Lied`, x.log);
  }
  // Nach einem ganzen Durchlauf folgt das andere Lied, ohne Loch.
  const len = await p.evaluate(() => window.__music.lengthOf(window.__music.LIEDER.hof));
  const ch = await p.evaluate((s) => window.__renderMusic('hof', s, { chain: true, win: 0.5 }), Math.ceil(len) + 8);
  const sw = ch.log.find((x) => x[2] === 1);
  check(!!sw && Math.abs(sw[0] - len) < 0.5, `nach einem Durchlauf (${len.toFixed(1)} s) beginnt das zweite Lied`, ch.log);
  if (sw) {
    const i = Math.floor(sw[0] / 0.5);
    const around = ch.rms.slice(i - 3, i + 4);
    check(Math.min(...around) > 0.008 && ch.peak < 0.9, 'Wechsel ohne Loch und ohne Knall', around.join(' '));
  }
  if (process.env.KLANG_FPS) {
    // Bildrate der Karte mit Umgebung (mittel) und ohne, am selben Rechner nacheinander.
    const fps = async () => { await p.waitForTimeout(2500); const a = []; for (let k = 0; k < 6; k++) { await p.waitForTimeout(1000); a.push(await p.evaluate(() => window.__game.loop.actualFps)); } return +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(1); };
    await p.keyboard.press('q');
    await p.evaluate(() => { window.__save().umgebung = 2; window.__klang.ambient.level(); });
    const withA = await fps();
    await p.evaluate(() => { window.__save().umgebung = 0; window.__klang.ambient.level(); });
    const without = await fps();
    await p.evaluate(() => { window.__save().umgebung = 2; window.__klang.ambient.level(); });
    const withB = await fps();
    console.log('info  Bildrate der Karte: mit Umgebung', withA, '/', withB, 'ohne', without);
  }
}

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
