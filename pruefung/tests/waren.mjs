// Waren im Spiel (0.35, Etappe 4): Blasen über den Betrieben, Stadtlager, Auftragsbrett, Stadtruf, Lieferkorb mit
// Hochbetrieb und stadtfrischem Spieltag, dritte Aufgabe im Viertel-Ziel. Alles über echte Tipps auf der Karte.
// node tests/waren.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Die Regeln allein prüft tests/kreis.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `W${fmt[0]}_${L}`;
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
const G = `window.__game.scene.getScene('Game')`;
const KEY = 'milchwerk-save-v2';
const HOUR = 3600000;
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, lang: L, ...shop({}), ...o });
const seed = (s) => laden(p, KEY, s);
const live = () => p.evaluate(`(() => { const s = window.__save(); return JSON.parse(JSON.stringify({ city: s.city, stadt: s.stadt })); })()`);
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(600); };
const toMap = async () => { await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Map')); await mapReady(); };
const festReady = async () => { await p.waitForFunction(() => !!window.__game.scene.getScene('Map').festGo, null, { timeout: 10000 }).catch(() => console.log('FEST NOT FOUND')); await p.waitForTimeout(700); };
const texts = (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`);
const cardTexts = () => texts(`${M}.card && ${M}.card.parts`);
const cardId = () => p.evaluate(`${M}.card ? ${M}.card.id : null`);
// Klickt den Knopf mit passendem Text, auch wenn er in einem Container steckt.
const click = async (re, key) => {
  const pos = await p.evaluate(([re, key]) => {
    const g = window.__game; const r = new RegExp(re); let found = null;
    const scenes = key ? [g.scene.getScene(key)] : g.scene.getScenes(true);
    const walk = (o, ox, oy) => { if (o.type !== 'Container') return; if (o.input && o.input.enabled && o.list.some(c => c.type === 'Text' && r.test(c.text)) && (!found || o.depth >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth }; o.list.forEach(c => walk(c, ox + o.x, oy + o.y)); };
    for (const sc of scenes) sc.children.list.forEach(o => walk(o, 0, 0));
    return found;
  }, [re, key]);
  if (!pos) { console.log('BUTTON NOT FOUND', re); return false; }
  await tap(pos); await p.waitForTimeout(450); return true;
};
const T = {
  board: { de: 'Auftragsbrett', en: 'Order board', es: 'Tablón de pedidos', ru: 'Доска заказов' }[L],
  toBoard: 'Zum Auftragsbrett|To the order board|Al tablón de pedidos|К доске заказов',
  orders3: { de: '3 Aufträge erfüllen', en: 'Fill 3 orders', es: 'Cumple 3 pedidos', ru: 'Выполни заказов: 3' }[L],
  milk: { de: 'Rohmilch', en: 'Raw milk', es: 'Leche cruda', ru: 'Сырое молоко' }[L],
  collect: 'Einsammeln: |Collect: |Recoger: |Собрать: ',
  ruf5: { de: 'Stadtruf 5!', en: 'Reputation 5!', es: '¡Fama 5!', ru: 'Репутация 5!' }[L],
  rush: { de: 'Hochbetrieb', en: 'Rush', es: 'Hora punta', ru: 'Час пик' }[L],
  booked: { de: 'Stadtfrisch vorgemerkt: 3', en: 'Town-fresh days booked: 3', es: 'Días frescos de la ciudad: 3', ru: 'Запланировано свежих дней: 3' }[L],
  basket: { de: 'Lieferkorb:', en: 'Delivery basket:', es: 'Cesta de reparto:', ru: 'Корзина поставки:' }[L],
  full: { de: 'Voll', en: 'Full', es: 'Lleno', ru: 'Полно' }[L],
  fresh: { de: 'Stadtfrisch', en: 'Town-fresh', es: 'Fresco de la ciudad', ru: 'Свежее из города' }[L],
};
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
const tagOf = (kind, id) => p.evaluate(`(() => { const t = ${M}.probe().tags.find(t => t.kind === '${kind}' && t.id === '${id}'); return t ? { x: t.x, y: t.y - 30, alpha: t.alpha } : null; })()`);
const tagsOf = (kind) => p.evaluate(`${M}.probe().tags.filter(t => t.kind === '${kind}').map(t => ({ id: t.id, x: t.x, y: t.y - 22, alpha: t.alpha }))`);
// Rückt die Karte so, dass die Marke frei in der Bildmitte liegt (über ihr kein Kopf, unter ihr keine Leiste).
const centre = async (kind, id) => {
  await p.evaluate(`(() => { const s = ${M}; const q = s.t.quarters[0]; s.setView(q.mid.x, q.mid.y, 0.8); })()`);
  await p.waitForTimeout(250);
  for (let k = 0; k < 6; k++) {
    const t = await tagOf(kind, id);
    if (!t) return null;
    const size = await p.evaluate(() => ({ w: window.__game.scale.width, h: window.__game.scale.height }));
    const dx = t.x - size.w / 2, dy = t.y - size.h * 0.45;
    if (Math.abs(dx) < 50 && Math.abs(dy) < 50) break;
    await p.evaluate(`(() => { const s = ${M}; const v = s.probe().view; s.setView(v.x + ${dx} / v.z, v.y + ${dy} / v.z, v.z); })()`);
    await p.waitForTimeout(200);
  }
  return tagOf(kind, id);
};
const btn = (kind, id) => p.evaluate(`${M}.hubBtns.find(b => b.kind === '${kind}' && b.id === '${id}') || null`);
const btns = (kind) => p.evaluate(`${M}.hubBtns.filter(b => b.kind === '${kind}')`);
const sum = (o) => Object.values(o || {}).reduce((n, x) => n + x, 0);
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));

// ---------- 1. Noch kein Viertel, noch keine Kuhweide ----------
await seed(v3({ stars: 12, seen: 6, miles: [], city: { goals: goals(0), shipped: [], rankMin: 0, feste: [] } }));
await toMap();
check((await p.evaluate(`${M}.hubAt`)) === null, 'Ohne erschlossenes Viertel gibt es noch kein Auftragsbrett');
await seed(v3({ city: { goals: goals(0), shipped: ['hof'], rankMin: 0, feste: [] } }));
await toMap();
let hub = await p.evaluate(`${M}.hubAt`);
check(!!hub && hub.badge === 0, 'Mit dem ersten Viertel steht der Knopf zum Auftragsbrett auf der Karte', JSON.stringify(hub));
await tap(hub); await p.waitForTimeout(700);
check((await cardId()) === 'brett' && (await cardTexts()).includes(T.board), 'Ein Tipp öffnet das Auftragsbrett', JSON.stringify((await cardTexts()).slice(0, 4)));
check((await btns('auftrag')).length === 0 && (await btns('bauhof')).length === 1, 'Ohne Kuhweide hängt noch kein Auftrag am Brett, ein Knopf führt zum Bauhof', JSON.stringify(await p.evaluate(`${M}.hubBtns.map(b => b.kind)`)));
await shot('1leer');
await tap(await btn('bauhof', '')); await p.waitForTimeout(400);
await p.waitForFunction(() => window.__game.scene.isActive('Bauhof'), null, { timeout: 15000 }).catch(() => console.log('BAUHOF NOT FOUND'));

// ---------- 2. Hofviertel: Stand von vor 0.35, die dritte Aufgabe über echte Tipps ----------
await seed(v3({ city: { goals: goals(0), shipped: ['hof'], rankMin: 0, feste: [], built: { kuhweide: 1, schreinerei: 1, bauernhaus: 3 }, lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'bauernhaus'] } }));
await toMap();
let s = await live();
check(s.city.made.kuhweide === 24 && s.city.made.schreinerei === 4, 'Alter Stand: Die Betriebe starten mit vollen Speichern', JSON.stringify(s.city.made));
check(s.city.orders.length === 3 && s.city.orders.map((o) => o.items.rohmilch).join() === '6,8,10' && s.city.ruf.level === 1, 'Mit der Kuhweide hängen die ersten drei Aufträge am Brett: 6, 8 und 10 Rohmilch', JSON.stringify(s.city.orders));
let g0 = JSON.parse(await p.evaluate(`JSON.stringify(${M}.src.goal(0))`));
check(!g0.done && g0.ware && g0.ware.need === 3 && g0.ware.have === 0 && g0.build.every((x) => x.done), 'Vom Viertel-Ziel fehlt nur noch die dritte Aufgabe', JSON.stringify(g0));
let t = await centre('ware', 'kuhweide');
check(!!t && t.alpha > 0.9, 'Über der vollen Kuhweide schwebt eine Blase', JSON.stringify(t));
await shot('2blase');
await tap(t); await p.waitForTimeout(500);
s = await live();
check(s.city.stock.rohmilch === 24 && (s.city.made.kuhweide || 0) < 1, 'Ein Tipp auf die Blase holt 24 Rohmilch ins Stadtlager', JSON.stringify([s.city.stock, s.city.made]));
check(!(await tagOf('ware', 'kuhweide')), 'Danach ist die Blase weg');
const ramp0 = sum(s.city.ramp);
t = await centre('ware', 'schreinerei');
check(!!t, 'Auch die Schreinerei hat eine Blase: eigene Kisten', JSON.stringify(t));
await tap(t); await p.waitForTimeout(500);
s = await live();
check(sum(s.city.ramp) === ramp0 + 4 && (s.city.made.schreinerei || 0) < 1, 'Ihre vier Kisten stehen danach an der Rampe', `${ramp0} -> ${sum(s.city.ramp)}`);
// Das Blatt zum Viertel-Ziel nennt die Aufgabe und führt zum Brett.
await p.evaluate(`${M}.openGoal(0)`); await p.waitForTimeout(600);
let ct = await cardTexts();
check(ct.includes(T.orders3), 'Das Blatt zum Viertel-Ziel nennt die dritte Aufgabe', JSON.stringify(ct));
await shot('2ziel');
check(await click(T.toBoard, 'Map'), 'Fehlt nur noch die Ware, führt der Knopf zum Auftragsbrett');
await p.waitForTimeout(400);
check((await cardId()) === 'brett', 'Das Auftragsbrett ist offen', String(await cardId()));
let bs = await btns('auftrag');
check(bs.length === 3 && bs.every((x) => x.on), 'Alle drei Aufträge lassen sich aus dem Stadtlager erfüllen', JSON.stringify(bs));
check((await btns('tausch')).every((x) => !x.on), 'Ohne Taler in der Stadtkasse lässt sich nichts tauschen');
await shot('2brett');
await tap(await btn('auftrag', '1')); await p.waitForTimeout(500);
s = await live();
check(s.city.stock.rohmilch === 16 && s.stadt === 40 && s.city.tally.orders === 1, 'Auftrag über 8 Rohmilch erfüllt: Ware weg, 40 Taler in der Stadtkasse', JSON.stringify([s.city.stock, s.stadt, s.city.tally]));
check((await cardId()) === 'brett' && (await btns('auftrag')).length === 3, 'Am Brett hängt gleich der nächste Auftrag');
await tap(await btn('auftrag', '2')); await p.waitForTimeout(500);
await tap(await btn('auftrag', '0')); await p.waitForTimeout(300);
s = await live();
check(s.city.stock.rohmilch === 0 && s.stadt === 120 && s.city.tally.orders === 3, 'Nach drei Aufträgen: 120 Taler, das Lager ist leer', JSON.stringify([s.city.stock, s.stadt, s.city.tally]));
check(s.city.ruf.level === 2, 'Die 24 Punkte bringen Stadtruf 2', JSON.stringify(s.city.ruf));
check(s.city.goals[0] && s.city.plans.includes('markt_dorf'), 'Das Viertel-Ziel ist erfüllt, der Bauplan für den Dorfladen liegt aus', JSON.stringify([s.city.goals, s.city.plans]));
await mapReady(); await festReady();
check(!!(await p.evaluate(`!!${M}.festBox`)), 'Die Karte feiert das Viertelfest');
await shot('2fest');
await tap(await p.evaluate(`${M}.festGo`)); await p.waitForTimeout(900);

// ---------- 3. Mitten im Spiel: Blasen, Weitblick, Blatt eines Betriebs ----------
const city = {
  goals: goals(2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, eisdiele: 1, schreinerei: 1, ziegelei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'ziegelei', 'eisdiele', 'reihenhaus', 'bauernhaus', 'brunnen'],
  made: { kuhweide: 30, baeckerei: 24, eisdiele: 0, schreinerei: 3, ziegelei: 0 }, stock: { rohmilch: 0, brot: 13, eis: 9 },
  ruf: { level: 4, xp: 12 }, firstOrders: 3, orders: [{ items: { eis: 4 }, crate: { chain: 'stahl', tier: 2 } }, { items: { rohmilch: 6, brot: 6 }, crate: { chain: 'holz', tier: 3 } }, { items: { brot: 12 }, crate: { chain: 'ziegel', tier: 4 } }],
  tally: { orders: 5, ordersWith: {}, delivered: { dorf: 1 }, made: { eis: 11 }, rush: 0 }, rush: {}, fresh: {},
};
await seed(v3({ mode: 'markt', stadt: 5000, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], shops: { hof: shop({ tillAt: Date.now() - 2 * HOUR }), dorf: shop({ upgrades: {} }) }, city }));
await toMap();
t = await centre('fehlt', 'eisdiele');
check(!!t, 'Fehlt eine Zutat, zeigt eine blasse Blase über dem Betrieb, welche', JSON.stringify(t));
await shot('3blasen');
await tap(t); await p.waitForTimeout(600);
ct = await cardTexts();
check((await cardId()) === 'haus' && ct.some((x) => x.includes(T.milk)), 'Ein Tipp darauf öffnet das Blatt der Eisdiele: Sie wartet auf Rohmilch', JSON.stringify(ct));
await shot('3eisdiele');
// Auf dem Blatt steht das Rezept in Bildchen, dazu, was im Stadtlager liegt (Idee 6 aus der Durchsicht nach 0.99.5).
const rezept = () => p.evaluate(`(() => {
  const s = ${M}; const sheet = s.card.parts.find((o) => o.type === 'Container');
  const r = sheet.list.find((o) => o.name && o.name.startsWith('rezept:'));
  const bb = sheet.getBounds ? { top: sheet.y } : {};
  const btns = s.hubBtns.filter((b) => b.kind === 'haus').map((b) => b.y);
  if (!r) return { name: null, top: bb.top, btns, H: s.scale.height };
  const text = [], bild = [], k = [];
  r.list.forEach((c) => { if (c.type === 'Container') { k.push(c.scaleX); c.list.forEach((o) => { if (o.type === 'Text') text.push(o.text.replace(/\u00a0/g, ' ')); if (o.name === 'fehlt') text.push('!'); if (o.type === 'Image') bild.push(o.texture.key); }); } });
  const b = r.list.filter((c) => c.type === 'Container').map((c) => c.getBounds());
  return { name: r.name, text, bild, k: Math.min(...k), top: bb.top, btns, H: s.scale.height, frei: b.length < 2 || b[0].right <= b[1].x, drin: b.every((q) => q.x >= sheet.x + r.x && q.right <= sheet.x + r.x + r.width) };
})()`);
let rz = await rezept();
check(rz.name === 'rezept:eis' && JSON.stringify(rz.bild) === '["good_rohmilch","good_eis","good_rohmilch"]' && rz.text.filter((x) => x === '1 ×').length === 2, 'Das Blatt zeigt das Rezept: 1 × Rohmilch wird 1 × Eis', JSON.stringify(rz));
check(rz.text.includes('!') && rz.text.some((x) => /^0 \S+ 1$/.test(x)) && !rz.text.some((x) => x.includes('✓')), 'Die fehlende Rohmilch trägt ein „!“ und „0 von 1“, auch ohne Farbe zu sehen', JSON.stringify(rz.text));
check(rz.k >= 0.8 && rz.frei && rz.drin, 'Rezept und Bestand stehen lesbar nebeneinander', JSON.stringify(rz));
check(rz.top >= 0 && rz.btns.every((y) => y < rz.H - 30), 'Das höhere Blatt passt ganz ins Bild', JSON.stringify([rz.top, rz.btns, rz.H]));
// Nach einer Pause wechseln Speicher und Lager auf einmal. Aus „1 Eis, 12 Rohmilch“ wird „11 Eis, 2 Rohmilch“: Das Blatt muss es merken.
const eisRoh = async (eis, roh) => { await p.evaluate(`(() => { const c = window.__save().city; c.made.eisdiele = ${eis}; c.stock.rohmilch = ${roh}; ${M}.houseLive(); })()`); return { r: (await rezept()).text, ct: await cardTexts() }; };
const alt = await p.evaluate(`(() => { const c = window.__save().city; return [c.made.eisdiele ?? 0, c.stock.rohmilch ?? 0]; })()`);
const eis1 = await eisRoh(1, 12), eis2 = await eisRoh(11, 2);
check(eis1.r.includes('12 ✓') && eis2.r.includes('2 ✓') && eis1.ct.some((x) => /^1 \S+ 16$/.test(x)) && eis2.ct.some((x) => /^11 \S+ 16$/.test(x)), 'Das offene Blatt zeigt nach einer Pause Speicher und Lager richtig', JSON.stringify([eis1, eis2]));
await eisRoh(...alt);
await p.evaluate(`${M}.closeCard(false)`);
t = await centre('ware', 'baeckerei');
await tap(t); await p.waitForTimeout(500);
s = await live();
check(s.city.stock.brot === 37 && (s.city.made.baeckerei || 0) < 1, 'Brot eingesammelt: 13 + 24 im Stadtlager', JSON.stringify(s.city.stock));
// Das Blatt eines Betriebs sagt, was er herstellt, und sammelt ein.
await p.evaluate(`(() => { const s = ${M}; s.openHouse(window.__save().city.town.placed.find(q => q.id === 'kuhweide')); })()`); await p.waitForTimeout(600);
ct = await cardTexts();
check(ct.some((x) => x.includes(T.milk) && x.includes('12')) && ct.some((x) => /30\D+48/.test(x)), 'Blatt der Kuhweide: 12 Rohmilch je Stunde für beide zusammen, 30 von 48 im Speicher', JSON.stringify(ct));
await shot('3kuhweide');
check((await rezept()).name === null, 'Die Kuhweide braucht keine Zutaten: kein Rezept, das Blatt bleibt, wie es war');
check(await click(T.collect, 'Map'), 'Knopf zum Einsammeln auf dem Blatt');
await p.waitForTimeout(400);
s = await live();
check(s.city.stock.rohmilch === 30 && (await cardId()) === null, 'Die 30 Rohmilch liegen im Stadtlager, das Blatt ist zu', JSON.stringify(s.city.stock));
check(!(await tagOf('fehlt', 'eisdiele')), 'Die Eisdiele hat wieder Rohmilch: keine blasse Blase mehr');
await p.evaluate(`(() => { const s = ${M}; s.openHouse(window.__save().city.town.placed.find(q => q.id === 'eisdiele')); })()`); await p.waitForTimeout(500);
rz = await rezept();
check(rz.text.some((x) => /^\d+ ✓$/.test(x)) && !rz.text.includes('!'), 'Liegt genug Rohmilch im Stadtlager, steht ein Haken an der Zutat', JSON.stringify(rz.text));
await p.evaluate(`${M}.closeCard(false)`);
// Die Übersicht (Knopf mit der Karte) sammelt je Viertel alles ein, auch wenn die Karte ganz herausgezoomt ist.
await p.evaluate(`(() => { const c = window.__save().city; c.made.kuhweide = 12; c.made.baeckerei = 6; c.made.schreinerei = 2; ${M}.goodsTick(); })()`);
await p.evaluate(`(() => { const s = ${M}; const q = s.t.quarters[0]; s.setView(q.mid.x, q.mid.y, s.probe().zMin); })()`); await p.waitForTimeout(500);
check((await p.evaluate(`${M}.probe().lod`)) === 'mittel', 'Ganz herausgezoomt stehen noch Häuser im Bild');
await p.evaluate(`${M}.openOverview(false)`); await p.waitForTimeout(500);
let far = (await p.evaluate(`${M}.overviewBtns`)).filter((o) => o.kind === 'collect');
check(far.length >= 1, 'In der Übersicht gibt es je Viertel mit Ware „Einsammeln“', JSON.stringify(far));
await shot('3weit');
for (let k = 0; k < 4 && far.length; k++) { await tap(far[0]); await p.waitForTimeout(600); far = (await p.evaluate(`${M}.overviewBtns`)).filter((o) => o.kind === 'collect'); }
s = await live();
check(s.city.stock.rohmilch === 42 && s.city.stock.brot === 43 && !far.length, 'Ein Tipp sammelt alles im Viertel ein', JSON.stringify([s.city.stock, s.city.made]));
await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(300);

// ---------- 4. Auftragsbrett: Auftrag, Stadtruf, Tauschen, Alles einsammeln ----------
hub = await p.evaluate(`${M}.hubAt`);
const ready = await p.evaluate(`(() => { const r = ${M}.hubReady(); return r.orders + r.baskets; })()`);
check(!!hub && hub.badge === ready && ready > 0, 'Die Zahl am Knopf: erfüllbare Aufträge und lieferbare Körbe', JSON.stringify([hub, ready]));
await tap(hub); await p.waitForTimeout(800);
check((await cardId()) === 'brett', 'Ein Tipp auf den Knopf öffnet das Auftragsbrett');
await shot('4brett');
let before = await live();
await tap(await btn('auftrag', '0')); await p.waitForTimeout(500);
s = await live();
check(s.stadt === before.stadt + 240 && s.city.stock.eis === 5 && s.city.tally.orders === 6 && s.city.tally.ordersWith.eis === 1, 'Auftrag über 4 Eis: 240 Taler, gezählt für die Aufgaben', JSON.stringify([s.stadt, s.city.stock, s.city.tally]));
check(s.city.ruf.level === 5 && s.city.built.blumenkuebel === 1, 'Die 16 Punkte bringen Stadtruf 5 und einen Blumenkübel für die Bau-Leiste', JSON.stringify([s.city.ruf, s.city.built.blumenkuebel]));
const cheer = await texts(`${M}.rufBox ? [${M}.rufBox] : []`);
check(cheer.includes(T.ruf5) && cheer.length >= 2, 'Ein Schild oben im Bild feiert den Aufstieg', JSON.stringify(cheer));
await shot('4ruf');
before = await live();
const swap = await btn('tausch', '1');
check(!!swap && swap.on, 'Tauschen ist möglich, wenn die Stadtkasse reicht', JSON.stringify(swap));
await tap(swap); await p.waitForTimeout(500);
s = await live();
check(s.stadt === before.stadt - 50 && s.city.tally.orders === 6 && s.city.orders.length === 3, 'Tauschen kostet 50 Taler und bringt einen anderen Auftrag', JSON.stringify([before.stadt, s.stadt, s.city.orders[1]]));
await p.evaluate(`(() => { const c = window.__save().city; c.made.baeckerei = 6; ${M}.openHub('auftraege', false); })()`); await p.waitForTimeout(300);
const all = await btn('alle', '');
check(!!all, 'Am Brett gibt es einen Knopf für alles, was bei den Betrieben wartet', JSON.stringify(all));
before = await live();
if (all) { await tap(all); await p.waitForTimeout(500); }
s = await live();
check(s.city.stock.brot >= Math.min(50, before.city.stock.brot + 6) && (s.city.made.baeckerei || 0) < 1 && !(await btn('alle', '')), 'Alles einsammeln holt das Brot, der Knopf verschwindet', JSON.stringify([before.city.stock, s.city.stock]));

// ---------- 5. Märkte beliefern: Hochbetrieb mit Filialleitung, sonst ein stadtfrischer Spieltag ----------
await p.evaluate(`(() => { const c = window.__save().city; c.stock.rohmilch = 42; c.stock.brot = 43; ${M}.openHub('auftraege', false); })()`); await p.waitForTimeout(200);
await tap(await btn('tab', 'liefern')); await p.waitForTimeout(500);
let korb = await btns('korb');
check(korb.map((x) => x.id).join() === 'hof,dorf,markt' && korb[0].on && korb[1].on && !korb[2].on, 'Jeder eröffnete Markt hat seinen Lieferkorb, für den Wochenmarkt fehlt noch Eis', JSON.stringify(korb));
await shot('5koerbe');
await tap(await btn('korb', 'hof')); await p.waitForTimeout(500);
s = await live();
let r = s.city.rush.hof;
check(!!r && Math.abs(r.until - Date.now() - 4 * HOUR) < 60000 && s.city.stock.rohmilch === 30 && s.city.tally.delivered.hof === 1 && s.city.tally.rush === 1, 'Hofladen beliefert: vier Stunden Hochbetrieb, 12 Rohmilch weg', JSON.stringify([r, s.city.stock, s.city.tally]));
await tap(await btn('korb', 'hof')); await p.waitForTimeout(500);
await tap(await btn('korb', 'hof')); await p.waitForTimeout(500);
s = await live(); r = s.city.rush.hof;
check(Math.abs(r.until - Date.now() - 12 * HOUR) < 60000 && s.city.stock.rohmilch === 6, 'Lieferungen stapeln sich bis zwölf Stunden', JSON.stringify([r, s.city.stock]));
korb = await btns('korb');
check(!korb[0].on && (await cardTexts()).includes(T.full), 'Mehr passt nicht: Der Knopf sagt „Voll“', JSON.stringify(korb[0]));
for (let k = 0; k < 3; k++) { await tap(await btn('korb', 'dorf')); await p.waitForTimeout(500); }
s = await live();
check(s.city.fresh.dorf === 3 && s.city.stock.brot === 7 && !s.city.rush.dorf, 'Dorfladen ohne Filialleitung: drei stadtfrische Spieltage vorgemerkt', JSON.stringify([s.city.fresh, s.city.stock]));
check(!(await btn('korb', 'dorf')).on, 'Mehr als drei lassen sich nicht vormerken');
await shot('5geliefert');
await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(300);
// Auf der Karte: Die Kasse des Hofladens läuft im Hochbetrieb schneller, sein Blatt sagt es, der Dorfladen merkt vor.
const till = await p.evaluate(`(() => { const st = ${M}.src.market('hof'); return { rush: !!st.rush, state: st.state }; })()`);
check(till.rush && till.state === 'laeuft', 'Der Hofladen läuft im Hochbetrieb', JSON.stringify(till));
await p.evaluate(`${M}.openCard('hof')`); await p.waitForTimeout(700);
ct = await cardTexts();
check(ct.some((x) => x.includes(T.rush) && x.includes('25')) && ct.includes(T.basket), 'Blatt des Hofladens: Hochbetrieb mit +25 % und der Lieferkorb', JSON.stringify(ct));
await shot('5hof');
await p.evaluate(`${M}.closeCard(false)`);
await p.evaluate(`${M}.openCard('dorf')`); await p.waitForTimeout(700);
ct = await cardTexts();
check(ct.includes(T.booked) && ct.includes(T.basket), 'Blatt des Dorfladens: drei stadtfrische Tage vorgemerkt', JSON.stringify(ct));
await shot('5dorf');
await p.evaluate(`${M}.closeCard(false)`);

// ---------- 6. Der stadtfrische Spieltag ----------
const begin = async () => {
  const pages = [];
  for (let k = 0; k < 6; k++) {
    const st = await p.evaluate(`(() => { const s = ${G}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); const t = s.children.list.filter(o => o.type === 'Text' && o.depth === 4002).map(o => o.text); return c ? { x: c.x, y: c.y, t } : null; })()`);
    if (!st) break;
    pages.push(st.t.join(' | '));
    if (k === 0) await shot('6tafel');
    await tap(st); await p.waitForTimeout(350);
  }
  return pages;
};
const finish = async (served, missed) => {
  await p.evaluate(`(() => { const s = ${G}; s.stats.served = ${served}; s.stats.missed = ${missed}; s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05; })()`);
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 15000 }).catch(() => console.log('LADEN NOT FOUND'));
  await p.waitForTimeout(900);
};
const shopTexts = () => p.evaluate(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene('Shop').children.list.forEach(walk); return out; });
await seed(v3({ mode: 'dorf', stars: 10, seen: 5, day: 6, upgrades: {}, stadt: 0, shops: { hof: shop({}) }, city: { ...city, goals: goals(1), shipped: ['hof'], made: {}, fresh: { dorf: 1 } } }));
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
let pages = await begin();
let pay = await p.evaluate(`(() => { const s = ${G}; return { fresh: s.freshDay, k: s.pay() }; })()`);
const pay1 = pay.k;
check(pages.some((x) => x.includes(T.fresh)) && pay.fresh, 'Die Tafel vor dem Tag sagt es an: stadtfrisch', JSON.stringify([pages.filter((x) => x.includes(T.fresh)), pay]));
await finish(8, 0);
let st = await shopTexts();
s = await live();
check(st.some((x) => x.includes(T.fresh)) && st.includes('+10 %') && (s.city.fresh.dorf || 0) === 0, 'Die Abrechnung nennt den stadtfrischen Tag, er ist verbraucht', JSON.stringify([st.filter((x) => x.includes(T.fresh)), s.city.fresh]));
await shot('6abrechnung');
await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Game'); }); await p.waitForTimeout(900);
pages = await begin();
pay = await p.evaluate(`(() => { const s = ${G}; return { fresh: s.freshDay, k: s.pay() }; })()`);
check(!pages.some((x) => x.includes(T.fresh)) && !pay.fresh && Math.abs(pay1 / pay.k - 1.1) < 1e-9, 'Der Tag danach ist wieder ein gewöhnlicher: Am stadtfrischen Tag war die Ware 10 % mehr wert', JSON.stringify([pay1, pay]));
await finish(8, 0);
st = await shopTexts();
check(!st.some((x) => x.includes(T.fresh)), 'Seine Abrechnung nennt nichts Stadtfrisches');

const miss = await p.evaluate(`[...window.__i18n.missing]`); const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
check(!miss.length && !table.length && !errs.length, 'Texte und Fehler');
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
