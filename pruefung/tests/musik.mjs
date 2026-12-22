// Mehr Musik (Idee 4): gemütliche Lieder als Voreinstellung, Techno wählbar, kurze Melodien, sanfte Übergänge.
// node tests/musik.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Mu<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
// 1. Alter Spielstand ohne Musik-Art: gemütlich. Welches Lied wo: Karte, Laden und Spieltag eines Markts, Milchwache,
//    zurück zur Karte, Titelbild. Drehen mitten im Spieltag wechselt das Lied nicht.
// 2. Einstellungen (Karte und Pause): das Feld unter „Musik“ zeigt die Art, ein Tipp wechselt (gespeichert, für alle
//    Spielstände), alle Texte bleiben in der Tafel. Mit Techno spielt die Karte wie bis 0.64 das Stück des Markts.
// 3. Kurze Melodien an den richtigen Stellen: drei Sterne (nicht bei zwei), Viertelfest, Finale.
// 4. Nur mit Sprache de (der Klang hängt nicht an der Sprache): jedes Lied offline gerechnet: nicht stumm, kein Übersteuern,
//    so laut wie Techno, nicht mehr Klangquellen als Techno; Übergang zwischen zwei Liedern ohne Loch und ohne Knall;
//    kurze Melodie über einem Lied ohne Übersteuern.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `Mu${fmt[0]}_${L}`;
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(450); };
const KEY = 'milchwerk-save-v2';
const M = `window.__game.scene.getScene('Map')`;
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'oeffnung-dorf'], notes: [], cards: [], handover: 99 };
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0.5, sound: 0, lang: L, story: STORY, ...shop({}), ...o });
const cityA = {
  goals: [true, false, false, false, false, false, false], shipped: ['hof', 'dorf'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus'],
  made: {}, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {},
};
const done = v3({ mode: 'dorf', stars: 12, seen: 6, stadt: 40000, taler: 900, sahne: 4, miles: ['hof-sterne'], shops: { hof: shop({ taler: 300 }) }, city: cityA });
const load = async (s, url = URL0) => {
  await p.goto('about:blank');
  await p.goto(url);
  await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(url);
  await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
};
const on = async (key) => { await p.waitForFunction((key) => { const g = window.__game; return g.scene.isActive(key) && g.scene.getScene(key).sys.settings.status === 5; }, key, { timeout: 30000 }).catch(() => console.log('BILD NOT FOUND', key)); await p.waitForTimeout(500); };
const now = () => p.evaluate(() => window.__music.music.now());
const want = async () => (await now()).want;
// Der Spieler übernimmt das gewünschte Lied beim nächsten Planen (alle 90 ms), wenn Ton läuft.
const playing = async (id) => { await p.waitForFunction((id) => window.__music.music.now().song === id, id, { timeout: 4000 }).catch(() => 0); return (await now()).song; };
const tr = (de) => p.evaluate((de) => window.__sichern.tr(de), de);

// Kurze Melodien mitschreiben: `music` ist dasselbe Objekt, das die Bilder benutzen.
const spy = () => p.evaluate(() => { window.__tusch = []; const m = window.__music.music; if (!m.__orig) m.__orig = m.tusch; m.tusch = (id) => { window.__tusch.push(id); m.__orig(id); }; });
const tusches = () => p.evaluate(() => window.__tusch.slice());

// ---------- 1. Welches Lied wo ----------
await load(done);
await on('Map');
check((await p.evaluate(() => window.__save().musicStyle)) === 'gemuetlich', 'alter Spielstand ohne Musik-Art: gemütlich');
check((await want()) === 'karte', 'auf der Karte: das Lied der Karte', await now());
// Ton gibt es erst nach einer Taste oder einem Tipp.
await p.keyboard.press('q');
await p.waitForTimeout(500);
const running = (await now()).running;
check(running, 'nach einer Taste läuft der Ton');
check((await playing('karte')) === 'karte', 'und das Lied der Karte spielt', await now());
await shot('1_karte');
// In den Dorfladen: schon im Laden das Lied des Markts, im Spieltag dasselbe ohne neuen Anfang.
await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map')));
await on('Shop');
check((await want()) === 'dorf' && (await playing('dorf')) === 'dorf', 'im Laden des Dorfladens: das Lied des Dorfladens', await now());
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Game'));
await on('Game');
check((await want()) === 'dorf' && (await now()).song === 'dorf', 'im Spieltag läuft dasselbe Lied weiter', await now());
// Drehen baut den Spieltag neu auf, das Lied bleibt.
await p.setViewportSize({ width: VH, height: VW });
await p.waitForTimeout(1500);
await on('Game');
check((await now()).song === 'dorf' && (await want()) === 'dorf', 'nach dem Drehen: dasselbe Lied', await now());
await p.setViewportSize({ width: VW, height: VH });
await p.waitForTimeout(1500);
await on('Game');
// Milchwache: eigener Marsch, zurück auf der Karte wieder das Lied der Karte.
await p.evaluate(() => window.__game.scene.getScene('Game').scene.start('Map'));
await on('Map');
check((await want()) === 'karte', 'zurück auf der Karte: das Lied der Karte', await now());
await p.evaluate(() => window.__town.doors.wachhaus.go(window.__game.scene.getScene('Map')));
await on('Battle');
check((await want()) === 'wache' && (await playing('wache')) === 'wache', 'in der Milchwache: der Marsch', await now());
await shot('2_wache');
await p.evaluate(() => window.__game.scene.getScene('Battle').scene.start('Map'));
await on('Map');
check((await want()) === 'karte' && (await playing('karte')) === 'karte', 'aus der Wache zurück: das Lied der Karte', await now());
// Das Titelbild (Hofladen noch nicht geschafft) spielt das Lied der Karte, der Hofladen sein eigenes.
await load(v3({ stars: 12, seen: 6 }));
await on('Menu');
check((await want()) === 'karte', 'Titelbild: das Lied der Karte', await now());
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
await on('Game');
check((await want()) === 'hof', 'Spieltag im Hofladen: das Lied des Hofladens', await now());

// ---------- 2. Einstellungen ----------
const panel = (key) => p.evaluate((key) => {
  const s = window.__game.scene.getScene(key);
  const zone = s.children.list.find((o) => o.name === 'musikart');
  if (!zone) return null;
  const texts = [];
  const walk = (o, ox, oy) => { if (o.type === 'Text' && o.visible && o.depth >= 5000) { const bb = o.getBounds(); texts.push({ t: o.text, l: bb.left + ox, r: bb.right + ox, top: bb.top + oy, bot: bb.bottom + oy }); } if (o.list) o.list.forEach((c) => walk(c, ox + (o.type === 'Container' && o.depth >= 5000 ? 0 : 0), oy)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  // Das Feld unter „Musik“: Container mit dem Text der Art.
  const box = s.children.list.find((o) => o.type === 'Container' && o.depth === 5002 && Math.abs(o.x - zone.x) < 2 && o.list.some((c) => c.type === 'Text'));
  const pill = box ? box.list.find((c) => c.type === 'Text') : null;
  const W = s.scale.width;
  return { zone: { x: zone.x, y: zone.y, w: zone.width, h: zone.height }, pill: pill ? { t: pill.text, w: pill.displayWidth } : null, texts, left: W / 2 - 300, right: W / 2 + 300 };
}, key);
const styleTexts = { gemuetlich: await tr('Gemütlich'), techno: await tr('Techno') };
const checkPanel = async (key, where) => {
  const pn = await panel(key);
  check(!!pn && !!pn.pill, `${where}: Feld für die Musik-Art unter „Musik“`, pn && pn.zone);
  if (!pn || !pn.pill) return pn;
  const style = await p.evaluate(() => window.__save().musicStyle);
  check(pn.pill.t === styleTexts[style] && pn.pill.w <= 104, `${where}: zeigt „${styleTexts[style]}“ und passt ins Feld`, pn.pill);
  const out = pn.texts.filter((x) => x.l < pn.left - 1 || x.r > pn.right + 1);
  check(out.length === 0, `${where}: alle Texte bleiben in der Tafel`, out);
  // Das Feld überdeckt keinen Regler: Die Knöpfe der Lautstärke beginnen rechts davon.
  check(pn.zone.x + pn.zone.w / 2 < pn.left + 300 - 120 - 17, `${where}: Feld und Regler überlappen nicht`, pn.zone);
  return pn;
};
await load(done);
await on('Map');
await p.keyboard.press('q');
await p.waitForTimeout(300);
await p.evaluate(() => { const s = window.__game.scene.getScene('Map'); window.__town.menu().items.find((i) => i.id === 'settings').go(s); });
await p.waitForTimeout(600);
let pn = await checkPanel('Map', 'Einstellungen auf der Karte');
await shot('3_einstellungen_gemuetlich');
await tap({ x: pn.zone.x, y: pn.zone.y });
check((await p.evaluate(() => window.__save().musicStyle)) === 'techno', 'ein Tipp: Techno');
check((await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).musicStyle, KEY)) === 'techno', 'und gespeichert');
// Mit Techno spielt die Karte wie bis 0.64 das Stück des aktuellen Markts (Dorfladen: das vom Hofladen).
check((await want()) === 'techno:hof' && (await playing('techno:hof')) === 'techno:hof', 'Techno auf der Karte: das Stück wie früher', await now());
pn = await checkPanel('Map', 'Einstellungen mit Techno');
await shot('4_einstellungen_techno');
// Die Art gilt für alle Spielstände, wie Lautstärke und Sprache.
await p.evaluate(() => window.__sichern.slotSave && 0);
// Neu laden: bleibt Techno.
await p.goto('about:blank'); await p.goto(URL0);
await on('Map');
check((await p.evaluate(() => window.__save().musicStyle)) === 'techno' && (await want()) === 'techno:hof', 'nach dem Neuladen: weiter Techno');
// Im Spieltag (Pause) gibt es dasselbe Feld; zurück auf gemütlich.
await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map')));
await on('Shop');
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Game'));
await on('Game');
await p.keyboard.press('q');
// Der Tag beginnt mit Ansagen: Erst wenn sie weggetippt sind, läuft die Schicht, und erst dann gibt es die Pause.
for (let k = 0; k < 8; k++) {
  const st = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; });
  if (!st) break;
  await tap(st);
}
await p.waitForFunction(() => window.__game.scene.getScene('Game').running === true, null, { timeout: 15000 }).catch(() => console.log('SCHICHT NOT FOUND'));
await p.evaluate(() => window.__game.scene.getScene('Game').pause());
await p.waitForTimeout(700);
pn = await checkPanel('Game', 'Pause im Spieltag');
await shot('5_pause');
if (pn) await tap({ x: pn.zone.x, y: pn.zone.y });
check((await p.evaluate(() => window.__save().musicStyle)) === 'gemuetlich', 'in der Pause zurück auf gemütlich');
check((await want()) === 'dorf' && (await playing('dorf')) === 'dorf', 'und der Dorfladen spielt wieder sein Lied', await now());
pn = await panel('Game');
check(pn && pn.pill && pn.pill.t === styleTexts.gemuetlich, 'das Feld zeigt sofort die neue Art', pn && pn.pill);
const missing = await p.evaluate(() => [...window.__i18n.missing]);
check(missing.length === 0, 'keine fehlenden Übersetzungen', missing);

// ---------- 3. Kurze Melodien ----------
await load(done);
await on('Map');
await p.keyboard.press('q');
await spy();
const stats = (stars) => ({
  visit: false, rank: 3, total: 15, done: false, sahne: 0, stadt: 0, sorted: 20, tidy: 0, wrong: 0, served: 12, bonusSales: 3, missed: 0, soured: 0, made: 0, homemadeSold: 0,
  leftSour: 0, earned: 120, bestCombo: 6, stars, bonus: 0, penalty: 0, lost: 0, rent: 0, closed: false, bankrupt: false, pfand: 0, untidy: 0, kasse: 0, korb: 0, wishes: 0,
  wishTotal: 0, inspect: 0, goal: 0, goalBonus: 0, bioSold: 0, bioSour: 0, seal: 0, won: false, xp: 0, newSorts: [], auto: 0,
});
await p.evaluate((s) => window.__game.scene.getScene('Map').scene.start('Shop', s), stats(2));
await on('Shop');
await p.waitForTimeout(1600);
check(!(await tusches()).includes('sterne'), 'zwei Sterne: keine Melodie', await tusches());
await p.evaluate((s) => window.__game.scene.getScene('Shop').scene.restart(s), stats(3));
// Die Melodie kommt nach den Sternen (gut 1 s Spielzeit). Auf einem langsamen Rechner läuft die Spielzeit langsamer als die Uhr.
await p.waitForFunction(() => window.__tusch.includes('sterne'), null, { timeout: 8000 }).catch(() => 0);
check((await tusches()).includes('sterne'), 'drei Sterne: die Sterne-Melodie', await tusches());
check((await now()).tusch === 'sterne', 'und sie spielt', await now());
await shot('6_sterne');
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Map'));
await on('Map');
await p.evaluate(() => { window.__tusch = []; });
await p.evaluate(() => window.__game.scene.getScene('Map').quarterFest(0));
await p.waitForTimeout(700);
check((await tusches()).join() === 'fest', 'Viertelfest: die Fanfare', await tusches());
await shot('7_viertelfest');
await p.evaluate(() => window.__game.scene.getScene('Map').endFest());
await p.waitForTimeout(400);
await p.evaluate(() => { window.__tusch = []; });
const fin = await p.evaluate(() => window.__town.chapters.finale(window.__game.scene.getScene('Map'), () => { window.__finDone = true; }));
await p.waitForTimeout(700);
check(fin && (await tusches()).includes('finale'), 'Finale: die Finale-Melodie', { fin, t: await tusches() });
await shot('8_finale');

// ---------- 4. Klang (offline gerechnet) ----------
if (L === 'de') {
  const SECS = 16;
  const r = (id, o = {}) => p.evaluate(([id, s, o]) => window.__renderMusic(id, s, o), [id, o.secs ?? SECS, o]);
  const techno = [await r('techno:hof'), await r('techno:markt')];
  const tRms = (techno[0].rms.slice(1).reduce((a, x) => a + x, 0) / (techno[0].rms.length - 1));
  const tSrc = Math.max(techno[0].sources, techno[1].sources);
  console.log('info  Techno: Spitze', techno.map((x) => x.peak).join('/'), 'Lautheit', tRms.toFixed(4), 'Klangquellen je Sekunde', tSrc);
  const ids = await p.evaluate(() => Object.keys(window.__music.LIEDER));
  for (const id of ids) {
    const x = await r(id);
    const body = x.rms.slice(1);
    const avg = body.reduce((a, v) => a + v, 0) / body.length;
    const len = await p.evaluate((id) => window.__music.lengthOf(window.__music.LIEDER[id]), id);
    check(Math.min(...x.rms) > 0.012, `${id}: nie stumm`, x.rms.join(' '));
    check(x.peak < 0.9, `${id}: kein Übersteuern (Spitze ${x.peak} bei voller Lautstärke)`);
    check(avg > tRms * 0.6 && avg < tRms * 1.5, `${id}: etwa so laut wie Techno (${avg.toFixed(4)} zu ${tRms.toFixed(4)})`);
    check(x.sources <= tSrc * 1.05, `${id}: höchstens so viele Klangquellen wie Techno (${x.sources} je Sekunde)`);
    check(len >= 45 && len <= 120, `${id}: ${len.toFixed(0)} Sekunden, dann von vorn`);
  }
  for (const id of ['sterne', 'fest', 'finale']) {
    const x = await r(`tusch:${id}`, { secs: 9 });
    const len = await p.evaluate((id) => window.__music.lengthOf(window.__music.TUSCH[id]), id);
    check(x.peak > 0.05 && x.peak < 0.9 && x.rms[0] > 0.01, `Melodie ${id}: hörbar, kein Übersteuern (${x.peak}), ${len.toFixed(1)} Sekunden`);
    // Seit 0.77 (Eisi: „übersteuert teilweise“): Die kurzen Melodien ragen nicht mehr weit über die Lieder hinaus.
    const loud = Math.max(...x.rms.slice(0, Math.max(1, Math.floor(len))));
    check(loud < tRms * 1.3, `Melodie ${id}: nicht viel lauter als die Musik (${loud.toFixed(4)} zu ${tRms.toFixed(4)})`);
  }
  // Schutz gegen Übersteuern (seit 0.77): Musik und Töne laufen gemeinsam durch `schutz()`. Leise und normale Pegel
  // bleiben gleich (die Aufholverstärkung des Browsers ist ausgeglichen), sehr laute werden gehalten.
  const guard = await p.evaluate(async () => {
    const out = [];
    for (const amp of [0.05, 0.2, 0.45, 0.9, 1.6]) {
      const c = new OfflineAudioContext(1, 24000, 24000);
      const o = c.createOscillator(); o.frequency.value = 330;
      const g = c.createGain(); g.gain.value = amp; o.connect(g);
      g.connect(window.__music.schutz(c, c.destination));
      o.start();
      const d = (await c.startRendering()).getChannelData(0);
      let pk = 0; for (let i = 12000; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
      out.push([amp, +pk.toFixed(3)]);
    }
    return out;
  });
  check(guard.slice(0, 3).every(([a, v]) => Math.abs(v / a - 1) < 0.05), 'Schutz: leise und normale Pegel bleiben gleich', JSON.stringify(guard));
  check(guard.slice(3).every(([, v]) => v < 0.75), 'Schutz: sehr laute Pegel bleiben unter 0,75', JSON.stringify(guard));
  // Übergang: nach 4 Sekunden vom Lied der Karte zum Hofladen. Kein Loch (halbe Sekunden nie fast still) und kein Knall.
  const sw = await r('karte', { secs: 10, then: 'hof', at: 4, win: 0.5 });
  const around = sw.rms.slice(6, 14);
  check(Math.min(...around) > 0.01 && sw.peak < 0.9, 'Übergang Karte → Hofladen ohne Loch und ohne Knall', around.join(' '));
  const jump = Math.max(...around.slice(1).map((v, i) => v / Math.max(around[i], 0.001)));
  check(jump < 2.5, 'beim Übergang springt die Lautstärke nicht', jump.toFixed(2));
  // Eine kurze Melodie über einem Lied: Das Lied duckt sich, nichts übersteuert.
  for (const id of ['sterne', 'fest', 'finale']) {
    const mix = await r('markt', { secs: 12, tusch: id, tuschAt: 3, win: 0.5 });
    check(mix.peak < 0.9, `Melodie ${id} über dem Supermarkt-Lied: kein Übersteuern (${mix.peak})`);
  }
}

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
