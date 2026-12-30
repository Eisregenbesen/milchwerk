// Der Zettel „Heute“ (seit 0.99.2): alles, was täglich wartet, auf einer Liste hinter einem Knopf.
// a: Mit `?titel` und am ersten Tag gibt es ihn nicht. Titelbild vor der Stadt. Karte: Knopf mit Zahl, Papierschild bis zum ersten Öffnen,
//    alte Knöpfe sind weg. Tippen auch neben der Mitte, Schließen auf drei Arten. Texte passen und sind groß genug, auch gedreht.
// b: Jede Zeile führt an die richtige Stelle, Tafeln kommen zum Zettel zurück, die Tagesaufgabe je nach Art woandershin.
// c: Belohnungen gibt es nur einmal (auch bei Doppeltipps), Haken, von Tagesboss, Challenge und Rätsel genügt eins, die Truhe danach,
//    Feier einmal am Tag, neuer Tag, „Weniger Bewegung“, Neuladen.
// d: Das Fest steht bei dem, was mehrere Tage läuft, und hält den Tag nicht offen. Verstecke nennt es nur, solange die Suchaufgabe sie braucht.
//    Der volle Zettel an Ostern, auch mit großer Schrift. Ein Fest ganz ohne Zeilen.
// Die Uhr steht auf Dienstag, 22.12.2026, 10 Uhr in Berlin (Advent).
//   node tests/zettel.mjs <port|land|handy> <de|en|es|ru> [a|b|c|d]     ohne Angabe alle vier Teile.
// Bilder nach /tmp/t (Ze<p|l|h>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { zettel } from './_zettel.mjs';
const [fmt = 'port', L = 'de', teil = 'abcd'] = process.argv.slice(2);
const [VW, VH] = { port: [720, 1280], land: [1280, 720], handy: [360, 780] }[fmt];
const tall = VW < VH;
const tag = `Ze${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const NOW = Date.UTC(2026, 11, 22, 9);
const HEUTE = Math.floor(NOW / 86400000);
const TAG = '2026-12-22';
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin' });
await ctx.addInitScript((at) => {
  const Real = Date;
  const off = at - Real.now();
  const now = () => Real.now() + off + (window.__shiftDays || 0) * 86400000;
  class Shifted extends Real { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }
  window.Date = Shifted;
}, NOW);
const p = await ctx.newPage();
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

// ---------- Spielstände ----------
const shop = (o) => ({ day: 12, stars: 30, seen: 15, taler: 900, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: NOW, friends: {}, wishSeen: true, ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'khelfer', 'wache', 'open-dorf'], notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, zahl: { tage: 30 }, lastAt: NOW - 60000, ...shop({}), ...o });
const ALLE = ['kunden', 'herzen', ...['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof', 'stadt'].map((x) => `waren-${x}`), 'gegner-dieb', 'gegner-boss', 'gegner-tag', 'tiere-stadt', 'tiere-laden', 'geschenke'];
/** Am Puzzle liegt alles, was da ist: Sonst zählen die ersten Teile des neuen Fotos mit. */
const sm = (o = {}) => ({ blatt: ALLE, stand: { tage: 30, auftrag: 0, daily: 0 }, heute: HEUTE, bild: 'schlitten', block: 0, teile: { schlitten: 5 }, gelegt: { schlitten: 5 }, ...o });
const town = (o = {}) => v3({
  stadt: 5000, mode: 'dorf', shops: { hof: shop({}) }, miles: ['hof-sterne', 'dorf-sterne'], ...shop({ stars: 40 }), sammeln: sm(),
  city: { goals: [true, true, false, false, false, false, false], built: { bauernhaus: 4, wachhaus: 1, kuhweide: 1, baeckerei: 1 }, kampf: { best: 12, stage: 13, seen: true } }, ...o,
});

// ---------- Helfer ----------
const Z = zettel(p);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const waitFor = async (fn, ms = 8000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(120); } return v; };
const aktiv = (k) => p.evaluate((k) => window.__game.scene.isActive(k), k);
const ready = async () => {
  await p.waitForFunction(() => !!window.__game && window.__game.scene.scenes.length > 3 && ['Map', 'Menu'].some((k) => window.__game.scene.isActive(k)), null, { timeout: 40000 });
  await p.waitForTimeout(900);
};
const load = async (s, query = '') => {
  await p.goto(URL0 + query);
  // Das Spiel auf der alten Seite darf den neuen Stand nicht mehr überschreiben, bevor sie weg ist.
  await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(URL0 + query);
  await ready();
};
const live = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const ht = (de, ...a) => p.evaluate(([de, a]) => window.__heute.ht(de, ...a), [de, a]);
/** Ändert den laufenden Spielstand und zeichnet die Bau-Leiste neu. */
const setz = async (fn, arg) => { await p.evaluate(fn, arg); await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); if (window.__game.scene.isActive('Map')) m.drawBar(); }); await p.waitForTimeout(250); };
const karte = () => p.evaluate(() => { const m = window.__game.scene.getScene('Map'); return m.card ? m.card.id : null; });
const mapDa = async () => { await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Map'); }); await waitFor(() => aktiv('Map')); await p.waitForTimeout(1200); };
/** Texte des Zettels, die über seinen Rand ragen, sich in die Quere kommen, kleiner als `min` Spielpunkte oder unter 80 % geschrumpft sind. */
const lage = (hoch) => p.evaluate((min) => {
  const r = window.__heute.state.rahmen, raus = [], klein = [], schmal = [], alle = [];
  const walk = (o, d, k) => {
    const dd = Math.max(d, o.depth || 0);
    if (o.type === 'Text' && o.visible && o.text && dd >= 5001 && dd < 5900) {
      const bb = o.getBounds();
      if (bb.x < r.x + 6 || bb.right > r.x + r.w - 6 || bb.y < r.y || bb.bottom > r.y + r.h) raus.push([o.text.slice(0, 40), Math.round(bb.x), Math.round(bb.right), Math.round(bb.y), Math.round(bb.bottom)]);
      const gr = parseFloat(o.style.fontSize) * o.scaleX * k;
      if (gr < min) klein.push([o.text.slice(0, 40), Math.round(gr * 10) / 10]);
      if (o.scaleX < 0.795) schmal.push([o.text.slice(0, 40), Math.round(o.scaleX * 100) / 100]);
      alle.push([o.text, bb]);
    }
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd, k * o.scaleX));
  };
  window.__game.scene.getScenes(true).filter((s) => s.scene.key !== 'Cursor').forEach((s) => s.children.list.forEach((o) => walk(o, 0, 1)));
  const quer = [];
  alle.forEach(([t, a], i) => alle.slice(i + 1).forEach(([u, c]) => { if (Math.min(a.right, c.right) - Math.max(a.x, c.x) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.y, c.y) > 5) quer.push([t.slice(0, 24), u.slice(0, 24)]); }));
  const g = window.__game.scale;
  return { raus, klein, schmal, quer, bild: r.x >= 0 && r.y >= 0 && r.x + r.w <= g.width && r.y + r.h <= g.height };
}, hoch ? 16 : 14);
const passt = async (was, hoch = tall) => { const l = await lage(hoch); check(!l.raus.length && !l.klein.length && !l.schmal.length && !l.quer.length && l.bild, `Texte passen und sind groß genug: ${was}`, l); };
const ids = (h) => h.zeilen.map((x) => x.id).join();
let h, k, v0, v1;

if (teil.includes('a')) {
  // ---------- Kein Zettel ----------
  console.log('== Aus ==');
  await load(town(), '?titel');
  check((await Z.knopf()) === null, 'Mit ?titel gibt es keinen Knopf');
  await load(v3({ day: 1, stars: 0, zahl: { tage: 0 }, tutDone: false, started: false }));
  check((await Z.knopf()) === null, 'Vor dem ersten Ladentag auch nicht');

  // ---------- Titelbild vor der Stadt ----------
  console.log('== Titelbild ==');
  await load(v3({ day: 5, stars: 9, zahl: { tage: 4 }, sammeln: sm({ stand: { tage: 4, auftrag: 0, daily: 0 } }) }));
  check(await aktiv('Menu'), 'Vor der Stadt beginnt das Spiel im Titelbild');
  k = await Z.knopf();
  check(!!k && k.scene === 'Menu' && !k.fertig, 'Der Knopf steht im Titelbild', k);
  await shot('01_titelbild');
  h = await Z.auf();
  check(ids(h) === 'geschenk,raetsel' && k.zahl === 1 && !h.hits.some((x) => ['woche', 'bitte', 'picknick'].includes(x.id)) && !h.zeilen[0].bild && ['fest', 'puzzle'].every((x) => h.hits.some((y) => y.id === x)), 'Ohne Stadt: Tagesgeschenk und Rätsel, darunter Fest und Puzzle. Die Zahl am Knopf zählt nur das Tagesgeschenk', [ids(h), k]);
  check(h.aufgaben.length === 2 && !h.aufgaben.some((x) => x.wahl) && !h.texts.includes(await ht('Worauf hast du heute Lust?')), 'Gibt es nur das Rätsel, ist es eine gewöhnliche Zeile ohne Überschrift', h.texts);
  await passt('im Titelbild');
  await shot('02_titel_zettel');
  await Z.zu();
  check(!(await Z.stand()).open, 'Zettel zu');

  // ---------- Karte: Knopf und Papierschild ----------
  console.log('== Karte ==');
  await load(town());
  k = await Z.knopf();
  check(!!k && k.zahl === 1 && k.rot && !k.fertig, 'Drei Aufgaben warten, eine davon zum Abholen: Die Zahl zählt nur die (seit 0.99.54)', k);
  check(k.schild && !(await live()).heuteSeen, 'Ein Papierschild sagt, dass es den Zettel jetzt gibt', k);
  const alt = await p.evaluate(() => { const out = []; const walk = (o) => { if (['sammeln', 'fest'].includes(o.name)) out.push(o.name); if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene('Map').children.list.forEach(walk); return [out, window.__fest.button.scene]; });
  check(!alt[0].length && alt[1] !== 'Map', 'Die Knöpfe für Päckchen und Fest sind weg', alt);
  await shot('03_karte');
  // Nicht genau in der Mitte: links oben am Rand des Knopfs
  const r = tall ? 26 : 22;
  await Z.tap({ x: k.x - r * 0.6, y: k.y - r * 0.6 }, 900);
  h = await Z.stand();
  check(h.open && ids(h) === 'geschenk,aufgabe,boss,tages,raetsel', 'Ein Tipp an den Rand des Knopfs öffnet den Zettel mit allen fünf Zeilen', ids(h));
  check((await stored()).heuteSeen === true, 'Gemerkt: Der Zettel war offen');
  check((await karte()) === 'jacki', 'Die Karte steht so lange still');
  check(['fest', 'bitte', 'puzzle'].every((x) => h.hits.some((y) => y.id === x)) && !h.hits.some((x) => x.id === 'woche') && h.texts.includes(await ht('Für mehrere Tage')) && h.texts.includes(await ht('{0} von {1} geschafft', 0, 3)), 'Darunter „Für mehrere Tage“ mit Fest, Bitte der Kundschaft und Puzzle, oben 0 von 3', h.texts);
  check(h.aufgaben.length === 3 && h.aufgaben[2].wahl && h.aufgaben[2].zeilen.map((x) => x.id).join() === 'boss,tages,raetsel' && h.texts.includes(await ht('Worauf hast du heute Lust?')) && h.texts.includes(await ht('Eins davon genügt.')), 'Tagesboss, Tages-Challenge und Rätsel stehen zusammen unter „Worauf hast du heute Lust?“', h.texts);
  check(h.zeilen.every((x) => x.titel && x.unter && !x.fertig), 'Jede Zeile hat Titel und Satz', h.zeilen);
  await passt('alles offen');
  await shot('04_zettel');
  // Schließen: Kreuz, daneben tippen, Escape
  await Z.zu();
  check(!(await Z.stand()).open && (await karte()) === null, 'Das Kreuz schließt, die Karte ist frei');
  check(!(await Z.knopf()).schild, 'Das Papierschild ist weg');
  h = await Z.auf();
  await Z.tap({ x: h.rahmen.x / 2, y: h.rahmen.y + h.rahmen.h / 2 }, 600);
  const daneben = !(await Z.stand()).open;
  if (!daneben) await Z.zu();
  check(daneben, 'Ein Tipp daneben schließt');
  h = await Z.auf();
  await Z.tap({ x: h.rahmen.x + h.rahmen.w / 2, y: h.rahmen.y + 60 }, 500);
  check((await Z.stand()).open, 'Ein Tipp auf den Kopf lässt ihn offen');
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  check(!(await Z.stand()).open && (await karte()) === null, 'Escape schließt');

  // ---------- Volle Zeilen: Post, Abholen, Belohnung der Woche, neue Teile ----------
  await setz((TAG) => {
    const s = window.__save(), c = s.city;
    s.album.n[6] = 200; c.daily.have = c.daily.need; s.sammeln.teile.schlitten = 9;
    c.kampf.daily = Object.assign(window.__kampf.dailyBoss(window.__city.src, new Date()), { done: true }); c.kampf.chests[3] = 1; c.week.days = ['2026-12-21', TAG, '2026-12-23'];
  }, TAG);
  k = await Z.knopf();
  check(k.zahl === 5 && k.rot, 'Mit Post, Tagesaufgabe, Truhe und Puzzle warten fünf Sachen (Kärtchen und Wochenkarte sind eine)', k);
  h = await Z.auf();
  check(['los:post', 'los:geschenk', 'los:aufgabe', 'los:boss', 'los:puzzle'].every((x) => h.hits.some((y) => y.id === x)), 'Alles, was bereitliegt, hat einen Knopf', h.hits.map((x) => x.id));
  await passt('mit Post und Belohnungen');
  await shot('05_voll');
  // Drehen bei offenem Zettel (ohne Post, sonst meldet Jacki sie nach dem Neuzeichnen an)
  await p.evaluate(() => { window.__save().album.n[6] = 0; });
  await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(2000);
  check(errs.length === 0, 'Gedreht mit offenem Zettel: kein Fehler', errs.slice(0, 2));
  await Z.zu();
  check((await karte()) === null, 'Nach dem Drehen ist die Karte frei', await karte());
  h = await Z.auf();
  check(h.open, 'Gedreht: Der Knopf öffnet den Zettel');
  await passt('gedreht', !tall);
  await shot('06_gedreht');
  await Z.zu();
  await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1500);
}

if (teil.includes('b')) {
  // ---------- Wohin die Zeilen führen ----------
  console.log('== Wege ==');
  await load(town());
  // Tafeln, die zum Zettel zurückkommen
  const tafeln = [
    ['geschenk', () => p.evaluate(() => window.__heute.wocheState.open), () => p.evaluate(() => window.__heute.wocheState.hits.find((x) => x.id === 'fertig'))],
    ['puzzle', () => p.evaluate(() => window.__sammeln.puzzle.open), () => p.evaluate(() => window.__sammeln.puzzle.hits.find((x) => x.id === 'fertig'))],
    ['fest', () => p.evaluate(() => window.__fest.panel.open), null],
    ['bitte', () => p.evaluate(() => window.__bitten.state.open), null],
  ];
  for (const [id, offen, ende] of tafeln) {
    await Z.los(id, 300);
    const da = await waitFor(offen, 4000);
    check(da && !(await Z.stand()).open, `Zeile „${id}“ öffnet ihre Tafel`);
    await p.waitForTimeout(500);
    if (ende) await Z.tap(await ende(), 700); else { await p.keyboard.press('Escape'); await p.waitForTimeout(700); }
    check(!(await offen()) && (await Z.stand()).open, `„${id}“ zu: wieder auf dem Zettel`);
  }
  // Auch ein Tipp auf die Zeile neben dem Knopf führt hin
  h = await Z.auf();
  const zg = h.hits.find((x) => x.id === 'geschenk');
  await Z.tap({ x: h.rahmen.x + 60, y: zg.y }, 700);
  check(await p.evaluate(() => window.__heute.wocheState.open), 'Die ganze Zeile lässt sich antippen');
  await Z.tap(await p.evaluate(() => window.__heute.wocheState.hits.find((x) => x.id === 'fertig')), 700);
  await Z.zu();
  check((await karte()) === null, 'Danach ist die Karte frei', await karte());

  // Die Tagesaufgabe führt dorthin, wo sie sich erledigen lässt
  for (const [art, wo] of [['collect', 'auftraege'], ['orders', 'auftraege'], ['deliver', 'liefern'], ['wishes', 'wuensche']]) {
    await setz((art) => { Object.assign(window.__save().city.daily, { type: art, need: 4, have: 1, claimed: false }); }, art);
    await Z.los('aufgabe');
    const wohin = await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); return [m.card && m.card.id, m.hubTab]; });
    check(wohin[0] === 'brett' && wohin[1] === wo && !(await Z.stand()).open, `Tagesaufgabe „${art}“ führt zum Auftragsbrett, Reiter „${wo}“`, wohin);
    await p.evaluate(() => window.__game.scene.getScene('Map').closeCard(false)); await p.waitForTimeout(300);
  }
  // Ausbauen: Noch steht kein Haus, das geht (dann sagt die Karte das), danach stehen zwei da und das günstigere geht auf
  await setz(() => { Object.assign(window.__save().city.daily, { type: 'upgrade', need: 1, have: 0, claimed: false }); });
  await Z.los('aufgabe');
  check((await karte()) === null && !(await Z.stand()).open, 'Ausbauen ohne passendes Haus: kein Blatt, die Karte ist frei', await karte());
  const felder = await p.evaluate(() => { const t = window.__save().city.town.placed; return window.__game.scene.getScene('Map').t.quarters[0].fields.filter((f) => !t.some((x) => Math.abs(x.c - f.c) < 2 && Math.abs(x.r - f.r) < 2)).slice(0, 12).filter((_f, i) => i % 5 === 0).map((f) => ({ c: f.c, r: f.r })); });
  let st = town();
  st.city.town = { placed: [{ uid: 1, id: 'bauhof', ...(await live()).city.town.placed[0] }, { uid: 2, id: 'baeckerei', level: 1, ...felder[0] }, { uid: 3, id: 'bauernhaus', level: 1, ...felder[1] }], stock: [], uid: 4 };
  await load(st);
  await setz(() => { Object.assign(window.__save().city.daily, { type: 'upgrade', need: 1, have: 0, claimed: false }); });
  await Z.los('aufgabe');
  const haus = await p.evaluate(() => {
    const m = window.__game.scene.getScene('Map'), c = window.__city, t = [];
    const walk = (o) => { if (o.type === 'Text') t.push(o.text); if (o.list) o.list.forEach(walk); };
    (m.card?.parts || []).forEach(walk);
    return { id: m.card && m.card.id, t, preis: ['baeckerei', 'bauernhaus'].map((i) => c.upgradeCost(c.building(i), 2)), steht: window.__save().city.town.placed.map((x) => x.id) };
  });
  check(haus.id === 'haus' && haus.preis[1] < haus.preis[0] && (L !== 'de' || haus.t.includes('Bauernhaus')), 'Tagesaufgabe „upgrade“ öffnet das günstigste Haus, das sich ausbauen lässt', haus);
  await shot('10_ausbauen');
  await p.evaluate(() => window.__game.scene.getScene('Map').closeCard(false)); await p.waitForTimeout(300);

  // In andere Szenen
  await Z.los('tages', 300);
  check(await waitFor(() => aktiv('Tages')), 'Tages-Challenge: Die Szene geht auf');
  await p.waitForTimeout(700);
  await mapDa();
  await Z.los('raetsel', 300);
  check(await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Raetsel') && window.__raetsel.szene().pruef().nr === 1)), 'Rätsel: gleich das erste, das wartet', await p.evaluate(() => window.__game.scene.isActive('Raetsel') && window.__raetsel.szene().pruef().nr));
  await p.waitForTimeout(500);
  await mapDa();
  await setz((TAG) => { window.__save().raetsel.tag = TAG; }, TAG);
  h = await Z.auf();
  check(h.zeilen.find((x) => x.id === 'raetsel').fertig && !h.hits.some((x) => x.id === 'los:raetsel'), 'Rätsel gelöst: Haken statt Knopf');
  await Z.los('raetsel', 300);
  check(await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Raetsel') && window.__raetsel.szene().pruef().nr === 0)), 'Rätsel gelöst: Die Zeile führt zur Übersicht');
  await p.waitForTimeout(500);
  await mapDa();
  const blatt = () => p.evaluate(() => window.__game.scene.isActive('Battle') && window.__game.scene.getScene('Battle').sheetObjs.length > 0);
  await Z.los('boss', 300);
  check(await waitFor(blatt, 15000), 'Tagesboss: Im Wachhaus liegt gleich seine Tafel offen');
  await p.waitForTimeout(500);
  await shot('11_tagesboss');
  // Gedreht oder neu gestartet geht sie nicht noch einmal auf
  await p.evaluate(() => window.__game.scene.getScene('Battle').scene.restart()); await p.waitForTimeout(2600);
  check((await aktiv('Battle')) && !(await blatt()), 'Beim nächsten Mal ohne Zettel bleibt sie zu');
  await mapDa();
  await setz(() => { const s = window.__save(), c = s.city; c.kampf.daily = Object.assign(window.__kampf.dailyBoss(window.__city.src, new Date()), { done: true }); c.kampf.chests[3] = 0; });
  h = await Z.auf();
  check(h.zeilen.find((x) => x.id === 'boss').fertig, 'Tagesboss besiegt, Truhe offen: Haken');
  await Z.zu();
  // Vor der ersten Runde der Milchwache steht der Tagesboss nicht auf dem Zettel
  await setz(() => { window.__save().city.kampf.seen = false; });
  h = await Z.auf();
  check(!h.zeilen.some((x) => x.id === 'boss'), 'Wer die Milchwache noch nicht kennt, hat keinen Tagesboss auf dem Zettel', ids(h));
  await Z.zu();
}

if (teil.includes('c')) {
  // ---------- Belohnungen und Haken ----------
  console.log('== Abhaken ==');
  await load(town());
  await setz(() => { const d = window.__save().city.daily; d.have = d.need; });
  h = await Z.auf();
  const kisten = (s) => JSON.stringify({ ...s.city, daily: 0, tally: 0, week: 0 });
  v0 = await live();
  const zt = v0.city.tally.daily;
  const los = h.hits.find((x) => x.id === 'los:aufgabe');
  check(!!los && h.zeilen.find((x) => x.id === 'aufgabe').holen, 'Tagesaufgabe geschafft: „Abholen“', h.hits);
  await Z.tap(los, 60); await Z.tap(los, 200);
  v1 = await stored();
  check(v1.city.daily.claimed && v1.city.tally.daily === zt + 1 && kisten(v1) !== kisten(v0), 'Abgeholt, trotz Doppeltipp nur einmal, sofort gespeichert', [zt, v1.city.tally.daily]);
  h = await Z.stand();
  check(h.open && h.zeilen.find((x) => x.id === 'aufgabe').fertig && h.texts.includes(await ht('{0} von {1} geschafft', 1, 3)) && h.texts.some((t) => t.startsWith('+3')), 'Der Zettel bleibt offen, die Zeile hat einen Haken und sagt, was es gab', h.texts);
  await p.waitForTimeout(900);
  await shot('20_abgeholt');
  await Z.tap(h.hits.find((x) => x.id === 'zu'), 600);
  check((await karte()) === null, 'Zu, die Karte ist frei');
  k = await Z.knopf();
  check(k.zahl === 2 && (await Z.zeile('aufgabe')).fertig, 'Es warten noch das Kärtchen und das Puzzleteil aus der Tagesaufgabe', k);

  // ---------- Alles geschafft ----------
  console.log('== Alles geschafft ==');
  await setz((TAG) => {
    const s = window.__save();
    s.raetsel.tag = TAG; s.sammeln.gelegt.schlitten = s.sammeln.teile.schlitten; s.sammeln.tag = Math.floor(Date.now() / 86400000); s.sammeln.karte = 1;
  }, TAG);
  k = await Z.knopf();
  check(k.fertig && k.zahl === 0 && !k.rot && (await Z.zeile('fest')).have === 0, 'Rätsel gelöst, Tagesboss und Challenge nicht: Eins genügt, der Knopf hat einen grünen Haken. Auch das Fest hält ihn nicht auf', k);
  await shot('21_knopf_fertig');
  const schnipsel = () => p.evaluate(() => window.__game.scene.getScene('Map').children.list.filter((o) => o.type === 'Image' && o.texture.key.startsWith('sm_schnipsel')).length);
  await Z.tap(k, 200);
  check((await waitFor(schnipsel, 9000)) > 10, 'Beim Öffnen gibt es Konfetti');
  await shot('22_feier');
  const HT_ALLES = await ht('Alles geschafft!');
  h = await Z.stand();
  check(h.aufgaben.every((x) => x.fertig) && h.texts.some((t) => t.startsWith(HT_ALLES)) && h.texts.includes(await ht('Geschafft! Der Rest ist freiwillig.')), 'Alle Aufgaben haben einen Haken, oben steht „Alles geschafft!“', h.texts);
  check(h.zeilen.filter((x) => x.fertig).map((x) => x.id).join() === 'geschenk,aufgabe,raetsel' && ['los:boss', 'los:tages'].every((x) => h.hits.some((y) => y.id === x)) && !h.hits.some((x) => x.id === 'los:raetsel'), 'Das Rätsel ist als erledigt zu erkennen, Tagesboss und Challenge bleiben spielbar', h.hits.map((x) => x.id));
  await passt('alles geschafft');
  await Z.zu();
  await Z.auf(); await p.waitForTimeout(3500);
  check((await schnipsel()) === 0, 'Beim zweiten Öffnen keine zweite Feier');
  await Z.zu();
  // Danach noch den Tagesboss besiegt: Der Haken bleibt, aber die Truhe will geholt sein
  await setz(() => { const c = window.__save().city; c.kampf.daily = Object.assign(window.__kampf.dailyBoss(window.__city.src, new Date()), { done: true }); c.kampf.chests[3] = 1; });
  k = await Z.knopf();
  check(k.zahl === 1 && k.rot && !k.fertig, 'Tagesboss zum Spaß besiegt: Am Knopf steht eine rote Eins für die Truhe', k);
  h = await Z.auf();
  check(h.zeilen.find((x) => x.id === 'boss').holen && h.aufgaben.every((x) => x.fertig) && h.texts.includes(await ht('Fast alles geschafft! Deine Truhe wartet noch.')) && !h.texts.some((t) => t.startsWith(HT_ALLES)), 'Auf dem Zettel ist nur noch die Truhe zu holen', h.texts);
  await passt('die Truhe wartet');
  await shot('23_truhe');
  await Z.zu();
  await setz((TAG) => { const s = window.__save(); s.city.kampf.chests[3] = 0; s.tages.best = { date: TAG, stars: 2, served: 41, missed: 3, sour: 2, combo: 9 }; }, TAG);
  k = await Z.knopf();
  check(k.fertig && k.zahl === 0, 'Truhe geholt: wieder der grüne Haken', k);
  h = await Z.auf();
  check(h.zeilen.every((x) => x.fertig) && !h.hits.some((x) => x.id.startsWith('los:')) && h.texts.some((t) => t.startsWith(HT_ALLES)), 'Alles drei gemacht: Jede Zeile ist einzeln als erledigt zu erkennen', h.hits.map((x) => x.id));
  await p.waitForTimeout(2500);
  check((await schnipsel()) === 0, 'Auch jetzt keine zweite Feier');
  await shot('24_alle_drei');
  await Z.zu();

  // ---------- Neuer Tag ----------
  console.log('== Neuer Tag ==');
  await setz(() => { window.__shiftDays = 1; });
  h = await Z.auf();
  check(h.zeilen.length >= 4 && !h.zeilen.some((x) => x.fertig), 'Am nächsten Tag ist alles wieder offen', h.zeilen.map((x) => [x.id, x.fertig]));
  // Die Karte schaut alle vier Sekunden nach, ob ein neuer Tag da ist
  check(await waitFor(async () => (await live()).city.daily.day === '2026-12-23', 9000), 'Mit einer neuen Tagesaufgabe', (await live()).city.daily);
  await Z.zu();
  // Fehlt als Letztes nur die Truhe vom Tagesboss, kommt die Feier, sobald sie offen ist, auch ohne neuen Haken
  await setz(() => {
    const s = window.__save(), c = s.city;
    s.raetsel.tag = '2026-12-23'; s.sammeln.gelegt.schlitten = s.sammeln.teile.schlitten; s.sammeln.tag = Math.floor(Date.now() / 86400000); s.sammeln.karte = 2; c.daily.have = c.daily.need; c.daily.claimed = true;
    c.kampf.daily = Object.assign(window.__kampf.dailyBoss(window.__city.src, new Date()), { done: true }); c.kampf.chests[3] = 1;
  });
  h = await Z.auf();
  check(h.aufgaben.every((x) => x.fertig) && !h.texts.some((t) => t.startsWith(HT_ALLES)), 'Alle Haken da, aber die Truhe wartet: noch nicht „Alles geschafft!“', h.texts);
  await Z.zu();
  await setz(() => { window.__save().city.kampf.chests[3] = 0; });
  await Z.tap(await Z.knopf(), 200);
  check((await waitFor(schnipsel, 9000)) > 10, 'Truhe geholt: Jetzt gibt es das Konfetti');
  await Z.zu();
  // Das Kärtchen ist schon geholt, da macht ein Stempel eine Belohnung der Wochenkarte frei: Kein Haken geht wieder verloren
  const zahlen = () => p.evaluate(() => window.__heute.heuteStand().zahl);
  const zv = await zahlen();
  await setz(() => { const W = window.__city, id = W.weekOf(Date.now()); window.__save().city.week = { id, days: W.weekDays(id).slice(0, 3), claimed: 0 }; });
  const zn = await zahlen();
  check(zv.alles && zv.rest === 0 && zn.geschafft === zv.geschafft && zn.offen === 0 && zn.rest === 1 && !zn.alles, 'Nach dem dritten Stempel zählt der Zettel gleich viel als geschafft, die Belohnung ist der Rest', [zv, zn]);
  k = await Z.knopf();
  check(k.zahl === 1 && !k.fertig, 'Am Knopf steht eine Eins für die Belohnung', k);
  h = await Z.auf();
  check(h.zeilen[0].fertig && h.zeilen[0].holen && h.hits.some((x) => x.id === 'los:geschenk') && h.texts.includes(await ht('Fast alles geschafft! Deine Belohnung wartet noch.')), 'Die Wochenkarte hat ihren Haken und trotzdem den Knopf zum Abholen', [h.zeilen[0], h.texts.slice(0, 3)]);
  await passt('die Belohnung wartet');
  await shot('25_belohnung');
  await Z.los('geschenk');
  await Z.tap(await p.evaluate(() => window.__heute.wocheState.hits.find((x) => x.id === 'holen0')), 900);
  await Z.tap(await p.evaluate(() => window.__heute.wocheState.hits.find((x) => x.id === 'fertig')), 900);
  h = await Z.stand();
  check(h.open && h.texts.some((t) => t.startsWith(HT_ALLES)) && !h.hits.some((x) => x.id === 'los:geschenk') && (await live()).city.week.claimed === 1, 'Abgeholt: wieder „Alles geschafft!“', h.texts.slice(0, 3));
  await Z.zu();

  // Liegt der Zettel über Mitternacht offen, hat der neue Tag den Lohn schon gutgeschrieben: „Abholen“ zeigt dann den neuen Zettel
  await setz(() => { const d = window.__save().city.daily; d.have = d.need; d.claimed = false; });
  v0 = await live();
  h = await Z.auf();
  check(h.zeilen.find((x) => x.id === 'aufgabe').holen, 'Kurz vor Mitternacht: Der Lohn der Tagesaufgabe liegt bereit', h.zeilen);
  await p.evaluate(() => { window.__shiftDays = 2; });
  await waitFor(async () => (await live()).city.daily.day === '2026-12-24', 20000);
  await Z.los('aufgabe', 500);
  h = await Z.stand(); v1 = await live();
  check(h.open && !h.zeilen.find((x) => x.id === 'aufgabe').holen, 'Nach Mitternacht: „Abholen“ bringt den neuen Zettel statt nur einen Fehlerton', h.zeilen);
  check(v1.city.tally.daily === v0.city.tally.daily + 1, 'Der Lohn von gestern ist genau einmal gutgeschrieben', [v0.city.tally.daily, v1.city.tally.daily]);
  await Z.zu();

  // ---------- Weniger Bewegung, Neuladen, alter Stand ----------
  console.log('== Ruhe, Neuladen ==');
  await load(town({ calm: true }));
  await setz(() => { const d = window.__save().city.daily; d.have = d.need; });
  await Z.auf(); await Z.los('aufgabe', 500);
  check((await Z.stand()).zeilen.find((x) => x.id === 'aufgabe').fertig, 'Ruhig: Abholen geht genauso');
  await Z.zu();
  v0 = await stored();
  await p.reload(); await ready();
  v1 = await live();
  check(v1.heuteSeen === true && v1.city.daily.claimed && JSON.stringify(v1.city.tally) === JSON.stringify(v0.city.tally), 'Neu geladen: Der Haken ist noch da', [v1.heuteSeen, v1.city.daily]);
  check(!(await Z.knopf()).schild && !(await Z.stand()).open, 'Nichts geht von selbst auf, das Papierschild bleibt weg');
}

if (teil.includes('d')) {
  // ---------- Das Fest: ein Vorhaben für mehrere Tage ----------
  console.log('== Fest ==');
  /** Karfreitag, 26.3.2027: Ostern, jeden Tag fünf Eier, die Aufgabe will zwölf. */
  const OSTERN = 94;
  const ostern = async (n = {}) => {
    await setz(([d, n]) => { window.__shiftDays = d; const s = window.__save(); s.fest.key = 'ostern-2027'; s.fest.n = n; s.fest.hunt = { day: '', got: [] };
      // Die Karte hängt die neue Tagesaufgabe erst bei ihrem nächsten Schritt aus.
      window.__city.rollDaily(window.__city.src); }, [OSTERN, n]);
  };
  await load(town());
  await ostern();
  let f = await Z.zeile('fest');
  check(f.bild === 'ostern' && f.have === 0 && f.need === 4 && f.unter.startsWith(await ht('Heute noch {0} versteckt', 5)) && f.unter.endsWith(await ht('noch {0} Tage', 4)), 'Ostern: Es fehlen Eier, also steht da, wie viele heute noch versteckt sind, und wie lange das Fest noch dauert', f);
  h = await Z.auf();
  check(!h.zeilen.some((x) => x.id === 'fest') && h.texts[1] === (await ht('{0} von {1} geschafft', 0, 3)) && h.texts.indexOf(h.fest.titel) > h.texts.indexOf(await ht('Für mehrere Tage')), 'Es steht unter „Für mehrere Tage“ und zählt oben nicht mit', h.texts);
  await passt('Ostern');
  await shot('30_ostern');
  // Am linken Rand der Zeile getippt: Festtafel, danach ist der Zettel wieder da
  const fz = h.hits.find((x) => x.id === 'fest'), pz = h.hits.find((x) => x.id === 'puzzle');
  await Z.tap({ x: tall ? h.rahmen.x + 26 : pz.x - 190, y: fz.y + 26 }, 700);
  check(await p.evaluate(() => window.__fest.panel.open), 'Ein Tipp an den Rand der Zeile öffnet die Festtafel');
  await p.keyboard.press('Escape'); await p.waitForTimeout(700);
  check((await Z.stand()).open && !(await p.evaluate(() => window.__fest.panel.open)), 'Festtafel zu: Der Zettel ist wieder da');
  await Z.zu();
  // Zwölf Eier: Die Suchaufgabe ist erfüllt, die fünf von heute sind nur noch zum Spaß
  await ostern({ suche: 12 });
  f = await Z.zeile('fest');
  check(f.have === 1 && !f.fertig && f.unter.startsWith(await ht('{0} von {1} Aufgaben fertig', 1, 4)), 'Zwölf Eier gefunden: kein Hinweis mehr auf Verstecke, sondern 1 von 4 Aufgaben', f);
  await ostern({ suche: 12, ware: 10, kunden: 50, sterne: 4 });
  f = await Z.zeile('fest');
  check(f.fertig && f.have === 4 && f.unter.startsWith(await ht('Alle Aufgaben geschafft')), 'Alle vier Aufgaben: Das Fest ist fertig', f);
  await Z.auf();
  await passt('Fest fertig');
  await shot('31_fest_fertig');
  await Z.zu();

  // Tag der Milch, 1.6.2027: der längste Name
  await setz(() => { window.__shiftDays = 161; });
  await Z.auf();
  check((await Z.stand()).fest?.bild === 'milchtag', 'Tag der Milch: Das nächste Fest steht am selben Platz', (await Z.stand()).fest);
  await passt('der längste Festname');
  await shot('38_milchtag');
  await Z.zu();
  await setz(() => { window.__save().bigText = true; });
  await Z.auf();
  await passt('der längste Festname, große Schrift');
  await shot('39_milchtag_gross');
  await Z.zu();

  // ---------- Voll besetzt, auch mit großer Schrift ----------
  for (const gross of [false, true]) {
    await load(town({ bigText: gross }));
    await ostern({ suche: 3 });
    await setz(() => {
      const s = window.__save(), c = s.city, montag = window.__city.weekDays(window.__city.weekOf(Date.now()));
      s.album.n[6] = 200; c.daily.have = c.daily.need; s.sammeln.teile[s.sammeln.bild] = (s.sammeln.gelegt[s.sammeln.bild] || 0) + 4; c.week.days = montag.slice(0, 3);
      c.kampf.daily = Object.assign(window.__kampf.dailyBoss(window.__city.src, new Date()), { done: true }); c.kampf.chests[3] = 1;
    });
    h = await Z.auf();
    check(['los:post', 'los:geschenk', 'los:aufgabe', 'los:boss', 'los:tages', 'los:raetsel', 'fest', 'bitte', 'los:puzzle'].every((x) => h.hits.some((y) => y.id === x)), 'Voll besetzt: alles auf einem Zettel', h.hits.map((x) => x.id));
    await passt(`voll besetzt an Ostern${gross ? ', große Schrift' : ''}`);
    await shot(gross ? '33_voll_gross' : '32_voll');
    // Dazu das volle Picknick (seit 0.99.54, die Karte gibt den Weg dorthin mit): Mehr kann auf dem Zettel nicht stehen.
    await p.evaluate(() => { window.__save().album.n[6] = 0; });
    await Z.zu();
    await p.evaluate(() => { const s = window.__save(); s.album.n[6] = 200; s.city.picknick = { korb: 6, ware: ['joghurt', 'butter', 'kakao', 'joghurt', 'butter', 'kakao'], feste: 0 }; const m = window.__game.scene.getScene('Map'); m.card = { id: 'jacki', parts: [] }; window.__heute.open(m, { picknick: () => {}, onClose: () => { m.card = null; } }); });
    await p.waitForTimeout(600);
    h = await Z.stand();
    check(h.open && ['los:post', 'fest', 'bitte', 'los:picknick', 'los:puzzle'].every((x) => h.hits.some((y) => y.id === x)), 'Mit vollem Picknick: auch das steht da', h.hits.map((x) => x.id));
    await passt(`voll besetzt mit Picknick${gross ? ', große Schrift' : ''}`);
    await shot(gross ? '33_picknick_gross' : '32_picknick');
    await p.evaluate(() => { window.__save().city.picknick = { korb: 0, ware: [], feste: 0 }; });
    // Ohne Post, sonst meldet Jacki sie an, sobald der Zettel zu ist
    await p.evaluate(() => { window.__save().album.n[6] = 0; });
    await Z.zu();
    // Eins davon ist geschafft, die Truhe vom Tagesboss wartet noch: der längste Satz im Kopf der Karte und im Kopf des Zettels
    await setz(() => { const s = window.__save(); s.sammeln.tag = Math.floor(Date.now() / 86400000); s.sammeln.karte = 1; s.city.daily.claimed = true; s.raetsel.tag = '2027-03-26'; });
    h = await Z.auf();
    check(h.texts.includes(await ht('Fast alles geschafft! Deine Truhe wartet noch.')) && h.texts.includes(await ht('Geschafft! Der Rest ist freiwillig.')), 'Rätsel gelöst, Truhe wartet: beide Sätze stehen da', h.texts);
    await p.waitForTimeout(900);
    await passt(`eins geschafft${gross ? ', große Schrift' : ''}`);
    await shot(gross ? '37_eins_gross' : '36_eins');
    if (!gross) {
      // „Los“ bei dem, was freiwillig ist: auch am rechten Rand des Knopfs, führt weiter in die Tages-Challenge
      const lt = h.hits.find((x) => x.id === 'los:tages');
      await Z.tap({ x: lt.x + (tall ? 56 : 52), y: lt.y + 18 }, 300);
      check(await waitFor(() => aktiv('Tages')), 'Freiwillig heißt nicht zu: „Los“ führt in die Tages-Challenge');
      await p.waitForTimeout(700);
    }
    if (gross) await Z.zu();
  }

  // ---------- Nur ein Fest, sonst nichts ----------
  await load(v3({ day: 5, stars: 9, zahl: { tage: 4 }, sammeln: sm({ stand: { tage: 4, auftrag: 0, daily: 0 } }) }));
  // Im Spiel gibt es dann immer auch ein Tagesgeschenk. Der Zettel darf trotzdem nicht leer oder gar nicht da sein.
  const nur = (n) => p.evaluate((n) => {
    window.__sammeln.sammelUhr.now = null; const s = window.__save(); s.tutDone = false; s.fest.key = 'advent-2026'; s.fest.n = n;
    const m = window.__game.scene.getScene('Menu'); m.scene.restart({ quiet: true });
  }, n);
  await nur({}); await p.waitForTimeout(900);
  k = await Z.knopf();
  check(!!k && k.zahl === 0 && !k.fertig, 'Nur ein Fest: Den Knopf gibt es, ohne Zahl und ohne Haken', k);
  await shot('34_nur_fest_knopf');
  h = await Z.auf();
  check(h.open && h.zeilen.length === 0 && h.fest?.bild === 'advent' && h.texts.includes(await ht('Viel Spaß beim Fest!')), 'Dahinter steht das Fest, kein „0 von 0“', h.texts);
  await passt('nur ein Fest');
  await shot('35_nur_fest');
  await Z.zu();
  await nur({ ware: 15, kunden: 100, bonus: 24, sterne: 8 }); await p.waitForTimeout(900);
  k = await Z.knopf();
  check(!!k && k.fertig, 'Nur ein Fest und alles geschafft: Haken', k);
}

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}\n${fails.join('\n')}` : 'ALLES OK');
