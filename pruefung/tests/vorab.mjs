// Laden und Spieltag entstehen vorher in Ruhe (seit 0.99.15), im Browser: `src/vorab.ts`, `src/flaechen.ts`, `src/ladenVorab.ts`, `tagVorab` in `GameScene.ts`.
//   node tests/vorab.mjs <port|land>     (URL= für einen anderen Build)
// 1. Karte → Laden → Schicht: Lag alles bereit, malt der Ort seine großen Flächen nicht mehr selbst, und sie sehen aus wie selbst gemalt.
// 2. Ohne Vorbereitung (sofort getippt) geht alles wie bisher.
//    Sekunden, in denen vorbereitet wird, zählen nicht für die Schärfe: Sonst bliebe das Bild auf langsamen Handys danach grob.
// 3. Ausgebaut, eingerichtet, umgestellt oder gedreht, nachdem schon vorbereitet war: Es gilt der neue Stand, nie das alte Bild.
// 4. Umentschieden: Der Speicher ist wieder frei. Im Look von früher bereitet sich nichts vor.
//    Nach einem Tipp auf einen Reiter bleibt, was noch stimmt. Nach dem Verlust der Grafik gilt nichts Vorbereitetes mehr.
// 5. Auf breiten Handys ist der Spieltag höher als der Laden und wird gröber gemalt: Auch dann passt das Vorbereitete.
//    „Desktop-Website“ am Handy: nur so fein gemalt, wie der Bildschirm zeigt.
// Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { readFileSync } from 'fs';
import { grafikUrl } from './grafik.mjs';
const [fmt = 'port'] = process.argv.slice(2);
const [VW, VH] = fmt === 'port' ? [412, 892] : [892, 412];
// Mit WebGL wie auf dem Handy: Ohne echte Grafikkarte zeichnet das Spiel seit 0.99.27 mit Canvas, dort gibt es keinen Schärferegler.
const adresse = (frage = '') => grafikUrl((process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html') + frage);
const UA = 'Mozilla/5.0 (Linux; Android 16; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const errs = [];

const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'], notes: [], cards: [], handover: 99 };
const city = { goals: Array.from({ length: 7 }, (_, i) => i < 2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [], built: { kuhweide: 2, baeckerei: 1 }, lots: ['kuhweide', 'baeckerei'], made: {}, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [], tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {}, wishes: [], wishId: 901 };
const ids = {}; for (const m of readFileSync('/home/user/milchwerk/src/config.ts', 'utf8').matchAll(/\{ id: '(\w+)'[^\n]*market: '(\w+)'/g)) (ids[m[2]] ||= []).push(m[1]);
const stock = Object.fromEntries((ids.gross || []).map((id, i) => [id, [[2, 4, 6], [3, 7], [5, 6, 8, 9], [4], [1, 5, 9]][i % 5]]));
const shops = {}; for (const id of ['hof', 'dorf', 'markt', 'bio']) shops[id] = shop({ taler: 3000 });
const save = { v: 3, mode: 'gross', shops, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: 'de', story: STORY,
  ...shop({ stars: 12, seen: 13, day: 20, taler: 5000, level: 6, xp: 2000, upgrades: { regal: 1, h_leitung: 1, s_milch: 1, s_getraenke: 1, s_kuehl: 1 }, stock }), city, laden: { on: {}, owned: ['gross_backstein', 'gross_hafen'] } };

const auf = async (o = {}) => {
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2.625, userAgent: UA, hasTouch: true, isMobile: true, ...o });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 500)); });
  p.on('console', (m) => { if (/^vorab/.test(m.text())) { errs.push(m.text()); console.log('VORAB', m.text()); } });
  await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await p.addInitScript((s) => { Object.defineProperty(VisualViewport.prototype, 'scale', { get: () => window.__zoom ?? 1, configurable: true }); if (!sessionStorage.da) { localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); sessionStorage.da = 1; } }, save);
  return { ctx, p };
};
const { ctx, p } = await auf();
const status = (key) => p.waitForFunction((k) => { const s = window.__game?.scene?.getScene(k); return s?.sys.settings.status === 5 && window.__game.scene.isActive(k) && !document.getElementById('fahrt'); }, key, { timeout: 90000 });
const karte = async (frage = '') => {
  await p.goto(adresse(frage)); await status('Map');
  await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); if (m.festBox) m.endFest(); m.closeCard?.(false); });
};
/** Alles Geplante ist fertig (und es wurde etwas geplant). */
const bereit = (was) => p.waitForFunction((n) => { const v = window.__vorab; return v.offen() === 0 && (!n || window.__flaechen.da().includes(n)); }, was, { timeout: 90000 }).then(() => true, () => false);
const stat = () => p.evaluate(() => { const f = window.__flaechen; return { genommen: f.genommen, gemalt: f.gemalt, da: f.da(), gruppen: window.__vorab.gruppen() }; });
const oeffne = () => p.evaluate(() => window.__game.scene.getScene('Map').openCard(window.__save().mode));
const hinein = async () => { await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map'), window.__save().mode)); await status('Shop'); };
const starte = async (von, key, data) => { await p.evaluate(([v, k, d]) => window.__game.scene.getScene(v).scene.start(k, d), [von, key, data]); await status(key); await p.waitForTimeout(300); };
/** Bildpunkte einer Textur merken. */
const nimm = (name, keys) => p.evaluate(([name, keys]) => {
  const T = window.__v ??= {}; T[name] = {};
  // Das Bild, das gerade zu sehen ist: Unter demselben Namen kann noch eines in anderer Feinheit liegen.
  const zu = []; const such = (o) => { if (o.list) o.list.forEach(such); else if (o.texture) zu.push(o.texture.key); }; for (const x of window.__game.scene.getScenes(true)) x.children.list.forEach(such);
  for (const [k, c] of keys) { const key = zu.find((x) => x === k || x.startsWith(k + '@')); if (!key) continue; const i = window.__game.textures.get(key).getSourceImage(); const q = document.createElement('canvas'); q.width = i.width; q.height = i.height; const g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); T[name][c ?? k] = { w: i.width, h: i.height, d: g.getImageData(0, 0, i.width, i.height).data }; }
  return Object.keys(T[name]);
}, [name, keys.map((k) => [k])]);
/** Größter Unterschied je Farbe (mit Deckkraft verrechnet) und wie viele Bildpunkte mehr als 3 von 255 abweichen. */
const vergleich = (x, y) => p.evaluate(([x, y]) => {
  const o = {};
  for (const k of new Set([...Object.keys(window.__v[x]), ...Object.keys(window.__v[y])])) { const a = window.__v[x][k], c = window.__v[y][k]; if (!a || !c) { o[k] = 'fehlt'; continue; } if (a.w !== c.w || a.h !== c.h) { o[k] = `${a.w}x${a.h}/${c.w}x${c.h}`; continue; }
    let max = 0, n = 0; for (let i = 0; i < a.d.length; i += 4) { let e = Math.abs(a.d[i + 3] - c.d[i + 3]); for (let j = 0; j < 3; j++) e = Math.max(e, Math.abs(a.d[i + j] * a.d[i + 3] - c.d[i + j] * c.d[i + 3]) / 255); if (e > max) max = e; if (e > 3) n++; } o[k] = { max: Math.round(max), n, von: a.w * a.h }; }
  return o; }, [x, y]);
// Vorher entsteht das Bild in Streifen. An runden Kanten glättet der Browser dann einzelne Bildpunkte eine Spur anders (gemessen: höchstens
// 263 von 2,5 Millionen, bis 29 von 255). Das sieht niemand. Ein altes Bild weicht mindestens fünfmal so weit ab, das prüft `trotz`.
const gleich = (v) => Object.keys(v).length > 0 && Object.values(v).every((q) => q.max <= 3 || (q.max <= 40 && q.n <= q.von / 5000));
const TAG = ['bg_game', 'bg_zone', 'bg_shelves', 'bg_window'];
const selbst = (an) => p.evaluate((an) => { window.__vorab.an = an; }, an);

// ---------- 1. Vorbereitet, und zwar richtig ----------
await karte();
// Jede Sekunde ruft die Messung entweder `sekunde` (zählt) oder `neu` (zählt nicht).
await p.evaluate(() => { const r = window.__hidpi.regler, v = window.__vorab; const Z = window.__z = { zaehlt: 0, daneben: 0, ohne: 0 }; let zuletzt = v.fertig; const [a, b] = [r.sekunde.bind(r), r.neu.bind(r)];
  r.sekunde = (...x) => { if (v.fertig > zuletzt) Z.daneben++; Z.zaehlt++; zuletzt = v.fertig; return a(...x); }; r.neu = (...x) => { if (v.fertig > zuletzt) Z.ohne++; zuletzt = v.fertig; b(...x); }; });
check((await stat()).gruppen.length === 0, 'Auf der Karte ist nichts geplant, solange nichts offen ist');
await oeffne();
check(await bereit('laden'), 'Blatt offen: Der Laden dahinter ist fertig gemalt');
await hinein();
let s = await stat();
check(s.genommen === 1 && s.gemalt === 0, 'Laden: hat seinen Hintergrund nicht selbst gemalt', s);
await nimm('laden', ['bg_shop']);
check(await bereit('regale'), 'Im Laden: Der Spieltag ist fertig gemalt');
const vorher = await stat();
await starte('Shop', 'Game');
s = await stat();
check(s.genommen - vorher.genommen >= 3 && s.gemalt === 0, 'Schicht: Lieferzone, Fenster und Regale lagen bereit', s);
check(s.da.length === 0, 'Schicht: nichts bleibt doppelt liegen', s.da);
const da = await nimm('tag', TAG);
check(da.length >= 3, 'Schicht: große Bilder gefunden', da);
const z = await p.evaluate(() => window.__z);
check(z.daneben === 0 && z.ohne > 0, 'Sekunden mit Vorbereitung zählen nicht für die Schärfe', z);
// Dasselbe noch einmal, aber jeder Ort malt selbst.
await selbst(false);
await starte('Game', 'Shop', { visit: true });
await nimm('laden2', ['bg_shop']);
await starte('Shop', 'Game');
await nimm('tag2', TAG);
let v = await vergleich('laden', 'laden2');
check(gleich(v), 'Laden: vorbereitet sieht er aus wie selbst gemalt', v);
v = await vergleich('tag', 'tag2');
check(gleich(v), 'Schicht: vorbereitet sieht sie aus wie selbst gemalt', v);
check((await stat()).gemalt >= 4, 'Ohne Vorbereitung malt jeder Ort selbst (wie bei schnellem Tippen)', await stat());

// ---------- 2. Etwas ändert sich, nachdem schon vorbereitet war ----------
/** Im Laden vorbereiten, dann `aendere`, dann in die Schicht. Das Bild muss dem selbst gemalten gleichen und sich vom alten unterscheiden. */
const trotz = async (was, aendere, anders) => {
  await selbst(true);
  await starte((await p.evaluate(() => window.__game.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor').scene.key)), 'Shop', { visit: true });
  await bereit('regale');
  await p.evaluate(aendere); await p.waitForTimeout(100);
  await starte('Shop', 'Game'); await nimm('a', TAG);
  await selbst(false);
  await starte('Game', 'Shop', { visit: true }); await starte('Shop', 'Game'); await nimm('b', TAG);
  const r = await vergleich('a', 'b');
  check(gleich(r), `${was}: Es gilt der neue Stand`, r);
  const alt = await vergleich('tag', 'a');
  check(anders.every((k) => typeof alt[k] === 'string' || alt[k].n > alt[k].von / 1000), `${was}: Man sieht den Unterschied zu vorher`, alt);
};
await trotz('Laden eingerichtet', () => { window.__save().laden.on.gross = 'gross_hafen'; }, ['bg_game']);
await trotz('Wieder wie gewohnt, aber weniger Sorten', () => { delete window.__save().laden.on.gross; window.__save().level = 1; }, ['bg_shelves']);
await trotz('Wieder alle Sorten, aber gröber gezeichnet', () => { window.__save().level = 6; window.__zoom = 0.6; }, ['bg_game', 'bg_shelves']);
await p.evaluate(() => { window.__zoom = 1; window.visualViewport.dispatchEvent(new Event('resize')); });

// Ein Tipp auf einen Reiter oder ein Kauf baut den Laden neu auf: Die großen Flächen bleiben, und nichts liegt danach doppelt.
await p.waitForTimeout(300);
await selbst(true);
await starte('Game', 'Shop', { visit: true }); await bereit('regale'); await p.waitForFunction(() => window.__game.textures.exists('bg_game'), null, { timeout: 30000 });
await p.evaluate(() => { window.__alt = window.__game.textures.get('bg_game'); const S = window.__game.scene.getScene('Shop'); S.scene.restart(S.stats); });
await p.waitForTimeout(300); await status('Shop'); await bereit('regale'); await p.waitForTimeout(300);
s = await stat();
check(s.da.length === 3 && !s.da.includes('grund') && await p.evaluate(() => window.__alt === window.__game.textures.get('bg_game')), 'Laden neu aufgebaut: Das Vorbereitete bleibt, nichts entsteht doppelt', s);
await starte('Shop', 'Game');
let n = await stat();
check(n.gemalt === s.gemalt && !n.da.length, 'Danach in die Schicht: alles lag bereit, nichts bleibt liegen', n);
// Der Browser verliert seine Grafik, nachdem schon alles vorbereitet war.
await starte('Game', 'Shop', { visit: true }); await bereit('regale'); await p.waitForFunction(() => window.__game.textures.exists('bg_game'), null, { timeout: 30000 });
const vorVerlust = await p.evaluate(() => { const g = window.__game; const da = Object.keys(g.textures.list).filter((k) => /^(cust_|heim_|kunde|karte_|bg_game)/.test(k)).length; g.renderer.emit('losewebgl', g.renderer); g.renderer.emit('restorewebgl', g.renderer); return { da, danach: Object.keys(g.textures.list).filter((k) => /^(cust_|heim_|kunde|karte_|bg_game)/.test(k)).length }; });
s = await stat();
check(!s.da.length && vorVerlust.danach < vorVerlust.da, 'Grafik verloren: Das Vorbereitete gilt nicht mehr', vorVerlust);
await starte('Shop', 'Game');
n = await stat();
check(n.gemalt - s.gemalt === 4, 'Grafik verloren: Die Schicht malt alles frisch', n);
await nimm('a', TAG); await selbst(false); await starte('Game', 'Shop', { visit: true }); await starte('Shop', 'Game'); await nimm('b', TAG);
v = await vergleich('a', 'b'); check(gleich(v), 'Grafik verloren: Das Bild ist ganz', v);

// ---------- 3. Gedreht mitten in der Vorbereitung ----------
// Das Spiel hält genau nach so vielen Handgriffen an, dann wird gedreht: am Anfang, mitten in den großen Flächen und später. Danach liegt immer
// nur das Bild im neuen Format bereit.
let quer = VW > VH;
for (const nach of [1, 5, 9]) {
  await selbst(true);
  const offen = await p.evaluate((nach) => new Promise((ok) => {
    const g = window.__game, v = window.__vorab, n0 = v.fertig, ende = performance.now() + 20000;
    const f = () => { if (v.fertig - n0 < nach && performance.now() < ende) return; g.events.off('postrender', f); g.loop.sleep(); ok(v.offen()); };
    g.events.on('postrender', f);
    g.scene.getScene('Game').scene.start('Shop', { visit: true });
  }), nach);
  quer = !quer;
  await p.setViewportSize({ width: quer ? Math.max(VW, VH) : Math.min(VW, VH), height: quer ? Math.min(VW, VH) : Math.max(VW, VH) });
  await p.waitForTimeout(300); await p.evaluate(() => window.__game.loop.wake()); await p.waitForTimeout(600); await status('Shop');
  check(offen > 0 && await bereit('regale'), `Gedreht nach ${nach} Handgriffen (${offen} offen): Der Spieltag bereitet sich im neuen Format vor`);
  s = await stat();
  await starte('Shop', 'Game');
  const t = await stat();
  check(t.gemalt === s.gemalt && t.genommen > s.genommen, 'Gedreht: Die Schicht nimmt das neue Bild', t);
  await nimm('a', TAG); await selbst(false); await starte('Game', 'Shop', { visit: true }); await starte('Shop', 'Game'); await nimm('b', TAG);
  v = await vergleich('a', 'b'); check(gleich(v), 'Gedreht: Es sieht aus wie selbst gemalt', v);
}
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(900);

// ---------- 4. Umentschieden ----------
await selbst(true);
await karte();
await oeffne(); await bereit('laden');
await p.evaluate(() => window.__game.scene.getScene('Map').closeCard(false));
await p.waitForFunction(() => !window.__flaechen.da().length && !window.__vorab.gruppen().length, null, { timeout: 5000 }).catch(() => {});
s = await stat();
check(!s.da.length && !s.gruppen.length, 'Blatt wieder zu: Der Speicher ist frei', s);
await starte('Map', 'Shop', { visit: true }); await bereit('regale');
await starte('Shop', 'Map'); await p.waitForTimeout(1200);
s = await stat();
check(!s.da.length && !(await p.evaluate(() => window.__game.textures.exists('bg_game'))), 'Vom Laden zurück auf die Karte: Der Hintergrund des Spieltags ist weg', s);
await karte('?look=alt'); await oeffne(); await p.waitForTimeout(1500);
s = await stat();
check(!s.da.length && !s.gruppen.length, 'Look von früher: Es bereitet sich nichts vor', s);
await ctx.close();

// ---------- 5. Andere Bildschirme ----------
if (fmt === 'port') {
  // Ein breites Handy mit den Leisten des Browsers: Der Laden ist 1280 Punkte hoch, der Spieltag 1340.
  const o = await auf({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3 });
  await o.p.goto(adresse());
  const st = (k) => o.p.waitForFunction((k) => window.__game?.scene?.isActive(k) && !document.getElementById('fahrt'), k, { timeout: 90000 });
  await st('Map');
  await o.p.evaluate(() => window.__game.scene.getScene('Map').scene.start('Shop', { visit: true })); await st('Shop');
  const feinLaden = await o.p.evaluate(() => window.__game.textures.get('bg_shop').source[0].width / 720);
  await o.p.waitForFunction(() => window.__flaechen.da().includes('regale') && !window.__vorab.offen(), null, { timeout: 90000 });
  const vor = await o.p.evaluate(() => ({ ...window.__flaechen }));
  await o.p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Game')); await st('Game'); await o.p.waitForTimeout(300);
  const nach = await o.p.evaluate(() => ({ ...window.__flaechen, fein: window.__game.textures.get('bg_game').source[0].width / 720, hoch: window.__game.scale.height, zettel: Object.keys(window.__game.textures.list).filter((k) => /^bestellung_/.test(k)).map((k) => k.split('@')[1]) }));
  check(feinLaden === 2 && nach.fein === 1.5 && nach.hoch === 1340, 'Breites Handy: Laden doppelt, Spieltag anderthalbfach fein', { feinLaden, ...nach });
  check(nach.gemalt === vor.gemalt && nach.genommen > vor.genommen, 'Breites Handy: Die Schicht nimmt das Vorbereitete', { vor: vor.gemalt, nach: nach.gemalt });
  check(nach.zettel.every((x) => x === '1.5'), 'Breites Handy: auch die Bestellkarten in der richtigen Feinheit', nach.zettel.join());
  await o.ctx.close();
  // „Desktop-Website“
  const miss = async (scale) => {
    const o = await auf({ viewport: { width: 895, height: 1629 }, deviceScaleFactor: 2.86 });
    await o.p.addInitScript((k) => { if (k) Object.defineProperty(VisualViewport.prototype, 'scale', { get: () => window.__zoom ?? k, configurable: true }); }, scale);
    await o.p.goto(adresse('?titel'));
    await o.p.waitForFunction(() => window.__game?.scene?.isActive('Menu') && window.__hidpi, null, { timeout: 90000 });
    await o.p.waitForTimeout(400);
    const f = await o.p.evaluate(() => window.__hidpi.factor());
    let zoom = f;
    if (scale) { await o.p.evaluate(() => { window.__zoom = 2.5; window.visualViewport.dispatchEvent(new Event('resize')); }); await o.p.waitForTimeout(400); zoom = await o.p.evaluate(() => { const f = window.__hidpi.factor(); window.__zoom = undefined; window.visualViewport.dispatchEvent(new Event('resize')); return f; }); await o.p.waitForTimeout(400); }
    const wieder = await o.p.evaluate(() => window.__hidpi.factor());
    await o.ctx.close();
    return { f, zoom, wieder };
  };
  const voll = await miss(0), klein = await miss(0.4223);
  check(voll.f === 2 && klein.f === 1.5, 'Verkleinert angezeigt (895 Punkte auf 378): anderthalbfach statt doppelt fein', { voll, klein });
  check(klein.wieder === klein.f, 'Nach dem Hineinzoomen ist es wieder wie vorher', klein);
}
check(errs.length === 0, 'keine Fehlermeldungen', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}\n- ${fails.join('\n- ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
