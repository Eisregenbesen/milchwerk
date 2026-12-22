// Hofladen mit 20 Sternen (0.55): Der Hofladen ist mit 20 statt 30 Sternen geschafft, die anderen Märkte bleiben bei 30.
// 1. Kurz vor dem Ziel: „Endspurt!“ hinter den Sternen auf den letzten vier Sternen (seit 0.99.4, vorher eine eigene Zeile), „★ 18 / 20“, letzter Tag, Glückwunsch mit 20 Sternen,
//    Meilenstein und Sahne-Punkte, Erfolg „Vom Hof in die Welt“, Karte mit erschlossenem Hofviertel und Abschluss-Lieferung.
// 2. Alter Stand mit 24 Sternen im Hofladen: gilt beim Laden als geschafft, Sahne-Punkte genau einmal (auch nach erneutem Laden).
// 3. Weiterspielen im Hofladen bis Stufe 15: Neues der Stufen 11 bis 14 kommt dort, eins je Tag, kein Endspurt mehr, Sterne ohne „/ 20“.
// 4. Mit `?titel` steht der Endspurt des Hofladens als Seite auf der alten Morgentafel.
//   node tests/hof20.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (H20<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
import { nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `H20${fmt[0]}_${L}`;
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
  shift: { de: '^Schicht starten$', en: '^Start shift$', es: '^Empezar turno$', ru: '^Начать смену$' }[L],
  next: { de: '^Nächster Tag$', en: '^Next day$', es: '^Día siguiente$', ru: '^Следующий день$' }[L],
  weiter: { de: '^Weiter$', en: '^Continue$', es: '^Continuar$', ru: '^Дальше$' }[L],
  spurt: { de: 'Endspurt!', en: 'Final sprint!', es: '¡Recta final!', ru: 'Финишная прямая!' }[L],
  quarter: { de: 'Viertel-Ziel', en: 'quarter goal', es: 'meta del barrio', ru: 'цель квартала' }[L],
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
  const walk = (o, ox, oy) => { if (found) return; if (hit(o)) { found = { x: ox + o.x, y: oy + o.y, d: o.depth }; return; } if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
const press = async (scene, re) => { const o = await btn(scene, re); check(!!o, `Knopf „${re}“ in ${scene}`); if (o) await tap(o); return !!o; };
/** Alle Texte einer Szene, auch in Containern; mit `minDepth` nur die darüber (Glückwunsch: 6000). */
const texts = (scene, minDepth = -1e9) => p.evaluate(([sc, md]) => {
  const out = [];
  const walk = (o, d) => { const dd = Math.max(d, o.depth ?? 0); if (o.type === 'Text' && o.visible && dd >= md) out.push(o.text); if (o.list) o.list.forEach((c) => walk(c, dd)); };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, -1e9));
  return out;
}, [scene, minDepth]);
const startGame = async () => {
  await p.evaluate(() => { const g = window.__game; const from = g.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor'); from.scene.start('Game'); });
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').startOpen), 6000);
  await p.waitForTimeout(500);
};
/** Durch alle Seiten der Morgentafel und los. */
const losGehts = async () => {
  for (let k = 0; k < 4; k++) { const w = await btn('Game', T.weiter); if (!w) break; await tap(w, 450); }
  await press('Game', T.shift);
  await p.waitForTimeout(400);
};
const startNew = () => p.evaluate(() => window.__game.scene.getScene('Game').startNew);
/** Beendet den Tag sofort. served/missed setzen die Sterne fest. */
const finish = async (served = 8) => {
  await p.evaluate(`(() => { const s = window.__game.scene.getScene('Game'); s.stats.served = ${served}; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05; })()`);
  await waitFor(async () => (await active()).includes('Shop'), 8000);
  await nachFeier(p);
  await p.waitForTimeout(1800);
};
const base = { music: 0, sound: 0, lang: L };
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
// Übergabe an die Stadt (ab 0.56) gilt als erledigt: Hier geht es nur um die Zahl der Sterne.
const STORY = { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: [], handover: 99 };
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 1, news: 1, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ['tag1'], tutDone: true, won: false, marktOpen: false, hubSeen: true, story: STORY, ...base, ...shop({}), ...o });

// ---------- 1. Kurz vor dem Ziel ----------
await seed(v3({ stars: 15, know: 8, news: 8, seen: 8, day: 9, taler: 2000, level: 5, xp: 1500 }));
check((await active()).includes('Menu'), 'Vor dem Ziel ist das Titelbild das Hauptmenü', await active());
const stars0 = (await texts('Menu')).find((t) => t.includes('★'));
check(!!stars0 && stars0.includes('★ 15 / 20'), 'Titelbild zeigt „★ 15 / 20“', stars0);
await startGame();
check(!(await texts('Game', 4000)).some((t) => t.includes(T.spurt)), 'Mit 15 Sternen noch kein Endspurt', await texts('Game', 4000));
await press('Game', T.shift);
await p.waitForTimeout(400);
await finish();
let s = await sv();
check(s.stars === 18 && !s.miles.includes('hof-sterne'), 'Nach dem Tag 18 Sterne, noch nicht geschafft', { stars: s.stars, miles: s.miles });
// Die neuen Sterne zählen sichtbar dazu: kurz warten, bis die Zahl steht.
let sh = await waitFor(async () => { const t = await texts('Shop'); return t.some((x) => x.includes('★ 18 / 20')) ? t : null; }, 5000) || await texts('Shop');
check(sh.some((t) => t.includes('★ 18 / 20')), 'Laden zeigt „★ 18 / 20“', sh.filter((t) => t.includes('★')));
// Das nächste Neue (Angebot des Tages, Stufe 11) käme erst mit dem 20. Stern: Unter der Kasse steht das Ziel.
check(sh.some((t) => /\b2\b/.test(t) && !t.includes('★ 18')), 'Unter der Kasse: noch 2 Sterne bis zum Ziel', sh.filter((t) => /\b2\b/.test(t)));
await shot('1_abend_18');
await press('Shop', T.next);
await waitFor(() => p.evaluate(() => !!window.__game.scene.getScene('Game').startOpen), 5000);
await p.waitForTimeout(500);
const fresh = await startNew();
// Zwei neue Stufen auf einmal (Kühlkette und Mittagsansturm): Es kommt nur eine dran, die andere morgen (seit 0.99.4).
check(fresh.length === 1, 'Morgentafel: nur eine Neuigkeit, obwohl zwei warten', fresh);
const panel = await texts('Game', 4000);
check(panel.some((t) => t.includes('★ 18 / 20') && t.includes(T.spurt)), 'Morgentafel zeigt „★ 18 / 20 · Endspurt!“', panel.filter((t) => t.includes('★')));
await shot('2_endspurt');
await press('Game', T.shift);
await p.waitForTimeout(400);
s = await sv();
check(s.news === 10 && s.seen === 10 && !s.story.notes.includes('endspurt'), 'Tafel gemerkt; die Karte „Endspurt“ (30 Sterne) bleibt für später', { news: s.news, seen: s.seen, notes: s.story.notes });
await finish();
s = await sv();
check(s.stars === 21 && s.miles.includes('hof-sterne') && s.sahne === 5, 'Mit dem 20. Stern geschafft: Meilenstein und 5 Sahne-Punkte', { stars: s.stars, miles: s.miles, sahne: s.sahne });
check(s.erfolge.includes('hof30'), 'Erfolg „Vom Hof in die Welt“', s.erfolge);
const done = await texts('Shop', 6000);
check(done.length > 0 && done.some((t) => /\b20\b/.test(t)), 'Glückwunsch nennt 20 Sterne', done.map((t) => t.slice(0, 80)));
await shot('3_glueckwunsch');
await press('Shop', T.weiter);
check(!!(await btn('Shop', T.quarter)), 'Danach führt ein Knopf zum Viertel-Ziel auf der Karte');
check(!!(await btn('Shop', T.next)), 'Weiterspielen im Hofladen geht („Nächster Tag“)');
await press('Shop', T.quarter);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5), 20000);
await p.waitForTimeout(1200);
const map = await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); const s = window.__save(); return { open: m.open, shipped: s.city.shipped, ramp: s.city.ramp, home: window.__game.scene.isActive('Map') }; });
check(map.home && map.open && map.open[0] === true && !map.open[1], 'Karte: Hofviertel ist Bauland, das nächste noch nicht', map.open);
check(map.shipped.includes('hof') && (map.ramp.holz ?? 0) > 0, 'Abschluss-Lieferung ist im Bauhof', { shipped: map.shipped, ramp: map.ramp });
await shot('4_karte');

// ---------- 2. Alter Stand mit 24 Sternen ----------
await seed(v3({ stars: 24, know: 12, news: 12, seen: 12, day: 13, taler: 3000, sahne: 0, level: 6, xp: 1900 }));
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') || window.__game.scene.isActive('Menu')), 20000);
s = await sv();
check(s.miles.includes('hof-sterne') && s.sahne === 5, 'Alter Stand mit 24 Sternen: beim Laden geschafft, 5 Sahne-Punkte', { miles: s.miles, sahne: s.sahne });
check(s.story.cards.includes('k1'), 'Das Kapitel des Hofladens steht im Notizbuch', s.story.cards);
check((await active()).includes('Map'), 'Hauptmenü ist jetzt die Karte', await active());
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5), 20000);
await p.waitForTimeout(1500);
s = await sv();
check(s.city.shipped.includes('hof'), 'Die Karte schickt die Abschluss-Lieferung', s.city.shipped);
await shot('5_alter_stand');
await p.reload();
await p.waitForTimeout(2500);
s = await sv();
check(s.sahne === 5 && s.miles.filter((m) => m === 'hof-sterne').length === 1, 'Nach erneutem Laden: Sahne-Punkte nicht doppelt', { sahne: s.sahne, miles: s.miles });
// Ein Stand mit 19 Sternen ist noch nicht geschafft.
await seed(v3({ stars: 19, know: 10, news: 10, seen: 10, day: 11 }));
s = await sv();
check(!s.miles.includes('hof-sterne') && s.sahne === 0, 'Alter Stand mit 19 Sternen: noch nicht geschafft', { miles: s.miles, sahne: s.sahne });

// ---------- 3. Weiterspielen bis Stufe 15 ----------
await seed(v3({ stars: 20, know: 10, news: 10, seen: 10, day: 12, taler: 3000, sahne: 5, miles: ['hof-sterne'], level: 6, xp: 1900 }));
await startGame();
let f = await startNew();
check(f.length === 1 && !f.some((t) => t.includes('20')), 'Nach dem Ziel: „Heute neu: Angebot des Tages“ im Hofladen, kein Endspurt', f);
let pt = await texts('Game', 4000);
check(pt.some((t) => /★ 20$/.test(t.trim())), 'Morgentafel zeigt „★ 20“ ohne Ziel', pt.filter((t) => t.includes('★')));
await press('Game', T.shift);
await p.waitForTimeout(400);
await p.evaluate(() => { window.__save().stars = 26; });
await finish();
s = await sv();
check(s.stars === 29 && s.sahne === 5, 'Weitergespielt bis 29 Sterne, keine neuen Sahne-Punkte', { stars: s.stars, sahne: s.sahne });
check((await p.evaluate(() => window.__game.scene.getScene('Shop').stats.done)) === false && !(await texts('Shop', 6000)).some((t) => /\b2[09]\b/.test(t)), 'Kein zweiter Glückwunsch', await texts('Shop', 6000));
sh = await waitFor(async () => { const t = await texts('Shop'); return t.some((x) => x.includes('★ 29')) ? t : null; }, 5000) || await texts('Shop');
check(!sh.some((t) => t.includes('/ 20')), 'Laden zeigt die Sterne ohne Ziel', sh.filter((t) => t.includes('★')));
await press('Shop', T.next);
await waitFor(() => p.evaluate(() => !!window.__game.scene.getScene('Game').startOpen), 5000);
await p.waitForTimeout(500);
f = await startNew();
check(f.length === 1 && !(await texts('Game', 4000)).some((t) => t.includes(T.spurt)), 'Stufe 15 im Hofladen: eine Neuigkeit, aber kein Endspurt', f);
await shot('6_stufe15');
await press('Game', T.shift);
await p.waitForTimeout(400);
s = await sv();
check(s.news === 15 && s.know === 15, 'Alles bis Stufe 15 gilt als bekannt', { news: s.news, know: s.know });
// Drei Neuigkeiten warteten (Vorbestellungen, Kontrolle, Doppeltage): Die anderen beiden kommen an den nächsten Tagen, danach nichts mehr.
const reihe = [f[0]];
for (let k = 0; k < 3; k++) {
  await finish();
  await press('Shop', T.next);
  await waitFor(() => p.evaluate(() => !!window.__game.scene.getScene('Game').startOpen), 5000);
  await p.waitForTimeout(500);
  reihe.push((await startNew())[0] ?? '');
  await losGehts();
}
check(new Set(reihe).size === 4 && reihe[3] === '' && (await sv()).lern.da.slice(-3).join() === 'vor,kontrolle,doppel', 'Jeden Morgen genau eine, dann ist alles gelernt', reihe);

// ---------- 4. Alte Morgentafel mit ?titel ----------
await seed(v3({ stars: 16, know: 9, news: 9, seen: 8, day: 10, story: undefined }), `${URL0}?titel`);
await startGame();
const pages = [];
for (let k = 0; k < 5; k++) {
  pages.push((await texts('Game', 4000)).join(' | '));
  const more = await btn('Game', T.weiter);
  if (!more) break;
  await tap(more, 400);
}
check(pages.some((t) => t.includes('20')), 'Mit ?titel: Endspurt des Hofladens als Seite auf der Tafel', pages.map((t) => t.slice(0, 120)));
await shot('7_titel_endspurt');

// ---------- Texte ----------
const missing = await p.evaluate(() => [...(window.__i18n.missing || [])]);
check(!missing.length, 'Alle Texte übersetzt', missing.slice(0, 5));
const table = await p.evaluate(() => window.__i18n.checkTable());
check(!table.length, 'Übersetzungstabellen sauber', table.slice(0, 5));
console.log('missing', JSON.stringify(missing));
console.log('errors', JSON.stringify(errs));
await b.close();
console.log(fails.length || errs.length ? `FEHLER: ${fails.length} Prüfungen, ${errs.length} Fehler` : 'ALLES OK');
