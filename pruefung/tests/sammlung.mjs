// Sammlung im Notizbuch (0.78): das Gerüst für weitere Seiten unter dem dritten Reiter.
// 1. Ohne weitere Seite sieht alles aus wie vor 0.78 („Kundschaft“, zwölf Karten, keine Seitenwahl).
// 2. Vier Probeseiten melden sich an: Reiter heißt „Sammlung“, Seitenwahl (hochkant zwei Reihen), Album darunter, Seite, Detail und
//    „Zurück“, Reiterwechsel, roter Punkt. Kein Text ragt aus dem Notizbuch.
//   node tests/sammlung.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Sa<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Sa${fmt[0]}_${L}`;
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

const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache', 'open-dorf'];
const shop = (o) => ({ day: 20, stars: 30, seen: 15, taler: 5000, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), friends: {}, wishSeen: true, ...o });
// Seit dem Waren-Album (Idee 4) hätte dieser Stand neue Waren und Gegner (roter Punkt). Hier sind alle Waren schon entdeckt
// und angeschaut, damit der rote Punkt nur von den Probeseiten kommt. (Waren und Gegner prüft tests/funde.mjs.)
const ALLE_WAREN = await p.evaluate(() => (window.__funde ? (window.__funde.ALLE_IDS || window.__funde.ALBUM_WAREN.map((x) => x.id)) : []));
const oldSave = () => ({
  funde: { waren: ALLE_WAREN, warenSeen: ALLE_WAREN, gegner: [], gegnerSeen: [] },
  v: 3, mode: 'dorf', shops: { hof: shop({}) }, stadt: 50000, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 5, sahneSpent: 0, perks: {},
  erfolge: [], tutDone: true, won: false, marktOpen: true, hubSeen: true, music: 0, sound: 0, lang: L, ...shop({ stars: 12, day: 6 }),
  city: { built: { kuhweide: 1, wachhaus: 1 }, lots: Array.from({ length: 38 }, (_, i) => ['kuhweide', 'wachhaus'][i] ?? null), goals: [true], feste: [], kampf: { seen: true } },
  story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1', 'k2'], handover: 99 },
});
const tr = (de) => p.evaluate((de) => window.__album.st(de), de);
const openBook = async (view = {}) => {
  await p.evaluate((view) => { const sc = window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor'); window.__album.notebook(sc, view); }, view);
  await p.waitForTimeout(700);
};
const closeBook = async () => { const f = await hit('fertig'); if (f) await tap(f, 600); };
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
const sceneKey = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).find((k) => k !== 'Cursor'));

// ---------- 1. Ohne weitere Seite: wie vor 0.78 (nur solange keine echte Seite im Spiel ist) ----------
await seed(oldSave());
await waitFor(() => p.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key !== 'Cursor' && s.scene.key !== 'Boot')), 20000);
const SC = await sceneKey();
// Echte Seiten im Spiel (Geschenke …): Dann heißt der Reiter schon „Sammlung“, die Probeseiten kommen hinter ihnen.
const REAL = await p.evaluate(() => window.__sammlung.SEITEN.map((x) => x.id));
const n0 = REAL.length;
let h, tx, kunde0;
if (n0 === 0) {
  await openBook();
  h = await hits();
  check(['tab0', 'tab1', 'tab2'].every((id) => h.some((x) => x.id === id)), 'drei Reiter', h.map((x) => x.id).filter((x) => x.startsWith('tab')));
  tx = await bookTexts(SC);
  check(tx.includes(await tr('Kundschaft')) && !tx.includes(await tr('Sammlung')), 'dritter Reiter heißt „Kundschaft“', tx.slice(0, 8));
  await tap(await hit('tab2'), 700);
  h = await hits();
  check(h.filter((x) => x.id.startsWith('kunde:')).length === 12 && !h.some((x) => x.id.startsWith('seite:')), 'zwölf Karten, keine Seitenwahl', h.length);
  kunde0 = h.find((x) => x.id === 'kunde:0');
  await shot('allein');
  check((await outsideBook(SC)).length === 0, 'kein Text ragt aus dem Notizbuch', await outsideBook(SC));
  await closeBook();
} else {
  console.log('echte Seiten im Spiel:', REAL.join(', '));
  await openBook();
  tx = await bookTexts(SC);
  check(tx.includes(await tr('Sammlung')), 'mit echten Seiten heißt der dritte Reiter „Sammlung“', tx.slice(0, 8));
  await tap(await hit('tab2'), 700);
  await tap(await hit('seite:kundschaft'), 700);
  h = await hits();
  kunde0 = h.find((x) => x.id === 'kunde:0');
  check(h.filter((x) => x.id.startsWith('kunde:')).length === 12, 'Album mit zwölf Karten', h.length);
  await closeBook();
}

// ---------- Auszeichnungen: Jedes Ehrenband hat seinen Namen, auch quer ----------
if (REAL.includes('auszeichnungen')) {
  await openBook({ tab: 2, seite: 'auszeichnungen' });
  // Ein langer Name darf in zwei Zeilen stehen („Handwerks-“ und „meister“), aber nicht abgeschnitten sein.
  const glatt = (x) => x.replace(/-\n/g, '').replace(/\s+/g, ' ');
  tx = (await bookTexts(SC)).map(glatt);
  const baender = await p.evaluate(() => ['Perfekte Frische', 'Handwerksmeister', 'Bahnhofsexperte', 'Alte Zeiten', 'Stadt der kurzen Wege'].map((x) => window.__meister.mt(x)));
  check(baender.every((x) => tx.includes(x)), 'Auszeichnungen: alle fünf Ehrenbänder mit Namen', [baender, tx]);
  check((await outsideBook(SC)).length === 0, 'kein Text ragt heraus (Auszeichnungen)', await outsideBook(SC));
  await shot('auszeichnungen');
  await closeBook();
}

// ---------- 2. Vier Seiten melden sich an ----------
const names = ['Gelernt', 'Geschichte', 'Sammlung', 'Zurück'];
await p.evaluate((names) => {
  window.__probe = { drawn: [], fresh: false };
  names.forEach((name, i) => {
    const id = i === 0 ? 'probe' : `probe${i}`;
    window.__sammlung.registerSeite({
      id,
      name: () => window.__album.st(name),
      fresh: () => i === 0 && window.__probe.fresh,
      draw(c) {
        window.__probe.drawn.push({ id, detail: c.v.detail, seite: c.v.seite, bodyTop: c.bodyTop, bodyH: c.bodyH, tall: c.tall });
        if (c.v.detail) {
          c.keep(c.scene.add.text(c.W / 2, c.bodyTop + 60, `Detail ${c.v.detail}`, { fontSize: '26px', color: '#3b2f2f' }).setOrigin(0.5).setDepth(c.D + 2));
          c.back();
          return;
        }
        c.g.fillStyle(0xf3ead8).fillRoundedRect(c.x0, c.bodyTop, c.inner, 120, 14);
        c.keep(c.scene.add.text(c.W / 2, c.bodyTop + 30, `Seite ${id}`, { fontSize: '26px', color: '#3b2f2f' }).setOrigin(0.5).setDepth(c.D + 2));
        const z = c.keep(c.scene.add.zone(c.W / 2, c.bodyTop + 80, c.inner, 60).setInteractive().setDepth(c.D + 4));
        z.on('pointerdown', () => c.again({ detail: `${id}:eins` }));
        c.hit(`${id}:kachel`, c.W / 2, c.bodyTop + 80);
      },
    });
  });
}, names);
check((await p.evaluate(() => window.__sammlung.SEITEN.length)) === n0 + 4, 'vier Seiten angemeldet');
await openBook();
tx = await bookTexts(SC);
check(tx.includes(await tr('Sammlung')), 'dritter Reiter heißt „Sammlung“', tx.slice(0, 10));
await tap(await hit('tab2'), 700);
h = await hits();
const sel = h.filter((x) => x.id.startsWith('seite:'));
check(sel.length === 5 + n0 && sel[0].id === 'seite:kundschaft' && sel[1 + n0].id === 'seite:probe', 'Seitenwahl: Kundschaft und vier Seiten', sel.map((x) => x.id));
const rowsY = [...new Set(sel.map((x) => Math.round(x.y)))];
// Hochkant höchstens vier Knöpfe je Reihe (seit 0.99.54, vorher drei), quer sechs (mit den echten Seiten im Spiel also mehr Reihen)
const wantRows = Math.ceil(sel.length / (fmt === 'port' ? 4 : 6));
check(rowsY.length === wantRows, `Seitenwahl in ${wantRows} Reihe(n)`, rowsY);
const k0 = (await hits()).find((x) => x.id === 'kunde:0');
check(!!k0 && k0.y > Math.max(...sel.map((x) => x.y)) + 20, 'das Album steht unter der Seitenwahl', { k0y: k0 && k0.y, sel: Math.max(...sel.map((x) => x.y)) });
check((await hits()).filter((x) => x.id.startsWith('kunde:')).length === 12, 'Album weiter mit zwölf Karten');
check(Math.abs(kunde0.x - k0.x) < 2, 'Album gleiche Spalte wie vorher', [kunde0.x, k0.x]);
await shot('album_mit_wahl');
check((await outsideBook(SC)).length === 0, 'kein Text ragt heraus (Album mit Seitenwahl)', await outsideBook(SC));
// Seite wählen
await tap(await hit('seite:probe'), 700);
h = await hits();
check(h.some((x) => x.id === 'probe:kachel') && !h.some((x) => x.id.startsWith('kunde:')), 'Seite „probe“ gezeichnet, Album weg', h.map((x) => x.id));
let dr = await p.evaluate(() => window.__probe.drawn.at(-1));
check(dr.seite === 'probe' && dr.detail === null && dr.bodyTop > k0.y - 200, 'draw bekommt Seite und Platz', dr);
check(dr.bodyH > 250, 'genug Platz für die Seite', dr.bodyH);
await shot('seite_probe');
check((await outsideBook(SC)).length === 0, 'kein Text ragt heraus (Seite)', await outsideBook(SC));
// Detail und Zurück
await tap(await hit('probe:kachel'), 700);
h = await hits();
dr = await p.evaluate(() => window.__probe.drawn.at(-1));
check(dr.detail === 'probe:eins' && h.some((x) => x.id === 'zurueck') && !h.some((x) => x.id.startsWith('seite:')) && !h.some((x) => x.id === 'fertig'), 'Detail mit Zurück, ohne Seitenwahl', h.map((x) => x.id));
await shot('detail');
await tap(await hit('zurueck'), 700);
h = await hits();
check(h.some((x) => x.id === 'probe:kachel') && h.some((x) => x.id === 'fertig'), 'zurück auf der Seite', h.map((x) => x.id));
// Andere Seite, dann Album zurück
await tap(await hit('seite:probe3'), 700);
dr = await p.evaluate(() => window.__probe.drawn.at(-1));
check(dr.id === 'probe3', 'vierte Seite gewählt', dr);
await tap(await hit('seite:kundschaft'), 700);
check((await hits()).filter((x) => x.id.startsWith('kunde:')).length === 12, 'Album wieder da');
// Das Album groß und zurück: die Seitenwahl bleibt nicht stehen, wenn ein Detail offen ist
await tap(await hit('kunde:3'), 700);
h = await hits();
check(h.some((x) => x.id === 'zurueck') && !h.some((x) => x.id.startsWith('seite:')), 'Album-Karte groß: ohne Seitenwahl', h.map((x) => x.id));
check((await outsideBook(SC)).length === 0, 'kein Text ragt heraus (Karte groß)', await outsideBook(SC));
await tap(await hit('zurueck'), 700);
check((await hits()).some((x) => x.id.startsWith('seite:')), 'zurück: Seitenwahl wieder da');
// Reiter wechseln und zurück: die gewählte Seite bleibt
await tap(await hit('seite:probe2'), 700);
await tap(await hit('tab0'), 700);
await tap(await hit('tab2'), 700);
dr = await p.evaluate(() => window.__probe.drawn.at(-1));
check(dr.id === 'probe2', 'Seite bleibt beim Reiterwechsel', dr);
// Roter Punkt am Reiter
await tap(await hit('tab0'), 600);
check(!(await hits()).some((x) => x.id === 'albumpunkt'), 'kein roter Punkt ohne Neues');
await closeBook();
await p.evaluate(() => { window.__probe.fresh = true; });
await openBook();
check((await hits()).some((x) => x.id === 'albumpunkt'), 'roter Punkt, wenn eine Seite Neues hat');
await shot('punkt');
await closeBook();

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}\n${fails.join('\n')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
