// Meisterprüfungen und Tages-Challenge (Ideen 10 und 11), im Browser:
// 1. Ein alter Stand (ohne Meisterprüfungen) lädt. Im geschafften Dorfladen steht unter der Kasse der Knopf „Meisterprüfung 0/3“,
//    er öffnet die Tafel mit drei Prüfungen. Alles liegt im Bild, keine Schrift unter einem Knopf.
// 2. Frische-Prüfung: Die Tafel vor der Schicht nennt die Prüfung und die Aufgabe, im Fenster steht das Schild. Die Prüfung
//    übersteht das Drehen. Saure Ware macht das Schild rot. Ohne saure Ware ist sie bestanden: Zeile auf dem Bon, Band oben.
// 3. Handarbeit: Die Sortierer haben frei. 4. Ordnung: Die dritte bestandene Prüfung bringt den Pokal, eine kleine Feier,
//    den Pokal auf der Karte und das Pokal-Schild im Schmuck (anlegen geht).
// 5. Tages-Challenge aus dem Menü der Karte: Plan, Spieltag auf einer Kopie (der gespeicherte Stand bleibt), gleicher Tag
//    gleiche Kundschaft (zwei Durchgänge mit festen Schritten), anderer Tag andere. Ergebnis, Teilen (Text in der
//    Zwischenablage), Drehen. Danach ist der echte Stand unverändert, nur die Zähler der Challenge sind neu.
// 6. Mit `?titel` gibt es keinen Knopf im Laden. Keine fehlenden Übersetzungen, keine Seitenfehler.
//   node tests/meister.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Me<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
import { nachFeier, ganzerBon } from './_feier.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const VR = { width: VP.height, height: VP.width };
const tag = `Me${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'file://' }).catch(() => {});
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : (typeof info === 'string' ? info : JSON.stringify(info))); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
await p.goto(URL0);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 500) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const seed = (s, url = URL0) => laden(p, KEY, s, { url, ms: 1500 });
const waitFor = async (fn, ms = 5000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const mt = (de, ...a) => p.evaluate(([de, a]) => window.__meister.mt(de, ...a), [de, a]);
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  const s = window.__game.scene.getScene(sc);
  // Ein langer Name steht auf zwei Zeilen („Tages-“ und „Challenge“).
  const wort = (t) => t.text.replace(/-\n/g, '-').replace(/\n/g, ' ');
  const hit = (o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re).test(wort(t)));
  let found = null;
  const walk = (o, ox, oy) => { if (hit(o) && (!found || (o.depth ?? 0) >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth ?? 0 }; if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
const press = async (scene, text, ms = 700) => { const o = await btn(scene, `^${esc(text)}$`); check(!!o, `Knopf „${text}“ in ${scene}`); if (o) await tap(o, ms); return !!o; };
/** Alle sichtbaren Texte einer Szene (auch in Containern) ab einer Tiefe. */
const texts = (scene, depth = 0) => p.evaluate(([sc, depth]) => {
  const out = [];
  const walk = (o, d) => { const dd = Math.max(d, o.depth || 0); if (o.type === 'Text' && o.visible && o.text && dd >= depth) out.push(o.text); if (o.type === 'Container') o.list.forEach((c) => walk(c, dd)); };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, 0));
  return out;
}, [scene, depth]);
/** Liegt alles im Bild, und liegt keine Schrift unter einem fremden Knopf? (ab einer Tiefe, Bänder oben ausgenommen) */
const layout = (scene, depth = 0, over = true) => p.evaluate(([sc, depth, over]) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const out = [];
  const all = [];
  const walk = (o, d, parent) => { const dd = Math.max(d, o.depth || 0); if (!o.visible || !o.active) return; if (dd >= depth && dd < 7000) all.push({ o, parent }); if (o.type === 'Container') o.list.forEach((c) => walk(c, dd, o)); };
  s.children.list.forEach((o) => walk(o, 0, null));
  for (const { o } of all) {
    if (o.type !== 'Text' || !o.text) continue;
    const r = o.getBounds();
    if (r.x < 2 || r.y < 0 || r.right > W - 2 || r.bottom > H) out.push(`ragt heraus: ${o.text.slice(0, 40)} ${[r.x, r.y, r.right, r.bottom].map(Math.round)}`);
  }
  const boxes = over ? all.filter(({ o }) => o.type === 'Container' && o.input && o.input.enabled) : [];
  for (const { o: t, parent } of all) {
    if (t.type !== 'Text' || !t.text) continue;
    const a = t.getBounds();
    for (const { o: bx } of boxes) {
      if (bx === parent) continue;
      const bb = bx.getBounds();
      if (a.right > bb.x + 2 && a.x < bb.right - 2 && a.bottom > bb.y + 2 && a.y < bb.bottom - 2) out.push(`unter einem Knopf: ${t.text.slice(0, 30)}`);
    }
  }
  return out;
}, [scene, depth, over]);
/** Text auf dem Knopf zu den Meisterprüfungen im Laden (quer neben „Zur Karte“ nur „1/3“). */
const examBtn = () => p.evaluate(() => { const c = window.__game.scene.getScene('Shop').children.list.find((o) => o.name === 'meister' && o.active); return c ? c.list.find((t) => t.type === 'Text').text : null; });
/** Beendet alle Szenen und wartet, bis sie es sind: Phaser stoppt erst im nächsten Takt und träfe sonst noch die Szene, die gleich danach startet. */
const stopAll = async () => {
  await p.evaluate(() => { for (const s of window.__game.scene.getScenes(true)) if (s.scene.key !== 'Cursor') s.scene.stop(); });
  await p.waitForFunction(() => window.__game.scene.getScenes(true).every((s) => s.scene.key === 'Cursor'), null, { timeout: 20000, polling: 50 });
};
/** Wartet, bis die Schilder für geschaffte Erfolge vorbei sind: Sie kommen kurz dazu, sind antippbar und gehören nicht zum Laden selbst. */
const ohneSchilder = () => p.waitForFunction(() => !window.__feier.laeuft(window.__game.scene.getScene('Shop')), null, { timeout: 60000, polling: 200 });
/** Dreht das Bild und wartet, bis der Spieltag im neuen Format läuft und sein Schild wieder hängt. */
const drehen = async (vp) => {
  await p.setViewportSize(vp);
  await waitFor(() => p.evaluate((quer) => { const g = window.__game, s = g.scene.getScene('Game'); return g.scale.width > g.scale.height === quer && g.scene.isActive('Game') && s.running && s.children.list.some((o) => o.name === 'sondertag' && o.active); }, vp.width > vp.height), 20000);
  await p.waitForTimeout(1200);
};
/** Tafel vor der Schicht wegtippen: erst alle „Weiter“, dann „Schicht starten“. */
const startShift = async (ms = 700) => {
  const tr0 = (de) => p.evaluate((de) => window.__sichern.tr(de), de);
  for (let k = 0; k < 4; k++) { const w = await btn('Game', `^${esc(await tr0('Weiter'))}$`); if (!w) break; await tap(w, 400); }
  return press('Game', await tr0('Schicht starten'), ms);
};
const gameReady = () => waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').startOpen > 0), 8000);
const G = 'window.__game.scene.getScene("Game")';

const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wunsch', 'wache'];
const story = { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1'], handover: 99 };
const shop = (o) => ({ day: 20, stars: 30, seen: 15, taler: 5000, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), friends: {}, wishSeen: true, ...o });
/** Stand von vor den Meisterprüfungen: Hofladen und Dorfladen geschafft, im Dorfladen ein Sortierer an der Milch. */
const oldSave = () => ({
  v: 3, mode: 'dorf', shops: { hof: shop({}) }, stadt: 50000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne'], started: true, sahne: 5, sahneSpent: 0, perks: {},
  erfolge: ['erster'], tutDone: true, won: false, marktOpen: true, hubSeen: true, music: 0, sound: 0, lang: L, ...shop({ stars: 30, upgrades: { h_leitung: 1, s_milch: 1 } }),
  city: { built: { kuhweide: 1, wachhaus: 1 }, lots: Array.from({ length: 38 }, (_, i) => ['kuhweide', 'wachhaus'][i] ?? null), goals: [true], feste: [], kampf: { seen: true } },
  story,
});
const toShop = async () => {
  await stopAll();
  await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map'), 'dorf'));
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Shop')), 5000);
  await p.waitForTimeout(900);
};
/** Spielt den Prüfungstag zu Ende, mit diesen Zahlen. */
const endExamDay = async (stats) => {
  await p.evaluate(([stats]) => { const s = window.__game.scene.getScene('Game'); s.running = true; Object.assign(s.stats, stats); s.endDay(false); }, [stats]);
  await nachFeier(p);
  await p.waitForTimeout(1400);
};
const startExam = async (id) => {
  await toShop();
  const mb = await btn('Shop', esc(await mt('Meisterprüfung')));
  check(!!mb, `Knopf „Meisterprüfung“ im Laden (${id})`);
  if (mb) await tap(mb, 700);
  const hit = await waitFor(() => p.evaluate((id) => window.__meister.state.hits.find((h) => h.id === id), id), 10000);
  check(!!hit, `Tafel mit Knopf für ${id}`);
  if (hit) await tap(hit, 300);
  await gameReady();
  await p.waitForTimeout(600);
};

// ---------- 1. Alter Stand, Knopf und Tafel ----------
console.log('== Laden ==');
await seed(oldSave());
let s = await sv();
check(JSON.stringify(s.meister) === JSON.stringify({ done: {}, tries: 0, peek: 0 }) && s.tages.n === 0 && s.tages.best === null, 'alter Stand: Meisterprüfungen und Challenge beginnen leer', { m: s.meister, t: s.tages });
await toShop();
const label0 = await btn('Shop', `^${esc(await mt('Meisterprüfung'))}\\s+0/3$`);
check(!!label0, 'Knopf „Meisterprüfung 0/3“ unter der Kasse');
await ohneSchilder();
check(!(await layout('Shop')).length, 'Laden mit Knopf: alles im Bild', await layout('Shop'));
await shot('1_laden');
await tap(label0, 700);
check(await waitFor(() => p.evaluate(() => window.__meister.state.open && window.__meister.state.hits.length === 3), 10000), 'Tafel mit drei Prüfungen offen');
const tt = await texts('Shop', 5200);
for (const k of ['Frische-Prüfung', 'Handarbeit', 'Ordnungsprüfung']) check(tt.includes(await mt(k)), `Tafel nennt ${k}`, tt);
check(!(await layout('Shop', 5200)).length, 'Tafel: alles im Bild, keine Schrift unter einem Knopf', await layout('Shop', 5200));
await shot('2_tafel');
await press('Shop', await mt('Schließen'));
check(await p.evaluate(() => !window.__meister.state.open), '„Schließen“ schließt die Tafel');

// ---------- 2. Frische-Prüfung ----------
console.log('== Frische-Prüfung ==');
await startExam('frisch');
check((await p.evaluate(`${G}.exam`)) === 'frisch', 'Spieltag läuft als Frische-Prüfung');
let st = await texts('Game', 4000);
const headline = await mt('Meisterprüfung: {0}', await mt('Frische-Prüfung'));
check(st.includes(headline), 'Überschrift „Meisterprüfung: Frische-Prüfung“', st);
const task = await mt('Nichts wird sauer: Schaff den Tag, ohne dass eine Ware sauer wird.');
check(st.some((t) => t.includes(task)), 'Aufgabe auf der ersten Tafel', st);
await shot('3_vor_der_schicht');
await startShift(900);
const chip = () => p.evaluate(() => { const c = window.__game.scene.getScene('Game').children.list.find((o) => o.name === 'sondertag' && o.active); return c ? c.list.find((t) => t.type === 'Text').text : null; });
check((await chip()) === (await mt('Frische-Prüfung')), 'Schild im Fenster: Frische-Prüfung', await chip());
check(!(await layout('Game', 0, false)).length, 'Spieltag: alles im Bild', await layout('Game', 0, false));
await shot('4_schild');
// Drehen: die Prüfung bleibt
await drehen(VR);
check((await p.evaluate(`${G}.exam`)) === 'frisch' && (await chip()) === (await mt('Frische-Prüfung')), 'nach dem Drehen: Prüfung und Schild bleiben');
check(!(await layout('Game', 0, false)).length, 'gedreht: alles im Bild', await layout('Game', 0, false));
await shot('5_gedreht');
await drehen(VP);
// Saure Ware: Schild wird rot, der Tag läuft weiter
await p.evaluate(() => window.__game.scene.getScene('Game').examFail());
await p.waitForTimeout(300);
// Hängt im Fenster schon viel, steht nur „Verpatzt“ da (seit 0.99.54), nie ein abgeschnittener Satz.
const verpatzt = [await mt('{0}: verpatzt', await mt('Frische-Prüfung')), await p.evaluate(() => window.__meister.sondertag.specialChipKurz(true))];
check(verpatzt.every(Boolean) && verpatzt.includes(await chip()) && (await p.evaluate(`${G}.running`)), 'verpatzt: Schild sagt es, der Tag läuft weiter', await chip());
await shot('6_verpatzt');
await p.evaluate(() => { window.__game.scene.getScene('Game').examFailed = false; });
await endExamDay({ served: 14, bonusSales: 3, soured: 0, missed: 0 });
s = await sv();
check((s.meister.done.dorf ?? []).join() === 'frisch' && s.meister.tries === 1, 'Frische-Prüfung bestanden und gespeichert', s.meister);
check((await stored()).meister.done.dorf?.[0] === 'frisch', 'auch im gespeicherten Stand');
let bon = await ganzerBon(p);
check(bon.includes(await mt('Frische-Prüfung')) && bon.includes(await mt('Bestanden')), 'Bon: Zeile „Frische-Prüfung … Bestanden“', bon);
check(await p.evaluate(() => window.__meister.state.celebrated === 'bestanden'), 'Schild „Meisterprüfung bestanden!“');
check(await p.evaluate(() => window.__game.scene.getScene('Shop').children.list.some((o) => o.name === 'meister_band')), 'das Schild ist nach der Feier zu sehen');
check(new RegExp(`^(${esc(await mt('Meisterprüfung'))}\\s+)?1/3$`).test(await examBtn()), 'Knopf zeigt jetzt 1/3', await examBtn());
await ohneSchilder();
check(!(await layout('Shop')).length, 'Bon mit Prüfung: alles im Bild', await layout('Shop'));
await shot('7_bon');
check(await p.evaluate(() => window.__meister.sondertag.sondertag() === null), 'nach dem Prüfungstag ist wieder ein normaler Tag');

// ---------- 3. Handarbeit ----------
console.log('== Handarbeit ==');
await stopAll();
await p.evaluate(() => window.__game.scene.start('Game'));
await gameReady();
const normalSorters = await p.evaluate(`${G}.sorters.length`);
check(normalSorters >= 1 && (await p.evaluate(`${G}.exam`)) === '', 'normaler Tag: der Sortierer an der Milch arbeitet', normalSorters);
check((await p.evaluate(`${G}.zSeed`)) === 0, 'normaler Tag: ohne festen Zufall');
await p.evaluate(() => window.__game.scene.getScene('Game').endDay(true)).catch(() => {});
await startExam('hand');
check((await p.evaluate(`${G}.exam`)) === 'hand' && (await p.evaluate(`${G}.sorters.length`)) === 0, 'Handarbeit: keine Sortierer am Regal');
await endExamDay({ served: 14, bonusSales: 3, soured: 2, missed: 1 });
s = await sv();
check((s.meister.done.dorf ?? []).join() === 'frisch,hand', 'Handarbeit mit zwei Sternen bestanden', s.meister.done);

// ---------- 4. Ordnung: der Pokal ----------
console.log('== Ordnungsprüfung und Pokal ==');
await startExam('ordnung');
await endExamDay({ served: 12, bonusSales: 11, soured: 0, missed: 0 });
s = await sv();
check((s.meister.done.dorf ?? []).length === 2 && (await ganzerBon(p)).includes(await mt('Verpatzt')), 'eine Bestellung ohne Bonus: verpatzt', s.meister.done);
await startExam('ordnung');
await endExamDay({ served: 12, bonusSales: 12, soured: 0, missed: 0 });
s = await sv();
check((s.meister.done.dorf ?? []).join() === 'frisch,hand,ordnung' && s.meister.tries === 4, 'alle drei bestanden', s.meister);
check(await p.evaluate(() => window.__meister.state.celebrated === 'pokal'), 'Feier mit dem goldenen Pokal');
const party = await texts('Shop', 5200);
check(party.includes(await mt('Goldener Pokal für {0}!', await p.evaluate(() => window.__sichern.tr('Dorfladen')))), 'Feier nennt den Dorfladen', party);
check(!(await layout('Shop', 5200)).length, 'Feier: alles im Bild', await layout('Shop', 5200));
await shot('8_pokal');
await press('Shop', await p.evaluate(() => window.__sichern.tr('Fertig')));
check([await mt('Meisterprüfungen'), '3/3'].includes(await examBtn()), 'Knopf heißt jetzt „Meisterprüfungen“ (quer: 3/3)', await examBtn());

// Karte: der Pokal am Dorfladen, nicht am Hofladen
await stopAll();
await p.evaluate(() => window.__game.scene.start('Map', { look: 'dorf' }));
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5), 20000);
await p.waitForTimeout(1500);
const cups = await p.evaluate(() => { const out = []; const walk = (o) => { if (/^pokal_/.test(o.name || '') && o.active) out.push(o.name); if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene('Map').children.list.forEach(walk); return out; });
check(cups.join() === 'pokal_dorf', 'Karte: Pokal nur am Dorfladen', cups);
await shot('9_karte');
// Schmuck: das Pokal-Schild ist da und lässt sich anlegen
await p.evaluate(() => window.__schmuck.open(window.__game.scene.getScene('Map')));
await p.waitForTimeout(700);
const hits = await p.evaluate(() => window.__schmuck.hits.map((h) => ({ ...h })));
const sign = hits.find((h) => h.art === 'schild' && h.id === 'pokal');
check(hits.length === 24 && sign?.open, 'Schmuck: 24 Kacheln, das Pokal-Schild ist frei', { n: hits.length, sign });
check(!(await layout('Map', 5000)).length, 'Schmuck: alles im Bild', await layout('Map', 5000));
if (sign) await tap(sign, 700);
s = await sv();
check(s.look.schild === 'pokal' && s.meister.peek === 1, 'Pokal-Schild angelegt, Punkt am Knopf weg', { look: s.look.schild, peek: s.meister.peek });
await shot('10_schmuck');
await press('Map', await p.evaluate(() => window.__sichern.tr('Fertig')));

// ---------- 5. Tages-Challenge ----------
console.log('== Tages-Challenge ==');
// Ein fester Tag ohne Sortierer, damit beide Durchgänge ganz ohne Zutun gleich laufen.
const day = await p.evaluate(() => {
  const T = window.__meister.tages;
  for (let i = 0; i < 60; i++) { const d = new Date(2027, 2, 1 + i, 10); const plan = T.tagesPlan(T.dateKey(d)); if (!plan.sorters.length && plan.event !== 'verzug') return d.getTime(); }
  return 0;
});
await p.evaluate((t) => { window.__town.clock = () => new Date(t); }, day);
const before = await stored();
await p.evaluate(() => window.__game.scene.getScene('Map').openMenu(false));
await p.waitForTimeout(500);
check(await press('Map', await mt('Tages-Challenge'), 1400), 'Menü der Karte: Knopf „Tages-Challenge“');
check((await active()).includes('Tages'), 'Tafel der Tages-Challenge offen');
const intro = await texts('Tages');
check(intro.includes(await mt('Heute noch nicht gespielt')), 'Tafel: heute noch nicht gespielt', intro);
check(!(await layout('Tages')).length, 'Tafel der Challenge: alles im Bild', await layout('Tages'));
await shot('11_challenge');
const runChallenge = async (dayMs) => {
  await p.evaluate((t) => { window.__town.clock = () => new Date(t); }, dayMs);
  await stopAll();
  await p.evaluate(() => window.__game.scene.start('Tages', {}));
  await p.waitForTimeout(900);
  const los = await btn('Tages', `^${esc(await mt('Los geht’s'))}$`);
  if (los) await tap(los, 400);
  await gameReady();
  // Aufschreiben schon vor dem Start der Schicht: Unter Last kann die erste Lieferung sonst in Echtzeit vor dem Haken kommen.
  await p.evaluate(() => {
    const s = window.__game.scene.getScene('Game');
    const rec = (window.__rec = { orders: [], loads: [], add: s.addOrder, del: s.deliver });
    s.addOrder = (o) => { rec.orders.push(`${o.kind}:${o.counts.map(([pr, n]) => `${pr.id}×${n}`).join('+')}:${o.face}`); return rec.add.call(s, o); };
    s.deliver = () => { const n = s.items.length; const r = rec.del.call(s); rec.loads.push(s.items.slice(n).map((it) => `${it.product.id}/${it.life}`).sort().join(',')); return r; };
  });
  await startShift(400);
  // Feste Schritte statt Bildern: 40 s Spielzeit, dabei jede neue Bestellung und Lieferung aufschreiben.
  return p.evaluate(() => {
    const s = window.__game.scene.getScene('Game');
    const rec = window.__rec;
    for (let i = 0; i < 800; i++) s.step(0.05);
    s.addOrder = rec.add;
    s.deliver = rec.del;
    return { orders: rec.orders, loads: rec.loads, chal: s.chalDate, mode: window.__save().mode, taler: window.__save().taler };
  });
};
// Die ersten Bilder laufen in Echtzeit, darum kann ein Lauf am Ende ein Stück weiter sein: verglichen wird der gemeinsame Anfang.
const same = (a, b) => { const n = Math.min(a.length, b.length); return n > 0 && JSON.stringify(a.slice(0, n)) === JSON.stringify(b.slice(0, n)); };
const r1 = await runChallenge(day);
check(r1.chal && r1.mode === 'hof' && r1.taler !== before.taler, 'Challenge spielt im Hofladen auf der Kopie', { chal: r1.chal, mode: r1.mode });
check((await stored()).mode === before.mode && (await stored()).taler === before.taler, 'gespeicherter Stand bleibt während der Challenge, wie er war');
check(!(await layout('Game', 0, false)).length, 'Spieltag der Challenge: alles im Bild', await layout('Game', 0, false));
check((await chip()) === (await mt('Tages-Challenge {0}', await p.evaluate((t) => window.__meister.sondertag.shortDate(window.__meister.tages.dateKey(new Date(t))), day))), 'Schild: Tages-Challenge mit Datum', await chip());
await shot('12_challenge_tag');
const r2 = await runChallenge(day);
check(r1.orders.length >= 4 && r1.loads.length >= 1 && r2.orders.length >= 4 && r2.loads.length >= 1, 'genug Bestellungen und Lieferungen für den Vergleich', { o: [r1.orders.length, r2.orders.length], l: [r1.loads.length, r2.loads.length] });
check(same(r1.orders, r2.orders), 'gleicher Tag: dieselbe Kundschaft in derselben Reihenfolge', { r1: r1.orders.slice(0, 4), r2: r2.orders.slice(0, 4) });
check(same(r1.loads, r2.loads), 'gleicher Tag: dieselben Lieferungen', { r1: r1.loads.slice(0, 2), r2: r2.loads.slice(0, 2) });
const r3 = await runChallenge(day + 86400000 * 3);
check(JSON.stringify(r1.orders) !== JSON.stringify(r3.orders), 'anderer Tag: andere Kundschaft');
// Abgebrochen (Laden geschlossen): zählt als gespielt, mit null Sternen, an einem anderen Tag
await p.evaluate(() => { window.__game.scene.getScene('Game').endDay(true); });
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Tages')), 6000);
await p.waitForTimeout(600);
// Ergebnis eintragen: ein guter Durchgang
await runChallenge(day);
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.running = true; Object.assign(s.stats, { served: 41, missed: 0, soured: 0, bestCombo: 17 }); s.endDay(false); });
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Tages')), 6000);
await p.waitForTimeout(1800);
s = await sv();
const now = await stored();
check(s.mode === before.mode && s.taler === before.taler && s.stars === before.stars && JSON.stringify(s.upgrades) === JSON.stringify(before.upgrades) && JSON.stringify(s.erfolge) === JSON.stringify(before.erfolge), 'danach: echter Stand unverändert (Markt, Taler, Sterne, Ausbauten, Erfolge)', { mode: s.mode, taler: s.taler });
check(now.tages.n === 2 && now.tages.best?.served === 41 && now.tages.best?.stars === 3 && now.tages.drei === 1 && now.tages.tage === 2, 'Zähler der Challenge gespeichert', now.tages);
const res = await texts('Tages');
check(res.includes(await mt('Neuer Bestwert heute!')) && res.includes('41'), 'Ergebnis: Bestwert und Zahlen', res);
check(!(await layout('Tages')).length, 'Ergebnis: alles im Bild', await layout('Tages'));
await shot('13_ergebnis');
await press('Tages', await mt('Teilen'), 1200);
const sh = await p.evaluate(() => ({ ...window.__meister.tagesState }));
const want = await p.evaluate(() => window.__meister.shareText(window.__save().tages.best));
check(sh.text === want && /★★★/.test(sh.text) && sh.text.includes('41') && sh.text.endsWith('https://eisregenbesen.github.io/milchwerk/'), 'Teilen: Text mit Datum, Sternen, Zahlen und Link zur Web-App', sh);
check(['kopiert', 'geteilt'].includes(sh.how), 'Teilen: kopiert oder geteilt', sh.how);
const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => '')).catch(() => '');
if (sh.how === 'kopiert' && clip) check(clip === want, 'in der Zwischenablage steht der Text', clip);
await shot('14_geteilt');
await p.setViewportSize(VR);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Tages')), 4000);
await p.waitForTimeout(1500);
check((await texts('Tages')).includes('41') && !(await layout('Tages')).length, 'gedreht: Ergebnis bleibt, alles im Bild', await layout('Tages'));
await shot('15_gedreht');
await p.setViewportSize(VP);
await p.waitForTimeout(1200);
// Zurück zur Karte
await stopAll();
await p.evaluate(() => window.__game.scene.start('Tages', {}));
await p.waitForTimeout(900);
const back = await texts('Tages');
check(back.some((t) => t.includes('41')), 'Tafel zeigt das Beste von heute');

const miss0 = await p.evaluate(() => [...window.__i18n.missing]);
check(!miss0.length, 'keine fehlenden Übersetzungen bis hier', miss0);

// ---------- 6. ?titel, Übersetzungen ----------
console.log('== Ältere Prüfläufe ==');
await seed(oldSave(), URL0 + '?titel');
await stopAll();
await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map'), 'dorf'));
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Shop')), 5000);
await p.waitForTimeout(800);
check(!(await btn('Shop', esc(await mt('Meisterprüfung')))), 'mit ?titel kein Knopf im Laden');
const miss = await p.evaluate(() => [...window.__i18n.missing]);
check(!miss.length, 'keine fehlenden Übersetzungen', miss);
const bad = await p.evaluate(() => window.__i18n.checkTable());
check(!bad.length, 'Tabellen in Ordnung', bad);
if (errs.length) console.log('FEHLER Seitenfehler', errs.length, errs.slice(0, 3));
await b.close();
if (fails.length || errs.length) { console.log(`FEHLER (${fails.length}):`, fails.join(' | ')); process.exit(1); }
console.log('ALLES OK');
