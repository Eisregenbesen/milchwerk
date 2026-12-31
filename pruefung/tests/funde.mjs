// Waren-Album und Gegner-Album (Idee 4 nach 0.77): zwei Seiten der Sammlung im Notizbuch.
// (Heißt „funde“, weil tests/waren.mjs schon die Waren der Stadt prüft.)
// 1. Alter Stand (vor dem Album) auf der Karte: Was sicher schon gesehen wurde, steht im Album, alles „Neu!“, roter Punkt.
//    Waren-Seite: der erste Laden mit Neuem, neun Kacheln, Zähler, alle sieben Läden und das Blatt der Stadt über Punkte und
//    Pfeile, Schatten mit ???. Eine Ware groß mit Wissenssatz, Blättern, eine unentdeckte, eine Ware der Stadt bekannt und
//    unbekannt. Danach jede der 70 Waren groß: kein Text ragt hinaus.
//    Bauhof: Eine neue Bäckerei bringt Brot ins Album, mit Meldung „Neu im Waren-Album: Brot“.
// 2. Gegner-Seite: Milchdiebe, Bosse, Tagesbosse, Zähler, ein Boss groß, ein unbekannter. Jeder der 17 Gegner groß.
// 3. Spieltag: Die erste Lieferung bringt „Neu im Waren-Album: …“, eine zweite nennt nur, was wirklich neu ist.
//    Im Notizbuch des Ladens: roter Punkt, „Neu!“ an den neuen Waren. Neu laden: das Album bleibt.
// 4. Milchwache: Der erste Kampf bringt „Neu im Gegner-Album: …“, der Tagesboss auch, ein zweiter Kampf gegen denselben nicht.
// 5. Mit `?titel` wird entdeckt, aber es erscheint keine Schrift.
//   node tests/funde.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Fu<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Fu${fmt[0]}_${L}`;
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
const tap = async (o, ms = 450) => { if (!o) { console.log('NOT FOUND (Tipp ins Leere)'); fails.push('Tipp ins Leere'); return; } const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor'));
const seed = (s, url = URL0) => laden(p, KEY, s, { url, ms: 1400 });
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const fd = (de, ...a) => p.evaluate(([de, a]) => window.__funde.fdt(de, ...a), [de, a]);
/** Die Zeile mit dem Stand. Dahinter steht seit dem Sammeln, was das volle Blatt bringt. */
const stand = (tx, zeile) => tx.some((t) => t === zeile || t.startsWith(`${zeile} · `));
const funde = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save().funde)));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const F = (code) => p.evaluate(`(() => { const F = window.__funde; const f = window.__save().funde; ${code} })()`);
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
const ids = async (pre) => (await hits()).filter((h) => h.id.startsWith(pre)).map((h) => h.id.slice(pre.length));
const sceneKey = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).find((k) => k !== 'Cursor'));
const openBook = async (scene, view = {}) => {
  await p.evaluate(([sc, view]) => window.__album.notebook(window.__game.scene.getScene(sc), view), [scene, view]);
  await p.waitForTimeout(700);
};
/** Texte des Notizbuchs (ab Tiefe 5601). */
const bookTexts = (sc) => p.evaluate((sc) => {
  const out = [];
  const walk = (o, d) => {
    const dd = Math.max(d, o.depth || 0);
    if (o.type === 'Text' && o.visible && dd >= 5601 && dd < 7000) out.push(o.text);
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd));
  };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, 0));
  return out;
}, sc);
/**
 * Was im Notizbuch nicht passt: Texte, die über den Rand ragen, die den Knopf „Zurück“ oder die Pfeile zum Blättern berühren,
 * und Texte, die sich überlappen. Gemessen wird der sichtbare Text (mit Maßstab).
 */
const misfits = (sc) => p.evaluate((sc) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const tall = W < H;
  const pw = tall ? W - 20 : 780;
  const ph = tall ? Math.min(H - 40, 1180) : H - 24;
  const top = (H - ph) / 2;
  const out = [];
  const texts = [];
  // Schrift auf Knöpfen (in einem Container) gehört zum Knopf
  const walk = (o, d, box) => {
    const dd = Math.max(d, o.depth || 0);
    if (o.type === 'Text' && o.visible && o.text && dd >= 5601 && dd < 7000) texts.push({ o, dd, box, bb: o.getBounds() });
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd, true));
  };
  s.children.list.forEach((o) => walk(o, 0, false));
  for (const { o, bb } of texts) {
    if (bb.x < W / 2 - pw / 2 + 6 || bb.right > W / 2 + pw / 2 - 6 || bb.y < top + 4 || bb.bottom > top + ph - 4) out.push(['Rand', o.text.slice(0, 30)]);
  }
  // Knöpfe „Zurück“ und Pfeile im Detail: Texte auf der Seite (Tiefe 5602) dürfen sie nicht berühren
  const knobs = window.__story.notebookHits.filter((h) => h.id === 'zurueck' || h.id.startsWith('blaettern:'));
  const side = texts.filter((t) => t.dd === 5602 && !t.box);
  for (const k of knobs) {
    const bw = k.id === 'zurueck' ? 360 : tall ? 64 : 50;
    const bh = k.id === 'zurueck' ? (tall ? 64 : 50) : tall ? 64 : 50;
    for (const t of side) {
      const bb = t.bb;
      if (bb.right > k.x - bw / 2 && bb.x < k.x + bw / 2 && bb.bottom > k.y - bh / 2 && bb.y < k.y + bh / 2) out.push([k.id, t.o.text.slice(0, 30)]);
    }
  }
  // Texte der Seite überlappen sich nicht (2 Pixel Luft für Schrift mit Rand)
  for (let i = 0; i < side.length; i++) for (let j = i + 1; j < side.length; j++) {
    const a = side[i].bb, c = side[j].bb;
    if (a.right - 2 > c.x && c.right - 2 > a.x && a.bottom - 2 > c.y && c.bottom - 2 > a.y) out.push(['Überlappung', side[i].o.text.slice(0, 20), side[j].o.text.slice(0, 20)]);
  }
  return out;
}, sc);

const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache', 'open-dorf'];
const shop = (o) => ({ day: 20, stars: 30, seen: 15, taler: 5000, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 6, newSorts: [], tillAt: Date.now(), friends: {}, wishSeen: true, ...o });
/** Stand nach dem Hofladen, im Dorfladen, mit Wache bis Stufe 23 und besiegtem Tagesboss (Ferdi), wie vor dem Album. */
const oldSave = () => ({
  v: 3, mode: 'dorf', shops: { hof: shop({}) }, stadt: 50000, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 5, sahneSpent: 0, perks: {},
  erfolge: [], tutDone: true, won: false, marktOpen: true, hubSeen: true, music: 0, sound: 0, lang: L, ...shop({ stars: 12, day: 6, level: 3 }),
  // Der Lohn für das volle Blatt „Alle Milchdiebe“ (seit dem Sammeln) ist schon da, sonst käme beim Laden erst seine Tafel.
  sammeln: { blatt: ['gegner-dieb'] },
  city: { built: { kuhweide: 1, wachhaus: 1, bauernhaus: 3 }, lots: Array.from({ length: 38 }, (_, i) => ['kuhweide', 'wachhaus', 'bauernhaus', 'bauernhaus', 'bauernhaus'][i] ?? null), goals: [true], feste: [], kampf: { seen: true, best: 23, stage: 24, daily: { day: '2026-12-13', stage: 20, who: 3, done: true } } },
  story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1', 'k2'], handover: 99 },
});
/** Derselbe Stand mit leerem Album (wie ein Spiel, das schon mit dem Album begann), Wache ganz am Anfang. */
const emptySave = () => {
  const s = oldSave();
  s.funde = { waren: [], warenSeen: [], gegner: [], gegnerSeen: [] };
  s.city.kampf = { seen: true };
  // ohne Kuhweide, sonst stünde die Rohmilch der Stadt schon im Album
  s.city.built = { wachhaus: 1, bauernhaus: 3 };
  s.city.lots = s.city.lots.map((x) => (x === 'kuhweide' ? null : x));
  return s;
};
/** Die acht Blätter: sieben Läden, dann die Stadt. */
const MARKETS = await p.evaluate(() => window.__funde.BLAETTER);
const MAX = await p.evaluate(() => window.__funde.WAREN_MAX);
check(MARKETS.length === 8 && MARKETS[7] === 'stadt' && MAX === 70, 'Acht Blätter, 70 Waren', [MARKETS, MAX]);

// ---------- 1. Alter Stand: Waren-Seite ----------
await seed(oldSave());
await waitFor(() => p.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key !== 'Cursor' && s.scene.key !== 'Boot')), 20000);
const SC = await sceneKey();
const neuWord = await p.evaluate(() => window.__album.st('Neu!'));
let fu = await funde();
const hofW = await F(`return F.warenOf('hof').map((x) => x.id);`);
check(fu.waren.length === 16 && hofW.every((id) => fu.waren.includes(id)) && fu.waren.includes('stadt_rohmilch') && fu.warenSeen.length === 0, 'Alter Stand: alle 9 Waren des Hofladens, 6 des Dorfladens und die Rohmilch der Kuhweide, alles neu', fu.waren);
check(JSON.stringify(fu.gegner) === JSON.stringify(['maus', 'kraehe', 'waschbaer', 'fuchs', 'wespe', 'schimmel', 'boss_wiese', 'boss_wald', 'tag_fuchs']), 'Alter Stand: Gegner bis Stufe 23 und Tagesboss Ferdi', fu.gegner);
await openBook(SC);
check(!!(await hit('albumpunkt')), 'roter Punkt am Reiter der Sammlung');
await tap(await hit('tab2'), 700);
const pages = await ids('seite:');
check(pages.includes('waren') && pages.includes('gegner'), 'Seitenwahl mit „Waren“ und „Gegner“', pages);
await tap(await hit('seite:waren'), 700);
let tiles = await ids('ware:');
check(JSON.stringify(tiles) === JSON.stringify(hofW), 'Waren-Seite öffnet den ersten Laden mit Neuem (Hofladen), neun Kacheln', tiles);
let tx = await bookTexts(SC);
check(tx.filter((t) => t === neuWord).length === 9, 'neunmal „Neu!“', tx.filter((t) => t === neuWord).length);
check(stand(tx, await fd('Entdeckt: {0} von {1}', 16, 70)), 'Zähler „Entdeckt: 16 von 70“');
const hofName = await F(`return F.tr('Hofladen');`);
check(tx.some((t) => t.includes(hofName) && t.includes('9/9')), 'Kopf: Hofladen 9/9', tx.slice(0, 8));
let mis = await misfits(SC);
check(mis.length === 0, 'Waren-Seite: alles passt', mis);
await shot('1hof');
fu = (await stored()).funde;
check(hofW.every((id) => fu.warenSeen.includes(id)) && fu.warenSeen.length === 9, 'Angeschaut und gespeichert: der Hofladen ist nicht mehr neu', fu.warenSeen);
// Alle sieben Läden und die Stadt über die Punkte
check(!!(await hit('markt:stadt')), 'Ein Punkt auch für das Blatt der Stadt');
for (const m of MARKETS) {
  await tap(await hit(`markt:${m}`), 550);
  tiles = await ids('ware:');
  const exp = await F(`return { ids: F.blattIds('${m}'), known: F.warenKnownIn(f, '${m}') };`);
  const n = exp.ids.length;
  tx = await bookTexts(SC);
  mis = await misfits(SC);
  check(JSON.stringify(tiles) === JSON.stringify(exp.ids) && tx.filter((t) => t === '???').length === n - exp.known && tx.some((t) => t.includes(`${exp.known}/${n}`)) && mis.length === 0, `Blatt ${m}: ${n} Kacheln, ${n - exp.known} Schatten, alles passt`, [tiles.length, mis]);
  if (m === 'dorf') await shot('2dorf');
  if (m === 'bahnhof') await shot('3bahnhof');
}
tx = await bookTexts(SC);
const stadtHead = `${await fd('Waren der Stadt')}  1/7`;
check(tx.some((t) => t.includes(stadtHead)) && tx.filter((t) => t === neuWord).length === 1, 'Blatt der Stadt: Kopf „Waren der Stadt 1/7“, die Rohmilch ist neu', tx.slice(0, 10));
await shot('3stadt');
// Pfeil weiter vom letzten Blatt: wieder der Hofladen
await tap(await hit('blaettern:weiter'), 550);
check(JSON.stringify(await ids('ware:')) === JSON.stringify(hofW), 'Pfeil weiter nach der Stadt: wieder der Hofladen');
await tap(await hit('blaettern:zurueck'), 550);
check((await ids('ware:'))[0] === 'stadt_rohmilch', 'Pfeil zurück: die Stadt');
// Eine Ware der Stadt groß, bekannt und unbekannt
await tap(await hit('ware:stadt_rohmilch'), 700);
tx = await bookTexts(SC);
const sw = await F(`return { name: F.goodName('rohmilch'), wo: F.tr('Stadt') + ' · ' + F.ct('Kuhweide'), wissen: F.fdt(F.WISSEN.stadt_rohmilch), brot: F.fdt('Baue in der Stadt: {0}', F.ct('Bäckerei')) };`);
check(tx.includes(sw.name) && tx.includes(sw.wo) && tx.includes(sw.wissen) && !tx.some((t) => /\d+.*\d+/.test(t) && t !== sw.wissen), 'Ware der Stadt groß: Name, Stadt und Betrieb, Wissenssatz, keine Haltbarkeit', tx);
mis = await misfits(SC);
check(mis.length === 0, 'Ware der Stadt groß: alles passt', mis);
await shot('3stadt_ware');
await tap(await hit('blaettern:weiter'), 600);
tx = await bookTexts(SC);
check(tx.includes('???') && tx.includes(await fd('Noch nicht entdeckt')) && tx.includes(sw.brot), 'Daneben das Brot, noch unbekannt: „Baue in der Stadt: Bäckerei“', tx);
check((await misfits(SC)).length === 0, 'Unbekannte Ware der Stadt: alles passt');
await tap(await hit('zurueck'), 600);
// Eine unentdeckte Ware groß
await tap(await hit('markt:bahnhof'), 550);
const bahn0 = await F(`return F.warenOf('bahnhof')[0].id;`);
await tap(await hit(`ware:${bahn0}`), 700);
tx = await bookTexts(SC);
check(tx.includes('???') && tx.includes(await fd('Noch nicht entdeckt')) && tx.includes(await fd('Kommt eines Tages mit einer Lieferung.')) && !tx.includes(await F(`return F.fdt(F.WISSEN['${bahn0}']);`)), 'Unentdeckte Ware groß: ???, Hinweis, kein Wissenssatz', tx);
check((await hits()).some((h) => h.id === 'zurueck') && !(await hits()).some((h) => h.id.startsWith('seite:')), 'Detail mit Zurück, ohne Seitenwahl');
await shot('4unbekannt');
await tap(await hit('zurueck'), 600);
check((await ids('ware:'))[0] === bahn0, 'Zurück: wieder der Bahnhofsmarkt');
// Eine bekannte Ware groß, blättern
await tap(await hit('markt:hof'), 550);
await tap(await hit(`ware:${hofW[0]}`), 700);
tx = await bookTexts(SC);
const w0 = await F(`return { name: F.tr(F.ALBUM_WAREN[0].name), wissen: F.fdt(F.WISSEN['${hofW[0]}']) };`);
check(tx.includes(w0.name) && tx.includes(w0.wissen) && tx.includes(await fd('Gut zu wissen')), 'Ware groß: Name, „Gut zu wissen“ und der Wissenssatz', tx);
check(tx.some((t) => /\d+.*\d+/.test(t) && t !== w0.wissen), 'mit Haltbarkeit in Stunden');
mis = await misfits(SC);
check(mis.length === 0, 'Ware groß: alles passt', mis);
await shot('5ware');
await tap(await hit('blaettern:weiter'), 600);
tx = await bookTexts(SC);
check(tx.includes(await F(`return F.fdt(F.WISSEN['${hofW[1]}']);`)), 'Pfeil weiter: die nächste Ware des Ladens');
await tap(await hit('blaettern:zurueck'), 600);
await tap(await hit('blaettern:zurueck'), 600);
tx = await bookTexts(SC);
check(tx.includes(await F(`return F.fdt(F.WISSEN['${hofW[8]}']);`)), 'Pfeil zurück von der ersten: die letzte des Ladens');
await tap(await hit('zurueck'), 600);
await tap(await hit('fertig'), 600);
// Jede Ware groß (alle entdeckt): kein Text ragt hinaus
await F(`f.waren = F.ALLE_IDS.slice();`);
const allBad = [];
/** Das Rezept auf der großen Karte (Idee 6 aus der Durchsicht nach 0.99.5): seine Bildchen und Mengen, und ob es einen Text berührt. */
const rezept = () => p.evaluate((sc) => {
  const list = window.__game.scene.getScene(sc).children.list;
  const r = list.find((o) => o.type === 'Container' && o.name.startsWith('rezept:') && o.active);
  if (!r) return null;
  const inn = r.list.find((o) => o.type === 'Container');
  const box = { x: r.x, y: r.y, right: r.x + r.width * r.scaleX, bottom: r.y + r.height * r.scaleY };
  const stoss = list.filter((o) => o.type === 'Text' && o.visible && o.depth === r.depth).map((o) => o.getBounds()).some((b) => b.right > box.x && b.x < box.right && b.bottom - 2 > box.y && b.y + 2 < box.bottom);
  return { name: r.name, text: inn.list.filter((o) => o.type === 'Text').map((o) => o.text.replace(/\u00a0/g, ' ')), bilder: inn.list.filter((o) => o.type === 'Image').length, stoss, k: inn.scaleX * r.scaleX };
}, SC);
const rezepte = {};
for (const m of MARKETS) {
  const list = await F(`return F.blattIds('${m}');`);
  await openBook(SC, { tab: 2, seite: 'waren', detail: `waren:${list[0]}` });
  for (let i = 0; i < list.length; i++) {
    const mm = await misfits(SC);
    const t = await bookTexts(SC);
    const wi = await F(`return F.fdt(F.WISSEN['${list[i]}']);`);
    if (mm.length || !t.includes(wi)) allBad.push([list[i], mm, t.includes(wi)]);
    const rz = await rezept();
    if (rz) rezepte[list[i]] = rz;
    if (list[i] === 'stadt_kaese') await shot('3stadt_rezept');
    await tap(await hit('blaettern:weiter'), 380);
  }
  await tap(await hit('zurueck'), 500);
  await tap(await hit('fertig'), 500);
}
check(allBad.length === 0, 'Alle 70 Waren groß: Wissenssatz da, alles passt', allBad.slice(0, 4));
check(Object.keys(rezepte).sort().join() === 'stadt_eis,stadt_kaese,stadt_proviant' && rezepte.stadt_kaese.text.join(' ') === '2 × ▶ 1 ×' && rezepte.stadt_proviant.bilder === 3, 'Eis, Käse und Proviant zeigen ihr Rezept (Käse: 2 × Rohmilch ▶ 1 × Käse), sonst keine Ware', rezepte);
check(Object.values(rezepte).every((r) => !r.stoss && r.k >= 0.8), 'Das Rezept berührt keinen Text und bleibt lesbar', rezepte);

// ---------- 1b. Bauhof: eine neue Bäckerei bringt Brot ins Album ----------
await seed(oldSave());
await waitFor(() => p.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key !== 'Cursor' && s.scene.key !== 'Boot')), 20000);
const SCb = await sceneKey();
await p.evaluate(() => { const s = window.__save(); if (!s.miles.includes('dorf-sterne')) s.miles.push('dorf-sterne'); window.__game.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor').scene.start('Bauhof'); });
check(!!(await waitFor(async () => (await active()).includes('Bauhof'), 6000)), 'Bauhof offen');
await p.waitForTimeout(600);
const bk = await p.evaluate(() => { const c = window.__city; const s = window.__save(); const d = c.building('baeckerei'); s.city.progress.baeckerei = d.parts.map((q) => q.n); if (!s.city.plans.includes('baeckerei')) s.city.plans.push('baeckerei'); window.__game.scene.getScene('Bauhof').construct(d); return { built: s.city.built.baeckerei, waren: [...s.funde.waren] }; });
check(bk.built === 1 && bk.waren.includes('stadt_brot'), 'Bäckerei gebaut: Brot steht im Album', bk);
check((await stored()).funde.waren.includes('stadt_brot'), 'und ist gespeichert');
const brotLine = await F(`return F.fdt('Neu im Waren-Album: {0}', F.goodName('brot'));`);
// Seit 0.99.54 steht die Zeile auf dem Papier der Feier, vorher fuhr sie als Meldung herein.
const papier = () => p.evaluate(() => window.__game.scene.getScene('Bauhof').listObjs.filter((o) => o.type === 'Container' && o.depth > 6000 && !o.name).flatMap((c) => c.list.filter((o) => o.type === 'Text').map((o) => o.text)));
const seen = await waitFor(async () => (await papier()).includes(brotLine), 5000);
check(!!seen, `Die Feier im Bauhof sagt „${brotLine}“`, await papier());
await p.waitForTimeout(800);
await shot('3bauhof');
await p.evaluate((k) => window.__game.scene.getScene('Bauhof').scene.start(k), SCb);
await waitFor(async () => (await active()).includes(SCb), 6000);
await p.waitForTimeout(800);
await openBook(SCb, { tab: 2, seite: 'waren', page: 8 });
tx = await bookTexts(SCb);
check(JSON.stringify(await ids('ware:')) === JSON.stringify(await F(`return F.blattIds('stadt');`)) && tx.filter((t) => t === neuWord).length === 2 && tx.some((t) => t.includes('2/7')), 'Blatt der Stadt: Rohmilch und Brot neu, 2/7', tx.slice(0, 12));
check((await misfits(SCb)).length === 0, 'Blatt der Stadt nach dem Bau: alles passt');
await tap(await hit('fertig'), 600);

// ---------- 2. Gegner-Seite ----------
await seed(oldSave());
await waitFor(() => p.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key !== 'Cursor' && s.scene.key !== 'Boot')), 20000);
await openBook(await sceneKey(), { tab: 2, seite: 'gegner' });
const SC2 = await sceneKey();
let foes = await ids('gegner:');
check(JSON.stringify(foes) === JSON.stringify(['maus', 'kraehe', 'waschbaer', 'fuchs', 'wespe', 'schimmel']), 'Gegner-Seite öffnet die Milchdiebe (sechs)', foes);
tx = await bookTexts(SC2);
check(tx.filter((t) => t === neuWord).length === 6 && stand(tx, await fd('Getroffen: {0} von {1}', 9, 17)), 'sechsmal „Neu!“, Zähler „Getroffen: 9 von 17“', tx.filter((t) => t === neuWord).length);
mis = await misfits(SC2);
check(mis.length === 0, 'Milchdiebe: alles passt', mis);
await shot('6diebe');
await tap(await hit('gruppe:boss'), 600);
foes = await ids('gegner:');
tx = await bookTexts(SC2);
mis = await misfits(SC2);
check(foes.length === 5 && tx.filter((t) => t === '???').length === 3 && tx.filter((t) => t === neuWord).length === 2 && mis.length === 0, 'Bosse: fünf, drei unbekannt, zwei neu, alles passt', [foes, mis]);
await shot('7bosse');
await tap(await hit('gruppe:tag'), 600);
foes = await ids('gegner:');
tx = await bookTexts(SC2);
mis = await misfits(SC2);
const ferdi = await F(`return F.bt('Ferdi Flinkpfote');`);
check(foes.length === 6 && tx.filter((t) => t === '???').length === 5 && tx.includes(ferdi) && mis.length === 0, 'Tagesbosse: sechs, nur Ferdi bekannt, alles passt', [foes, mis]);
await shot('8tag');
await tap(await hit('blaettern:weiter'), 600);
check((await ids('gegner:'))[0] === 'maus', 'Pfeil weiter nach den Tagesbossen: wieder die Milchdiebe');
// Ein Boss groß, ein unbekannter
await tap(await hit('gruppe:boss'), 600);
await tap(await hit('gegner:boss_wald'), 700);
tx = await bookTexts(SC2);
const elsa = await F(`const x = F.GEGNER.find((y) => y.id === 'boss_wald'); return { name: F.bt(x.name), about: F.fdt(x.about), prank: F.fdt(x.prank) };`);
check(tx.includes(elsa.name) && tx.includes(elsa.about) && tx.includes(elsa.prank) && tx.includes(await fd('Lieblingsstreich')), 'Elster Elsa groß: Steckbrief und Lieblingsstreich', tx);
mis = await misfits(SC2);
check(mis.length === 0, 'Boss groß: alles passt', mis);
await shot('9elsa');
await tap(await hit('blaettern:weiter'), 600);
tx = await bookTexts(SC2);
check(tx.includes('???') && tx.includes(await fd('Noch nicht getroffen')) && tx.includes(await fd('Wartet auf Stufe {0}.', 30)), 'Pfeil weiter: Waschbert unbekannt, wartet auf Stufe 30', tx);
await tap(await hit('zurueck'), 600);
await tap(await hit('fertig'), 600);
fu = (await stored()).funde;
check(fu.gegnerSeen.length === 9, 'Alle drei Gruppen angeschaut und gespeichert', fu.gegnerSeen);
// Jeder Gegner groß (alle getroffen)
await F(`f.gegner = F.GEGNER.map((x) => x.id);`);
const foeBad = [];
for (const art of ['dieb', 'boss', 'tag']) {
  const list = await F(`return F.gegnerOf('${art}').map((x) => x.id);`);
  await openBook(SC2, { tab: 2, seite: 'gegner', detail: `gegner:${list[0]}` });
  for (let i = 0; i < list.length; i++) {
    const mm = await misfits(SC2);
    const t = await bookTexts(SC2);
    const ab = await F(`return F.fdt(F.GEGNER.find((y) => y.id === '${list[i]}').prank);`);
    if (mm.length || !t.includes(ab)) foeBad.push([list[i], mm, t.includes(ab)]);
    await tap(await hit('blaettern:weiter'), 380);
  }
  await tap(await hit('zurueck'), 500);
  await tap(await hit('fertig'), 500);
}
check(foeBad.length === 0, 'Alle 17 Gegner groß: Texte da, alles passt', foeBad.slice(0, 4));

// ---------- 3. Spieltag ----------
/** Schriften über dem Laden (Tiefe 3000), die gerade zu sehen sind. */
const floats = () => g(`return s.children.list.filter((o) => o.type === 'Text' && o.depth === 3000 && o.visible).map((t) => t.text);`);
const toGame = async () => {
  await waitFor(() => p.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key !== 'Cursor' && s.scene.key !== 'Boot')), 20000);
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
  await p.waitForTimeout(1500);
  const shift = { de: '^Schicht starten$', en: '^Start shift$', es: '^Empezar turno$', ru: '^Начать смену$' }[L];
  const o = await waitFor(() => btn('Game', shift), 6000);
  check(!!o, 'Knopf „Schicht starten“');
  if (o) await tap(o, 800);
  await g(`s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99;`);
};
await seed(emptySave());
check((await funde()).waren.length === 0, 'Stand mit leerem Album: bleibt leer');
await toGame();
check((await active()).includes('Game'), 'Spieltag läuft', await active());
const pre = { de: 'Neu im Waren-Album', en: 'goods album', es: 'álbum de productos', ru: 'альбоме товаров' }[L];
let fl0 = await floats();
await g(`s.deliver();`);
// Die Schrift kommt kurz nach der Lieferung (Spielzeit: unter Last etwas später)
await waitFor(async () => (await floats()).some((t) => t.includes(pre)), 5000);
fu = await funde();
const dorfW = await F(`return F.warenOf('dorf').map((x) => x.id);`);
check(fu.waren.length > 0 && fu.waren.every((id) => dorfW.includes(id)), 'Die erste Lieferung: ihre Waren sind entdeckt (nur Waren des Dorfladens)', fu.waren);
let fl = await floats();
const names1 = await F(`return f.waren.map((id) => F.tr(F.ALBUM_WAREN.find((x) => x.id === id).name));`);
const ann = fl.find((t) => t.includes(pre));
const more = names1.length > 4 ? await fd('und {0} weitere', names1.length - 3) : '';
const named = names1.length > 4 ? names1.slice(0, 3) : names1;
check(!fl0.some((t) => t.includes(pre)) && !!ann && named.every((n) => ann.includes(n)) && ann.includes(more), `Schrift „Neu im Waren-Album“ nennt die neuen Waren${more ? ' (drei und „und N weitere“)' : ''}`, [ann, names1]);
check(await g(`const t = s.children.list.find((o) => o.type === 'Text' && o.depth === 3000 && o.text.includes(${JSON.stringify(pre)})); if (!t) return false; const b = t.getBounds(); return b.x >= 0 && b.right <= s.scale.width && b.y >= 0 && b.bottom <= s.scale.height;`), 'Schrift ragt nicht aus dem Bild');
await shot('10lieferung');
check(!!(await waitFor(async () => !(await floats()).some((t) => t.includes(pre)), 9000)), 'Die Schrift verschwindet wieder');
const known1 = [...fu.waren];
await g(`s.deliver();`);
fu = await funde();
const neu2pre = fu.waren.length > known1.length;
if (neu2pre) await waitFor(async () => (await floats()).some((t) => t.includes(pre)), 5000);
else await p.waitForTimeout(1500);
fl = await floats();
const neu2 = fu.waren.filter((id) => !known1.includes(id));
const ann2 = fl.find((t) => t.includes(pre));
if (neu2.length === 0) check(!ann2, 'Zweite Lieferung ohne Neues: keine Schrift', fl);
else {
  const names2 = await F(`return ${JSON.stringify(neu2)}.map((id) => F.tr(F.ALBUM_WAREN.find((x) => x.id === id).name));`);
  const old2 = await F(`return ${JSON.stringify(known1)}.map((id) => F.tr(F.ALBUM_WAREN.find((x) => x.id === id).name));`);
  check(!!ann2 && names2.every((n) => ann2.includes(n)) && !old2.some((n) => ann2.split(/[:,：]\s*/).includes(n)), 'Zweite Lieferung: die Schrift nennt nur die wirklich neuen', [ann2, names2]);
}
await waitFor(async () => !(await floats()).some((t) => t.includes(pre)), 9000);
// Notizbuch im Laden
await openBook('Game');
check(!!(await hit('albumpunkt')), 'Notizbuch im Laden: roter Punkt');
await tap(await hit('tab2'), 700);
await tap(await hit('seite:waren'), 700);
tiles = await ids('ware:');
tx = await bookTexts('Game');
check(JSON.stringify(tiles) === JSON.stringify(dorfW) && tx.filter((t) => t === neuWord).length === fu.waren.length, 'Waren-Seite zeigt den Dorfladen, „Neu!“ an jeder entdeckten Ware', [tx.filter((t) => t === neuWord).length, fu.waren.length]);
check(stand(tx, await fd('Entdeckt: {0} von {1}', fu.waren.length, 70)), 'Zähler stimmt');
mis = await misfits('Game');
check(mis.length === 0, 'Notizbuch im Laden: alles passt', mis);
await shot('11laden');
await tap(await hit('fertig'), 700);
check((await stored()).funde.waren.length === fu.waren.length, 'Gespeichert');
// Neu laden
const before = await funde();
await p.goto(URL0);
await p.waitForTimeout(1600);
check(JSON.stringify(await funde()) === JSON.stringify(before), 'Nach dem Neuladen ist das Album gleich', [before, await funde()]);

// ---------- 4. Milchwache ----------
const B = `window.__game.scene.getScene('Battle')`;
const battleTexts = () => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text' && o.visible) out.push(o.text); if (o.list) o.list.forEach(walk); }; ${B}.children.list.forEach(walk); return out; })()`);
const preG = { de: 'Neu im Gegner-Album', en: 'foe album', es: 'álbum de enemigos', ru: 'альбоме противников' }[L];
await seed(emptySave());
await waitFor(() => p.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key !== 'Cursor' && s.scene.key !== 'Boot')), 20000);
await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Battle'));
await p.waitForTimeout(1200);
check((await active()).includes('Battle'), 'Milchwache offen', await active());
const fb = await p.evaluate(`(() => { const o = ${B}.bFight.box; return { x: o.x, y: o.y }; })()`);
await tap(fb, 300);
fu = await funde();
const first = fu.gegner[0];
const firstName = await F(`return F.bt(F.GEGNER.find((y) => y.id === '${first}').name);`);
let bt = await battleTexts();
check(fu.gegner.length === 1 && first === 'maus', 'Der erste Kampf: die Naschmaus ist getroffen', fu.gegner);
check(bt.some((t) => t.includes(preG) && t.includes(firstName)), 'Schrift „Neu im Gegner-Album: Naschmaus“', bt.filter((t) => t.includes(preG)));
check((await stored()).funde.gegner.includes('maus'), 'sofort gespeichert');
check(await p.evaluate(`(() => { const s = ${B}; const t = s.children.list.find((o) => o.type === 'Text' && o.visible && o.text.includes(${JSON.stringify(preG)})); if (!t) return false; const b = t.getBounds(); return b.x >= 0 && b.right <= s.scale.width; })()`), 'Schrift ragt nicht aus dem Bild');
await shot('12kampf');
await p.waitForFunction(() => !window.__game.scene.getScene('Battle').busy, null, { timeout: 30000 }).catch(() => console.log('KAMPF NOT FOUND'));
await p.waitForTimeout(400);
// Tagesboss Wanda
await p.evaluate(`(() => { const d = new Date(); const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); window.__save().city.kampf.daily = { day, stage: 1, who: 2, done: false }; ${B}.refresh(); ${B}.startDaily(); })()`);
await p.waitForTimeout(300);
fu = await funde();
bt = await battleTexts();
const wanda = await F(`return F.bt('Wanda Wirbelwind');`);
check(fu.gegner.includes('tag_waschbaer'), 'Tagesboss Wanda ist getroffen', fu.gegner);
check(bt.some((t) => t.includes(preG) && t.includes(wanda)), 'Schrift „Neu im Gegner-Album: Wanda Wirbelwind“', bt.filter((t) => t.includes(preG)));
await shot('13wanda');
await p.waitForFunction(() => !window.__game.scene.getScene('Battle').busy, null, { timeout: 40000 }).catch(() => console.log('TAGESBOSS NOT FOUND'));
await p.waitForTimeout(2600);
await p.evaluate(`${B}.closeSheet(); window.__save().city.kampf.stage = 1; ${B}.refresh(); ${B}.startFight();`);
await p.waitForTimeout(300);
bt = await battleTexts();
check(!bt.some((t) => t.includes(preG)) && (await funde()).gegner.length === 2, 'Noch ein Kampf gegen die Naschmaus: keine Schrift', bt.filter((t) => t.includes(preG)));
await p.waitForFunction(() => !window.__game.scene.getScene('Battle').busy, null, { timeout: 30000 }).catch(() => console.log('KAMPF NOT FOUND'));
await openBook('Battle', { tab: 2, seite: 'gegner' });
tx = await bookTexts('Battle');
check(JSON.stringify(await ids('gegner:')) === JSON.stringify(['maus', 'kraehe', 'waschbaer', 'fuchs', 'wespe', 'schimmel']) && tx.filter((t) => t === neuWord).length === 1 && stand(tx, await fd('Getroffen: {0} von {1}', 2, 17)), 'Notizbuch in der Wache: Naschmaus neu, „Getroffen: 2 von 17“', tx.filter((t) => t === neuWord).length);
check((await misfits('Battle')).length === 0, 'Notizbuch in der Wache: alles passt', await misfits('Battle'));
await shot('14wache');
await tap(await hit('gruppe:tag'), 600);
tx = await bookTexts('Battle');
check(tx.includes(wanda) && tx.filter((t) => t === neuWord).length === 1, 'Tagesbosse: Wanda neu');
await tap(await hit('fertig'), 600);

// ---------- 5. Mit ?titel keine Schrift ----------
await seed(emptySave(), `${URL0}?titel`);
await toGame();
await g(`s.deliver();`);
await p.waitForTimeout(2500);
fl = await floats();
check((await funde()).waren.length > 0 && !fl.some((t) => t.includes(pre)), 'mit ?titel: entdeckt, aber keine Schrift', fl);

const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
