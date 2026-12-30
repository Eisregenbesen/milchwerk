// Feste im Kalender: Advent (1. bis 26.12.) und Silvester (27.12. bis 6.1.) nach der Uhr des Geräts. Schmuck im Titelbild,
// auf der Karte und im Laden, Festware (die Milch des Ladens mit Aufkleber), die Tafel mit Aufgaben und das Deko-Geschenk.
// node tests/feste.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Der Kalender ist festgelegt: Die Seite sieht eine verschobene Uhr (Europe/Berlin). Die Regeln prüft tests/feste.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { nachFeier, ganzerBon } from './_feier.mjs';
import { zettel } from './_zettel.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `F${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const M = `window.__game.scene.getScene('Map')`;
const S = `window.__game.scene.getScene('Game')`;
const shop = (o) => ({ day: 3, stars: 6, seen: 15, taler: 300, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 2, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
// Alle Jacki-Momente gelten als gesehen: Sonst hielte eine Blase im Spieltag die Uhr an.
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'], notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 3, news: 3, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, ...shop({}), ...o });
// Die Stadt ist offen (Hofladen geschafft): Das Geschenk kommt in die Bau-Leiste.
const town = (o = {}) => v3({
  stadt: 5000, mode: 'dorf', know: 15, news: 15, shops: { hof: shop({ stars: 30 }) }, miles: ['hof-sterne', 'dorf-sterne'], ...shop({ stars: 30 }),
  // Der Lohn für das volle Blatt „Alle Milchdiebe“ (seit dem Sammeln) ist schon da, sonst käme beim Laden erst seine Tafel.
  sammeln: { blatt: ['gegner-dieb'] },
  city: { goals: [true, true, false, false, false, false, false], built: { bauernhaus: 4, wachhaus: 1, kuhweide: 1, baeckerei: 1 }, kampf: { best: 12, stage: 13, seen: true } },
  ...o,
});
const T = {
  advent: { de: 'Advent in Milchwerk', en: 'Advent in Milchwerk', es: 'Adviento en Milchwerk', ru: 'Адвент в Milchwerk' }[L],
  silvester: { de: 'Silvester in Milchwerk', en: 'New Year’s Eve in Milchwerk', es: 'Nochevieja en Milchwerk', ru: 'Новый год в Milchwerk' }[L],
  days: (n) => ({ de: `Noch ${n} Tage`, en: `${n} days left`, es: `Quedan ${n} días`, ru: `Осталось дней: ${n}` }[L]),
  gingerbread: { de: 'Lebkuchenmilch', en: 'Gingerbread milk', es: 'Leche de jengibre', ru: 'Пряничное молоко' }[L],
  lucky: { de: 'Glücksmilch', en: 'Lucky milk', es: 'Leche de la suerte', ru: 'Молоко на удачу' }[L],
  tree: { de: 'Weihnachtsbaum', en: 'Christmas tree', es: 'Árbol de Navidad', ru: 'Новогодняя ёлка' }[L],
  pig: { de: 'Glücksschwein', en: 'Lucky pig', es: 'Cerdito de la suerte', ru: 'Свинка на удачу' }[L],
  sold: (w) => ({ de: `${w} verkauft`, en: `${w} sold`, es: `${w} vendida`, ru: `${w}: продано` }[L]),
  waits: { de: 'Bauplatz', en: 'plot', es: 'solar', ru: 'участ' }[L],
};
const has = (list, ...parts) => list.some((x) => parts.every((q) => x.includes(q)));
const DAY = 86400000;
// 12 Uhr in Berlin an diesen Tagen
const at = (y, m, d) => Date.UTC(y, m - 1, d, 11);

async function session(t, query = '') {
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin', locale: 'de-DE' });
  // Die Uhr der Seite ist verschoben: Sie läuft weiter, beginnt aber am gewünschten Tag.
  await ctx.addInitScript((t) => {
    const Real = Date;
    const off = t - Real.now();
    class Shifted extends Real {
      constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); }
      static now() { return Real.now() + off; }
    }
    window.Date = Shifted;
  }, t);
  const p = await ctx.newPage();
  p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL0 + query);
  await p.waitForTimeout(600);
  const h = {
    p,
    shot: (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` }),
    page: (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o),
    tap: async (o) => { const q = await h.page(o); await p.mouse.click(q.x, q.y); },
    load: async (s) => {
      await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
      await p.goto('about:blank'); await p.goto(URL0 + query);
      await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
      await p.waitForTimeout(1200);
    },
    sv: () => p.evaluate(`JSON.parse(localStorage.getItem('${KEY}'))`),
    live: () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save()))),
    active: () => p.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key).filter(k => k !== 'Cursor').join(',')),
    mapReady: async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 30000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(600); },
    // Bilder einer Szene mit dieser Textur, auch in Containern
    count: (scene, key) => p.evaluate(([scene, key]) => { let n = 0; const walk = (o) => { if (o.texture && o.texture.key === key && o.visible !== false) n++; if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene(scene).children.list.forEach(walk); return n; }, [scene, key]),
    emitters: (scene) => p.evaluate((scene) => window.__game.scene.getScene(scene).children.list.filter(o => o.type === 'ParticleEmitter' && o.texture && o.texture.key === 'fest_spark').length, scene),
    // Alle Texte einer Szene (sichtbar), auch in Containern
    texts: (scene, minDepth = -1) => p.evaluate(([scene, d]) => { const out = []; const walk = (o, dd) => { const depth = Math.max(dd, o.depth ?? 0); if (o.type === 'Text' && o.visible && depth >= d) out.push(o.text); if (o.list) o.list.forEach(c => walk(c, depth)); }; window.__game.scene.getScene(scene).children.list.forEach(o => walk(o, -1)); return out; }, [scene, minDepth]),
    // Liegen alle Texte der Tafel (Tiefe ab 5000) im Bild?
    panelInside: (scene) => p.evaluate((scene) => { const sc = window.__game.scene.getScene(scene); const W = sc.scale.width, H = sc.scale.height; const bad = []; sc.children.list.forEach(o => { if (o.depth >= 5000 && o.type === 'Text') { const r = o.getBounds(); if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) bad.push(o.text); } if (o.depth >= 5000 && o.type === 'Container') o.list.forEach(c => { if (c.type === 'Text') { const r = c.getBounds(); if (r.left < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(c.text); } }); }); return bad; }, scene),
    fest: () => p.evaluate(() => { const f = window.__fest.festNow(); return f ? { key: f.key, left: f.left, id: f.def.id } : null; }),
    btn: () => p.evaluate(() => ({ ...window.__fest.button })),
    // Seit 0.99.2 führt der Zettel „Heute“ zur Tafel des Fests.
    z: zettel(p),
    panel: () => p.evaluate(() => JSON.parse(JSON.stringify(window.__fest.panel))),
    missing: () => p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]),
    close: () => ctx.close(),
  };
  return h;
}
// Spieltag: Szene starten, Tafel vor dem Tag wegtippen, Ware liefern und einräumen, Tag sofort beenden.
async function dayTools(s) {
  const { p } = s;
  const g = (code) => p.evaluate(`(() => { const s = ${S}; ${code} })()`);
  return {
    g,
    start: async () => {
      await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach(s => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game'); });
      await p.waitForTimeout(1200);
      for (let k = 0; k < 6; k++) {
        const st = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
        if (!st) break;
        await s.tap(st); await p.waitForTimeout(400);
      }
    },
    stock: async () => {
      for (let k = 0; k < 2; k++) {
        await g(`s.deliver();`); await p.waitForTimeout(1600);
        await g(`[...s.items].filter(i => !i.sour && i.st === 'pile' && s.room(i.product) > 0).forEach(i => s.autoPlace(i));`); await p.waitForTimeout(500);
      }
    },
    finish: async (served = 6, missed = 0) => {
      await g(`s.stats.served = ${served}; s.stats.missed = ${missed}; s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05;`);
      await nachFeier(p);
      await p.waitForTimeout(900);
    },
  };
}

// ---------- 1. Kein Fest: Mitte November ist alles wie immer ----------
console.log('== kein Fest (15.11.) ==');
let s = await session(at(2026, 11, 15));
let { p } = s;
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));
await s.load(v3({}));
check((await s.fest()) === null, 'Am 15.11. ist kein Fest');
check((await s.z.zeile('fest')) === null && (await s.count('Menu', 'fest_bulb')) === 0 && !(await p.evaluate(() => window.__game.textures.exists('fest_bulb'))), 'Titelbild ohne Schmuck, auf dem Zettel „Heute“ steht kein Fest');
await s.load(town());
await s.mapReady();
check((await s.z.zeile('fest')) === null && !!(await s.z.knopf()) && (await s.count('Map', 'fest_bulb')) === 0 && (await s.count('Map', 'fest_flake')) === 0, 'Karte: Zettel ohne Fest, keine Lichter und Flocken');
let live = await s.live();
check(live.fest && live.fest.key === '' && Array.isArray(live.fest.got), 'Ein Spielstand ohne Feste bekommt einen leeren Fest-Stand', JSON.stringify(live.fest));
await s.close();

// ---------- 2. Advent: Titelbild, Tafel, Drehen ----------
console.log('== Advent (11.12.) ==');
s = await session(at(2026, 12, 11)); p = s.p;
// Ein alter Spielstand von vor den Festen (ohne `fest`)
await s.load(v3({}));
let f = await s.fest();
check(f && f.id === 'advent' && f.key === 'advent-2026' && f.left === 16, 'Am 11.12. ist Advent, noch 16 Tage (bis 26.12.)', JSON.stringify(f));
live = await s.live();
check(live.fest && live.fest.key === 'advent-2026' && Object.keys(live.fest.n).length === 0 && live.fest.got.length === 0, 'Alter Spielstand: Der Fest-Stand ist da und leer', JSON.stringify(live.fest));
let bt = await s.z.knopf();
check(bt && bt.scene === 'Menu' && bt.x > 0 && bt.x < VW && bt.y > 0 && bt.y < VH, 'Titelbild: Der Knopf zum Zettel ist da und liegt im Bild', JSON.stringify(bt));
check((await s.count('Menu', 'fest_bulb')) >= 15 && (await s.count('Menu', 'fest_flake')) >= 8, 'Titelbild: Lichterketten am Brett und Schnee am Himmel', `${await s.count('Menu', 'fest_bulb')} Lichter, ${await s.count('Menu', 'fest_flake')} Flocken`);
let tx = await s.texts('Menu');
let ze = await s.z.zeile('fest');
check(ze && !ze.fertig && /\b0\b.*\b4\b/.test(ze.unter) && ze.unter.includes('16') && tx.includes(String(bt.zahl)), 'Auf dem Zettel steht das Fest: 0 von 4 Aufgaben, noch 16 Tage; der Knopf hat seine Zahl', JSON.stringify([ze, bt]));
await s.shot('1_titel');
await s.z.los('fest');
let pn = await s.panel();
check(pn.open && pn.texts.includes(T.advent) && pn.texts.includes(T.days(16)), 'Ein Tipp öffnet die Tafel: Advent, noch 16 Tage', JSON.stringify(pn.texts.slice(0, 3)));
check(pn.rows.length === 4 && pn.rows.map(r => r.need).join() === '15,100,24,8' && pn.rows.every(r => r.have === 0 && !r.done), 'Vier Aufgaben, alle noch offen', JSON.stringify(pn.rows));
check(has(pn.texts, T.gingerbread) && has(pn.texts, T.tree), 'Die Tafel nennt Festware und Geschenk', JSON.stringify(pn.texts.filter(x => x.includes(T.gingerbread) || x.includes(T.tree))));
if (L !== 'de') check(!has(pn.texts, 'Bestellungen') && !has(pn.texts, 'Geschenk'), 'Tafel übersetzt');
let out = await s.panelInside('Menu');
check(out.length === 0, 'Alle Texte der Tafel liegen im Bild', JSON.stringify(out));
await s.shot('2_tafel');
await p.keyboard.press('Escape'); await p.waitForTimeout(500);
pn = await s.panel();
let sv = await s.sv();
check(!pn.open && sv.fest && sv.fest.seen === 'advent-2026', 'Escape schließt die Tafel, der rote Punkt ist gesehen (gespeichert)', JSON.stringify(sv.fest));
check((await s.z.stand()).open && (await s.active()) === 'Menu', 'Danach ist man wieder auf dem Zettel, das Titelbild bleibt', await s.active());
await s.z.zu();
check(!(await s.z.stand()).open, 'Der Zettel geht zu');
// Drehen: Knopf und Tafel auch im anderen Format
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1600);
bt = await s.z.knopf();
const W2 = await p.evaluate(() => window.__game.scale.width), H2 = await p.evaluate(() => window.__game.scale.height);
check(bt && bt.scene === 'Menu' && bt.x > 0 && bt.x < W2 && bt.y > 0 && bt.y < H2 && (await s.count('Menu', 'fest_bulb')) >= 15, 'Gedreht: Knopf und Lichter sind wieder da', JSON.stringify([bt, W2, H2]));
await s.z.los('fest');
out = await s.panelInside('Menu');
check((await s.panel()).open && out.length === 0, 'Gedreht: Die Tafel passt ins Bild', JSON.stringify(out));
await s.shot('2_tafel_gedreht');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1600);

// ---------- 3. Advent im Laden: Schmuck im Fenster, Festware, Verkauf, Bon, Zählen ----------
console.log('== Advent im Laden ==');
let d = await dayTools(s);
await p.evaluate(() => { window.__fest.FEST_WARE.share = 1; });
await d.start();
check((await s.count('Game', 'fest_bulb')) >= 8 && (await s.count('Game', 'fest_flake')) >= 6, 'Im Fenster des Ladens: Lichterkette und Schnee', `${await s.count('Game', 'fest_bulb')} Lichter`);
await d.stock();
const zaehl = () => d.g(`const all = s.items.concat(s.shelves.flatMap(sh => sh.items)); const f = all.filter(i => i.fest); return { alle: all.length, fest: f.length, sorten: [...new Set(f.map(i => i.product.id))], aufkleber: f.every(i => i.list.some(c => c.texture && c.texture.key === 'fest_sticker_advent')) };`);
let ware = await zaehl();
// Was der Wagen bringt, ist Zufall. Selten ist keine Milch dabei, dann kommt er noch einmal.
for (let k = 0; k < 6 && !ware.fest; k++) { await d.stock(); ware = await zaehl(); }
const mainId = await p.evaluate(() => { const s = window.__save(); return s.mode === 'hof' ? 'vollmilch' : null; });
check(ware.fest > 0 && ware.sorten.length === 1 && ware.sorten[0] === mainId && ware.aufkleber, 'Festware kommt mit der Lieferung: nur die Milch des Ladens, mit Lebkuchen-Aufkleber', JSON.stringify(ware));
await s.shot('3_festware');
// Verkauf: erst zwei Stück Festware, dann zwei gewöhnliche (gleiche Bestellung, gleiche Geduld)
const sell = (fest) => d.g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99; const sh = s.stockOf(s.shelves.find(x => x.product.id === '${mainId}').product); while (sh.items.length < 2) { const it = s.items.find(i => i.product === sh.product && !i.sour); if (!it) break; s.autoPlace(it); } sh.items.forEach(i => { i.sour = false; i.fest = ${fest ? "'advent'" : 'null'}; }); const before = s.stats.earned, sold = s.stats.festSold ?? 0; const o = s.addOrder({ slot: 0, kind: 'normal', counts: [[sh.product, 2]], pay: 40, max: 20, patience: 20, title: 'x', face: 'face_1' }); o.ready = true; s.tryServe(o); return { preis: sh.product.price, verdient: s.stats.earned - before, fest: (s.stats.festSold ?? 0) - sold };`);
await d.stock();
const withFest = await sell(true);
await p.waitForTimeout(250);
const floats = await s.texts('Game');
await s.shot('3_verkauf');
await p.waitForTimeout(900);
await d.stock();
const plain = await sell(false);
check(withFest.fest === 2 && plain.fest === 0, 'Gezählt wird nur verkaufte Festware', JSON.stringify([withFest, plain]));
check(withFest.verdient - plain.verdient >= 2 * withFest.preis - 1, 'Festware bringt doppelt: zwei Stück bringen mindestens 2 × Preis mehr', JSON.stringify([withFest.verdient, plain.verdient, withFest.preis]));
check(has(floats, `${T.gingerbread} +`), 'Beim Verkauf steht „Lebkuchenmilch +…“ über der Bestellung', JSON.stringify(floats.filter(x => x.includes('+')).slice(0, 6)));
// Festware im Regal übersteht die Nacht. Steht keine Milch mehr im Fach, bringt der Wagen neue.
for (let k = 0; k < 4; k++) {
  const n = await d.g(`const sh = s.shelves.find(x => x.product.id === '${mainId}'); s.items.filter(i => i.product === sh.product && !i.sour && i.st === 'pile' && s.room(i.product) > 0).forEach(i => s.autoPlace(i)); return sh.items.length;`);
  if (n >= 2) break;
  await d.g(`s.deliver();`); await p.waitForTimeout(1600);
}
await p.waitForTimeout(400);
await d.g(`const sh = s.shelves.find(x => x.product.id === '${mainId}'); sh.items.forEach(i => { i.fest = 'advent'; i.sour = false; i.life = Math.max(i.life, 6); });`);
await d.finish(6, 0);
sv = await s.sv();
const codes = (sv.stock && sv.stock[mainId]) || [];
check(codes.length > 0 && codes.every(c => Math.floor(c / 100) % 10 === 3), 'Festware im Regal wird mit +300 gespeichert', JSON.stringify(codes));
check(sv.fest.n.ware === 2 && sv.fest.n.kunden >= 6 && (sv.fest.n.sterne ?? 0) >= 1, 'Nach dem Tag: 2 Festware, die Bestellungen und die Sterne sind gezählt', JSON.stringify(sv.fest.n));
tx = await ganzerBon(p);
check(tx.includes(T.sold(T.gingerbread)) && (await s.btn()).scene === 'Shop', 'Der Bon zeigt die verkaufte Festware, oben am Bon steht der Knopf', JSON.stringify(tx.filter(x => x.includes(T.gingerbread))));
await s.shot('4_bon');
// Am nächsten Tag liegt die Festware wieder im Regal.
await d.start();
ware = await d.g(`const sh = s.shelves.find(x => x.product.id === '${mainId}'); return { n: sh.items.length, fest: sh.items.filter(i => i.fest === 'advent').length };`);
check(ware.n > 0 && ware.fest === ware.n, 'Nächster Tag: Die Festware von gestern steht mit Aufkleber im Regal', JSON.stringify(ware));

// ---------- 4. Alle Aufgaben: das Geschenk, nur einmal ----------
console.log('== Geschenk ==');
await s.load(town({ fest: { key: 'advent-2026', n: { ware: 15, kunden: 99, bonus: 24, sterne: 7 }, got: [], seen: 'advent-2026' } }));
await s.mapReady();
d = await dayTools(s);
await d.start();
await d.finish(6, 0);
sv = await s.sv();
check(sv.fest.got.includes('advent-2026') && sv.city.built.weihnachtsbaum === 1, 'Alle vier geschafft: Der Weihnachtsbaum gehört der Stadt', JSON.stringify([sv.fest, sv.city.built.weihnachtsbaum]));
tx = await s.texts('Shop');
check(has(tx, T.tree, ':'), 'Im Laden erscheint die Meldung mit dem Geschenk', JSON.stringify(tx.filter(x => x.includes(T.tree))));
await s.shot('5_geschenk');
await d.start();
await d.finish(6, 0);
sv = await s.sv();
check(sv.city.built.weihnachtsbaum === 1 && sv.fest.got.filter(k => k === 'advent-2026').length === 1, 'Ein weiterer Tag bringt keinen zweiten Baum', JSON.stringify(sv.city.built.weihnachtsbaum));
// Auf der Karte: Hinweis, Bau-Modus, aufstellen. Die Chronik zählt ihn nicht (nur zu Festen erreichbar).
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Map'));
await s.mapReady();
check(!!(await s.z.zeile('fest')) && !!(await s.z.knopf()) && (await s.count('Map', 'fest_bulb')) >= 6 && (await s.count('Map', 'fest_flake')) >= 10, 'Karte: Zettel mit dem Fest, Lichter an den Märkten und Schneeflocken', `${await s.count('Map', 'fest_bulb')} Lichter`);
const ban = await p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; const b = ${M}.banner; if (b) walk(b); return out; })()`);
check(has(ban, T.waits), 'Die Karte meldet: Etwas wartet auf einen Bauplatz', JSON.stringify(ban));
await p.evaluate(`${M}.enterBuild()`); await p.waitForTimeout(600);
// Der Baum wartet in der Leiste: so weit schieben, bis er zu sehen ist, dann antippen.
let treeAt = null;
for (let k = 0; k < 12 && !treeAt; k++) {
  treeAt = await p.evaluate(`(() => { const m = ${M}; m.barScroll = ${-k * 300}; m.drawBarNow(); return m.barAt.find(x => x.id === 'weihnachtsbaum') || null; })()`);
}
await p.waitForTimeout(300);
if (treeAt) { await s.tap(treeAt); await p.waitForTimeout(500); }
let pb = await p.evaluate(`${M}.probeBuild()`);
check(pb.building && pb.id === 'weihnachtsbaum' && !!pb.free, 'Der Bau-Modus hat den Weihnachtsbaum gewählt', JSON.stringify(pb));
if (pb.free) {
  await p.evaluate(`${M}.setView(${(pb.free.c + 0.5) * 96}, ${(pb.free.r + 0.5) * 96}, 1)`); await p.waitForTimeout(400);
  await s.tap(await p.evaluate(`${M}.toScreen(${(pb.free.c + 0.5) * 96}, ${(pb.free.r + 0.5) * 96})`)); await p.waitForTimeout(700);
}
live = await s.live();
const chron = await p.evaluate(() => { const c = window.__city; const s = window.__save().city; return { tree: c.albumEntries(s).some(e => e.id === 'weihnachtsbaum'), count: c.albumCount(s) }; });
check(live.city.town.placed.some(x => x.id === 'weihnachtsbaum') && !chron.tree, 'Der Baum steht in der Stadt, die Chronik zählt ihn nicht (bleibt ohne Feste vollständig)', JSON.stringify([live.city.town.placed.filter(x => x.id === 'weihnachtsbaum'), chron]));
await p.evaluate(`${M}.exitBuild()`); await p.waitForTimeout(600);
await s.shot('6_baum');
// Tafel auf der Karte: alles geschafft
ze = await s.z.zeile('fest');
check(ze && ze.fertig, 'Auf dem Zettel ist das Fest fertig', JSON.stringify(ze));
await s.z.los('fest');
pn = await s.panel();
check(pn.open && pn.rows.every(r => r.done) && has(pn.texts, T.tree), 'Tafel auf der Karte: alle Aufgaben mit Haken, das Geschenk ist da', JSON.stringify(pn.rows));
out = await s.panelInside('Map');
check(out.length === 0, 'Tafel auf der Karte liegt im Bild', JSON.stringify(out));
await s.shot('7_tafel_karte');
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
check(!(await s.panel()).open && (await s.active()) === 'Map', 'Escape schließt sie, die Karte bleibt');
let miss = await s.missing();
check(miss.length === 0, 'Keine fehlenden Übersetzungen (Advent)', JSON.stringify(miss.slice(0, 10)));
await s.close();

// ---------- 5. Silvester: Wimpel und Feuerwerk, neue Aufgaben, das Geschenk vom Advent bleibt ----------
console.log('== Silvester (31.12.) ==');
s = await session(at(2026, 12, 31)); p = s.p;
await s.load(v3({ fest: { key: 'advent-2026', n: { ware: 15, kunden: 100, bonus: 24, sterne: 8 }, got: ['advent-2026'], seen: 'advent-2026' } }));
f = await s.fest();
check(f && f.id === 'silvester' && f.key === 'silvester-2026' && f.left === 7, 'Am 31.12. ist Silvester, noch 7 Tage (bis 6.1.)', JSON.stringify(f));
live = await s.live();
check(live.fest.key === 'silvester-2026' && Object.keys(live.fest.n).length === 0 && live.fest.got.includes('advent-2026'), 'Neues Fest: Die Zähler beginnen von vorn, das Geschenk vom Advent bleibt', JSON.stringify(live.fest));
check((await s.count('Menu', 'fest_wimpel')) >= 12 && (await s.emitters('Menu')) === 1 && (await s.count('Menu', 'fest_bulb')) === 0, 'Titelbild: Wimpel und Feuerwerk statt Lichter', `${await s.count('Menu', 'fest_wimpel')} Wimpel`);
tx = await s.texts('Menu');
ze = await s.z.zeile('fest');
check(ze && !ze.fertig && ze.bild === 'silvester' && /\b0\b.*\b4\b/.test(ze.unter), 'Auf dem Zettel steht das neue Fest: 0 von 4', JSON.stringify(ze));
await p.waitForTimeout(1200);
await s.shot('8_silvester');
await s.z.los('fest');
pn = await s.panel();
check(pn.open && pn.texts.includes(T.silvester) && pn.texts.includes(T.days(7)) && has(pn.texts, T.lucky) && has(pn.texts, T.pig), 'Tafel: Silvester, Glücksmilch, Glücksschwein', JSON.stringify(pn.texts.slice(0, 4)));
check(pn.rows.map(r => r.id).join() === 'ware,kunden,kombo,sterne' && pn.rows.find(r => r.id === 'kombo').need === 10, 'Silvester hat eine Kombo-Aufgabe (10)', JSON.stringify(pn.rows));
out = await s.panelInside('Menu');
check(out.length === 0, 'Alle Texte der Tafel liegen im Bild', JSON.stringify(out));
await s.shot('9_tafel_silvester');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
d = await dayTools(s);
await p.evaluate(() => { window.__fest.FEST_WARE.share = 1; });
await d.start();
check((await s.count('Game', 'fest_wimpel')) >= 8 && (await s.emitters('Game')) === 1, 'Im Fenster des Ladens: Wimpel und Feuerwerk');
await d.stock();
ware = await d.g(`const f = s.items.concat(s.shelves.flatMap(sh => sh.items)).filter(i => i.fest); return { n: f.length, id: [...new Set(f.map(i => i.fest))], aufkleber: f.every(i => i.list.some(c => c.texture && c.texture.key === 'fest_sticker_silvester')) };`);
check(ware.n > 0 && ware.id.join() === 'silvester' && ware.aufkleber, 'Glücksmilch mit Kleeblatt-Aufkleber', JSON.stringify(ware));
// Kombo zählt als längste Kombo eines Tags
await d.g(`s.stats.bestCombo = 12;`);
await d.finish(6, 0);
sv = await s.sv();
check(sv.fest.n.kombo === 12, 'Die längste Kombo des Tags zählt für die Kombo-Aufgabe', JSON.stringify(sv.fest.n));
await s.shot('10_bon_silvester');
miss = await s.missing();
check(miss.length === 0, 'Keine fehlenden Übersetzungen (Silvester)', JSON.stringify(miss.slice(0, 10)));
await s.close();

// ---------- 6. Über Neujahr und das Ende ----------
s = await session(at(2027, 1, 2)); p = s.p;
await s.load(v3({}));
f = await s.fest();
check(f && f.key === 'silvester-2026' && f.left === 5, 'Am 2.1.2027 ist noch Silvester 2026, noch 5 Tage', JSON.stringify(f));
await s.close();
s = await session(at(2027, 1, 7)); p = s.p;
await s.load(v3({ fest: { key: 'silvester-2026', n: { ware: 3 }, got: ['advent-2026'], seen: 'silvester-2026' } }));
check((await s.fest()) === null && (await s.z.zeile('fest')) === null && (await s.count('Menu', 'fest_wimpel')) === 0, 'Am 7.1. ist alles vorbei: nichts auf dem Zettel, kein Schmuck');
live = await s.live();
check(live.fest.got.includes('advent-2026'), 'Der Stand bleibt im Spielstand');
await s.close();

// ---------- 7. Mit ?titel (ältere Prüfläufe) gibt es keine Feste ----------
s = await session(at(2026, 12, 11), '?titel'); p = s.p;
await s.load(v3({}));
check((await s.fest()) === null && (await s.z.knopf()) === null && (await s.count('Menu', 'fest_bulb')) === 0, 'Mit ?titel bleiben der Advent und der Zettel aus');
await s.close();

await b.close();
check(errs.length === 0, 'Keine Fehler auf der Seite', errs.slice(0, 3).join(' | '));
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' / ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
