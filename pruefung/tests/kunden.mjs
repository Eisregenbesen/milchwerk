// Album der Kundschaft (0.61): zwölf Gesichter im Laden mit Namen, Steckbrief, Lieblingsspruch und Geheimnis.
// 1. Alter Stand (vor 0.61) im Dorfladen: Das Album ist leer. Das Notizbuch hat drei Reiter, „Kundschaft“ zeigt zwölf Schatten.
// 2. Spieltag: Die erste bediente Bestellung von Gesicht 7 bringt „Neu im Album: Opa Gustav“ unter der Karte, der zehnte
//    Besuch das zweite Herz. Stammkundschaft (Hanne, Gesicht 1) zählt genauso.
// 3. Notizbuch im Laden: roter Punkt am Reiter, Karten mit „Neu!“, Opa Gustav groß mit Steckbrief und Lieblingsspruch, das
//    Geheimnis noch gesperrt. Kein Text ragt aus dem Notizbuch, keine fehlenden Übersetzungen. Danach ist der Punkt weg.
// 4. Neu laden: Das Album bleibt.
// 5. Die Stammkundin im Hofladen ist immer Rosa, sonst trägt solange niemand ihr Gesicht, und der Zufall läuft weiter wie vorher.
// 6. Mit `?titel` zählt der Besuch, aber es erscheint keine Schrift.
//   node tests/kunden.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Ku<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Ku${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = 'file:///home/user/milchwerk/dist-single/index.html';
await p.goto(URL0);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor'));
const seed = (s, url = URL0) => laden(p, KEY, s, { url, ms: 1400 });
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const st = (de, ...a) => p.evaluate(([de, a]) => window.__album.st(de, ...a), [de, a]);
const album = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save().album)));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const g = (code) => p.evaluate(`(() => { const s = window.__game.scene.getScene('Game'); ${code} })()`);
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  const s = window.__game.scene.getScene(sc);
  const hit = (o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re).test(t.text));
  let found = null;
  const walk = (o, ox, oy) => { if (hit(o) && (!found || (o.depth ?? 0) >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth ?? 0 }; if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
const hits = () => p.evaluate(() => window.__story.notebookHits.map((h) => ({ ...h })));
const hit = async (id) => (await hits()).find((h) => h.id === id);
/** Texte des Notizbuchs (ab Tiefe 5601), die über den Rand des Notizbuchs ragen. Das Notizbuch ist die oberste Fläche ab 5601. */
const outsideBook = (scene) => p.evaluate((sc) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const tall = W < H;
  const pw = tall ? W - 20 : 780;
  const ph = tall ? Math.min(H - 40, 1180) : H - 24;
  const top = (H - ph) / 2;
  const out = [];
  const walk = (o, d) => {
    const dd = Math.max(d, o.depth || 0);
    if (o.type === 'Text' && o.visible && o.text && dd >= 5601 && dd < 7000) {
      const bb = o.getBounds();
      if (bb.x < W / 2 - pw / 2 + 6 || bb.right > W / 2 + pw / 2 - 6 || bb.y < top + 4 || bb.bottom > top + ph - 4) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), y: Math.round(bb.y), b: Math.round(bb.bottom) });
    }
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd));
  };
  s.children.list.forEach((o) => walk(o, 0));
  return out;
}, scene);
/** Texte der Detail-Ansicht, die sich mit dem Knopf „Zurück“ überschneiden. */
const overBack = (scene) => p.evaluate((sc) => {
  const s = window.__game.scene.getScene(sc);
  const back = window.__story.notebookHits.find((h) => h.id === 'zurueck');
  if (!back) return ['kein Zurück'];
  const texts = s.children.list.filter((o) => o.type === 'Text' && o.visible && o.depth === 5602);
  const H = s.scale.height;
  const bh = s.scale.width < H ? 64 : 50;
  return texts.filter((t) => { const bb = t.getBounds(); return bb.bottom > back.y - bh / 2 - 2 && bb.y < back.y + bh / 2; }).map((t) => t.text.slice(0, 30));
}, scene);
/** Schriften über den Bestellkarten (Tiefe 3000), die gerade zu sehen sind. */
const floats = () => g(`return s.children.list.filter((o) => o.type === 'Text' && o.depth === 3000 && o.visible).map((t) => t.text);`);
/**
 * Eine Bestellung mit diesem Gesicht an die Pinnwand und sofort bedienen. Sind die Regale leer gekauft, will sie nichts
 * (gezählt wird trotzdem, das Album hängt nur am Bedienen).
 */
const serve = (face, kind = 'normal') => g(`
  s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); });
  s.orderIn = 99;
  const sh = s.shelves.find((x) => x.items.filter((i) => !i.sour).length >= 1);
  const before = window.__save().album.n[${face}];
  const o = s.addOrder({ slot: 0, kind: '${kind}', counts: [[(sh || s.shelves[0]).product, sh ? 1 : 0]], pay: 10, max: 20, patience: 20, title: 'x', face: 'face_${face}' });
  o.ready = true;
  s.tryServe(o);
  return window.__save().album.n[${face}] - before;
`);
const stock = async () => {
  for (let k = 0; k < 2; k++) {
    await g(`s.deliver();`); await p.waitForTimeout(1600);
    await g(`[...s.items].filter(i => !i.sour && i.st === 'pile' && s.room(i.product) > 0).forEach(i => s.autoPlace(i));`); await p.waitForTimeout(500);
  }
};

const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache', 'open-dorf'];
const shop = (o) => ({ day: 20, stars: 30, seen: 15, taler: 5000, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), friends: {}, wishSeen: true, ...o });
// Seit dem Waren-Album (Idee 4 nach 0.77) zeigt der rote Punkt am Reiter auch neue Waren und Gegner. Hier sind darum schon alle
// Waren entdeckt und angeschaut: Der Punkt kommt dann nur vom Album der Kundschaft. (Waren und Gegner prüft tests/funde.mjs.)
const ALLE_WAREN = await p.evaluate(() => (window.__funde ? (window.__funde.ALLE_IDS || window.__funde.ALBUM_WAREN.map((x) => x.id)) : []));
const FUNDE = { waren: ALLE_WAREN, warenSeen: ALLE_WAREN, gegner: [], gegnerSeen: [] };
/** Stand nach dem Hofladen, im Dorfladen, wie vor 0.61 (ohne Album der Kundschaft). */
const oldSave = () => ({
  funde: FUNDE,
  v: 3, mode: 'dorf', shops: { hof: shop({}) }, stadt: 50000, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 5, sahneSpent: 0, perks: {},
  erfolge: [], tutDone: true, won: false, marktOpen: true, hubSeen: true, music: 0, sound: 0, lang: L, ...shop({ stars: 12, day: 6 }),
  city: { built: { kuhweide: 1, wachhaus: 1 }, lots: Array.from({ length: 38 }, (_, i) => ['kuhweide', 'wachhaus'][i] ?? null), goals: [true], feste: [], kampf: { seen: true } },
  story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1', 'k2'], handover: 99 },
});
const toGame = async (url = URL0) => {
  await waitFor(() => p.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key !== 'Cursor' && s.scene.key !== 'Boot')), 20000);
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
  await p.waitForTimeout(1500);
  const shift = { de: '^Schicht starten$', en: '^Start shift$', es: '^Empezar turno$', ru: '^Начать смену$' }[L];
  const o = await waitFor(() => btn('Game', shift), 6000);
  check(!!o, 'Knopf „Schicht starten“');
  if (o) await tap(o, 800);
  await g(`s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99;`);
};

// ---------- 1. Alter Stand: leeres Album ----------
await seed(oldSave());
let a = await album();
check(a && a.n.length === 12 && a.n.every((n) => n === 0) && a.seen.every((n) => n === 0), 'Stand vor 0.61: leeres Album', a);
await toGame();
check((await active()).includes('Game'), 'Spieltag läuft', await active());
await p.evaluate(() => window.__album.notebook(window.__game.scene.getScene('Game')));
await p.waitForTimeout(700);
let h = await hits();
check(['tab0', 'tab1', 'tab2'].every((id) => h.some((x) => x.id === id)), 'Notizbuch: drei Reiter', h.map((x) => x.id).filter((x) => x.startsWith('tab')));
check(!h.some((x) => x.id === 'albumpunkt'), 'leeres Album: kein roter Punkt');
await tap(await hit('tab2'), 700);
h = await hits();
check(h.filter((x) => x.id.startsWith('kunde:')).length === 12, 'Reiter „Kundschaft“: zwölf Karten', h.length);
let texts = await g(`return s.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601).map((t) => t.text);`);
check(texts.filter((t) => t === '???').length === 12, 'alle zwölf noch unbekannt (???)', texts.filter((t) => t === '???').length);
check(texts.includes(await st('{0} von {1} im Album · {2} von {3} Herzen', 0, 12, 0, 36)), 'Zeile „0 von 12 im Album“');
await shot('leer');
await tap(await hit('kunde:7'), 700);
texts = await g(`return s.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601).map((t) => t.text);`);
check(texts.includes('???') && texts.includes(await st('Noch nicht kennengelernt')) && texts.includes(await st('Ab {0} Besuchen', 40)), 'Unbekannte Karte groß: ???, gesperrte Abschnitte', texts);
await tap(await hit('zurueck'), 600);
await tap(await hit('fertig'), 700);

// ---------- 2. Spieltag: Besuche zählen ----------
await stock();
let d = await serve(7);
check(d === 1, 'Opa Gustav bedient: ein Besuch mehr', d);
const gustav = await st('Opa Gustav');
const neuImAlbum = await st('Neu im Album: {0}', gustav);
// Text und Lage zusammen lesen, vor dem Bild: Die Schrift verschwindet schneller, als ein voller Rechner ein Bild macht.
let f = await g(`return s.children.list.filter((o) => o.type === 'Text' && o.depth === 3000 && o.visible).map((t) => { const halb = t.displayWidth / 2; return { text: t.text, links: t.x - halb, rechts: s.scale.width - t.x - halb }; });`);
check(f.some((t) => t.text === neuImAlbum), 'Schrift „Neu im Album: Opa Gustav“', f);
check(f.some((t) => t.text === neuImAlbum && t.links >= 0 && t.rechts >= 0), 'Schrift ragt nicht aus dem Bild', f);
await p.waitForTimeout(150);
await shot('neu_im_album');
await p.waitForTimeout(2100);
d = await serve(7);
f = await floats();
check(d === 1 && !f.some((t) => t.includes(gustav)), 'zweiter Besuch: keine Schrift', f);
for (let k = 0; k < 7; k++) { const r = await serve(7); if (r === 'leer') { await stock(); await serve(7); } }
a = await album();
check(a.n[7] === 9, 'neun Besuche von Opa Gustav', a.n[7]);
d = await serve(7);
if (d === 'leer') { await stock(); d = await serve(7); }
f = await floats();
check(a.n[7] + d === 10 && f.includes(await st('{0}: neues Herz im Album ♥', gustav)), 'zehnter Besuch: Schrift „neues Herz“', f);
// Stammkundschaft zählt auf ihrem Gesicht
const hanneBefore = (await album()).n[1];
d = await serve(1, 'stamm');
if (d === 'leer') { await stock(); d = await serve(1, 'stamm'); }
check(d === 1 && (await album()).n[1] === hanneBefore + 1, 'Stammkundschaft (Hanne) zählt im Album', d);
// Noch ein paar Gesichter für die Bilder
for (const face of [0, 2, 3, 4, 5, 9, 11]) { const r = await serve(face); if (r === 'leer') { await stock(); await serve(face); } }
await p.evaluate(() => { const a = window.__save().album; for (let i = 0; i < 39; i++) window.__album.visit(a, 11); });
a = await album();
check(a.n.filter((n) => n > 0).length === 9 && a.n[11] >= 40, 'neun bekannt, Juna mit drei Herzen', a.n);
await p.waitForTimeout(1200);

// ---------- 3. Notizbuch im Laden ----------
await p.evaluate(() => window.__album.notebook(window.__game.scene.getScene('Game')));
await p.waitForTimeout(700);
h = await hits();
check(h.some((x) => x.id === 'albumpunkt'), 'roter Punkt am Reiter „Kundschaft“');
await shot('punkt');
await tap(await hit('tab2'), 700);
texts = await g(`return s.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601).map((t) => t.text);`);
const neu = await st('Neu!');
check(texts.filter((t) => t === neu).length === 9, 'neun Karten mit „Neu!“', texts.filter((t) => t === neu).length);
check(texts.includes(gustav) && texts.filter((t) => t === '???').length === 3, 'Opa Gustav mit Namen, drei noch unbekannt');
check(texts.includes(await st('{0} von {1} im Album · {2} von {3} Herzen', 9, 12, a.n.reduce((s, n) => s + [1, 10, 40].filter((x) => n >= x).length, 0), 36)), 'Zeile mit Album und Herzen');
let out = await outsideBook('Game');
check(out.length === 0, 'Album: kein Text ragt hinaus', out);
await shot('album');
check(!(await hits()).some((x) => x.id === 'albumpunkt'), 'Punkt weg, sobald das Album offen ist');
a = await stored();
check(a.album.seen[7] === 2 && a.album.seen[11] === 3, 'gesehene Herzen gespeichert', a.album.seen);
// Opa Gustav groß
await tap(await hit('kunde:7'), 700);
texts = await g(`return s.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601).map((t) => t.text);`);
const about = await p.evaluate(() => window.__album.KUNDEN[7]);
check(texts.includes(await st(about.about)) && texts.includes(await st(about.quote)), 'Opa Gustav: Steckbrief und Lieblingsspruch', texts);
check(!texts.includes(await st(about.secret)) && texts.includes(await st('Ab {0} Besuchen', 40)), 'Geheimnis noch gesperrt (ab 40 Besuchen)');
out = await outsideBook('Game');
check(out.length === 0, 'Opa Gustav: kein Text ragt hinaus', out);
let ob = await overBack('Game');
check(ob.length === 0, 'Opa Gustav: kein Text unter „Zurück“', ob);
await shot('gustav');
await tap(await hit('zurueck'), 600);
// Juna mit allen Herzen: alle drei Abschnitte offen
await tap(await hit('kunde:11'), 700);
texts = await g(`return s.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601).map((t) => t.text);`);
const juna = await p.evaluate(() => window.__album.KUNDEN[11]);
const allH = await st('Alle Herzen gesammelt!');
check(texts.includes(await st(juna.secret)) && texts.some((t) => t.includes(allH)), 'Juna: Geheimnis offen, alle Herzen gesammelt', texts);
check(texts.some((t) => t.includes(String(a.album.n[11]))), 'Juna: Zahl der Besuche');
out = await outsideBook('Game');
ob = await overBack('Game');
check(out.length === 0 && ob.length === 0, 'Juna: alles passt ins Notizbuch', [out, ob]);
await shot('juna');
await tap(await hit('zurueck'), 600);
await tap(await hit('fertig'), 700);
const miss = await p.evaluate(() => [...window.__i18n.missing]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);

// ---------- 4. Neu laden ----------
const before = await album();
await p.goto(URL0);
await p.waitForTimeout(1600);
const after = await album();
check(JSON.stringify(after.n) === JSON.stringify(before.n), 'nach dem Neuladen ist das Album gleich', [before.n, after.n]);

// ---------- 5. Die Stammkundin ist immer Rosa ----------
await seed({ ...oldSave(), mode: 'hof', shops: {}, miles: [], ...shop({ stars: 18, day: 12, seen: 9, streak: 1, regular: { id: 'vollmilch', n: 2 } }), album: { n: Array(12).fill(1), seen: Array(12).fill(1) } });
await toGame();
await stock();
await g(`s.stammIn = 99; s.vorIn = Infinity; s.visitAt = Infinity; s.crate = null;`);
/** Eine gewöhnliche Bestellung, deren Wurf auf Rosas Gesicht fällt. Gibt das Gesicht auf der Karte zurück. */
const wurfRosa = () => g(`
  const zInt = s.zInt; s.zInt = (a, b) => (a === 0 && b === 11 ? 2 : zInt.call(s, a, b));
  const leer = s.orders.indexOf(null); s.spawnOrder(); delete s.zInt; s.orderIn = 99;
  const o = s.orders[leer]; const f = o.face; s.closeOrder(o, 0); return f;
`);
const vorher = []; for (let i = 0; i < 6; i++) vorher.push(await wurfRosa());
check(!vorher.includes('face_2') && new Set(vorher).size > 3, 'solange Rosa noch kommt, trägt niemand sonst ihr Gesicht', vorher);
const rosa = async (serie) => {
  // Der Satz vom letzten Mal schwebt noch einen Augenblick.
  await p.waitForFunction(() => !window.__game.scene.getScene('Game').children.list.some((o) => o.type === 'Text' && o.depth === 3000), null, { timeout: 15000, polling: 50 });
  await g(`s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99; window.__save().streak = ${serie}; s.stammIn = 0.01;`);
  await p.waitForFunction(() => window.__game.scene.getScene('Game').orders.some((o) => o?.kind === 'stamm'), null, { timeout: 15000, polling: 30 });
  return g(`const o = s.orders.find((o) => o?.kind === 'stamm'); const t = o.box.list.filter((x) => x.type === 'Text');
    return { face: o.face, title: o.title, k: t[0].scaleX, n: o.needs[0].n, x: o.box.x, y: o.box.y, sagt: s.children.list.filter((x) => x.type === 'Text' && x.depth === 3000).map((x) => x.text) };`);
};
const RT = { neu: { de: 'Stammkundin Rosa', en: 'Regular: Rosa', es: 'Clienta fiel: Rosa', ru: 'Постоянная: Роза' }[L], tag: { de: 'Rosa · Tag ', en: 'Rosa · day ', es: 'Rosa · día ', ru: 'Роза · день ' }[L], gruss: { de: 'Wie immer, Rosa!', en: 'The usual, Rosa!', es: '¡Lo de siempre, Rosa!', ru: 'Как всегда, Роза!' }[L] };
let r = await rosa(0);
check(r.face === 'face_2' && r.title === RT.neu && r.n === 2 && r.k >= 0.8 && !r.sagt.includes(RT.gruss), 'erster Tag: Stammkundin Rosa stellt sich vor', r);
await shot('rosa1');
check((await wurfRosa()) !== 'face_2', 'solange sie an der Pinnwand steht, sieht niemand aus wie sie');
r = await rosa(1);
check(r.face === 'face_2' && r.title === `${RT.tag}2` && r.sagt.includes(RT.gruss), 'erstes Wiedersehen: „Wie immer, Rosa!“', r);
await p.waitForTimeout(300); await shot('rosa2');
r = await rosa(2);
check(r.title === `${RT.tag}3` && !r.sagt.filter((x) => x === RT.gruss).length, 'danach nur noch der Tag', r);
// Der Wurf fürs Gesicht wird trotzdem verbraucht: Sonst liefe die Tages-Challenge anders weiter.
const wuerfe = await g(`s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); }); let n = 0; const alt = s.rnd; s.rnd = () => { n++; return 0.5; }; s.spawnOrder('stamm'); delete s.rnd; return n;`);
check(wuerfe === 2, 'Rosa verbraucht so viele Würfe wie vorher', wuerfe);
const rosaVor = (await album()).n[2];
await g(`const o = s.orders.find((o) => o?.kind === 'stamm'); const sh = s.stockOf(o.needs[0].product); if (sh.items.length < 2) o.needs.forEach((x) => { x.n = sh.items.length; }); o.ready = true; s.running = true; s.tryServe(o);`);
check((await album()).n[2] === rosaVor + 1, 'ihr Besuch zählt im Album');
check((await wurfRosa()) === 'face_2', 'danach kauft Rosa auch einmal gewöhnlich ein');
const fehlt = await p.evaluate(() => [...window.__i18n.missing]);
check(fehlt.length === 0, 'Rosa: keine fehlenden Übersetzungen', fehlt);

// ---------- 6. Mit ?titel keine Schrift ----------
await seed(oldSave(), `${URL0}?titel`);
await toGame();
await stock();
d = await serve(6);
f = await floats();
const bruno = await st('Neu im Album: {0}', await st('Bruno'));
check(d === 1 && !f.includes(bruno), 'mit ?titel: Besuch zählt, keine Schrift', f);

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
