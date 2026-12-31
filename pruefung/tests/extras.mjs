// Extras, Teil 1 (0.38, Etappe 6): Wünsche von Bewohnern und Besuchern als Sprechblasen auf der Karte, der Reiter „Wünsche“
// am Auftragsbrett mit Wünschen und Stadtfest, die Tagesaufgabe auf dem Zettel „Heute“ (seit 0.99.2), dazu die Stufen des Milchwerks.
// Und der Umzug eines Stands von vor 0.38.
// node tests/extras.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Die Regeln allein prüft tests/kreis.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
import { zettel } from './_zettel.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `X${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel&heute');
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); };
const M = `window.__game.scene.getScene('Map')`;
const Z = zettel(p);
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
const festReady = async () => { await p.waitForFunction(() => !!window.__game.scene.getScene('Map').festGo, null, { timeout: 10000 }).catch(() => console.log('FEST NOT FOUND')); await p.waitForTimeout(700); };
const T = {
  tabs: { de: ['Aufträge', 'Märkte', 'Wünsche', 'Helfer', 'Projekte'], en: ['Orders', 'Markets', 'Wishes', 'Helpers', 'Projects'], es: ['Pedidos', 'Mercados', 'Deseos', 'Ayudantes', 'Proyectos'], ru: ['Заказы', 'Магазины', 'Желания', 'Помощники', 'Проекты'] }[L],
  daily: { de: 'Tagesaufgabe', en: 'Task of the day', es: 'Tarea del día', ru: 'Задание дня' }[L],
  wishes: (n) => ({ de: `Erfülle ${n} Wünsche`, en: `Grant ${n} wishes`, es: `Cumple ${n} deseos`, ru: `Исполни желаний: ${n}` }[L]),
  of: (a, z) => ({ de: `${a} von ${z}`, en: `${a} of ${z}`, es: `${a} de ${z}`, ru: `${a} из ${z}` }[L]),
  none: { de: 'Gerade wünscht sich niemand etwas.', en: 'Nobody is wishing for anything right now.', es: 'Ahora mismo nadie desea nada.', ru: 'Сейчас никто ничего не хочет.' }[L],
  locked: { de: 'Erst erschließen:', en: 'Open up first:', es: 'Primero urbaniza:', ru: 'Сначала освой:' }[L],
  // Passt der Name des Viertels nicht in eine Zeile, steht seit 0.99.54 der kurze Name da statt kleinerer Schrift.
  stationKurz: { de: 'Bahn', en: 'Station', es: 'Tren', ru: 'Вокзал' }[L],
  station: { de: 'Bahnhofsviertel', en: 'Station quarter', es: 'Barrio de la estación', ru: 'Привокзальный квартал' }[L],
  miss: { de: 'Im Stadtlager fehlt: ', en: 'Missing in the town warehouse: ', es: 'Falta en el almacén de la ciudad: ', ru: 'На городском складе не хватает: ' }[L],
  fest: { de: 'Stadtfest', en: 'Town festival', es: 'Fiesta de la ciudad', ru: 'Городской праздник' }[L],
  festTitle: { de: 'Stadtfest!', en: 'Town festival!', es: '¡Fiesta de la ciudad!', ru: 'Городской праздник!' }[L],
  pill: { de: 'Stadtfest: noch ', en: 'Town festival: ', es: 'Fiesta de la ciudad: quedan ', ru: 'Городской праздник: ещё ' }[L],
  left: { de: 'Noch ', en: ' left', es: 'Quedan ', ru: 'Ещё ' }[L],
  festTask: { de: 'Ein Stadtfest feiern', en: 'Celebrate a town festival', es: 'Celebra una fiesta de la ciudad', ru: 'Устроить городской праздник' }[L],
  goalDone: { de: 'Geschafft.', en: 'Done.', es: 'Hecho.', ru: 'Готово.' }[L],
  up: (n) => ({ de: `Ausbauen: ${n} Taler`, en: `Upgrade: ${n} coins`, es: `Mejorar: ${n} monedas`, ru: `Улучшить: ${n} тал.` }[L]),
  lvl: (n, pct) => ({ de: `Stufe ${n}: alle Märkte +${pct} % Ertrag und Baustoff`, en: `Level ${n}: all markets +${pct}% income and materials`, es: `Nivel ${n}: todos los mercados +${pct} % de ingresos y materiales`, ru: `Уровень ${n}: все магазины +${pct} % дохода и материалов` }[L]),
  lvl1: { de: 'Stufe 1:', en: 'Level 1:', es: 'Nivel 1:', ru: 'Уровень 1:' }[L],
};
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));

// ---------- 1. Ein Stand von vor 0.38: keine Wünsche, kein Fest, Milchwerk-Stufe 1, die Tagesaufgabe kommt von selbst ----------
// Supermarkt wird gespielt, Hofladen läuft mit Filialleitung, der Dorfladen ohne. Der Milchbrunnen steht: ein Wahrzeichen.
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
const today = await C(`return c.dayOf(c.src.now());`);
check(JSON.stringify(s.city.wishes) === '[]' && s.city.party === null && s.city.tally.feste === 0 && s.city.tally.wishes === 0 && s.city.tally.visitors === 0 && s.city.tally.daily === 0, 'Alter Stand: keine Wünsche, kein Fest, nichts gezählt', JSON.stringify([s.city.wishes, s.city.party, s.city.tally]));
check((await C(`return c.werkLevel(city);`)) === 0 && s.stadt === 40000 && s.city.stock.rohmilch === 20, 'Stadtkasse und Ware sind geblieben, das Milchwerk steht noch nicht');
check(!!s.city.daily && s.city.daily.day === today && s.city.daily.have === 0 && !s.city.daily.claimed, 'Die Tagesaufgabe von heute hängt schon aus', JSON.stringify(s.city.daily));
let pr = await probe();
check(pr.walkers === 7 && pr.guests === 2 && !pr.tags.some((t) => t.kind === 'wunsch'), 'Sieben Leute an drei Märkten, dazu zwei Gäste wegen des Milchbrunnens, keine Sprechblase', JSON.stringify([pr.walkers, pr.guests]));

// ---------- 2. Auftragsbrett: Reiter „Wünsche“, die Tagesaufgabe steht auf dem Zettel ----------
await hub('wuensche');
let hb = await btns();
let ct = await cardTexts();
check((await cardId()) === 'brett' && hb.filter((x) => x.kind === 'tab').map((x) => x.id).join() === 'auftraege,liefern,wuensche,helfer,projekte' && T.tabs.every((x) => ct.includes(x)), 'Das Auftragsbrett hat fünf Reiter, der mittlere heißt „Wünsche“', JSON.stringify(hb.filter((x) => x.kind === 'tab').map((x) => x.id)));
check(!ct.includes(T.daily), 'Die Tagesaufgabe steht nicht mehr am Brett', JSON.stringify(ct.slice(0, 16)));
check(has(ct, T.none) && !hb.some((x) => x.kind === 'wunsch'), 'Noch wünscht sich niemand etwas');
check(ct.includes(T.fest) && ct.includes(T.locked) && (ct.includes(T.station) || ct.includes(T.stationKurz)) && !(await btn('fest', '')) && has(ct, num(100000)), 'Das Stadtfest gibt es erst mit dem Bahnhofsviertel, sein Preis steht schon da', JSON.stringify(ct.filter((x) => x.includes(T.fest) || x === T.station)));
await shot('2wuensche');
await closeCard();
let ze = await Z.auf();
let az = ze.zeilen.find((x) => x.id === 'aufgabe');
check(az && az.titel === T.daily && az.unter.includes(T.of(0, s.city.daily.need)) && !az.fertig && !az.holen, 'Auf dem Zettel „Heute“ steht die Tagesaufgabe mit ihrem Stand', JSON.stringify(az));
await shot('2zettel');
await Z.zu();

// ---------- 3. Wünsche: Sprechblasen über den Leuten, antippen erfüllt sie ----------
// Ein Bewohner möchte Rohmilch (liegt im Stadtlager), einer Brot (fehlt), ein Besucher mehr Rohmilch und bringt eine Kiste mit.
await C(`city.wishes = [{ id: 900, kind: 'bewohner', items: { rohmilch: 2 } }, { id: 901, kind: 'bewohner', items: { brot: 3 } }, { id: 902, kind: 'besucher', items: { rohmilch: 4 }, crate: { chain: 'holz', tier: 2 } }]; city.wishId = 903; city.daily = { day: '${today}', type: 'wishes', need: 2, have: 0, claimed: false };`);
await tick();
let who = await carriers();
check(who.length === 3 && who.find((w) => w.wish === 900)?.guest === false && who.find((w) => w.wish === 901)?.guest === false && who.find((w) => w.wish === 902)?.guest === true, 'Bewohner-Wünsche hängen an Leuten der Stadt, der Besucher-Wunsch an einem Gast', JSON.stringify(who.map((w) => [w.wish, w.guest])));
await lookAt(900);
// Wer gerade unter dem Schild eines Markts geht, läuft erst noch darunter hervor.
await p.waitForFunction(`${M}.walkers.every((w) => w.wish === null || !${M}.unterSchild(w))`, null, { timeout: 25000, polling: 200 }).catch(() => console.log('STEHT NOCH UNTER EINEM SCHILD'));
await lookAt(900);
let bub = await bubble(900);
const at1 = await carriers();
await p.waitForTimeout(500);
const bub2 = await bubble(900);
const at2 = await carriers();
check(!!bub && bub.alpha === 1 && !!bub2 && bub.x === bub2.x && bub.y === bub2.y && JSON.stringify(at1) === JSON.stringify(at2), 'Die Sprechblase ist zu sehen, und wer einen Wunsch hat, bleibt stehen', JSON.stringify([bub, bub2, at1, at2]));
await shot('3blase');
// Seit 0.99.10 endet das Herauszoomen vor dem Weitblick: Auch an der Grenze sieht man, wer sich etwas wünscht.
const view0 = (await probe()).view;
await p.evaluate(`${M}.setView(${view0.x}, ${view0.y}, ${M}.zMin)`); await p.waitForTimeout(450);
check((await probe()).lod === 'mittel', 'An der Zoom-Grenze stehen noch Häuser im Bild, kein Weitblick', (await probe()).lod);
const farBub = await bubble(900);
check(!!farBub && farBub.alpha === 1, 'Auch dort sind die Sprechblasen der Leute zu sehen', JSON.stringify(farBub));
await lookAt(900, 0.6);
bub = await bubble(900);
check(!!bub && bub.alpha === 1, 'In der Viertel-Ansicht sind sie schon da', JSON.stringify(bub));
// Tipp auf die Blase: zwei Rohmilch gehen, es gibt Taler und Stadtruf.
const xp0 = s.city.ruf.xp;
await tap({ x: bub.x, y: bub.y - 24 }); await p.waitForTimeout(500);
s = await live();
who = await carriers();
check(s.city.stock.rohmilch === 18 && s.stadt === 40020 && s.city.ruf.xp === xp0 + 2 && s.city.tally.wishes === 1 && !s.city.wishes.some((w) => w.id === 900), 'Tipp auf die Blase: 2 Rohmilch gehen, 20 Taler und 2 Punkte Stadtruf kommen', JSON.stringify([s.city.stock, s.stadt, s.city.ruf, s.city.tally.wishes]));
check(!(await bubble(900)) && !who.some((w) => w.wish === 900) && s.city.daily.have === 1, 'Die Blase ist weg, die Tagesaufgabe zählt mit', JSON.stringify([who.map((w) => w.wish), s.city.daily]));
// Der Wunsch nach Brot lässt sich nicht erfüllen: Es fehlt im Stadtlager.
await lookAt(901);
bub = await bubble(901);
await tap({ x: bub.x, y: bub.y - 24 }); await p.waitForTimeout(120);
const fl = await floats();
s = await live();
check(s.city.wishes.some((w) => w.id === 901) && s.stadt === 40020 && fl.some((x) => x.startsWith(T.miss)) && !!(await bubble(901)), 'Fehlt die Ware, bleibt der Wunsch, und die Karte sagt, was fehlt', JSON.stringify(fl));
// Am Auftragsbrett stehen dieselben Wünsche.
await p.waitForTimeout(900);
await hub('wuensche');
ct = await cardTexts();
check(!!(await btn('wunsch', '901')) && !(await btn('wunsch', '901')).on && !!(await btn('wunsch', '902'))?.on && !(await btn('wunsch', '900')), 'Reiter „Wünsche“: beide Wünsche als Zeilen, nur der mit Ware im Lager lässt sich erfüllen');
az = await Z.zeile('aufgabe');
check(az.unter.includes(T.wishes(2)) && az.unter.includes(T.of(1, 2)) && has(ct, `+${num(40)}`), 'Die Tagesaufgabe steht bei 1 von 2, der Besucher zahlt 40 Taler', JSON.stringify([az, ct.slice(6, 24)]));
await shot('3wuensche');
const cr0 = crates(s);
await hubTap('wunsch', '902');
s = await live();
check(s.city.stock.rohmilch === 14 && s.stadt === 40060 && s.city.tally.visitors === 1 && crates(s) === cr0 + 1 && s.city.daily.have === 2, 'Besucher-Wunsch am Brett erfüllt: 40 Taler, dazu seine Kiste für den Bauhof', JSON.stringify([s.city.stock, s.stadt, crates(s), cr0, s.city.daily]));
await closeCard();
az = await Z.zeile('aufgabe');
let hk = await Z.knopf();
check(az.holen && !az.fertig && hk.rot && hk.zahl >= 1, 'Die Tagesaufgabe ist geschafft: Auf dem Zettel lässt sie sich abholen, die Zahl am Knopf ist rot', JSON.stringify([az, hk]));
// Lohn abholen: drei Kisten. Ein zweiter Tipp an dieselbe Stelle bringt nichts mehr.
await Z.auf();
const holen = await Z.hit('los:aufgabe');
await Z.tap(holen, 120); await Z.tap(holen, 700);
s = await live();
ze = await Z.stand();
az = ze.zeilen.find((x) => x.id === 'aufgabe');
check(s.city.daily.claimed === true && s.city.tally.daily === 1 && crates(s) === cr0 + 4 && ze.open && az.fertig && !ze.hits.some((x) => x.id === 'los:aufgabe'), 'Abholen bringt drei Kisten, danach hat die Zeile einen Haken', JSON.stringify([s.city.daily, crates(s), cr0, az]));
await shot('3lohn');
await Z.zu();
hk = await Z.knopf();
check((await cardId()) === null && !hk.rot && hk.fertig, 'Der Zettel ist zu, am Knopf sitzt ein grüner Haken', JSON.stringify(hk));

// ---------- 4. Stadtfest ----------
// Alle sieben Märkte sind geschafft, das Ziel des Bahnhofsviertels ist offen. Im Stadtlager liegt, was das Fest braucht.
const cityB = { ...cityA, goals: goals(6), shipped: ALL, stock: { rohmilch: 10, kaffee: 6, kaese: 4, proviant: 4 } };
const shopsB = { hof: shop({}), dorf: shop({}), markt: shop({}), bio: shop({}), gross: shop({}), feinkost: shop({}) };
await seed(v3({ mode: 'bahnhof', stadt: 150000, taler: 1000, miles: ALL.map((m) => `${m}-sterne`), shops: shopsB, city: cityB }));
await toMap();
pr = await probe();
check(pr.guests === 2 && !(await p.evaluate(`!!${M}.partyPill`)) && (await p.evaluate(`${M}.partyBits.length`)) === 0, 'Vor dem Fest: zwei Gäste, kein Konfetti');
await p.evaluate(`${M}.openGoal(6, false)`); await p.waitForTimeout(350);
ct = await cardTexts();
check(ct.includes(T.festTask) && has(ct, T.of(0, 1)), 'Das Ziel des Bahnhofsviertels verlangt ein Stadtfest', JSON.stringify(ct.filter((x) => x.includes(T.of(0, 1)))));
await closeCard();
await hub('wuensche');
// Einmal war der Knopf auf einem langsamen Rechner nicht da: Dann soll hier stehen, was stattdessen offen war.
check(!!(await btn('fest', ''))?.on, 'Mit Talern und Ware lässt sich das Fest feiern', await p.evaluate(`JSON.stringify({ karte: ${M}.card?.id ?? null, reiter: ${M}.hubTab, busy: ${M}.busy, knoepfe: ${M}.hubBtns.map((b) => [b.kind, b.id, b.on].join(':')), lager: window.__save().city.stock, stadt: window.__save().stadt, fest: window.__save().city.party ?? null, blasen: window.__story?.bubbles?.().length ?? 0 })`));
// Zu wenig Taler oder zu wenig Ware: Der Knopf ist grau.
await C(`s.stadt = 99999;`); await hub('wuensche');
const poor = !!(await btn('fest', '')) && !(await btn('fest', '')).on;
await C(`s.stadt = 150000; city.stock.kaffee = 5;`); await hub('wuensche');
const short = !!(await btn('fest', '')) && !(await btn('fest', '')).on;
await C(`city.stock.kaffee = 6;`); await hub('wuensche');
check(poor && short && !!(await btn('fest', ''))?.on, 'Fehlen Taler oder Ware, ist der Knopf grau');
await shot('4vorher');
await hubTap('fest', '', 300);
await mapReady();
await festReady();
s = await live();
let fb = await texts(`${M}.festBox`);
check(s.stadt === 50000 && (s.city.stock.kaffee || 0) === 0 && (s.city.stock.kaese || 0) === 0 && (s.city.stock.proviant || 0) === 0 && s.city.stock.rohmilch >= 10, 'Feiern kostet 100.000 Taler, 6 Kaffee, 4 Käse und 4 Proviant', JSON.stringify([s.stadt, s.city.stock]));
check(!!s.city.party && s.city.party.until - s.city.party.from === 2 * 3600000 && s.city.tally.feste === 1 && fb.includes(T.festTitle), 'Das Fest läuft zwei Stunden, die Karte feiert mit', JSON.stringify([s.city.party, fb.slice(0, 2)]));
await shot('4fest');
await tap(await p.evaluate(`${M}.festGo`)); await p.waitForTimeout(600);
pr = await probe();
const pill = await texts(`${M}.partyPill ? [${M}.partyPill] : []`);
check(pr.guests === 6 && pill.some((x) => x.startsWith(T.pill)) && (await p.evaluate(`${M}.partyBits.length`)) === 22 && !(await p.evaluate(`!!${M}.festBox`)), 'Während des Fests: sechs Gäste, Konfetti und ein Schild mit der Restzeit', JSON.stringify([pr.guests, pill]));
await shot('4karte');
// Ein Tipp auf das Schild führt zum Festprogramm (seit 0.99.13, vorher zum Reiter „Wünsche“).
const pp = await p.evaluate(`({ x: ${M}.partyPill.x, y: ${M}.partyPill.y })`);
await tap(pp); await p.waitForTimeout(500);
check((await cardId()) === 'schoen' && !!(await btn('programm', 'kapelle')), 'Ein Tipp auf das Schild öffnet das Festprogramm');
await closeCard();
// Am Reiter „Wünsche“ steht die Restzeit statt des Knopfs.
await hub('wuensche');
ct = await cardTexts();
check((await cardId()) === 'brett' && !(await btn('fest', '')) && ct.some((x) => (L === 'en' ? x.endsWith(T.left) : x.startsWith(T.left))), 'Am Brett steht jetzt die Restzeit, feiern geht erst wieder danach', JSON.stringify(ct.filter((x) => x.includes(T.left.trim()))));
await closeCard();
await p.evaluate(`${M}.openGoal(6, false)`); await p.waitForTimeout(350);
ct = await cardTexts();
check(ct.includes(T.festTask) && !has(ct, T.of(0, 1)) && ct.filter((x) => x === T.goalDone).length >= 1, 'Die Aufgabe „Ein Stadtfest feiern“ ist erfüllt', JSON.stringify(ct.filter((x) => x === T.goalDone)));
await closeCard();
// Das Fest geht zu Ende: Schild und Konfetti verschwinden.
await C(`city.party.until = c.src.now() - 1000;`);
await tick();
check(!(await p.evaluate(`!!${M}.partyPill`)) && (await p.evaluate(`${M}.partyBits.length`)) === 0, 'Nach dem Fest sind Schild und Konfetti weg');
await hub('wuensche');
check(!!(await btn('fest', '')) && !(await btn('fest', '')).on, 'Der Knopf ist wieder da (grau, weil die Ware fehlt)');
await closeCard();

// ---------- 5. Milchwerk-Stufen ----------
await C(`city.built.milchwerk = 1; city.fest = true; s.stadt = 1100000;`);
await toMap();
const b0 = await C(`return c.cityBonus(city).market.hof;`);
await p.evaluate(`${M}.openCard('werk', false)`); await p.waitForTimeout(400);
ct = await cardTexts();
let wb = await p.evaluate(`${M}.werkBtn ? { ...${M}.werkBtn } : null`);
check((await C(`return c.werkLevel(city);`)) === 1 && !!wb && wb.on && ct.includes(T.up(num(500000))) && ct.some((x) => x.startsWith(T.lvl1)), 'Das fertige Milchwerk steht auf Stufe 1, die nächste kostet 500.000 Taler', JSON.stringify(ct.slice(-6)));
await shot('5werk');
await tap(wb); await p.waitForTimeout(500);
s = await live();
ct = await cardTexts();
wb = await p.evaluate(`${M}.werkBtn ? { ...${M}.werkBtn } : null`);
const b1 = await C(`return c.cityBonus(city).market.hof;`);
check(s.city.werkLevel === 2 && s.stadt === 600000 && Math.abs(b1 - b0 - 0.01) < 1e-9 && ct.includes(T.lvl(2, 1)) && ct.includes(T.up(num(580000))) && !!wb && wb.on, 'Stufe 2: alle Märkte +1 %, die nächste Stufe kostet 580.000 Taler', JSON.stringify([s.city.werkLevel, s.stadt, b0, b1, ct.slice(-6)]));
await tap(wb); await p.waitForTimeout(500);
s = await live();
ct = await cardTexts();
wb = await p.evaluate(`${M}.werkBtn ? { ...${M}.werkBtn } : null`);
check(s.city.werkLevel === 3 && s.stadt === 20000 && ct.includes(T.lvl(3, 2)) && ct.includes(T.up(num(660000))) && !!wb && !wb.on, 'Stufe 3 für 660.000 Taler ist mit 20.000 Talern in der Kasse grau', JSON.stringify([s.city.werkLevel, s.stadt, ct.slice(-6)]));
await shot('5stufe3');
await closeCard();

// ---------- 6. Texte ----------
const miss = await p.evaluate(`[...window.__i18n.missing]`); const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
check(!miss.length && !table.length && !errs.length, 'Texte und Fehler');
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
