// Mehr Feste im Kalender (Idee 9 nach 0.77): Fasching (verkleidete Kundschaft, Konfetti), Ostern (Eier suchen auf der Karte)
// und der Spiel-Geburtstag (Jacki mit Torte, Karte von Oma Hanne). Advent und Silvester prüft weiter tests/feste.mjs.
// node tests/feste2.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Der Kalender ist festgelegt: Die Seite sieht eine verschobene Uhr (Europe/Berlin). Die Regeln prüft tests/feste.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { nachFeier } from './_feier.mjs';
import { zettel } from './_zettel.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `G${fmt[0]}_${L}`;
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
  fasching: { de: 'Fasching in Milchwerk', en: 'Carnival in Milchwerk', es: 'Carnaval en Milchwerk', ru: 'Карнавал в Milchwerk' }[L],
  ostern: { de: 'Ostern in Milchwerk', en: 'Easter in Milchwerk', es: 'Pascua en Milchwerk', ru: 'Пасха в Milchwerk' }[L],
  geburtstag: { de: 'Milchwerk hat Geburtstag!', en: 'It’s Milchwerk’s birthday!', es: '¡Milchwerk está de cumpleaños!', ru: 'У Milchwerk день рождения!' }[L],
  days: (n) => ({ de: `Noch ${n} Tage`, en: `${n} days left`, es: `Quedan ${n} días`, ru: `Осталось дней: ${n}` }[L]),
  konfetti: { de: 'Konfettimilch', en: 'Confetti milk', es: 'Leche confeti', ru: 'Конфетти-молоко' }[L],
  oster: { de: 'Ostermilch', en: 'Easter milk', es: 'Leche de Pascua', ru: 'Пасхальное молоко' }[L],
  gebmilch: { de: 'Geburtstagsmilch', en: 'Birthday milk', es: 'Leche de cumpleaños', ru: 'Праздничное молоко' }[L],
  wagen: { de: 'Faschingswagen', en: 'Carnival float', es: 'Carroza de carnaval', ru: 'Карнавальная повозка' }[L],
  nest: { de: 'Osternest', en: 'Easter nest', es: 'Nido de Pascua', ru: 'Пасхальное гнездо' }[L],
  torte: { de: 'Geburtstagstorte', en: 'Birthday cake', es: 'Tarta de cumpleaños', ru: 'Праздничный торт' }[L],
  oma: { de: 'Deine Oma Hanne', en: 'Love, Grandma Hanne', es: 'Con cariño, tu abuela Hanne', ru: 'Твоя бабушка Ханне' }[L],
  found: (a, b) => ({ de: `Osterei gefunden! ${a} von ${b}`, en: `Easter egg found! ${a} of ${b}`, es: `¡Huevo encontrado! ${a} de ${b}`, ru: `Яйцо найдено! ${a} из ${b}` }[L]),
  today: (a, b) => ({ de: `Heute gefunden: ${a} von ${b}`, en: `Found today: ${a} of ${b}`, es: `Encontrados hoy: ${a} de ${b}`, ru: `Найдено сегодня: ${a} из ${b}` }[L]),
  late: { de: 'Wir feiern nach', en: 'A late party', es: 'Lo celebramos ahora', ru: 'Празднуем позже' }[L],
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

// ---------- 1. Fasching ----------
console.log('== Fasching (8.2.2027) ==');
let s = await session(at(2027, 2, 8));
let { p } = s;
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));
await s.load(v3({}));
let f = await s.fest();
check(f && f.id === 'fasching' && f.key === 'fasching-2027' && f.left === 2, 'Am 8.2.2027 ist Fasching, noch 2 Tage (bis Faschingsdienstag)', JSON.stringify(f));
check((await s.count('Menu', 'fest_schlange')) >= 6 && (await s.count('Menu', 'fest_wimpel')) >= 6 && (await s.count('Menu', 'fest_konfetti')) >= 8 && (await s.count('Menu', 'fest_bulb')) === 0,
  'Titelbild: Luftschlangen, Wimpel und Konfetti', `${await s.count('Menu', 'fest_schlange')} Schlangen, ${await s.count('Menu', 'fest_konfetti')} Konfetti`);
let tx = await s.texts('Menu');
let ze = await s.z.zeile('fest');
check(ze && !ze.fertig && ze.bild === 'fasching' && /\b0\b.*\b4\b/.test(ze.unter), 'Zettel „Heute“: Fasching, 0 von 4 Aufgaben', JSON.stringify(ze));
await p.waitForTimeout(900);
await s.shot('1_titel_fasching');
await s.z.los('fest');
let pn = await s.panel();
check(pn.open && pn.texts.includes(T.fasching) && pn.texts.includes(T.days(2)) && has(pn.texts, T.konfetti) && has(pn.texts, T.wagen), 'Tafel: Fasching, noch 2 Tage, Konfettimilch, Faschingswagen', JSON.stringify(pn.texts.slice(0, 4)));
check(pn.rows.map(r => `${r.id}${r.need}`).join() === 'ware12,kunden60,kombo8,sterne5', 'Vier Aufgaben: 12 Festware, 60 Bestellungen, Kombo 8, 5 Sterne', JSON.stringify(pn.rows));
let out = await s.panelInside('Menu');
check(out.length === 0, 'Alle Texte der Tafel liegen im Bild', JSON.stringify(out));
await s.shot('2_tafel_fasching');
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
// Im Laden: verkleidete Kundschaft, Festware mit Masken-Aufkleber, Schmuck im Fenster
let d = await dayTools(s);
await p.evaluate(() => { window.__fest.FEST_WARE.share = 1; });
await d.start();
check((await s.count('Game', 'fest_schlange')) >= 4 && (await s.count('Game', 'fest_konfetti')) >= 6, 'Im Fenster: Luftschlangen und Konfetti');
await d.stock();
let ware = await d.g(`const f = s.items.concat(s.shelves.flatMap(sh => sh.items)).filter(i => i.fest); return { n: f.length, id: [...new Set(f.map(i => i.fest))], aufkleber: f.every(i => i.list.some(c => c.texture && c.texture.key === 'fest_sticker_fasching')) };`);
check(ware.n > 0 && ware.id.join() === 'fasching' && ware.aufkleber, 'Konfettimilch mit Masken-Aufkleber', JSON.stringify(ware));
await d.g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); [0, 1, 2].forEach((k) => s.addOrder({ slot: k, kind: 'normal', counts: [[s.shelves[0].product, 1]], pay: 20, max: 20, patience: 60, title: '', face: 'face_' + (k * 4 + 3) }));`);
await p.waitForTimeout(500);
let faces = await keysOf(s, 'Game', /^cust_\d+_/);
check(faces.length >= 3 && faces.every(k => COSTUMES.some(c => k.endsWith('_' + c))), 'Die Kundschaft kommt verkleidet (Gesicht mit Verkleidung)', JSON.stringify(faces.slice(0, 6)));
await s.shot('3_laden_fasching');
await d.finish(6, 0);
let sv = await s.sv();
check(sv.fest.key === 'fasching-2027' && sv.fest.n.kunden >= 6, 'Der Tag zählt für Fasching', JSON.stringify(sv.fest));
// Album im Notizbuch bleibt unverkleidet
await s.close();

// Karte: verkleidete Leute
s = await session(at(2027, 2, 8)); p = s.p;
await s.load(town());
await s.mapReady();
let peds = await keysOf(s, 'Map', /^town_(ped|gast)\d+/);
check(peds.length >= 3 && peds.every(k => /k_[01]$/.test(k)), 'Karte: Die Leute gehen verkleidet', JSON.stringify(peds.slice(0, 6)));
check((await s.count('Map', 'fest_schlange')) >= 4 && (await s.count('Map', 'fest_konfetti')) >= 10, 'Karte: Luftschlangen an den Märkten, Konfetti in der Luft', `${await s.count('Map', 'fest_konfetti')} Konfetti`);
check(!!(await s.z.zeile('fest')) && !!(await s.z.knopf()), 'Karte: Das Fest steht auf dem Zettel');
const walker = await p.evaluate(`(() => { const w = ${M}.walkers[0]; return w ? { x: w.fx, y: w.fy } : null; })()`);
if (walker) { await p.evaluate(`${M}.setView(${walker.x}, ${walker.y - 30}, 1.6)`); await p.waitForTimeout(500); }
await s.shot('4_karte_fasching');
await s.close();

// ---------- 2. Ostern: Eier suchen ----------
console.log('== Ostern (26.3.2027) ==');
s = await session(at(2027, 3, 26)); p = s.p;
await s.load(town());
await s.mapReady();
f = await s.fest();
check(f && f.id === 'ostern' && f.key === 'ostern-2027' && f.left === 4, 'Am 26.3.2027 ist Ostern, noch 4 Tage', JSON.stringify(f));
// Viertel-Zoom (quer beginnt die Karte schon näher)
await p.evaluate(`(() => { const m = ${M}; m.setView(m.view.x, m.view.y, 0.6); })()`); await p.waitForTimeout(400);
let eggs = await p.evaluate(`${M}.hunt.eggs.map(e => ({ i: e.i, x: e.x, y: e.fy, a: e.o.alpha }))`);
check(eggs.length === 5 && eggs.every(e => e.a < 0.05), 'Fünf Eier liegen auf der Karte, im Viertel-Zoom nicht zu sehen', JSON.stringify(eggs.map(e => e.a)));
check((await s.count('Map', 'fest_ei')) >= 6 && (await s.count('Map', 'fest_bluete')) >= 10, 'Eierketten an den Märkten, Blüten in der Luft');
const e0 = eggs[0];
await p.evaluate(`${M}.setView(${e0.x}, ${e0.y - 20}, 1.3)`); await p.waitForTimeout(500);
let a0 = await p.evaluate(`${M}.hunt.eggs[0].o.alpha`);
check(a0 > 0.9, 'Ganz nah: Das Ei ist zu sehen', a0);
await s.shot('5_ostereier');
// Daneben tippen findet nichts
await s.tap(await p.evaluate(`${M}.toScreen(${e0.x + 120}, ${e0.y})`)); await p.waitForTimeout(300);
let live = await s.live();
check(!live.fest.n.suche, 'Ein Tipp daneben findet nichts');
await s.tap(await p.evaluate(`${M}.toScreen(${e0.x}, ${e0.y - 6})`)); await p.waitForTimeout(400);
tx = await s.texts('Map');
live = await s.live();
check(live.fest.n.suche === 1 && live.fest.hunt.got.length === 1 && live.fest.hunt.day === '2027-03-26', 'Ein Tipp aufs Ei: gefunden, die Aufgabe zählt gleich', JSON.stringify(live.fest));
check(tx.includes(T.found(1, 5)), 'Über dem Ei: „Osterei gefunden! 1 von 5“', JSON.stringify(tx.filter(x => x.includes('5')).slice(0, 4)));
await s.shot('6_ei_gefunden');
await p.waitForTimeout(900);
check((await p.evaluate(`${M}.hunt.eggs[0].o.visible`)) === false, 'Das gefundene Ei verschwindet');
// Tafel auf der Karte zeigt den Stand der Suche
ze = await s.z.zeile('fest');
check(ze && /\b4\b/.test(ze.unter), 'Auf dem Zettel: heute noch vier Eier versteckt', JSON.stringify(ze));
await s.z.los('fest');
pn = await s.panel();
check(pn.open && pn.texts.includes(T.ostern) && has(pn.texts, T.today(1, 5)) && has(pn.texts, T.oster) && has(pn.texts, T.nest), 'Tafel: Ostern, heute 1 von 5 gefunden, Ostermilch, Osternest', JSON.stringify(pn.texts.slice(0, 5)));
check(pn.rows[0].id === 'suche' && pn.rows[0].have === 1 && pn.rows[0].need === 12, 'Erste Aufgabe: 12 Ostereier finden (1 geschafft)', JSON.stringify(pn.rows[0]));
out = await s.panelInside('Map');
check(out.length === 0, 'Tafel auf der Karte liegt im Bild', JSON.stringify(out));
await s.shot('7_tafel_ostern');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
await s.close();
// Neu geladen: Das gefundene Ei bleibt weg, die anderen liegen am selben Platz
s = await session(at(2027, 3, 26)); p = s.p;
await s.load(town({ fest: live.fest }));
await s.mapReady();
let eggs2 = await p.evaluate(`${M}.hunt.eggs.map(e => ({ i: e.i, x: e.x, y: e.fy }))`);
check(eggs2.length === 4 && !eggs2.some(e => e.i === e0.i) && eggs2.every(e => eggs.some(x => x.i === e.i && Math.abs(x.x - e.x) < 0.01 && Math.abs(x.y - e.y) < 0.01)), 'Neu geladen: vier Eier an denselben Plätzen', JSON.stringify(eggs2.map(e => e.i)));
// Das letzte fehlende Ei bringt das Geschenk
await s.load(town({ fest: { key: 'ostern-2027', n: { suche: 11, ware: 10, kunden: 50, sterne: 4 }, got: [], seen: 'ostern-2027', born: '2026-06-01', hunt: { day: '2027-03-26', got: [] } } }));
await s.mapReady();
eggs = await p.evaluate(`${M}.hunt.eggs.map(e => ({ i: e.i, x: e.x, y: e.fy }))`);
await p.evaluate(`${M}.setView(${eggs[1].x}, ${eggs[1].y - 20}, 1.3)`); await p.waitForTimeout(500);
await s.tap(await p.evaluate(`${M}.toScreen(${eggs[1].x}, ${eggs[1].y - 6})`)); await p.waitForTimeout(500);
sv = await s.sv();
check(sv.fest.got.includes('ostern-2027') && sv.city.built.osternest === 1, 'Zwölftes Ei: alles geschafft, das Osternest gehört der Stadt (gespeichert)', JSON.stringify([sv.fest.n, sv.city.built.osternest]));
await s.shot('8_osternest');
// Titelbild zu Ostern
await s.load(v3({}));
check((await s.count('Menu', 'fest_ei')) >= 12 && (await s.count('Menu', 'fest_bluete')) >= 8, 'Titelbild: Eierketten und Blüten', `${await s.count('Menu', 'fest_ei')} Eier`);
await p.waitForTimeout(900);
await s.shot('9_titel_ostern');
let miss = await s.missing();
check(miss.length === 0, 'Keine fehlenden Übersetzungen (Fasching und Ostern)', JSON.stringify(miss.slice(0, 10)));
await s.close();

// ---------- 3. Spiel-Geburtstag ----------
console.log('== Spiel-Geburtstag (3.3.2027, erster Spieltag 3.3.2026) ==');
s = await session(at(2027, 3, 3)); p = s.p;
// Ein alter Spielstand ohne ersten Spieltag bekommt heute als ersten Spieltag: kein Geburtstag
await s.load(v3({}));
live = await s.live();
check(live.fest.born === '2027-03-03' && (await s.fest()) === null, 'Alter Spielstand: Der erste Start mit dieser Version wird der erste Spieltag, heute kein Fest', JSON.stringify(live.fest.born));
sv = await s.sv();
check(sv.fest.born === '2027-03-03', 'Der erste Spieltag ist gespeichert');
await s.load(v3({ fest: { key: '', n: {}, got: [], seen: '', born: '2026-03-03' } }));
f = await s.fest();
check(f && f.id === 'geburtstag' && f.key === 'geburtstag-2027' && f.left === 3, 'Ein Jahr nach dem ersten Spieltag: Spiel-Geburtstag, 3 Tage', JSON.stringify(f));
check((await keysOf(s, 'Menu', /^fest_torte$/)).length === 1 && (await s.count('Menu', 'fest_ballon')) >= 10, 'Titelbild: Torte neben Jacki, Ballons an der Kette und am Himmel', `${await s.count('Menu', 'fest_ballon')} Ballons`);
await p.waitForTimeout(900);
await s.shot('10_titel_geburtstag');
await s.z.los('fest');
pn = await s.panel();
check(pn.open && pn.texts.includes(T.geburtstag) && pn.texts.includes(T.days(3)) && pn.texts.includes(T.oma) && has(pn.texts, T.gebmilch) && has(pn.texts, T.torte), 'Tafel: Milchwerk hat Geburtstag, Karte von Oma Hanne, Geburtstagsmilch, Torte', JSON.stringify(pn.texts.slice(0, 5)));
check(pn.rows.map(r => `${r.id}${r.need}`).join() === 'ware8,kunden40,bonus10,sterne3', 'Vier kleine Aufgaben', JSON.stringify(pn.rows));
out = await s.panelInside('Menu');
check(out.length === 0, 'Alle Texte der Tafel liegen im Bild', JSON.stringify(out));
await s.shot('11_tafel_geburtstag');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
d = await dayTools(s);
await p.evaluate(() => { window.__fest.FEST_WARE.share = 1; });
await d.start();
check((await s.count('Game', 'fest_ballon')) >= 4, 'Im Fenster: Ballons');
await d.stock();
ware = await d.g(`const f = s.items.concat(s.shelves.flatMap(sh => sh.items)).filter(i => i.fest); return { n: f.length, id: [...new Set(f.map(i => i.fest))], aufkleber: f.every(i => i.list.some(c => c.texture && c.texture.key === 'fest_sticker_geburtstag')) };`);
check(ware.n > 0 && ware.id.join() === 'geburtstag' && ware.aufkleber, 'Geburtstagsmilch mit Torten-Aufkleber', JSON.stringify(ware));
await s.shot('12_laden_geburtstag');
await s.close();
// Nachgefeiert: erster Spieltag im Advent, gefeiert ab 7.1.
s = await session(at(2028, 1, 7)); p = s.p;
await s.load(v3({ fest: { key: '', n: {}, got: [], seen: '', born: '2026-12-14' } }));
f = await s.fest();
check(f && f.key === 'geburtstag-2027' && f.left === 3, 'Erster Spieltag 14.12.: Geburtstag nach Silvester (7.1.2028)', JSON.stringify(f));
await s.z.los('fest');
pn = await s.panel();
check(pn.open && has(pn.texts, T.late), 'Die Tafel sagt, dass nachgefeiert wird', JSON.stringify(pn.texts.filter(x => x.includes(T.late))));
out = await s.panelInside('Menu');
check(out.length === 0, 'Tafel mit Nachfeier liegt im Bild', JSON.stringify(out));
await s.shot('13_nachfeier');
miss = await s.missing();
check(miss.length === 0, 'Keine fehlenden Übersetzungen (Geburtstag)', JSON.stringify(miss.slice(0, 10)));
await s.close();

// ---------- 4. Mit ?titel (ältere Prüfläufe) gibt es keine Feste ----------
s = await session(at(2027, 2, 8), '?titel'); p = s.p;
await s.load(v3({}));
check((await s.fest()) === null && (await s.z.knopf()) === null && (await s.count('Menu', 'fest_schlange')) === 0, 'Mit ?titel bleibt Fasching aus');
live = await s.live();
check(live.fest.born === '', 'Mit ?titel wird kein erster Spieltag gesetzt');
await s.close();

await b.close();
check(errs.length === 0, 'Keine Fehler auf der Seite', errs.slice(0, 3).join(' | '));
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' / ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
