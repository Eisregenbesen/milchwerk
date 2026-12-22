// Karte nach dem Handy-Test (0.40): Selbst gebaute Wege schließen an die Hauptstraße an, die Blasen der Betriebe sitzen dicht
// über ihren Gebäuden, und jedes Gebäude mit festem Körper steht auf einem Fundament, das gerade auf dem Boden liegt.
// node tests/karte.mjs <port|land>   (URL= für einen anderen Build)
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `Ka${fmt[0]}`;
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
const KEY = 'milchwerk-save-v2';
const ALL = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, lang: L, ...shop({}), ...o });
const seed = async (s) => { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, s]); await p.reload(); await p.waitForTimeout(1300); };
const live = () => p.evaluate(`(() => { const s = window.__save(); return JSON.parse(JSON.stringify({ city: s.city, stadt: s.stadt, sahne: s.sahne })); })()`);
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(600); };
const toMap = async () => { await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Map')); await mapReady(); };
const texts = (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`);
const cardTexts = () => texts(`${M}.card && ${M}.card.parts`);
const cardId = () => p.evaluate(`${M}.card ? ${M}.card.id : null`);
const closeCard = async () => { await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(250); };
const C = (body) => p.evaluate(`(() => { const c = window.__city; const s = window.__save(); const city = s.city; ${body} })()`);
const sep = L === 'en' ? ',' : L === 'ru' ? '\u00a0' : '.';
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
const has = (list, ...parts) => list.some((x) => parts.every((q) => x.includes(q)));
const btns = () => p.evaluate(`${M}.hubBtns.map(b => ({ ...b }))`);
const btn = async (kind, id) => (await btns()).find((x) => x.kind === kind && x.id === id) || null;
const hub = async (tab) => { await p.evaluate(`${M}.openHub('${tab}', false)`); await p.waitForTimeout(400); };
const hubTap = async (kind, id, wait = 450) => { const k = await btn(kind, id); if (!k) { console.log('BUTTON NOT FOUND', kind, id); return false; } await tap(k); await p.waitForTimeout(wait); return true; };
const probe = () => p.evaluate(`${M}.probe()`);
// Rechnet die Stadt nach und zeichnet neu, wie es die Karte alle paar Sekunden tut.
const tick = async () => { await p.evaluate(`${M}.goodsTick()`); await p.waitForTimeout(250); };
// Wer welchen Wunsch trägt: [Wunsch, Gast?, x, y] je Fußgänger mit Wunsch.
const carriers = () => p.evaluate(`${M}.walkers.filter(w => w.wish !== null).map(w => ({ wish: w.wish, guest: w.guest, x: w.fx, y: w.fy }))`);
const bubble = async (id) => (await probe()).tags.find((t) => t.kind === 'wunsch' && t.id === String(id)) || null;
// Rückt den Fußgänger mit diesem Wunsch in die Bildmitte.
const lookAt = async (id, z = 0.9) => { const w = (await carriers()).find((x) => x.wish === id); if (!w) { console.log('WALKER NOT FOUND', id); return; } await p.evaluate(`${M}.setView(${w.x}, ${w.y}, ${z})`); await p.waitForTimeout(300); };
const floats = () => p.evaluate(`${M}.children.list.filter(o => o.type === 'Text' && o.depth === 3000).map(o => o.text)`);
const crates = (s) => s.city.board.filter(Boolean).length + Object.values(s.city.ramp).reduce((a, x) => a + (x || 0), 0);
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));
const cityA = {
  goals: goals(2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus'],
  made: {}, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {},
};
await seed(v3({ mode: 'markt', stadt: 40000, taler: 9000, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], shops: { hof: shop({ taler: 3000 }), dorf: shop({ upgrades: {}, taler: 4000 }) }, city: cityA }));
await toMap();
let s = await live();
const T = `window.__town`;
const F = 96;
const ROAD_W = 60;
// Die Wegstücke, die über ihr Feld hinaus bis zur Hauptstraße reichen: Lage und Größe in Weltpunkten.
const stubs = () => p.evaluate(`${M}.pathLayer.list.filter(o => o.isCropped).map(o => ({ x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o._crop.width * o.scaleX), h: Math.round(o._crop.height * o.scaleY) }))`);
const lay = (cells) => p.evaluate(`(() => { const L = ${T}.layout; L.placed = L.placed.filter(q => q.id !== 'weg'); for (const [c, r] of ${JSON.stringify(cells)}) L.placed.push({ uid: L.uid++, id: 'weg', c, r, level: 1 }); ${M}.buildHouses(); })()`);
const road = await p.evaluate(`${M}.t.roadCells.map(q => q.c + ',' + q.r)`);
const placed0 = await p.evaluate(`${T}.layout.placed.map(q => q.c + ',' + q.r)`);
check(['8,41', '8,39', '10,35', '9,35'].every((k) => road.includes(k)) && !['9,41', '10,41', '7,39', '10,36'].some((k) => road.includes(k) || placed0.includes(k)), 'Die Hauptstraße läuft durch Spalte 8 und Zeile 35, die Felder daneben sind frei');

// ---------- 1. Wege schließen an die Hauptstraße an ----------
await lay([[9, 41], [10, 41], [7, 39], [10, 36]]);
let st = await stubs();
// Straßenmitte in Spalte 8 liegt bei x = 816, ihr Belag reicht von 786 bis 846. In Zeile 35 liegt die Mitte bei y = 3408, der Belag bis 3438.
const west = st.find((o) => o.y === 41 * F && o.x + o.w === 9 * F);
const east = st.find((o) => o.y === 39 * F && o.x === 8 * F);
const north = st.find((o) => o.x === 10 * F && o.y + o.h === 36 * F);
check(st.length === 3 && !!west && !!east && !!north, 'Drei Wege liegen neben der Hauptstraße, jeder bekommt ein Anschlussstück', JSON.stringify(st));
check(!!west && west.x <= 846 - 3 && west.x >= 816 && west.h === F, 'Von rechts reicht der Weg bis auf den Belag der Straße', JSON.stringify(west));
check(!!east && east.x + east.w >= 786 + 3 && east.x + east.w <= 816 && east.h === F, 'Von links ebenso', JSON.stringify(east));
check(!!north && north.y <= 3438 - 3 && north.y >= 3408 && north.w === F, 'Von unten reicht er bis auf die Straße, die quer darüber läuft', JSON.stringify(north));
const keys = await p.evaluate(`${M}.paths.map(x => [x.p.c, x.p.r, x.img.texture.key])`);
const maskOf = (c, r) => Number((keys.find((k) => k[0] === c && k[1] === r) || [0, 0, 'x_0'])[2].split('_').pop());
check((maskOf(9, 41) & 8) === 8 && (maskOf(9, 41) & 2) === 2 && (maskOf(10, 41) & 8) === 8 && (maskOf(10, 41) & 2) === 0, 'Die Wegstücke selbst zeigen zur Straße und zueinander', JSON.stringify(keys));
await p.evaluate(`${M}.setView(9.3 * 96, 40.4 * 96, 1.4)`); await p.waitForTimeout(500);
await shot('1anschluss');
// Der Weg ohne Straße nebenan bleibt, wie er ist. Ohne die Wege an der Straße gibt es keine Anschlussstücke.
await lay([[10, 41]]);
st = await stubs();
check(st.length === 0, 'Ein Weg ohne Straße nebenan bekommt kein Anschlussstück', JSON.stringify(st));
await lay([[9, 41], [10, 41], [7, 39], [10, 36]]);

// ---------- 2. Garten (seit 0.44 statt Fundament): jedes Gebäude mit festem Körper steht in einem Garten in seinem Feld ----------
const hs = await p.evaluate(`${M}.houses.map(h => ({ id: h.p.id, base: !!h.base, cell: !!h.base && Math.abs(h.base.x - (h.p.c + (h.p.id === 'bauhof' ? 0.5 : 0.5)) * 96) < 50, near: !!h.base && Math.abs(h.base.x - h.img.x) <= 9, layer: !!h.base && h.base.parentContainer === ${M}.gardenLayer, w: h.base ? Math.round(h.base.displayWidth) : 0 }))`);
const solidIds = ['bauernhaus', 'schreinerei', 'baeckerei', 'reihenhaus', 'bauhof'];
check(hs.filter((h) => solidIds.includes(h.id)).length >= 7 && hs.filter((h) => solidIds.includes(h.id)).every((h) => h.base && h.near && h.layer && h.w >= F && h.w <= F + 30), 'Häuser und Betriebe stehen in einem Garten, der ihr Feld füllt, und stehen höchstens 9 Punkte neben seiner Mitte', JSON.stringify(hs));
check(hs.filter((h) => h.id === 'kuhweide').length === 2 && hs.filter((h) => h.id === 'kuhweide' || h.id === 'brunnen').every((h) => !h.base), 'Weide und Brunnen liegen selbst auf dem Boden und brauchen keinen Garten');
const order = await p.evaluate(`(() => { const w = ${M}.world.list; return [w.indexOf(${M}.gardenLayer), w.indexOf(${M}.gardenTop), w.indexOf(${M}.shadowLayer), w.indexOf(${M}.objLayer)]; })()`);
check(order[0] >= 0 && order[0] < order[1] && order[1] < order[2] && order[2] < order[3], 'Rasen, dann Beete und Zäune, dann Schatten, dann Gebäude', JSON.stringify(order));

// ---------- 3. Blasen sitzen dicht über ihrem Gebäude ----------
await C(`city.made = Object.assign(city.made || {}, { kuhweide: 4, schreinerei: 2 });`);
await tick();
// Höhe einer Marke über dem Fußpunkt ihres Gebäudes in Weltpunkten, aus ihrer Lage im Bild zurückgerechnet.
const liftOf = async (kind, id, dy) => {
  const at = await p.evaluate(`(() => { const m = ${M}; const q = ${T}.layout.placed.find(x => x.id === '${id}'); if (!q) return null; m.setView((q.c + 0.5) * 96, (q.r + 0.5) * 96, 1.2); m.apply(); const f = m.toScreen((q.c + 0.5) * 96, (q.r + 1) * 96 - 12); const t = m.probe().tags.find(x => x.kind === '${kind}' && x.id === '${id}'); return t ? { lift: (f.y - t.y + ${dy}) / m.view.z, dx: t.x - f.x } : null; })()`);
  return at;
};
const cow = await liftOf('ware', 'kuhweide', -2);
const wood = await liftOf('ware', 'schreinerei', -2);
const yard = await liftOf('bauhof', 'bauhof', -14);
// Ein Feld ist im Bild rund 79 Weltpunkte hoch. Früher schwebte jede Blase 93 über dem Fußpunkt, also schon über dem Feld dahinter.
// Seit 0.44 stehen Gebäude bis 9 Weltpunkte neben der Mitte ihres Felds (`jitterOf`), bei Zoom 1,2 also bis 11 Bildpunkte.
check(!!cow && Math.abs(cow.dx) <= 12 && cow.lift >= 24 && cow.lift <= 60, 'Die Blase der Kuhweide sitzt knapp über dem Zaun, innerhalb ihres Felds', JSON.stringify(cow));
check(!!wood && Math.abs(wood.dx) <= 12 && wood.lift >= 62 && wood.lift <= 96 && !!cow && wood.lift > cow.lift + 15, 'Die Blase der Schreinerei sitzt am First, höher als die der Weide', JSON.stringify(wood));
check(!!yard && yard.lift >= 50 && yard.lift <= 96, 'Das Schild „Bauhof“ sitzt am Dach des Bauhofs', JSON.stringify(yard));
await p.evaluate(`${M}.setView(10.6 * 96, 38.6 * 96, 1.4)`); await p.waitForTimeout(500);
await shot('3blasen');
// Ein Tipp auf die Blase sammelt weiter ein.
const before = (await live()).city.stock.rohmilch || 0;
const bub = (await probe()).tags.find((t) => t.kind === 'ware' && t.id === 'kuhweide');
if (bub) { await tap({ x: bub.x, y: bub.y - 28 }); await p.waitForTimeout(600); }
s = await live();
check(!!bub && (s.city.stock.rohmilch || 0) > before, 'Ein Tipp auf die Blase der Weide sammelt die Milch ein', JSON.stringify([before, s.city.stock]));

// ---------- 4. Weitblick, Schwenk und Bau-Modus laufen ohne Fehler ----------
await p.evaluate(`${M}.setView(10 * 96, 39 * 96, ${M}.zMin)`); await p.waitForTimeout(400);
await p.evaluate(`${M}.setView(10 * 96, 39 * 96, 1.75)`); await p.waitForTimeout(400);
await shot('4nah');
console.log('errors', errs);
check(!errs.length, 'Keine Fehler in der Konsole');
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
