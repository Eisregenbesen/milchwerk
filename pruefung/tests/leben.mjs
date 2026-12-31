// Leben auf der Karte (Ideen 1 und 2, seit 0.81), im Browser:
// 1. Kundschaft: Wer im Album bekannt ist (und nur wer), spaziert durch die Stadt. Manche Wünsche der Bewohner haben einen Namen
//    (Name vorn in der Blase, eigene Figur am Auftragsbrett). Ein Tipp auf die Person sagt den Wunsch („Jan wünscht sich 3 Brot.
//    Er hat es eilig.“), ohne Wunsch ihren Lieblingsspruch (ab dem zweiten Herz) oder sie winkt. Ohne Wunsch nur im nahen Zoom.
// 2. Tiere ziehen ein: Deko aufstellen, das passende Tier zieht ein (Ansage oben), läuft nur im nahen Zoom neben seiner Deko
//    herum; die Eule sitzt auf der Laterne. Ein Tipp: Name und Laut in einer Blase, die ins Bild passt.
// 3. Tierbuch (Seite „Tiere“ der Sammlung): Karten mit Schatten und Hinweis, „Neu!“, Details, Läden, Namen aussuchen. Kein Text
//    ragt aus dem Notizbuch.
// 4. Laden: Tier auf der Fensterbank. Ohne Namen öffnet ein Tipp die Liste, die Schicht steht so lange still; mit Namen sagt es
//    hallo. Drehen mit offener Liste geht gut.
// 5. Alter Spielstand ohne `leben`: Tiere, deren Deko schon steht, ziehen ein und werden angesagt. `?titel` kennt das alles nicht.
// 6. Kein Fehler, keine fehlende Übersetzung.
//   node tests/leben.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Le<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Le${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
await p.goto(URL0);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
/** Wartet, bis kein Schild über der Stelle liegt (Schilder gehen beim Tippen vor), und gibt sie zurück. */
const unbedeckt = async (wo) => {
  let o;
  for (let i = 0; i < 40; i++) {
    o = await wo();
    const zu = await p.evaluate(`${M}.tags.filter((t) => { const k = t.box.scale; return t.hit && t.box.visible && t.box.alpha >= 0.5 && Math.abs(${o.x} - t.box.x - (t.hit.ox ?? 0) * k) <= t.hit.w * k / 2 && Math.abs(${o.y} - t.box.y - t.hit.oy * k) <= t.hit.h * k / 2; }).map((t) => t.kind + ' ' + t.id)`);
    if (!zu.length) return o;
    if (i === 39) console.log('liegt unter', zu);
    await p.waitForTimeout(250);
  }
  return o;
};
const seed = (s, url = URL0) => laden(p, KEY, s, { url, ms: 1400 });
const waitFor = async (fn, ms = 5000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const lt = (de, ...a) => p.evaluate(([de, a]) => window.__leben.lt(de, ...a), [de, a]);
const st = (de, ...a) => p.evaluate(([de, a]) => window.__album.st(de, ...a), [de, a]);
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const leben = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save().leben)));
const M = `window.__game.scene.getScene('Map')`;
const G = `window.__game.scene.getScene('Game')`;
const probe = () => p.evaluate(`${M}.lebenProbe()`);
const hits = () => p.evaluate(() => window.__story.notebookHits.map((h) => ({ ...h })));
const hit = async (id) => (await hits()).find((h) => h.id === id);
const toMap = async (zu = true) => {
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Map'));
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5), 15000);
  await p.waitForTimeout(900);
  if (zu) await p.evaluate(`${M}.closeCard?.(false)`);
};
/** Texte (fest am Bildschirm, nicht die mitwandernden der Karte), die aus dem Bild ragen. */
const outside = (scene, minDepth = 0) => p.evaluate(([sc, md]) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const out = [];
  const walk = (o, d) => { if (!o.visible) return; const dd = Math.max(d, o.depth || 0); if (o.type === 'Text' && o.text && o.alpha > 0.2 && dd >= md && dd < 7000) { const bb = o.getBounds(); if (bb.x < 2 || bb.right > W - 2 || bb.y < 0 || bb.bottom > H) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), y: Math.round(bb.y), b: Math.round(bb.bottom) }); } if (o.type === 'Container') o.list.forEach((c) => walk(c, dd)); };
  s.children.list.forEach((o) => walk(o, 0));
  return out;
}, [scene, minDepth]);
/** Texte des Notizbuchs (Tiefe 5601 bis 5699), die über seinen Rand ragen. */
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
    if (o.type === 'Text' && o.visible && o.text && dd >= 5601 && dd < 5700) {
      const bb = o.getBounds();
      if (bb.x < W / 2 - pw / 2 + 6 || bb.right > W / 2 + pw / 2 - 6 || bb.y < top + 4 || bb.bottom > top + ph - 4) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), y: Math.round(bb.y), b: Math.round(bb.bottom) });
    }
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd));
  };
  s.children.list.forEach((o) => walk(o, 0));
  return out;
}, scene);
/** Stellt eine Deko aus der Bau-Leiste auf das erste freie Feld (wie ein Tipp im Bau-Modus). */
const place = (id) => p.evaluate(`(() => { const m = ${M}; const l = window.__town.layout; const i = l.stock.findIndex((x) => x.id === '${id}'); if (i < 0) return null; m.pick = { kind: 'buy', id: '${id}' }; const f = m.probeBuild().free; m.pick = null; if (!f) return null; l.stock.splice(i, 1); l.placed.push({ uid: l.uid++, id: '${id}', c: f.c, r: f.r, level: 1 }); m.layoutChanged(); return f; })()`);
const look = (wx, wy, z) => p.evaluate(`(() => { const m = ${M}; m.vel = { x: 0, y: 0 }; m.setView(${wx}, ${wy}, ${z}); })()`).then(() => p.waitForTimeout(350));

const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const story = { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: ['grundlagen'], cards: [], handover: 99 };
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const DEKO = { gartenzaun: 1, sitzbank: 1, baum: 5, laterne: 1, beet: 1 };
const city = {
  goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, wachhaus: 1, ...DEKO },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'bauernhaus', 'wachhaus'],
  made: { kuhweide: 10, baeckerei: 10 }, stock: { rohmilch: 20, brot: 30 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  wishes: [{ id: 1, kind: 'bewohner', items: { brot: 3 } }, { id: 2, kind: 'bewohner', items: { rohmilch: 2, brot: 1 } }, { id: 3, kind: 'bewohner', items: { brot: 1 } }], wishId: 4,
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {},
};
// Bekannt: alle außer Rosa (2), Opa Gustav (7) und Max (9). Hanne hat zwei Herzen (Spruch), Jan drei.
const ALBUM = { n: [3, 12, 0, 5, 41, 2, 1, 0, 11, 0, 1, 1], seen: [1, 2, 0, 1, 3, 1, 1, 0, 2, 0, 1, 1] };
// Heute kommt keine Post: Seit 0.79 sagt Jacki im ruhigen Moment sonst „Post für dich!“, und ihre Blase läge über den Leuten und Tieren.
const heute = (() => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); })();
const POST_AUS = { got: [], tag: heute, sill: [], seen: 0, picked: false };
const base = { v: 3, mode: 'markt', shops: { hof: shop({ taler: 3000 }), dorf: shop({ upgrades: {}, taler: 4000 }) }, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: L, ...shop({ taler: 9000, day: 4 }), story, city, album: ALBUM, post: POST_AUS };

// ---------- 1. Kundschaft in der Stadt ----------
await seed(base);
await toMap();
let pr = await probe();
check(pr.on && pr.tiere.length === 0, 'Leben ist an, noch keine Tiere', { on: pr.on, n: pr.tiere.length });
const faces = pr.kunden.map((k) => k.face).sort((a, b) => a - b);
check(JSON.stringify(faces) === '[0,1,3,4,5,6,8,10,11]', 'genau die bekannten Leute aus dem Album spazieren durch die Stadt', faces);
check(pr.kunden.every((k) => new RegExp(`^kunde${k.face}_[0-2]_\\d+$`).test(k.key)), 'mit eigenen Figuren', pr.kunden.map((k) => k.key));
const wer = (await leben()).wer;
const named = pr.kunden.filter((k) => k.wish !== null);
check(named.length >= 1 && named.every((k) => wer[String(k.wish)] === k.face), 'manche Wünsche hat jemand aus dem Album (fest gespeichert)', { wer, named: named.map((k) => [k.face, k.wish]) });
// Wünsche mit Namen: Name vorn in der Blase
const names = await p.evaluate(() => window.__album.KUNDEN.map((k) => window.__album.st(k.name)));
const bubbles = await p.evaluate(`${M}.followers.map((t) => ({ id: t.id, texts: (function tief(o) { return o.type === 'Text' ? [o.text] : (o.list ?? []).flatMap(tief); })(t.box) }))`);
for (const k of named) {
  const bb = bubbles.find((x) => x.id === String(k.wish));
  check(!!bb && bb.texts.includes(names[k.face]), `Blase des Wunschs ${k.wish} beginnt mit ${names[k.face]}`, bb);
}
// Ansicht Viertel: Leute mit Wunsch zu sehen, ohne Wunsch nicht
// Zwischen Weitblick und nahem Zoom (quer ist die Viertel-Ansicht schon fast nah, darum fester Zoom 0,65)
await p.evaluate(`(() => { const m = ${M}; const w = m.walkers.find((x) => x.kunde !== undefined && x.wish !== null); m.setView(w.fx, w.fy - 30, 0.65); })()`);
await p.waitForTimeout(400);
pr = await probe();
check(pr.kunden.filter((k) => k.wish !== null).every((k) => k.alpha > 0.5) && pr.kunden.filter((k) => k.wish === null).every((k) => k.alpha < 0.05), 'Viertel-Ansicht: nur wer einen Wunsch hat, ist zu sehen', pr.kunden.map((k) => [k.face, k.wish, k.alpha]));
// Tipp auf die Person mit Wunsch (echter Tipp ins Bild). Wer wartet, steht nie unter dem Schild eines Markts.
const k0 = named[0];
await p.evaluate(`(() => { const m = ${M}; const w = m.walkers.find((x) => x.kunde === ${k0.face}); m.setView(w.fx, w.fy - 40, 1.2); })()`);
await p.waitForTimeout(400);
// Wer gerade vorbeiläuft, steht nicht im Weg (sonst trifft der Tipp womöglich die Person davor)
await p.evaluate(`${M}.walkers.forEach((w) => { if (w.kunde !== ${k0.face}) w.o.setAlpha(0); })`);
let kp = (await probe()).kunden.find((k) => k.face === k0.face);
// Wer geht, ist bis zum Tipp einen Schritt weiter, wenn der Rechner langsam ist: bis zu vier Versuche, jedes Mal an der neuen Stelle.
let say = null;
for (let versuch = 0; versuch < 4 && !say; versuch++) {
  await tap(await unbedeckt(async () => { kp = (await probe()).kunden.find((k) => k.face === k0.face); return { x: kp.x, y: kp.y - 14 }; }), 350);
  say = await waitFor(async () => (await probe()).say, 1200);
}
const wish = await p.evaluate(`window.__town.city.city.wishes.find((w) => w.id === ${k0.wish})`);
const goods = await p.evaluate((items) => Object.entries(items).map(([g, q]) => `${q} ${window.__city.goodName ? window.__city.goodName(g) : g}`), wish.items);
const flavor = await p.evaluate((f) => window.__leben.lt(['Für seine Kekse im Café.', 'Aber bitte ganz frisch!', 'Für das Café Rosa.', 'Schön ordentlich gepackt, bitte.', 'Er hat es eilig.', 'Am liebsten gleich noch mehr!', 'Nach der Tuba-Probe hat er Hunger.', 'Er hat extra seine Fliege gerade gerückt.', 'Sie will es malen.', 'Er übt schon mal das Einsortieren.', 'Sie steckt dir eine Blume an.', 'Sie strickt so lange.'][f]), k0.face);
const wantStart = (await lt('{0} wünscht sich {1}.', names[k0.face], '§')).split('§')[0];
check(!!say && say.startsWith(wantStart) && say.endsWith(flavor), `Tipp auf ${names[k0.face]}: sagt den Wunsch und einen Satz dazu`, { say, wantStart, flavor, goods });
const box = await p.evaluate(`(() => { const b = ${M}.leben.sayBox.box.getBounds(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; })()`);
check(box.x >= 0 && box.r <= VP.width && box.y >= 0 && box.b <= VP.height, 'die Blase passt ins Bild', box);
if (L === 'de') {
  const jan = await p.evaluate(() => window.__leben.lt('{0} wünscht sich {1}.', 'Jan', '3 Brot') + ' ' + window.__leben.lt('Er hat es eilig.'));
  check(jan === 'Jan wünscht sich 3 Brot. Er hat es eilig.', 'Satz wie im Plan', jan);
}
await shot('1_wunsch');
// Am Auftragsbrett: die eigene Figur
await p.evaluate(`(() => { const m = ${M}; if (m.leben.sayBox) m.leben.sayBox.until = 0; m.openHub('wuensche', false); })()`);
await p.waitForTimeout(500);
const rows = await p.evaluate(`${M}.children.list.flatMap((o) => o.list ? o.list : [o]).flatMap((o) => o.list ? o.list : [o]).filter((o) => o.type === 'Image' && /^(kunde|ped|gast)\\d+_/.test(o.frame.name)).map((o) => o.frame.name.split('_')[0])`);
check(named.every((k) => rows.includes(`kunde${k.face}`)), 'Auftragsbrett „Wünsche“: Wünsche mit Namen zeigen die eigene Figur', rows);
await shot('2_brett');
await p.evaluate(`${M}.closeCard?.(false)`);
await p.waitForTimeout(300);
// Ohne Wunsch: Spruch ab dem zweiten Herz, sonst Winken
const free = (await probe()).kunden.filter((k) => k.wish === null).map((k) => k.face);
const hanne = free.includes(1) ? 1 : free.find((f) => ALBUM.n[f] >= 10);
const one = free.find((f) => ALBUM.n[f] > 0 && ALBUM.n[f] < 10);
if (hanne !== undefined) {
  const t = await p.evaluate(`${M}.kundeTalk(${hanne})`);
  const quote = await p.evaluate((f) => window.__album.st(window.__album.KUNDEN[f].quote), hanne);
  check(t.includes(quote) && t.startsWith(names[hanne]), `${names[hanne]} (zwei Herzen) sagt ihren Lieblingsspruch`, t);
}
if (one !== undefined) {
  const t = await p.evaluate(`${M}.kundeTalk(${one})`);
  check(t === (await lt('{0} winkt dir zu.', names[one])), `${names[one]} (ein Herz) winkt`, t);
}

// ---------- 2. Tiere ziehen ein ----------
let f = await place('gartenzaun');
check(!!f, 'Gartenzaun aufgestellt', f);
// Seit 0.99.43 kommt die Ansage erst, wenn die Karte Ruhe hat: nach den Schildern für Erfolge (bis zu drei, und jedes wartet neun Sekunden
// auf das Schild „wartet auf einen Platz“ an derselben Stelle).
await waitFor(async () => (await probe()).news, 75000);
let lb = await leben();
check(lb.da.igel === 1, 'der Igel zieht ein', lb.da);
pr = await probe();
const igelName = await lt('Igel Pieks');
check(pr.news === `${await lt('Neu in der Stadt: {0}', igelName)}\n${await lt('Schau ins Tierbuch im Notizbuch.')}`, 'oben wird er angesagt', pr.news);
check((await stored()).leben?.da?.igel === 1, 'gespeichert');
const news = await p.evaluate(`(() => { const b = ${M}.children.list.find((o) => o.name === 'lebenNews'); if (!b) return null; const r = b.getBounds(); return { x: r.x, y: r.y, r: r.right, b: r.bottom }; })()`);
check(!!news && news.x >= 0 && news.r <= VP.width && news.y >= 0, 'die Ansage passt ins Bild', news);
await shot('3_ansage');
let ig = (await probe()).tiere.find((t) => t.id === 'igel');
// Nur im nahen Zoom
await look(ig.wx, ig.wy - 20, 0.65);
ig = (await probe()).tiere.find((t) => t.id === 'igel');
check(ig.alpha < 0.05, 'Viertel-Ansicht: Tiere sind nicht zu sehen', ig.alpha);
await look(ig.wx, ig.wy - 20, 1.2);
ig = (await probe()).tiere.find((t) => t.id === 'igel');
check(ig.alpha > 0.95 && ig.x > 0 && ig.x < VP.width && ig.y > 0 && ig.y < VP.height, 'naher Zoom: der Igel ist zu sehen, bei seinem Zaun', ig);
const fence = await p.evaluate(`(() => { const p = window.__town.layout.placed.find((x) => x.id === 'gartenzaun'); return { c: p.c, r: p.r }; })()`);
check(Math.abs(ig.wx - (fence.c + 0.5) * 96) < 90 && Math.abs(ig.wy - (fence.r + 0.5) * 96) < 90, 'er bleibt in der Nähe seiner Deko', { ig, fence });
// Er bewegt sich (läuft oder blinzelt)
const keys = new Set();
for (let k = 0; k < 20; k++) { keys.add((await probe()).tiere.find((t) => t.id === 'igel').key); await p.waitForTimeout(160); }
await p.evaluate(`(() => { const b = ${M}.leben.beasts.find((x) => x.tier.id === 'igel'); b.wait = 0; b.tx = b.x + 20; })()`);
const x0 = (await probe()).tiere.find((t) => t.id === 'igel').wx;
await p.waitForTimeout(1200);
const x1 = (await probe()).tiere.find((t) => t.id === 'igel').wx;
check(Math.abs(x1 - x0) > 3, 'er läuft herum', { x0, x1 });
// Echter Tipp auf den Igel. Ist die Rohmilch inzwischen fertig, hängt ihre Blase vor ihm und bekäme den Tipp: Die Weide fängt neu an.
await p.evaluate(`(() => { window.__save().city.made.kuhweide = 0; ${M}.goodsTick(); })()`);
await tap(await unbedeckt(async () => { ig = (await probe()).tiere.find((t) => t.id === 'igel'); return { x: ig.x, y: ig.y - 10 }; }), 30);
const hop = await p.evaluate(`(() => { const b = ${M}.leben.beasts.find((x) => x.tier.id === 'igel'); return { hop: b.hop, y: b.img.y }; })()`);
check(hop.hop > 0 || hop.y < 0, 'er hüpft', hop);
await p.waitForTimeout(250);
say = (await probe()).say;
check(say === `${igelName}\n${await lt('Schnüff, schnüff!')}`, 'Tipp auf den Igel: Name und Laut', say);
const box2 = await p.evaluate(`(() => { const b = ${M}.leben.sayBox.box.getBounds(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; })()`);
check(box2.x >= 0 && box2.r <= VP.width && box2.y >= 0 && box2.b <= VP.height, 'die Blase passt ins Bild', box2);
await shot('4_igel');
// Mehr Deko: Hund (Bank), Eule (Laterne), Bienen (Beet), Fuchs erst beim fünften Baum
for (const id of ['sitzbank', 'laterne', 'beet']) await place(id);
for (let k = 0; k < 4; k++) await place('baum');
lb = await leben();
check(lb.da.hund && lb.da.eule && lb.da.bienen && !lb.da.fuchs, 'Hund, Eule und Bienen ziehen ein, der Fuchs noch nicht (4 Bäume)', lb.da);
await place('baum');
lb = await leben();
check(!!lb.da.fuchs, 'beim fünften Baum kommt der Fuchs', lb.da);
pr = await probe();
check(pr.tiere.filter((t) => t.id === 'bienen').length === 3, 'drei Bienen', pr.tiere.filter((t) => t.id === 'bienen').length);
const eule = pr.tiere.find((t) => t.id === 'eule');
check(eule.lift > 40, 'die Eule sitzt oben auf der Laterne', eule);
await look(eule.wx, eule.wy - 50, 1.2);
await shot('5_eule');
const bz = (await probe()).tiere.find((t) => t.id === 'bienen');
await look(bz.wx, bz.wy - 20, 1.2);
await shot('6_bienen');
// Kein Text ragt aus dem Bild (fest stehende Leiste, Blasen)
// Bildspeicher: Tiere und Leute aus dem Album kosten zusammen nur wenig (die Karte darf höchstens 147 MB haben, kartenbild.mjs)
const mem = await p.evaluate(() => { let sum = 0; const list = window.__game.textures.list; for (const k in list) { if (!/^(tier_|sill_|tierbuch_|town_kunde)/.test(k)) continue; const src = list[k].source[0]; if (src && src.width) sum += src.width * src.height * 4; } return +(sum / 1048576).toFixed(2); });
check(mem < 3, `Bildspeicher für Tiere und Kundschaft: ${mem} MB`, mem);
// Blasen und Ansagen (Tiefe ab 55) passen ins Bild; Schilder der Karte wandern mit ihr und dürfen am Rand stehen.
// Die Blase des Igels ist oben schon geprüft. Sie hängt an ihm und ist mit ihm aus dem Bild geschwenkt: erst weiter, wenn er ausgeredet hat.
await waitFor(async () => !(await probe()).say, 20000);
check(!(await outside('Map', 55)).length, 'auf der Karte: Blasen passen ins Bild', await outside('Map', 55));

// ---------- 3. Tierbuch ----------
await p.evaluate(`window.__album.notebook(${M}, { tab: 2 })`);
await p.waitForTimeout(500);
let h = await hit('seite:tiere');
check(!!h, 'Seitenwahl hat „Tiere“');
const dot = await p.evaluate(() => window.__sammlung.SEITEN.find((x) => x.id === 'tiere').fresh());
check(dot, 'roter Punkt: Neues im Tierbuch');
await tap(h, 500);
const ids = ['igel', 'eichhoernchen', 'hund', 'esel', 'bienen', 'falter', 'froesche', 'schafe', 'pfau', 'fuchs', 'eule', 'hase'];
const hs = await hits();
check(ids.every((id) => hs.some((x) => x.id === `tiere:${id}`)), 'zwölf Karten der Stadt', hs.map((x) => x.id));
check(!(await outsideBook('Map')).length, 'Tierbuch: kein Text ragt hinaus', await outsideBook('Map'));
const neu = await st('Neu!');
const texts = await p.evaluate(`${M}.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601 && o.visible).map((o) => o.text)`);
check(texts.includes(igelName) && texts.filter((t) => t === '???').length === 7, 'eingezogene mit Namen, die anderen als ???', texts.filter((t) => t === '???').length);
check(texts.includes(await lt('Mag Spielplätze.')), 'Schatten mit Hinweis, welche Deko anlockt');
check(texts.filter((t) => t === neu).length === 5, '„Neu!“ an den fünf neuen Tieren', texts.filter((t) => t === neu).length);
await shot('7_tierbuch');
check((await leben()).seen.length === 5, 'angeschaut: alles gilt als gesehen', (await leben()).seen);
// Detail eines eingezogenen Tiers
await tap(await hit('tiere:fuchs'), 500);
let dt = await p.evaluate(`${M}.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601 && o.visible).map((o) => o.text)`);
check(dt.includes(await lt('Fuchs Fridolin')) && dt.includes(await lt('Schleicht zwischen den Bäumen herum. Er ist schlau, aber sehr höflich.')), 'Detail Fuchs: Name und Satz', dt);
check(!(await outsideBook('Map')).length, 'Detail: kein Text ragt hinaus', await outsideBook('Map'));
await shot('8_fuchs');
await tap(await hit('zurueck'), 400);
// Detail eines fehlenden Tiers mit Zähler
await tap(await hit('tiere:esel'), 500);
dt = await p.evaluate(`${M}.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601 && o.visible).map((o) => o.text)`);
check(dt.includes('???') && dt.includes(await lt('Noch nicht eingezogen')) && dt.includes(await lt('Auf der Karte: {0} von {1}', 0, 6)), 'Detail Esel: Schatten, Hinweis, 0 von 6 Wegen', dt);
await tap(await hit('zurueck'), 400);
// Läden
await tap(await hit('tiere-gruppe:1'), 500);
const lh = await hits();
check(['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'].every((id) => lh.some((x) => x.id === `tiere:laden-${id}`)), 'sieben Läden', lh.map((x) => x.id));
dt = await p.evaluate(`${M}.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601 && o.visible).map((o) => o.text)`);
check(dt.filter((t) => t === '???').length === 4, 'Hof, Dorf und Supermarkt mit Tier, vier noch als ???', dt.filter((t) => t === '???').length);
check(!(await outsideBook('Map')).length, 'Läden: kein Text ragt hinaus', await outsideBook('Map'));
await shot('9_laeden');
await tap(await hit('tiere:laden-hof'), 500);
await tap(await hit('tiere-name'), 500);
check(await p.evaluate(() => window.__leben.pickerOpen()), 'Namen aussuchen: Liste geht auf');
check(!(await outside('Map', 5650)).length, 'Liste: Text passt ins Bild', await outside('Map', 5650));
await shot('10_liste');
const n3 = await p.evaluate(`(() => { const o = ${M}.children.list.find((x) => x.name === 'name-3'); const b = o.getBounds(); return { x: b.centerX, y: b.centerY }; })()`);
await tap(n3, 500);
lb = await leben();
check(lb.namen.hof === 3 && !(await p.evaluate(() => window.__leben.pickerOpen())), 'Name gewählt (ohne Tastatur), Liste zu', lb.namen);
dt = await p.evaluate(`${M}.children.list.filter((o) => o.type === 'Text' && o.depth >= 5601 && o.visible).map((o) => o.text)`);
const nm3 = await p.evaluate(() => window.__leben.nameIn(3, window.__save().lang));
check(dt.includes(nm3), `das Tierbuch zeigt den Namen ${nm3}`, dt);
await tap(await hit('zurueck'), 400);
await tap(await hit('fertig'), 400);

// ---------- 4. Laden: Tier auf der Fensterbank ----------
await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').sys.settings.status === 5), 15000);
await p.waitForTimeout(1500);
// Tafel vor der Schicht wegtippen (sie kann mehrere Seiten haben), dann warten, bis die Schicht läuft
for (let k = 0; k < 6; k++) {
  const c = await p.evaluate(`(() => { const c = ${G}.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
  if (!c) break;
  await tap(c, 500);
}
await waitFor(() => p.evaluate(`${G}.running`), 8000);
const sill = () => p.evaluate(`(() => { const s = ${G}.sill; if (!s) return null; const b = s.img.getBounds(); return { x: b.centerX, y: b.centerY, key: s.img.texture.key, said: s.said, r: b.right, t: b.y }; })()`);
let sl = await sill();
check(!!sl && /^sill_hamster_[012]$/.test(sl.key), 'Supermarkt: ein Hamster sitzt auf der Fensterbank', sl);
// Platz auf der Fensterbank: nicht auf den Pflanzen, nicht über dem Lieferwagen; andere Dinge dort (Geschenke, Name `geschenk`) haben Vorrang.
const sillFree = () => p.evaluate(`(() => { const g = ${G}; const a = g.sill.img.getBounds(); const ov = (b) => a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom; const hit = g.children.list.filter((o) => (o.name === 'pflanze' || o.name === 'geschenk') && ov(o.getBounds())).map((o) => o.name); return { hit, left: Math.round(a.x), cx: Math.round(g.sill.img.x), van: 20 + 236 }; })()`);
let sf = await sillFree();
check(!sf.hit.length && sf.left >= sf.van - 2, 'Tier sitzt frei neben den Pflanzen', sf);
await p.evaluate(`(() => { const g = ${G}; const tall = g.scale.height > g.scale.width; const n = g.children.list.filter((o) => o.name === 'pflanze').length; const w = tall ? 680 : 540; const step = tall ? 76 : 68; const right = n ? 20 + w - 50 - (n - 1) * step - step * 0.72 : 20 + w - 46; for (let i = 0; i < 2; i++) g.add.image(right - i * (tall ? 58 : 48), (tall ? 98 : 66) + 152 + 1, '__WHITE').setOrigin(0.5, 1).setDisplaySize(tall ? 60 : 50, 50).setTint(0xe0b070).setName('geschenk'); g.sill.img.destroy(); g.buildSill(); })()`);
sf = await sillFree();
check(!sf.hit.length || sf.cx === sf.van + 28, 'mit zwei Geschenken auf der Fensterbank: Tier sitzt links davon (oder ganz links davor, wenn kein Platz ist)', sf);
await p.evaluate(`${G}.children.list.filter((o) => o.name === 'geschenk').forEach((o) => o.destroy())`);
sl = await sill();
check(await p.evaluate(`${G}.running`), 'die Schicht läuft');
await tap(sl, 500);
check(await p.evaluate(() => window.__leben.pickerOpen()) && !(await p.evaluate(`${G}.running`)) && (await p.evaluate(`${G}.paused`)), 'ohne Namen: Tipp öffnet die Liste, die Schicht steht still');
const t0 = await p.evaluate(`${G}.timeLeft`);
await p.waitForTimeout(1200);
check((await p.evaluate(`${G}.timeLeft`)) === t0, 'die Uhr steht', { t0 });
check(!(await outside('Game', 5000)).length, 'Liste im Laden: Text passt ins Bild', await outside('Game', 5000));
await shot('11_laden_liste');
const n5 = await p.evaluate(`(() => { const o = ${G}.children.list.find((x) => x.name === 'name-5'); const b = o.getBounds(); return { x: b.centerX, y: b.centerY }; })()`);
await tap(n5, 400);
lb = await leben();
sl = await sill();
const nm5 = await p.evaluate(() => window.__leben.nameIn(5, window.__save().lang));
check(lb.namen.markt === 5 && (await p.evaluate(`${G}.running`)), 'Name gewählt, die Schicht läuft weiter', lb.namen);
check(sl.said === `${nm5}: ${await lt('Piep!')}`, 'und der Hamster sagt hallo', sl.said);
await shot('12_hallo');
await p.waitForTimeout(2800);
await tap(sl, 300);
check((await sill()).said === `${nm5}: ${await lt('Piep!')}` && !(await p.evaluate(() => window.__leben.pickerOpen())) && (await p.evaluate(`${G}.running`)), 'mit Namen: ein Tipp sagt nur hallo, die Schicht läuft');
// Drehen mit offener Liste
await p.evaluate(`${G}.sill && (window.__save().leben.namen = {}, ${G}.sill.tap())`);
await p.waitForTimeout(400);
check(await p.evaluate(() => window.__leben.pickerOpen()), 'Liste wieder offen');
await p.setViewportSize(fmt === 'port' ? { width: 1280, height: 720 } : { width: 720, height: 1280 });
await p.waitForTimeout(2500);
check(await p.evaluate(() => window.__game.scene.isActive('Game')) && !!(await sill()), 'nach dem Drehen: Laden mit Tier, ohne Fehler', await sill());
await p.setViewportSize(VP);
await p.waitForTimeout(2500);

// ---------- 5. Alter Spielstand, ?titel ----------
const old = await stored();
delete old.leben;
old.mode = 'markt';
old.post = { got: [], tag: -1, sill: [], seen: 0, picked: false };
await seed(old);
// Jacki kommt gleich nach dem Öffnen: Ihre Blase gilt als offenes Blatt, hier darf also niemand das Blatt schließen.
await toMap(false);
// Wartet Post, meldet sich Jacki zuerst; die Ansage der Tiere wartet, bis die Blase weg ist („Später“).
const mail = await waitFor(() => p.evaluate(() => { const bb = window.__story.bubbles()[0]; return bb ? bb.buttonAt(1) : null; }), 10000);
check(!!mail, 'wartet Post, meldet Jacki sie zuerst (die Ansage der Tiere wartet)', mail);
// Die Ansage käme frühestens nach 1,4 s und fragt dann alle 2,5 s wieder: Erst nach gut zwei Runden der Kartenuhr sagt die Stille etwas.
const uhr = () => p.evaluate(() => window.__game.scene.getScene('Map').time.now);
const seit = await uhr();
await waitFor(async () => (await uhr()) - seit > 5000, 60000);
check((await probe()).news === null, 'solange sie fragt, kommt keine Ansage der Tiere', (await probe()).news);
if (mail) await tap(mail, 600);
await waitFor(async () => (await probe()).news, 75000);
lb = await leben();
check(lb.da.igel && lb.da.hund && lb.da.eule && lb.da.bienen && lb.da.fuchs && Object.keys(lb.da).length === 5, 'alter Stand: die fünf Tiere, deren Deko steht, ziehen gleich ein', lb.da);
pr = await probe();
check(pr.news === `${await lt('{0} Tiere sind in deine Stadt gezogen!', 5)}\n${await lt('Schau ins Tierbuch im Notizbuch.')}`, 'und werden beim Öffnen der Karte angesagt', pr.news);
check(pr.tiere.length === 1 + 1 + 1 + 3 + 1, 'alle auf der Karte', pr.tiere.length);
await shot('13_alt');
await seed(await stored(), URL0 + '?titel');
await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Map'));
await p.waitForTimeout(2500);
pr = await probe();
check(!(await p.evaluate(() => window.__leben.on())) && !pr.on && pr.kunden.length === 0 && pr.tiere.length === 0, '?titel: kein Leben auf der Karte (alte Prüfläufe bleiben gleich)', { on: pr.on, k: pr.kunden.length });

// ---------- 6. Zum Schluss ----------
const miss = await p.evaluate(() => [...window.__i18n.missing]);
check(miss.length === 0, 'Keine fehlenden Übersetzungen', miss);
check((await p.evaluate(() => window.__leben.checkTable())).length === 0, 'Tabelle vollständig');
check((await p.evaluate(() => window.__i18n.checkTable())).length === 0, 'Übersetzungstabellen vollständig');
check(errs.length === 0, 'Keine Fehler im Browser', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
