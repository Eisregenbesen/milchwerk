// Mehr Feste im Kalender, Teil 2 (Idee 9 nach 0.77): Tag der Milch (Rosette, Milchbläschen), Erntefest (Graf Schimmel versteckt
// Kürbisse auf der Karte, Laub) und Sankt Martin (Laternen, Sterne). Teil 1 prüft tests/feste2.mjs, Advent/Silvester tests/feste.mjs.
// node tests/feste3.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Der Kalender ist festgelegt: Die Seite sieht eine verschobene Uhr (Europe/Berlin). Die Regeln prüft tests/feste.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `H${fmt[0]}_${L}`;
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
  milchtag: { de: 'Tag der Milch in Milchwerk', en: 'World Milk Day in Milchwerk', es: 'Día Mundial de la Leche en Milchwerk', ru: 'Всемирный день молока в Milchwerk' }[L],
  ernte: { de: 'Erntefest in Milchwerk', en: 'Harvest Festival in Milchwerk', es: 'Fiesta de la Cosecha en Milchwerk', ru: 'Праздник урожая в Milchwerk' }[L],
  martin: { de: 'Sankt Martin in Milchwerk', en: 'St Martin’s Day in Milchwerk', es: 'San Martín en Milchwerk', ru: 'День святого Мартина в Milchwerk' }[L],
  days: (n) => ({ de: `Noch ${n} Tage`, en: `${n} days left`, es: `Quedan ${n} días`, ru: `Осталось дней: ${n}` }[L]),
  gold: { de: 'Goldmilch', en: 'Golden milk', es: 'Leche dorada', ru: 'Золотое молоко' }[L],
  erntemilch: { de: 'Erntemilch', en: 'Harvest milk', es: 'Leche de cosecha', ru: 'Молоко урожая' }[L],
  laternenmilch: { de: 'Laternenmilch', en: 'Lantern milk', es: 'Leche de farolillo', ru: 'Фонарное молоко' }[L],
  karussell: { de: 'Kuh-Karussell', en: 'Cow carousel', es: 'Carrusel de vacas', ru: 'Карусель с коровами' }[L],
  scheuche: { de: 'Vogelscheuche', en: 'Scarecrow', es: 'Espantapájaros', ru: 'Пугало' }[L],
  baum: { de: 'Laternenbaum', en: 'Lantern tree', es: 'Árbol de farolillos', ru: 'Дерево с фонариками' }[L],
  welt: { de: '1. Juni', en: '1 June', es: 'junio', ru: 'июня' }[L],
  laternen: { de: 'Laternen leuchten', en: 'Lanterns are glowing', es: 'Los farolillos brillan', ru: 'Фонарики светятся' }[L],
  graf: { de: 'Graf Schimmel', en: 'Count Mould', es: 'El Conde Moho', ru: 'Граф Плесень' }[L],
  grafZettel: { de: 'Kürbisse in deiner Stadt', en: 'pumpkins in your town', es: 'calabazas en tu ciudad', ru: 'прячу в твоём городе тыквы' }[L],
  found: (a, b) => ({ de: `Kürbis gefunden! ${a} von ${b}`, en: `Pumpkin found! ${a} of ${b}`, es: `¡Calabaza encontrada! ${a} de ${b}`, ru: `Тыква найдена! ${a} из ${b}` }[L]),
  today: (a, b) => ({ de: `Heute gefunden: ${a} von ${b}`, en: `Found today: ${a} of ${b}`, es: `Encontrados hoy: ${a} de ${b}`, ru: `Найдено сегодня: ${a} из ${b}` }[L]),
  prank1: { de: 'Mist, den hast du gefunden!', en: 'Drat, you found that one!', es: '¡Rayos, esa la has encontrado!', ru: 'Вот досада, нашёл!' }[L],
  prank4: { de: 'Morgen verstecke ich sie schlauer', en: 'Tomorrow I’ll hide them more cleverly', es: 'Mañana las esconderé mejor', ru: 'Завтра спрячу хитрее' }[L],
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
      await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); }, [KEY, s]);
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
        const st = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002); return c ? { x: c.x, y: c.y } : null; })()`);
        if (!st) break;
        await s.tap(st); await p.waitForTimeout(400);
      }
    },
    stock: async () => {
      // Die Lieferung würfelt, welche Waren kommen: so oft liefern, bis Festware dabei ist (höchstens fünfmal).
      for (let k = 0; k < 5; k++) {
        await g(`s.deliver();`); await p.waitForTimeout(1600);
        await g(`[...s.items].filter(i => !i.sour && i.st === 'pile' && s.room(i.product) > 0).forEach(i => s.autoPlace(i));`); await p.waitForTimeout(500);
        if (k >= 1 && await g(`return s.items.concat(s.shelves.flatMap(sh => sh.items)).some(i => i.fest);`)) break;
      }
    },
    finish: async (served = 6, missed = 0) => {
      await g(`s.stats.served = ${served}; s.stats.missed = ${missed}; s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05;`);
      await nachFeier(p);
      await p.waitForTimeout(900);
    },
  };
}


const COSTUMES = ['hut', 'maske', 'clown', 'pirat', 'krone', 'katze'];
// Bilder einer Szene, deren Textur zu einem Muster passt (auch in Containern)
const keysOf = (s, scene, re) => s.p.evaluate(([scene, src]) => { const re = new RegExp(src); const out = []; const walk = (o) => { if (o.texture && re.test(o.texture.key) && o.visible !== false) out.push(o.texture.key); if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene(scene).children.list.forEach(walk); return out; }, [scene, re.source]);


// ---------- 1. Tag der Milch ----------
console.log('== Tag der Milch (1.6.2027) ==');
let s = await session(at(2027, 6, 1));
let { p } = s;
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));
await s.load(v3({}));
let f = await s.fest();
check(f && f.id === 'milchtag' && f.key === 'milchtag-2027' && f.left === 3, 'Am 1.6.2027 ist Tag der Milch, noch 3 Tage', JSON.stringify(f));
check((await s.count('Menu', 'fest_wimpel')) >= 8 && (await s.count('Menu', 'fest_blase')) >= 6, 'Titelbild: blau-weiße Wimpel und Milchbläschen', `${await s.count('Menu', 'fest_blase')} Bläschen`);
await p.waitForTimeout(900);
await s.shot('1_titel_milchtag');
let bt = await s.btn();
await s.tap(bt); await p.waitForTimeout(700);
let pn = await s.panel();
check(pn.open && pn.texts.includes(T.milchtag) && pn.texts.includes(T.days(3)) && has(pn.texts, T.welt) && has(pn.texts, T.gold) && has(pn.texts, T.karussell), 'Tafel: Tag der Milch, 1. Juni, Goldmilch, Kuh-Karussell', JSON.stringify(pn.texts.slice(0, 4)));
check(pn.rows.map(r => `${r.id}${r.need}`).join() === 'ware10,kunden50,kombo8,sterne4', 'Vier Aufgaben: 10 Goldmilch, 50 Bestellungen, Kombo 8, 4 Sterne', JSON.stringify(pn.rows));
let out = await s.panelInside('Menu');
check(out.length === 0, 'Alle Texte der Tafel liegen im Bild', JSON.stringify(out));
await s.shot('2_tafel_milchtag');
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
let d = await dayTools(s);
await p.evaluate(() => { window.__fest.FEST_WARE.share = 1; });
await d.start();
check((await s.count('Game', 'fest_wimpel')) >= 4 && (await s.count('Game', 'fest_blase')) >= 3, 'Im Fenster: Wimpel und Bläschen');
await d.stock();
let ware = await d.g(`const f = s.items.concat(s.shelves.flatMap(sh => sh.items)).filter(i => i.fest); return { n: f.length, id: [...new Set(f.map(i => i.fest))], aufkleber: f.every(i => i.list.some(c => c.texture && c.texture.key === 'fest_sticker_milchtag')) };`);
check(ware.n > 0 && ware.id.join() === 'milchtag' && ware.aufkleber, 'Goldmilch mit Rosette', JSON.stringify(ware));
await s.shot('3_laden_milchtag');
await d.finish(6, 0);
let sv = await s.sv();
check(sv.fest.key === 'milchtag-2027' && sv.fest.n.kunden >= 6, 'Der Tag zählt für den Tag der Milch', JSON.stringify(sv.fest));
await s.close();

// ---------- 2. Erntefest: Kürbisse von Graf Schimmel ----------
console.log('== Erntefest (3.10.2027) ==');
s = await session(at(2027, 10, 3)); p = s.p;
await s.load(town());
await s.mapReady();
f = await s.fest();
check(f && f.id === 'erntefest' && f.key === 'erntefest-2027' && f.left === 5, 'Am 3.10.2027 ist Erntefest, noch 5 Tage', JSON.stringify(f));
await p.evaluate(`(() => { const m = ${M}; m.setView(m.view.x, m.view.y, 0.6); })()`); await p.waitForTimeout(400);
let kb = await p.evaluate(`${M}.hunt.eggs.map(e => ({ i: e.i, x: e.x, y: e.fy, a: e.o.alpha, n: e.o.name, k: e.o.texture.key }))`);
check(kb.length === 4 && kb.every(e => e.a < 0.05 && e.n === 'kuerbis' && /^fest_kuerbis\d$/.test(e.k)), 'Vier Kürbisse liegen auf der Karte, im Viertel-Zoom nicht zu sehen', JSON.stringify(kb.map(e => e.k)));
check((await s.count('Map', 'fest_blatt')) >= 14 && (await s.count('Map', 'fest_kuerbis_klein')) >= 2, 'Laubketten mit kleinen Kürbissen an den Märkten, Laub in der Luft', `${await s.count('Map', 'fest_blatt')} Blätter`);
const k0 = kb[0];
await p.evaluate(`${M}.setView(${k0.x}, ${k0.y - 20}, 1.3)`); await p.waitForTimeout(500);
check((await p.evaluate(`${M}.hunt.eggs[0].o.alpha`)) > 0.9, 'Ganz nah: Der Kürbis ist zu sehen');
await s.shot('4_kuerbisse');
await s.tap(await p.evaluate(`${M}.toScreen(${k0.x}, ${k0.y - 6})`)); await p.waitForTimeout(450);
let tx = await s.texts('Map');
let live = await s.live();
check(live.fest.n.suche === 1 && live.fest.hunt.got.length === 1, 'Ein Tipp auf den Kürbis: gefunden, die Aufgabe zählt gleich', JSON.stringify(live.fest));
check(tx.includes(T.found(1, 4)), 'Über dem Kürbis: „Kürbis gefunden! 1 von 4“', JSON.stringify(tx.filter(x => x.includes('4')).slice(0, 4)));
check(has(tx, T.graf, T.prank1), 'Graf Schimmel ärgert sich in einer Blase', JSON.stringify(tx.filter(x => x.includes(T.graf))));
await s.shot('5_kuerbis_gefunden');
let fa = await p.evaluate(`${M}.festAt`);
if (fa) { await s.tap(fa); await p.waitForTimeout(700); }
pn = await s.panel();
check(pn.open && pn.texts.includes(T.ernte) && has(pn.texts, T.grafZettel) && pn.texts.includes(T.graf.replace(/^El /, 'El ')) && has(pn.texts, T.today(1, 4)) && has(pn.texts, T.erntemilch) && has(pn.texts, T.scheuche),
  'Tafel: Erntefest, Zettel von Graf Schimmel, heute 1 von 4, Erntemilch, Vogelscheuche', JSON.stringify(pn.texts.slice(0, 6)));
check(pn.rows.map(r => `${r.id}${r.need}`).join() === 'suche10,ware12,kunden60,sterne5' && pn.rows[0].have === 1, 'Aufgaben: 10 Kürbisse (1 gefunden), 12 Erntemilch, 60 Bestellungen, 5 Sterne', JSON.stringify(pn.rows));
out = await s.panelInside('Map');
check(out.length === 0, 'Tafel auf der Karte liegt im Bild', JSON.stringify(out));
await s.shot('6_tafel_erntefest');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
// Der letzte Kürbis des Tages: Der Graf gibt für heute auf. Der zehnte bringt die Vogelscheuche.
await s.load(town({ fest: { key: 'erntefest-2027', n: { suche: 9, ware: 12, kunden: 60, sterne: 5 }, got: [], seen: 'erntefest-2027', born: '2026-06-01', hunt: { day: '2027-10-03', got: [0, 1, 2] } } }));
await s.mapReady();
kb = await p.evaluate(`${M}.hunt.eggs.map(e => ({ i: e.i, x: e.x, y: e.fy }))`);
check(kb.length === 1 && kb[0].i === 3, 'Drei schon gefunden: ein Kürbis liegt noch da', JSON.stringify(kb));
await p.evaluate(`${M}.setView(${kb[0].x}, ${kb[0].y - 20}, 1.3)`); await p.waitForTimeout(500);
await s.tap(await p.evaluate(`${M}.toScreen(${kb[0].x}, ${kb[0].y - 6})`)); await p.waitForTimeout(500);
tx = await s.texts('Map');
sv = await s.sv();
check(sv.fest.got.includes('erntefest-2027') && sv.city.built.vogelscheuche === 1, 'Zehnter Kürbis: alles geschafft, die Vogelscheuche gehört der Stadt (gespeichert)', JSON.stringify([sv.fest.n, sv.city.built.vogelscheuche]));
check(has(tx, T.prank4), 'Der Graf gibt für heute auf', JSON.stringify(tx.filter(x => x.includes(T.graf))));
await s.shot('7_vogelscheuche');
// Titelbild und Laden zum Erntefest
await s.load(v3({}));
check((await s.count('Menu', 'fest_blatt')) >= 12 && (await s.count('Menu', 'fest_kuerbis_klein')) >= 3, 'Titelbild: Laub und kleine Kürbisse', `${await s.count('Menu', 'fest_blatt')} Blätter`);
await p.waitForTimeout(900);
await s.shot('8_titel_erntefest');
d = await dayTools(s);
await p.evaluate(() => { window.__fest.FEST_WARE.share = 1; });
await d.start();
await d.stock();
ware = await d.g(`const f = s.items.concat(s.shelves.flatMap(sh => sh.items)).filter(i => i.fest); return { n: f.length, id: [...new Set(f.map(i => i.fest))], aufkleber: f.every(i => i.list.some(c => c.texture && c.texture.key === 'fest_sticker_erntefest')) };`);
check(ware.n > 0 && ware.id.join() === 'erntefest' && ware.aufkleber && (await s.count('Game', 'fest_blatt')) >= 4, 'Laden: Erntemilch mit Kürbis-Aufkleber, Laub im Fenster', JSON.stringify(ware));
await s.shot('9_laden_erntefest');
let miss = await s.missing();
check(miss.length === 0, 'Keine fehlenden Übersetzungen (Tag der Milch, Erntefest)', JSON.stringify(miss.slice(0, 10)));
await s.close();

// ---------- 3. Sankt Martin ----------
console.log('== Sankt Martin (9.11.2027) ==');
s = await session(at(2027, 11, 9)); p = s.p;
await s.load(v3({}));
f = await s.fest();
check(f && f.id === 'martin' && f.key === 'martin-2027' && f.left === 3, 'Am 9.11.2027 ist Sankt Martin, noch 3 Tage', JSON.stringify(f));
check((await s.count('Menu', 'fest_laterne')) >= 8 && (await s.count('Menu', 'fest_stern')) >= 4, 'Titelbild: Laternen und Sterne', `${await s.count('Menu', 'fest_laterne')} Laternen`);
await p.waitForTimeout(1200);
await s.shot('10_titel_martin');
bt = await s.btn();
await s.tap(bt); await p.waitForTimeout(700);
pn = await s.panel();
check(pn.open && pn.texts.includes(T.martin) && pn.texts.includes(T.days(3)) && has(pn.texts, T.laternen) && has(pn.texts, T.laternenmilch) && has(pn.texts, T.baum), 'Tafel: Sankt Martin, Laternen, Laternenmilch, Laternenbaum', JSON.stringify(pn.texts.slice(0, 4)));
check(pn.rows.map(r => `${r.id}${r.need}`).join() === 'ware8,kunden40,bonus10,sterne3', 'Vier kleine Aufgaben', JSON.stringify(pn.rows));
out = await s.panelInside('Menu');
check(out.length === 0, 'Alle Texte der Tafel liegen im Bild', JSON.stringify(out));
await s.shot('11_tafel_martin');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
d = await dayTools(s);
await p.evaluate(() => { window.__fest.FEST_WARE.share = 1; });
await d.start();
await d.stock();
ware = await d.g(`const f = s.items.concat(s.shelves.flatMap(sh => sh.items)).filter(i => i.fest); return { n: f.length, id: [...new Set(f.map(i => i.fest))], aufkleber: f.every(i => i.list.some(c => c.texture && c.texture.key === 'fest_sticker_martin')) };`);
check(ware.n > 0 && ware.id.join() === 'martin' && ware.aufkleber && (await s.count('Game', 'fest_laterne')) >= 4, 'Laden: Laternenmilch mit Laternen-Aufkleber, Laternen im Fenster', JSON.stringify(ware));
await s.shot('12_laden_martin');
await s.close();
// Karte zu Sankt Martin
s = await session(at(2027, 11, 9)); p = s.p;
await s.load(town());
await s.mapReady();
check((await s.count('Map', 'fest_laterne')) >= 6 && (await s.count('Map', 'fest_stern')) >= 4 && (await p.evaluate(`${M}.hunt.eggs.length`)) === 0, 'Karte: Laternen an den Märkten, Sterne, nichts zu suchen');
await p.evaluate(`(() => { const m = ${M}; m.setView(m.view.x, m.view.y, 1.0); })()`); await p.waitForTimeout(600);
await s.shot('13_karte_martin');
// Die drei Geschenke groß (Vorschau)
await p.evaluate(() => {
  const sc = window.__game.scene.getScene('Map');
  const W = sc.scale.width, H = sc.scale.height;
  sc.add.rectangle(W / 2, H / 2, W, H, 0xfdf6e8).setDepth(9000).setScrollFactor(0);
  ['kuhkarussell', 'vogelscheuche', 'laternenbaum'].forEach((id, i) => {
    const key = 'vorschau_' + id;
    const art = window.__fest.deko.find((a) => a.id === id);
    const g = sc.make.graphics({ x: 0, y: 0 }, false); art.draw(g); g.generateTexture(key, art.w, art.h); g.destroy();
    const tall = W < H;
    const x = tall ? W / 2 : W * (0.2 + i * 0.3), y = tall ? 40 + (i + 1) * (H - 80) / 3 : H * 0.72;
    sc.add.image(x, y, key).setOrigin(0.5, 1).setScale(tall ? 1.6 : 1.9).setDepth(9001).setScrollFactor(0);
  });
});
await p.waitForTimeout(300);
await s.shot('14_geschenke');
miss = await s.missing();
check(miss.length === 0, 'Keine fehlenden Übersetzungen (Sankt Martin)', JSON.stringify(miss.slice(0, 10)));
await s.close();

// ---------- 4. Mit ?titel (ältere Prüfläufe) gibt es keine Feste ----------
s = await session(at(2027, 10, 3), '?titel'); p = s.p;
await s.load(v3({}));
check((await s.fest()) === null && (await s.btn()).scene === '' && (await s.count('Menu', 'fest_blatt')) === 0, 'Mit ?titel bleibt das Erntefest aus');
await s.close();

await b.close();
check(errs.length === 0, 'Keine Fehler auf der Seite', errs.slice(0, 3).join(' | '));
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' / ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
