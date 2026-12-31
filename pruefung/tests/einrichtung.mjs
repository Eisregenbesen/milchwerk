// Mehr Deko und Läden einrichten (seit 0.68).
// 1. Stadt mit allen Vierteln: Hinten in der Bau-Leiste stehen die sieben neuen Stücke mit Bild, Namen und Preis.
//    Die Jacki-Statue wird gekauft und aufgestellt: Stadtkasse, Einwohner und Stadtchronik zählen sie.
// 2. Erster Hofladen mit 3 Sternen: Der Reiter „Einrichten“ ist da, weil dort „Schild & Ausstattung“ liegt (seit 0.99.35, Omas Schild zum ersten Bon).
//    Er lädt aber noch nicht ein: kein Punkt, beide Looks und „Selbst einrichten“ sind gesperrt und sagen, ab wann es sie gibt.
// 3. Hofladen mit 12 Sternen: Der Reiter „Einrichten“ trägt einen goldenen Punkt. Gewohnt ist eingerichtet, die Bauernstube zu haben,
//    die Blumenwiese gesperrt (ab ★ 20). Ein Tipp auf ein Bild wählt es aus, der zweite zeigt die große Vorschau. Die Bauernstube wählen kostet nichts
//    (Looks kosten nur Sterne). Am nächsten Tag: Karo-Wand und drei Pflanzen am Fenster. Zurück zu „Gewohnt“: keine Pflanzen mehr.
// 4. Alter Stand ohne Einrichtung im Dorfladen (Hofladen geschafft): lädt, alles wie gewohnt, Reiter da, beide Looks gesperrt.
//   node tests/einrichtung.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Ei<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const P = fmt === 'port';
const VP = P ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Ei${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const URLT = URL0 + '?titel';
await p.goto(URLT);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const seed = (s, url = URLT) => laden(p, KEY, s, { url, ms: 1400 });
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const tr = (de, ...a) => p.evaluate(([de, a]) => window.__einrichtung.tr(de, ...a), [de, a]);
const M = "window.__game.scene.getScene('Map')";
const S = "window.__game.scene.getScene('Shop')";
const G = "window.__game.scene.getScene('Game')";
const C = (body) => p.evaluate(`(() => { const c = window.__city; const s = window.__save(); const city = s.city; ${body} })()`);
const mapReady = async () => { await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5), 20000); await p.waitForTimeout(900); };
const toMap = async () => { await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Map')); await mapReady(); };
/** Texte einer Szene (auch in Containern), die über den Bildrand ragen. */
const outside = (scene) => p.evaluate((sc) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const out = [];
  const walk = (o) => { if (o.type === 'Text' && o.visible && o.text && (o.depth ?? 0) < 7000) { const bb = o.getBounds(); if (bb.x < 2 || bb.right > W - 2 || bb.y < 0 || bb.bottom > H) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), y: Math.round(bb.y), b: Math.round(bb.bottom) }); } if (o.type === 'Container') o.list.forEach(walk); };
  // Nur, was fest am Bildschirm steht (auf der Karte wandert der Rest mit der Kamera).
  s.children.list.filter((o) => o.scrollFactorX === 0 || sc !== 'Map').forEach(walk);
  return out;
}, scene);
const allTexts = (scene) => p.evaluate((sc) => { const out = []; const walk = (o) => { if (o.type === 'Text' && o.visible) out.push(o.text); if (o.type === 'Container') o.list.forEach(walk); }; window.__game.scene.getScene(sc).children.list.forEach(walk); return out; }, scene);
/** Ein Knopf der Szene mit genau diesem Text: Ort, ob er pulsiert und ob er sich drücken lässt. */
const btn = (scene, text) => p.evaluate(([sc, text]) => {
  const s = window.__game.scene.getScene(sc);
  let found = null;
  const walk = (o, ox, oy) => { if (o.type === 'Container' && o.input && o.list.some((t) => t.type === 'Text' && t.text === text)) found = { x: ox + o.x, y: oy + o.y, on: o.input.enabled && o.getData('enabled') !== false, pulse: !!o.getData('hinweis') }; if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, text]);
const shopReady = () => waitFor(() => p.evaluate(() => window.__game.scene.isActive('Shop') && window.__game.scene.getScene('Shop').sys.settings.status === 5), 20000);

const base = { music: 0, sound: 0, lang: L };
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const story = { prolog: 'gesehen', later: 0, moments: [...MOMENTS, 'wache'], notes: [], cards: ['k1'], handover: 99 };
const shop = (o) => ({ day: 20, stars: 30, seen: 15, taler: 5000, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), friends: {}, wishSeen: true, ...o });
const NEU = ['gartenzaun', 'vogelhaus', 'springbrunnen', 'spielplatz', 'ententeich', 'rosenbogen', 'jackistatue'];
const ALL = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];

// ---------- 1. Neue Deko in der Bau-Leiste ----------
{
  const lots = ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'reihenhaus'];
  const shops = Object.fromEntries(ALL.slice(0, 6).map((m) => [m, shop({})]));
  await seed({
    v: 3, mode: 'bahnhof', shops, stadt: 20000, know: 15, news: 15, miles: ALL.map((m) => `${m}-sterne`), started: true, sahne: 5, sahneSpent: 0, perks: {},
    erfolge: [], tutDone: true, won: false, marktOpen: true, hubSeen: true, ...base, ...shop({ stars: 10 }), story,
    city: {
      built: { kuhweide: 2, bauernhaus: 2, schreinerei: 1, baeckerei: 1, reihenhaus: 2 }, lots, plans: [], progress: {}, goals: ALL.map(() => true), shipped: ALL, feste: [], kampf: { seen: true },
      made: { kuhweide: 0 }, stock: {}, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [], tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {},
    },
  });
  await toMap();
  const inShop = await C('return c.dekoShop(window.__city.src).map((d) => d.id);').catch(() => null);
  check(Array.isArray(inShop) && NEU.every((id) => inShop.includes(id)), 'mit allen Vierteln: alle sieben neuen Stücke zu kaufen', inShop);
  await p.evaluate(`${M}.enterBuild()`); await p.waitForTimeout(600);
  await p.evaluate(`(() => { const m = ${M}; m.barScroll = -99999; m.drawBar(); })()`); await p.waitForTimeout(400);
  const seen = await p.evaluate(`${M}.shopAt.map((x) => x.id)`);
  check(seen.includes('jackistatue') && seen.some((id) => NEU.includes(id) && id !== 'jackistatue'), 'ganz hinten in der Leiste: neue Deko mit der Jacki-Statue', seen);
  const names = await allTexts('Map');
  const want = await p.evaluate((ids) => ids.map((id) => window.__game.scene.getScene('Map').houseName(id)), seen.filter((id) => NEU.includes(id)));
  // Hochkant zeigen die Kärtchen seit 0.99.54 nur das Bild, der Name steht über der Leiste, sobald man eins nimmt.
  if (!P) check(want.every((n) => names.includes(n) || names.some((t) => t.startsWith(n.slice(0, 6)))), 'Kärtchen mit den Namen der neuen Deko', want);
  check(!(await outside('Map')).length, 'Leiste: Text passt ins Bild', await outside('Map'));
  await shot('1_leiste');
  const statue = (await p.evaluate(`${M}.shopAt.find((x) => x.id === 'jackistatue')`));
  await tap(statue, 400);
  check(JSON.stringify(await p.evaluate(`${M}.probeBuild().pick`)) === JSON.stringify({ kind: 'buy', id: 'jackistatue' }), 'Tipp wählt die Jacki-Statue');
  const hinweis = await allTexts('Map'), sie = await p.evaluate(() => window.__game.scene.getScene('Map').houseName('jackistatue'));
  check(hinweis.some((t) => t.includes(sie)), 'Der Name der Statue steht da', [sie, hinweis]);
  const free = await p.evaluate(`${M}.probeBuild().free`);
  check(!!free, 'es gibt ein freies Feld', free);
  const before = await sv();
  const res0 = await C('return c.cityBonus(city).residents;');
  const cost = statue.cost;
  await p.evaluate(`${M}.setView(${(free.c + 0.5) * 96}, ${(free.r + 0.5) * 96}, 0.9)`); await p.waitForTimeout(400);
  await tap(await p.evaluate(`${M}.toScreen(${(free.c + 0.5) * 96}, ${(free.r + 0.5) * 96})`), 600);
  let s = await sv();
  const res1 = await C('return c.cityBonus(city).residents;');
  check(s.city.built.jackistatue === 1 && s.stadt === before.stadt - cost && cost === 300, 'Jacki-Statue für 300 Taler aus der Stadtkasse gekauft', { built: s.city.built.jackistatue, stadt: [before.stadt, s.stadt], cost });
  check(s.city.town.placed.some((h) => h.id === 'jackistatue' && h.c === free.c && h.r === free.r), 'und gleich aufgestellt', free);
  check(res1 - res0 >= 12, 'zwölf Einwohner mehr (und etwas Wohlfühl-Bonus, wenn ein Haus daneben steht)', { res0, res1 });
  check(s.city.album.jackistatue === 1, 'Stadtchronik kennt die Statue', s.city.album);
  const chron = await C("return c.albumEntries(city).filter((e) => e.kind === 'deko').map((e) => e.id);");
  check(NEU.every((id) => chron.includes(id)), 'Stadtchronik hat Seiten für alle neuen Stücke', chron);
  await p.evaluate(`${M}.exitBuild()`); await p.waitForTimeout(500);
  await p.evaluate(`${M}.setView(${(free.c + 0.5) * 96}, ${(free.r + 0.5) * 96}, 1.4)`); await p.waitForTimeout(700);
  await shot('2_statue');
  check((await stored()).city.built.jackistatue === 1, 'gespeichert');
}

// ---------- 2. Erster Hofladen: nur „Schild & Ausstattung“ ist offen ----------
/** Ein Spieltag im Laden: Spiel starten, Tag gleich enden lassen, warten auf den Laden. */
const playToShop = async () => {
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Menu') || window.__game.scene.isActive('Map')), 15000);
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').sys.settings.status === 5), 15000);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); if (c) c.emit('pointerdown'); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { window.__game.scene.getScene('Game').timeLeft = 0.01; });
  await shopReady();
  await p.waitForTimeout(1500);
};
const hofSave = (o) => ({
  v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ['erster'], tutDone: true, won: false,
  marktOpen: false, hubSeen: false, ...base, ...shop({ day: 9, stars: 3, taler: 3000 }), story, ...o,
});
const wort = (...z) => z[['de', 'en', 'es', 'ru'].indexOf(L)];
const T = { einr: await tr('Einrichten'), gewohnt: await tr('Gewohnt'), on: `✓ ${await tr('Eingerichtet')}`, waehlen: await tr('Wählen'),
  selbst: wort('Selbst einrichten', 'Design your shop', 'Diseña tu tienda', 'Обустрой магазин'), schild: wort('Schild & Ausstattung', 'Sign & decor', 'Letrero y adornos', 'Вывеска и декор') };
/** Ein Bild im Regal antippen, danach steht unten sein Knopf. */
const zeig = async (id) => { if ((await p.evaluate(`${S}.wahl`)) !== `ev:${id}`) await tap(await p.evaluate(`${S}.spots['ev:${id}']`), 300); };
await seed(hofSave({}));
await playToShop();
let tb = await btn('Shop', T.einr);
check(!!tb && tb.on && !tb.pulse, 'erster Hofladen mit wenigen Sternen: Reiter „Einrichten“ ist da, macht aber nicht auf sich aufmerksam', tb);
check(!!(await btn('Shop', await tr('Sortierer'))) && !!(await btn('Shop', await tr('Helfer'))), 'die gewohnten Reiter sind da');
await tap(tb, 900);
check((await p.evaluate(`${S}.tab`)) === 'einrichten' && (await p.evaluate(`${S}.wahl`)) === 'ev:gewohnt' && (await allTexts('Shop')).includes(T.on), 'gewählt ist das Gewohnte, es ist eingerichtet');
for (const [id, ab] of [['hof_stube', 10], ['hof_wiese', 20]]) {
  await zeig(id);
  const zu = await btn('Shop', await tr('ab ★ {0}', ab));
  check((await p.evaluate(`${S}.wahl`)) === `ev:${id}` && !!zu && !zu.on && !(await btn('Shop', T.waehlen)), `${id}: „ab ★ ${ab}“, nicht zu drücken`, zu);
}
const eigen = await btn('Shop', `${T.selbst} · ${await tr('ab ★ {0}', 10)}`);
check(!!eigen && !eigen.on, '„Selbst einrichten“ sagt, dass es ab 10 Sternen geht', eigen);
check(!(await outside('Shop')).length, 'Einrichten am Anfang: Text passt ins Bild', await outside('Shop'));
const anfang = (await sv()).laden;
check(!anfang.seen.length && !anfang.owned.length && !Object.keys(anfang.on).length, 'nichts gilt als gesehen oder gewählt: Der Punkt kommt später noch', anfang);
await shot('2b_anfang');
const st = await btn('Shop', T.schild);
check(!!st && st.on, '„Schild & Ausstattung“ ist offen', st);
if (st) await tap(st, 700);
check(await p.evaluate(`!!${S}.probe && !${S}.probe.morgen`) && (await p.evaluate(`${S}.children.list.filter((o) => /^stil-schild-\\d$/.test(o.name)).length`)) === 4, 'ein Tipp öffnet die Auswahl der Schilder');
check((await allTexts('Shop')).filter((x) => x === wort('Geschenk', 'Gift', 'Regalo', 'Подарок')).length === 3, 'Omas Schild ist noch zu haben: drei Schilder als Geschenk');
check(!(await outside('Shop')).length, 'Schild & Ausstattung: Text passt ins Bild', await outside('Shop'));
await shot('2c_schild');

// ---------- 3. Hofladen mit 12 Sternen: einrichten ----------
await seed(hofSave({ stars: 12 }));
await playToShop();
tb = await btn('Shop', T.einr);
check(!!tb && tb.pulse, 'Reiter „Einrichten“ ist da und macht auf sich aufmerksam', tb);
await shot('3_laden');
await tap(tb, 900);
check((await p.evaluate(`${S}.tab`)) === 'einrichten', 'Reiter „Einrichten“ ist offen');
let s = await sv();
check(s.laden.seen.includes('hof_stube') && !s.laden.seen.includes('hof_wiese'), 'die Bauernstube gilt als gesehen, die Wiese ist noch gesperrt', s.laden);
const tx = await allTexts('Shop');
const nm = { stube: await tr('Bauernstube'), wiese: await tr('Blumenwiese') };
check(tx.includes(T.gewohnt) && tx.includes(nm.stube) && tx.includes(nm.wiese), 'Gewohnt, Bauernstube, Blumenwiese', tx.slice(-14));
const buyB = await btn('Shop', T.waehlen);
check((await p.evaluate(`${S}.wahl`)) === 'ev:hof_stube' && !!buyB && buyB.on, 'Bauernstube ist vorausgewählt: Knopf „Wählen“ (kein Preis)', buyB);
await zeig('gewohnt');
check((await allTexts('Shop')).includes(T.on) && !(await btn('Shop', T.waehlen)), 'das Gewohnte ist eingerichtet');
await zeig('hof_wiese');
const lockB = await btn('Shop', await tr('ab ★ {0}', 20));
check((await p.evaluate(`${S}.previewOpen`)) === '', 'der erste Tipp wählt nur aus');
check(!tx.includes(await tr('{0} Taler', 400)), 'kein Taler-Preis im Reiter');
check(!!lockB && !lockB.on, 'Blumenwiese: „ab ★ 20“, nicht zu drücken', lockB);
check(!(await outside('Shop')).length, 'Einrichten: Text passt ins Bild', await outside('Shop'));
await shot('4_einrichten');
// Große Vorschau
await tap(await p.evaluate(`${S}.spots['ev:hof_wiese']`), 600);
check((await p.evaluate(`${S}.previewOpen`)) === 'hof_wiese', 'Zweiter Tipp aufs Bild: große Vorschau der Blumenwiese, auch wenn sie gesperrt ist');
check(!(await outside('Shop')).length, 'Vorschau: Text passt ins Bild', await outside('Shop'));
await shot('5_vorschau');
await tap({ x: 40, y: 40 }, 500);
check((await p.evaluate(`${S}.previewOpen`)) === '', 'ein Tipp schließt die Vorschau');
check((await sv()).laden.owned.length === 0, 'dabei wird nichts gewählt');
// Wählen
const t0 = (await sv()).taler;
await zeig('hof_stube');
await tap(buyB, 900);
s = await sv();
check(s.taler === t0 && s.laden.owned.join() === 'hof_stube' && s.laden.on.hof === 'hof_stube', 'Bauernstube gewählt und eingerichtet, die Ladenkasse bleibt gleich', { taler: [t0, s.taler], laden: s.laden });
check((await stored()).laden.on.hof === 'hof_stube', 'gespeichert');
check((await p.evaluate(`${S}.flash`)) === '' || (await allTexts('Shop')).includes(await tr('Eingerichtet: {0}', nm.stube)), 'Tafel oben: „Eingerichtet: Bauernstube“');
const an = (await allTexts('Shop')).includes(T.on);
await zeig('gewohnt');
check(an && !!(await btn('Shop', T.waehlen)), 'Bauernstube eingerichtet, Gewohnt lässt sich wieder wählen');
await shot('6_gewaehlt');
// Nächster Tag: der Laden sieht anders aus
await tap(await btn('Shop', await tr('Nächster Tag')), 300);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').sys.settings.status === 5), 15000);
await p.waitForTimeout(1500);
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); if (c) c.emit('pointerdown'); });
await p.waitForTimeout(600);
let g = await p.evaluate(`(() => { const g = ${G}; return { wall: g.fur.wall.pattern, floor: g.fur.floor.pattern, plants: g.children.list.filter((o) => o.name === 'pflanze').map((o) => o.texture.key), th: g.th.wall }; })()`);
check(g.wall === 'karo' && g.floor === 'dielen' && g.plants.join() === 'lp_geranie,lp_kraeuter,lp_geranie', 'Spieltag: Karo-Wand, Dielen, Geranien und Kräuter am Fenster', g);
const plantsIn = await p.evaluate(`${G}.children.list.filter((o) => o.name === 'pflanze').every((o) => { const b = o.getBounds(); return b.x >= 0 && b.right <= ${G}.scale.width && b.y >= 0; })`);
check(plantsIn, 'Pflanzen ganz im Bild');
await shot('7_spieltag');
// Zurück zum Gewohnten
await p.evaluate(() => { window.__game.scene.getScene('Game').timeLeft = 0.01; });
await shopReady(); await p.waitForTimeout(1500);
if ((await p.evaluate(`${S}.tab`)) !== 'einrichten') await tap(await btn('Shop', T.einr), 900);
await zeig('gewohnt');
await tap(await btn('Shop', T.waehlen), 900);
s = await sv();
check(!s.laden.on.hof && s.laden.owned.join() === 'hof_stube' && s.taler >= t0, 'wieder „Gewohnt“: kostet nichts, die Bauernstube bleibt frei', s.laden);
await tap(await btn('Shop', await tr('Nächster Tag')), 300);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').sys.settings.status === 5), 15000);
await p.waitForTimeout(1200);
g = await p.evaluate(`(() => { const g = ${G}; return { wall: g.fur.wall.pattern, plants: g.children.list.filter((o) => o.name === 'pflanze').length }; })()`);
check(g.wall === 'streifen' && g.plants === 0, 'Spieltag wie gewohnt: Streifen, keine Pflanzen', g);

// ---------- 4. Alter Stand ohne Einrichtung im Dorfladen ----------
{
  const old = {
    v: 3, mode: 'dorf', shops: { hof: shop({}) }, stadt: 500, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 5, sahneSpent: 0, perks: {},
    erfolge: ['erster'], tutDone: true, won: false, marktOpen: true, hubSeen: true, ...base, ...shop({ day: 4, stars: 6, taler: 8000 }), story,
    city: { built: { kuhweide: 1 }, lots: ['kuhweide'], goals: [true], feste: [], kampf: { seen: true } },
  };
  await seed(old);
  s = await sv();
  check(s.laden && s.laden.owned.length === 0 && Object.keys(s.laden.on).length === 0, 'alter Stand: nichts eingerichtet', s.laden);
  await playToShop();
  tb = await btn('Shop', T.einr);
  check(!!tb && !tb.pulse, 'Hofladen geschafft: Reiter „Einrichten“ ist da, ohne Punkt', tb);
  await tap(tb, 900);
  const looks = await p.evaluate(`Object.keys(${S}.spots).filter((k) => k.startsWith('ev:') && k !== 'ev:gewohnt').map((k) => k.slice(3))`);
  await zeig(looks[0]);
  const l1 = await btn('Shop', await tr('ab ★ {0}', 15));
  await zeig(looks[1]);
  const l2 = await btn('Shop', await tr('ab ★ {0}', 30));
  check(!!l1 && !l1.on && !!l2 && !l2.on, 'Dorfladen: Looks ab 15 und 30 Sternen, noch gesperrt', [l1, l2]);
  check(!(await outside('Shop')).length, 'Einrichten im Dorfladen: Text passt ins Bild', await outside('Shop'));
  await shot('8_dorf');
  // Ein Look aus dem Hofladen bleibt dort und wirkt hier nicht
  const theme = await p.evaluate(`window.__einrichtung.furnishFor('dorf').look`);
  check(theme === null, 'Dorfladen ohne Look');
}

const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(!miss.length, 'keine fehlenden Übersetzungen', miss);
console.log('missing', JSON.stringify(miss));
console.log('errors', JSON.stringify(errs));
await b.close();
if (errs.length) console.log('FEHLER Seitenfehler', errs.length);
if (fails.length || errs.length) { console.log(`FEHLER (${fails.length}):`, fails.join(' | ')); process.exit(1); }
console.log('ALLES OK');
