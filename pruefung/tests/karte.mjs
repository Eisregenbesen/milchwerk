// Karte nach dem Handy-Test (0.40): Selbst gebaute Wege schließen an die Hauptstraße an, die Blasen der Betriebe sitzen dicht
// über ihren Gebäuden, und jedes Gebäude steht genau auf seinem Feld (seit der Karte im schrägen Blick).
// node tests/karte.mjs <port|land>   (URL= für einen anderen Build)
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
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
const seed = (s) => laden(p, KEY, s);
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

// ---------- 2. Jedes Gebäude steht genau auf seinem Feld ----------
// Haus, Garten und Platte sind ein Bild. Es ist unten so breit wie sein Feld, ragt also nie seitlich über die Nachbarn (nur nach oben).
const hs = await p.evaluate(`(() => { const m = ${M}, g = m.bilder.paket, S = Math.sin(35 * Math.PI / 180), C = Math.SQRT1_2; return m.houses.map((h) => {
  const n = h.p.id === 'brunnen' ? 2 : 1, x = (h.p.c + n / 2) * 96, y = (h.p.r + n / 2) * 96, halb = 96 * n * C, b = g.bild[h.ding.key].b;
  return { id: h.p.id, links: Math.round(b[4] / g.kb - halb), rechts: Math.round((b[2] - b[4]) / g.kb - halb), unten: Math.round((b[3] - b[5]) / g.kb - halb * S), weg: Math.round(Math.hypot(h.ding.x - (x + y) * C, h.ding.y - (38 * 96 + y - x) * C * S)) };
}); })()`);
check(hs.length >= 10 && hs.every((h) => h.links <= 4 && h.rechts <= 4 && h.unten <= 4), 'Kein Gebäude ragt seitlich oder unten über sein Feld', JSON.stringify(hs));
check(hs.every((h) => h.weg <= 1), 'Jedes Gebäude steht in der Mitte seines Felds', JSON.stringify(hs.map((h) => h.weg)));
// Neu geladene Bilder reiht die Karte fünfmal in der Sekunde ein.
await p.waitForTimeout(600);
const order = await p.evaluate(`(() => { const m = ${M}; const w = m.world.list; const an = (o) => { while (o && !w.includes(o)) o = o.parentContainer; return w.indexOf(o); }; const t = m.objLayer.list.filter((o) => m.houses.some((h) => h.ding.koerper === o)).map((o) => o.tiefe); return { ebenen: [m.pathLayer, m.bilder.schatten, m.objLayer].map(an), sortiert: t.every((z, i) => !i || t[i - 1] <= z + 0.001), n: t.length }; })()`);
check(order.ebenen[0] >= 0 && order.ebenen[0] < order.ebenen[1] && order.ebenen[1] < order.ebenen[2], 'Wege, dann Schatten, dann Gebäude', JSON.stringify(order.ebenen));
check(order.sortiert && order.n >= 5, 'Häuser weiter hinten liegen auch im Bild hinten', JSON.stringify(order));

// ---------- 3. Blasen sitzen dicht über ihrem Gebäude ----------
await C(`city.made = Object.assign(city.made || {}, { kuhweide: 4, schreinerei: 2 });`);
await tick();
// Höhe einer Marke über der Mitte ihres Felds und die Höhe des Dachs, beides in Kartenpunkten, aus der Lage im Bild zurückgerechnet.
const liftOf = async (kind, id, dy) => p.evaluate(`(() => { const m = ${M}; const h = m.houses.find((x) => x.p.id === '${id}'); if (!h) return null; const x = (h.p.c + 0.5) * 96, y = (h.p.r + 0.5) * 96; m.setView(x, y, 1.2); m.apply(); const f = m.toScreen(x, y); const t = m.probe().tags.find((x) => x.kind === '${kind}' && x.id === '${id}'); return t ? { lift: (f.y - t.y + ${dy}) / m.view.z, dach: h.ding.y - h.ding.anker('dach').y, dx: (t.x - f.x) / m.view.z - (h.ding.anker('dach').x - h.ding.x) } : null; })()`);
const cow = await liftOf('ware', 'kuhweide', -2);
const wood = await liftOf('ware', 'schreinerei', -2);
const yard = await liftOf('bauhof', 'bauhof', -14);
const sitzt = (o) => !!o && Math.abs(o.dx) <= 12 && o.lift >= o.dach - 16 && o.lift <= o.dach + 16;
check(sitzt(cow), 'Die Blase der Kuhweide sitzt knapp über dem Zaun', JSON.stringify(cow));
check(sitzt(wood) && !!cow && wood.lift > cow.lift + 15, 'Die Blase der Schreinerei sitzt am First, höher als die der Weide', JSON.stringify(wood));
check(sitzt(yard), 'Das Schild „Bauhof“ sitzt am Dach des Bauhofs', JSON.stringify(yard));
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
