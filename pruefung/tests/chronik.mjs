// Extras, Teil 2 (0.39, Etappe 6): Stadtname mit Ortsschild, Jahreszeiten, Abendstimmung mit Lichtern, Stadtchronik
// und die Erfolge der Gruppe „Stadtleben“. Dazu der Umzug eines Stands von vor 0.39.
// node tests/chronik.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Die Regeln allein prüft tests/kreis.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `C${fmt[0]}_${L}`;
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
// Die Uhr der Karte (Jahreszeit, Abendstimmung) steht in den Einstellungen der Karte. Nach jedem Neuladen wird sie neu gestellt.
let now = '2026-12-02T12:00:00';
const clock = async (iso) => { now = iso; await p.evaluate((iso) => { window.__town.clock = () => new Date(iso); }, iso); };
const seed = async (s) => { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]); await p.reload(); await bereit(p, 1300); await clock(now); };
const live = () => p.evaluate(`(() => { const s = window.__save(); return JSON.parse(JSON.stringify({ city: s.city, stadt: s.stadt, erfolge: s.erfolge })); })()`);
const stored = () => p.evaluate(`JSON.parse(localStorage.getItem('${KEY}'))`);
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(600); };
const toMap = async () => { await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Map')); await mapReady(); };
const again = async () => { await p.evaluate(`${M}.scene.restart({ quiet: true })`); await p.waitForTimeout(200); await mapReady(); };
const texts = (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`);
const cardTexts = () => texts(`${M}.card && ${M}.card.parts`);
const cardId = () => p.evaluate(`${M}.card ? ${M}.card.id : null`);
const closeCard = async () => { await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(250); };
const C = (body) => p.evaluate(`(() => { const c = window.__city; const s = window.__save(); const city = s.city; ${body} })()`);
const sep = L === 'en' ? ',' : L === 'ru' ? ' ' : '.';
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
const has = (list, ...parts) => list.some((x) => parts.every((q) => x.includes(q)));
const btns = () => p.evaluate(`${M}.hubBtns.map(b => ({ ...b }))`);
const btn = async (kind, id = '') => (await btns()).find((x) => x.kind === kind && x.id === id) || null;
const hubTap = async (kind, id = '', wait = 450) => { const k = await btn(kind, id); if (!k) { console.log('BUTTON NOT FOUND', kind, id); return false; } await tap(k); await p.waitForTimeout(wait); return true; };
const probe = () => p.evaluate(`${M}.probe()`);
const tick = async () => { await p.evaluate(`${M}.goodsTick()`); await p.waitForTimeout(250); };
const title = () => p.evaluate(`${M}.titleText.text`);
const signText = () => texts(`${M}.tags.filter(t => t.kind === 'ortsschild').map(t => t.box)`);
const inputs = () => p.evaluate(`document.querySelectorAll('input').length`);
const look = () => p.evaluate(`(() => { const m = ${M}; return { season: m.season, bits: m.seasonBits.length, night: m.night, shade: m.nightShade.visible, layer: m.lightLayer.visible, glows: m.glows.length, lit: m.glows.filter(l => l.o.alpha > 0.05).length, boden: m.boden.stand.jahr }; })()`);
const T = {
  yours: { de: 'Deine Stadt', en: 'Your town', es: 'Tu ciudad', ru: 'Твой город' }[L],
  name: { de: 'Name der Stadt', en: 'Town name', es: 'Nombre de la ciudad', ru: 'Название города' }[L],
  none: { de: 'Noch ohne Namen', en: 'No name yet', es: 'Aún sin nombre', ru: 'Пока без названия' }[L],
  season: { fruehling: { de: 'Frühling', en: 'Spring', es: 'Primavera', ru: 'Весна' }[L], sommer: { de: 'Sommer', en: 'Summer', es: 'Verano', ru: 'Лето' }[L], herbst: { de: 'Herbst', en: 'Autumn', es: 'Otoño', ru: 'Осень' }[L], winter: { de: 'Winter', en: 'Winter', es: 'Invierno', ru: 'Зима' }[L] },
  tomorrow: (a, z) => ({ de: `${a} · morgen kommt: ${z}`, en: `${a} · tomorrow: ${z}`, es: `${a} · mañana llega: ${z}`, ru: `${a} · завтра: ${z}` }[L]),
  inDays: (a, n, z) => ({ de: `${a} · in ${n} Tagen kommt: ${z}`, en: `${a} · in ${n} days: ${z}`, es: `${a} · en ${n} días llega: ${z}`, ru: `${a} · через ${n} дн.: ${z}` }[L]),
  later: { de: 'Kommt mit dem Stadtprojekt „Straßenbeleuchtung“', en: 'Comes with the town project “Street lighting”', es: 'Llega con el proyecto «Alumbrado público»', ru: 'Появится с проектом «Уличное освещение»' }[L],
  lights: { de: 'Abends wird es dunkel, Fenster und Laternen leuchten.', en: 'In the evening it gets dark, and windows and street lamps glow.', es: 'Por la tarde oscurece y brillan las ventanas y las farolas.', ru: 'Вечером темнеет, светятся окна и фонари.' }[L],
  on: { de: 'An', en: 'On', es: 'Encendido', ru: 'Вкл.' }[L],
  off: { de: 'Aus', en: 'Off', es: 'Apagado', ru: 'Выкл.' }[L],
  chronik: (n) => ({ de: `Chronik: ${n} %`, en: `Chronicle: ${n}%`, es: `Crónica: ${n} %`, ru: `Летопись: ${n} %` }[L]),
  album: { de: 'Stadtchronik', en: 'Town chronicle', es: 'Crónica de la ciudad', ru: 'Летопись города' }[L],
  entries: (a, z, n) => ({ de: `${a} von ${z} Einträgen · ${n} %`, en: `${a} of ${z} entries · ${n}%`, es: `${a} de ${z} entradas · ${n} %`, ru: `${a} из ${z} записей · ${n} %` }[L].replace(' %', '\u00a0%')),
  pageOf: (a, z) => ({ de: `Seite ${a} von ${z}`, en: `Page ${a} of ${z}`, es: `Página ${a} de ${z}`, ru: `Страница ${a} из ${z}` }[L]),
  got: { de: 'Dabei', en: 'Collected', es: 'Conseguido', ru: 'Есть' }[L],
  open: { de: 'Fehlt noch', en: 'Still missing', es: 'Falta aún', ru: 'Пока нет' }[L],
  fest: { de: 'Stadtfest', en: 'Town festival', es: 'Fiesta de la ciudad', ru: 'Городской праздник' }[L],
  werkfest: { de: 'Fest zum Milchwerk', en: 'Dairy celebration', es: 'Fiesta de la lechería', ru: 'Праздник молокозавода' }[L],
  group: { de: 'Stadtleben', en: 'Town life', es: 'Vida urbana', ru: 'Жизнь города' }[L],
};
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));

// ---------- 1. Ein Stand von vor 0.39: kein Name, die Chronik füllt sich aus dem, was schon steht, ohne Beleuchtung bleibt es Tag ----------
const cityA = {
  goals: goals(2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1, baum: 2 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus'],
  made: {}, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0, feste: 0, wishes: 0, visitors: 0, daily: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {},
  party: null, werkLevel: 1, wishes: [], wishId: 1, daily: null,
};
const base = { mode: 'markt', stadt: 40000, taler: 9000, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], shops: { hof: shop({ taler: 3000 }), dorf: shop({ upgrades: {}, taler: 4000 }) } };
await clock('2026-12-02T22:00:00');
await seed(v3({ ...base, city: cityA }));
await toMap();
let s = await live();
let lk = await look();
const builtIds = ['kuhweide', 'baeckerei', 'schreinerei', 'bauernhaus', 'reihenhaus', 'brunnen', 'baum'];
check(s.city.name === '' && s.city.nightOff === false && builtIds.every((id) => s.city.album[id] === 1) && Object.keys(s.city.album).length === builtIds.length, 'Alter Stand: kein Name, die Chronik kennt, was schon gebaut ist', JSON.stringify([s.city.name, s.city.nightOff, s.city.album]));
check((await title()) === T.yours && has(await signText(), T.yours), 'Ohne Namen heißt die Stadt „Deine Stadt“, in der Leiste und am Ortsschild', JSON.stringify([await title(), await signText()]));
check(lk.night === 0 && lk.shade === false && lk.glows === 0, 'Ohne Straßenbeleuchtung bleibt es auch um 22 Uhr Tag', JSON.stringify(lk));
check(!s.erfolge.includes('stadtname') && !s.erfolge.includes('chronik50'), 'Noch kein Erfolg aus dem Stadtleben', s.erfolge.join(','));
await shot('1alt');

// ---------- 2. Stadtblatt: Name würfeln, selbst eingeben, verwerfen ----------
await tap(await p.evaluate(`${M}.titleAt`));
await p.waitForTimeout(500);
let ct = await cardTexts();
const al0 = await C(`return c.albumCount(city);`);
const pct0 = Math.floor((al0.have / al0.need) * 100);
check((await cardId()) === 'stadt' && has(ct, T.name) && has(ct, T.none) && has(ct, T.chronik(pct0)), 'Ein Tipp auf den Namen in der Leiste öffnet das Stadtblatt', JSON.stringify(ct));
check(has(ct, T.tomorrow(T.season.sommer, T.season.herbst)), 'Jahreszeit: Sommer, morgen kommt der Herbst', JSON.stringify(ct));
check(has(ct, T.later) && !(await btn('nacht')), 'Abendstimmung: kommt erst mit der Straßenbeleuchtung, noch kein Schalter', JSON.stringify(ct));
await shot('2blatt');
await hubTap('name', 'wuerfeln');
s = await live();
const rolled = s.city.name;
ct = await cardTexts();
check(/^\p{L}{5,18}$/u.test(rolled) && (await title()) === rolled && has(await signText(), rolled) && has(ct, rolled) && !has(ct, T.none), 'Würfeln gibt der Stadt einen Namen: Leiste, Ortsschild und Blatt zeigen ihn', JSON.stringify([rolled, await title(), await signText()]));
check(s.erfolge.includes('stadtname') && (await stored()).city.name === rolled, 'Der Name ist gespeichert, der Erfolg „Ortsschild“ ist da', JSON.stringify([s.erfolge, (await stored()).city.name]));
// Selbst eingeben: ein Feld über dem Namensschild. Spitze Klammern und doppelte Leerzeichen fliegen raus.
await hubTap('name', 'eingeben');
let field = await p.evaluate(`(() => { const el = document.querySelector('input'); return el ? { value: el.value, max: el.maxLength, focus: document.activeElement === el } : null; })()`);
check(!!field && field.value === rolled && field.max === 18 && field.focus, 'Selbst eingeben: ein Eingabefeld mit dem Namen, höchstens 18 Zeichen', JSON.stringify(field));
await p.keyboard.press('Control+A');
await p.keyboard.type(' Bad <Kuh>  Tal ');
await shot('2feld');
await p.keyboard.press('Enter');
await p.waitForTimeout(400);
s = await live();
check(s.city.name === 'Bad Kuh Tal' && (await inputs()) === 0 && (await title()) === 'Bad Kuh Tal' && (await cardId()) === 'stadt', 'Eingabe übernimmt den Namen, aufgeräumt', JSON.stringify([s.city.name, await inputs(), await title()]));
await hubTap('name', 'eingeben');
await p.keyboard.press('Control+A');
await p.keyboard.type('Quatsch');
await p.keyboard.press('Escape');
await p.waitForTimeout(400);
s = await live();
check(s.city.name === 'Bad Kuh Tal' && (await inputs()) === 0 && (await cardId()) === 'stadt', 'Escape verwirft die Eingabe', JSON.stringify([s.city.name, await inputs()]));
await hubTap('name', 'eingeben');
await p.keyboard.press('Control+A');
await p.keyboard.type('Kleeblattingen am See und noch viel länger');
await p.evaluate(`document.activeElement.blur()`);
await p.waitForTimeout(400);
s = await live();
check(s.city.name === 'Kleeblattingen am' && (await inputs()) === 0 && has(await signText(), 'Kleeblattingen am'), 'Verlassen des Felds übernimmt den Namen, nach 18 Zeichen ist Schluss', JSON.stringify([s.city.name, await signText()]));
// Die Tasten gehören nach der Eingabe wieder der Karte.
check(await p.evaluate(`${M}.input.keyboard.enabled`), 'Nach der Eingabe hört die Karte wieder auf die Tasten');
await closeCard();
// Das Ortsschild steht am unteren Ende der Straße. Ein Tipp darauf öffnet das Blatt.
await p.evaluate(`(() => { const m = ${M}; const sp = m.signSpot(); m.setView(sp.x, sp.y - 60, 1.3); })()`);
await p.waitForTimeout(400);
const sign = (await probe()).tags.find((t) => t.kind === 'ortsschild');
check(!!sign && sign.alpha > 0.9, 'Das Ortsschild trägt den Namen in der nahen Ansicht', JSON.stringify(sign));
await shot('2schild');
if (sign) await tap(sign);
await p.waitForTimeout(500);
check((await cardId()) === 'stadt', 'Ein Tipp auf das Ortsschild öffnet das Stadtblatt');
await closeCard();

// ---------- 3. Jahreszeiten: alle drei Tage eine neue, mit eigenem Boden und dem, was durch die Luft fällt ----------
const days = [['sommer', '2026-12-02', 0, 'herbst', 1], ['herbst', '2026-12-03', 14, 'winter', 3], ['winter', '2026-12-07', 26, 'fruehling', 2], ['fruehling', '2026-12-11', 14, 'sommer', 1], ['sommer', '2026-12-12', 0, 'herbst', 3]];
for (const [se, d, bits, next, left] of days) {
  await clock(`${d}T12:00:00`);
  await again();
  lk = await look();
  check(lk.season === se && lk.bits === bits && lk.boden === se, `${d}: ${se}, Boden und Luft passen dazu`, JSON.stringify(lk));
  await p.evaluate(`${M}.openTown(false)`);
  await p.waitForTimeout(300);
  ct = await cardTexts();
  check(has(ct, left === 1 ? T.tomorrow(T.season[se], T.season[next]) : T.inDays(T.season[se], left, T.season[next])), `${d}: das Blatt nennt die Jahreszeit und die nächste`, JSON.stringify(ct.filter((x) => x.includes('·'))));
  if (se !== 'sommer') await shot(`3${se}`);
  await closeCard();
}

// ---------- 4. Abendstimmung: mit der Straßenbeleuchtung wird es abends dunkel, Lichter gehen an ----------
const works = { pflaster: 10, wochenmarkt: 10, steg: 10, stadtpark: 10, steinbruecke: 10, buslinie: 10, asphalt: 10, beleuchtung: 10 };
const cityB = { ...cityA, goals: goals(6), shipped: ALL, works, name: 'Sahnetal' };
const shopsB = { hof: shop({}), dorf: shop({}), markt: shop({}), bio: shop({}), gross: shop({}), feinkost: shop({}) };
const baseB = { mode: 'bahnhof', stadt: 150000, taler: 1000, miles: ALL.map((m) => `${m}-sterne`), shops: shopsB };
await clock('2026-12-02T22:00:00');
await seed(v3({ ...baseB, city: cityB }));
await toMap();
lk = await look();
check(lk.night === 1 && lk.shade && lk.layer && lk.glows > 10 && lk.lit === lk.glows, '22 Uhr: Es ist dunkel, alle Lichter leuchten', JSON.stringify(lk));
check((await title()) === 'Sahnetal', 'Der Name aus dem Stand steht in der Leiste', await title());
await shot('4nacht');
for (const [t, n] of [['19:00:00', 0.5], ['20:00:00', 1], ['04:59:00', 1], ['06:00:00', 0.5], ['07:00:00', 0], ['12:00:00', 0], ['18:00:00', 0]]) {
  await clock(`2026-12-02T${t}`);
  await tick();
  lk = await look();
  check(Math.abs(lk.night - n) < 0.02 && lk.shade === n > 0 && lk.layer === n > 0, `${t.slice(0, 5)} Uhr: Dunkelheit ${n}`, JSON.stringify(lk));
}
await clock('2026-12-02T22:00:00');
await tick();
await p.evaluate(`${M}.openTown(false)`);
await p.waitForTimeout(300);
ct = await cardTexts();
check(has(ct, T.lights) && !has(ct, T.later) && !!(await btn('nacht')) && ct.includes(T.on), 'Stadtblatt: Die Abendstimmung hat jetzt einen Schalter, er steht auf „An“', JSON.stringify(ct));
await shot('4blatt');
await hubTap('nacht');
s = await live();
lk = await look();
ct = await cardTexts();
check(s.city.nightOff === true && lk.night === 0 && !lk.shade && !lk.layer && ct.includes(T.off) && (await stored()).city.nightOff === true, 'Aus: sofort wieder Tag, und es ist gespeichert', JSON.stringify([s.city.nightOff, lk]));
await hubTap('nacht');
s = await live();
lk = await look();
check(s.city.nightOff === false && lk.night === 1 && lk.shade && lk.lit === lk.glows && lk.glows > 10, 'An: wieder dunkel mit Lichtern', JSON.stringify([s.city.nightOff, lk]));
await closeCard();
// Die Karte bleibt auch nachts bedienbar: Das Auftragsbrett geht auf.
await p.evaluate(`${M}.openHub('auftraege', false)`);
await p.waitForTimeout(300);
check((await cardId()) === 'brett', 'Nachts geht das Auftragsbrett auf wie am Tag');
await closeCard();

// ---------- 5. Stadtchronik: ein Album aus Gebäuden mit ihren Stufen, Deko und Festen ----------
await clock('2026-12-02T12:00:00');
await tick();
await p.evaluate(`${M}.openTown(false)`);
await p.waitForTimeout(300);
await hubTap('chronik');
// Bis 0.99.53 waren es sechzehn und zwölf: Mit lesbarer Schrift und zwei Zeilen für den Namen passen weniger.
const per = fmt === 'port' ? 12 : 6;
let all = await C(`return c.albumEntries(city);`);
let al = await C(`return c.albumCount(city);`);
const pages = Math.ceil(all.length / per);
let at = await p.evaluate(`${M}.albumAt.map(a => ({ ...a }))`);
ct = await cardTexts();
// Sechs Viertelfeste, sieben Sorten gebaut.
check((await cardId()) === 'chronik' && al.have === 13 && al.need === all.reduce((n, e) => n + e.need, 0) && has(ct, T.album) && has(ct, T.entries(num(al.have), num(al.need), Math.floor((al.have / al.need) * 100))), 'Vom Stadtblatt in die Chronik: Der Kopf zählt die Einträge', JSON.stringify([al, ct.slice(0, 3)]));
check(at.length === per && at.every((a, i) => a.id === all[i].id && a.have === all[i].have && a.need === all[i].need) && has(ct, T.pageOf(1, pages)), `Seite 1 zeigt ${per} Einträge in der Reihenfolge der Regeln`, JSON.stringify(at.map((a) => a.id)));
check((await btn('seite', 'zurueck')).on === false && (await btn('seite', 'vor')).on === true, 'Auf Seite 1 geht es nur vorwärts');
await shot('5chronik');
// Ein Bauernhaus wird ausgebaut: Die Chronik merkt sich die höchste Stufe, auch wenn das Haus später verschwindet.
await C(`const h = city.town.placed.find((x) => x.id === 'bauernhaus'); h.level = 4;`);
await p.evaluate(`${M}.openAlbum(0)`);
await p.waitForTimeout(300);
at = await p.evaluate(`${M}.albumAt.map(a => ({ ...a }))`);
ct = await cardTexts();
check(at.find((a) => a.id === 'bauernhaus').have === 4 && ct.includes('4/10') && (await C(`return c.albumCount(city).have;`)) === 16, 'Ausbau auf Stufe 4: drei Einträge mehr', JSON.stringify(at.find((a) => a.id === 'bauernhaus')));
await C(`const h = city.town.placed.find((x) => x.id === 'bauernhaus'); h.level = 1; c.advance(c.src);`);
check((await C(`return city.album.bauernhaus;`)) === 4 && (await C(`return c.albumCount(city).have;`)) === 16, 'Die Chronik vergisst nichts: Der Eintrag bleibt, auch wenn das Haus nicht mehr so dasteht');
// Blättern bis zur letzten Seite: dort stehen die Feste.
// Die Feste können über die letzten beiden Seiten verteilt sein, je nachdem, wie viele Gebäude es gibt (seit 0.68 mehr Deko:
// das Milchwerk-Fest steht dann nicht mehr unbedingt auf der letzten Seite).
const seen = [];
const seenTexts = [];
for (let i = 1; i < pages; i++) {
  await hubTap('seite', 'vor', 300);
  seen.push(...(await p.evaluate(`${M}.albumAt.map(a => ({ ...a }))`)));
  seenTexts.push(...(await cardTexts()));
}
at = await p.evaluate(`${M}.albumAt.map(a => ({ ...a }))`);
ct = await cardTexts();
const fest = (id) => seen.find((a) => a.id === id);
check(has(ct, T.pageOf(pages, pages)) && (await btn('seite', 'vor')).on === false && (await btn('seite', 'zurueck')).on === true && at.length === all.length - (pages - 1) * per, 'Letzte Seite: von hier geht es nur zurück', JSON.stringify([ct.filter((x) => /\d/.test(x)).slice(0, 3), at.length]));
check(!!fest('viertelfest-hof') && fest('viertelfest-hof').have === 1 && fest('viertelfest-feinkost').have === 1 && fest('viertelfest-bahnhof').have === 0 && fest('werkfest').have === 0 && fest('stadtfest').have === 0 && has(seenTexts, T.werkfest) && seenTexts.includes(T.fest) && seenTexts.includes(T.got) && ct.includes(T.open), 'Feste: sechs Viertelfeste sind dabei, Bahnhof, Milchwerk und Stadtfest fehlen noch', JSON.stringify(seen.filter((a) => a.id.includes('fest'))));
await shot('5feste');
await C(`city.tally.feste = 1;`);
await p.evaluate(`${M}.openAlbum()`);
await p.waitForTimeout(300);
at = await p.evaluate(`${M}.albumAt.map(a => ({ ...a }))`);
check(at.find((a) => a.id === 'stadtfest').have === 1, 'Nach dem ersten Stadtfest ist sein Eintrag dabei');
await hubTap('stadt');
ct = await cardTexts();
al = await C(`return c.albumCount(city);`);
check((await cardId()) === 'stadt' && has(ct, T.chronik(Math.floor((al.have / al.need) * 100))), '„Zurück“ führt wieder zum Stadtblatt', JSON.stringify([await cardId(), al]));
await closeCard();

// ---------- 6. Erfolge der Gruppe „Stadtleben“ ----------
// Alles erreicht bis auf die Chronik: Die ist erst zur Hälfte voll.
const half = Object.fromEntries(all.filter((e) => e.need > 1).map((e) => [e.id, 10]));
const cityC = {
  ...cityB, crew: { milchbote: 1, lagermeisterin: 1, stadtschreiber: 1 }, works: { ...works, aussichtsturm: 10 }, werkLevel: 5, ruf: { level: 25, xp: 0 },
  built: { ...cityA.built, milchwerk: 1 }, fest: true, goals: goals(7), album: half,
  tally: { ...cityA.tally, feste: 5, wishes: 40, visitors: 10, daily: 7 },
};
await seed(v3({ ...baseB, won: true, city: cityC }));
await toMap();
s = await live();
const leben = ['stadtwunsch1', 'stadtwunsch50', 'besuch10', 'fest1', 'fest5', 'tages7', 'stadtname', 'stadthelfer', 'projekte', 'stufe10', 'werk5', 'ruf25', 'chronik50'];
al = await C(`return c.albumCount(city);`);
check(leben.every((id) => s.erfolge.includes(id)) && !s.erfolge.includes('chronik100') && al.have * 2 >= al.need && al.have < al.need, 'Dreizehn Erfolge aus dem Stadtleben sind da, „Lückenlos“ fehlt noch', JSON.stringify([leben.filter((id) => !s.erfolge.includes(id)), al]));
// Knapp darunter gibt es nichts.
const cityD = { ...cityC, name: '', crew: { milchbote: 3, lagermeisterin: 2 }, works, werkLevel: 4, ruf: { level: 24, xp: 0 }, album: { bauernhaus: 9 }, tally: { ...cityA.tally, feste: 4, wishes: 39, visitors: 9, daily: 6 } };
await seed(v3({ ...baseB, won: true, city: cityD }));
await toMap();
s = await live();
const few = ['stadtwunsch1', 'fest1'];
check(few.every((id) => s.erfolge.includes(id)) && leben.filter((id) => !few.includes(id)).every((id) => !s.erfolge.includes(id)), 'Knapp darunter: nur der erste Wunsch und das erste Fest zählen', s.erfolge.filter((id) => leben.includes(id)).join(','));
// Alles gesammelt: die Chronik ist voll.
const full = Object.fromEntries(all.filter((e) => e.kind !== 'fest').map((e) => [e.id, e.need]));
await seed(v3({ ...baseB, won: true, city: { ...cityC, album: full } }));
await toMap();
s = await live();
al = await C(`return c.albumCount(city);`);
check(s.erfolge.includes('chronik100') && al.have === al.need, 'Volle Chronik: „Lückenlos“', JSON.stringify(al));
await p.evaluate(`${M}.openAlbum(0)`);
await p.waitForTimeout(300);
ct = await cardTexts();
check(has(ct, T.entries(num(al.need), num(al.need), 100)) && ct.includes('10/10'), 'Die volle Chronik zeigt 100 %', JSON.stringify(ct.slice(0, 3)));
await shot('6voll');
await closeCard();

// ---------- 7. Texte ----------
const miss = await p.evaluate(`[...window.__i18n.missing, ...window.__i18n.checkTable()]`);
check(miss.length === 0, 'Keine fehlenden Übersetzungen', JSON.stringify(miss));
check(errs.length === 0, 'Keine Fehler in der Konsole', JSON.stringify(errs));
console.log(fails.length ? `FEHLER: ${fails.length} Prüfungen` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
