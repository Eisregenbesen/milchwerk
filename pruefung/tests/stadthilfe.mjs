// Hilfe zur Stadt im Notizbuch (0.66), im Browser:
// 1. Neuer Hofladen: Unter „Gelernt“ zwei Seiten, „Im Laden“ und „In der Stadt“. Die zehn Karten zur Stadt sind noch zu.
//    Mit dem ersten Geld in der Stadtkasse ist die Karte „Stadtkasse“ da, die anderen nicht.
// 2. Stand mit Stadt (drei Märkte geschafft, Kuhweide, Wachhaus, Sahne-Punkte): alle zehn Karten da, jede mit Bild, Name
//    und Jackis Text, alles im Notizbuch.
// 3. Das „?“ auf den Tafeln der Karte (Auftragsbrett mit Aufträge/Helfer/Projekte, Viertel-Ziel, Markt, Gebäude, Bauhof,
//    Wachhaus, Stadtname) öffnet die passende Karte. „Fertig“ schließt nur das Notizbuch, die Tafel bleibt offen.
//    „Alle Karten“ führt zur Seite „In der Stadt“. Das „?“ liegt auf keiner Schrift.
// 4. Bauhof, Milchwache und Sahne-Laden haben ein „?“, das die Karte öffnet. Es liegt auf keiner Schrift und keinem Knopf.
// Keine fehlenden Übersetzungen, keine Fehler.
//   node tests/stadthilfe.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Sh<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import fs from 'node:fs';
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Sh${fmt[0]}_${L}`;
fs.mkdirSync('/tmp/t', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: VP });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URLT = 'file:///home/user/milchwerk/dist-single/index.html?titel';
await p.goto(URLT);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const seed = (s) => laden(p, KEY, s, { url: URLT, ms: 1500 });
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor'));
const go = async (key, data) => { await p.evaluate(([k, d]) => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d), [key, data ?? null]); await p.waitForTimeout(2200); };
const st = (de, ...a) => p.evaluate(([de, a]) => window.__album.st(de, ...a), [de, a]);
const hits = () => p.evaluate(() => window.__story.notebookHits.map((h) => ({ ...h })));
const hit = async (id) => (await hits()).find((h) => h.id === id) ?? null;
const bookOpen = async () => (await hits()).some((h) => h.id === 'fertig' || h.id === 'zurueck');
const open = (scene, view) => p.evaluate(([sc, v]) => window.__album.notebook(window.__game.scene.getScene(sc), v), [scene, view]);
/** Alle Texte des Notizbuchs (Tiefe ab 5600), auch die Schrift auf Knöpfen. */
const bookTexts = (scene) => p.evaluate((sc) => {
  const out = [];
  const walk = (o, d) => { const dd = Math.max(d, o.depth ?? 0); if (o.type === 'Text' && o.visible && o.text && dd >= 5600) out.push(o.text); if (o.type === 'Container') o.list.forEach((c) => walk(c, dd)); };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, 0));
  return out;
}, scene);
/** Texte des Notizbuchs (Tiefe ab 5600), die aus der Seite ragen. */
const outBook = (scene) => p.evaluate((sc) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const tall = W < H;
  const pw = tall ? W - 20 : 780;
  const ph = tall ? Math.min(H - 40, 1180) : H - 24;
  const box = { x: W / 2 - pw / 2, r: W / 2 + pw / 2, y: (H - ph) / 2, b: (H + ph) / 2 };
  const out = [];
  for (const o of s.children.list) {
    if (o.type !== 'Text' || !o.visible || !o.text || (o.depth ?? 0) < 5600) continue;
    const bb = o.getBounds();
    if (bb.x < box.x - 1 || bb.right > box.r + 1 || bb.y < box.y - 1 || bb.bottom > box.b + 1) out.push(o.text.slice(0, 30));
  }
  return out;
}, scene);
/** Alle „?“ einer Szene: Name, Mitte und ob Schrift oder ein Knopf darunter liegt. */
const knobs = (scene) => p.evaluate((sc) => {
  const s = window.__game.scene.getScene(sc);
  const all = [];
  const walk = (o, depth) => { const d = Math.max(depth, o.depth ?? 0); all.push({ o, d }); if (o.type === 'Container') o.list.forEach((c) => walk(c, d)); };
  s.children.list.forEach((o) => walk(o, 0));
  const meet = (a, c) => a.right > c.x + 3 && a.x < c.right - 3 && a.bottom > c.y + 3 && a.y < c.bottom - 3;
  return all.filter(({ o }) => o.type === 'Container' && /^hilfe:/.test(o.name) && o.visible).map(({ o, d }) => {
    const bb = o.getBounds();
    const ring = { x: bb.x + 7, right: bb.right - 7, y: bb.y + 7, bottom: bb.bottom - 7 };
    const under = all.filter(({ o: t, d: td }) => t !== o && !o.list.includes(t) && td >= d - 1 && t.visible && ((t.type === 'Text' && t.text) || (t.type === 'Container' && t.input && t !== o)))
      .filter(({ o: t }) => meet(ring, t.getBounds())).map(({ o: t }) => (t.type === 'Text' ? t.text.slice(0, 24) : `Knopf ${t.name || ''}`));
    return { id: o.name.slice(6), x: bb.centerX, y: bb.centerY, under };
  });
}, scene);
const knob = async (scene, id) => (await knobs(scene)).find((k) => k.id === id) ?? null;
/** Tippt das „?“ an und prüft, dass die richtige Karte offen ist. Schließt danach mit „Fertig“. */
const tryKnob = async (scene, id, name, after) => {
  // Ein Erfolg steht nach dem Laden ein paar Sekunden oben im Bild. Auf dem kurzen Handy reicht das Auftragsbrett bis dorthin (seit 0.99.54).
  await p.waitForFunction((sc) => !window.__game.scene.getScene(sc).children.list.some((o) => o.name === 'meldung'), scene, { timeout: 40000 }).catch(() => {});
  const k = await knob(scene, id);
  check(!!k, `${name}: „?“ für ${id}`);
  if (!k) return;
  check(k.under.length === 0, `${name}: „?“ liegt auf keiner Schrift`, k.under);
  await shot(`tafel_${id}_${scene}`);
  await tap(k, 600);
  const h = await hits();
  check(h.some((x) => x.id === 'alle') && h.some((x) => x.id === 'fertig'), `${name}: Karte offen mit „Alle Karten“ und „Fertig“`, h.map((x) => x.id));
  const t = await bookTexts(scene);
  const want = await p.evaluate((id) => { const n = window.__hilfe.notes.find((x) => x.id === `stadt-${id}`); return [window.__album.st(n.name), window.__album.st(n.text)]; }, id);
  check(t.includes(want[0]) && t.some((x) => x.replace(/\s+/g, ' ') === want[1]), `${name}: Name und Text der Karte „${want[0]}“`, t.slice(0, 4));
  check((await outBook(scene)).length === 0, `${name}: Text passt ins Notizbuch`, await outBook(scene));
  await tap(await hit('fertig'), 500);
  check(!(await bookOpen()), `${name}: „Fertig“ schließt das Notizbuch`);
  if (after) check(await after(), `${name}: die Tafel darunter ist noch offen`);
};

// ---------- 1. Neuer Hofladen ----------
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const story = (notes) => ({ prolog: 'gesehen', later: 0, moments: MOMENTS, notes, cards: [], handover: 99 });
await seed({ v: 3, mode: 'hof', day: 5, stars: 6, seen: 3, taler: 300, stadt: 0, started: true, tutDone: true, sahne: 0, erfolge: [], lang: L, music: 0, sound: 0, upgrades: {}, stock: {}, shops: {}, story: story(['grundlagen', 'ordnung']) });
await open('Menu', { tab: 0 });
let h = await hits();
check(h.filter((x) => x.id.startsWith('note:')).length === 15 && h.some((x) => x.id === 'group:laden') && h.some((x) => x.id === 'group:stadt'), 'Gelernt: 15 Karten aus dem Laden, unten die Seiten „Im Laden“ und „In der Stadt“', h.length);
let texts = await bookTexts('Menu');
check(texts.includes(await st('Im Laden {0}/{1}', 2, 15)) && texts.includes(await st('In der Stadt {0}/{1}', 0, 10)), 'Stand auf den Knöpfen: Im Laden 2/15, In der Stadt 0/10');
await tap(await hit('group:stadt'), 500);
h = await hits();
const cityTiles = h.filter((x) => x.id.startsWith('note:stadt-'));
check(cityTiles.length === 10 && !h.some((x) => x.id === 'note:grundlagen'), 'Seite „In der Stadt“: zehn Karten', cityTiles.map((x) => x.id));
check((await p.evaluate(() => window.__hilfe.notes.filter((n) => window.__hilfe.cityNoteOn(n.id)).length)) === 0, 'Noch keine Karte zur Stadt da');
check((await outBook('Menu')).length === 0, 'Seite „In der Stadt“: Text passt ins Notizbuch', await outBook('Menu'));
await shot('1_stadt_zu');
await tap(cityTiles[0], 500);
texts = await bookTexts('Menu');
const lockedText = await st('Noch nicht gelernt');
check(texts.some((t) => t.includes(lockedText)), 'Gesperrte Karte zeigt „Noch nicht gelernt“', texts.slice(0, 4));
await tap(await hit('zurueck'), 400);
check(!!(await hit('note:stadt-kasse')), '„Zurück“ führt wieder zur Seite „In der Stadt“');
await tap(await hit('fertig'), 400);
// Erstes Geld in der Stadtkasse
await p.evaluate(() => { window.__save().stadt = 12; });
check(JSON.stringify(await p.evaluate(() => window.__hilfe.notes.filter((n) => window.__hilfe.cityNoteOn(n.id)).map((n) => n.id))) === '["stadt-kasse"]', 'Mit Geld in der Stadtkasse ist die Karte „Stadtkasse“ da');

// ---------- 2. Stand mit Stadt ----------
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const city = {
  goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'bauernhaus', 'wachhaus'],
  made: { kuhweide: 10 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {},
};
await seed({ v: 3, mode: 'markt', shops: { hof: shop({ taler: 3000 }), dorf: shop({ upgrades: {}, taler: 4000 }) }, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: L, ...shop({ taler: 9000 }), story: story(['grundlagen']), city });
await go('Map');
await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND'));
await p.waitForTimeout(800);
// Tafeln, die beim Start kommen („Während du weg warst“, Feste), aus dem Weg räumen
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.closeCard?.(false); });
check(JSON.stringify(await p.evaluate(() => window.__hilfe.notes.filter((n) => !window.__hilfe.cityNoteOn(n.id)).map((n) => n.id))) === '[]', 'Mit Stadt, Kuhweide, Wachhaus und Sahne-Punkten sind alle zehn Karten da');
await open('Map', { tab: 0, group: 'stadt' });
texts = await bookTexts('Map');
check(texts.includes(await st('In der Stadt {0}/{1}', 10, 10)), 'Knopf zeigt „In der Stadt 10/10“');
check((await outBook('Map')).length === 0, 'Seite „In der Stadt“ voll: Text passt', await outBook('Map'));
await shot('2_stadt_offen');
// Jede Karte einmal groß: Bild, Name, Text passt
for (const id of (await hits()).filter((x) => x.id.startsWith('note:stadt-')).map((x) => x.id)) {
  await tap(await hit(id), 350);
  const t = await bookTexts('Map');
  const want = await p.evaluate((nid) => { const n = window.__hilfe.notes.find((x) => x.id === nid); return [window.__album.st(n.name), window.__album.st(n.text)]; }, id.slice(5));
  const img = await p.evaluate(() => window.__game.scene.getScene('Map').children.list.filter((o) => o.type === 'Image' && o.depth >= 5602 && o.visible && o.texture.key !== '__MISSING').map((o) => o.texture.key));
  check(t.includes(want[0]) && t.some((x) => x.replace(/\s+/g, ' ') === want[1]) && (await outBook('Map')).length === 0, `Karte ${id.slice(11)}: Name, Text, passt ins Notizbuch`, await outBook('Map'));
  check(img.length >= 1 && !img.includes(await p.evaluate(() => window.__game.textures.exists('cow') ? 'cow' : '')), `Karte ${id.slice(11)}: eigenes Bild`, img);
  if (id === 'note:stadt-auftraege') await shot('3_karte_auftraege');
  await tap(await hit('zurueck'), 300);
}
await tap(await hit('fertig'), 400);

// ---------- 3. „?“ auf den Tafeln der Karte ----------
const M = (body) => p.evaluate(`(() => { const m = window.__game.scene.getScene('Map'); ${body} })()`);
const cardId = () => M('return m.card ? m.card.id : null;');
for (const [tab, id] of [['auftraege', 'auftraege'], ['helfer', 'helfer'], ['projekte', 'projekte'], ['wuensche', 'auftraege']]) {
  await M(`m.openHub('${tab}', false);`);
  await p.waitForTimeout(400);
  await tryKnob('Map', id, `Auftragsbrett, Reiter ${tab}`, async () => (await cardId()) === 'brett');
}
await M('m.closeCard(false);');
await M('m.openGoal(2, false);');
await p.waitForTimeout(400);
await tryKnob('Map', 'viertel', 'Viertel-Ziel', async () => (await cardId()) === 'ziel');
await M('m.closeCard(false);');
await M("m.openCard('hof', false);");
await p.waitForTimeout(400);
await tryKnob('Map', 'kasse', 'Blatt des Hofladens', async () => (await cardId()) === 'hof');
await M('m.closeCard(false);');
for (const [bid, id] of [['kuhweide', 'waren'], ['wachhaus', 'wache'], ['bauernhaus', 'bauen'], ['bauhof', 'bauhof']]) {
  const ok = await M(`const t = window.__town.layout.placed.find((x) => x.id === '${bid}'); if (!t) return false; m.openHouse(t); return true;`);
  check(ok, `Gebäude ${bid} steht auf der Karte`);
  if (!ok) continue;
  await p.waitForTimeout(500);
  await tryKnob('Map', id, `Blatt ${bid}`, async () => (await cardId()) === 'haus');
  await M('m.closeCard(false);');
}

// ---------- 4. Bauhof, Milchwache, Sahne-Laden ----------
await go('Bauhof', { back: 'Map' });
await tryKnob('Bauhof', 'bauhof', 'Bauhof', async () => (await active()).includes('Bauhof'));
const bh = await p.evaluate(() => { const s = window.__game.scene.getScene('Bauhof'); return [s.status1, s.status2].map((t) => { const bb = t.getBounds(); return [Math.round(bb.x), Math.round(bb.right)]; }); });
check(bh.every(([x, r]) => x >= 0 && r <= (fmt === 'port' ? 720 - 54 : 1280)), 'Bauhof: Stand der Stadt lässt dem „?“ Platz', bh);
await go('Battle');
// Beim ersten Besuch erklärt die Wache sich selbst. Die Tafel weg, dann das „?“.
const close = await p.evaluate(() => { const s = window.__game.scene.getScene('Battle'); let f = null; const walk = (o, x, y) => { if (o.type === 'Container' && o.input && o.list.some((t) => t.type === 'Text' && /^(Schließen|Close|Cerrar|Закрыть)$/.test(t.text))) f = { x: x + o.x, y: y + o.y }; if (o.type === 'Container') o.list.forEach((c) => walk(c, x + o.x, y + o.y)); }; s.children.list.forEach((o) => walk(o, 0, 0)); return f; });
if (close) await tap(close, 600);
await tryKnob('Battle', 'wache', 'Milchwache', async () => (await active()).includes('Battle'));
await go('Sahne');
await tryKnob('Sahne', 'sahne', 'Sahne-Laden', async () => (await active()).includes('Sahne'));
await shot('4_sahne');
// „Alle Karten“ führt zur Seite „In der Stadt“
await tap(await knob('Sahne', 'sahne'), 500);
await tap(await hit('alle'), 400);
h = await hits();
check(h.filter((x) => x.id.startsWith('note:stadt-')).length === 10 && !h.some((x) => x.id === 'note:grundlagen'), '„Alle Karten“ zeigt die Seite „In der Stadt“');
await tap(await hit('fertig'), 400);

const miss = await p.evaluate(() => [...window.__i18n.missing]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);
const bad = await p.evaluate(() => window.__i18n.checkTable());
check(bad.length === 0, 'Übersetzungstabellen in Ordnung', bad.slice(0, 5));
check(errs.length === 0, 'keine Fehler', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}` : 'ALLES OK');
