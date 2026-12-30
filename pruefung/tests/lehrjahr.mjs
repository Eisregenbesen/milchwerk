// Tutorial-Laden (0.54): neues Spiel, Prolog überspringen, erster Tag mit sechs kurzen Schritten (Uhr steht, solange Jacki
// spricht), drei Sterne, Jacki jubelt, erster Kauf mit Finger, kurze Morgentafel. Danach alle Jacki-Momente im Spieltag mit
// erzwungenem Auslöser: Blase genau einmal, Text höchstens zwei Zeilen je Seite, Uhr steht, Überspringen geht, Karte im
// Notizbuch, beim zweiten Mal keine Blase. Kontrolle mit Inspektor Pingel. Graf Schimmel lugt ins Fenster. Drehen mitten in
// einer Blase. Erster Helfer und erster Sortierer im Laden, seit 0.99.4 an zwei Abenden: Am Abend erklärt Jacki höchstens eins. Mit `?titel` bleibt die alte Morgentafel und Jacki schweigt.
//   node tests/lehrjahr.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Lj<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
import { nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const TALL = { width: 720, height: 1280 }, WIDE = { width: 1280, height: 720 };
const VP = fmt === 'port' ? TALL : WIDE;
const OTHER = fmt === 'port' ? WIDE : TALL;
const tag = `Lj${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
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
const T = {
  start: { de: 'Spiel starten', en: 'Start game', es: 'Empezar a jugar', ru: 'Начать игру' }[L],
  shift: { de: '^Schicht starten$', en: '^Start shift$', es: '^Empezar turno$', ru: '^Начать смену$' }[L],
  next: { de: '^Nächster Tag$', en: '^Next day$', es: '^Día siguiente$', ru: '^Следующий день$' }[L],
  neu: { de: 'Heute neu: ', en: 'New today: ', es: 'Novedad de hoy: ', ru: 'Сегодня новое: ' }[L],
  ordnung: { de: 'Ordnungsbonus', en: 'Tidy bonus', es: 'Prima de orden', ru: 'Бонус за порядок' }[L],
  eil: { de: 'Eilbestellungen', en: 'Rush orders', es: 'Pedidos urgentes', ru: 'Срочные заказы' }[L],
  eilAlt: { de: 'Neu: Eilbestellungen!', en: 'New: rush orders!', es: 'Nuevo: ¡pedidos urgentes!', ru: 'Новое: срочные заказы!' }[L],
  geschenk: { de: 'Zum ersten Bon schenke ich dir ein Ladenschild!', en: 'Your first receipt! Pick a shop sign, my treat.', es: '¡Por tu primer recibo te regalo un letrero!', ru: 'В честь первого чека я дарю тебе вывеску!' }[L],
  schild: { de: '^Schild anbringen$', en: '^Hang sign$', es: '^Colgar letrero$', ru: '^Повесить вывеску$' }[L],
  pingel: { de: 'Inspektor Pingel', en: 'Inspector Pingel', es: 'Inspector Pingel', ru: 'Инспектор Пингель' }[L],
  jacki: { de: 'Jacki', en: 'Jacki', es: 'Jacki', ru: 'Джеки' }[L],
};
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 350) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const drag = async (a, z) => { const A = await page(a), Z = await page(z); await p.mouse.move(A.x, A.y); await p.mouse.down(); await p.mouse.move(Z.x, Z.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(450); };
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor'));
const story = () => p.evaluate(() => window.__save().story);
const seed = (s, url = URL0) => laden(p, KEY, s, { url, ms: 1400 });
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  const s = window.__game.scene.getScene(sc);
  const hit = (o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re).test(t.text));
  let found = null;
  const walk = (o, ox, oy) => { if (found) return; if (hit(o)) { found = { x: ox + o.x, y: oy + o.y }; return; } if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
const press = async (scene, re) => { const o = await btn(scene, re); check(!!o, `Knopf „${re}“ in ${scene}`); if (o) await tap(o); return !!o; };
/** Der Spieltag und Jackis Blase. */
const G = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  const b = window.__story.bubbles().find((x) => x.scene === s);
  const W = s.scale.width, H = s.scale.height;
  return {
    active: window.__game.scene.isActive('Game'), tut: s.tut, running: s.running, time: s.timeLeft, talk: s.talkNow, next: s.talkNext, calm: s.calm,
    head: s.head ? { vis: s.head.visible, mood: s.head.mood } : null, grafDone: s.grafDone, startNew: s.startNew, W, H,
    b: b && {
      text: b.text.text, page: b.page, pages: b.pages.length, lines: b.text.getWrappedText(b.text.text).length, who: b.who, target: b.target, source: b.source,
      skip: b.skipAt(), b0: b.buttonAt(0), center: b.center, names: b.container.list.filter((o) => o.type === 'Text').map((o) => o.text),
    },
  };
});
const bubbleOutside = () => p.evaluate(() => {
  const out = [];
  for (const b of window.__story.bubbles()) {
    const W = b.scene.scale.width, H = b.scene.scale.height;
    const box = b.container.getBounds();
    if (box.x < -1 || box.right > W + 1 || box.y < -1 || box.bottom > H + 1) out.push({ box: [Math.round(box.x), Math.round(box.y), Math.round(box.right), Math.round(box.bottom)] });
    b.container.list.forEach((o) => { if (o.type === 'Text' && o.visible && o.text) { const bb = o.getBounds(); if (bb.x < box.x - 1 || bb.right > box.right + 1) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), box: [Math.round(box.x), Math.round(box.right)] }); } });
  }
  return out;
});
/** Wartet, bis keine Ware mehr fliegt (unter Last brauchen die Bewegungen länger). */
const settle = async () => { for (let k = 0; k < 20; k++) { if (!(await p.evaluate(() => window.__game.scene.getScene('Game').items.some((i) => i.st === 'fly')))) return; await p.waitForTimeout(150); } };
const inside = (pt, g) => !!pt && pt.x >= 0 && pt.y >= 0 && pt.x <= g.W && pt.y <= g.H;
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const base = { music: 0, sound: 0, lang: L };
const STORY = (moments) => ({ prolog: 'gesehen', later: 0, moments, notes: [], cards: [], handover: 0 });
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 1, news: 1, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, ...base, ...shop({}), ...o });
const NOTE = { ordnung: 'ordnung', eil: 'eil', joghurt: 'joghurt', gross: 'gross', ereignis: 'ereignis', noergler: 'kundschaft', schnapper: 'kundschaft', stamm: 'kundschaft', pfand: 'pfand', kuehl: 'kuehl', mittag: 'mittag', angebot: 'angebot', vor: 'vor', kontrolle: 'kontrolle', doppel: 'doppel' };

// ---------- 1. Neues Spiel: Prolog überspringen, der erste Tag mit Jacki ----------
await seed(base);
await press('Menu', T.start);
await waitFor(async () => (await active()).includes('Prolog'));
const skip = await p.evaluate(() => { const s = window.__game.scene.getScene('Prolog'); const z = s.children.list.filter((o) => o.type === 'Zone' && o.input && o.width < 600); const t = z[z.length - 1]; return { x: t.x, y: t.y }; });
await tap(skip, 1400);
check(JSON.stringify(await active()) === '["Game"]', 'Prolog überspringen führt in den ersten Tag', await active());
const S0 = `window.__game.scene.getScene('Game')`;
const tutSt = () => p.evaluate(`(() => { const s = ${S0}; const sh = s.shelves[0]; return { tut: s.tut, items: s.items.map(i => ({ x: i.x, y: i.y, sour: i.sour })), slot0: s.slotPos(sh, 0), order: s.orders.filter(Boolean).map(o => ({ x: o.box.x, y: o.box.y }))[0], trash: { x: s.trashImg.x, y: s.trashImg.y } }; })()`);
const stepCheck = async (n) => {
  const g = await G();
  const t0 = g.time;
  await p.waitForTimeout(500);
  const g2 = await G();
  check(g.tut === n && !!g.b, `Erster Tag: Schritt ${n} mit Jackis Blase`, { tut: g.tut });
  check(g.b && g.b.pages === 1 && g.b.lines <= 2, `Schritt ${n}: höchstens zwei Zeilen, eine Seite`, g.b && { pages: g.b.pages, lines: g.b.lines, text: g.b.text });
  check(g2.time === t0 && !g2.running, `Schritt ${n}: Uhr steht`, { t0, t1: g2.time });
  check(!g.head || !g.head.vis, `Schritt ${n}: Jackis Kopf im Fenster ist versteckt`);
  const out = await bubbleOutside();
  check(!out.length, `Schritt ${n}: Blase passt ins Bild`, out);
  return g;
};
await waitFor(async () => (await G()).tut === 1);
let g = await stepCheck(1);
check(g.b && g.b.names.includes(T.jacki), 'Namensschild „Jacki“', g.b && g.b.names);
await shot('1_tag1');
await settle();
let s = await tutSt(); await drag(s.items[0], s.slot0);
await waitFor(async () => (await G()).tut === 2, 2000);
await stepCheck(2);
await settle();
s = await tutSt(); await drag(s.items[0], { x: s.slot0.x - 10, y: s.slot0.y }); await p.waitForTimeout(400);
await waitFor(async () => (await G()).tut >= 3, 2000);
if ((await G()).tut === 3) { s = await tutSt(); await drag(s.items[0], s.slot0); await p.waitForTimeout(400); }
await waitFor(async () => (await G()).tut === 4, 2000);
g = await stepCheck(4);
check(!!g.b.target, 'Schritt 4: Finger zeigt auf die Bestellung', g.b.target);
await shot('2_tag1_bestellung');
s = await tutSt(); await tap(s.order, 1400);
await waitFor(async () => (await G()).tut === 5, 2000);
await stepCheck(5);
await settle();
await waitFor(() => p.evaluate(() => window.__game.scene.getScene('Game').items.some((i) => i.sour)), 2500);
s = await tutSt(); await drag(s.items.find((i) => i.sour) || s.items[0], s.trash);
await waitFor(async () => (await G()).tut === 6, 2000);
g = await stepCheck(6);
await shot('3_tag1_ende');
check(!!g.b.b0, 'Schritt 6: Knopf zum Starten der Schicht');
// Rechts unten auf den Knopf: Bis 0.99 reagierte nur sein linkes oberes Viertel.
if (g.b.b0) await tap({ x: g.b.b0.x + 60, y: g.b.b0.y + 14 }, 600);
g = await G();
check(g.running && g.tut === 0 && !g.b, 'Nach dem Einstieg läuft die Schicht', { running: g.running, tut: g.tut });
check(g.calm === true, 'Erster Tag ist ruhiger (CALM_DAY)');
check(!!g.head && g.head.vis, 'Jackis Kopf schaut ins Fenster');
check((await story()).moments.includes('tag1') && (await story()).notes.includes('grundlagen'), 'Erster Tag gemerkt, Grundlagen im Notizbuch');
// Den Tag abkürzen. Genug Taler, damit der erste Ausbau bezahlbar ist.
await p.evaluate(`(() => { const s = ${S0}; window.__save().taler += 300; s.timeLeft = 0.3; })()`);
await waitFor(async () => (await active()).includes('Shop'), 6000);
await nachFeier(p);
await p.waitForTimeout(1600);
const sh = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Shop');
  const b = window.__story.bubbles().find((x) => x.scene === s);
  const jacki = s.children.list.filter((o) => o.who === 'jacki').length;
  return { stars: s.stats.stars, jacki, coach: s.coachOn, wahl: s.wahl, spots: s.spots, b: b && { text: b.text.text, pages: b.pages.length, target: b.target, skip: b.skipAt() } };
});
check(sh.stars === 3, 'Erster Tag mit drei Sternen', sh.stars);
check(sh.jacki >= 1, 'Am Abend jubelt Jacki neben den Sternen', sh.jacki);
check(sh.coach === 'kauf' && !!sh.b, 'Erster Kauf: Jacki erklärt Sterne', sh.coach);
const cheapest = sh.wahl === 'u:kombo' && sh.spots.kauf;
check(sh.b && sh.b.target && cheapest && Math.abs(sh.b.target.x - cheapest.x) < 2 && Math.abs(sh.b.target.y - cheapest.y) < 10, 'Der günstigste Ausbau (Flinke Finger) ist gewählt, der Finger zeigt auf den Kaufknopf', { target: sh.b && sh.b.target, cheapest });
check(!!(sh.b && sh.b.skip), 'Erster Kauf: Überspringen da');
check(!(await bubbleOutside()).length, 'Blase im Laden passt ins Bild', await bubbleOutside());
await shot('4_abend_erster_kauf');
if (sh.b && sh.b.target) await tap(sh.b.target, 900);
const after = await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); return { coach: s.coachOn, bubbles: window.__story.bubbles().length, kombo: window.__save().upgrades.kombo || 0 }; });
check(after.kombo === 1 && !after.coach && after.bubbles === 0, 'Kauf beendet den Moment', after);
check((await story()).moments.includes('kauf'), 'Erster Kauf gemerkt');
// Seit 0.99.35 schenkt Oma Hanne zum ersten Bon ein Ladenschild: Ihre Tafel kommt vor dem nächsten Tag, die Wahl kostet nichts.
await press('Shop', T.next);
await waitFor(() => btn('Shop', T.schild), 5000);
const hanne = await p.evaluate(() => window.__game.scene.getScene('Shop').children.list.filter((o) => o.type === 'Text' && o.visible && o.depth > 5650).map((o) => o.text));
check(hanne.includes(T.geschenk) && JSON.stringify(await active()) === '["Shop"]', 'Vor dem zweiten Tag schenkt Oma Hanne ein Ladenschild', hanne);
await shot('4b_ladenschild');
const taler0 = await p.evaluate(() => window.__save().taler);
await press('Shop', T.schild);
const stil = await p.evaluate(() => ({ taler: window.__save().taler, hof: window.__save().stil.laeden.hof }));
check(stil.taler === taler0 && stil.hof?.an.schild === 1 && stil.hof.gekauft.schild.join() === '1', 'Das Ladenschild ist geschenkt und hängt', { taler0, ...stil });
// Nächster Morgen: Die neue Stufe steht in einer Zeile mit Bild.
await waitFor(async () => (await G()).active, 3000);
await p.waitForTimeout(600);
g = await G();
check(JSON.stringify(g.startNew) === JSON.stringify([T.neu + T.ordnung]), 'Morgentafel: Neues in einer Zeile', g.startNew);
await shot('5_morgentafel_kurz');

// ---------- 2. Alle Momente im Spieltag (Stufe 14, Sortierer da) ----------
const day = 20;
await seed(v3({
  // Seit 0.55 ist der Hofladen mit 20 Sternen geschafft: Das Spiel beginnt dann auf der Karte, die Übergabe (0.56) ist längst vorbei.
  // Der Hofladen wird von der Karte aus gespielt, deshalb startet der Tag aus der laufenden Szene.
  day, stars: 26, seen: 14, know: 14, news: 14, level: 6, xp: 1900, taler: 500, upgrades: { s_milch: 1 }, eventDay: day, eventId: 'hitze+schule',   // seit 0.99.5: die Doppelkarte von heute, schon gewählt
  story: { ...STORY(['tag1', 'kauf', 'helfer', 'sortierer']), handover: 99 },
}));
await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
await p.waitForTimeout(1500);
await press('Game', T.shift);
await p.waitForTimeout(400);
const ALL = ['kh-uhr', 'ereignis', 'doppel', 'angebot', 'eil', 'gross', 'noergler', 'schnapper', 'stamm', 'vor', 'pfand', 'kuehl', 'mittag', 'kontrolle', 'ordnung', 'joghurt'];
const got = [];
const force = (id) => p.evaluate((id) => {
  const s = window.__game.scene.getScene('Game');
  const kinds = ['eil', 'gross', 'noergler', 'schnapper', 'stamm', 'vor'];
  if (kinds.includes(id)) {
    let slot = s.orders.indexOf(null);
    if (slot < 0) { s.closeOrder(s.orders.find((o) => o && !kinds.includes(o.kind)) || s.orders[0], -40); slot = s.orders.indexOf(null); }
    s.addOrder({ slot, kind: id, counts: [[s.products[0], 1]], pay: 10, max: 30, patience: 30, title: 'Test', face: 'face_1' });
  } else if (id === 'pfand') s.bringEmpties(s.crate.centerX - 220, s.crate.centerY - 60, 1);
  else if (id === 'kuehl' || id === 'joghurt') {
    const keep = s.products;
    const input = ['vollmilch', 'fettarm'];
    const want = keep.filter((p) => (id === 'kuehl' ? p.group === 'kuehl' : input.includes(p.id)));
    for (const p of want) { const sh = s.stockOf(p); while (sh.items.length > 1) sh.items.pop().destroy(); s.relayout(sh); }
    s.products = want;
    try { s.deliver(); } finally { s.products = keep; }
  } else if (id === 'mittag') { s.hour = 11; s.tick(); }
  else if (id === 'kontrolle') s.inspectAt = 0;
  else if (id === 'ordnung') {
    const p0 = s.products[0];
    const x = s.crate.centerX - 300, y = s.crate.centerY - 40;
    s.spawn(p0, 6, x, y, x, y, 0); s.spawn(p0, 6, x + 24, y, x + 24, y, 0);
    const last = s.items[s.items.length - 1];
    s.time.delayedCall(600, () => { if (last.active && !last.sour) s.makeSour(last); });
  } else if (id === 'sortierer-greift') {
    const p0 = s.products.find((p) => p.group === 'milch');
    const sh = s.stockOf(p0); while (sh.items.length > 2) sh.items.pop().destroy(); s.relayout(sh);
    s.spawn(p0, 6, s.crate.centerX - 260, s.crate.centerY - 80, s.crate.centerX - 260, s.crate.centerY - 80, 0);
  }
  return true;
}, id);
let rounds = 0;
let skipNext = false;
const shots = new Set(['ereignis', 'eil', 'joghurt', 'kontrolle', 'pfand', 'kuehl', 'sortierer-greift']);
while (got.length < ALL.length && rounds++ < 80) {
  g = await G();
  if (!g.active) { check(false, 'Spieltag endete vor allen Momenten', await active()); break; }
  if (!g.talk) {
    const todo = ALL.find((id) => !got.includes(id) && !['kh-uhr', 'ereignis', 'doppel', 'angebot'].includes(id));
    if (!todo) { await p.waitForTimeout(300); continue; }
    // Damit der Tag nicht vorher endet: Uhr zurückdrehen.
    await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); if (s.timeLeft < 50) s.timeLeft = 80; });
    await force(todo);
    await waitFor(async () => (await G()).talk, todo === 'kontrolle' || todo === 'sortierer-greift' || todo === 'ordnung' ? 5000 : 2500);
    if (!(await G()).talk) { console.log('  (kein Moment nach', todo, ')'); if (rounds > 70) break; }
    continue;
  }
  const id = g.talk;
  check(!got.includes(id), `Moment „${id}“ kommt nur einmal`);
  got.push(id);
  const t0 = g.time;
  await p.waitForTimeout(500);
  g = await G();
  check(g.time === t0 && !g.running, `${id}: Uhr steht`, { t0, t1: g.time });
  check(!!g.b && (!g.head || !g.head.vis), `${id}: Blase da, Kopf im Fenster versteckt`);
  if (!g.b) continue;
  if (id === 'kontrolle') check(g.b.who === 'pingel' && g.b.names.includes(T.pingel), 'Kontrolle: Inspektor Pingel spricht', { who: g.b.who, names: g.b.names });
  else check(g.b.who === 'jacki', `${id}: Jacki spricht`, g.b.who);
  if (['eil', 'gross', 'noergler', 'schnapper', 'stamm', 'vor', 'pfand', 'kuehl', 'joghurt', 'kontrolle', 'sortierer-greift'].includes(id)) {
    check(inside(g.b.target, g), `${id}: Finger zeigt ins Bild`, g.b.target);
  }
  const out = await bubbleOutside();
  check(!out.length, `${id}: Blase passt ins Bild`, out);
  if (shots.has(id)) await shot(`6_moment_${id}`);
  if (id === 'joghurt') {
    check(!!g.b.source && !!g.b.skip, 'Joghurtbereiter: Finger zieht Milch in die Maschine, Überspringen da', { source: g.b.source });
    // Blättern bis zur letzten Seite, dann die Handlung.
    for (let k = 0; k < 4 && g.b && g.b.page < g.b.pages - 1; k++) { await tap(g.b.center, 300); g = await G(); }
    check(g.talk === 'joghurt', 'Joghurtbereiter wartet auf die Handlung', g.talk);
    await settle();
    // Auf jeder Milch liegt andere Ware (kommt bei vollen Lieferungen vor): Der Finger zeigt trotzdem auf eine, die man greifen kann.
    await p.evaluate(() => {
      const s = window.__game.scene.getScene('Game'), milch = ['vollmilch', 'fettarm'], fremd = s.products.find((q) => !milch.includes(q.id));
      s.items.filter((i) => i.st === 'pile' && milch.includes(i.product.id)).forEach((m) => s.spawn(fremd, 6, m.x + 20, m.y + 6, m.x + 20, m.y + 6, 0));
    });
    await p.waitForTimeout(700);
    await settle();
    g = await G();
    if (g.b && g.b.source) await drag(g.b.source, g.b.target);
    await waitFor(() => p.evaluate(() => window.__game.scene.getScene('Game').talkNow !== 'joghurt'), 2000);
    const after = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); return { talk: s.talkNow, cooking: s.stations.some((x) => x.left > 0) }; });
    check(after.talk !== 'joghurt' && after.cooking, 'Milch in der Maschine beendet den Moment', after);
  } else if (skipNext && g.b.skip) {
    await tap(g.b.skip, 400);
  } else {
    // Weiterblättern: jede Seite höchstens zwei Zeilen.
    for (let k = 0; k < 6; k++) {
      g = await G();
      if (g.talk !== id || !g.b) break;
      if (g.b.lines > 2) check(false, `${id}: Seite ${g.b.page + 1} hat mehr als zwei Zeilen`, g.b.text);
      await tap(g.b.center, 350);
    }
  }
  skipNext = !skipNext;
  await p.waitForTimeout(300);
  g = await G();
  check(g.talk !== id, `${id}: Blase geht zu`, g.talk);
  const st = await story();
  check(st.moments.includes(id), `${id}: gemerkt`);
  if (NOTE[id]) check(st.notes.includes(NOTE[id]), `${id}: Karte „${NOTE[id]}“ im Notizbuch`, st.notes);
}
check(ALL.every((id) => got.includes(id)), 'Alle Momente kamen', { fehlt: ALL.filter((id) => !got.includes(id)) });
// Beim zweiten Mal keine Blase.
await waitFor(async () => !(await G()).talk, 3000);
for (const id of ['eil', 'mittag', 'pfand']) {
  await force(id);
  await p.waitForTimeout(700);
  g = await G();
  check(!g.talk && !g.b && g.running, `${id}: beim zweiten Mal keine Blase`, { talk: g.talk });
}

// Wie ein Sortierer arbeitet, sagt Jacki einmal: abends beim Kauf oder, wenn das ausfiel, wenn er zum ersten Mal zugreift (seit 0.99.4).
await p.waitForTimeout(400);
await force('sortierer-greift');
await p.waitForTimeout(5000);
check(!(await story()).moments.includes('sortierer-greift'), 'Am Abend erklärt: kein zweites Mal im Spieltag', (await story()).moments);
await seed(v3({ day, stars: 26, seen: 14, know: 14, news: 14, level: 6, xp: 1900, taler: 500, upgrades: { s_milch: 1 }, eventDay: day, eventId: 'schule', story: { ...STORY(['tag1', 'kauf', 'helfer', 'khelfer', ...ALL]), handover: 99 } }));
await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
await p.waitForTimeout(1500);
await press('Game', T.shift);
await p.waitForTimeout(400);
await force('sortierer-greift');
await waitFor(async () => (await G()).talk, 6000);
g = await G();
check(g.talk === 'sortierer-greift' && !!g.b && g.b.who === 'jacki' && inside(g.b.target, g) && !(await bubbleOutside()).length, 'Ohne die Erklärung am Abend: Der Sortierer greift zu, Jacki erklärt ihn', { talk: g.talk, b: g.b && g.b.text });
await shot('6_moment_sortierer-greift');
for (let k = 0; k < 4 && (await G()).talk; k++) { const q = await G(); if (q.b) await tap(q.b.center, 350); }

// ---------- 3. Jacki im Fenster, Graf Schimmel, Drehen mitten in einer Blase ----------
await seed(v3({ day: 6, stars: 4, seen: 3, know: 3, news: 3, level: 1, xp: 200, story: STORY(['tag1', 'kauf', 'helfer', 'sortierer', 'ordnung', 'khelfer']) }));
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
await p.waitForTimeout(1500);
await press('Game', T.shift);
await p.waitForTimeout(800);
g = await G();
check(g.head && g.head.vis && g.head.mood === 'freut', 'Jackis Kopf im Fenster freut sich', g.head);
const sour = (n) => p.evaluate((n) => {
  const s = window.__game.scene.getScene('Game');
  for (let k = 0; k < n; k++) { const p0 = s.products[0]; const x = 120 + k * 60, y = s.crate ? s.crate.centerY - 40 : (s.scale.height - 200); s.spawn(p0, 4, x, y, x, y, 0); }
  s.time.delayedCall(550, () => { s.items.filter((i) => !i.sour).slice(-n).forEach((i) => s.makeSour(i)); });
}, n);
await sour(1);
await waitFor(async () => (await G()).head?.mood === 'erschrickt', 2500);
g = await G();
check(g.head && g.head.mood === 'erschrickt', 'Saure Ware: Jacki erschrickt', g.head);
await sour(2);
const graf = await waitFor(() => p.evaluate(() => window.__game.scene.getScene('Game').children.list.some((o) => o.who === 'graf')), 9000);
check(!!graf, 'Drei saure Waren: Graf Schimmel lugt ins Fenster');
await p.waitForTimeout(450);
await shot('7_graf_im_fenster');
await p.waitForTimeout(2400);
check(!(await p.evaluate(() => window.__game.scene.getScene('Game').children.list.some((o) => o.who === 'graf'))), 'Nach gut zwei Sekunden ist der Graf wieder weg');
await sour(3);
await p.waitForTimeout(1200);
check(!(await p.evaluate(() => window.__game.scene.getScene('Game').children.list.some((o) => o.who === 'graf'))), 'Der Graf kommt höchstens einmal am Tag');
// Drehen mitten in der Blase zur Eilbestellung.
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.items.filter((i) => i.sour).forEach((i) => s.trash(i)); });
await force('eil');
await waitFor(async () => (await G()).talk === 'eil', 2500);
const before = await G();
await p.setViewportSize(OTHER);
await p.waitForTimeout(1600);
g = await G();
check(g.talk === 'eil' && !!g.b && !g.running, 'Nach dem Drehen spricht Jacki weiter', { talk: g.talk, running: g.running });
check(Math.abs(g.time - before.time) < 0.2, 'Nach dem Drehen steht die Uhr noch', { vorher: before.time, nachher: g.time });
check(!(await bubbleOutside()).length, 'Blase passt nach dem Drehen ins Bild', await bubbleOutside());
await shot('8_gedreht');
for (let k = 0; k < 4 && (await G()).talk; k++) { const q = await G(); if (q.b) await tap(q.b.center, 350); }
g = await G();
check(!g.talk && g.running, 'Danach läuft die Schicht weiter', { talk: g.talk, running: g.running });
await p.setViewportSize(VP);
await p.waitForTimeout(1200);

// ---------- 4. Erster Helfer und erster Sortierer im Laden ----------
const shopState = () => p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); const b = window.__story.bubbles().find((x) => x.scene === s); return { tab: s.tab, coach: s.coachOn, wahl: s.wahl, spots: s.spots, b: b && { target: b.target, text: b.text.text } }; });
await seed(v3({ day: 6, stars: 4, seen: 3, know: 3, news: 3, level: 1, xp: 200, taler: 2000, story: STORY(['tag1', 'kauf', 'khelfer']) }));
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
await p.waitForTimeout(1500);
const bisAbend = async () => {
  await press('Game', T.shift);
  await p.waitForTimeout(300);
  await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.timeLeft = 0.3; });
  await waitFor(async () => (await active()).includes('Shop'), 6000);
  await nachFeier(p);
  await p.waitForTimeout(800);
};
await bisAbend();
let q = await shopState();
check(q.coach === 'helfer' && q.b && q.b.target && Math.abs(q.b.target.x - q.spots['tab:helfer'].x) < 2, 'Ab 4 Sternen: Jacki zeigt auf den Reiter „Helfer“', q);
await shot('9_helfer_reiter');
if (q.b && q.b.target) await tap(q.b.target, 700);
q = await shopState();
check(q.tab === 'helfer' && q.b && q.b.target && q.wahl === 'h:kasse' && Math.abs(q.b.target.y - q.spots.kauf.y) < 10, 'Dann ist die Kassenkraft gewählt, und sie zeigt auf den Kaufknopf', q);
await shot('10_helfer_kasse');
if (q.b && q.b.target) await tap(q.b.target, 900);
q = await shopState();
check((await p.evaluate(() => window.__save().upgrades.h_kasse || 0)) === 1, 'Kassenkraft eingestellt');
check(!q.coach && !q.b, 'Mehr erklärt Jacki an diesem Abend nicht, auch wenn die Kasse für einen Sortierer reicht', q);
// Am nächsten Abend ist der Sortierer dran.
await press('Shop', T.next);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').startOpen), 6000);
await p.waitForTimeout(500);
await bisAbend();
q = await shopState();
check(q.coach === 'sortierer' && q.b && q.b.target && Math.abs(q.b.target.x - q.spots['tab:sortierer'].x) < 2, 'Am nächsten Abend zeigt Jacki auf den Reiter „Sortierer“', q);
if (q.b && q.b.target) await tap(q.b.target, 900);
q = await shopState();
check(q.tab === 'sortierer' && q.b && q.b.target && q.wahl === 't:milch' && Math.abs(q.b.target.y - q.spots.kauf.y) < 10, 'Dann ist der Milch-Sortierer gewählt, und sie zeigt auf den Kaufknopf', q);
await shot('11_sortierer');
if (q.b && q.b.target) await tap(q.b.target, 900);
q = await shopState();
check((await p.evaluate(() => (window.__save().upgrades.s_milch || 0) + (window.__save().upgrades.s_drinks || 0) + (window.__save().upgrades.s_kuehl || 0))) === 1 && !q.b && !q.coach, 'Sortierer gekauft, Jacki ist still', q);
const st4 = await story();
check(['helfer', 'sortierer'].every((m) => st4.moments.includes(m)), 'Helfer und Sortierer gemerkt', st4.moments);

// ---------- 5. Morgentafel: kurz, mit `?titel` die alte ----------
const panelSeed = v3({ day: 4, stars: 4, seen: 3, know: 3, news: 2, level: 1, xp: 200, story: STORY(['tag1', 'kauf', 'khelfer']) });
await seed(panelSeed);
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
await p.waitForTimeout(1500);
g = await G();
const panelText = () => p.evaluate(() => window.__game.scene.getScene('Game').children.list.filter((o) => o.type === 'Text' && o.depth === 4002).map((o) => o.text).join(' | '));
check(JSON.stringify(g.startNew) === JSON.stringify([T.neu + T.eil]), 'Morgentafel zeigt „Heute neu“ in einer Zeile', g.startNew);
check(!(await panelText()).includes(T.eilAlt), 'Der lange Text steht nicht auf der Tafel', await panelText());
await shot('12_morgentafel_eil');
await seed(panelSeed, `${URL0}?titel`);
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
await p.waitForTimeout(1500);
g = await G();
check(!g.startNew.length && (await panelText()).includes(T.eilAlt), 'Mit ?titel bleibt die alte Morgentafel', await panelText());
check(!g.head, 'Mit ?titel kein Jacki-Kopf');
await press('Game', T.shift);
await force('eil');
await p.waitForTimeout(700);
g = await G();
check(!g.talk && !g.b, 'Mit ?titel keine Jacki-Momente', g.talk);

// ---------- Abschluss ----------
const miss = await p.evaluate(() => [...(window.__i18n.missing || [])]);
check(!miss.length, 'Keine fehlenden Texte', miss);
const tab = await p.evaluate(() => window.__i18n.checkTable());
check(!tab.length, 'Prüftabellen sauber', tab.slice(0, 5));
check(!errs.length, 'Keine Fehler', errs.slice(0, 3));
await b.close();
if (fails.length) { console.log(`FEHLER: ${fails.length}`, fails.join(' / ')); process.exit(1); }
console.log('ALLES OK');
