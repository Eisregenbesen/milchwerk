// Sammeln (seit 0.99): Tagesgeschenk, Puzzle mit Jackis Fotos, Lohn für volle Album-Blätter.
// 1. Mit `?titel` gibt es nichts davon. Am ersten Tag im Laden auch nicht.
// 2. Vor der Stadt: Über den Zettel im Titelbild zur Tafel mit sieben Kärtchen, Taler statt Kisten.
// 3. Alter Stand mit vollen Alben: auf der Karte genau eine Tafel für alle, der Lohn ist da schon im Spielstand.
// 4. Karte: über den Zettel „Heute“ ein Kärtchen aufmachen (sofort gespeichert, die Kasse zählt nach), am selben Tag kein zweites, am nächsten
//    Tag und nach einer Pause das nächste, am siebten eine Deko.
// 5. Puzzle: Teile liegen sofort im Spielstand, fliegen dann, ein Tipp überspringt, Foto fertig mit Deko, Goldrahmen mit Talern.
// 6. Notizbuch: Seite „Fotos“ mit rotem Punkt, Wand und Detail. 7. Die Post der Kundschaft auf dem Zettel.
// 8. Ein Ladentag bringt ein Teil (Zeile auf dem Bon). 9. „Weniger Bewegung“, Drehen, Neuladen.
// Den Zettel selbst (Zeilen, Haken, Knopf) prüft `tests/zettel.mjs`.
// Alle Texte passen in ihre Tafel und sind groß genug. Die Uhr steht auf Montag, 11.01.2027, 10 Uhr in Berlin (kein Fest).
//   node tests/sammeln.mjs <port|land|handy> <de|en|es|ru> [a|b]     a: Teile 1 bis 5, b: Teile 6 bis 9, ohne Angabe beides.
// Bilder nach /tmp/t (Pz<p|l|h>_<sprache>_*.png). Endet mit „ALLES OK“.
import { nachFeier, ganzerBon } from './_feier.mjs';
import { zettel } from './_zettel.mjs';
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de', teil = 'ab'] = process.argv.slice(2);
const [VW, VH] = { port: [720, 1280], land: [1280, 720], handy: [360, 780] }[fmt];
const tall = VW < VH;
const tag = `Pz${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const NOW = Date.UTC(2027, 0, 11, 9);
const HEUTE = Math.floor(Date.UTC(2027, 0, 11) / 86400000);
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin' });
await ctx.addInitScript((at) => {
  const Real = Date;
  const off = at - Real.now();
  const now = () => Real.now() + off + (window.__shiftDays || 0) * 86400000;
  class Shifted extends Real { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }
  window.Date = Shifted;
}, NOW);
const p = await ctx.newPage();
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

// ---------- Spielstände ----------
const shop = (o) => ({ day: 12, stars: 30, seen: 15, taler: 900, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: NOW, friends: {}, wishSeen: true, ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'khelfer', 'wache', 'open-dorf'], notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, zahl: { tage: 30 }, lastAt: NOW - 60000, ...shop({}), ...o });
const town = (o = {}) => v3({
  stadt: 5000, mode: 'dorf', shops: { hof: shop({}) }, miles: ['hof-sterne', 'dorf-sterne'], ...shop({ stars: 40 }),
  city: { goals: [true, true, false, false, false, false, false], built: { bauernhaus: 4, wachhaus: 1, kuhweide: 1, baeckerei: 1 }, kampf: { best: 12, stage: 13, seen: true } }, ...o,
});
/** Alle Löhne für volle Blätter sind schon da: Dann bleibt die Karte beim Laden still. */
const ALLE = ['kunden', 'herzen', ...['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof', 'stadt'].map((x) => `waren-${x}`), 'gegner-dieb', 'gegner-boss', 'gegner-tag', 'tiere-stadt', 'tiere-laden', 'geschenke'];
const sm = (o = {}) => ({ blatt: ALLE, stand: { tage: 30, auftrag: 0, daily: 0 }, heute: HEUTE, ...o });

// ---------- Helfer ----------
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { if (!o) { check(false, 'nichts zum Antippen da'); return; } const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const waitFor = async (fn, ms = 6000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(120); } return v; };
const ready = async () => {
  await p.waitForFunction(() => !!window.__game && window.__game.scene.scenes.length > 3 && ['Map', 'Menu'].some((k) => window.__game.scene.isActive(k)), null, { timeout: 30000 });
  await p.waitForTimeout(900);
};
const load = async (s, query = '') => {
  await p.goto(URL0 + query);
  // Das Spiel auf der alten Seite darf den neuen Stand nicht mehr überschreiben, bevor sie weg ist.
  await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(URL0 + query);
  await ready();
};
const live = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const zustand = (w) => p.evaluate((w) => JSON.parse(JSON.stringify(w === 'hub' && window.__heute.wocheState.open ? window.__heute.wocheState : window.__sammeln[w])), w);
/** Das Kärtchen des Tages liegt auf der Tafel „Tagesgeschenk“, mit der Stadt auf der Wochenkarte (seit 0.99.54). */
const ort = () => p.evaluate(() => (window.__heute.wocheState.open ? 'woche' : 'hub'));
const hub = () => zustand('hub'), puz = () => zustand('puzzle'), bl = () => zustand('blaetter');
const hit = async (w, id) => (await zustand(w)).hits.find((h) => h.id === id);
const sat = (de, ...a) => p.evaluate(([de, a]) => window.__sammeln.sat(de, ...a), [de, a]);
const karte = () => p.evaluate(() => { const m = window.__game.scene.getScene('Map'); return m.card ? m.card.id : null; });
const Z = zettel(p);
/** Texte der offenen Tafel, die über ihren Rand ragen, und solche, die kleiner als `min` Spielpunkte sind. */
const lage = (w, min = tall ? 17 : 14) => p.evaluate(([w, min]) => {
  const r = (w === 'hub' && window.__heute.wocheState.open ? window.__heute.wocheState : window.__sammeln[w]).rahmen;
  const out = [], klein = [];
  const walk = (o, d, k) => {
    const dd = Math.max(d, o.depth || 0);
    if (o.type === 'Text' && o.visible && o.text && dd >= 5001 && dd < 5900) {
      const bb = o.getBounds();
      if (bb.bottom > r.y && (bb.x < r.x + 6 || bb.right > r.x + r.w - 6 || bb.bottom > r.y + r.h - 4)) out.push([o.text.slice(0, 30), Math.round(bb.x), Math.round(bb.right), Math.round(bb.bottom)]);
      const gr = parseFloat(o.style.fontSize) * o.scaleX * k;
      if (gr < min) klein.push([o.text.slice(0, 40), Math.round(gr * 10) / 10]);
    }
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd, k * o.scaleX));
  };
  window.__game.scene.getScenes(true).filter((s) => s.scene.key !== 'Cursor').forEach((s) => s.children.list.forEach((o) => walk(o, 0, 1)));
  return { out, klein };
}, [w, min]);
const passt = async (w, was) => { const l = await lage(w); check(l.out.length === 0 && l.klein.length === 0, `Texte passen und sind groß genug: ${was}`, l); };
/** Über den Zettel zum Kärtchen des Tages. */
const oeffne = async () => {
  await Z.los('geschenk');
  if (!(await waitFor(async () => (await hub()).open, 2500))) check(false, 'Der Zettel führt zum Tagesgeschenk', await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); return { card: m.card && m.card.id, busy: m.busy, building: !!m.building, blasen: window.__story.bubbles().length, szenen: window.__game.scene.getScenes(true).map((s) => s.scene.key) }; }));
};
const zurueck = async () => { await tap(await hit('hub', 'fertig'), 700); };
/** Tagesgeschenk zu, dahinter liegt wieder der Zettel: auch der. */
const zu = async () => { await zurueck(); await Z.zu(); };

let h, k, a, z, q, v0, v1;
if (teil.includes('a')) {
// ---------- 1. Ohne Geschichte und am ersten Tag ----------
console.log('== Aus ==');
await load(town(), '?titel');
check((await Z.knopf()) === null && !(await p.evaluate(() => window.__sammeln.sammelDa())), 'Mit ?titel gibt es keinen Knopf und kein Tagesgeschenk');
await load(v3({ day: 1, stars: 0, zahl: { tage: 0 }, tutDone: false, started: false }));
check((await Z.knopf()) === null && !(await p.evaluate(() => window.__sammeln.sammelDa())), 'Vor dem ersten Ladentag auch nicht');

// ---------- 2. Vor der Stadt ----------
console.log('== Titelbild ==');
await load(v3({ day: 5, stars: 9, zahl: { tage: 4 } }));
k = await Z.knopf();
check(!!k && k.scene === 'Menu' && k.zahl > 0, 'Knopf im Titelbild, mit Zahl', k);
await shot('01_titelbild');
h = await Z.auf();
check(h.open && h.hits.some((x) => x.id === 'los:geschenk') && h.hits.some((x) => x.id === 'puzzle') && !h.hits.some((x) => x.id === 'woche'), 'Auf dem Zettel stehen Tagesgeschenk und Puzzle, noch ohne Wochenkarte', h.hits);
await oeffne();
h = await hub();
check(h.open && h.hits.some((x) => x.id === 'karte') && !h.hits.some((x) => x.id === 'puzzle'), 'Die Tafel hat ein freies Kärtchen', h);
await passt('hub', 'Tafel im Titelbild');
v0 = await live();
await tap(await hit('hub', 'karte'), 100);
v1 = await live();
check(v1.stadt === v0.stadt + 60 && v1.sammeln.karte === 1 && v1.sammeln.tag === HEUTE, 'Erstes Kärtchen: 60 Taler sofort in der Kasse', { stadt: v1.stadt, s: v1.sammeln });
await p.waitForTimeout(1400);
await zurueck();
check(!(await hub()).open && (await Z.stand()).open && !(await Z.hit('los:geschenk')), 'Zurück auf dem Zettel, das Tagesgeschenk ist abgehakt');
await Z.zu();
check(!(await Z.stand()).open, 'Zettel zu');

// ---------- 3. Volle Blätter nachträglich ----------
console.log('== Volle Blätter ==');
const FU = await p.evaluate(() => ({ w: window.__funde.ALLE_IDS || window.__funde.ALBUM_WAREN.map((x) => x.id), g: window.__funde.GEGNER.map((x) => x.id) }));
await load(town({ album: { n: Array(12).fill(1), seen: Array(12).fill(1) }, funde: { waren: FU.w, warenSeen: FU.w, gegner: FU.g, gegnerSeen: FU.g } }));
await waitFor(async () => (await bl()).open);
let bv = await bl();
check(bv.open && bv.ids.length === 12, 'Alter Stand mit vollen Alben: eine Tafel für alle zwölf Blätter', bv.ids);
v1 = await stored();
check(v1.sammeln.blatt.length === 12 && v1.city.built.bossstatue === 1 && v1.city.built.marktkarren === 1, 'Der Lohn steht schon im Spielstand', { b: v1.sammeln.blatt, c: v1.city.built });
await p.waitForTimeout(700);
await tap({ x: (await p.evaluate(() => window.__game.scale.width)) / 2, y: bv.rahmen.y + 40 }, 900);
check((await bl()).open, 'Ein Tipp zeigt alles auf einmal, die Tafel bleibt offen');
await passt('blaetter', 'viele volle Blätter');
await shot('02_blaetter');
check((await karte()) === 'jacki', 'Die Karte steht so lange still');
await tap(await hit('blaetter', 'fertig'), 1200);
check(!(await bl()).open && (await karte()) === null, 'Zu, die Karte ist frei');
await p.evaluate(() => window.__game.scene.getScene('Map').scene.restart()); await ready(); await p.waitForTimeout(1200);
check(!(await bl()).open, 'Sie kommt kein zweites Mal');
const kleider = await p.evaluate(() => window.__sammeln.BLAETTER.filter((x) => x.schmuck).map((x) => x.id));
check(kleider.includes('waren-dorf') && (await live()).sammeln.blatt.includes('waren-dorf'), 'Die Bäckermütze gehört Jacki');
// Eins allein
await load(town({ sammeln: sm({ blatt: ALLE.filter((x) => x !== 'kunden') }), album: { n: Array(12).fill(1), seen: Array(12).fill(1) } }));
await waitFor(async () => (await bl()).open);
await p.waitForTimeout(1400);
bv = await bl();
check(bv.open && bv.ids.join() === 'kunden' && bv.texts.includes(await sat('Blatt voll!')), 'Ein einzelnes Blatt', bv);
await passt('blaetter', 'ein volles Blatt');
await shot('03_blatt');
await tap(await hit('blaetter', 'fertig'), 700);

// ---------- 4. Tagesgeschenk auf der Karte ----------
console.log('== Tagesgeschenk ==');
await load(town({ sammeln: sm() }));
check(!(await bl()).open && !(await Z.stand()).open && !!(await Z.knopf()), 'Karte: keine Tafel von selbst, der Knopf ist da');
await shot('04_karte');
h = await Z.auf();
check(['los:geschenk', 'puzzle'].every((x) => h.hits.some((y) => y.id === x)) && !h.hits.some((y) => y.id === 'woche') && h.zeilen[0].bild === 'woche', 'Kärtchen und Wochenkarte sind eine Zeile, darunter das Puzzle', h.hits);
await oeffne();
check((await ort()) === 'woche', 'Mit der Stadt liegen die Kärtchen auf der Wochenkarte');
await passt('hub', 'Tafel auf der Karte');
await shot('05_tagesgeschenk');
// Zweimal schnell hintereinander getippt: Es geht trotzdem nur ein Kärtchen auf.
const oeffneKarte = async () => { const a = await live(); const o = await hit('hub', 'karte'); await tap(o, 60); await tap(o, 40); const z = await stored(); await p.waitForTimeout(1300); return [a, z]; };
[a, z] = await oeffneKarte();
const taler1 = z.stadt - a.stadt;
check(taler1 >= 60 && taler1 % 60 === 0 && z.sammeln.karte === 1, 'Kärtchen 1: Taler sofort im gespeicherten Stand', { taler1, s: z.sammeln });
check(!(await hit('hub', 'karte')), 'Heute gibt es kein zweites');
await shot('06_kaertchen');
await zu();
check((await karte()) === null, 'Die Karte ist wieder frei');
await oeffne();
check(!(await hit('hub', 'karte')) && (await hub()).texts.includes(await sat('Morgen darfst du das nächste Kärtchen aufmachen.')), 'Noch einmal öffnen: morgen wieder');
await passt('hub', 'Tafel ohne freies Kärtchen');
await zu();
await p.evaluate(() => { window.__shiftDays = 1; });
await oeffne();
[a, z] = await oeffneKarte();
const kisten = (c) => Object.values(c.crates ?? {}).flat(3).reduce((n, x) => n + (typeof x === 'number' ? x : typeof x === 'object' && x ? Object.values(x).reduce((m, y) => m + (Number(y) || 0), 0) : 0), 0);
check(z.sammeln.karte === 2 && z.sammeln.tag === HEUTE + 1 && JSON.stringify(z.city) !== JSON.stringify(a.city) && kisten(z.city) >= kisten(a.city), 'Am nächsten Tag: Kärtchen 2 mit Kisten', { a: a.city.crates, z: z.city.crates });
await zu();
await p.evaluate(() => { window.__shiftDays = 9; });
await oeffne();
[a, z] = await oeffneKarte();
check(z.sammeln.karte === 3, 'Eine Woche ausgelassen: Es geht mit Kärtchen 3 weiter', z.sammeln);
await zu();
// Das siebte
await load(town({ sammeln: sm({ karte: 6 }) }));
await oeffne();
[a, z] = await oeffneKarte();
check(z.city.built.wetterkuh === 1 && z.sammeln.karte === 0 && z.sammeln.runde === 1, 'Kärtchen 7: die Wetterkuh gehört der Stadt', { b: z.city.built, s: z.sammeln });
await passt('hub', 'siebtes Kärtchen');
await shot('07_siebtes');
await zu();
check(await p.evaluate(() => window.__save().city.town.stock.some((x) => x.id === 'wetterkuh')), 'Sie wartet in der Bau-Leiste');

// ---------- 5. Puzzle ----------
console.log('== Puzzle ==');
await load(town({ sammeln: sm({ tag: HEUTE, karte: 3, bild: 'schneekuh', block: 1, teile: { schneekuh: 9 }, gelegt: { schneekuh: 4 } }) }));
h = await Z.auf();
check(h.hits.some((x) => x.id === 'los:puzzle'), 'Auf dem Zettel warten neue Teile', h.hits);
await Z.los('puzzle', 500);
q = await puz();
check(q.open && q.id === 'schneekuh' && q.laeuft, 'Puzzle offen, neue Teile fliegen', q);
check((await stored()).sammeln.gelegt.schneekuh === 9, 'Gelegt ist schon gespeichert');
await shot('08_puzzle_flug');
await tap({ x: q.rahmen.x + q.rahmen.w / 2, y: q.rahmen.y + 20 }, 500);
await tap(await hit('puzzle', 'foto'), 500);
q = await puz();
check(q.open && !q.laeuft && q.liegt === 9 && !q.fertig, 'Ein Tipp überspringt den Flug, alle neun Teile liegen', q);
await passt('puzzle', 'Puzzle');
await shot('09_puzzle');
await tap(await hit('puzzle', 'fertig'), 900);
h = await Z.stand();
check(!(await puz()).open && h.open && !h.hits.some((x) => x.id === 'los:puzzle') && h.texts.includes('9 / 16'), 'Zurück auf dem Zettel, dort liegen 9 von 16', h.texts);
await Z.zu();
check((await karte()) === null, 'Karte frei');
// Ansehen, ohne dass etwas Neues da ist
await Z.los('puzzle');
q = await puz();
check(q.open && !q.laeuft && q.liegt === 9, 'Ohne neue Teile zeigt die Tafel nur den Stand');
await tap(await hit('puzzle', 'fertig'), 700); await Z.zu();
// Fertig: Foto und Deko, dahinter noch ein altes Foto mit Goldrahmen
await load(town({ sammeln: sm({ tag: HEUTE, karte: 3, bild: 'schneekuh', block: 1, teile: { schneekuh: 16, picknick: 32 }, gelegt: { schneekuh: 13, picknick: 30 }, gold: ['picknick'], gesehen: ['picknick'] }) }));
await Z.los('puzzle', 300);
v1 = await stored();
check(v1.city.built.schneekuh === 1 && v1.sammeln.gelegt.schneekuh === 16, 'Foto fertig: Deko ist sofort im Spielstand', v1.city.built);
await waitFor(async () => (await puz()).fertig);
await p.waitForTimeout(1500);
q = await puz();
check(q.fertig && q.texts.includes(await sat('Foto fertig!')), 'Foto fertig!', q.texts);
await passt('puzzle', 'fertiges Foto');
await shot('10_foto_fertig');
v0 = await stored();
await tap(await hit('puzzle', 'fertig'), 300);
q = await puz();
check(q.open && q.id === 'picknick', 'Danach kommt das nächste Foto mit wartenden Teilen', q);
v1 = await stored();
check(v1.stadt - v0.stadt >= 500, 'Goldrahmen: Taler sofort in der Kasse', v1.stadt - v0.stadt);
await waitFor(async () => (await puz()).fertig);
await p.waitForTimeout(1800);
check((await puz()).texts.includes(await sat('Goldener Rahmen!')), 'Goldener Rahmen!');
await passt('puzzle', 'Goldrahmen');
await shot('11_goldrahmen');
await tap(await hit('puzzle', 'fertig'), 900);
await Z.zu();
}

if (teil.includes('b')) {
// ---------- 6. Notizbuch ----------
console.log('== Notizbuch ==');
await load(town({ sammeln: sm({ tag: HEUTE, karte: 3, bild: 'schneekuh', block: 1, teile: { schneekuh: 16, picknick: 32, regen: 6 }, gelegt: { schneekuh: 16, picknick: 32, regen: 6 }, gold: ['picknick'], gesehen: ['picknick'] }) }));
const nb = () => p.evaluate(() => window.__story.notebookHits.map((x) => ({ ...x })));
const nbHit = async (id) => (await nb()).find((x) => x.id === id);
const outsideBook = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Map');
  const W = s.scale.width, H = s.scale.height, tall = W < H;
  const pw = tall ? W - 20 : 780, ph = tall ? Math.min(H - 40, 1180) : H - 24, top = (H - ph) / 2, out = [];
  const walk = (o, d) => {
    const dd = Math.max(d, o.depth || 0);
    if (o.type === 'Text' && o.visible && o.text && dd >= 5601 && dd < 7000) { const bb = o.getBounds(); if (bb.x < W / 2 - pw / 2 + 6 || bb.right > W / 2 + pw / 2 - 6 || bb.y < top + 4 || bb.bottom > top + ph - 4) out.push([o.text.slice(0, 30), Math.round(bb.x), Math.round(bb.right), Math.round(bb.y), Math.round(bb.bottom)]); }
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd));
  };
  s.children.list.forEach((o) => walk(o, 0));
  return out;
});
const buch = async (v) => { await p.evaluate((v) => window.__album.notebook(window.__game.scene.getScene('Map'), v), v); await p.waitForTimeout(700); };
check((await p.evaluate(() => window.__sammeln.fotosNeu())).join() === 'schneekuh,gold:picknick', 'Zwei neue Fotos im Notizbuch');
await buch({});
check((await nb()).some((x) => x.id === 'albumpunkt'), 'Roter Punkt am Reiter „Sammlung“');
await tap(await nbHit('tab2'), 700);
await tap(await nbHit('seite:fotos'), 900);
check((await nb()).filter((x) => x.id.startsWith('foto:')).length === 8, 'Die Wand mit acht Plätzen');
check((await outsideBook()).length === 0, 'Kein Text ragt heraus (Wand)', await outsideBook());
await shot('12_wand');
await tap(await nbHit('foto:schneekuh'), 900);
check((await nb()).some((x) => x.id === 'fotobild') && (await outsideBook()).length === 0, 'Das Foto groß, kein Text ragt heraus', await outsideBook());
await shot('13_foto');
await tap(await nbHit('zurueck'), 700);
await tap(await nbHit('foto:drachen'), 700);
check(!(await nb()).some((x) => x.id === 'fertig' && x.y < 0), 'Ein Foto, das noch fehlt, lässt sich antippen');
check((await p.evaluate(() => window.__sammeln.fotosNeu())).length === 0, 'Angeschaut: nichts mehr neu');
const zur = await nbHit('zurueck'); if (zur) await tap(zur, 700);
await tap(await nbHit('seite:kundschaft'), 800);
check((await outsideBook()).length === 0, 'Kein Text ragt heraus (Kundschaft mit Lohn-Zeile)', await outsideBook());
await shot('14_kundschaft');
await tap(await nbHit('fertig'), 700);

// ---------- 7. Post der Kundschaft ----------
console.log('== Post ==');
await load(town({ sammeln: sm({ tag: HEUTE, karte: 3 }), album: { n: [0, 4, 0, 0, 0, 0, 0, 12, 0, 0, 0, 45], seen: [0, 1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 3] } }));
// Jacki sagt die Post an: Hier „Später“, danach liegt sie auf dem Zettel.
const blase = await waitFor(() => p.evaluate(() => { const x = window.__story.bubbles()[0]; return x ? x.buttonAt(1) : null; }), 5000);
check(!!blase, 'Jacki sagt die Post an wie bisher');
if (blase) await tap(blase, 800);
h = await Z.auf();
check(h.hits.some((x) => x.id === 'los:post'), 'Die Post wartet auch auf dem Zettel', h.hits);
await shot('15_mit_post');
await Z.los('post', 1500);
check((await p.evaluate(() => window.__post.state.letter)) !== '' && !(await Z.stand()).open, 'Der Brief ist offen');
await shot('16_brief');
await tap(await p.evaluate(() => window.__post.hits.find((x) => x.id === 'schoen')), 900);
h = await Z.stand();
check(h.open && !h.hits.some((x) => x.id === 'los:post'), 'Danach wieder der Zettel, ohne Post', h.hits);
await Z.zu();

// ---------- 8. Ein Ladentag ----------
console.log('== Ladentag ==');
await load(town({ sammeln: sm({ tag: HEUTE, bild: 'schneekuh', block: 1, teile: { schneekuh: 5 }, gelegt: { schneekuh: 5 } }) }));
await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game'); });
await p.waitForTimeout(1500);
for (let i = 0; i < 6; i++) {
  const at = await p.evaluate(() => { const c = window.__game.scene.getScene('Game').children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; });
  if (!at) break;
  await tap(at, 400);
}
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.stats.served = 8; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap((x) => x.items)).forEach((i) => { i.sour = false; }); s.timeLeft = 0.05; });
await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 30000 }).catch(() => check(false, 'Der Laden kommt nicht'));
await nachFeier(p);
v1 = await stored();
check(v1.sammeln.teile.schneekuh === 6, 'Ein Ladentag: ein Puzzleteil', v1.sammeln);
const PT = await sat('Puzzleteile');
const imLaden = (t) => p.evaluate((t) => { let da = false; const walk = (o) => { if (o.type === 'Text' && o.text === t) da = true; if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene('Shop').children.list.forEach(walk); return da; }, t);
check(await waitFor(() => imLaden(`${PT}: +1`), 12000), 'Ein Schild sagt es an');
await shot('17_schild');
check((await ganzerBon(p)).includes(PT), 'Der ganze Bon hat die Zeile „Puzzleteile“', await ganzerBon(p));
await shot('18_bon');

// ---------- 9. Weniger Bewegung, Drehen, Neuladen ----------
console.log('== Ruhe, Drehen, Neuladen ==');
await load(town({ calm: true, sammeln: sm({ bild: 'schneekuh', block: 1, teile: { schneekuh: 16 }, gelegt: { schneekuh: 12 } }) }));
await oeffne();
await tap(await hit('hub', 'karte'), 500);
check((await hub()).open && !(await hit('hub', 'karte')) && (await live()).sammeln.karte === 1, 'Ruhig: Kärtchen ist sofort offen');
await zurueck();
await Z.los('puzzle', 600);
await waitFor(async () => (await puz()).fertig);
q = await puz();
check(q.open && q.fertig && !q.laeuft && q.liegt === 16, 'Ruhig: Das Foto ist ohne Flug fertig', q);
await shot('19_ruhig');
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1800);
check(errs.length === 0, 'Gedreht mit offener Tafel: kein Fehler', errs.slice(0, 2));
if ((await puz()).open) await tap(await hit('puzzle', 'fertig'), 800);
await Z.zu();
check((await karte()) === null, 'Nach dem Drehen ist die Karte frei', await karte());
await oeffne();
check((await hub()).open, 'Gedreht: Der Zettel führt zum Tagesgeschenk');
{ const l = await lage('hub', 14); check(l.out.length === 0 && l.klein.length === 0, 'Gedreht: Texte passen', l); }
await zu();
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1500);
v0 = await stored();
await p.reload(); await ready();
v1 = await live();
check(JSON.stringify(v1.sammeln) === JSON.stringify(v0.sammeln) && v1.city.built.schneekuh === 1, 'Neu geladen: alles ist noch da', v1.sammeln);
}

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}\n${fails.join('\n')}` : 'ALLES OK');
