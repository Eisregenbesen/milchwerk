// Geldsenken, Teil 2 (0.37, Etappe 5): Stadthelfer und Stadtprojekte am Auftragsbrett, Projekte in der Landschaft,
// Gewinn abführen am Blatt eines Markts, Baustoffhandel im Bauhof. Dazu der Umzug eines Stands von vor 0.37. Am Ende die Teile, die die
// Helfer im Bauhof für den nächsten Ausbau aufheben.
// node tests/helfer.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Die Regeln allein prüft tests/kreis.ts ohne Browser, den Teilekauf am Gebäude tests/ausbau.mjs.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `H${fmt[0]}_${L}`;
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
const ALL = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, lang: L, ...shop({}), ...o });
const seed = (s) => laden(p, KEY, s);
// Der Stand, wie das Spiel ihn gerade sieht: Stadt, Kassen der Läden, Sahne.
const live = () => p.evaluate(`(() => { const s = window.__save(); const taler = { [s.mode]: s.taler }; for (const [m, x] of Object.entries(s.shops)) taler[m] = x.taler; return JSON.parse(JSON.stringify({ city: s.city, stadt: s.stadt, sahne: s.sahne, miles: s.miles, taler, zahl: s.zahl })); })()`);
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(600); };
const toMap = async () => { await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Map')); await mapReady(); };
const texts = (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`);
const cardTexts = () => texts(`${M}.card && ${M}.card.parts`);
const cardId = () => p.evaluate(`${M}.card ? ${M}.card.id : null`);
const closeCard = async () => { await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(250); };
const C = (body) => p.evaluate(`(() => { const c = window.__city; const s = window.__save(); const city = s.city; ${body} })()`);
// Rechnet die Stadt nach, wie es die Karte alle paar Sekunden tut.
const tick = async () => { await p.waitForTimeout(250); await C(`c.advance(c.src);`); };
const sep = L === 'en' ? ',' : L === 'ru' ? ' ' : '.';
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
const has = (list, ...parts) => list.some((x) => parts.every((q) => x.includes(q)));
// Die Knöpfe des Auftragsbretts, wie die Karte sie für Tests ausweist.
const btns = () => p.evaluate(`${M}.hubBtns.map(b => ({ ...b }))`);
const btn = async (kind, id) => (await btns()).find((x) => x.kind === kind && x.id === id) || null;
const hub = async (tab) => { await p.evaluate(`${M}.openHub('${tab}', false)`); await p.waitForTimeout(400); };
const hubTap = async (kind, id, wait = 450) => { const k = await btn(kind, id); if (!k) { console.log('BUTTON NOT FOUND', kind, id); return false; } await tap(k); await p.waitForTimeout(wait); return true; };
const pay = () => p.evaluate(`${M}.payBtn ? { ...${M}.payBtn } : null`);
// Die Kennung des Bodens endet außerhalb des Sommers auf die Jahreszeit (~f, ~h, ~w). Die wechselt alle drei Tage und zählt hier nicht.
const ground = () => p.evaluate(`(() => { const z = ${M}.boden.stand; return z.look + (z.stein ? 's' : '') + (z.steg ? 'g' : ''); })()`);
// Auf den Vorplätzen der Märkte stehen seit 0.99.43 kleine Schmuckstücke, am Bahnhof auch eine Laterne. Sie zählen nicht zur Straße.
const objKeys = (vorplatz = false) => p.evaluate(`[...${M}.bilder.dinge].filter(d => /^vorplatz_/.test(d.name) === ${vorplatz}).map(d => d.key)`);
const carKeys = () => p.evaluate(`${M}.cars.map(c => c.o.texture.key)`);
const workBox = () => texts(`${M}.workBox ? [${M}.workBox] : []`);
const T = {
  tabs: { de: ['Aufträge', 'Märkte', 'Helfer', 'Projekte'], en: ['Orders', 'Markets', 'Helpers', 'Projects'], es: ['Pedidos', 'Mercados', 'Ayudantes', 'Proyectos'], ru: ['Заказы', 'Магазины', 'Помощники', 'Проекты'] }[L],
  crew: { de: ['Milchbote', 'Lagermeisterin', 'Stadtschreiber'], en: ['Milk runner', 'Warehouse keeper', 'Town clerk'], es: ['Lechero', 'Jefa de almacén', 'Escribano municipal'], ru: ['Молочник', 'Кладовщица', 'Городской писарь'] }[L],
  none: { de: 'noch nicht eingestellt', en: 'not hired yet', es: 'aún sin contratar', ru: 'ещё не нанят' }[L],
  level: (n, of) => ({ de: `Stufe ${n} von ${of}`, en: `Level ${n} of ${of}`, es: `Nivel ${n} de ${of}`, ru: `Уровень ${n} из ${of}` }[L]),
  rest: (n) => ({ de: `Stufe ${n} · macht Pause`, en: `Level ${n} · on a break`, es: `Nivel ${n} · en pausa`, ru: `Уровень ${n} · на перерыве` }[L]),
  locked: { de: 'Erst erschließen:', en: 'Open up first:', es: 'Primero urbaniza:', ru: 'Сначала освой:' }[L],
  top: { de: 'Höchste Stufe', en: 'Top level', es: 'Nivel máximo', ru: 'Высший уровень' }[L],
  bio: { de: 'Gartenviertel', en: 'Garden quarter', es: 'Barrio de los jardines', ru: 'Садовый квартал' }[L],
  // Passt die Zeile neben den anderen Texten nicht, steht seit 0.99.54 die kurze Fassung da statt kleinerer Schrift.
  stockKurz: (n) => ({ de: `Stadtlager (bis ${n})`, en: `Warehouse (up to ${n})`, es: `Almacén (hasta ${n})`, ru: `Склад (до ${n})` }[L]),
  stock: (n) => ({ de: `Stadtlager (je Ware bis ${n})`, en: `Town warehouse (up to ${n} of each)`, es: `Almacén de la ciudad (hasta ${n} de cada)`, ru: `Городской склад (каждого товара до ${n})` }[L]),
  page: (n, of) => ({ de: `Seite ${n} von ${of}`, en: `Page ${n} of ${of}`, es: `Página ${n} de ${of}`, ru: `Страница ${n} из ${of}` }[L]),
  done: { de: 'Fertig', en: 'Done', es: 'Listo', ru: 'Готово' }[L],
  pflaster: { de: 'Straße pflastern', en: 'Pave the road', es: 'Empedrar la calle', ru: 'Замостить дорогу' }[L],
  bruecke: { de: 'Steinbrücke', en: 'Stone bridge', es: 'Puente de piedra', ru: 'Каменный мост' }[L],
  payout: { de: 'Gewinn abführen', en: 'Pay out profit', es: 'Entregar ganancias', ru: 'Перечислить прибыль' }[L],
  arrives: { de: 'In der Stadtkasse kommen an', en: 'Arrives in the town funds', es: 'Llega a la caja de la ciudad', ru: 'Приходит в городскую кассу' }[L],
  trade: '^(Handel|Trade|Comercio|Торговля)$',
  supplies: { de: 'Baustoffhandel', en: 'Building supplies', es: 'Almacén de materiales', ru: 'Торговля стройматериалами' }[L],
};
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));

// ---------- 1. Ein Stand von vor 0.37: keine Helfer, keine Projekte, alles andere bleibt ----------
// Supermarkt wird gespielt, Hofladen läuft mit Filialleitung, der Dorfladen ohne. Drei Viertel sind erschlossen.
const cityA = {
  goals: goals(2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus'],
  made: { kuhweide: 10, baeckerei: 5, schreinerei: 2 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {},
};
await seed(v3({ mode: 'markt', stadt: 40000, taler: 9000, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], shops: { hof: shop({ taler: 3000 }), dorf: shop({ upgrades: {}, taler: 4000 }) }, city: cityA }));
await toMap();
let s = await live();
check(JSON.stringify(s.city.crew) === '{}' && JSON.stringify(s.city.crewOff) === '[]' && JSON.stringify(s.city.works) === '{}', 'Alter Stand: noch kein Stadthelfer, kein Stadtprojekt', JSON.stringify([s.city.crew, s.city.crewOff, s.city.works]));
check(s.stadt === 40000 && Math.floor(s.city.made.kuhweide) === 10 && s.city.stock.rohmilch === 20 && s.city.town.placed.length >= 10, 'Stadtkasse, Ware und Gebäude sind geblieben', JSON.stringify([s.stadt, s.city.made, s.city.stock]));
check((await ground()) === '0' && !(await objKeys()).some((k) => /baustelle|laterne/.test(k)), 'Die Karte zeigt die Straße wie bisher, keine Baustelle, keine Laterne', await ground());

// ---------- 2. Auftragsbrett: fünf Reiter („Heute“ heißt seit 0.99.2 „Wünsche“, die Woche steht auf dem Zettel), Stadthelfer einstellen ----------
await hub('auftraege');
let hb = await btns();
let ct = await cardTexts();
check((await cardId()) === 'brett' && hb.filter((x) => x.kind === 'tab').map((x) => x.id).join() === 'auftraege,liefern,wuensche,helfer,projekte' && T.tabs.every((x) => ct.includes(x)), 'Das Auftragsbrett hat fünf Reiter: Aufträge, Märkte, Wünsche, Helfer, Projekte', JSON.stringify(hb.filter((x) => x.kind === 'tab').map((x) => x.id)));
check(has(ct, T.stock(50)) || has(ct, T.stockKurz(50)), 'Das Stadtlager fasst 50 Stück je Ware', JSON.stringify(ct.filter((x) => /50/.test(x))));
await hubTap('tab', 'helfer');
ct = await cardTexts();
hb = await btns();
const hire = (id) => hb.find((x) => x.kind === 'helfer' && x.id === id);
check(T.crew.every((x) => ct.includes(x)) && ct.filter((x) => x === T.none).length === 3, 'Reiter Helfer: Milchbote, Lagermeisterin und Stadtschreiber, noch keiner eingestellt', JSON.stringify(ct.slice(0, 14)));
check(!!hire('milchbote')?.on && !!hire('lagermeisterin')?.on && !!hire('stadtschreiber')?.on && has(ct, num(3000)) && has(ct, num(1000)) && has(ct, num(5000)) && !hb.some((x) => x.kind === 'pause'), 'Einstellen kostet 3.000, 1.000 und 5.000 Taler', JSON.stringify(ct.filter((x) => /\d/.test(x))));
await shot('2helfer');
// Milchbote, Stufe 1: sammelt im Hofviertel ein (Kuhweide, Schreinerei), die Bäckerei im Dorfviertel noch nicht.
await hubTap('helfer', 'milchbote');
s = await live();
check(s.stadt === 37000 && s.city.crew.milchbote === 1, 'Milchbote eingestellt: 3.000 Taler weniger', JSON.stringify([s.stadt, s.city.crew]));
check(s.city.stock.rohmilch === 30 && s.city.made.kuhweide < 1, 'Er hat gleich die Kuhweiden geleert: 10 Rohmilch mehr im Stadtlager', JSON.stringify([s.city.stock, s.city.made]));
check((s.city.ramp.holz ?? 0) === 2 && s.city.made.schreinerei < 1, 'Die Kisten der Schreinerei stehen an der Rampe', JSON.stringify(s.city.ramp));
check(Math.floor(s.city.made.baeckerei) === 5 && !(s.city.stock.brot > 0), 'Die Bäckerei im Dorfviertel lässt er auf Stufe 1 stehen', JSON.stringify(s.city.made));
ct = await cardTexts();
check((await cardId()) === 'brett' && has(ct, T.level(1, 7)) && !!(await btn('pause', 'milchbote')) && has(ct, num(6000)), 'Das Brett zeigt Stufe 1 von 7, die nächste Stufe für 6.000 Taler und den Knopf für die Pause', JSON.stringify(ct.filter((x) => /\d/.test(x)).slice(0, 6)));
// Pause: Er sammelt nicht, bis er weiterarbeitet.
await hubTap('pause', 'milchbote');
await C(`city.made.kuhweide = 6.5;`);
await tick();
s = await live();
ct = await cardTexts();
check(s.city.crewOff.join() === 'milchbote' && s.city.stock.rohmilch === 30 && Math.floor(s.city.made.kuhweide) === 6 && has(ct, T.rest(1)), 'In der Pause bleibt die Ware an der Kuhweide liegen, das Brett sagt es', JSON.stringify([s.city.crewOff, s.city.stock, s.city.made.kuhweide]));
await shot('2pause');
await hubTap('pause', 'milchbote');
s = await live();
check(s.city.crewOff.length === 0 && s.city.stock.rohmilch === 36 && s.city.made.kuhweide < 1, 'Zurück aus der Pause sammelt er sofort ein', JSON.stringify([s.city.crewOff, s.city.stock]));
// Stufe 2 nimmt das Dorfviertel dazu.
await hubTap('helfer', 'milchbote');
s = await live();
check(s.stadt === 31000 && s.city.crew.milchbote === 2 && s.city.stock.brot === 5 && s.city.made.baeckerei < 1, 'Stufe 2 für 6.000 Taler: Jetzt holt er auch das Brot der Bäckerei', JSON.stringify([s.stadt, s.city.stock]));
// Lagermeisterin: größeres Stadtlager.
await hubTap('helfer', 'lagermeisterin');
s = await live();
check(s.stadt === 30000 && s.city.crew.lagermeisterin === 1 && (await C(`return c.stockMax(city);`)) === 75 && !(await btn('pause', 'lagermeisterin')), 'Lagermeisterin für 1.000 Taler: Das Stadtlager fasst 75 Stück, eine Pause braucht sie nicht', JSON.stringify([s.stadt, s.city.crew]));
await hubTap('tab', 'auftraege');
ct = await cardTexts();
check(has(ct, T.stock(75)) || has(ct, T.stockKurz(75)), 'Das Brett nennt das größere Stadtlager');
await hubTap('tab', 'helfer');
// Stadtschreiber, Stufe 1: füllt den Lieferkorb, sobald kein Hochbetrieb läuft. Der Hofladen bekommt 12 Rohmilch.
await hubTap('helfer', 'stadtschreiber');
s = await live();
check(s.stadt === 25000 && s.city.crew.stadtschreiber === 1 && s.city.stock.rohmilch === 24 && !!s.city.rush.hof && s.city.rush.hof.until > Date.now(), 'Stadtschreiber für 5.000 Taler: Er beliefert gleich den Hofladen, dort läuft Hochbetrieb', JSON.stringify([s.stadt, s.city.stock, s.city.rush]));
check(!(s.city.fresh.dorf > 0) && s.city.stock.brot === 5, 'Für den Dorfladen reicht das Brot noch nicht: Er wartet', JSON.stringify([s.city.fresh, s.city.stock]));
await C(`city.stock.brot = 12;`);
await tick();
s = await live();
check(s.city.fresh.dorf === 1 && s.city.stock.brot === 0 && s.city.stock.rohmilch === 24, 'Sobald 12 Brot da sind, beliefert er den Dorfladen. Den Hofladen stapelt er nicht', JSON.stringify([s.city.fresh, s.city.stock]));
await hub('helfer');
ct = await cardTexts();
hb = await btns();
check(!hire('stadtschreiber') && has(ct, T.locked) && has(ct, T.bio) && !!(await btn('pause', 'stadtschreiber')), 'Seine Stufe 2 gibt es erst mit dem Gartenviertel: kein Knopf, das Brett nennt das Viertel', JSON.stringify(ct.filter((x) => x.includes(T.locked) || x.includes(T.bio))));
await shot('2helfer_da');
// Zu wenig Taler: Der Knopf ist grau.
await C(`s.stadt = 500;`);
await hub('helfer');
let kb = await btn('helfer', 'lagermeisterin');
check(!!kb && !kb.on, 'Mit 500 Talern ist der Knopf für die nächste Stufe grau', JSON.stringify(kb));
await tap(kb); await p.waitForTimeout(350);
s = await live();
check(s.stadt === 500 && s.city.crew.lagermeisterin === 1, 'Ein Tipp darauf kauft nichts');
await C(`s.stadt = 25000; ${M}.setKasse(25000);`);

// ---------- 3. Stadtprojekte: Raten zahlen, die Stadt verändert sich ----------
await hubTap('tab', 'projekte');
ct = await cardTexts();
hb = await btns();
const proj = (id) => hb.find((x) => x.kind === 'projekt' && x.id === id);
check(!!proj('pflaster')?.on && !!proj('wochenmarkt')?.on && !!proj('steg')?.on && !proj('stadtpark') && !proj('steinbruecke') && has(ct, T.page(1, 2)), 'Reiter Projekte: Pflaster, Wochenmarkt und Steg lassen sich anfangen, Stadtpark und Steinbrücke warten auf ihr Viertel', JSON.stringify(hb.filter((x) => x.kind === 'projekt')));
check(has(ct, T.pflaster) && has(ct, num(1000)) && has(ct, num(3000)) && has(ct, num(4000)) && ct.filter((x) => x === '0/10').length === 5 && ct.filter((x) => x === T.locked).length === 2, 'Jedes Projekt hat zehn Raten: 1.000, 3.000 und 4.000 Taler', JSON.stringify(ct.filter((x) => /\d/.test(x))));
await shot('3projekte');
await hubTap('seite', 'vor');
ct = await cardTexts();
hb = await btns();
check(has(ct, T.page(2, 2)) && !hb.some((x) => x.kind === 'projekt') && ct.filter((x) => x === T.locked).length === 4 && hb.find((x) => x.kind === 'seite' && x.id === 'vor')?.on === false, 'Seite 2: Buslinie, Asphalt, Beleuchtung und Aussichtsturm sind noch gesperrt', JSON.stringify(ct.filter((x) => x === T.locked).length));
await hubTap('seite', 'zurueck');
// Erste Rate für das Pflaster.
await hubTap('projekt', 'pflaster');
s = await live();
ct = await cardTexts();
check(s.stadt === 24000 && s.city.works.pflaster === 1 && ct.includes('1/10') && (await cardId()) === 'brett', 'Erste Rate: 1.000 Taler weniger, 1 von 10', JSON.stringify([s.stadt, s.city.works]));
for (let k = 0; k < 8; k++) await hubTap('projekt', 'pflaster', 300);
s = await live();
check(s.stadt === 16000 && s.city.works.pflaster === 9 && (await ground()) === '0' && (await C(`return c.tillSpeed(city);`)) === 1, 'Nach neun Raten wirkt das Projekt noch nicht', JSON.stringify([s.stadt, s.city.works]));
// Die zehnte Rate: Die Karte baut sich neu auf und zeigt die gepflasterte Straße.
await hubTap('projekt', 'pflaster', 300);
await mapReady();
await p.waitForFunction(() => !!window.__game.scene.getScene('Map').workBox, null, { timeout: 8000 }).catch(() => console.log('SCHILD NOT FOUND'));
await p.waitForTimeout(500);
s = await live();
let wb = await workBox();
check(s.stadt === 15000 && s.city.works.pflaster === 10 && has(wb, T.pflaster) && (await cardId()) === null, 'Zehnte Rate: Das Projekt ist fertig, ein Schild sagt es', JSON.stringify(wb));
check((await ground()) === '1' && (await C(`return c.tillSpeed(city);`)) === 1.05, 'Die Kiesstraße ist gepflastert, die Kassen füllen sich 5 % schneller', await ground());
await shot('3pflaster');
await hub('projekte');
ct = await cardTexts();
check(!(await btn('projekt', 'pflaster')) && ct.includes('10/10') && ct.includes(T.done), 'Am Brett steht das Pflaster als fertig, ohne Knopf', JSON.stringify(ct.filter((x) => /10/.test(x))));
// Wochenmarkt: Ab der ersten Rate steht eine Baustelle in der Landschaft. Ein Tipp darauf öffnet das Brett.
await hubTap('projekt', 'wochenmarkt');
s = await live();
check(s.stadt === 12000 && s.city.works.wochenmarkt === 1, 'Erste Rate für den Wochenmarkt: 3.000 Taler', JSON.stringify([s.stadt, s.city.works]));
await closeCard();
await toMap();
const site = await p.evaluate(`(() => { const h = ${M}.hits.find(x => x.kind === 'projekt' && x.id === 'wochenmarkt'); return h ? { ...h.at } : null; })()`);
check(!!site && (await objKeys()).includes('baustelle_1'), 'Am Platz des Wochenmarkts steht eine Baustelle', JSON.stringify(site));
if (site) {
  await p.evaluate(`${M}.setView(${site.x}, ${site.y}, 0.8)`); await p.waitForTimeout(350);
  await shot('3baustelle');
  await tap(await p.evaluate(`${M}.toScreen(${site.x}, ${site.y})`)); await p.waitForTimeout(700);
  check((await cardId()) === 'brett' && !!(await btn('projekt', 'wochenmarkt')) && has(await cardTexts(), T.page(1, 2)), 'Ein Tipp auf die Baustelle öffnet am Brett die Seite mit dem Projekt', JSON.stringify(await cardId()));
  await closeCard();
}

// ---------- 4. Gewinn abführen: von der Ladenkasse in die Stadtkasse ----------
await p.evaluate(`${M}.openCard('hof', false)`); await p.waitForTimeout(500);
ct = await cardTexts();
let pb = await pay();
check(has(ct, T.payout) && !!pb && pb.on, 'Hofladen mit Filialleitung: Das Blatt hat den Knopf "Gewinn abführen"', JSON.stringify(pb));
await shot('4markt');
await tap(pb); await p.waitForTimeout(600);
ct = await cardTexts();
pb = await pay();
check(ct.includes(T.payout) && ct.includes(num(3000)) && ct.includes(num(2500)) && ct.includes(num(500)) && has(ct, T.arrives) && ct.includes(`+${num(500)}`) && !!pb && pb.on, 'Das Blatt rechnet vor: 3.000 in der Ladenkasse, 500 bleiben, 2.500 gehen ab, 500 kommen an', JSON.stringify(ct));
s = await live();
check(s.taler.hof === 3000 && s.stadt === 12000, 'Bis hierher ist nichts abgeführt');
await shot('4abfuehren');
await tap(pb); await p.waitForTimeout(700);
s = await live();
pb = await pay();
check(s.taler.hof === 500 && s.stadt === 12500 && (s.zahl.abgefuehrt ?? 0) === 500, 'Abgeführt: Der Hofladen behält 500 Taler, die Stadtkasse bekommt 500', JSON.stringify([s.taler, s.stadt]));
check((await cardId()) === 'hof' && !!pb && !pb.on, 'Zurück am Blatt des Markts ist der Knopf grau: Es gibt nichts mehr abzuführen', JSON.stringify(pb));
await closeCard();
await p.evaluate(`${M}.openCard('dorf', false)`); await p.waitForTimeout(500);
check((await pay()) === null && !has(await cardTexts(), T.payout), 'Dorfladen ohne Filialleitung: kein Knopf zum Abführen');
await closeCard();
await p.evaluate(`${M}.openCard('markt', false)`); await p.waitForTimeout(500);
pb = await pay();
check(!!pb && pb.on, 'Supermarkt mit Filialleitung kann Gewinn abführen', JSON.stringify(pb));
await p.evaluate(`${M}.openPayout('markt',false)`);
const vorschau = await p.evaluate(() => __town.ledger('markt')), abgabeMarkt = await pay();
check(abgabeMarkt?.on && vorschau.keep > 1500 && vorschau.shop === 9000 && vorschau.shop - vorschau.take >= vorschau.keep && (await cardTexts()).includes(num(vorschau.shop - vorschau.take)), 'Im Supermarkt bleibt Geld für Miete und Puffer', JSON.stringify(vorschau));
await closeCard();

// ---------- 5. Alle Viertel: Stadtschreiber auf Stufe 3, die großen Projekte, ihre Spuren in der Landschaft ----------
const works9 = { pflaster: 10, wochenmarkt: 9, steg: 9, stadtpark: 9, steinbruecke: 9, buslinie: 9, asphalt: 9, beleuchtung: 9, aussichtsturm: 9 };
const cityB = { ...cityA, goals: goals(6), shipped: ALL, made: {}, stock: {}, crew: { milchbote: 2, stadtschreiber: 2 }, crewOff: [], works: works9, board: [] };
const shopsB = { hof: shop({ taler: 3000000 }), dorf: shop({ taler: 10000000 }), markt: shop({ upgrades: {}, taler: 50000 }), bio: shop({}), gross: shop({}), feinkost: shop({}) };
await seed(v3({ mode: 'bahnhof', stadt: 5000000, taler: 100000, miles: ALL.map((m) => `${m}-sterne`), shops: shopsB, city: cityB }));
await toMap();
s = await live();
let keys = await objKeys();
let cars = await carKeys();
const town = await p.evaluate(`(() => { const t = ${M}.t; return { lamps: t.lamps.length, sites: t.sites.map(x => x.id) }; })()`);
check(s.city.works.steinbruecke === 9 && s.taler.hof === 3000000 && s.taler.dorf === 10000000 && s.stadt === 5000000, 'Stand mit sieben Märkten: acht Projekte stehen bei neun Raten', JSON.stringify(s.city.works));
check((await ground()) === '1' && keys.filter((k) => k.startsWith('baustelle_')).length === 4 && !keys.includes('deko_laterne') && !cars.some((k) => k.startsWith('bus_')) && cars.length >= 8, 'Vier Baustellen, keine Laterne, kein Bus: Fertig ist erst das Pflaster', JSON.stringify([await ground(), keys.filter((k) => /baustelle/.test(k)), cars]));
check((await objKeys(true)).filter((k) => k === 'deko_laterne').length === 1, 'Die einzige Laterne steht auf dem Vorplatz des Bahnhofs', JSON.stringify(await objKeys(true)));
// Stadtschreiber, Stufe 3: führt die Gewinne ab, nur nicht dort, wo gerade gespielt wird, und nicht ohne Filialleitung.
await hub('helfer');
ct = await cardTexts();
check(has(ct, num(250000)) && !!(await btn('helfer', 'stadtschreiber'))?.on, 'Mit der Altstadt gibt es seine Stufe 3 für 250.000 Taler', JSON.stringify(ct.filter((x) => /250/.test(x))));
await hubTap('helfer', 'stadtschreiber');
s = await live();
// Seit 0.99.12 lässt er so viel im Laden, wie dort noch für alles Übrige nötig ist (`restImLaden`). Vom Rest kommt wie immer ein Fünftel an.
const weg = [3000000 - s.taler.hof, 10000000 - s.taler.dorf];
check(s.city.crew.stadtschreiber === 3 && weg.every((x) => x > 0) && s.taler.hof > 500 && s.taler.dorf > 1000 && Math.abs(s.stadt - (5000000 - 250000 + (weg[0] + weg[1]) / 5)) <= 2, 'Stufe 3: Er führt gleich ab und lässt den Läden, was sie noch brauchen. Ein Fünftel kommt in der Stadtkasse an', JSON.stringify([s.taler, s.stadt, weg]));
check(s.taler.markt === 50000 && s.taler.bahnhof === 100000, 'Der Supermarkt ohne Filialleitung und der Markt, in dem gespielt wird, behalten ihre Kasse', JSON.stringify(s.taler));
ct = await cardTexts();
check(!(await btn('helfer', 'stadtschreiber')) && has(ct, T.top) && has(ct, T.level(3, 3)), 'Das Brett zeigt die höchste Stufe', JSON.stringify(ct.filter((x) => x.includes(T.top))));
await shot('5helfer');
const stadt0 = s.stadt;
// Steinbrücke: letzte Rate am Brett.
await hubTap('tab', 'projekte');
check(!!(await btn('projekt', 'steinbruecke'))?.on && !!(await btn('projekt', 'stadtpark'))?.on, 'Alle Projekte lassen sich jetzt zahlen');
await hubTap('projekt', 'steinbruecke', 300);
await mapReady();
await p.waitForFunction(() => !!window.__game.scene.getScene('Map').workBox, null, { timeout: 8000 }).catch(() => console.log('SCHILD NOT FOUND'));
await p.waitForTimeout(500);
s = await live();
wb = await workBox();
check(s.stadt === stadt0 - 30000 && s.city.works.steinbruecke === 10 && has(wb, T.bruecke) && (await ground()) === '1s', 'Letzte Rate für die Steinbrücke (30.000 Taler): Die Karte zeigt sie, ein Schild feiert sie', JSON.stringify([wb, await ground()]));
check((await C(`return c.tillSpeed(city);`)) === 1.1, 'Pflaster und Steinbrücke: Die Kassen füllen sich 10 % schneller');
await shot('5bruecke');
// Die übrigen sieben Projekte: je eine letzte Rate.
const sahne0 = s.sahne;
const paid = await C(`return ['wochenmarkt', 'steg', 'stadtpark', 'buslinie', 'asphalt', 'beleuchtung', 'aussichtsturm'].map((id) => c.payWork(c.src, c.work(id)));`);
s = await live();
const rest = 3000 + 4000 + 12000 + 40000 + 80000 + 100000 + 200000;
check(paid.every((x) => x === 'done') && s.stadt === stadt0 - 30000 - rest && Object.values(s.city.works).every((n) => n === 10), 'Alle neun Projekte sind fertig', JSON.stringify([paid, s.stadt]));
check(s.sahne === sahne0 + 2 && s.miles.includes('stadt-projekt-aussichtsturm'), 'Der Aussichtsturm bringt 2 Sahne-Punkte', JSON.stringify([sahne0, s.sahne]));
const fx = await C(`return { till: c.tillSpeed(city), orders: c.orderBonus(city), store: c.storeHours(city), ramp: c.rampMax(city), minutes: c.starMinutes(city), comfort: c.comfortMax(city) };`);
check(fx.till === 1.2 && Math.abs(fx.orders - 1.2) < 1e-9 && fx.store === 6 && fx.ramp === 18 && fx.minutes === 20 && fx.comfort === 0.35, 'Wirkung aller Projekte: Kassen +20 %, Aufträge +20 %, 6 Stunden Vorrat, Rampen für 18 Kisten, 20 Minuten je Stern, Wohlfühl-Bonus bis 35 %', JSON.stringify(fx));
await toMap();
keys = await objKeys();
cars = await carKeys();
check((await ground()) === '2sg', 'Die Landschaft zeigt Asphalt, Steinbrücke und Steg', await ground());
check(town.sites.every((id) => keys.includes(`${id}_1`)) && !keys.some((k) => k.startsWith('baustelle_')), 'Wochenmarkt, Stadtpark, Aussichtsturm und Haltestelle stehen fertig da', JSON.stringify(keys.filter((k) => town.sites.some((id) => k.includes(id)))));
check(town.lamps >= 10 && keys.filter((k) => k === 'deko_laterne').length === town.lamps, 'An der Straße stehen die Laternen', `${keys.filter((k) => k === 'deko_laterne').length} von ${town.lamps}`);
check(cars.filter((k) => k.startsWith('bus_')).length === 2, 'Mit der Buslinie fahren zwei Busse', JSON.stringify(cars));
await p.evaluate(`(() => { const s = ${M}; const b = s.t.bridge; s.setView(b.x + 300, b.y + 300, 0.5); })()`); await p.waitForTimeout(600);
await shot('5fertig');
await hub('projekte');
ct = await cardTexts();
check(ct.filter((x) => x === '10/10').length === 5 && ct.filter((x) => x === T.done).length === 5 && !(await btns()).some((x) => x.kind === 'projekt'), 'Am Brett sind alle fertig', JSON.stringify(ct.filter((x) => /\/10/.test(x))));
await closeCard();

// ---------- 6. Baustoffhandel im Bauhof ----------
await p.evaluate(`${M}.scene.start('Bauhof', { back: 'Map' })`);
await p.waitForFunction(() => window.__game.scene.isActive('Bauhof'), null, { timeout: 15000 }).catch(() => console.log('BAUHOF NOT FOUND')); await p.waitForTimeout(800);
const click = async (re, key) => {
  const pos = await p.evaluate(([re, key]) => {
    const r = new RegExp(re); let found = null;
    const walk = (o, ox, oy) => { if (o.type !== 'Container') return; if (o.input && o.input.enabled && o.list.some(c => c.type === 'Text' && r.test(c.text)) && (!found || o.depth >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth }; o.list.forEach(c => walk(c, ox + o.x, oy + o.y)); };
    window.__game.scene.getScene(key).children.list.forEach(o => walk(o, 0, 0));
    return found;
  }, [re, key]);
  if (!pos) { console.log('BUTTON NOT FOUND', re); return false; }
  await tap(pos); await p.waitForTimeout(500); return true;
};
const trade = () => p.evaluate(`${B}.tradeBtns.map(b => ({ ...b }))`);
const yardTexts = () => texts(`${B}.listObjs`);
await click(T.trade, 'Bauhof');
let tb = await trade();
ct = await yardTexts();
check(tb.length === 28 && tb.every((x) => x.on) && ct.includes(T.supplies), 'Der Knopf "Handel" öffnet den Baustoffhandel: sieben Baustoffe in vier Stufen', `${tb.length} Knöpfe`);
check(ct.includes(num(100)) && ct.includes(num(200)) && ct.includes(num(800)) && ct.includes(num(12000)) && ct.includes(num(96000)), 'Preise: Bretter 100, Balken 200, Dachstuhl 800, Lampe 12.000, Bahnsteig 96.000 Taler', JSON.stringify(ct.filter((x) => /\d/.test(x)).slice(0, 8)));
await shot('6handel');
s = await live();
const stadt1 = s.stadt;
const boards = (x) => x && x.chain === 'holz' && x.tier === 2;
const n0 = s.city.board.filter(boards).length;
await tap(tb.find((x) => x.chain === 'holz' && x.tier === 2)); await p.waitForTimeout(500);
s = await live();
check(s.stadt === stadt1 - 200 && s.city.board.filter(boards).length === n0 + 1 && (await trade()).length === 28, 'Balken gekauft: 200 Taler weniger, sie liegen auf dem Brett, der Handel bleibt offen', JSON.stringify([s.stadt - stadt1, s.city.board.filter(Boolean)]));
// Knappe Kasse: Nur was bezahlbar ist, lässt sich kaufen.
await C(`s.stadt = 150;`);
await p.evaluate(`${B}.openTrade(true)`); await p.waitForTimeout(300);
tb = await trade();
check(tb.filter((x) => x.on).map((x) => `${x.chain}${x.tier}`).join() === 'holz1', 'Mit 150 Talern gibt es nur Bretter', JSON.stringify(tb.filter((x) => x.on)));
await tap(tb.find((x) => x.chain === 'ziegel' && x.tier === 1)); await p.waitForTimeout(350);
check((await live()).stadt === 150, 'Ein Tipp auf einen grauen Knopf kauft nichts');
// Volles Brett: Der Handel verkauft nichts.
await C(`s.stadt = 100000; city.board = Array.from({ length: c.CELLS }, (_, i) => city.board[i] || { chain: 'ziegel', tier: 1 });`);
await p.evaluate(`${B}.openTrade(true)`); await p.waitForTimeout(300);
tb = await trade();
check(tb.length === 28 && tb.every((x) => !x.on), 'Ist das Brett voll, sind alle Knöpfe grau');
await tap(tb[0]); await p.waitForTimeout(350);
check((await live()).stadt === 100000, 'Bei vollem Brett wird nichts gekauft');
await shot('6voll');

// ---------- 7. Teile für den nächsten Ausbau (Idee 3 aus der Durchsicht nach 0.99.5) ----------
// Bahnhofsküche auf Stufe 9 (Bahnsteig), Käserei auf Stufe 6 (Schaufenster), Bauernhaus auf Stufe 3 (Balken). Die Regeln prüft tests/kreis.ts.
const HOUSE = { kueche: { de: 'Bahnhofsküche', en: 'Station kitchen', es: 'Cocina de la estación', ru: 'Вокзальная кухня' }[L], kaese: { de: 'Käserei', en: 'Cheese dairy', es: 'Quesería', ru: 'Сыроварня' }[L] };
const SAVE = { de: 'Teile mit einem Häuschen heben sie für den nächsten Ausbau auf.', en: 'They save parts with a little house for your next upgrade.', es: 'Guardan las piezas con una casita para la próxima mejora.', ru: 'Детали с домиком они берегут для следующего улучшения.' }[L];
const crates = [[0, 'laternen', 4], [8, 'laternen', 4], [5, 'glas', 3], [10, 'glas', 3], [21, 'holz', 2], [22, 'holz', 1], [40, 'beton', 4]];
const board = Array(42).fill(null);
crates.forEach(([i, chain, tier]) => { board[i] = { chain, tier }; });
await seed(v3({
  stadt: 5000, miles: ALL.map((m) => `${m}-sterne`), marktOpen: true, shops: Object.fromEntries(ALL.slice(1).map((m) => [m, shop({ upgrades: {} })])), upgrades: {},
  city: {
    goals: Array(7).fill(true), shipped: ALL, rankMin: 0, feste: [], made: {}, stock: {}, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [], tally: { orders: 5 }, rush: {}, fresh: {}, plots: Array(7).fill([]), dekoBought: 0,
    built: { bahnhofskueche: 1, kaeserei: 1, bauernhaus: 1 }, board, ramp: {}, plans: ['riesenrad'], progress: {}, yard: { haendler: 1, stapler: 5, schulung: 2 }, yardOff: ['haendler', 'stapler'],
    town: { placed: [['bauhof', 1], ['bahnhofskueche', 9], ['kaeserei', 6], ['bauernhaus', 3]].map(([id, level], i) => ({ uid: i + 1, id, c: 8 + 3 * i, r: 8, level })), stock: [], uid: 9 },
  },
}));
const yardOpen = async () => { await p.waitForFunction(() => { const s = window.__game.scene.getScene('Bauhof'); return window.__game.scene.isActive('Bauhof') && s.crates.length === 42 && s.crates.some(Boolean); }, null, { timeout: 20000 }).catch(() => console.log('BAUHOF NOT FOUND')); await p.waitForTimeout(300); };
await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Bauhof', { back: 'Map' }));
await yardOpen();
// Welche Felder tragen den Anhänger? Gelesen wird das Bild der Kiste, nicht die Regel.
const tags = () => p.evaluate(`${B}.crates.map((c, i) => (c && c.texture.key.endsWith('_haus') ? i : -1)).filter((i) => i >= 0)`);
const onBoard = () => p.evaluate(`${B}.src.city.board.map((c) => (c ? c.chain + c.tier : ''))`);
const cellAt = async (i, dx = 0, dy = 0) => { const q = await p.evaluate(`(() => { const s = ${B}; const c = s.cellPos(${i}); return { x: c.x + ${dx} * s.L.cell, y: c.y + ${dy} * s.L.cell }; })()`); return page(q); };
const noteText = () => p.evaluate(`${B}.note ? ${B}.note.box.list.filter((o) => o.type === 'Text').map((o) => o.text).join(' | ') : ''`);
const until = (what) => p.waitForFunction(what, null, { timeout: 8000, polling: 50 }).then(() => true, () => false);
const drag = async (from, to) => { await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 }); await p.mouse.move(to.x, to.y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300); };
check((await tags()).join() === '0,5,21', 'Das Häuschen hängt an je einem Bahnsteig, Schaufenster und Balken, nicht am zweiten gleichen Teil', (await tags()).join());
await shot('7haus');
// Antippen, einmal unten links und einmal rechts am Rand der Kiste: Der Zettel nennt Gebäude und Stufe, bewegt wird nichts.
const before7 = JSON.stringify(await onBoard());
for (const [i, dx, dy, name, level] of [[0, -0.42, 0.42, HOUSE.kueche, '10'], [5, 0.42, 0.1, HOUSE.kaese, '7']]) {
  const q = await cellAt(i, dx, dy);
  await p.mouse.click(q.x, q.y);
  await until(`!!${B}.note && ${B}.note.box.scaleX === 1 && !${B}.tweens.isTweening(${B}.note.box)`);
  const t = await noteText();
  check(t.includes(name) && t.includes(level), `Tipp auf das Teil: Der Zettel sagt, für wen es ist (${name})`, t);
  const r = await p.evaluate(`(() => { const b = ${B}.note.box.getBounds(); const g = window.__game.scale; return { l: b.left, r: g.width - b.right, t: b.top, b: g.height - b.bottom }; })()`);
  check(Math.min(r.l, r.r, r.t, r.b) >= 0, 'Der Zettel steht ganz im Bild', JSON.stringify(r));
  await shot(`7zettel_${level}`);
}
check(JSON.stringify(await onBoard()) === before7, 'Antippen bewegt keine Kiste');
const plain = await cellAt(40);
await p.mouse.click(plain.x, plain.y); await p.waitForTimeout(200);
check(await noteText() === '', 'Ein Tipp auf eine gewöhnliche Kiste schließt den Zettel und öffnet keinen');
// Schnell hintereinander tippen lässt höchstens einen Zettel stehen, er geht von selbst wieder weg.
const at0 = await cellAt(0), at5 = await cellAt(5);
for (let k = 0; k < 6; k++) { const q = k % 2 ? at5 : at0; await p.mouse.click(q.x, q.y); }
const papers = () => p.evaluate(`${B}.children.list.filter((o) => o.type === 'Container' && o.depth === 300).length`);
check(await papers() === 1, 'Nach sechs schnellen Tipps steht genau ein Zettel da', String(await papers()));
check(await until(`!${B}.note`) && await papers() === 0, 'Der Zettel geht von selbst weg');
// Ziehen: In der Hand steht unten, wofür das Teil ist. Danach hängt das Häuschen am Bahnsteig, den der Ausbau nehmen würde.
await p.mouse.move(at0.x, at0.y); await p.mouse.down(); const at30 = await cellAt(30); await p.mouse.move(at30.x, at30.y, { steps: 5 });
const held = await p.evaluate(`({ hint: ${B}.hint.text, tex: ${B}.crates[0].texture.key })`);
await p.mouse.up(); await p.waitForTimeout(300);
check(held.hint.includes(HOUSE.kueche) && held.tex.endsWith('_haus'), 'In der Hand behält das Teil sein Häuschen, unten steht, für wen es ist', JSON.stringify(held));
check((await onBoard())[30] === 'laternen4' && (await tags()).join() === '5,8,21', 'Nach dem Umlegen hängt ein Häuschen an einem der beiden Bahnsteige', (await tags()).join());
// Zusammenlegen: Der Spieler darf das aufgehobene Schaufenster verbauen. Dann ist das nächste Teil an der Reihe.
await drag(await cellAt(10), await cellAt(5));
check((await onBoard())[5] === 'glas4' && (await tags()).join() === '8,21', 'Zusammengelegt: Die neue Kiste trägt kein Häuschen mehr', (await tags()).join());
// Auf den Bauplan und in den Verkauf: beides geht wie immer.
const plan7 = await page(await p.evaluate(`(() => { const r = ${B}.planRects[0].rect; return { x: r.centerX, y: r.centerY }; })()`));
await drag(await cellAt(8), plan7);
check((await onBoard())[8] === '' && (await tags()).join() === '21,30', 'Das aufgehobene Teil darf auf den Bauplan, der andere Bahnsteig bekommt das Häuschen', (await tags()).join());
const sell7 = await page(await p.evaluate(`({ x: ${B}.L.sell.x, y: ${B}.L.sell.y })`));
await drag(await cellAt(21), sell7);
check((await onBoard())[21] === '' && (await tags()).join() === '30', 'Verkauft: kein Balken, kein Häuschen', (await tags()).join());
// Drehen: Das Häuschen bleibt an derselben Kiste.
await p.setViewportSize({ width: VH, height: VW });
await until(`window.__game.scale.width ${fmt === 'port' ? '>' : '<'} window.__game.scale.height && ${B}.sys.isActive() && ${B}.crates.some(Boolean)`); await p.waitForTimeout(500);
check((await tags()).join() === '30', 'Nach dem Drehen hängt es an derselben Kiste', (await tags()).join());
await shot('7gedreht');
await p.setViewportSize({ width: VW, height: VH });
await until(`window.__game.scale.width ${fmt === 'port' ? '<' : '>'} window.__game.scale.height && ${B}.sys.isActive() && ${B}.crates.some(Boolean)`); await p.waitForTimeout(500);
// Der Händler räumt ein volles Brett, während der Bauhof offen ist: Der letzte Bahnsteig bleibt.
await C(`city.board = city.board.map((x, i) => x || { chain: 'holz', tier: i % 2 ? 4 : 1 }); city.yardOff = ['stapler'];`);
await until(`window.__save().city.board.filter((x) => !x).length >= 6`);
await p.waitForTimeout(400);
check((await onBoard())[30] === 'laternen4' && (await onBoard()).filter((x) => !x).length === 6 && (await tags()).includes(30), 'Der Händler schafft Platz und lässt den Bahnsteig für die Bahnhofsküche liegen', JSON.stringify(await tags()));
// Die Tafel der Helfer erklärt das Häuschen.
await click({ de: '^Helfer$', en: '^Helpers$', es: '^Ayudantes$', ru: '^Помощники$' }[L], 'Bauhof');
const room = await p.evaluate(`(() => {
  const s = ${B}; const t = s.listObjs.find((o) => o.type === 'Text' && o.text === ${JSON.stringify(SAVE)}); const h = s.listObjs.find((o) => o.type === 'Image' && o.texture.key === 'bh_haus');
  if (!t || !h) return null;
  const a = t.getBounds(), b = h.getBounds(), L = s.L.list; const done = s.listObjs.filter((o) => o.type === 'Container' && o.input).map((o) => o.getBounds()).sort((x, y) => y.bottom - x.bottom)[0];
  return { scale: t.scaleX, left: b.left - L.x, right: L.x + L.w - a.right, below: done.top - Math.max(a.bottom, b.bottom), gap: a.left - b.right };
})()`);
check(!!room && room.scale > 0.8 && room.left > 0 && room.right > 0 && room.below > 0 && room.gap >= 0, 'Auf der Tafel der Helfer steht ein Satz mit dem Häuschen, er passt über den Knopf', JSON.stringify(room));
await shot('7tafel');

const miss = await p.evaluate(`[...window.__i18n.missing]`); const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
check(!miss.length && !table.length && !errs.length, 'Texte und Fehler');
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
