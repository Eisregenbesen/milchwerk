// Übergabe an die Stadt (0.56): Nach dem geschafften Hofladen führt Jacki durch die ersten Minuten auf der Karte.
// 1. Stand kurz vor 20 Sternen, letzter Tag im Hofladen, Glückwunsch, dann die Karte. Der Test folgt nur Jackis Finger
//    (echte Tipps und Züge, wie ein Spieler): Blick die Straße hinauf, Tal benennen, Bauhof mit Kisten zusammenlegen,
//    Kuhweide bauen und aufstellen, Rohmilch einsammeln, ersten Auftrag liefern, Ratzenkönig, Wachhaus bauen und aufstellen,
//    Einführung der Milchwache, Abschied. Danach steht die Kuhweide, der Auftrag ist erfüllt, die Wache ist gesehen.
//    Im Schritt „kasse“ erzählt Jacki von Oma Hannes Startgeld (seit 0.99.54). Damit fehlen unterwegs keine Taler mehr.
// 2. „Überspringen“ beendet die ganze Übergabe. Danach schaut Jackis Kopf aus dem Wegweiser, und er nennt das gemeinsame Ziel mit Prozent
//    (seit 0.99.22, vorher stand dort „Jacki meint:“). Ein Tipp öffnet die Übersicht des Ziels.
// 3. Alte Stände: Wer schon gebaut hat, bekommt keine Übergabe, nur den Wegweiser mit Jacki. Mit `?titel` gibt es keine.
// Mit „geschenk“ als drittem Wort wartet dabei schon ein Weihnachtsbaum aus dem Advent im Bauhof (die Übergabe kommt trotzdem). Dieser Stand
// hatte sein Startgeld schon: Fehlen unterwegs Taler, wartet Jacki, und der Wegweiser schickt in den Hofladen (der Test legt dann Taler nach).
//   node tests/uebergabe.mjs <port|land> <de|en|es|ru> [geschenk]     Bilder nach /tmp/t (U<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
import { nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de', geschenk = ''] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `U${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP });
const p = await ctx.newPage();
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
  stadt: { de: '^In die Stadt$', en: '^To the town$', es: '^A la ciudad$', ru: '^В город$' }[L],
  back: { de: '^Zurück$', en: '^Back$', es: '^Volver$', ru: '^Назад$' }[L],
  jacki: { de: 'Jacki meint:', en: 'Jacki says:', es: 'Jacki dice:', ru: 'Джеки советует:' }[L],
  farm: { de: 'Hofladen', en: 'farm shop', es: 'granja', ru: 'ферме' }[L],
};
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 350) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const drag = async (a, c) => {
  const A = await page(a); const C = await page(c);
  await p.mouse.move(A.x, A.y); await p.mouse.down();
  await p.mouse.move((A.x + C.x) / 2, (A.y + C.y) / 2, { steps: 5 }); await p.mouse.move(C.x, C.y, { steps: 8 });
  await p.mouse.up(); await p.waitForTimeout(450);
};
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
const texts = (scene, minDepth = -1e9) => p.evaluate(([sc, md]) => {
  const out = [];
  const walk = (o, d) => { const dd = Math.max(d, o.depth ?? 0); if (o.type === 'Text' && o.visible && dd >= md) out.push(o.text); if (o.list) o.list.forEach((c) => walk(c, dd)); };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, -1e9));
  return out;
}, [scene, minDepth]);
const mapReady = async () => { await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5), 20000); await p.waitForTimeout(900); };
/** Was Jacki gerade sagt und wohin ihr Finger zeigt, auf der Karte oder im Bauhof. */
const jacki = () => p.evaluate(() => {
  const g = window.__game;
  const sc = ['Map', 'Bauhof'].map((k) => g.scene.getScene(k)).find((s) => s && s.sys.isActive());
  const hand = window.__save().story.handover;
  if (!sc) return { scene: g.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor').join(), hand };
  const map = sc.scene.key === 'Map';
  const bub = map ? sc.hand : sc.guide;
  const now = map ? sc.handNow : sc.guideNow;
  const at = (q) => (q ? (typeof q === 'function' ? q() : q) : null);
  const open = !!(bub && bub.open);
  const f = open && bub.finger ? { from: at(bub.finger.from), to: at(bub.finger.to) } : null;
  const tb = open ? bub.text.getBounds() : null;
  const sk = open && bub.skipText && bub.skipText.visible ? bub.skipText.getBounds() : null;
  return {
    scene: sc.scene.key, hand, key: open ? (now?.key ?? '') : '', text: open ? bub.pages.join(' ') : '', wait: open ? (bub.cur?.wait ?? 'tap') : '', finger: f,
    bubble: tb ? { x: tb.centerX, y: tb.centerY } : null, skip: sk ? { x: sk.centerX, y: sk.centerY } : null, box: tb ? { y0: tb.top, y1: tb.bottom } : null,
    fly: map && !!(sc.fly && sc.fly.isPlaying()), card: map ? (sc.card?.id ?? null) : null, building: map ? sc.building : false,
    chip: map ? sc.chipAt : null,
  };
});
/** Der Wegweiser unten links: seine beiden Zeilen, und ob Jackis Kopf links aus dem Schild schaut. */
const wegweiser = () => p.evaluate(() => {
  const c = window.__game.scene.getScene('Map').children.getByName('wegschild');
  return c?.visible ? { zeilen: c.list.filter((o) => o.type === 'Text' && o.visible).map((o) => o.text), jacki: c.list.some((o) => o.who === 'jacki' && o.visible) } : null;
});
/** Nach dem Hofladen ist das gemeinsame Ziel der Dorfladen: „Dorfladen eröffnen · 12 %“, darunter der nächste Schritt. */
const zielKopf = async () => ({ de: '{0} eröffnen', en: 'Open {0}', es: 'Abrir {0}', ru: 'Открыть {0}' }[L]).replace('{0}', await p.evaluate(() => window.__einrichtung.tr('Dorfladen')));
const nenntZiel = async (w) => {
  const [kopf, schritt] = w?.zeilen ?? [];
  const name = await zielKopf();
  const prozent = kopf?.startsWith(`${name} · `) ? kopf.slice(name.length + 3) : '';
  return !!w && w.jacki && /^\d{1,2} %$/.test(prozent) && !!schritt && schritt === (await jacki()).chip?.text ? prozent : '';
};
const missing = () => p.evaluate(() => [...(window.__i18n?.missing || [])]);
const base = { music: 0, sound: 0, lang: L };
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const story = (handover) => ({ prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: [], handover });
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 1, news: 1, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ['tag1'], tutDone: true, won: false, marktOpen: false, hubSeen: false, story: story(0), ...base, ...shop({}), ...o });

// ---------- 1. Vom letzten Tag im Hofladen durch die ganze Übergabe ----------
// Mit „geschenk“ gibt es kein Startgeld: Die Stadtkasse reicht für die Kuhweide (200), aber nicht gleich auch fürs Wachhaus (250), und Jacki kommt einmal ins Warten.
// Mit „geschenk“ wartet schon der Weihnachtsbaum aus dem Advent auf seinen Platz: Bis 0.99 fiel die Übergabe dann ganz aus.
const BAUM = geschenk ? { city: { built: { weihnachtsbaum: 1 }, town: { placed: [], stock: [{ id: 'weihnachtsbaum', level: 1 }], uid: 1 } }, zahl: { startgeld: 1 } } : {};
await seed(v3({ stars: 18, know: 10, news: 10, seen: 10, day: 11, taler: 2000, level: 6, xp: 1800, stadt: 280, ...BAUM }));
await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'); });
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').startOpen), 6000);
await p.waitForTimeout(500);
await press('Game', T.shift);
await p.waitForTimeout(400);
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.stats.served = 8; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap((sh) => sh.items)).forEach((i) => { i.sour = false; }); s.timeLeft = 0.05; });
await waitFor(async () => (await active()).includes('Shop'), 8000);
await nachFeier(p);
await p.waitForTimeout(1800);
let s = await sv();
check(s.miles.includes('hof-sterne') && s.story.handover === 0, 'Der Hofladen ist geschafft, die Übergabe hat noch nicht begonnen', { stars: s.stars, hand: s.story.handover });
// Der grüne Knopf der Glückwunschtafel führt geradewegs auf die Karte (Idee 8 aus der Durchsicht nach 0.99.5), auch am Rand getippt.
const inStadt = await btn('Shop', T.stadt);
check(!!inStadt, 'Die Glückwunschtafel hat den Knopf „In die Stadt“');
await tap({ x: inStadt.x + 140, y: inStadt.y - 22 });
await mapReady();
s = await sv();
const stadt0 = s.stadt;
check(s.story.handover === 1, 'Beim ersten Besuch der Karte beginnt die Übergabe', s.story.handover);
check(s.hubSeen === true, 'Die alte Begrüßungstafel kommt nicht mehr (Jacki übernimmt)', s.hubSeen);
let j = await waitFor(async () => { const x = await jacki(); return x.key ? x : null; }, 15000) || await jacki();
check(j.key === 'blick' && !!j.skip, 'Jacki: „Der Hofladen läuft! Schau mal, die Straße hinauf.“ mit „Überspringen“', j);
await p.waitForTimeout(1600);
await shot('1_blick');

/** Folgt Jackis Finger, bis die Übergabe vorbei ist. Merkt sich, welche Schritte vorkamen. */
const keys = [];
const shots = { 'name:wuerfeln': '2_name', 'bauhof': '3_bauhof', 'bauhof:rampe': '4_rampe', 'bauhof:merge': '5_merge', 'kuhweide:plan': '6_plan', 'kuhweide:auslegen': '7_liste', 'kuhweide:liefern': '8_liefern', 'kuhweide:bauen': '9_bauen', 'platz:zurueck': '10_zurueck', 'platz:karte': '11_leiste', 'platz:feld': '12_feld', 'rohmilch': '13_rohmilch', 'auftrag:liefern': '14_auftrag', 'wachhaus:ratz': '15_ratz', 'wachplatz:feld': '16_wachplatz', 'wache': '17_wache', 'ende': '18_ende' };
let same = 0;
let last = '';
let idle = 0;
let addedTaler = 0;
let chipWait = null;
let overlap = [];
let chapterSeen = false;
const paid = [];
let feiern = 0; // seit 0.99.54: Nach dem Bauen feiert der Bauhof, solange Jacki führt mit „Weiter“ als einzigem Knopf
for (let i = 0; i < 260; i++) {
  j = await jacki();
  if (j.hand === 99 && !j.key) break;
  if (j.scene === 'Battle') {
    // Seit 0.59 erzählt Jacki beim ersten Besuch zuerst ein Stück Geschichte (der Ratzenkönig klaut die erste Milch).
    // Durchtippen wie ein Spieler, dann kommt die Einführung der Milchwache von selbst. Schließen, dann zurück auf die Karte.
    await waitFor(() => p.evaluate(() => window.__story.bubbles().some((x) => x.scene.scene.key === 'Battle')), 2500);
    for (let k = 0; k < 8; k++) {
      const bb = await p.evaluate(() => { const x = window.__story.bubbles().find((y) => y.scene.scene.key === 'Battle'); return x ? x.center : null; });
      if (!bb) break;
      if (k === 0) await shot('17a_kapitel');
      await tap(bb, 450);
    }
    chapterSeen = await p.evaluate(() => window.__save().story.moments.includes('wache'));
    await waitFor(() => p.evaluate(() => window.__game.scene.getScene('Battle').sheetObjs.length > 0), 4000);
    await shot('17b_einfuehrung');
    const c = await p.evaluate(() => { const o = window.__game.scene.getScene('Battle').sheetObjs.find((x) => x.name === 'sheetClose'); return o ? { x: o.x + (o.parentContainer?.x ?? 0), y: o.y + (o.parentContainer?.y ?? 0) } : null; });
    if (c) await tap(c, 500);
    await press('Battle', T.back);
    await mapReady();
    continue;
  }
  const feier = await p.evaluate(() => (window.__game.scene.getScene('Bauhof').listObjs ?? []).filter((o) => o.scene && /^feier:/.test(o.name ?? '')).map((o) => ({ name: o.name, x: o.x, y: o.y })));
  if (feier.length) {
    if (feiern++ > 4 || feier.length > 1 || feier[0].name !== 'feier:weiter') { check(false, 'Während der Übergabe hat die Feier nur „Weiter“', feier); break; }
    await p.waitForTimeout(700);
    if (feiern === 1) await shot('9b_feier');
    await tap(feier[0], 500);
    continue;
  }
  if (!j.key || j.fly) {
    idle++;
    if (idle > 60) { check(false, 'Jacki meldet sich wieder', j); break; }
    await p.waitForTimeout(400);
    continue;
  }
  idle = 0;
  const k0 = j.key.replace(/:\d+(:\d+)?$/, '');
  if (!keys.includes(k0)) { keys.push(k0); if (shots[k0]) await shot(shots[k0]); }
  same = j.key === last ? same + 1 : 0;
  last = j.key;
  if (same > 10) { check(false, `Schritt „${j.key}“ kommt nicht weiter`, j); break; }
  // Steht der Finger unter der Blase, verdeckt sie, was angetippt werden soll.
  const pts = j.finger ? [j.finger.from, j.finger.to].filter(Boolean) : [];
  if (j.bubble && j.box && pts.some((q) => q.y > j.box.y0 - 4 && q.y < j.box.y1 + 4 && Math.abs(q.x - j.bubble.x) < 300)) overlap.push(j.key);
  if (j.key.endsWith(':taler')) {
    // Es fehlen Taler: Jacki wartet. Auf der Karte sagt der Wegweiser, dass es im Hofladen weitergeht.
    if (!chipWait) {
      chipWait = { key: j.key, text: j.text };
      await shot('w_taler');
    }
    // So, als hätte der Spieler im Hofladen gespielt und käme zurück: Der Bauhof baut sich neu auf.
    await p.evaluate(() => { window.__save().stadt += 400; const b = window.__game.scene.getScene('Bauhof'); if (b.sys.isActive()) b.scene.restart({ quiet: true }); });
    addedTaler += 400;
    await p.waitForTimeout(700);
    continue;
  }
  const before = j.key.endsWith(':bauen') ? (await sv()).stadt : null;
  if (j.wait === 'tap') await tap(j.bubble, 500);
  else if (j.finger?.from && j.finger?.to) await drag(j.finger.from, j.finger.to);
  else if (j.finger?.to) await tap(j.finger.to, 500);
  else { await p.waitForTimeout(400); continue; }
  await p.waitForTimeout(500);
  if (before !== null) paid.push([j.key.split(':')[0], before - (await sv()).stadt]);
}
s = await sv();
console.log('Schritte:', keys.join(' → '));
console.log('Taler nachgelegt:', addedTaler, 'Stadtkasse am Anfang:', stadt0, 'Wartende Stelle:', JSON.stringify(chipWait));
check(s.story.handover === 99, 'Die Übergabe ist zu Ende', s.story.handover);
const want = ['blick', 'name:wuerfeln', 'name:fertig', 'bauhof', 'bauhof:oeffnen', 'bauhof:rampe', 'bauhof:merge', 'kuhweide:plan', 'kuhweide:auslegen', 'kuhweide:liefern', 'kuhweide:bauen', 'platz:zurueck', 'platz:hammer', 'platz:karte', 'platz:feld', 'rohmilch', 'auftrag', 'auftrag:liefern', 'wachhaus:ratz', 'wachhaus', 'wachhaus:plan', 'wachhaus:bauen', 'wachplatz:zurueck', 'wachplatz:hammer', 'wachplatz:feld', 'wache', 'ende'];
if (!geschenk) want.push('kasse:startgeld');
const lacking = want.filter((k) => !keys.includes(k));
check(!lacking.length, 'Jacki führt durch alle Schritte (Blick, Name, Bauhof, Kuhweide, Platz, Rohmilch, Auftrag, Ratzenkönig, Wachhaus, Wache, Abschied)', lacking);
check(geschenk ? !keys.includes('kasse:startgeld') : keys.indexOf('kasse:startgeld') === keys.indexOf('name:fertig') + 1, geschenk ? 'Ohne neues Startgeld sagt Jacki auch nichts davon' : 'Nach dem Namen erzählt Jacki vom Startgeld', keys);
check(!s.zahl.startgeldNeu, 'Vom Startgeld wird danach nicht noch einmal gesprochen', s.zahl);
check(feiern === 2, 'Nach beiden Bauten kam die Feier, „Weiter“ schließt sie', feiern);
check(!!s.city.name, 'Das Tal hat einen gewürfelten Namen', s.city.name);
check((s.city.built.kuhweide ?? 0) === 1 && (s.city.built.wachhaus ?? 0) === 1, 'Kuhweide und Wachhaus sind gebaut', s.city.built);
const placedIds = await p.evaluate(() => window.__town.layout.placed.map((x) => x.id));
check(placedIds.includes('kuhweide') && placedIds.includes('wachhaus'), 'Beide stehen auf der Karte', placedIds);
check(s.city.tally.orders >= 1, 'Der erste Auftrag ist erfüllt', s.city.tally);
check(s.city.kampf.seen === true, 'Die Einführung der Milchwache kam', s.city.kampf.seen);
check(chapterSeen, 'Davor kam der Kapitel-Moment der Wache (seit 0.59)');
check(!overlap.length, 'Jackis Blase verdeckt nie, worauf ihr Finger zeigt', [...new Set(overlap)]);
// Jacki schaut ab jetzt aus dem Wegweiser. Er nennt das gemeinsame Ziel, ein Tipp öffnet die Übersicht dazu.
await waitFor(async () => !!(await jacki()).chip, 3000);
const chip = await jacki();
const weg = await wegweiser();
const prozent = await nenntZiel(weg);
check(!!prozent, 'Der Wegweiser unten links: Jacki schaut heraus und nennt das gemeinsame Ziel mit Prozent und nächstem Schritt', { weg, chip: chip.chip });
await shot('19_wegweiser');
if (chip.chip) await tap(chip.chip, 700);
const blatt = await texts('Map', 7200);
check((await jacki()).card === 'jacki' && blatt.includes(await zielKopf()) && blatt.includes(prozent), 'Ein Tipp darauf öffnet die Übersicht des Ziels mit demselben Stand', blatt.slice(0, 12));
await shot('19b_ziel');
// Nichts wurde geschenkt: Die Kisten kamen von der Rampe, die Taler aus der Stadtkasse.
check(JSON.stringify(paid) === JSON.stringify([['kuhweide', 200], ['wachhaus', 250]]) && !!chipWait === !!geschenk, geschenk ? 'Bauen kostet Taler aus der Stadtkasse (200 und 250), und als sie fehlten, hat Jacki gewartet' : 'Bauen kostet Taler aus der Stadtkasse (200 und 250), und mit dem Startgeld wartet Jacki nie', { paid, chipWait });
await p.reload();
await p.waitForTimeout(2500);
await mapReady();
j = await jacki();
check(!j.key && (await sv()).story.handover === 99, 'Nach neuem Laden kommt keine Übergabe mehr', j);

// ---------- 2. Überspringen ----------
await seed(v3({ stars: 21, know: 10, news: 10, seen: 10, day: 12, taler: 2000, level: 6, xp: 1800, miles: ['hof-sterne'], sahne: 5, hubSeen: false }));
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') || window.__game.scene.isActive('Menu')), 20000);
if ((await active()).includes('Menu')) await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map'));
await mapReady();
let w = null;
j = await waitFor(async () => { const x = await jacki(); return x.key ? x : null; }, 15000) || await jacki();
check(j.key === 'blick' && !!j.skip, 'Neuer Stand nach dem Hofladen: Die Übergabe beginnt mit „Überspringen“', j);
if (j.skip) await tap(j.skip, 700);
s = await sv();
j = await jacki();
check(s.story.handover === 99 && !j.key, '„Überspringen“ beendet die ganze Übergabe', { hand: s.story.handover, key: j.key });
await p.waitForTimeout(1500);
j = await jacki();
check(!j.key, 'Danach meldet sich Jacki nicht mehr von selbst', j);
w = await wegweiser();
check(!!(await nenntZiel(w)), 'Jacki schaut trotzdem aus dem Wegweiser und nennt das gemeinsame Ziel', w);
check(!(await texts('Map')).some((t) => /Willkommen in deiner Stadt|Welcome to your town|Bienvenido a tu ciudad|Добро пожаловать/.test(t)), 'Keine alte Begrüßungstafel', '');
await shot('20_uebersprungen');

// ---------- 2b. Es fehlen Taler: Jacki wartet, der Wegweiser zeigt den Weg ----------
await seed(v3({ stars: 21, know: 10, news: 10, seen: 10, day: 12, taler: 2000, level: 6, xp: 1800, miles: ['hof-sterne'], sahne: 5, hubSeen: true, story: story(5) }));
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') || window.__game.scene.isActive('Menu')), 20000);
if ((await active()).includes('Menu')) await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map'));
await mapReady();
// Kuhweide vorbereitet bis aufs Bauen, aber die Stadtkasse ist leer.
await p.evaluate(() => { const s = window.__save(); s.stadt = 0; s.city.plans = ['kuhweide']; s.city.progress = { kuhweide: [2] }; });
// Das Schild muss von selbst umspringen, sobald Jacki schweigt.
await waitFor(async () => { const x = await jacki(); return !x.key && /200/.test(x.chip?.text ?? ''); }, 12000);
j = await jacki();
const mt2 = await texts('Map');
check(!j.key && mt2.some((t) => t.startsWith(T.jacki) && t.includes(T.farm)) && /200/.test(j.chip?.text ?? ''), 'Ohne Taler schweigt Jackis Blase, der Wegweiser sagt: im Hofladen weiterspielen, noch 200 Taler', { key: j.key, chip: j.chip });
await shot('21_taler_fehlen');
check((await sv()).stadt === 0 && (await sv()).city.built.kuhweide === undefined, 'Nichts wird geschenkt: keine Taler, keine Kuhweide', '');

// ---------- 3. Alte Stände ----------
// Ein Stand von vor 0.53 (ohne Geschichte), der die Stadt schon kennt: keine Übergabe.
const oldCity = await p.evaluate(() => { const s = window.__save(); s.city.built = { kuhweide: 1 }; return JSON.parse(JSON.stringify(s.city)); });
const old = v3({ stars: 30, know: 15, news: 15, seen: 15, day: 20, miles: ['hof-sterne'], sahne: 5, hubSeen: true, city: oldCity });
delete old.story;
await seed(old);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') || window.__game.scene.isActive('Menu')), 20000);
if ((await active()).includes('Menu')) await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map'));
await mapReady();
await p.waitForTimeout(1500);
s = await sv();
j = await jacki();
check(s.story.handover === 99 && !j.key, 'Alter Stand mit gebauter Stadt: keine Übergabe', { hand: s.story.handover, key: j.key });
w = await wegweiser();
check(!!(await nenntZiel(w)), 'Nur der Wegweiser ist da, mit Jackis Kopf und dem gemeinsamen Ziel', w);
// Ein Stand aus 0.53 bis 0.55 (mit Geschichte, Übergabe 0), der schon gebaut hat: ebenfalls keine.
await seed(v3({ stars: 25, know: 12, news: 12, seen: 12, day: 15, miles: ['hof-sterne'], sahne: 5, hubSeen: true, city: oldCity, story: story(0) }));
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') || window.__game.scene.isActive('Menu')), 20000);
if ((await active()).includes('Menu')) await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map'));
await mapReady();
await p.waitForTimeout(1500);
s = await sv();
j = await jacki();
check(s.story.handover === 99 && !j.key, 'Stand aus 0.55 mit gebauter Kuhweide: keine Übergabe', { hand: s.story.handover, key: j.key });
// Mit ?titel (ältere Tests) ist die Geschichte aus: keine Übergabe, der Wegweiser wie früher.
await seed(v3({ stars: 21, know: 10, news: 10, seen: 10, day: 12, miles: ['hof-sterne'], sahne: 5, hubSeen: true }), `${URL0}?titel`);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') || window.__game.scene.isActive('Menu')), 20000);
if ((await active()).includes('Menu')) await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map'));
await mapReady();
await p.waitForTimeout(1500);
s = await sv();
j = await jacki();
w = await wegweiser();
check(s.story.handover === 0 && !j.key && !(await texts('Map')).includes(T.jacki) && !!w && !w.jacki && !w.zeilen[0].startsWith(await zielKopf()), 'Mit ?titel: keine Übergabe, Wegweiser wie früher (ohne Jacki, ohne gemeinsames Ziel)', { hand: s.story.handover, key: j.key, w });

const miss = await missing();
check(!miss.length, 'Keine fehlenden Übersetzungen', miss);
check(!errs.length, 'Keine Fehler im Browser', errs.slice(0, 5));
await b.close();
console.log(fails.length ? `FEHLER (${fails.length}): ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
