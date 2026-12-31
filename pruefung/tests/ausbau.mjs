// Geldsenken, Teil 1 (0.36, Etappe 5), mit dem Teilekauf aus 0.37: Ausbaustufen am Gebäude, Wohlfühl-Bonus, Grundstücke hinter dem Zaun,
// Deko und Wege direkt für Taler aus der Bau-Leiste. Dazu der Umzug eines Stands von vor 0.36.
// node tests/ausbau.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Die Regeln allein prüfen tests/kreis.ts und tests/layout.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `A${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel');
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); };
const M = `window.__game.scene.getScene('Map')`;
const B = `window.__game.scene.getScene('Bauhof')`;
const KEY = 'milchwerk-save-v2';
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, lang: L, ...shop({}), ...o });
const seed = (s) => laden(p, KEY, s);
const live = () => p.evaluate(`(() => { const s = window.__save(); return JSON.parse(JSON.stringify({ city: s.city, stadt: s.stadt, sahne: s.sahne, miles: s.miles })); })()`);
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(600); };
const toMap = async () => { await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Map')); await mapReady(); };
const texts = (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`);
const cardTexts = () => texts(`${M}.card && ${M}.card.parts`);
const cardId = () => p.evaluate(`${M}.card ? ${M}.card.id : null`);
const closeCard = async () => { await p.evaluate(`${M}.closeCard()`); await p.waitForTimeout(250); };
// Der Knopf mit passendem Text auf dem offenen Blatt: Ort und ob er sich drücken lässt.
const cardButton = (re) => p.evaluate(([re]) => {
  const s = window.__game.scene.getScene('Map'); const r = new RegExp(re); let found = null;
  const walk = (o, ox, oy) => { if (o.type !== 'Container') return; if (o.input && o.list.some(c => c.type === 'Text' && r.test(c.text))) found = { x: ox + o.x, y: oy + o.y, on: o.getData('enabled') !== false }; o.list.forEach(c => walk(c, ox + o.x, oy + o.y)); };
  (s.card ? s.card.parts : []).forEach(o => walk(o, 0, 0));
  return found;
}, [re]);
const press = async (re) => { const k = await cardButton(re); if (!k) { console.log('BUTTON NOT FOUND', re); return false; } await tap(k); await p.waitForTimeout(500); return true; };
const T = {
  plot: { de: 'Grundstück', en: 'Lot', es: 'Terreno', ru: 'Надел' }[L],
  buy: 'Kaufen: |Buy: |Comprar: |Купить: ',
  upgrade: 'Ausbauen: |Upgrade: |Mejorar: |Улучшить: ',
  part: 'Teil kaufen: |Buy part: |Comprar pieza: |Купить деталь: ',
  level: (n) => ({ de: `Stufe ${n} von 10`, en: `Level ${n} of 10`, es: `Nivel ${n} de 10`, ru: `Уровень ${n} из 10` }[L]),
  missing: { de: 'fehlt noch im Bauhof', en: 'still missing in the builder’s yard', es: 'aún falta en el almacén de obras', ru: 'ещё нет на стройдворе' }[L],
  ready: { de: 'liegt im Bauhof bereit', en: 'ready in the builder’s yard', es: 'listo en el almacén de obras', ru: 'лежит на стройдворе' }[L],
  top: { de: 'Höchste Stufe erreicht.', en: 'Top level reached.', es: 'Nivel máximo alcanzado.', ru: 'Высший уровень достигнут.' }[L],
  short: { de: 'In der Stadtkasse fehlen', en: 'The town funds are', es: 'Faltan', ru: 'В городской кассе не хватает' }[L],
  comfort: (n) => ({ de: `Wohlfühl-Bonus: +${n} %`, en: `Comfort bonus: +${n}%`, es: `Bono de bienestar: +${n} %`, ru: `Бонус уюта: +${n} %` }[L]),
  store: 'Einlagern|Store|Guardar|На склад',
  rate: { de: '7,2', en: '7.2', es: '7,2', ru: '7,2' }[L],
  tree: { de: 'Baum', en: 'Tree', es: 'Árbol', ru: 'Дерево у дороги' }[L],
  quarter: { de: 'Hofviertel', en: 'Farm quarter', es: 'Barrio de la granja', ru: 'Фермерский квартал' }[L],
};
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
const cellAt = (c, r) => p.evaluate(`${M}.toScreen(${(c + 0.5) * 96}, ${(r + 0.5) * 96})`);
const tapField = async (f) => { await tap(await cellAt(f.c, f.r)); await p.waitForTimeout(350); };
const look = async (f, z = 0.8) => { await p.evaluate(`${M}.setView(${(f.c + 0.5) * 96}, ${(f.r + 0.5) * 96}, ${z})`); await p.waitForTimeout(300); };
const grund = () => p.evaluate(`${M}.probe().tags.filter(t => t.kind === 'grund').map(t => ({ id: t.id, x: t.x, y: t.y, alpha: t.alpha }))`);
const pick = () => p.evaluate(`${M}.probeBuild().pick`);
// Die Bilder in der Leiste sind seit 0.99.54 größer: Was nicht im Bild ist, wird herangeschoben.
const shopAt = (id) => p.evaluate(`(() => { const m = ${M}, da = () => m.shopAt.find((x) => x.id === '${id}'); for (let k = 0; m.building && !da() && k < 40; k++) { m.barScroll = -60 * k; m.drawBarNow(); } return da() || null; })()`);
const C = (body) => p.evaluate(`(() => { const c = window.__city; const s = window.__save(); const city = s.city; ${body} })()`);
const cityBase = {
  goals: goals(2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [], made: { kuhweide: 10 }, stock: {}, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {},
};

// ---------- 1. Ein Stand von vor 0.36: Bebaute Grundstücke gehören der Stadt, Deko zählt für den Preis ----------
const lots = ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'ziegelei', 'eisdiele', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus', 'bauernhaus', 'reihenhaus', 'reihenhaus'];
await seed(v3({ mode: 'markt', stadt: 3000, shops: { hof: shop({}), dorf: shop({ upgrades: {} }) }, city: { ...cityBase, built: { kuhweide: 2, baeckerei: 1, eisdiele: 1, schreinerei: 1, ziegelei: 1, bauernhaus: 4, reihenhaus: 5, brunnen: 1, baum: 2, sitzbank: 1 }, lots, plans: ['baum', 'bauernhaus'], progress: { sitzbank: [1] } } }));
await toMap();
let s = await live();
const land = await p.evaluate(`${M}.t.quarters.map(q => ({ n: q.n, fields: q.fields, plots: q.plots }))`);
const lockedSet = () => p.evaluate(`[...(${M}.open.locked || [])]`);
let locked = await lockedSet();
check(Array.isArray(s.city.plots) && s.city.plots.length === 7 && s.city.plots.flat().length >= 1, 'Alter Stand: Grundstücke, auf denen schon etwas steht, gehören der Stadt', JSON.stringify(s.city.plots));
check(s.city.town.placed.length === lots.length + 1 && s.city.town.placed.every((h) => !locked.includes(`${h.c},${h.r}`)), 'Alles steht, wo es stand, nichts hinter dem Zaun', `${s.city.town.placed.length} Gebäude`);
check(s.city.town.stock.map((x) => x.id).sort().join() === 'baum,baum,sitzbank' && s.city.dekoBought === 3, 'Deko von früher liegt in der Leiste und zählt für den Preis des nächsten Stücks', JSON.stringify([s.city.town.stock, s.city.dekoBought]));
check(!s.city.plans.includes('baum') && s.city.plans.includes('bauernhaus') && s.city.board.some((x) => x && x.chain === 'holz' && x.tier === 2), 'Der Bauplan für Deko ist weg, sein Teil liegt wieder auf dem Brett', JSON.stringify([s.city.plans, s.city.board.filter(Boolean)]));
check(locked.length === 7 * 20 - 4 * s.city.plots.flat().length, 'Die übrigen Grundstücke liegen hinter dem Zaun', String(locked.length));
await p.evaluate(`${M}.enterBuild()`); await p.waitForTimeout(500);
let sa = await shopAt('baum');
const want3 = await C(`return c.dekoCost(city, c.building('baum'));`);
check(!!sa && sa.cost === want3 && want3 === 60, 'Der nächste Baum kostet nach drei Stück Deko 60 statt 50 Taler', JSON.stringify(sa));
await shot('1alt');

// ---------- 2. Grundstücke: Preisschild, Blatt, kaufen ----------
// Ein aufgeräumter Stand ab 0.36: ein Bauernhaus mit einem freien Feld daneben, noch kein Grundstück gekauft.
const F0 = land[0].fields.slice(0, 12);
const F1 = land[1].fields.slice(0, 12);
const near = (a, c) => a !== c && Math.abs(a.c - c.c) <= 1 && Math.abs(a.r - c.r) <= 1;
// Der Baum steht neben oder hinter dem Haus, nicht davor: So bleibt das Haus frei zum Antippen. Aus demselben Grund
// kommt auf die zwei Felder vor dem Haus nichts.
const pair = F0.flatMap((a) => F0.filter((c) => near(a, c) && c.r <= a.r).map((c) => [a, c]))[0];
const [hf, df] = pair;
const front = (f) => (f.c === hf.c && f.r > hf.r && f.r <= hf.r + 2 ? 1 : 0);
const rest = F0.filter((f) => f !== hf && f !== df).sort((x, y) => front(x) - front(y));
const has = (fs, c, r) => fs.some((f) => f.c === c && f.r === r);
const big = F1.find((f) => has(F1, f.c + 1, f.r) && has(F1, f.c, f.r + 1) && has(F1, f.c + 1, f.r + 1));
const town = {
  placed: [
    { uid: 1, id: 'bauhof', c: rest[0].c, r: rest[0].r, level: 1 }, { uid: 2, id: 'bauernhaus', c: hf.c, r: hf.r, level: 1 }, { uid: 3, id: 'bauernhaus', c: rest[1].c, r: rest[1].r, level: 1 },
    { uid: 4, id: 'kuhweide', c: rest[2].c, r: rest[2].r, level: 1 }, { uid: 5, id: 'kuhweide', c: rest[3].c, r: rest[3].r, level: 1 }, { uid: 6, id: 'schreinerei', c: rest[4].c, r: rest[4].r, level: 1 },
    { uid: 7, id: 'brunnen', c: big.c, r: big.r, level: 1 },
  ],
  stock: [], uid: 8,
};
await seed(v3({ mode: 'markt', stadt: 400, shops: { hof: shop({}), dorf: shop({ upgrades: {} }) }, city: { ...cityBase, made: { kuhweide: 0 }, built: { bauernhaus: 2, kuhweide: 2, schreinerei: 1, brunnen: 1 }, lots: [], plans: [], progress: {}, board: [], town, plots: [[], [], [], [], [], [], []], dekoBought: 0 } }));
await toMap();
s = await live();
check(s.city.town.placed.length === 7 && s.city.town.stock.length === 0 && s.city.plots.flat().length === 0, 'Stand ab 0.36: alles steht, kein Grundstück gekauft', JSON.stringify([s.city.town.placed.length, s.city.town.stock, s.city.plots]));
check((await grund()).every((t) => t.alpha === 0), 'Außerhalb des Bau-Modus sind die Preisschilder nicht zu sehen');
const mid0 = () => p.evaluate(`(() => { const s = ${M}; const q = s.t.quarters[0]; s.setView(q.mid.x, q.mid.y, 0.7); })()`).then(() => p.waitForTimeout(300));
await mid0();
await p.evaluate(`${M}.enterBuild()`); await p.waitForTimeout(600);
let signs = await grund();
const mine = (ts) => ts.filter((t) => t.id.startsWith('0:')).map((t) => t.id).sort().join();
check(mine(signs) === '0:0,0:1,0:2,0:3,0:4' && signs.every((t) => t.alpha === 1), 'Im Bau-Modus trägt jedes der fünf Grundstücke im Hofviertel ein Preisschild', JSON.stringify(signs.map((t) => t.id)));
// Ein Feld hinter dem Zaun, das nicht hinter einem Gebäude liegt.
const openField = async (cells) => { for (const f of cells) { const hit = await p.evaluate(`(() => { const s = ${M}; const h = s.houseAt({ x: ${(f.c + 0.5) * 96}, y: ${(f.r + 0.5) * 96} }); return h ? h.id : null; })()`); if (!hit) return f; } return cells[0]; };
const pf = await openField(land[0].plots[0]);
await tapField(pf);
let ct = await cardTexts();
check((await cardId()) === 'grund' && ct.includes(T.plot) && ct.some((x) => x.includes(T.quarter)) && ct.some((x) => x.includes('500')), 'Ein Tipp auf ein Feld hinter dem Zaun öffnet das Blatt zum Grundstück', JSON.stringify(ct));
let kb = await cardButton(T.buy);
check(!!kb && !kb.on && ct.some((x) => x.includes(T.short) && x.includes('100')), 'Mit 400 Talern: Der Knopf ist grau, es fehlen 100', JSON.stringify(ct));
await shot('2grund_knapp');
await tap(kb); await p.waitForTimeout(400);
s = await live();
check(s.stadt === 400 && s.city.plots[0].length === 0, 'Ein Tipp auf den grauen Knopf kauft nichts');
await closeCard();
await p.evaluate(`(() => { window.__save().stadt = 2000; ${M}.setKasse(2000); })()`);
// Diesmal über das Preisschild.
await mid0();
signs = await grund();
const sign0 = signs.find((t) => t.id === '0:0');
await tap({ x: sign0.x, y: sign0.y }); await p.waitForTimeout(450);
ct = await cardTexts();
kb = await cardButton(T.buy);
check((await cardId()) === 'grund' && !!kb && kb.on && !ct.some((x) => x.includes(T.short)), 'Ein Tipp auf das Preisschild öffnet dasselbe Blatt, mit 2.000 Talern ist der Knopf grün', JSON.stringify(ct));
await shot('2grund');
await press(T.buy);
s = await live();
locked = await lockedSet();
check(s.stadt === 1500 && s.city.plots[0].join() === '0' && (await cardId()) === null, 'Gekauft: 500 Taler weniger, das Grundstück gehört der Stadt', JSON.stringify([s.stadt, s.city.plots[0]]));
check(land[0].plots[0].every((f) => !locked.includes(`${f.c},${f.r}`)) && locked.length === 7 * 20 - 4, 'Seine vier Felder sind jetzt Bauland');
await mid0();
signs = await grund();
check(mine(signs) === '0:1,0:2,0:3,0:4' && (await C(`return c.plotCost(city, 0);`)) === 1000, 'Sein Schild ist weg, das nächste Grundstück im Hofviertel kostet 1.000 Taler', JSON.stringify(signs.map((t) => t.id)));
await shot('2gekauft');

// ---------- 3. Deko und Wege direkt für Taler ----------
const shopIds = await p.evaluate(`${M}.shopAt.map(x => x.id + ':' + x.cost)`);
// Seit 0.68 (mehr Deko) folgen dahinter die neuen Stücke der geschafften Viertel. Wie viele davon zu sehen sind, hängt von der Breite der Leiste ab.
const NEW_DEKO = { gartenzaun: 30, vogelhaus: 80, springbrunnen: 150, spielplatz: 250 };
check(shopIds.slice(0, 3).join() === 'weg:20,baum:50,sitzbank:80' && shopIds.slice(3).every((x) => NEW_DEKO[x.split(':')[0]] === Number(x.split(':')[1])), 'In der Bau-Leiste gibt es Weg, Baum und Sitzbank für 20, 50 und 80 Taler, dahinter die neue Deko', shopIds.join());
sa = await shopAt('baum');
await tap(sa); await p.waitForTimeout(350);
check(JSON.stringify(await pick()) === JSON.stringify({ kind: 'buy', id: 'baum' }), 'Ein Tipp auf das Kärtchen wählt den Baum', JSON.stringify(await pick()));
await look(df, 0.8);
await tapField(df);
s = await live();
check(s.stadt === 1450 && s.city.built.baum === 1 && s.city.dekoBought === 1 && s.city.town.placed.some((h) => h.id === 'baum' && h.c === df.c && h.r === df.r) && s.city.town.stock.length === 0, 'Ein Tipp auf ein freies Feld kauft den Baum und stellt ihn gleich auf', JSON.stringify([s.stadt, s.city.built.baum]));
check(JSON.stringify(await pick()) === JSON.stringify({ kind: 'buy', id: 'baum' }), 'Der Baum bleibt gewählt, für den nächsten');
await tapField(df);
check((await live()).city.dekoBought === 1, 'Auf ein belegtes Feld geht kein zweiter');
// Wege auf das neue Grundstück: Sie verbinden sich.
sa = await shopAt('weg');
await tap(sa); await p.waitForTimeout(350);
await look(land[0].plots[0][0], 0.8);
const before = (await live()).stadt;
for (const f of land[0].plots[0].slice(0, 3)) await tapField(f);
s = await live();
const paid = before - s.stadt;
const pathN = await p.evaluate(`${M}.paths.length`);
check(s.city.built.weg === 3 && s.city.dekoBought === 4 && pathN === 3 && paid >= 60 && paid <= 75, 'Drei Wege gekauft: Jeder steht auf seinem Feld, zusammen rund 60 Taler', JSON.stringify([s.city.built.weg, pathN, paid]));
const shown = await p.evaluate(`${M}.shopAt.map(x => x.cost)`);
const costs = await C(`return ${M}.shopAt.map((x) => c.dekoCost(city, c.building(x.id)));`);
check(shown.join() === costs.join() && costs[1] > 50 && costs[2] > 80, 'Nach vier Stück sind alle Sorten teurer, die Leiste zeigt die neuen Preise', JSON.stringify([shown, costs]));
await shot('3deko');
// Hinter dem Zaun wird nichts gekauft: Der Tipp öffnet das Grundstück.
const pf2 = await openField(land[0].plots[1]);
await look(pf2, 0.8);
await tapField(pf2);
check((await cardId()) === 'grund' && (await live()).city.dekoBought === 4, 'Mit gewähltem Weg: Ein Tipp hinter den Zaun öffnet das Grundstück und kauft nichts');
await closeCard();
// Ohne Taler kein Weg.
await p.evaluate(`(() => { window.__save().stadt = 5; ${M}.setKasse(5); })()`);
await look(land[0].plots[0][3], 0.8);
await tapField(land[0].plots[0][3]);
s = await live();
check(s.stadt === 5 && s.city.dekoBought === 4 && !s.city.town.placed.some((h) => h.c === land[0].plots[0][3].c && h.r === land[0].plots[0][3].r), 'Reichen die Taler nicht, wird nichts gekauft und nichts aufgestellt');
await p.evaluate(`(() => { window.__save().stadt = 5000; ${M}.setKasse(5000); ${M}.exitBuild(); })()`); await p.waitForTimeout(500);

// ---------- 4. Ausbaustufen am Gebäude ----------
const house = (uid) => p.evaluate(`(() => { const h = window.__save().city.town.placed.find(x => x.uid === ${uid}); return h ? { ...h } : null; })()`);
const tapHouse = async (uid) => {
  const h = await house(uid);
  await p.evaluate(`${M}.setView(${(h.c + 0.5) * 96}, ${(h.r + 0.2) * 96}, 0.9)`); await p.waitForTimeout(350);
  await tap(await p.evaluate(`${M}.toScreen(${(h.c + 0.5) * 96}, ${(h.r + 1) * 96 - 30})`)); await p.waitForTimeout(600);
};
const imgKey = (uid) => p.evaluate(`(() => { const h = ${M}.houses.find(x => x.p.uid === ${uid}); return h ? h.img.texture.key : null; })()`);
await tapHouse(2);
ct = await cardTexts();
// Neben dem Haus steht der Baum, je nach Lage des Grundstücks auch einer der Wege.
const cf = Math.round(100 * await C(`return c.comfortOf(city, city.town.placed.find(x => x.uid === 2));`));
const people = (level) => Math.round(20 * [1, 1.2, 1.4, 1.6][level - 1] * (1 + cf / 100));
check((await cardId()) === 'haus' && ct.includes(T.level(1)) && cf >= 5 && cf <= 25 && ct.some((x) => x.includes(T.comfort(cf))) && ct.some((x) => x.includes(`+${people(1)}`)), 'Blatt des Bauernhauses: Stufe 1 von 10, Wohlfühl-Bonus durch die Deko nebenan, entsprechend mehr Einwohner', JSON.stringify([cf, ct]));
kb = await cardButton(T.upgrade);
check(!!kb && kb.on && ct.some((x) => x.includes('150')), 'Ausbauen kostet 150 Taler', JSON.stringify(ct.filter((x) => /150/.test(x))));
await shot('4haus1');
const res0 = await C(`return c.cityBonus(city).residents;`);
await press(T.upgrade);
s = await live();
ct = await cardTexts();
check(s.stadt === 4850 && (await house(2)).level === 2 && (await cardId()) === 'haus' && ct.includes(T.level(2)), 'Ausgebaut: Stufe 2, 150 Taler weniger, das Blatt zeigt die neue Stufe', JSON.stringify([s.stadt, ct.filter((x) => /2/.test(x)).slice(0, 3)]));
const res1 = await C(`return c.cityBonus(city).residents;`);
check(res1 - res0 >= 4 && res1 - res0 <= 6 && ct.some((x) => x.includes(`+${people(2)}`)), 'Die Stadt hat mehr Einwohner: Das Haus bringt auf Stufe 2 ein Fünftel mehr', `${res0} -> ${res1}`);
await press(T.upgrade);
s = await live();
check(s.stadt === 4600 && (await house(2)).level === 3, 'Stufe 3 für 250 Taler');
ct = await cardTexts();
kb = await cardButton(T.upgrade);
let kp = await cardButton(T.part);
check(ct.some((x) => x.includes(T.missing)) && !kb && !!kp && kp.on && ct.some((x) => x.includes('200')), 'Für Stufe 4 braucht es ein Teil aus dem Bauhof: Es fehlt, der Baustoffhandel verkauft es für 200 Taler', JSON.stringify(ct.filter((x) => x.includes(T.missing) || /200/.test(x))));
await shot('4haus3');
const key3 = await imgKey(2);
// Ist das Brett im Bauhof voll, gibt es nichts zu kaufen: Dann bleibt der graue Knopf zum Ausbauen.
await closeCard();
const board0 = await C(`const b = JSON.stringify(city.board); city.board = Array.from({ length: c.CELLS }, (_, i) => city.board[i] || { chain: 'ziegel', tier: 1 }); return b;`);
await tapHouse(2);
kb = await cardButton(T.upgrade);
kp = await cardButton(T.part);
check(!kp && !!kb && !kb.on, 'Volles Brett im Bauhof: kein Kauf, der Knopf zum Ausbauen ist grau', JSON.stringify([kp, kb]));
if (kb) { await tap(kb); await p.waitForTimeout(400); }
check((await house(2)).level === 3 && (await live()).stadt === 4600, 'Ohne das Teil kein Ausbau');
await closeCard();
await p.evaluate(([b]) => { window.__save().city.board = JSON.parse(b); }, [board0]);
// Das Teil im Baustoffhandel kaufen: Es liegt danach auf dem Brett, erst der zweite Druck baut aus.
await tapHouse(2);
await press(T.part);
s = await live();
ct = await cardTexts();
const holz2 = (x) => x && x.chain === 'holz' && x.tier === 2;
check(s.stadt === 4400 && s.city.board.filter(holz2).length === 1 && (await house(2)).level === 3, 'Teil gekauft: 200 Taler weniger, die Balken liegen auf dem Brett, das Haus bleibt auf Stufe 3', JSON.stringify([s.stadt, s.city.board.filter(Boolean)]));
kb = await cardButton(T.upgrade);
check((await cardId()) === 'haus' && ct.some((x) => x.includes(T.ready)) && !!kb && kb.on && !(await cardButton(T.part)), 'Das Blatt sagt, dass das Teil bereitliegt, und bietet jetzt den Ausbau an', JSON.stringify(ct.filter((x) => x.includes(T.ready))));
await press(T.upgrade);
s = await live();
check((await house(2)).level === 4 && s.stadt === 4000 && !s.city.board.some(holz2), 'Stufe 4 für 400 Taler und das Teil');
const key4 = await imgKey(2);
check(!!key3 && !!key4 && key3 !== key4, 'Ab Stufe 4 sieht das Haus anders aus', `${key3} -> ${key4}`);
await shot('4haus4');
// Zu wenig Taler: Das Blatt sagt, was fehlt.
await closeCard();
await p.evaluate(`(() => { window.__save().stadt = 100; ${M}.setKasse(100); })()`);
await tapHouse(2);
ct = await cardTexts();
kb = await cardButton(T.upgrade);
check(ct.some((x) => x.includes(T.short) && x.includes('500')) && !!kb && !kb.on, 'Mit 100 Talern: Für Stufe 5 fehlen 500, der Knopf ist grau', JSON.stringify(ct.filter((x) => x.includes(T.short))));
await closeCard();
await p.evaluate(`(() => { window.__save().stadt = 50000; ${M}.setKasse(50000); })()`);
// Betrieb: mehr Ware je Stunde.
await p.evaluate(`${M}.openHouse(window.__save().city.town.placed.find(x => x.uid === 4))`); await p.waitForTimeout(600);
ct = await cardTexts();
check((await cardId()) === 'haus' && ct.some((x) => x.includes(T.rate)), 'Kuhweide: Stufe 2 bringt 7,2 statt 6 Rohmilch je Stunde', JSON.stringify(ct.filter((x) => x.includes(T.rate))));
await press(T.upgrade);
// Die zweite Kuhweide steht je nach Lage neben einem der Wege: Ihr Wohlfühl-Bonus zählt mit.
const rate = await C(`return { now: c.makeRate(city, 'kuhweide'), want: c.unitsOf(city, 'kuhweide').reduce((a, u) => a + 6 * c.UPGRADE.betrieb[u.level - 1] * (1 + u.comfort), 0), levels: c.unitsOf(city, 'kuhweide').map((u) => u.level).join() };`);
check(Math.abs(rate.now - rate.want) < 0.001 && rate.now >= 13.2 && rate.levels === '2,1' && (await house(4)).level === 2, 'Ausgebaut: Beide Kuhweiden zusammen bringen 13,2 je Stunde oder mit Deko nebenan etwas mehr', JSON.stringify(rate));
await shot('4weide');
await closeCard();
// Wahrzeichen: Sahne-Punkt bei Stufe 5.
await p.evaluate(`window.__save().city.town.placed.find(x => x.uid === 7).level = 4`);
const sahne0 = (await live()).sahne;
await p.evaluate(`${M}.openHouse(window.__save().city.town.placed.find(x => x.uid === 7))`); await p.waitForTimeout(600);
ct = await cardTexts();
check(ct.includes(T.level(4)), 'Milchbrunnen auf Stufe 4', JSON.stringify(ct.slice(0, 6)));
await press(T.upgrade);
s = await live();
check((await house(7)).level === 5 && s.sahne === sahne0 + 1 && s.miles.includes('stadt-brunnen-stufe-5'), 'Stufe 5 am Wahrzeichen bringt einen Sahne-Punkt', JSON.stringify([s.sahne, sahne0]));
await shot('4brunnen');
await closeCard();
// Höchste Stufe.
await p.evaluate(`window.__save().city.town.placed.find(x => x.uid === 3).level = 10`);
await p.evaluate(`${M}.openHouse(window.__save().city.town.placed.find(x => x.uid === 3))`); await p.waitForTimeout(600);
ct = await cardTexts();
check(ct.includes(T.level(10)) && ct.includes(T.top) && !(await cardButton(T.upgrade)) && ct.some((x) => x.includes('+60')), 'Stufe 10: 60 Einwohner, höchste Stufe erreicht, kein Knopf zum Ausbauen mehr', JSON.stringify(ct));
await shot('4stufe10');
await closeCard();

// ---------- 5. Einlagern behält die Stufe ----------
await tapHouse(2);
await press(T.store);
s = await live();
const units = await C(`return c.unitsOf(city, 'bauernhaus');`);
check(s.city.town.stock.some((x) => x.id === 'bauernhaus' && x.level === 4) && !s.city.town.placed.some((h) => h.uid === 2), 'Eingelagert: Das Haus liegt mit Stufe 4 in der Leiste', JSON.stringify(s.city.town.stock));
check(units.map((u) => `${u.level}:${u.comfort}`).join() === '10:0,4:0', 'In der Leiste zählt es weiter mit seiner Stufe, aber ohne Wohlfühl-Bonus', JSON.stringify(units));

// ---------- 6. Im Bauhof gibt es keine Deko mehr ----------
await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Bauhof'));
await p.waitForFunction(() => window.__game.scene.isActive('Bauhof'), null, { timeout: 15000 }).catch(() => console.log('BAUHOF NOT FOUND')); await p.waitForTimeout(800);
let all = [];
for (const tab of ['wohnen', 'betrieb', 'versorgung', 'wahrzeichen']) { await p.evaluate(`${B}.openList('${tab}', true)`); await p.waitForTimeout(250); all = all.concat(await texts(`${B}.children.list`)); }
check(all.length > 20 && !all.includes(T.tree), 'Die Liste der Baupläne im Bauhof führt keine Deko mehr', String(all.length));
await shot('6bauhof');

// ---------- 7. Ein Ausbau erfüllt das Viertel-Ziel: Die Karte feiert gleich ----------
// Dorfviertel: 200 Einwohner, Bäckerei und Milchbrunnen stehen, der Dorfladen ist zweimal beliefert. Es fehlen 8 Einwohner.
const town7 = {
  placed: [
    { uid: 1, id: 'bauhof', c: rest[0].c, r: rest[0].r, level: 1 }, { uid: 2, id: 'reihenhaus', c: hf.c, r: hf.r, level: 1 }, { uid: 3, id: 'reihenhaus', c: rest[1].c, r: rest[1].r, level: 1 },
    { uid: 4, id: 'reihenhaus', c: rest[2].c, r: rest[2].r, level: 1 }, { uid: 5, id: 'reihenhaus', c: rest[3].c, r: rest[3].r, level: 1 }, { uid: 6, id: 'schreinerei', c: rest[4].c, r: rest[4].r, level: 1 },
    { uid: 7, id: 'brunnen', c: big.c, r: big.r, level: 1 }, { uid: 8, id: 'kuhweide', c: rest[5].c, r: rest[5].r, level: 1 }, { uid: 9, id: 'baeckerei', c: rest[6].c, r: rest[6].r, level: 1 },
  ],
  stock: Array.from({ length: 6 }, () => ({ id: 'baum', level: 1 })), uid: 10,
};
await seed(v3({ mode: 'dorf', stadt: 1000, miles: ['hof-sterne', 'dorf-sterne'], shops: { hof: shop({}) }, city: { ...cityBase, goals: goals(1), shipped: ['hof', 'dorf'], made: { kuhweide: 0, baeckerei: 0 }, tally: { orders: 5, ordersWith: {}, delivered: { dorf: 2 }, made: {}, rush: 0 }, built: { reihenhaus: 4, kuhweide: 1, schreinerei: 1, brunnen: 1, baeckerei: 1, baum: 6 }, lots: [], plans: [], progress: {}, board: [], town: town7, plots: [[], [], [], [], [], [], []], dekoBought: 6 } }));
await toMap();
s = await live();
check((await C(`return c.cityBonus(city).residents;`)) === 192 && !s.city.goals[1] && s.city.feste.length === 0, 'Vor dem Ausbau: 192 von 200 Einwohnern, das Ziel im Dorfviertel ist offen', JSON.stringify([s.city.goals, s.city.feste]));
await p.evaluate(`${M}.openHouse(window.__save().city.town.placed.find(x => x.uid === 2))`); await p.waitForTimeout(600);
await press(T.upgrade);
s = await live();
check((await C(`return c.cityBonus(city).residents;`)) === 201 && s.city.goals[1] && s.city.feste.join() === '1' && s.stadt === 700, 'Ein Reihenhaus auf Stufe 2 (300 Taler): 201 Einwohner, das Ziel ist erfüllt', JSON.stringify([s.city.goals, s.city.feste, s.stadt]));
await p.waitForFunction(() => !!window.__game.scene.getScene('Map').festGo, null, { timeout: 12000 }).catch(() => console.log('FEST NOT FOUND')); await p.waitForTimeout(700);
check(!!(await p.evaluate(`${M}.festGo`)) && (await house(2)).level === 2, 'Die Karte baut sich neu auf und feiert das Viertelfest');
await shot('7fest');

const miss = await p.evaluate(`[...window.__i18n.missing]`); const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
check(!miss.length && !table.length && !errs.length, 'Texte und Fehler');
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
