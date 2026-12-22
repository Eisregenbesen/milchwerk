// Geschenke und Post der Kundschaft (Idee 5): Wer im Album das zweite oder dritte Herz hat, schickt ein kleines Geschenk mit Brief.
// 1. Mit `?titel` kommt keine Post.
// 2. Alter Stand ohne Post, aber mit verdienten Herzen: Auf der Karte sagt Jacki im ruhigen Moment „Post für dich!“. „Später“ lässt
//    die Post liegen, „Aufmachen“ zeigt den Brief mit Geschenk (Junas Mütze: Jacki setzt sie auf). Am selben Tag kommt nichts mehr.
// 3. Spieltage im Laden: Während des Tages keine Post. Am selben Kalendertag auch nach dem Tag nicht (höchstens eins je Kalendertag,
//    Eisis Wahl). Am nächsten Kalendertag sagt Jacki nach dem Tag „Post für dich!“ (Opa Gustavs Honig).
// Die Uhr der Seite steht auf Montag, 16.11.2026, 10 Uhr in Berlin; `window.__shiftDays` stellt sie Tage weiter.
// 4. Sammlung im Notizbuch: roter Punkt, Seite „Geschenke“ mit 24 Fächern, „Neu!“, Detail mit Brief, Fensterbank an und aus,
//    Päckchen für Post, die noch kommt, blasses Päckchen für den Rest. Kein Text ragt aus dem Notizbuch.
// 5. Neu laden: alles bleibt. 6. Hofladen: Geschenke auf der Fensterbank, links neben den Pflanzen, nicht über dem Lieferwagen.
//   node tests/geschenke.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Gs<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `Gs${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const M = `window.__game.scene.getScene('Map')`;
const G = `window.__game.scene.getScene('Game')`;
const shop = (o) => ({ day: 12, stars: 30, seen: 15, taler: 900, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: MON, friends: {}, wishSeen: true, ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache', 'open-dorf'], notes: [], cards: [], handover: 99 };
// Album: Juna (11) hat 45 Besuche (zweites und drittes Herz), Opa Gustav (7) 12 (zweites Herz), Hanne (1) 4 (erstes Herz).
const ALBUM = { n: [0, 4, 0, 0, 0, 0, 0, 12, 0, 0, 0, 45], seen: [0, 1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 3] };
const TAGE = 30;
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, album: ALBUM, zahl: { tage: TAGE }, lastAt: MON - 60000, ...shop({}), ...o });
// Gespielt wird im Dorfladen, die Stadt ist offen: Die Karte ist das Hauptmenü.
const town = (o = {}) => v3({
  stadt: 5000, mode: 'dorf', shops: { hof: shop({}) }, miles: ['hof-sterne', 'dorf-sterne'], ...shop({ stars: 40 }),
  // Der Lohn für volle Album-Blätter (seit dem Sammeln) ist schon da, sonst käme beim Laden erst seine Tafel.
  sammeln: { blatt: ['kunden', 'herzen', ...['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof', 'stadt'].map((x) => `waren-${x}`), 'gegner-dieb', 'gegner-boss', 'gegner-tag', 'tiere-stadt', 'tiere-laden', 'geschenke'] },
  city: { goals: [true, true, false, false, false, false, false], built: { bauernhaus: 4, wachhaus: 1, kuhweide: 1, baeckerei: 1 }, kampf: { best: 12, stage: 13, seen: true } },
  ...o,
});

// Montag, 16.11.2026, 10 Uhr in Berlin (kein Fest). Die Uhr läuft weiter; `window.__shiftDays` stellt sie ganze Tage vor.
const MON = Date.UTC(2026, 10, 16, 9);
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin' });
await ctx.addInitScript((at) => {
  const Real = Date;
  const off = at - Real.now();
  const now = () => Real.now() + off + (window.__shiftDays || 0) * 86400000;
  class Shifted extends Real {
    constructor(...a) { if (a.length) super(...a); else super(now()); }
    static now() { return now(); }
  }
  window.Date = Shifted;
}, MON);
const p = await ctx.newPage();
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const load = async (s, query = '') => {
  await p.goto(URL0 + query);
  // Seit dem Waren- und Gegner-Album (Idee 4) zeigt der rote Punkt auch neue Waren und Gegner. Hier ist alles davon schon
  // entdeckt und angeschaut, damit der Punkt nur von den Geschenken kommt (Waren und Gegner prüft tests/funde.mjs).
  await p.evaluate(([k, s]) => {
    localStorage.clear();
    if (s && !s.funde && window.__funde) {
      const w = (window.__funde.ALLE_IDS || window.__funde.ALBUM_WAREN.map((x) => x.id)), g = window.__funde.GEGNER.map((x) => x.id);
      s.funde = { waren: w, warenSeen: w, gegner: g, gegnerSeen: g };
    }
    if (s) localStorage.setItem(k, JSON.stringify(s));
  }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(URL0 + query);
  await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
  await p.waitForTimeout(800);
};
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 30000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(500); };
const again = async () => { await p.evaluate(`${M}.scene.restart()`); await p.waitForTimeout(300); await mapReady(); };
const bubbles = () => p.evaluate(() => window.__story.bubbles().map((x) => ({ text: x.text.text, pages: x.pages.length, b0: x.buttonAt(0), b1: x.buttonAt(1), scene: x.scene.scene.key })));
const waitBubble = async (ms = 4000) => (await waitFor(async () => { const bs = await bubbles(); return bs.length ? bs : null; }, ms)) ?? [];
const live = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const post = () => p.evaluate(() => JSON.parse(JSON.stringify({ state: window.__post.state, hits: window.__post.hits, save: window.__save().post, tage: window.__save().zahl.tage })));
const postHit = async (id) => (await post()).hits.find((h) => h.id === id);
const gt = (de, ...a) => p.evaluate(([de, a]) => window.__post.gt(de, ...a), [de, a]);
const st = (de, ...a) => p.evaluate(([de, a]) => window.__album.st(de, ...a), [de, a]);
const kname = (i) => p.evaluate((i) => window.__album.st(window.__album.KUNDEN[i].name), i);
const gift = (id) => p.evaluate((id) => { const g = window.__post.geschenk(id); return g ? { ...g, name: window.__post.gt(g.name), brief: window.__post.gt(g.brief) } : null; }, id);
const hits = () => p.evaluate(() => window.__story.notebookHits.map((h) => ({ ...h })));
const hit = async (id) => (await hits()).find((h) => h.id === id);
/** Sichtbare Texte einer Szene ab einer Tiefe, und welche davon nicht in den Rahmen passen. */
const texts = (key, minDepth, box) => p.evaluate(([key, minDepth, box]) => {
  const s = window.__game.scene.getScene(key);
  const W = s.scale.width, H = s.scale.height;
  const r = box ?? { x: 0, y: 0, w: W, h: H };
  const all = [], out = [];
  const walk = (o, d) => {
    const dd = Math.max(d, o.depth || 0);
    if (o.type === 'Text' && o.visible && o.text && dd >= minDepth && dd < 7000) {
      all.push(o.text);
      const bb = o.getBounds();
      if (bb.x < r.x - 1 || bb.right > r.x + r.w + 1 || bb.y < r.y - 1 || bb.bottom > r.y + r.h + 1) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), y: Math.round(bb.y), b: Math.round(bb.bottom) });
    }
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd));
  };
  s.children.list.forEach((o) => walk(o, 0));
  return { all, out };
}, [key, minDepth, box]);
/** Rahmen der Brief-Tafel wie in `openLetter`. */
const letterBox = () => p.evaluate(() => {
  const W = window.__game.scale.width, H = window.__game.scale.height; const tall = W < H;
  const pw = tall ? W - 40 : Math.min(W - 60, 940); const ph = tall ? Math.min(H - 80, 880) : Math.min(H - 40, 600);
  return { x: W / 2 - pw / 2 + 8, y: H / 2 - ph / 2 + 8, w: pw - 16, h: ph - 16 };
});
/** Texte des Notizbuchs (ab Tiefe 5601), die über den Rand des Notizbuchs ragen (wie in tests/sammlung.mjs). */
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
const openBook = async (view = {}) => {
  await p.evaluate((view) => { const sc = window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor'); window.__album.notebook(sc, view); }, view);
  await p.waitForTimeout(700);
};
const closeBook = async () => { const f = await hit('fertig'); if (f) await tap(f, 600); };
const startDay = async () => {
  await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game'); });
  await p.waitForTimeout(1400);
  for (let k = 0; k < 6; k++) {
    const at = await p.evaluate(`(() => { const s = ${G}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
    if (!at) break;
    await tap(at, 400);
  }
};

// ---------- 1. Mit `?titel` kommt keine Post ----------
console.log('== ?titel ==');
await load(town(), '?titel');
check((await p.evaluate(() => window.__post.waiting())) === null, 'Mit ?titel wartet keine Post');
check((await bubbles()).length === 0, 'keine Blase');

// ---------- 2. Alter Stand auf der Karte ----------
console.log('== Karte ==');
await load(town());
await mapReady();
let pv = await post();
check(pv.save.got.length === 0 && pv.save.tag === -1 && pv.save.sill.length === 0, 'Alter Stand: noch keine Post angekommen', pv.save);
const juna = await kname(11), gustav = await kname(7);
const muetze = await gift('strickmuetze'), honig = await gift('honig');
check(muetze && muetze.face === 11 && honig && honig.face === 7, 'Mütze kommt von Juna, Honig von Opa Gustav');
let bub = await waitBubble(5000);
const postText = await gt('Post für dich! {0} hat dir etwas geschickt.', juna);
check(bub.length === 1 && bub[0].text === postText && bub[0].pages === 1 && !!bub[0].b0 && !!bub[0].b1, 'Im ruhigen Moment: „Post für dich!“ von Juna, Aufmachen oder Später', bub.map((x) => [x.pages, x.text]));
let tx = await texts('Map', 5000);
check(tx.out.length === 0, 'Die Blase passt ins Bild', tx.out);
await shot('1_post_karte');
// „Später“: Die Post bleibt liegen
if (bub[0]?.b1) await tap(bub[0].b1, 600);
check((await bubbles()).length === 0 && (await p.evaluate(`${M}.card ? ${M}.card.id : null`)) === null, '„Später“: Blase weg, Karte frei');
pv = await post();
check(pv.save.got.length === 0, '„Später“: noch nichts angekommen', pv.save);
await again();
bub = await waitBubble(5000);
check(bub.length === 1 && bub[0].text === postText, 'Beim nächsten ruhigen Moment fragt Jacki wieder', bub.map((x) => x.text));
// „Aufmachen“: der Brief
if (bub[0]?.b0) await tap(bub[0].b0, 400);
check((await p.evaluate(() => window.__post.state.letter)) === 'strickmuetze', 'Aufmachen: Der Brief mit der Mütze ist offen');
await p.waitForTimeout(1400);
const box = await letterBox();
tx = await texts('Map', 5800, box);
check(tx.all.includes(muetze.name) && tx.all.some((t) => t.includes(juna)), 'Brief zeigt Absender und Geschenk', tx.all);
check(tx.all.includes(muetze.brief), 'Brief zeigt den Brieftext', tx.all);
check(tx.out.length === 0, 'Kein Text ragt aus dem Brief', tx.out);
await shot('2_brief_muetze');
pv = await post();
const HEUTE = await p.evaluate(() => window.__post.dayNo(new Date()));
check(pv.save.got.join() === 'strickmuetze' && pv.save.tag === HEUTE && pv.save.sill.join() === 'strickmuetze', 'Angekommen, für heute vermerkt, steht auf der Fensterbank', { ...pv.save, HEUTE });
let sv = await stored();
check(sv.post && sv.post.got.join() === 'strickmuetze', 'Sofort gespeichert', sv.post);
const auf = await postHit('aufsetzen');
check(!!auf && !!(await postHit('schoen')), 'Mütze: „Jacki aufsetzen“ und „Schön!“');
if (auf) await tap(auf, 600);
check((await live()).look.hut === 'strick', 'Jacki trägt die Strickmütze');
check((await texts('Map', 5800)).all.includes(await gt('Jacki trägt sie')), 'Knopf sagt jetzt „Jacki trägt sie“');
await shot('3_muetze_auf');
await tap(await postHit('schoen'), 600);
check((await p.evaluate(() => window.__post.state.letter)) === '' && (await p.evaluate(`${M}.card ? ${M}.card.id : null`)) === null, '„Schön!“: Brief zu, Karte frei');
// Am selben Tag kommt nichts mehr, obwohl Opa Gustav und Junas drittes Herz noch warten
await again();
await p.waitForTimeout(1600);
check((await bubbles()).length === 0 && (await p.evaluate(() => window.__post.waiting())) === null, 'Am selben Tag kommt keine zweite Post');
check((await p.evaluate(() => window.__post.pending(window.__save().album, window.__save().post).map((g) => g.id))).join() === 'honig,flaschenpulli', 'Es warten noch Honig und Flasche im Pulli');

// ---------- 3. Ein Spieltag: während des Tages nie, danach im Laden ----------
console.log('== Spieltag ==');
await startDay();
check(await p.evaluate(() => window.__game.scene.isActive('Game')), 'Der Tag läuft');
await p.waitForTimeout(1500);
check((await bubbles()).length === 0, 'Während des Tages keine Post');
const endDay = async () => {
  await p.evaluate(`(() => { const s = ${G}; s.stats.served = 8; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05; })()`);
  await nachFeier(p);
};
await endDay();
check((await live()).zahl.tage === TAGE + 1, 'Ein Tag mehr gezählt');
await p.waitForTimeout(3000);
check((await bubbles()).length === 0 && (await post()).save.got.length === 1, 'Gleicher Kalendertag: auch nach dem Tag keine zweite Post');
// Am nächsten Kalendertag (die Uhr springt mitten im nächsten Spieltag über Mitternacht)
await startDay();
await p.evaluate(() => { window.__shiftDays = 1; });
check((await bubbles()).length === 0, 'Nächster Kalendertag, aber mitten im Tag: keine Post');
await endDay();
check((await live()).zahl.tage === TAGE + 2, 'Noch ein Tag gezählt');
bub = await waitBubble(20000);
const postText2 = await gt('Post für dich! {0} hat dir etwas geschickt.', gustav);
check(bub.length === 1 && bub[0].text === postText2 && bub[0].scene === 'Shop', 'Nach dem Tag im Laden: „Post für dich!“ von Opa Gustav', bub.map((x) => [x.scene, x.text]));
check((await texts('Shop', 5000)).out.length === 0, 'Die Blase passt ins Bild (Laden)', (await texts('Shop', 5000)).out);
await shot('4_post_laden');
if (bub[0]?.b0) await tap(bub[0].b0, 1600);
check((await p.evaluate(() => window.__post.state.letter)) === 'honig', 'Brief mit dem Honig');
tx = await texts('Shop', 5800, box);
check(tx.out.length === 0 && tx.all.includes(honig.brief), 'Brief passt (Laden)', tx.out);
check(!(await postHit('aufsetzen')), 'Beim Honig gibt es nichts aufzusetzen');
await shot('5_brief_honig');
await tap(await postHit('schoen'), 600);
pv = await post();
check(pv.save.got.join() === 'strickmuetze,honig' && pv.save.tag === HEUTE + 1 && pv.save.sill.join() === 'strickmuetze,honig', 'Honig angekommen (am nächsten Kalendertag), steht auch auf der Fensterbank', pv.save);
// Ein Neuaufbau des Ladens (Drehen, Reiterwechsel) bringt keine neue Post
await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); s.scene.restart(s.stats); });
await p.waitForTimeout(2200);
check((await bubbles()).length === 0, 'Neuaufbau des Ladens: keine zweite Post');

// ---------- 4. Sammlung im Notizbuch ----------
console.log('== Sammlung ==');
await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Map'); });
await mapReady();
await p.waitForTimeout(1200);
check((await bubbles()).length === 0, 'Karte nach dem Tag: keine weitere Post');
await openBook();
let h = await hits();
check(h.some((x) => x.id === 'albumpunkt'), 'Roter Punkt am Reiter: neue Geschenke');
await tap(await hit('tab2'), 700);
h = await hits();
check(h.some((x) => x.id === 'seite:geschenke'), 'Seitenwahl hat „Geschenke“', h.filter((x) => x.id.startsWith('seite:')).map((x) => x.id));
await tap(await hit('seite:geschenke'), 800);
h = await hits();
const faecher = h.filter((x) => x.id.startsWith('geschenk:'));
check(faecher.length === 24, '24 Fächer im Regal', faecher.length);
tx = await texts('Map', 5601);
const neu = await st('Neu!');
check(tx.all.filter((t) => t === neu).length === 2, 'Zwei Geschenke mit „Neu!“', tx.all.filter((t) => t === neu).length);
check(tx.all.includes(`${await gt('{0} von {1} Geschenken', 2, 24)} · ${await gt('Auf der Fensterbank: {0} von {1}', 2, 3)}`), 'Fuß: 2 von 24, Fensterbank 2 von 3', tx.all.slice(-3));
check((await outsideBook('Map')).length === 0, 'Kein Text ragt aus dem Notizbuch (Regal)', await outsideBook('Map'));
await shot('6_regal');
// Detail: Honig
await tap(await hit('geschenk:honig'), 800);
h = await hits();
check(h.some((x) => x.id === 'zurueck') && h.some((x) => x.id === 'fensterbank'), 'Detail: Zurück und Fensterbank', h.map((x) => x.id));
tx = await texts('Map', 5601);
check(tx.all.includes(honig.name) && tx.all.includes(honig.brief) && tx.all.includes(await gt('Von der Fensterbank')), 'Detail zeigt Name, Brief und „Von der Fensterbank“', tx.all.slice(0, 12));
check((await outsideBook('Map')).length === 0, 'Kein Text ragt aus dem Notizbuch (Detail)', await outsideBook('Map'));
await shot('7_detail_honig');
await tap(await hit('fensterbank'), 700);
pv = await post();
check(pv.save.sill.join() === 'strickmuetze' && pv.save.picked === true, 'Vom Fensterbrett genommen, selbst gewählt', pv.save);
check((await texts('Map', 5601)).all.includes(await gt('Auf die Fensterbank')), 'Knopf heißt jetzt „Auf die Fensterbank“');
await tap(await hit('fensterbank'), 700);
pv = await post();
check(pv.save.sill.join() === 'strickmuetze,honig', 'Wieder auf der Fensterbank', pv.save);
await tap(await hit('zurueck'), 700);
// Unterwegs: Junas drittes Herz ist verdient, die Post kommt bald
await tap(await hit('geschenk:flaschenpulli'), 800);
tx = await texts('Map', 5601);
h = await hits();
check(tx.all.includes(await gt('Kommt bald mit der Post')) && !h.some((x) => x.id === 'fensterbank'), 'Verdient, aber noch nicht da: „Kommt bald mit der Post“, ohne Fensterbank', tx.all.slice(0, 10));
check(!tx.all.includes((await gift('flaschenpulli')).brief), 'Der Brief bleibt zu, bis er da ist');
await shot('8_detail_unterwegs');
await tap(await hit('zurueck'), 700);
// Noch nicht verdient: Krümels Keksglas
await tap(await hit('geschenk:keksglas'), 800);
tx = await texts('Map', 5601);
check(tx.all.includes(await gt('Noch nicht da')), 'Nicht verdient: „Noch nicht da“', tx.all.slice(0, 10));
check((await outsideBook('Map')).length === 0, 'Kein Text ragt aus dem Notizbuch (nicht verdient)', await outsideBook('Map'));
await tap(await hit('zurueck'), 700);
// Mütze im Detail: Jacki trägt sie schon
await tap(await hit('geschenk:strickmuetze'), 800);
h = await hits();
tx = await texts('Map', 5601);
check(tx.all.includes(await gt('Jacki trägt sie')), 'Mütze im Detail: „Jacki trägt sie“', tx.all.slice(0, 12));
await tap(await hit('zurueck'), 700);
await closeBook();
await openBook();
check(!(await hits()).some((x) => x.id === 'albumpunkt'), 'Nach dem Anschauen: kein roter Punkt mehr');
await closeBook();

// ---------- 5. Neu laden ----------
console.log('== Neu laden ==');
await p.reload();
await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
await p.waitForTimeout(1500);
sv = await live();
check(sv.post.got.join() === 'strickmuetze,honig' && sv.post.sill.join() === 'strickmuetze,honig' && sv.post.tag === HEUTE + 1 && sv.look.hut === 'strick', 'Nach dem Neuladen ist alles noch da', { post: sv.post, hut: sv.look.hut });

// ---------- 6. Fensterbank im Hofladen ----------
console.log('== Hofladen ==');
const sillAt = async () => p.evaluate(`(() => { const s = ${G}; return s.children.list.filter(o => o.name === 'geschenk').map(o => ({ x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.displayWidth), key: o.texture.key })); })()`);
const plantsAt = async () => p.evaluate(`(() => { const s = ${G}; return s.children.list.filter(o => o.name === 'pflanze').map(o => ({ x: Math.round(o.x), w: Math.round(o.displayWidth) })); })()`);
for (const look of ['', 'hof_stube']) {
  await load(v3({ mode: 'hof', post: { got: ['strickmuetze', 'honig', 'kiesel'], tag: TAGE, sill: ['strickmuetze', 'honig', 'kiesel'], seen: 3, picked: false }, laden: look ? { owned: [look], on: { hof: look }, seen: [look] } : undefined }));
  await startDay();
  await p.waitForTimeout(800);
  const gs = await sillAt();
  const pl = await plantsAt();
  const want = look ? (fmt === 'port' ? 3 : 2) : 3;
  check(gs.length === want, `Fensterbank${look ? ' mit Pflanzen' : ''}: ${want} Geschenke`, gs);
  check(gs.every((x) => x.key.startsWith('gift_')), 'Bilder der Geschenke');
  const clash = gs.filter((g) => pl.some((q) => Math.abs(q.x - g.x) < (q.w + g.w) * 0.36));
  check(clash.length === 0, 'Kein Geschenk steht auf einer Pflanze', { gs, pl });
  check(gs.every((x) => x.x > 236), 'Nicht über dem Lieferwagen', gs.map((x) => x.x));
  const ff = await p.evaluate(`(() => { const b = ${G}.ffBtn; return b ? { x: Math.round(b.box.x) } : null; })()`);
  check(!!ff && gs.every((x) => x.x + x.w * 0.3 < ff.x - 48), 'Nicht unter dem Knopf zum Vorspulen (Filialleitung)', { ff, gs: gs.map((x) => x.x) });
  await shot(`9_fensterbank${look ? '_pflanzen' : ''}`);
}
// Ohne Geschenke: nichts auf der Fensterbank
await load(v3({ mode: 'hof' }));
await startDay();
check((await sillAt()).length === 0, 'Ohne Post steht nichts auf der Fensterbank');

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}\n${fails.join('\n')}` : 'ALLES OK');
