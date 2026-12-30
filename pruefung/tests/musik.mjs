// Musik (seit 0.99.53 fertige Aufnahmen aus Suno): gemütlich als Voreinstellung, Techno wählbar, kurze Melodien, sanfte Übergänge.
// node tests/musik.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Mu<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
// 1. Alter Spielstand ohne Musik-Art: gemütlich. Karte und Titelbild, Läden und Milchwache haben ihr eigenes Lied. Innerhalb eines Orts
//    (Laden, Spieltag, Drehen) läuft es einfach weiter, beim Zurückkommen geht es dort weiter, wo es war. Im Laden wechseln sich zwei
//    Lieder ab: Ist eins zu Ende, kommt das andere. Geladen wird jedes erst, wenn es spielen soll. Lässt sich eins nicht laden,
//    spielt ein anderes derselben Art. Neue Ware im Laden hat ihren eigenen Klang.
// 2. Einstellungen (Karte und Pause): das Feld unter „Musik“ zeigt die Art, ein Tipp wechselt (gespeichert, für alle
//    Spielstände), alle Texte bleiben in der Tafel. Zurückgewechselt geht jedes Stück dort weiter, wo es war.
// 3. Kurze Melodien an den richtigen Stellen: drei Sterne (nicht bei zwei), Viertelfest, Finale.
// 4. Nur mit Sprache de (der Klang hängt nicht an der Sprache), offline gerechnet: alle Lieder ganz und über die Schleife hinaus: nicht
//    stumm, kein Übersteuern, gleich laut, kaum Rechenarbeit; Wechsel zwischen zweien ohne Loch und ohne Knall; kurze Melodie
//    darüber ohne Übersteuern.
// Nähte, Aussetzer und das Abspielen selbst prüft `aufnahme.mjs`.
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
// Der Spieler übernimmt die gewünschte Musik, sobald sie geladen und der erste Teil entpackt ist.
const playing = async (id) => { await p.waitForFunction((id) => window.__music.music.now().song === id, id, { timeout: 15000 }).catch(() => 0); return (await now()).song; };
/** Welche Lieder an einem Ort spielen dürfen (Regel in `config/musikstuecke.ts`). */
const lieder = (art, ort) => p.evaluate(([a, o]) => window.__music.stueckeFuer(a, o), [art, ort]);
/** Im Laden wechseln sich zwei Lieder ab, welches beginnt, ist Zufall: Für die Prüfung kommt eins fest an die Reihe. */
const zuerst = (nr) => p.evaluate((nr) => window.__music.music.dran(nr), nr);
const tr = (de) => p.evaluate((de) => window.__sichern.tr(de), de);

// Kurze Melodien mitschreiben: `music` ist dasselbe Objekt, das die Bilder benutzen.
const spy = () => p.evaluate(() => { window.__tusch = []; const m = window.__music.music; if (!m.__orig) m.__orig = m.tusch; m.tusch = (id) => { window.__tusch.push(id); m.__orig(id); }; });
const tusches = () => p.evaluate(() => window.__tusch.slice());

// Läuft das Stück einfach weiter? Die Stelle rückt höchstens so weit vor, wie Zeit vergangen ist, und fällt nie zurück.
let zuletzt = null;
const weiter = async (wo) => {
  const n = await now(), um = Date.now();
  if (zuletzt) {
    const vor = n.stelle - zuletzt.stelle, zeit = (um - zuletzt.um) / 1000;
    check(n.song === zuletzt.song && vor > 0 && vor < zeit + 0.5, `${wo}: dasselbe Stück läuft weiter`, { vor: +vor.toFixed(1), zeit: +zeit.toFixed(1), voraus: +n.voraus.toFixed(1) });
  }
  zuletzt = { song: n.song, stelle: n.stelle, um };
};

// ---------- 1. Welche Musik wo ----------
await load(done);
await on('Map');
check((await p.evaluate(() => window.__save().musicStyle)) === 'gemuetlich', 'alter Spielstand ohne Musik-Art: gemütlich');
const [KARTE] = await lieder('gemuetlich', 'karte'), [WACHE] = await lieder('gemuetlich', 'wache'), [LADEN, LADEN2] = await lieder('gemuetlich', 'dorf');
check((await want()) === KARTE, `auf der Karte: ${KARTE}`, await now());
// Ton gibt es erst nach einer Taste oder einem Tipp.
await p.keyboard.press('q');
await p.waitForTimeout(500);
const running = (await now()).running;
check(running, 'nach einer Taste läuft der Ton');
check((await playing(KARTE)) === KARTE, 'und die Musik spielt', await now());
check((await now()).geladen.join() === KARTE, 'geladen ist nur das Lied, das spielt', (await now()).geladen);
await weiter('Karte');
await shot('1_karte');
await zuerst(0);
/** Wechselt der Ort das Lied, beginnt das Mitschreiben neu. */
const neu = async (id, wo) => { check((await playing(id)) === id, `${wo}: ${id} spielt`, await now()); if (zuletzt?.song !== id) zuletzt = null; };
// Weg vom Anfang, sonst fiele beim Zurückkommen nicht auf, wenn das Lied von vorn begänne.
await p.evaluate(() => window.__music.music.spule(100));
await playing(KARTE);
const stelleKarte = (await now()).stelle;
await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map')));
await on('Shop');
await neu(LADEN, 'im Laden');
await weiter('im Laden');
// Neue Ware: seit 0.99.53 ein Karton mit zwei Marimba-Tönen (von Eisi ausgesucht) statt der Hupe.
await p.evaluate(() => { const s = window.__music.sfx; window.__ware = []; for (const k of ['lieferung', 'truck']) { const f = s[k]; s[k] = () => { window.__ware.push(k); f(); }; } });
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Game'));
await on('Game');
await weiter('im Spieltag');
const kam = await p.evaluate(() => { window.__ware.length = 0; return window.__game.scene.getScene('Game').deliver(); });
const ware = await p.evaluate(() => window.__ware);
check(kam && ware.length > 0 && ware.every((k) => k === 'lieferung'), 'kommt neue Ware, klingt der Karton', ware);
// Drehen baut den Spieltag neu auf.
await p.setViewportSize({ width: VH, height: VW });
await p.waitForTimeout(1500);
await on('Game');
await weiter('nach dem Drehen');
await p.setViewportSize({ width: VW, height: VH });
await p.waitForTimeout(1500);
await on('Game');
await p.evaluate(() => window.__game.scene.getScene('Game').scene.start('Map'));
await on('Map');
await neu(KARTE, 'zurück auf der Karte');
const wieder = (await now()).stelle;
check(stelleKarte > 20 && wieder >= stelleKarte && wieder < stelleKarte + 25, 'und es geht dort weiter, wo es aufgehört hat', { vorher: +stelleKarte.toFixed(1), jetzt: +wieder.toFixed(1) });
await weiter('zurück auf der Karte');
await p.evaluate(() => window.__town.doors.wachhaus.go(window.__game.scene.getScene('Map')));
await on('Battle');
await neu(WACHE, 'in der Milchwache');
await weiter('in der Milchwache');
await shot('2_wache');
await p.evaluate(() => window.__game.scene.getScene('Battle').scene.start('Map'));
await on('Map');
await neu(KARTE, 'aus der Wache zurück');
const nachWache = (await now()).stelle;
check(nachWache >= wieder && nachWache < wieder + 25, 'auch danach geht es dort weiter', { vorher: +wieder.toFixed(1), jetzt: +nachWache.toFixed(1) });
await weiter('aus der Wache zurück');
check((await now()).geladen.every((s) => !s.startsWith('techno')), 'die Techno-Musik lädt erst, wenn jemand sie wählt', (await now()).geladen);
// Im Wechsel: Ist im Laden ein Lied zu Ende, kommt das andere, danach wieder das erste, beide von vorn.
if (LADEN2) {
  await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map')));
  await on('Shop');
  await neu(LADEN, 'wieder im Laden');
  const n = await now();
  check(!n.geladen.includes(LADEN2), 'das zweite Ladenlied ist noch nicht geladen', n.geladen);
  for (const [erst, dann] of [[LADEN, LADEN2], [LADEN2, LADEN]]) {
    await p.evaluate(() => window.__music.music.spule(9));
    await p.waitForFunction((id) => window.__music.music.now().geladen.includes(id), dann, { timeout: 6000 }).catch(() => 0);
    const kurz = await now();
    check(kurz.geladen.includes(dann) && kurz.want === erst, `kurz vor dem Ende von ${erst}: ${dann} ist geladen, spielt aber noch nicht`, { want: kurz.want, geladen: kurz.geladen });
    const spielt = await playing(dann), m = await now();
    check(spielt === dann && m.want === dann && m.stelle < 3, `nach dem Ende von ${erst} beginnt ${dann} von vorn`, { spielt, stelle: +m.stelle.toFixed(1) });
  }
}
// Zwei Lieder lassen sich nicht laden: Auf der Karte springt ein anderes derselben Art ein, im Laden das andere Ladenlied.
if (KARTE !== LADEN) {
  // Kaputt gemacht wird es, bevor das Spiel startet: Es lädt die erste Musik sofort.
  await p.addInitScript((ids) => document.addEventListener('readystatechange', () => {
    if (location.hash !== '#kaputt' || document.readyState !== 'interactive') return;
    for (const id of ids) { const el = document.getElementById(`musik-${id}-paket`); if (el) el.textContent = 'AAAA'; }
  }), [KARTE, LADEN2]);
  await load(done, URL0 + '#kaputt');
  await on('Map');
  await p.keyboard.press('q');
  await p.waitForFunction(() => window.__music.music.now().song, null, { timeout: 15000 }).catch(() => 0);
  const n = await now();
  check(n.song?.startsWith('gemuetlich') && n.song !== KARTE && n.want === KARTE, 'das Kartenlied ist kaputt: ein anderes gemütliches Lied spielt', { song: n.song, want: n.want });
  await zuerst(1);
  await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map')));
  await on('Shop');
  check((await playing(LADEN)) === LADEN && (await want()) === LADEN, 'das zweite Ladenlied ist kaputt: das erste ist an der Reihe', await now());
}
// Das Titelbild (Hofladen noch nicht geschafft) und der Hofladen.
await load(v3({ stars: 12, seen: 6 }));
await on('Menu');
check((await want()) === KARTE, `Titelbild: ${KARTE}`, await now());
await p.keyboard.press('q');
await playing(KARTE);
zuletzt = null;
await weiter('Titelbild');
await zuerst(0);
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
await on('Game');
await neu(LADEN, 'Spieltag im Hofladen');
await weiter('Spieltag im Hofladen');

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
await playing(KARTE);
await p.waitForTimeout(300);
const [TKARTE] = await lieder('techno', 'karte');
await p.evaluate(() => { const s = window.__game.scene.getScene('Map'); window.__town.menu().items.find((i) => i.id === 'settings').go(s); });
await p.waitForTimeout(600);
let pn = await checkPanel('Map', 'Einstellungen auf der Karte');
await shot('3_einstellungen_gemuetlich');
const vorTechno = (await now()).stelle;
await tap({ x: pn.zone.x, y: pn.zone.y });
check((await p.evaluate(() => window.__save().musicStyle)) === 'techno', 'ein Tipp: Techno');
check((await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).musicStyle, KEY)) === 'techno', 'und gespeichert');
check((await want()) === TKARTE && (await playing(TKARTE)) === TKARTE, 'und die Techno-Musik spielt', await now());
pn = await checkPanel('Map', 'Einstellungen mit Techno');
await shot('4_einstellungen_techno');
// Hin und her: Jedes Stück geht dort weiter, wo es war.
const art = async (a) => { await p.evaluate((a) => { window.__save().musicStyle = a; window.__music.music.restyle(); }, a); await playing(a === 'techno' ? TKARTE : KARTE); return (await now()).stelle; };
await p.waitForTimeout(1500);
const vorher = (await now()).stelle;
const gem = await art('gemuetlich');
check(gem >= vorTechno - 0.05 && gem < vorTechno + 4, 'zurück auf gemütlich: weiter an derselben Stelle', { vorher: +vorTechno.toFixed(1), jetzt: +gem.toFixed(1) });
const tec = await art('techno');
check(tec >= vorher - 0.05 && tec < vorher + 4, 'wieder Techno: auch dort weiter', { vorher: +vorher.toFixed(1), jetzt: +tec.toFixed(1) });
// Regler ganz unten: Die Musik hält an. Aufgedreht geht sie weiter.
await p.evaluate(() => { window.__save().music = 0; });
await p.waitForFunction(() => !window.__music.music.now().song, null, { timeout: 4000 }).catch(() => 0);
check((await now()).song === null, 'Lautstärke 0: die Musik hält an');
await p.evaluate(() => { window.__save().music = 0.5; });
check((await playing(TKARTE)) === TKARTE && (await now()).stelle >= tec - 0.05, 'wieder aufgedreht: sie geht weiter', { vorher: +tec.toFixed(1), jetzt: +(await now()).stelle.toFixed(1) });
// Neu laden: bleibt Techno.
await p.goto('about:blank'); await p.goto(URL0);
await on('Map');
check((await p.evaluate(() => window.__save().musicStyle)) === 'techno' && (await want()) === TKARTE, 'nach dem Neuladen: weiter Techno');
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
const imLaden = await want();
check([LADEN, LADEN2].includes(imLaden) && (await playing(imLaden)) === imLaden, 'und die gemütliche Musik spielt wieder', await now());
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
  await p.evaluate(() => { window.__game.loop.sleep(); window.__save().music = 0; });
  const r = (id, secs, o = {}) => p.evaluate(([id, s, o]) => window.__renderMusic(id, s, o), [id, secs, o]);
  const mittel = (x) => Math.sqrt(x.rms.reduce((a, v) => a + v * v, 0) / x.rms.length);
  const laut = {};
  const alle = await p.evaluate(() => [...window.__music.STUECKE]);
  for (const id of alle) {
    const lang = await p.evaluate(async (id) => (await window.__music.ladeMusik(id)).laenge, id);
    check(lang >= 100, `${id}: ${(lang / 60).toFixed(1)} Minuten, dann von vorn`);
    // Einmal ganz und noch 20 Sekunden über die Schleife hinaus, in halben Sekunden.
    const x = await r(id, Math.ceil(lang) + 20, { win: 0.5 });
    laut[id] = mittel(x);
    // Ein Lied mit eigenem Schluss darf dort kurz ausklingen, bevor es von vorn beginnt.
    const still = x.rms.slice(1, -1).map((v, i) => [(i + 1) / 2, v]).filter(([, v]) => v < 0.004);
    check(still.length <= 2 && still.every(([t]) => t > lang - 2 && t < lang + 1), `${id}: nie stumm, höchstens eine Sekunde zwischen Schluss und Anfang`, still.slice(0, 5));
    check(x.peak > 0.08 && x.peak < 0.9, `${id}: kein Übersteuern (Spitze ${x.peak} bei voller Lautstärke)`);
    check(x.sources <= 0.2, `${id}: kaum Klangquellen (${x.sources} je Sekunde, die berechneten Lieder brauchten 7 bis 31)`);
  }
  const db = Object.entries(laut).map(([id, v]) => [id, +(20 * Math.log10(v / laut.gemuetlich)).toFixed(1)]);
  check(db.every(([, v]) => Math.abs(v) < 3), 'alle Lieder sind etwa gleich laut (dB gegenüber dem gemütlichen Hauptlied)', db);
  const tRms = laut.techno;
  for (const id of ['sterne', 'fest', 'finale']) {
    const x = await r(`tusch:${id}`, 9);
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
  // Übergang: nach 4 Sekunden von einem Stück zum anderen. Kein Loch (halbe Sekunden nie fast still) und kein Knall.
  for (const [von, zu] of [['gemuetlich', 'techno'], ['techno', 'gemuetlich']]) {
    const sw = await r(von, 10, { ab: 30, then: zu, at: 4, win: 0.5 });
    const around = sw.rms.slice(6, 14);
    check(Math.min(...around) > 0.008 && sw.peak < 0.9, `Übergang ${von} → ${zu} ohne Loch und ohne Knall`, around.join(' '));
    const jump = Math.max(...around.slice(1).map((v, i) => v / Math.max(around[i], 0.001)));
    check(jump < 2.5, 'beim Übergang springt die Lautstärke nicht', jump.toFixed(2));
  }
  // Im Laden: Das erste Lied klingt aus, das zweite beginnt gleich danach und sofort in voller Lautstärke.
  for (const art of ['gemuetlich', 'techno']) {
    const zwei = await lieder(art, 'dorf');
    for (const [von, zu] of [zwei, [...zwei].reverse()]) {
      const lang = await p.evaluate(async (id) => (await window.__music.ladeMusik(id)).laenge, von);
      const x = await r(von, 16, { ab: lang - 8, then: zu, folgt: 1.1, win: 0.25 });
      const allein = await r(zu, 6, { ab: 0, win: 0.25 });
      const still = x.rms.slice(6).filter((v) => v < 0.004).length / 4;
      check(still <= 1 && x.peak < 0.9, `Wechsel im Laden ${von} → ${zu}: höchstens eine Sekunde Pause`, { still, spitze: x.peak });
      // Ab 1,5 Sekunden ist `allein` fertig eingeblendet.
      const kraft = (l) => Math.sqrt(l.reduce((a, v) => a + v * v, 0) / l.length);
      const v = kraft(x.rms.slice(8 * 4 + 7, 8 * 4 + 19)) / kraft(allein.rms.slice(7, 19));
      check(v > 0.8 && v < 1.25, `${zu} spielt danach so laut wie sonst`, +v.toFixed(2));
      // Stockt das Spiel gerade und der Wechsel kommt zu spät, darf der Anfang des alten Lieds nicht dazwischenklingen.
      const spaet = await r(von, 16, { ab: lang - 8, then: zu, folgt: 0.4, win: 0.25 });
      const anders = Math.max(...x.rms.slice(33, 40).map((v, i) => Math.abs(spaet.rms[33 + i] - v)));
      check(anders < 0.002, `${von} → ${zu}, spät gewechselt: vom alten Lied ist nichts mehr zu hören`, +anders.toFixed(4));
    }
  }
  // Eine kurze Melodie über der Musik: Die Musik duckt sich, nichts übersteuert.
  for (const art of ['gemuetlich', 'techno']) for (const id of ['sterne', 'fest', 'finale']) {
    const mix = await r(art, 12, { ab: 60, tusch: id, tuschAt: 3, win: 0.5 });
    check(mix.peak < 0.9, `Melodie ${id} über ${art}: kein Übersteuern (${mix.peak})`);
  }
}

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
