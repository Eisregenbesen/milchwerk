// Fehler aus der Durchsicht nach 0.99.5 rund um Zettel „Heute“, Feste und Sammeln, jeder erst nachgestellt und dann behoben:
//  boss     Liegt die Truhe des Tagesbosses noch vom Vortag da, gilt der neue Boss nicht schon als besiegt.
//  woche    Wochenkarte über Mitternacht zum Montag offen, dann „Abholen“: Die neue Karte liegt da, der Lohn ist in der Kasse.
//  deko     Puzzle monatelang nicht geöffnet: Jedes der acht Fotos bringt seine Deko. Was früher verschluckt wurde, kommt beim Laden nach.
//  karten   Gab es statt eines Puzzleteils Taler, zeigt das Kärtchen das auch beim nächsten Öffnen.
//  tiere    Ein neues Ladentier trägt sein „Neu!“, wenn man die Seite der Läden aufschlägt.
//  gold     Mit allen Goldrahmen kündigt nichts mehr ein neues Foto an.
//  mitternacht  Der Zettel liegt am letzten Festtag über Mitternacht offen: Ein Tipp auf das vorbeie Fest sperrt die Karte nicht.
//  escape   Die Festtafel geht auch beim zweiten Mal mit Escape zu.
//  abend    Eine Schicht über Mitternacht zählt für das Fest, bei dem sie begonnen hat, auch nach dem Drehen.
//  pleite   Dasselbe, wenn der Laden dabei pleiteging und erst die Stadtkasse ausgleicht.
// Regeln ohne Bild (auch die Erfolge „Sternensammler“ und „Grundstein“): tests/repariert_f.ts
//   node tests/repariert_f.mjs <port|land> <de|en|es|ru> [nur diese Prüfungen, mit Komma]   Bilder nach /tmp/t (RF<p|l>_<sprache>_*.png)
// Endet mit „ALLES OK“, sonst mit einer Zeile je FEHLER.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
import { nachFeier } from './_feier.mjs';
import { zettel } from './_zettel.mjs';
const [fmt = 'land', L = 'de', only = ''] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
mkdirSync('/tmp/t', { recursive: true });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [], miss = new Set();
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
/** Zeitpunkt in Berlin (Winterzeit, im April Sommerzeit). */
const um = (j, m, t, h, min = 0) => Date.UTC(j, m - 1, t, h - (m > 3 && m < 11 ? 2 : 1), min);

// ---------- Spielstände ----------
const shop = (o) => ({ day: 12, stars: 30, seen: 15, taler: 900, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'khelfer', 'wache', 'open-dorf'], notes: [], cards: [], handover: 99 };
const ALLE = ['kunden', 'herzen', ...['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof', 'stadt'].map((x) => `waren-${x}`), 'gegner-dieb', 'gegner-boss', 'gegner-tag', 'tiere-stadt', 'tiere-laden', 'geschenke'];
const HAUS = { bauernhaus: 4, wachhaus: 1, kuhweide: 1, baeckerei: 1 };
const FOTO = { schlitten: 'kuhschlitten', schneekuh: 'schneekuh', picknick: 'picknickplatz', regen: 'regenbogen', badesee: 'planschbecken', sonnenblumen: 'sonnenblumen', drachen: 'flugdrachen', apfelernte: 'apfelkarren' };
const jeFoto = (n) => Object.fromEntries(Object.keys(FOTO).map((id) => [id, n]));
/** Nummer des Zeitraums, in dem ein Foto hängt (14 Tage ab dem 21.12.2026). */
const block = (now) => Math.floor((Math.floor(now / 86400000) - Math.floor(Date.UTC(2026, 11, 21) / 86400000)) / 14);
const town = (now, { sammeln = {}, city = {}, ...o } = {}) => ({
  v: 3, shops: { hof: shop({}) }, stadt: 5000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false,
  hubSeen: true, heuteSeen: true, music: 0, sound: 0, lang: L, story: STORY, zahl: { tage: 30 }, lastAt: now - 60000, ...shop({ stars: 40 }), mode: 'dorf',
  sammeln: { blatt: ALLE, stand: { tage: 30, auftrag: 0, daily: 0 }, heute: Math.floor(now / 86400000), bild: 'schlitten', block: block(now), teile: { schlitten: 5 }, gelegt: { schlitten: 5 }, ...sammeln },
  city: { goals: [true, true, false, false, false, false, false], built: HAUS, kampf: { best: 12, stage: 13, seen: true }, ...city }, ...o,
});

// ---------- Helfer ----------
let p, Z, ctx;
/** Neue Seite mit eigener Uhr (`window.__shift` stellt sie weiter), darin der Spielstand auf der Karte. */
const auf = async (now, save) => {
  await ctx?.close();
  ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin', locale: 'de-DE' });
  await ctx.addInitScript((at) => {
    const Real = Date, off = at - Real.now();
    const jetzt = () => Real.now() + off + (window.__shift || 0);
    class Uhr extends Real { constructor(...a) { if (a.length) super(...a); else super(jetzt()); } static now() { return jetzt(); } }
    window.Date = Uhr;
  }, now);
  // Der Spielstand liegt schon da, bevor das Spiel lädt (nur beim ersten Mal, nicht nach dem Neuladen).
  await ctx.addInitScript(([k, s]) => { try { const mit = JSON.parse(window.name || 'null'); if (mit) { localStorage.clear(); for (const [a, v] of mit) localStorage.setItem(a, v); window.name = ''; } if (!localStorage.getItem(k)) localStorage.setItem(k, s); } catch { /* leere Seite */ } }, [KEY, JSON.stringify(save)]);
  p = await ctx.newPage();
  p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  Z = zettel(p);
  await p.goto(URL0);
  await karteDa();
};
const until = async (code, was, ms = 20000) => {
  for (let left = ms; left > 0; left -= 80) { const v = await p.evaluate(code); if (v) return v; await p.waitForTimeout(80); }
  check(false, `Wartezeit vorbei: ${was}`);
  return null;
};
/** Wie `until`, aber ohne Meldung: Ob es stimmt, sagt die Prüfung danach. Fängt nur langsame Rechner auf. */
const bis = async (code, ms = 4000) => { for (let left = ms; left > 0; left -= 80) { if (await p.evaluate(code)) return; await p.waitForTimeout(80); } };
const ZETTEL = 'window.__heute.state.open';
const karteDa = async () => { await until(`!!window.__game && window.__game.scene.scenes.length > 3 && window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5`, 'Karte ist da', 60000); await p.waitForTimeout(700); };
const live = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const frei = () => p.evaluate(() => { const m = window.__game.scene.getScene('Map'); return m.card ? m.card.id : null; });
const shot = (n) => p.screenshot({ path: `/tmp/t/RF${fmt[0]}_${L}_${n}.png` });
const heute = async (name, ...a) => p.evaluate(([n, a]) => window.__heute.ht(n, ...a), [name, a]);
const sat = async (name, ...a) => p.evaluate(([n, a]) => window.__sammeln.sat(n, ...a), [name, a]);
/** Alle sichtbaren Texte der Tafeln (Tiefe ab 5000), auch in Kästen. */
const texte = (szene = 'Map') => p.evaluate((szene) => { const out = []; const geh = (o, d) => { const dd = Math.max(d, o.depth || 0); if (o.type === 'Text' && o.visible && o.text && dd >= 5000) out.push(o.text); if (o.list) o.list.forEach((c) => geh(c, dd)); }; window.__game.scene.getScene(szene).children.list.forEach((o) => geh(o, 0)); return out; }, szene);
/** Dieser Text steht im Rahmen des Zettels und ist groß genug. */
const passt = (t) => p.evaluate(([t, min]) => { const r = window.__heute.state.rahmen; const o = window.__game.scene.getScene('Map').children.list.find((x) => x.type === 'Text' && x.text === t && x.depth >= 5000); if (!o) return 'fehlt'; const c = o.getBounds(); return c.x > r.x && c.right < r.x + r.w && parseFloat(o.style.fontSize) * o.scaleX >= min ? 'ok' : [c.x, c.right, parseFloat(o.style.fontSize) * o.scaleX]; }, [t, VW < VH ? 16 : 14]);
const run = async (id, f) => { if (only && !only.split(',').includes(id)) return; console.log(`-- ${id}`); await f(); for (const m of await p.evaluate(() => [...(window.__i18n?.missing ?? [])])) miss.add(m); };

await run('boss', async () => {
  const now = um(2026, 12, 22, 10);
  await auf(now, town(now, { city: { kampf: { best: 12, stage: 13, seen: true, chests: [0, 0, 0, 1], daily: { day: '2026-12-21', stage: 12, who: 0, done: true } } } }));
  const h = await Z.auf();
  const z = h.zeilen.find((x) => x.id === 'boss');
  const satz = await heute('Eine Truhe vom letzten Sieg wartet');
  check(z.unter === satz && z.holen && !z.fertig && !h.texts.includes(await heute('Besiegt! Die Truhe wartet.')), 'Truhe von gestern, neuer Boss: Der Zettel nennt nur die Truhe', z);
  check(L === 'de' || satz !== 'Eine Truhe vom letzten Sieg wartet', 'Der Satz ist übersetzt', satz);
  const ort = await passt(satz);
  check(ort === 'ok', 'und passt in die Zeile', ort);
  await shot('boss');
  await Z.los('boss', 300);
  await until(`window.__game.scene.isActive('Battle') && window.__game.scene.getScene('Battle').sheetObjs.length > 0`, 'Truhentafel im Wachhaus');
  const s = await live();
  check(s.city.kampf.daily.day === '2026-12-22' && !s.city.kampf.daily.done, 'Der Knopf führt ins Wachhaus, der neue Boss wartet weiter', s.city.kampf.daily);
  const nach = await p.evaluate(() => { const k = window.__save().city.kampf; k.chests[3] = 0; const a = window.__heute.heuteStand().zeilen.find((x) => x.id === 'boss'); k.chests[3] = 1; k.daily.done = true; const c = window.__heute.heuteStand().zeilen.find((x) => x.id === 'boss'); return [a, c]; });
  check(!nach[0].holen && !nach[0].fertig && nach[1].holen && nach[1].unter === await heute('Besiegt! Die Truhe wartet.'), 'Ohne Truhe steht der neue Boss da, nach dem Sieg von heute „Besiegt!“', nach);
});

await run('woche', async () => {
  const now = um(2026, 12, 27, 23, 50);
  await auf(now, town(now, { city: { week: { id: '2026-12-21', days: ['2026-12-21', '2026-12-22', '2026-12-23'], claimed: 0 } } }));
  await Z.los('geschenk');
  await until('window.__heute.wocheState.open', 'Wochenkarte offen');
  const ws = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__heute.wocheState)));
  const holen = (await ws()).hits.find((x) => x.id === 'holen0');
  check(!!holen, 'Sonntagabend: Eine Belohnung liegt bereit');
  const vor = (await live()).stadt;
  await p.evaluate(() => { window.__shift = 15 * 60000; });
  await Z.tap(holen);
  await bis(`window.__heute.wocheState.open && !window.__heute.wocheState.hits.some((x) => x.id === 'holen0')`);
  const w = await ws(), s = await live();
  check(s.stadt > vor && s.city.week.id === '2026-12-28', 'Nach Mitternacht abgeholt: Der Lohn ist in der Stadtkasse', [vor, s.stadt, s.city.week]);
  const null3 = await p.evaluate(() => window.__i18n && window.__heute.wocheState.texts.filter((x) => /(^|\D)0\D+3(\D|$)/.test(x)).length);
  check(w.open && !w.hits.some((x) => x.id.startsWith('holen')) && null3 > 0, 'Die neue Karte liegt da, ohne alten Knopf „Abholen“', [w.hits, w.texts]);
  await shot('woche');
  await Z.tap(w.hits.find((x) => x.id === 'fertig'));
  await bis(ZETTEL);
  check((await Z.stand()).open, 'Danach geht es zurück zum Zettel');
  await Z.zu();
  await bis(`!${ZETTEL}`);
  check((await frei()) === null, 'und die Karte ist frei');
});

await run('deko', async () => {
  const now = um(2027, 4, 20, 10);
  // Alle Fotos voll, keins eingesetzt, der letzte Blick ist drei Wochen her: Jetzt beginnt die Runde mit Goldrahmen.
  await auf(now, town(now, { sammeln: { bild: 'apfelernte', block: block(now) - 1, teile: jeFoto(16), gelegt: {}, gold: [] } }));
  const vor = await live();
  check(vor.sammeln.gold.length === 1 && vor.sammeln.teile[vor.sammeln.bild] > 16, 'Der Goldrahmen hat schon begonnen', vor.sammeln);
  await Z.auf();
  await Z.los('puzzle', 300);
  const ps = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__sammeln.puzzle)));
  const bilder = [];
  for (let k = 0; k < 60 && !(await Z.stand()).open; k++) {
    let q = await ps();
    if (!q.open) { await p.waitForTimeout(150); continue; }
    if (q.laeuft) { await Z.tap(q.hits.find((x) => x.id === 'fertig'), 200); await until('!window.__sammeln.puzzle.laeuft', 'Teile liegen'); q = await ps(); }
    bilder.push(`${q.id}:${q.fertig}:${q.liegt}`);
    if (q.id === vor.sammeln.bild) await shot(`deko_${bilder.length}`);
    await Z.tap(q.hits.find((x) => x.id === 'fertig'), 300);
  }
  const s = await live();
  check(Object.values(FOTO).every((d) => s.city.built[d] === 1), 'Alle acht Fotos eingesetzt: acht Dekos, jede einmal', [s.city.built, bilder]);
  check(bilder.length === 9 && bilder[0] === `${vor.sammeln.bild}:true:16` && bilder[1] === `${vor.sammeln.bild}:false:2`, 'Erst wird das Foto fertig, dann beginnt sein Goldrahmen mit den übrigen Teilen', bilder);
  // Ein Stand, in dem die Deko schon verschluckt wurde
  await auf(now, town(now, { sammeln: { bild: 'picknick', teile: { picknick: 25, regen: 16 }, gelegt: { picknick: 25, regen: 16 }, gold: ['picknick'] }, city: { built: { ...HAUS, regenbogen: 1 } } }));
  const h = await live();
  check(h.city.built.picknickplatz === 1 && h.city.built.regenbogen === 1 && !h.city.built.kuhschlitten, 'Alter Stand: Die fehlende Deko ist nachgetragen, sonst keine', h.city.built);
});

await run('karten', async () => {
  const now = um(2027, 4, 20, 10);
  await auf(now, town(now, { sammeln: { karte: 2, tag: 1000, bild: 'picknick', teile: { picknick: 16 }, gelegt: { picknick: 16 } } }));
  const vor = (await live()).stadt;
  await Z.los('geschenk');
  // Seit 0.99.54 liegen die Kärtchen mit der Stadt auf der Wochenkarte.
  await until('window.__heute.wocheState.open', 'Kärtchen offen');
  const hub = (id) => p.evaluate((id) => window.__heute.wocheState.hits.find((x) => x.id === id), id);
  await Z.tap(await hub('karte'), 1200);
  await bis('window.__save().sammeln.karte === 3');
  const s = await live();
  const plus = s.stadt - vor;
  check(plus > 0 && s.sammeln.karte === 3 && s.sammeln.teile.picknick === 16, 'Das Puzzle ist voll: Im dritten Kärtchen liegen Taler', [plus, s.sammeln]);
  const teil = await sat('1 Puzzleteil');
  const zahl = new RegExp(`^${String(plus).replace(/\B(?=(\d{3})+(?!\d))/g, '\\D?')}$`);
  const seh = async (was) => {
    await Z.los('geschenk');
    await until('window.__heute.wocheState.open', 'Kärtchen noch einmal offen');
    const t = await texte();
    check(!t.includes(teil) && t.some((x) => zahl.test(x)), `${was}: Das Kärtchen zeigt weiter die Taler`, [plus, t]);
  };
  await Z.tap(await hub('fertig'));
  await bis(ZETTEL);
  await seh('Wieder geöffnet');
  await shot('karten');
  // Der gespeicherte Stand geht über `window.name` mit: Unter file:// kennt der neue Prozess von Chrome manchmal noch den alten Speicher.
  await p.evaluate(() => { window.name = JSON.stringify(Object.entries(localStorage)); });
  await p.reload();
  await karteDa();
  await seh('Neu geladen');
});

await run('tiere', async () => {
  const now = um(2027, 4, 20, 10);
  await auf(now, town(now));
  const hits = () => p.evaluate(() => window.__story.notebookHits.map((x) => ({ ...x })));
  const hit = async (id) => (await hits()).find((x) => x.id === id);
  const neu = async () => { const n = await p.evaluate(() => window.__game.scene.getScene('Map').children.list.filter((o) => o.type === 'Text' && o.visible && o.depth >= 5601).map((o) => o.text)); return n.filter((x) => ['Neu!', 'New!', '¡Nuevo!', 'Новое!'].includes(x)).length; };
  await p.evaluate(() => window.__album.notebook(window.__game.scene.getScene('Map'), { tab: 2 }));
  await p.waitForTimeout(400);
  const da = (id) => bis(`window.__story.notebookHits.some((x) => x.id === '${id}')`);
  await da('seite:tiere');
  await Z.tap(await hit('seite:tiere'));
  await da('tiere:igel');
  check((await neu()) === 0 && !(await live()).leben.ladenSeen.length, 'Auf der Seite der Stadt gelten Ladentiere noch nicht als gesehen', (await live()).leben);
  await Z.tap(await hit('tiere-gruppe:1'));
  await da('tiere:laden-hof');
  const s = await live();
  check((await neu()) === 2 && s.leben.ladenSeen.length === 2, 'Im Laden: beide neuen Tiere tragen „Neu!“', [await neu(), s.leben]);
  await shot('tiere');
  await Z.tap(await hit('tiere-gruppe:0'));
  await da('tiere:igel');
  await Z.tap(await hit('tiere-gruppe:1'));
  await da('tiere:laden-hof');
  check((await neu()) === 0, 'Beim zweiten Mal ist es weg');
});

await run('gold', async () => {
  const now = um(2027, 4, 20, 10);
  await auf(now, town(now, { sammeln: { bild: 'picknick', teile: jeFoto(32), gelegt: jeFoto(32), gold: Object.keys(FOTO) }, city: { built: { ...HAUS, ...Object.fromEntries(Object.values(FOTO).map((d) => [d, 1])) } } }));
  const fertig = await sat('Alle Fotos sind fertig!');
  const tage = await p.evaluate(() => Array.from({ length: 14 }, (_, i) => [window.__sammeln.sat('Noch {0} Tage', i + 1), window.__sammeln.sat('Neues Foto in {0} Tagen', i + 1)]).flat().concat(window.__sammeln.sat('Morgen kommt ein neues Foto')));
  const h = await Z.auf();
  // Hochkant steht auf dem Zettel nur der Balken.
  check(!h.texts.some((x) => tage.includes(x)) && (fmt === 'port' || h.texts.includes(fertig)), 'Zettel: kein neues Foto angekündigt', h.texts);
  await Z.los('puzzle');
  await until('window.__sammeln.puzzle.open', 'Puzzle offen');
  const t = await p.evaluate(() => [...window.__sammeln.puzzle.texts]);
  check(t.includes(fertig) && !t.some((x) => tage.includes(x)), 'Puzzle-Tafel: „Alle Fotos sind fertig!“', t);
  await shot('gold');
});

const FESTTITEL = () => p.evaluate(() => { const f = window.__fest.FESTE.find((x) => x.id === 'advent'); return window.__fest.ft('{0} in Milchwerk', window.__fest.ft(f.name)); });
await run('mitternacht', async () => {
  const now = um(2027, 1, 6, 23, 50);
  await auf(now, town(now));
  let h = await Z.auf();
  // Das Fest steht seit den zwölf Ideen unter „Für mehrere Tage“, nicht mehr bei den Zeilen des Tages.
  check(!!h.fest && h.hits.some((x) => x.id === 'fest'), 'Letzter Festtag: Das Fest steht auf dem Zettel', h.hits);
  await p.evaluate(() => { window.__shift = 15 * 60000; });
  await Z.los('fest');
  await bis(ZETTEL);
  h = await Z.stand();
  check(h.open && !h.fest && !h.hits.some((x) => x.id === 'fest') && !(await p.evaluate(() => window.__fest.panel.open)), 'Nach Mitternacht getippt: Der Zettel kommt ohne das Fest wieder', [h.open, h.hits.map((x) => x.id)]);
  await shot('mitternacht');
  if (h.open) await Z.zu();
  await bis(`!${ZETTEL}`);
  check((await frei()) === null, 'Zettel zu: Die Karte ist frei', await frei());
  const blick = () => p.evaluate(() => { const v = window.__game.scene.getScene('Map').view; return [Math.round(v.x), Math.round(v.y)]; });
  const v0 = await blick();
  await p.mouse.move(VW / 2, VH / 2); await p.mouse.down(); await p.mouse.move(VW / 2 - 150, VH / 2 - 90, { steps: 8 }); await p.mouse.up();
  await p.waitForTimeout(400);
  const v1 = await blick();
  check(v0[0] !== v1[0] || v0[1] !== v1[1], 'und lässt sich schieben', [v0, v1]);
});

await run('escape', async () => {
  const now = um(2026, 12, 22, 10);
  await auf(now, town(now));
  const titel = await FESTTITEL();
  const da = async () => ({ fest: (await texte()).includes(titel), offen: await p.evaluate(() => window.__fest.panel.open), zettel: (await Z.stand()).open, karte: await frei() });
  await Z.los('fest');
  await bis('window.__fest.panel.open');
  check((await da()).fest, 'Die Festtafel ist offen', await da());
  const knopf = await p.evaluate(() => { const o = window.__game.scene.getScene('Map').children.list.filter((x) => x.type === 'Container' && x.depth === 5002 && x.input); return o.length ? { x: o[o.length - 1].x, y: o[o.length - 1].y } : null; });
  await Z.tap(knopf);
  await bis(ZETTEL);
  let d = await da();
  check(!d.fest && d.zettel, '„Fertig“ führt zurück zum Zettel', d);
  await Z.los('fest');
  await bis('window.__fest.panel.open');
  check((await da()).fest, 'Zum zweiten Mal offen');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await bis(ZETTEL);
  d = await da();
  check(!d.fest && !d.offen && d.zettel, 'Escape schließt die Festtafel, nur der Zettel liegt da', d);
  await shot('escape');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await bis(`!${ZETTEL}`);
  d = await da();
  check(!d.fest && !d.zettel && d.karte === null, 'Noch einmal Escape: Die Karte ist frei', d);
});

const S = `window.__game.scene.getScene('Game')`;
/** Öffnet den Laden und beginnt die Schicht. */
const schicht = async () => {
  await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game'); });
  await until(`window.__game.scene.isActive('Game')`, 'Laden offen');
  for (let k = 0; k < 40 && !(await p.evaluate(`${S}.running`)); k++) {
    const k0 = await p.evaluate(`(() => { const c = ${S}.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
    if (k0) await Z.tap(k0, 300); else await p.waitForTimeout(150);
  }
  check(await p.evaluate(`${S}.running`), 'Die Schicht läuft');
};
/** Ein guter Tag geht zu Ende, danach liegt der Kassenbon da. */
const feierabend = async () => {
  await p.evaluate(`(() => { const s = ${S}; s.stats.served = 6; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap((x) => x.items)).forEach((i) => { i.sour = false; }); s.timeLeft = 0.05; })()`);
  await nachFeier(p);
};
await run('abend', async () => {
  const now = um(2026, 12, 26, 23, 50);
  await auf(now, town(now, { fest: { key: 'advent-2026', n: { ware: 15, kunden: 99, bonus: 24, sterne: 7 }, got: [], seen: 'advent-2026' } }));
  await schicht();
  // Drehen mitten in der Schicht, dann schlägt es Mitternacht
  await p.setViewportSize({ width: VH, height: VW });
  await until(`window.__game.scene.isActive('Game') && ${S}.running && (window.__game.scale.width > window.__game.scale.height) === ${VH > VW}`, 'Nach dem Drehen läuft die Schicht weiter');
  await p.evaluate(() => { window.__shift = 15 * 60000; });
  check(await p.evaluate(() => window.__fest.festNow().key === 'silvester-2026'), 'Nach Mitternacht ist Silvester');
  await feierabend();
  const s = await live();
  check(s.fest.got.includes('advent-2026') && s.city.built.weihnachtsbaum === 1, 'Der letzte Adventstag zählt noch: Der Weihnachtsbaum gehört der Stadt', [s.fest, s.city.built]);
  check(s.fest.key !== 'silvester-2026' || !Object.keys(s.fest.n).length, 'Silvester beginnt von vorn', s.fest);
  await shot('abend');
});

await run('pleite', async () => {
  const now = um(2026, 12, 26, 23, 50);
  // Miete gibt es erst ab dem Supermarkt, und nur mit ihr geht der Laden pleite.
  await auf(now, town(now, { mode: 'markt', stars: 9, shops: { hof: shop({}), dorf: shop({}) }, fest: { key: 'advent-2026', n: { ware: 15, kunden: 99, bonus: 24, sterne: 7 }, got: [], seen: 'advent-2026' } }));
  await schicht();
  await p.evaluate(() => { window.__shift = 15 * 60000; window.__save().taler = -3000; window.__save().stadt = 50000; });
  await feierabend();
  const s = await live();
  check(s.taler < 0 && await p.evaluate(() => window.__game.scene.getScene('Shop').stats.bankrupt), 'Pleite nach Mitternacht', s.taler);
  await shot('pleite');
  const knopf = await p.evaluate((n) => window.__game.scene.getScene('Shop').children.list.filter((o) => o.type === 'Container' && o.input && (o.list ?? []).some((c) => c.text?.replace(/\D/g, '').endsWith(`${n}`))).map((o) => ({ x: o.x, y: o.y }))[0] ?? null, -s.taler);
  await Z.tap(knopf, 300);
  await bis('window.__save().taler === 0');
  const t = await live();
  check(t.taler === 0 && t.fest.got.includes('advent-2026') && t.city.built.weihnachtsbaum === 1, 'Die Stadtkasse gleicht aus: Der Tag zählt für den Advent, der Weihnachtsbaum gehört der Stadt', [t.taler, t.fest, t.city.built]);
  check(t.fest.key !== 'silvester-2026' || !Object.keys(t.fest.n).length, 'Silvester beginnt auch dann von vorn', t.fest);
});

check(!miss.size, 'Keine fehlenden Übersetzungen', [...miss]);
check(!errs.length, 'Keine Seitenfehler', errs.slice(0, 4));
console.log('missing', [...miss], 'errors', errs);
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
