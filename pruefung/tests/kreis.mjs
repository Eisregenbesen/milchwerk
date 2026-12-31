// Neuer Kreislauf im Spiel (0.34, Etappe 3): Wegweiser, Blatt zum Viertel-Ziel, Viertelfeste, Baustelle, Markt im Bauhof bauen,
// Liste der Baupläne, Kisten und Stadtzeit für gespielte Tage, Umzug alter Stände.
// node tests/kreis.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Die Regeln allein prüft tests/kreis.ts ohne Browser, den Weg vom 30. Stern bis zum Dorfladen tests/stars.mjs fertig.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `K${fmt[0]}_${L}`;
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
const G = `window.__game.scene.getScene('Game')`;
const KEY = 'milchwerk-save-v2';
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, lang: L, ...shop({}), ...o });
const seed = (s) => laden(p, KEY, s);
const sv = () => p.evaluate(`JSON.parse(localStorage.getItem('${KEY}'))`);
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key).filter(k => k !== 'Cursor').join(','));
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(600); };
const toMap = async () => { await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Map')); await mapReady(); };
const festReady = async () => { await p.waitForFunction(() => !!window.__game.scene.getScene('Map').festGo, null, { timeout: 10000 }).catch(() => console.log('FEST NOT FOUND')); await p.waitForTimeout(700); };
const texts = (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`);
// Der Hilfe-Knopf „?“ (seit 0.66) zählt nicht als Text des Blatts.
const cardTexts = async () => { const t = await texts(`${M}.card && ${M}.card.parts`); return t && t.filter((x) => x !== "?"); };
const festTexts = () => texts(`${M}.festBox`);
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
  yard: 'Zum Bauhof|To the builder’s yard|Al almacén de obras|На стройдвор',
  goal: { de: 'Viertel-Ziel', en: 'Quarter goal', es: 'Meta del barrio', ru: 'Цель квартала' }[L],
  fest: { de: 'Viertelfest', en: 'Quarter festival', es: 'Fiesta del barrio', ru: 'Праздник квартала' }[L],
  site: { de: 'Baustelle', en: 'Building site', es: 'En obras', ru: 'Стройка' }[L],
  quarter: { de: ['Hofviertel', 'Dorfviertel'], en: ['Farm quarter', 'Village quarter'], es: ['Barrio de la granja', 'Barrio del pueblo'], ru: ['Фермерский квартал', 'Сельский квартал'] }[L],
  crates: { de: 'Kisten', en: 'crates', es: 'cajas', ru: 'ящ.' }[L],
};
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));

// ---------- 1. Alter Stand (vor 0.34): Märkte bleiben, der Rang fällt nicht, kein Fest, Abschluss-Lieferungen kommen einmal ----------
await seed(v3({
  mode: 'bio', stars: 12, seen: 6, stadt: 9000, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], shops: { hof: shop(), dorf: shop(), markt: shop() },
  city: { built: { bauernhaus: 4, reihenhaus: 4, brunnen: 1 }, plans: ['wohnblock'], progress: { wohnblock: [1, 1, 1] } },
}));
await toMap();
let s = await sv();
check(JSON.stringify(s.city.goals) === JSON.stringify(goals(3)), 'Alter Stand: Das Ziel vor jedem eröffneten Markt gilt als erfüllt', JSON.stringify(s.city.goals));
check(s.city.feste.length === 0 && !(await p.evaluate(`!!${M}.festBox`)), 'Alter Stand: dafür gibt es kein Fest');
check(s.city.rankMin === 3 && (await p.evaluate(`window.__city.cityRank(window.__save().city)`)) === 3, 'Alter Stand: Rang bleibt mindestens der von vorher', `rankMin ${s.city.rankMin}`);
check(s.city.shipped.join() === 'hof,dorf,markt' && s.city.ramp.holz >= 30 && s.city.ramp.ziegel >= 30 && s.city.ramp.stahl >= 30 && !s.city.ramp.pflanzen, 'Alter Stand: Abschluss-Lieferung für jeden geschafften Markt', JSON.stringify(s.city.ramp));
check(JSON.stringify(s.city.progress.wohnblock) === '[1,0,0]' && s.city.board.filter(Boolean).map((c) => c.chain + c.tier).sort().join() === 'beton3,glas2', 'Alter Stand: geänderter Bauplan behält, was passt, der Rest liegt auf dem Brett', JSON.stringify(s.city.progress));
check(Object.keys(s.shops).sort().join() === 'dorf,hof,markt' && s.mode === 'bio', 'Alter Stand: kein Markt geht verloren');
let st = await p.evaluate(`['bio', 'gross'].map((m) => ${M}.src.market(m).state)`);
check(st[0] !== 'gesperrt' && st[0] !== 'bereit' && st[1] === 'gesperrt', 'Alter Stand: Biomarkt offen, Großmarkt wartet', st.join());
let chip = await p.evaluate(`${M}.chipAt`);
check(!!chip && chip.text.includes('12'), 'Wegweiser nennt die Sterne im Biomarkt', JSON.stringify(chip));
await shot('1alt');
// Ein zweiter Besuch liefert nicht noch einmal.
const ramp1 = JSON.stringify((await sv()).city.ramp);
await toMap();
s = await sv();
check(Math.abs(s.city.ramp.holz - JSON.parse(ramp1).holz) <= 1 && s.city.shipped.length === 3, 'Zweiter Besuch: keine zweite Abschluss-Lieferung', `${ramp1} -> ${JSON.stringify(s.city.ramp)}`);

// Alter Stand mit Milchwerk: alle Ziele gelten, höchster Rang.
await seed(v3({
  mode: 'bahnhof', won: true, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne', 'gross-sterne', 'feinkost-sterne', 'bahnhof-sterne'],
  shops: { hof: shop(), dorf: shop(), markt: shop(), bio: shop(), gross: shop(), feinkost: shop() }, city: { built: { milchwerk: 1, bauernhaus: 1 }, fest: true },
}));
await toMap();
s = await sv();
check(s.city.goals.every(Boolean) && s.city.feste.length === 0 && (await p.evaluate(`window.__city.cityRank(window.__save().city)`)) === 7, 'Alter Stand mit Milchwerk: alle Ziele erfüllt, Milchmetropole, kein Fest', JSON.stringify(s.city.goals));
check((await p.evaluate(`${M}.chipAt`)) === null, 'Alles geschafft: kein Wegweiser');

// ---------- 2. Ziel offen: Wegweiser, Blatt, Bauhof mit Liste ----------
await seed(v3({ stars: 31, stadt: 5000, miles: ['hof-sterne'], city: { goals: goals(0), feste: [], rankMin: 0, shipped: ['hof'], built: { bauernhaus: 1 } } }));
await toMap();
chip = await p.evaluate(`${M}.chipAt`);
check(!!chip && chip.text.includes(T.quarter[0]), 'Wegweiser zeigt das offene Ziel', JSON.stringify(chip));
st = await p.evaluate(`${M}.src.market('dorf').state`);
check(st === 'gesperrt', 'Dorfladen ist vor dem Ziel gesperrt', st);
await shot('2karte');
await tap(chip); await p.waitForTimeout(700);
let t = await cardTexts();
check((await p.evaluate(`${M}.card && ${M}.card.id`)) === 'ziel' && t && t[0] === T.quarter[0] && t.some((x) => x.includes('60')), 'Tipp auf den Wegweiser öffnet das Blatt des Ziels', JSON.stringify(t && t.slice(0, 4)));
await shot('2ziel');
await click(T.yard, 'Map'); await p.waitForFunction(() => window.__game.scene.isActive('Bauhof'), null, { timeout: 15000 }).catch(() => console.log('BAUHOF NOT FOUND')); await p.waitForTimeout(700);
check((await active()) === 'Bauhof', 'Vom Blatt in den Bauhof', await active());
const status = await p.evaluate(`[${B}.status1.text, ${B}.status2.text]`);
check(status[0].includes('20') && status[1].includes('60') && status[1].includes(T.quarter[0]), 'Bauhof nennt Rang, Einwohner und das Ziel', JSON.stringify(status));
await shot('2bauhof');
// Liste der Baupläne: sechs Reiter, die Betriebe brauchen mehr Platz als das Blatt hat.
await p.evaluate(`${B}.openList('markt', true)`); await p.waitForTimeout(350); await shot('2liste_markt');
let ls = await p.evaluate(`(() => { const l = ${B}.listScroll; return l ? { max: l.max, taps: l.taps.map((x) => x.id) } : null; })()`);
check(!!ls && ls.taps.length === 0, 'Reiter Märkte: vor dem Ziel lässt sich kein Markt auslegen', JSON.stringify(ls));
await p.evaluate(`${B}.openList('betrieb', true)`); await p.waitForTimeout(350);
ls = await p.evaluate(`(() => { const l = ${B}.listScroll; return l ? { max: l.max, taps: l.taps } : null; })()`);
check(!!ls && ls.max > 0, 'Reiter Betriebe: Die Liste lässt sich schieben', JSON.stringify(ls && ls.max));
await p.evaluate(`${B}.listScroll.set(1e9)`); await p.waitForTimeout(250); await shot('2liste_unten');
await p.evaluate(`${B}.listScroll.set(0)`); await p.waitForTimeout(250); await shot('2liste_oben');
const lay = ls.taps.find((x) => x.id === 'kuhweide');
check(!!lay, 'Kuhweide lässt sich auslegen', JSON.stringify(ls.taps.map((x) => x.id)));
if (lay) { await tap(lay); await p.waitForTimeout(600); }
s = await p.evaluate(`window.__save().city.plans`);
check(s.includes('kuhweide'), 'Ein Tipp in der Liste legt den Bauplan aus', JSON.stringify(s));
// Bauen im Bauhof erfüllt das Ziel: Die Feier sagt es (seit 0.99.54, vorher fuhren Meldungen herein), der Bauplan für den Markt liegt aus.
await p.evaluate(`(() => { const c = window.__city; const s = window.__save(); s.city.built = { bauernhaus: 3, kuhweide: 1 }; s.city.tally.orders = 3; s.city.plans = ['schreinerei']; s.city.progress = { schreinerei: c.building('schreinerei').parts.map((q) => q.n) }; ${B}.closeList(); ${B}.refresh(); })()`);
await p.waitForTimeout(300);
const br = await p.evaluate(`(() => { const r = ${B}.planRects.find((x) => x.id === 'schreinerei').rect; return { x: r.centerX, y: r.bottom - 30 }; })()`);
await tap(br); await p.waitForTimeout(2300);
s = await sv();
check(s.city.built.schreinerei === 1 && s.city.goals[0] && s.city.feste.join() === '0' && s.city.plans.includes('markt_dorf'), 'Im Bauhof gebaut: Ziel erfüllt, Fest steht an, Bauplan für den Dorfladen liegt aus', JSON.stringify([s.city.goals[0], s.city.feste, s.city.plans]));
await shot('2gebaut');
const feier = await p.evaluate(`${B}.listObjs.flatMap((o) => [o, ...(o.list ?? [])]).filter((o) => o.type === 'Text').map((o) => o.text)`);
check(feier.some((t) => t.includes(T.quarter[0])), 'Die Feier nennt das erfüllte Viertel-Ziel', JSON.stringify(feier));
await tap(await p.evaluate(`(() => { const o = ${B}.listObjs.find((x) => x.name === 'feier:bleiben'); return { x: o.x, y: o.y }; })()`)); await p.waitForTimeout(500);
check(await p.evaluate(`!${B}.listObjs.length`), '„Im Bauhof bleiben“ schließt die Feier');

// ---------- 3. Markt im Bauhof bauen ----------
await p.evaluate(`(() => { const c = window.__city; const s = window.__save(); s.city.progress.markt_dorf = c.projectOf('dorf').parts.map((q) => q.n); ${B}.refresh(); })()`);
await p.waitForTimeout(300);
const bm = await p.evaluate(`(() => { const r = ${B}.planRects.find((x) => x.id === 'markt_dorf').rect; return { x: r.centerX, y: r.bottom - 30 }; })()`);
const kasse = (await sv()).stadt;
await tap(bm); await p.waitForTimeout(900);
s = await sv();
check(!!s.shops.dorf || s.mode === 'dorf', 'Im Bauhof gebaut: Der Dorfladen ist eröffnet', JSON.stringify(Object.keys(s.shops)));
check(kasse - s.stadt === 2500 && !s.city.built.markt_dorf && !s.city.plans.includes('markt_dorf'), 'Der Markt kostet 2.500 Taler und zählt nicht als Gebäude', `${kasse} -> ${s.stadt}`);
await shot('3eroeffnet');
await p.waitForTimeout(4200);
// Zurück auf der Karte: erst das Viertelfest, dann steht der Markt offen da.
await p.evaluate(`${B}.scene.start('Map')`); await mapReady(); await festReady();
let ft = await festTexts();
check(ft.length > 3 && ft[0].includes(T.fest) && ft[0].includes(T.quarter[0]), 'Viertelfest auf der Karte', JSON.stringify(ft.slice(0, 2)));
check(await p.evaluate(`${M}.busy`), 'Karte ruht während des Fests');
await shot('3fest');
await tap(await p.evaluate(`${M}.festGo`)); await p.waitForTimeout(700);
s = await sv();
check(s.city.feste.length === 0 && !(await p.evaluate(`!!${M}.festBox`)) && !(await p.evaluate(`${M}.busy`)), 'Nach dem Fest ist es gemerkt');
check((await p.evaluate(`${M}.card`)) === null, 'Der Markt ist schon eröffnet: kein Blatt der Baustelle');
st = await p.evaluate(`${M}.src.market('dorf').state`);
check(st === 'offen', 'Dorfladen steht offen an der Straße', st);

// ---------- 4. Zwei Feste nacheinander, dann die Baustelle. Drehen während des Fests. ----------
await seed(v3({ mode: 'dorf', stars: 30, stadt: 100, miles: ['hof-sterne', 'dorf-sterne'], shops: { hof: shop() }, city: { goals: goals(2), feste: [0, 1], rankMin: 0, shipped: ['hof', 'dorf'], plans: ['markt_markt'], progress: { markt_markt: [1, 0] } } }));
await toMap(); await festReady();
ft = await festTexts();
check(ft.length > 3 && ft[0].includes(T.quarter[0]), 'Erstes Fest: Hofviertel', ft[0]);
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1500); await mapReady(); await festReady();
ft = await festTexts();
check(ft.length > 3 && ft[0].includes(T.quarter[0]), 'Nach dem Drehen ist das Fest noch da', ft[0]);
await shot('4gedreht');
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1500); await mapReady(); await festReady();
await tap(await p.evaluate(`${M}.festGo`)); await p.waitForTimeout(400);
await p.waitForFunction(() => { const m = window.__game.scene.getScene('Map'); return !!m.festGo && !!m.festBox; }, null, { timeout: 8000 }).catch(() => console.log('ZWEITES FEST NOT FOUND'));
await p.waitForTimeout(700);
ft = await festTexts();
check(ft.length > 3 && ft[0].includes(T.quarter[1]), 'Zweites Fest: Dorfviertel', ft[0]);
await shot('4fest2');
await tap(await p.evaluate(`${M}.festGo`)); await p.waitForTimeout(900);
t = await cardTexts();
check((await p.evaluate(`${M}.card && ${M}.card.id`)) === 'markt' && t.includes(T.site), 'Danach zeigt die Karte die Baustelle des Supermarkts', JSON.stringify(t && t.slice(0, 3)));
check(t.some((x) => / 1\/1$/.test(x)) && t.some((x) => / 0\/1$/.test(x)), 'Baustelle: ein Teil liegt, eins fehlt', JSON.stringify(t.filter((x) => /\/1$/.test(x))));
check(!(await p.evaluate(`${M}.src.open('markt')`)) && !(await sv()).shops.markt, 'Ohne alle Teile wird nicht eröffnet');
await shot('4baustelle');
check((await sv()).city.feste.length === 0, 'Beide Feste sind gemerkt');
// Alle Teile da, aber die Stadtkasse reicht nicht: Der Knopf ist aus.
await p.evaluate(`(() => { window.__save().city.progress.markt_markt = [1, 1]; ${M}.openCard('markt', false); })()`); await p.waitForTimeout(400);
t = await cardTexts();
check(t.some((x) => /7[.,\s ]?400/.test(x)), 'Baustelle nennt, wie viele Taler fehlen', JSON.stringify(t.slice(-3)));
await click('7[.,\\s ]?500', 'Map'); await p.waitForTimeout(500);
check(!(await sv()).shops.markt && (await sv()).mode === 'dorf', 'Ohne genug Taler wird nicht eröffnet');
await shot('4zuwenig');

// ---------- 5. Gespielte Tage: Abschluss-Lieferung zum 30. Stern, danach Kisten je Stern und Stadtzeit ----------
const begin = async () => {
  for (let k = 0; k < 6; k++) {
    const at = await p.evaluate(`(() => { const s = ${G}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
    if (!at) break;
    await tap(at); await p.waitForTimeout(350);
  }
};
const finish = async (served, missed) => {
  await p.evaluate(`(() => { const s = ${G}; s.stats.served = ${served}; s.stats.missed = ${missed}; s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05; })()`);
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 15000 }).catch(() => console.log('LADEN NOT FOUND'));
  await p.waitForTimeout(900);
};
const shopTexts = () => p.evaluate(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene('Shop').children.list.forEach(walk); return out; });
// Seit 0.55 ist der Hofladen mit 20 Sternen geschafft: Der letzte Tag beginnt bei 18.
await seed(v3({ stars: 18, seen: 14, day: 15, taler: 4000, stadt: 0, upgrades: { h_leitung: 1 }, city: { goals: goals(0), feste: [], rankMin: 0, shipped: [] } }));
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
await begin();
await finish(8, 0);
let d = await p.evaluate(() => { const x = window.__game.scene.getScene('Shop').stats; return { stars: x.stars, done: x.done, crates: x.crates, closing: x.closing }; });
s = await sv();
check(d.done && d.closing === 40 && !d.crates && s.city.ramp.holz >= 40 && s.city.shipped.join() === 'hof', 'Der 20. Stern im Hofladen bringt die Abschluss-Lieferung: 40 Kisten', JSON.stringify([d, s.city.ramp]));
t = await shopTexts();
check(t.some((x) => x.includes('40') && x.includes(T.crates)), 'Die Abrechnung nennt die Abschluss-Lieferung', JSON.stringify(t.filter((x) => x.includes(T.crates))));
await shot('5abschluss');
// Der nächste Tag im geschafften Markt: zwei Kisten je Stern, dazu arbeitet die Stadt eine Viertelstunde je Stern weiter.
const before = (await sv()).city.ramp.holz;
await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Game'); }); await p.waitForTimeout(900);
await begin();
await finish(8, 0);
d = await p.evaluate(() => { const x = window.__game.scene.getScene('Shop').stats; return { stars: x.stars, done: x.done, crates: x.crates, closing: x.closing }; });
s = await sv();
check(d.stars > 0 && d.crates === 2 * d.stars && !d.closing, 'Ein gespielter Tag im geschafften Markt: zwei Kisten je Stern', JSON.stringify(d));
check(s.city.ramp.holz >= before + d.crates, 'Die Kisten stehen an der Rampe, auch wenn sie schon voll war', `${before} -> ${s.city.ramp.holz}`);
t = await shopTexts();
check(t.some((x) => x.includes(String(d.crates)) && x.includes(T.crates)), 'Die Abrechnung nennt die Kisten für den Bauhof', JSON.stringify(t.filter((x) => x.includes(T.crates))));
await shot('5kisten');
// Stadtzeit: Mit leerer Rampe und einem Helfer, der abholt, kommt in einem Tag mit drei Sternen eine Dreiviertelstunde Baustoff an.
const c0 = await p.evaluate(`(() => { const c = window.__city; const s = window.__save(); s.city.ramp.holz = 0; s.city.carry.holz = 0; s.city.rampAt = Date.now(); const rate = c.src.cratesPerHour('hof'); c.cityTime(c.src, 3); return { rate, got: (s.city.ramp.holz || 0) + (s.city.carry.holz || 0) }; })()`);
check(c0.rate > 0 && Math.abs(c0.got - c0.rate * 0.75) < 0.05, 'Stadtzeit: drei Sterne sind 45 Minuten Lieferung', JSON.stringify(c0));

const miss = await p.evaluate(`[...window.__i18n.missing]`); const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
check(!miss.length && !table.length && !errs.length, 'Texte und Fehler');
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
