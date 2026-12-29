// Kapitel, Postkarten und Finale (0.59): Die Geschichte läuft bis zum Ende.
// 1. Spielstände kurz vor jeder Markt-Eröffnung: Beim ersten Betreten übergibt der Gastgeber den Markt (zwei bis drei Blasen),
//    Graf Schimmels Bande huscht durchs Bild, beim zweiten Betreten kommt nichts mehr. „Überspringen“ beendet den Moment.
// 2. Alle sieben Viertelfeste hintereinander: Nach jedem Fest ein Kapitel-Moment, dann bringt der Lieferwagen eine Postkarte
//    von Oma Hanne. Jede liegt danach im Notizbuch unter „Geschichte“ und lässt sich dort ansehen.
// 3. Erster Besuch der Milchwache: Erst der Moment (Ratzenkönig klaut die erste Milch), dann die Einführung.
// 4. Fest am fertigen Milchwerk: Finale mit allen Figuren, Graf Schimmel wird Käsemeister und steht danach im nahen Zoom
//    neben der Käserei. Ein Tipp auf ihn zeigt einen Satz.
// 5. Alter Stand (durchgespielt, von vor 0.53): keine Momente mehr, alle Postkarten im Notizbuch, Graf an der Käserei.
// 6. Mit `?titel` (ältere Tests) gibt es keine Kapitel.
//   node tests/kapitel.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (KA<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
import { nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `KA${fmt[0]}_${L}`;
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
const T = {
  weiter: { de: '^Weiter$', en: '^Continue$', es: '^Continuar$', ru: '^Дальше$' }[L],
  spielen: { de: '^Weiterspielen$', en: '^Keep playing$', es: '^Seguir jugando$', ru: '^Играть дальше$' }[L],
};
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 350) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor'));
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const seed = (s, url = URL0) => laden(p, KEY, s, { url, ms: 1400 });
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  const s = window.__game.scene.getScene(sc);
  const hit = (o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re, 'i').test(t.text));
  let found = null;
  const walk = (o, ox, oy) => { if (hit(o) && (!found || (o.depth ?? 0) >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth ?? 0 }; if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
const press = async (scene, re) => { const o = await btn(scene, re); check(!!o, `Knopf „${re}“ in ${scene}`); if (o) await tap(o, 500); return !!o; };
const mapReady = async () => { await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5), 20000); await p.waitForTimeout(900); };
const toMap = async () => {
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') || window.__game.scene.isActive('Menu')), 20000);
  if ((await active()).includes('Menu')) await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map'));
  await mapReady();
};
/** Die offenen Blasen: wer spricht, welcher Text, wo man tippt. */
const bubbles = () => p.evaluate(() => window.__story.bubbles().map((b) => ({ who: b.who, text: b.pages.join(' '), page: b.page, pages: b.pages.length, c: b.center, skip: b.skipAt(), scene: b.scene.scene.key })));
const chapter = () => p.evaluate(() => ({ ...window.__story.chapter }));
/** Tippt durch einen Kapitel-Moment. Gibt die Sprecher der Blasen zurück. */
const tapThrough = async (max = 8) => {
  const who = [];
  for (let k = 0; k < max; k++) {
    const bs = await bubbles();
    if (!bs.length) break;
    const bb = bs[bs.length - 1];
    if (bb.page === 0) who.push(bb.who);
    await tap(bb.c, 450);
  }
  return who;
};
// Erfolg-Tafeln (Tiefe 7000) fahren von oben herein und warten dabei absichtlich über dem Bildrand. Sie gehören nicht
// zu Postkarte oder Notizbuch und zählen deshalb nicht mit (`below`).
const outside = (scene, depth = 0, below = 7000) => p.evaluate(([sc, depth, below]) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const out = [];
  const walk = (o, d) => { const dd = Math.max(d, o.depth || 0); if (o.type === 'Text' && o.visible && o.text && dd >= depth && dd < below) { const bb = o.getBounds(); if (bb.x < -1 || bb.right > W + 1 || bb.y < -1 || bb.bottom > H + 1) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), y: Math.round(bb.y), b: Math.round(bb.bottom) }); } if (o.type === 'Container') o.list.forEach((c) => walk(c, dd)); };
  s.children.list.forEach((o) => walk(o, 0));
  return out;
}, [scene, depth, below]);
const missing = () => p.evaluate(() => [...(window.__i18n?.missing || [])]);

const base = { music: 0, sound: 0, lang: L };
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const story = (more = []) => ({ prolog: 'gesehen', later: 0, moments: [...MOMENTS, ...more], notes: [], cards: ['k1'], handover: 99 });
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 5000, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
const ORDER = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const HOST = { dorf: 'ilse', markt: 'freddzer', bio: 'flora', gross: 'rindolf', feinkost: 'camembert', bahnhof: 'pfiff' };
const lotsOf = (n, ...ids) => Array.from({ length: n }, (_, i) => ids[i] ?? null);
const goals = (n) => ORDER.map((_, i) => i < n);
const played = (o = {}) => shop({ day: 20, stars: 30, seen: 15, upgrades: { h_leitung: 1 }, tillAt: Date.now(), ...o });
/** Stand, in dem Markt i gerade eröffnet ist (gebaut, noch nicht betreten). Gespielt wird im Markt davor. */
const beforeOpening = (i, extra = {}) => {
  const shops = {};
  for (let k = 0; k < i - 1; k++) shops[ORDER[k]] = played();
  shops[ORDER[i]] = shop({});
  return {
    v: 3, mode: ORDER[i - 1], shops, stadt: 50000, know: 15, news: 15, miles: ORDER.slice(0, i).map((m) => `${m}-sterne`), started: true, sahne: 5 * i, sahneSpent: 0, perks: {},
    erfolge: ['tag1'], tutDone: true, won: false, marktOpen: true, hubSeen: true, ...base, ...played({ stars: 20 }),
    city: { built: { kuhweide: 1, wachhaus: 1 }, lots: lotsOf(38, 'kuhweide', 'wachhaus'), goals: goals(i), feste: [], kampf: { seen: true } },
    story: story(['wache', ...ORDER.slice(1, i).map((m) => `open-${m}`), ...ORDER.slice(0, i).map((_, k) => `fest-${k}`)]), ...extra,
  };
};
/** Großer Stand: alle Märkte gespielt, alle Viertel-Ziele erfüllt. */
const BIGLOTS = lotsOf(38, 'kuhweide', 'wachhaus', 'bauernhaus', 'bauernhaus', 'reihenhaus', 'schule', 'kuehlhaus', 'depot', 'bank', 'schreinerei', 'ziegelei', 'kaeserei', 'gaertnerei', 'glashuette', 'brunnen', 'rathaus');
const BIGBUILT = { kuhweide: 1, wachhaus: 1, bauernhaus: 2, reihenhaus: 1, schule: 1, kuehlhaus: 1, depot: 1, bank: 1, schreinerei: 1, ziegelei: 1, kaeserei: 1, gaertnerei: 1, glashuette: 1, brunnen: 1, rathaus: 1 };
const big = (city, st, extra = {}) => ({
  v: 3, mode: 'bahnhof', shops: Object.fromEntries(ORDER.slice(0, 6).map((m) => [m, played()])), stadt: 900000, know: 15, news: 15, miles: ORDER.map((m) => `${m}-sterne`), started: true,
  sahne: 30, sahneSpent: 0, perks: {}, erfolge: ['tag1'], tutDone: true, won: false, marktOpen: true, hubSeen: true, ...base, ...played(),
  city: { built: BIGBUILT, lots: BIGLOTS, goals: goals(7), feste: [], kampf: { seen: true }, ...city }, story: st, ...extra,
});

// ---------- 1. Markt-Eröffnungen: Der Gastgeber übergibt den Markt ----------
for (let i = 1; i < ORDER.length; i++) {
  const m = ORDER[i];
  await seed(beforeOpening(i));
  await toMap();
  check(!(await bubbles()).length, `${m}: Auf der Karte kommt noch nichts`);
  await p.evaluate((m) => window.__game.scene.getScene('Map').enter(m), m);
  await waitFor(async () => (await active()).includes('Shop'), 8000);
await nachFeier(p);
  await waitFor(async () => (await bubbles()).length > 0, 3000);
  // Seit 0.98 geht es durch die Ladentür: Tippen kann man erst, wenn sie offen ist.
  await waitFor(async () => !(await p.evaluate(() => !!document.getElementById('fahrt'))), 5000);
  const runs0 = (await chapter()).runs;
  let bs = await bubbles();
  const ch = await chapter();
  check(bs.length === 1 && bs[0].scene === 'Shop' && ch.scene === `open-${m}`, `${m}: Beim ersten Betreten kommt der Moment im Laden`, { n: bs.length, scene: ch.scene });
  check(bs[0]?.who === HOST[m], `${m}: Gastgeber ${HOST[m]} spricht zuerst`, bs[0]?.who);
  if (i === 2 || i === 4 || i === 6) { await p.waitForTimeout(700); await shot(`1_${m}`); }
  if (m === 'feinkost') {
    // Überspringen beendet den ganzen Moment
    check(!!bs[0].skip, `${m}: Blase hat „Überspringen“`);
    await tap(bs[0].skip, 500);
    check(!(await bubbles()).length && !(await chapter()).scene, `${m}: „Überspringen“ beendet den Moment`);
  } else {
    const who = [bs[0].who, ...(await tapThrough()).slice(1)];
    check(!(await bubbles()).length && !(await chapter()).scene, `${m}: Nach drei Blasen ist der Moment vorbei`, who);
    check(who.includes(HOST[m]) && who.length >= 2 && who.length <= 3, `${m}: zwei bis drei Blasen`, who);
    if (m === 'markt') check(who.includes('graf') && who.includes('pingel'), 'Supermarkt: Graf Schimmel versucht es bei Inspektor Pingel', who);
    if (m === 'bio' || m === 'gross') check((await chapter()).runs > runs0, `${m}: ein Milchdieb huscht durchs Bild`, (await chapter()).runs);
    if (m === 'bahnhof') check(who.includes('hanne'), 'Bahnhofsmarkt: Oma Hanne kommt zu Besuch', who);
  }
  const s = await sv();
  check(s.story.moments.includes(`open-${m}`), `${m}: Moment ist gemerkt`);
  // Zweites Betreten: nichts mehr
  await p.evaluate(() => { const sc = window.__game.scene.getScene('Shop'); sc.scene.restart(sc.stats); });
  await p.waitForTimeout(1200);
  check(!(await bubbles()).length, `${m}: Beim zweiten Betreten kommt der Moment nicht mehr`);
  check(!(await outside('Shop', 6000)).length, `${m}: Blasen passen ins Bild`, await outside('Shop', 6000));
}

// ---------- 2. Alle sieben Viertelfeste: Moment, Lieferwagen, Postkarte ----------
await seed(big({ feste: [0, 1, 2, 3, 4, 5, 6] }, story(['wache', 'open-dorf', 'open-markt', 'open-bio', 'open-gross', 'open-feinkost', 'open-bahnhof'])));
await toMap();
for (let i = 0; i < 7; i++) {
  const fb = await waitFor(() => p.evaluate(() => !!window.__game.scene.getScene('Map').festBox), 8000);
  check(fb, `Viertelfest ${i}: Fest erscheint`);
  await p.waitForTimeout(600);
  await press('Map', T.weiter);
  await waitFor(async () => (await bubbles()).length > 0, 3000);
  check((await chapter()).scene === `fest-${i}`, `Viertelfest ${i}: danach der Kapitel-Moment`, (await chapter()).scene);
  if (i === 2) await shot('2_fest_moment');
  const who = await tapThrough();
  check(who.length === 2, `Viertelfest ${i}: zwei Blasen`, who);
  const pc = await waitFor(async () => { const c = await chapter(); return c.postcard && (await p.evaluate(() => window.__story.chapterHits.length)) ? c.postcard : ''; }, 4000);
  check(pc === `karte${i + 1}`, `Viertelfest ${i}: Der Lieferwagen bringt die Postkarte`, pc);
  await p.waitForTimeout(500);
  if (i === 0 || i === 4) await shot(`3_postkarte${i + 1}`);
  const outPc = await outside('Map', 6000);
  check(!outPc.length, `Postkarte ${i + 1}: Text passt ins Bild`, outPc);
  check((await sv()).story.cards.includes(`karte${i + 1}`), `Postkarte ${i + 1} liegt im Notizbuch`);
  const go = await p.evaluate(() => window.__story.chapterHits.find((h) => h.id === 'postcard'));
  await tap(go, 900);
  check(!(await chapter()).postcard, `Postkarte ${i + 1}: „Ins Notizbuch“ schließt sie`);
}
await p.waitForTimeout(800);
let s = await sv();
check(s.city.feste.length === 0 && ORDER.every((_, i) => s.story.moments.includes(`fest-${i}`)), 'Alle Feste gefeiert, alle Momente gemerkt', s.city.feste);
check(!(await p.evaluate(() => window.__game.scene.getScene('Map').busy)), 'Danach ist die Karte wieder frei');
// Notizbuch: Postkarten an ihren Kapiteln
await p.evaluate(() => window.__game.scene.getScene('Map').closeCard?.(false));
await p.evaluate(() => window.__game.scene.getScene('Map').openMenu(false));
await p.waitForTimeout(500);
const nb = await p.evaluate(() => window.__game.scene.getScene('Map').hubBtns.find((x) => x.id === 'notizbuch'));
await tap(nb, 600);
const hit = (id) => p.evaluate((id) => window.__story.notebookHits.find((h) => h.id === id), id);
await tap(await hit('tab1'), 500);
let hits = await p.evaluate(() => window.__story.notebookHits.map((h) => h.id));
check(hits.filter((h) => h.startsWith('postcard:')).length === 7, 'Notizbuch „Geschichte“: sieben Postkarten an ihren Kapiteln', hits.filter((h) => h.startsWith('postcard:')));
await shot('4_notizbuch');
check(!(await outside('Map', 5600)).length, 'Notizbuch mit Postkarten: Text passt ins Bild', await outside('Map', 5600));
await tap(await hit('postcard:karte3'), 500);
hits = await p.evaluate(() => window.__story.notebookHits.map((h) => h.id));
const nbText = await p.evaluate(() => { const out = []; const walk = (o) => { if (o.type === 'Text' && o.visible && (o.depth ?? 0) >= 5600) out.push(o.text); if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene('Map').children.list.forEach(walk); return out; });
const want3 = await p.evaluate(() => window.__story.POSTCARDS[2]);
check(hits.includes('zurueck') && nbText.length >= 3, 'Tipp auf die Postkarte zeigt sie groß', nbText.slice(0, 4));
await shot('5_notizbuch_karte');
check(!(await outside('Map', 5600)).length, 'Postkarte im Notizbuch passt ins Bild', await outside('Map', 5600));
check(!!want3 && want3.pic === 'stadt', 'Dritte Postkarte: aus der großen Stadt', want3?.pic);

// ---------- 3. Erster Besuch der Milchwache ----------
await seed(big({ kampf: { seen: false } }, story(['open-dorf', 'open-markt', 'open-bio', 'open-gross', 'open-feinkost', 'open-bahnhof', 'fest-0', 'fest-1', 'fest-2', 'fest-3', 'fest-4', 'fest-5', 'fest-6'])));
await toMap();
await p.evaluate(() => window.__game.scene.getScene('Map').scene.start('Battle'));
await waitFor(async () => (await bubbles()).length > 0, 5000);
let ch = await chapter();
let bs = await bubbles();
check(ch.scene === 'wache' && bs[0]?.scene === 'Battle', 'Milchwache: erst der Kapitel-Moment', ch.scene);
check(ch.runs > 0, 'Der Ratzenkönig huscht mit der Milch durchs Bild', ch.runs);
check(!(await p.evaluate(() => window.__game.scene.getScene('Battle').sheetObjs.length)), 'Die Einführung wartet');
await p.waitForTimeout(700);
await shot('6_wache');
let who = await tapThrough();
check(who.includes('graf') && who[0] === 'jacki', 'Jacki und Graf Schimmel sprechen', who);
const intro = await waitFor(() => p.evaluate(() => window.__game.scene.getScene('Battle').sheetObjs.length > 0), 3000);
check(intro, 'Danach kommt die Einführung der Milchwache');
s = await sv();
check(s.city.kampf.seen && s.story.moments.includes('wache'), 'Wache gesehen, Moment gemerkt');

// ---------- 4. Finale am Milchwerk, Graf an der Käserei ----------
const allFest = ['wache', 'open-dorf', 'open-markt', 'open-bio', 'open-gross', 'open-feinkost', 'open-bahnhof', 'fest-0', 'fest-1', 'fest-2', 'fest-3', 'fest-4', 'fest-5', 'fest-6'];
await seed(big({ built: { ...BIGBUILT, milchwerk: 1 }, fest: false }, { ...story(allFest), cards: ['k1', 'karte1', 'karte2', 'karte3', 'karte4', 'karte5', 'karte6', 'karte7'] }));
await toMap();
check(!(await p.evaluate(() => !!window.__game.scene.getScene('Map').graf)), 'Vor dem Finale steht kein Graf an der Käserei');
await waitFor(() => p.evaluate(() => !!window.__game.scene.getScene('Map').festBox), 8000);
await p.waitForTimeout(600);
await tap(await p.evaluate(() => window.__game.scene.getScene('Map').festGo), 950);
await press('Map', T.spielen);
await waitFor(async () => (await bubbles()).length > 0, 3000);
ch = await chapter();
check(ch.finale && ch.scene === 'finale', 'Nach dem Fest am Milchwerk: das Finale', ch);
const figs = await p.evaluate(() => window.__game.scene.getScene('Map').children.list.filter((o) => o.who && (o.depth ?? 0) >= 6400).map((o) => o.who));
check(['jacki', 'hanne', 'graf', 'pingel', 'ilse', 'freddzer', 'flora', 'rindolf', 'camembert', 'pfiff'].every((w) => figs.includes(w)), 'Im Finale stehen alle Figuren', figs);
await p.waitForTimeout(500);
await shot('7_finale');
const moodNow = () => p.evaluate(() => window.__game.scene.getScene('Map').children.list.find((o) => o.who === 'graf' && (o.depth ?? 0) >= 6400)?.mood);
for (let k = 0; k < 6 && (await moodNow()) !== 'kaese'; k++) {
  bs = await bubbles();
  if (!bs.length) break;
  await tap(bs[0].c, 500);
}
const grafMood = await moodNow();
check(grafMood === 'kaese', 'Graf Schimmel setzt die Kochmütze auf', grafMood);
await p.waitForTimeout(400);
await shot('8_kaesemeister');
await tapThrough();
await p.waitForTimeout(600);
ch = await chapter();
s = await sv();
check(!ch.finale && !ch.scene && s.story.moments.includes('finale') && s.city.fest, 'Finale vorbei und gemerkt', { ch, fest: s.city.fest });
check(s.story.cards.includes('finale'), 'Finale steht im Notizbuch');
check(!(await p.evaluate(() => window.__game.scene.getScene('Map').busy)), 'Danach ist die Karte wieder frei');
let g = await p.evaluate(() => window.__game.scene.getScene('Map').probeGraf());
check(!!g, 'Graf Schimmel steht an der Käserei');
await p.waitForTimeout(700);
g = await p.evaluate(() => window.__game.scene.getScene('Map').probeGraf());
check(g && g.alpha > 0.9, 'Im nahen Zoom ist er zu sehen', g);
await tap(g, 600);
ch = await chapter();
check(!!ch.graf && (L === 'de' || !/Käse/.test(ch.graf)), 'Ein Tipp auf ihn zeigt einen Satz', ch.graf);
await shot('9_graf_kaeserei');
const z = await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.setView(m.view.x, m.view.y, 0.6); m.apply(); return +m.graf.img.alpha.toFixed(2); });
check(z === 0, 'Von weiter weg ist der Graf nicht zu sehen', z);
// Fest noch einmal: kein zweites Finale
await toMap();
check(!(await bubbles()).length && !(await chapter()).finale, 'Beim nächsten Öffnen kein zweites Finale');

// ---------- 5. Alter Stand, durchgespielt, von vor 0.53 ----------
const old = big({ built: { ...BIGBUILT, milchwerk: 1 }, fest: true }, undefined);
delete old.story;
await seed(old);
await toMap();
await p.waitForTimeout(1200);
s = await sv();
const all = ['wache', 'open-dorf', 'open-markt', 'open-bio', 'open-gross', 'open-feinkost', 'open-bahnhof', 'fest-0', 'fest-1', 'fest-2', 'fest-3', 'fest-4', 'fest-5', 'fest-6', 'finale'];
check(all.every((id) => s.story.moments.includes(id)), 'Alter Stand: alle Kapitel-Momente liegen hinter ihm', all.filter((id) => !s.story.moments.includes(id)));
check([1, 2, 3, 4, 5, 6, 7].every((n) => s.story.cards.includes(`karte${n}`)) && s.story.cards.includes('finale'), 'Alter Stand: alle Postkarten und das Finale im Notizbuch', s.story.cards);
const jb = (await bubbles()).filter((x) => x.scene === 'Map');
check(!(await chapter()).scene && !(await chapter()).finale, 'Alter Stand: kein Kapitel-Moment auf der Karte', jb.map((x) => x.who));
check(!!(await p.evaluate(() => window.__game.scene.getScene('Map').probeGraf())), 'Alter Stand: Graf an der Käserei');

// ---------- 6. Mit ?titel: keine Kapitel ----------
await seed(beforeOpening(1), `${URL0}?titel`);
await toMap();
await p.evaluate(() => window.__game.scene.getScene('Map').enter('dorf'));
await waitFor(async () => (await active()).includes('Shop'), 8000);
await nachFeier(p);
await p.waitForTimeout(1200);
check(!(await bubbles()).length && !(await chapter()).scene, 'Mit ?titel: kein Gastgeber-Moment');
await seed(big({ built: { ...BIGBUILT, milchwerk: 1 }, fest: true }, story(all)), `${URL0}?titel`);
await toMap();
check(!(await p.evaluate(() => window.__game.scene.getScene('Map').graf)), 'Mit ?titel: kein Graf an der Käserei');

const miss = await missing();
check(!miss.length, 'Keine fehlenden Übersetzungen', miss);
const table = await p.evaluate(() => window.__story && window.__i18n ? [] : ['fehlt']);
check(!table.length, 'Testzugang vorhanden');
check(!errs.length, 'Keine Fehler im Browser', errs.slice(0, 5));
await b.close();
console.log(fails.length ? `FEHLER (${fails.length}): ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
