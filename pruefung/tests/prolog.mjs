// Prolog, Jacki-Blase und Notizbuch (0.53): neues Spiel mit Prolog (drei Bilder, Tippen), Überspringen, Drehen mitten im Prolog,
// alter Spielstand bekommt das Angebot genau einmal je Start („Später“ höchstens dreimal), „Ja“ auf der Karte spielt den Prolog
// über der Karte ab, Notizbuch aus Karte, Titelbild und Pause, Texte passen in vier Sprachen.
//   node tests/prolog.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Pr<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const TALL = { width: 720, height: 1280 }, WIDE = { width: 1280, height: 720 };
const VP = fmt === 'port' ? TALL : WIDE;
const tag = `Pr${fmt[0]}_${L}`;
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
  weiter: { de: 'Weiter:', en: 'Continue:', es: 'Continuar:', ru: 'Продолжить:' }[L],
  buch: { de: 'Notizbuch', en: 'Notebook', es: 'Cuaderno', ru: 'Блокнот' }[L],
  jacki: { de: 'Jacki', en: 'Jacki', es: 'Jacki', ru: 'Джеки' }[L],
  hanne: { de: 'Oma Hanne', en: 'Grandma Hanne', es: 'Abuela Hanne', ru: 'Бабушка Ханне' }[L],
  skip: { de: 'Überspringen', en: 'Skip', es: 'Saltar', ru: 'Пропустить' }[L],
  play: { de: '^Weiterspielen$', en: '^Resume$', es: '^Continuar$', ru: '^Продолжить$' }[L],
  shift: { de: '^Schicht starten$', en: '^Start shift$', es: '^Empezar turno$', ru: '^Начать смену$' }[L],
};
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(350); };
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor'));
const story = () => p.evaluate(() => window.__save().story);
const seed = async (s) => { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, s]); await p.reload(); await p.waitForTimeout(1400); };
const reload = async () => { await p.reload(); await p.waitForTimeout(1400); };
/** Ein Knopf (Container mit Text) in einer Szene, nach seinem Text. */
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  const s = window.__game.scene.getScene(sc);
  const hit = (o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re).test(t.text));
  let found = null;
  const walk = (o, ox, oy) => { if (found) return; if (hit(o)) { found = { x: ox + o.x, y: oy + o.y }; return; } if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
const press = async (scene, re) => { const o = await btn(scene, re); check(!!o, `Knopf „${re}“ in ${scene}`); if (o) await tap(o); return !!o; };
const bubbles = () => p.evaluate(() => window.__story.bubbles().map((b) => ({ text: b.text.text, page: b.page, pages: b.pages.length, center: b.center, scene: b.scene.scene.key, b0: b.buttonAt(0), b1: b.buttonAt(1), b2: b.buttonAt(2) })));
const waitBubble = async (n = 1, ms = 6000) => { const t0 = Date.now(); let bs = []; while (Date.now() - t0 < ms) { bs = await bubbles(); if (bs.length >= n) break; await p.waitForTimeout(150); } return bs; };
const prolog = () => p.evaluate(() => { const s = window.__game.scene.getScene('Prolog'); return { on: window.__game.scene.isActive('Prolog'), page: s.page, over: s.over, w: window.__game.scale.width, h: window.__game.scale.height }; });
/** Alle sichtbaren Texte einer Szene ab einer Tiefe: Passen sie ins Bild? */
const outside = (scene, depth = 0) => p.evaluate(([sc, depth]) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const out = [];
  const walk = (o, d) => { const dd = Math.max(d, o.depth || 0); if (o.type === 'Text' && o.visible && o.text && dd >= depth) { const bb = o.getBounds(); if (bb.x < -1 || bb.right > W + 1 || bb.y < -1 || bb.bottom > H + 1) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), y: Math.round(bb.y), b: Math.round(bb.bottom) }); } if (o.type === 'Container') o.list.forEach((c) => walk(c, dd)); };
  s.children.list.forEach((o) => walk(o, 0));
  return out;
}, [scene, depth]);
/** Texte der offenen Blasen: Passen sie ins Bild? */
const bubbleOutside = () => p.evaluate(() => {
  const out = [];
  for (const b of window.__story.bubbles()) {
    const W = b.scene.scale.width, H = b.scene.scale.height;
    const walk = (o) => { if (o.type === 'Text' && o.visible && o.text) { const bb = o.getBounds(); if (bb.x < -1 || bb.right > W + 1 || bb.y < -1 || bb.bottom > H + 1) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right) }); } if (o.type === 'Container') o.list.forEach(walk); };
    walk(b.container);
    // Und innerhalb der Blase: Text und Knöpfe ragen nicht über ihren Rand.
    const box = b.container.getBounds();
    b.container.list.forEach((o) => { if (o.type === 'Text' && o.visible && o.text) { const bb = o.getBounds(); if (bb.x < box.x - 1 || bb.right > box.right + 1) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), box: [Math.round(box.x), Math.round(box.right)] }); } });
  }
  return out;
});
const base = { music: 0, sound: 0, lang: L };

// ---------- 1. Neues Spiel: Prolog mit drei Bildern, dann der erste Tag ----------
await seed(base);
check((await active()).includes('Menu'), 'Neues Spiel beginnt im Titelbild', await active());
check((await bubbles()).length === 0, 'Neues Spiel: kein Angebot im Titelbild');
await press('Menu', T.start);
await p.waitForTimeout(900);
let pr = await prolog();
check(pr.on && pr.page === 0, 'Spiel starten führt in den Prolog, Seite 1', pr);
await shot('1_seite1');
check((await outside('Prolog')).length === 0, 'Prolog Seite 1: Text passt ins Bild', await outside('Prolog'));
const capOf = () => p.evaluate(() => { const s = window.__game.scene.getScene('Prolog'); return { cap: s.caption.text, tag: s.tag.text }; });
let cap = await capOf();
check(cap.tag === T.hanne && cap.cap.length > 20, 'Seite 1: Oma Hanne spricht', cap);
await tap({ x: VP.width / 2, y: VP.height * 0.3 });
await p.waitForTimeout(500);
pr = await prolog();
check(pr.page === 1, 'Ein Tipp blättert weiter (Seite 2)', pr);
await shot('2_seite2');
check((await outside('Prolog')).length === 0, 'Prolog Seite 2: Text passt ins Bild', await outside('Prolog'));
await tap({ x: VP.width / 2, y: VP.height * 0.3 });
await p.waitForTimeout(900);
pr = await prolog();
cap = await capOf();
check(pr.page === 2 && cap.tag === T.jacki, 'Seite 3: Jacki in der Tür', { pr, cap });
await shot('3_seite3');
check((await outside('Prolog')).length === 0, 'Prolog Seite 3: Text passt ins Bild', await outside('Prolog'));
await tap({ x: VP.width / 2, y: VP.height * 0.3 });
await p.waitForTimeout(1500);
check(JSON.stringify(await active()) === '["Game"]', 'Nach dem Prolog: erster Spieltag', await active());
let st = await story();
check(st.prolog === 'gesehen', 'Prolog gilt als gesehen', st);
let bs = await waitBubble();
const tagText = await p.evaluate(() => { const b = window.__story.bubbles()[0]; return b ? b.container.list.find((o) => o.type === 'Text' && o.style && o.style.color === '#ffffff').text : null; });
check(bs.length === 1 && bs[0].scene === 'Game' && tagText === T.jacki, 'Am ersten Tag spricht Jacki in ihrer Blase, mit Namen', { bs, tagText });
check(bs[0] && bs[0].text.split('\n').length <= 2, 'Blase: höchstens zwei Zeilen', bs[0] && bs[0].text);
check((await bubbleOutside()).length === 0, 'Blase am ersten Tag: Text passt hinein', await bubbleOutside());
const tutLines = await p.evaluate(() => { const b = window.__story.bubbles()[0]; return b.pages.map((t) => b.text.getWrappedText(t).length); });
check(tutLines.every((n) => n <= 2), 'Jede Seite der Blase hat höchstens zwei Zeilen', tutLines);
await shot('4_tag1');
// Ein Tipp auf die Blase blättert, die Uhr steht.
const t0 = await p.evaluate(() => window.__game.scene.getScene('Game').timeLeft);
if (bs[0].pages > 1) {
  await tap(bs[0].center);
  const b2 = (await bubbles())[0];
  check(b2.page === 1, 'Ein Tipp auf die Blase zeigt die nächste Seite', b2);
}
await p.waitForTimeout(1200);
check((await p.evaluate(() => window.__game.scene.getScene('Game').timeLeft)) === t0, 'Solange Jacki spricht, steht die Uhr');

// ---------- 2. Überspringen ----------
await seed(base);
await press('Menu', T.start);
await p.waitForTimeout(800);
const skip = await p.evaluate(() => { const s = window.__game.scene.getScene('Prolog'); const z = s.children.list.filter((o) => o.type === 'Zone' && o.input && o.width < 600); const t = z[z.length - 1]; return { x: t.x, y: t.y }; });
await tap(skip);
await p.waitForTimeout(1300);
check(JSON.stringify(await active()) === '["Game"]', 'Überspringen führt direkt in den ersten Tag', await active());
check((await story()).prolog === 'gesehen', 'Übersprungen gilt als gesehen');

// ---------- 3. Drehen mitten im Prolog ----------
await seed(base);
await press('Menu', T.start);
await p.waitForTimeout(800);
await tap({ x: VP.width / 2, y: VP.height * 0.3 });
await p.waitForTimeout(500);
const other = fmt === 'port' ? WIDE : TALL;
await p.setViewportSize(other);
await p.waitForTimeout(1500);
pr = await prolog();
check(pr.on && pr.page === 1 && pr.w === other.width, 'Gedreht: Prolog bleibt auf Seite 2, im neuen Format', pr);
await shot('5_gedreht');
check((await outside('Prolog')).length === 0, 'Gedreht: Text passt ins Bild', await outside('Prolog'));
await p.setViewportSize(VP);
await p.waitForTimeout(1500);
pr = await prolog();
check(pr.on && pr.page === 1 && pr.w === VP.width, 'Zurückgedreht: immer noch Seite 2', pr);
await tap({ x: VP.width / 2, y: VP.height * 0.3 });
await tap({ x: VP.width / 2, y: VP.height * 0.3 });
await p.waitForTimeout(1500);
check(JSON.stringify(await active()) === '["Game"]', 'Nach dem gedrehten Prolog: erster Tag', await active());

// ---------- 4. Alter Spielstand im Hofladen: Angebot im Titelbild, „Später“ höchstens dreimal ----------
const old = { ...base, v: 3, mode: 'hof', started: true, stars: 6, seen: 3, news: 3, know: 3, tutDone: true, day: 7, upgrades: { regal: 1 }, shops: {}, miles: [], hubSeen: false, lastAt: Date.now() };
await seed(old);
bs = await waitBubble();
st = await story();
check(bs.length === 1 && bs[0].scene === 'Menu' && st.prolog === 'angeboten', 'Alter Stand: Jacki fragt im Titelbild', { bs, st });
check(st.notes.includes('grundlagen') && st.notes.includes('eil') && !st.notes.includes('joghurt'), 'Alter Stand: Karten der schon gesehenen Ansagen im Notizbuch', st.notes);
await shot('6_angebot');
check((await bubbleOutside()).length === 0, 'Angebot: Text passt in die Blase und ins Bild', await bubbleOutside());
for (let k = 1; k <= 3; k++) {
  bs = await waitBubble();
  check(bs.length === 1, `Start ${k}: Angebot kommt`, bs.length);
  if (!bs.length) break;
  await tap(bs[0].b1);
  st = await story();
  check((await bubbles()).length === 0 && st.later === k, `„Später“ Nr. ${k}`, st);
  if (k === 1) {
    // Im selben Start fragt Jacki nicht noch einmal, auch nicht nach einem Wechsel der Szene.
    await press('Menu', T.weiter);
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.__game.scene.getScene('Game').scene.start('Menu'));
    await p.waitForTimeout(1600);
    check((await bubbles()).length === 0, 'Im selben Start keine zweite Frage');
  }
  await reload();
}
bs = await waitBubble(1, 2000);
st = await story();
check(bs.length === 0 && st.prolog === 'nein', 'Nach drei Mal „Später“ fragt Jacki nicht mehr', st);

// ---------- 5. Alter Stand mit Stadt: Angebot auf der Karte, „Ja“ spielt den Prolog über der Karte ----------
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const cityOld = { goals: [false, false, false, false, false, false, false], shipped: ['hof'], rankMin: 0, feste: [], built: { kuhweide: 1, schreinerei: 1, bauernhaus: 3 }, lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'bauernhaus'] };
const v3 = { ...base, v: 3, mode: 'dorf', shops: { hof: shop({}) }, stadt: 0, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, lastAt: Date.now(), ...shop({ stars: 4, seen: 1 }), city: cityOld };
await seed(v3);
await p.waitForFunction(() => window.__game.scene.isActive('Map'), null, { timeout: 15000 }).catch(() => {});
bs = await waitBubble(1, 9000); // seit 0.61: 9 statt 4 Sekunden, mit zwei Läufen gleichzeitig baut sich die Karte langsamer auf
st = await story();
check(bs.length === 1 && bs[0].scene === 'Map', 'Alter Stand mit Stadt: Jacki fragt auf der Karte', { bs: bs.length, scene: bs[0] && bs[0].scene });
check(st.cards.includes('k1') && st.handover === 99 && st.notes.length === 15, 'Kapitel 1 steht schon im Notizbuch, keine Übergabe, alle Karten', st);
check((await p.evaluate(() => window.__game.scene.getScene('Map').card && window.__game.scene.getScene('Map').card.id)) === 'jacki', 'Die Frage hält die Karte an');
await shot('7_angebot_karte');
check((await bubbleOutside()).length === 0, 'Angebot auf der Karte: Text passt in die Blase und ins Bild', await bubbleOutside());
await tap(bs[0].b0);
await p.waitForTimeout(900);
pr = await prolog();
const mapPaused = await p.evaluate(() => window.__game.scene.isPaused('Map'));
check(pr.on && pr.page === 0 && mapPaused, '„Ja“: Prolog läuft über der angehaltenen Karte', { pr, mapPaused });
await shot('8_prolog_ueber_karte');
await tap({ x: VP.width / 2, y: VP.height * 0.3 });
await tap({ x: VP.width / 2, y: VP.height * 0.3 });
await tap({ x: VP.width / 2, y: VP.height * 0.3 });
await p.waitForTimeout(900);
check(JSON.stringify(await active()) === '["Map"]' && !(await p.evaluate(() => window.__game.scene.isPaused('Map'))), 'Danach geht die Karte weiter', await active());
check((await p.evaluate(() => window.__game.scene.getScene('Map').card)) === null, 'Die Karte ist wieder frei');
st = await story();
check(st.prolog === 'gesehen', 'Prolog gesehen');
await reload();
bs = await waitBubble(1, 2500);
check(bs.length === 0, 'Nach „Ja“ keine Frage mehr');

// ---------- 6. Notizbuch aus dem Menü der Karte ----------
const M = `window.__game.scene.getScene('Map')`;
await p.evaluate(`${M}.openMenu(false)`);
await p.waitForTimeout(500);
const nb = await p.evaluate(`${M}.hubBtns.find((b) => b.id === 'notizbuch')`);
check(!!nb, 'Menü der Karte hat das Notizbuch');
await tap(nb);
await p.waitForTimeout(600);
let hits = await p.evaluate(() => window.__story.notebookHits.map((h) => h.id));
check(hits.includes('tab0') && hits.includes('tab1') && hits.includes('tab2') && hits.filter((h) => h.startsWith('note:')).length === 15, 'Notizbuch: drei Reiter (seit 0.61 mit „Kundschaft“), 15 Karten unter „Gelernt“', hits.length);
await shot('9_notizbuch_gelernt');
check((await outside('Map', 5600)).length === 0, 'Notizbuch „Gelernt“: Text passt ins Bild', await outside('Map', 5600));
const hit = (id) => p.evaluate((id) => window.__story.notebookHits.find((h) => h.id === id), id);
await tap(await hit('note:joghurt'));
await p.waitForTimeout(400);
hits = await p.evaluate(() => window.__story.notebookHits.map((h) => h.id));
check(hits.includes('zurueck') && !hits.includes('note:joghurt'), 'Tipp auf eine Karte zeigt die ganze Erklärung', hits);
await shot('10_notizbuch_karte');
check((await outside('Map', 5600)).length === 0, 'Karte im Notizbuch: Text passt ins Bild', await outside('Map', 5600));
await tap(await hit('zurueck'));
await tap(await hit('tab1'));
await p.waitForTimeout(400);
hits = await p.evaluate(() => window.__story.notebookHits.map((h) => h.id));
check(hits.includes('prolog') && hits.filter((h) => h.startsWith('chapter:')).length === 8, 'Reiter „Geschichte“: Prolog und acht Kapitel', hits);
await shot('11_notizbuch_geschichte');
check((await outside('Map', 5600)).length === 0, 'Notizbuch „Geschichte“: Text passt ins Bild', await outside('Map', 5600));
await tap(await hit('chapter:k1'));
await p.waitForTimeout(400);
await shot('12_kapitel1');
check((await outside('Map', 5600)).length === 0, 'Kapitel 1: Text passt ins Bild', await outside('Map', 5600));
await tap(await hit('zurueck'));
await tap(await hit('prolog'));
await p.waitForTimeout(900);
pr = await prolog();
check(pr.on && pr.page === 0, 'Prolog aus dem Notizbuch nochmal ansehen', pr);
const skip2 = await p.evaluate(() => { const s = window.__game.scene.getScene('Prolog'); const z = s.children.list.filter((o) => o.type === 'Zone' && o.input && o.width < 600); const t = z[z.length - 1]; return { x: t.x, y: t.y }; });
await tap(skip2);
await p.waitForTimeout(900);
check(JSON.stringify(await active()) === '["Map"]', 'Nach dem Ansehen zurück auf der Karte', await active());

// ---------- 7. Notizbuch aus Titelbild und Pause ----------
// Alle Jacki-Momente gesehen (seit 0.54), damit keine Blase im Spieltag die Pause verhindert.
await seed({ ...old, story: { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'], notes: ['grundlagen'], cards: [], handover: 0 } });
check((await bubbles()).length === 0, 'Gesehener Prolog: keine Frage');
await press('Menu', T.buch);
await p.waitForTimeout(500);
hits = await p.evaluate(() => window.__story.notebookHits.map((h) => h.id));
check(hits.includes('fertig'), 'Notizbuch aus dem Titelbild');
await shot('13_notizbuch_titel');
check((await outside('Menu', 5600)).length === 0, 'Notizbuch im Titelbild: Text passt ins Bild', await outside('Menu', 5600));
await tap(await hit('fertig'));
await press('Menu', T.weiter);
await p.waitForTimeout(1500);
await press('Game', T.shift);
await p.waitForTimeout(1200);
const pause = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.pause(); return s.paused; });
await p.waitForTimeout(400);
check(pause, 'Pause im Spieltag');
await press('Game', T.buch);
await p.waitForTimeout(500);
hits = await p.evaluate(() => window.__story.notebookHits.map((h) => h.id));
check(hits.includes('fertig') && hits.includes('note:grundlagen'), 'Notizbuch aus der Pause', hits.length);
await shot('14_notizbuch_pause');
check((await outside('Game', 5600)).length === 0, 'Notizbuch in der Pause: Text passt ins Bild', await outside('Game', 5600));
await tap(await hit('tab1'));
await tap(await hit('prolog'));
await p.waitForTimeout(900);
check((await prolog()).on && (await p.evaluate(() => window.__game.scene.isPaused('Game'))), 'Prolog aus der Pause: Spieltag wartet');
const skip3 = await p.evaluate(() => { const s = window.__game.scene.getScene('Prolog'); const z = s.children.list.filter((o) => o.type === 'Zone' && o.input && o.width < 600); const t = z[z.length - 1]; return { x: t.x, y: t.y }; });
await tap(skip3);
await p.waitForTimeout(800);
check(JSON.stringify(await active()) === '["Game"]' && (await p.evaluate(() => window.__game.scene.getScene('Game').paused)), 'Zurück in der Pause des Spieltags', await active());
await press('Game', T.play);
await p.waitForTimeout(600);
check(await p.evaluate(() => window.__game.scene.getScene('Game').running), 'Weiterspielen: der Tag läuft');

// ---------- Texte ----------
const missing = await p.evaluate(() => [...window.__i18n.missing]);
check(missing.length === 0, 'Keine fehlenden Übersetzungen', missing);
const table = await p.evaluate(() => window.__i18n.checkTable());
check(table.length === 0, 'Text-Tabellen ohne Lücken', table);
check(errs.length === 0, 'Keine Fehler im Browser', errs);
console.log('errors', errs);
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
