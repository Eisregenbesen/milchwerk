// Der Zettel „Heute“ (seit 0.99.2): alles, was täglich wartet, auf einer Liste hinter einem Knopf.
// a: Mit `?titel` und am ersten Tag gibt es ihn nicht. Titelbild vor der Stadt. Karte: Knopf mit Zahl, Papierschild bis zum ersten Öffnen,
//    alte Knöpfe sind weg. Tippen auch neben der Mitte, Schließen auf drei Arten. Texte passen und sind groß genug, auch gedreht.
// b: Jede Zeile führt an die richtige Stelle, Tafeln kommen zum Zettel zurück, die Tagesaufgabe je nach Art woandershin.
// c: Belohnungen gibt es nur einmal (auch bei Doppeltipps), Haken, Feier einmal am Tag, neuer Tag, „Weniger Bewegung“, Neuladen.
// Die Uhr steht auf Dienstag, 22.12.2026, 10 Uhr in Berlin (Advent).
//   node tests/zettel.mjs <port|land|handy> <de|en|es|ru> [a|b|c]     ohne Angabe alle drei Teile.
// Bilder nach /tmp/t (Ze<p|l|h>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { zettel } from './_zettel.mjs';
const [fmt = 'port', L = 'de', teil = 'abc'] = process.argv.slice(2);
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
/** Texte des Zettels, die über seinen Rand ragen, sich in die Quere kommen oder kleiner als `min` Spielpunkte sind. */
const lage = (hoch) => p.evaluate((min) => {
  const r = window.__heute.state.rahmen, raus = [], klein = [], alle = [];
  const walk = (o, d, k) => {
    const dd = Math.max(d, o.depth || 0);
    if (o.type === 'Text' && o.visible && o.text && dd >= 5001 && dd < 5900) {
      const bb = o.getBounds();
      if (bb.x < r.x + 6 || bb.right > r.x + r.w - 6 || bb.y < r.y || bb.bottom > r.y + r.h) raus.push([o.text.slice(0, 40), Math.round(bb.x), Math.round(bb.right), Math.round(bb.y), Math.round(bb.bottom)]);
      const gr = parseFloat(o.style.fontSize) * o.scaleX * k;
      if (gr < min) klein.push([o.text.slice(0, 40), Math.round(gr * 10) / 10]);
      alle.push([o.text, bb]);
    }
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd, k * o.scaleX));
  };
  window.__game.scene.getScenes(true).filter((s) => s.scene.key !== 'Cursor').forEach((s) => s.children.list.forEach((o) => walk(o, 0, 1)));
  const quer = [];
  alle.forEach(([t, a], i) => alle.slice(i + 1).forEach(([u, c]) => { if (Math.min(a.right, c.right) - Math.max(a.x, c.x) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.y, c.y) > 5) quer.push([t.slice(0, 24), u.slice(0, 24)]); }));
  const g = window.__game.scale;
  return { raus, klein, quer, bild: r.x >= 0 && r.y >= 0 && r.x + r.w <= g.width && r.y + r.h <= g.height };
}, hoch ? 16 : 14);
const passt = async (was, hoch = tall) => { const l = await lage(hoch); check(!l.raus.length && !l.klein.length && !l.quer.length && l.bild, `Texte passen und sind groß genug: ${was}`, l); };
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
  check(ids(h) === 'geschenk,fest,raetsel' && k.zahl === 3 && !h.hits.some((x) => x.id === 'woche') && h.hits.some((x) => x.id === 'puzzle'), 'Ohne Stadt: Tagesgeschenk, Fest, Rätsel und Puzzle', [ids(h), k]);
  await passt('im Titelbild');
  await shot('02_titel_zettel');
  await Z.zu();
  check(!(await Z.stand()).open, 'Zettel zu');

  // ---------- Karte: Knopf und Papierschild ----------
  console.log('== Karte ==');
  await load(town());
  k = await Z.knopf();
  check(!!k && k.zahl === 6 && k.rot && !k.fertig, 'Sechs Sachen warten, eine davon zum Abholen: rote Zahl', k);
  check(k.schild && !(await live()).heuteSeen, 'Ein Papierschild sagt, dass es den Zettel jetzt gibt', k);
  const alt = await p.evaluate(() => { const out = []; const walk = (o) => { if (['sammeln', 'fest'].includes(o.name)) out.push(o.name); if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene('Map').children.list.forEach(walk); return [out, window.__fest.button.scene]; });
  check(!alt[0].length && alt[1] !== 'Map', 'Die Knöpfe für Päckchen und Fest sind weg', alt);
  await shot('03_karte');
  // Nicht genau in der Mitte: links oben am Rand des Knopfs
  const r = tall ? 26 : 22;
  await Z.tap({ x: k.x - r * 0.6, y: k.y - r * 0.6 }, 900);
  h = await Z.stand();
  check(h.open && ids(h) === 'geschenk,aufgabe,fest,boss,tages,raetsel', 'Ein Tipp an den Rand des Knopfs öffnet den Zettel mit allen sechs Zeilen', ids(h));
  check((await stored()).heuteSeen === true, 'Gemerkt: Der Zettel war offen');
  check((await karte()) === 'jacki', 'Die Karte steht so lange still');
  check(['woche', 'puzzle'].every((x) => h.hits.some((y) => y.id === x)) && h.texts.includes(await ht('{0} von {1} geschafft', 0, 6)), 'Darunter Wochenkarte und Puzzle, oben 0 von 6', h.texts);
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
  check(k.zahl === 9 && k.rot, 'Mit Post, Wochenkarte und Puzzle warten neun Sachen', k);
  h = await Z.auf();
  check(['los:post', 'los:geschenk', 'los:aufgabe', 'los:boss', 'los:woche', 'los:puzzle'].every((x) => h.hits.some((y) => y.id === x)), 'Alles, was bereitliegt, hat einen Knopf', h.hits.map((x) => x.id));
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
    ['geschenk', () => p.evaluate(() => window.__sammeln.hub.open), () => p.evaluate(() => window.__sammeln.hub.hits.find((x) => x.id === 'fertig'))],
    ['woche', () => p.evaluate(() => window.__heute.wocheState.open), () => p.evaluate(() => window.__heute.wocheState.hits.find((x) => x.id === 'fertig'))],
    ['puzzle', () => p.evaluate(() => window.__sammeln.puzzle.open), () => p.evaluate(() => window.__sammeln.puzzle.hits.find((x) => x.id === 'fertig'))],
    ['fest', () => p.evaluate(() => window.__fest.panel.open), null],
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
  check(await p.evaluate(() => window.__sammeln.hub.open), 'Die ganze Zeile lässt sich antippen');
  await Z.tap(await p.evaluate(() => window.__sammeln.hub.hits.find((x) => x.id === 'fertig')), 700);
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
  check(h.open && h.zeilen.find((x) => x.id === 'aufgabe').fertig && h.texts.includes(await ht('{0} von {1} geschafft', 1, 6)) && h.texts.some((t) => t.startsWith('+3')), 'Der Zettel bleibt offen, die Zeile hat einen Haken und sagt, was es gab', h.texts);
  await p.waitForTimeout(900);
  await shot('20_abgeholt');
  await Z.tap(h.hits.find((x) => x.id === 'zu'), 600);
  check((await karte()) === null, 'Zu, die Karte ist frei');
  k = await Z.knopf();
  check(k.zahl === 6 && (await Z.zeile('aufgabe')).fertig, 'Fünf Zeilen sind noch offen, dazu wartet das Puzzleteil aus der Tagesaufgabe', k);

  // ---------- Alles geschafft ----------
  console.log('== Alles geschafft ==');
  await setz((TAG) => {
    const s = window.__save(), c = s.city, f = window.__fest;
    c.kampf.daily = Object.assign(window.__kampf.dailyBoss(window.__city.src, new Date()), { done: true });
    s.tages.best = { date: TAG, stars: 2, served: 41, missed: 3, sour: 2, combo: 9 };
    s.raetsel.tag = TAG; s.sammeln.gelegt.schlitten = s.sammeln.teile.schlitten; s.sammeln.tag = Math.floor(Date.now() / 86400000); s.sammeln.karte = 1;
    s.fest.key = 'advent-2026'; for (const t of f.FESTE.find((x) => x.id === 'advent').tasks) s.fest.n[t.id] = 999;
  }, TAG);
  k = await Z.knopf();
  check(k.fertig && k.zahl === 0 && !k.rot, 'Der Knopf hat einen grünen Haken statt der Zahl', k);
  await shot('21_knopf_fertig');
  const schnipsel = () => p.evaluate(() => window.__game.scene.getScene('Map').children.list.filter((o) => o.type === 'Image' && o.texture.key.startsWith('sm_schnipsel')).length);
  await Z.tap(k, 200);
  check((await waitFor(schnipsel, 9000)) > 10, 'Beim Öffnen gibt es Konfetti');
  await shot('22_feier');
  h = await Z.stand();
  check(h.zeilen.every((x) => x.fertig) && h.texts.some((t) => t.includes('!')) && !h.hits.some((x) => x.id.startsWith('los:')), 'Alle Zeilen haben einen Haken', h.texts);
  await passt('alles geschafft');
  await Z.zu();
  await Z.auf(); await p.waitForTimeout(3500);
  check((await schnipsel()) === 0, 'Beim zweiten Öffnen keine zweite Feier');
  await Z.zu();

  // ---------- Neuer Tag ----------
  console.log('== Neuer Tag ==');
  await setz(() => { window.__shiftDays = 1; const s = window.__save(); s.fest.key = ''; s.fest.n = {}; });
  h = await Z.auf();
  check(h.zeilen.length >= 5 && !h.zeilen.some((x) => ['geschenk', 'aufgabe', 'boss', 'tages', 'raetsel'].includes(x.id) && x.fertig), 'Am nächsten Tag ist alles wieder offen', h.zeilen.map((x) => [x.id, x.fertig]));
  check((await live()).city.daily.day === '2026-12-23', 'Mit einer neuen Tagesaufgabe', (await live()).city.daily);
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

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}\n${fails.join('\n')}` : 'ALLES OK');
