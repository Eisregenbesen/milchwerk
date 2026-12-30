// Flüssigere Stadtkarte (seit 0.99.14), im Browser: Die Karte spart Arbeit, zeigt aber dasselbe Bild.
//   node tests/tempo_karte.mjs [port|land]     (URL= für einen anderen Build)
// 1. Grobe Bodenkacheln unter fertigen feinen oder außerhalb des Bilds sind aus. Das angehaltene Bild ist dasselbe wie mit allen groben
//    Kacheln: an fünf Orten, im Herbst, mit den Boden-Looks 1 und 2, mitten im Wechsel der Jahreszeit und nach einem Kontextverlust.
// 2. Feine Kacheln bleiben als Vorrat geladen: Hin- und Zurückschieben lädt nichts neu. Nach einem Wechsel liegt nichts Altes im Vorrat.
// 3. Unter dem Finger laufen Schilder und Bilder einmal je Bild. Die Welt folgt sofort, und beim Loslassen steht alles am Platz.
// 4. Ein zweiter Aufbau der Marken ohne Änderung malt keinen Text neu, und die Bänder im Weitblick sehen danach gleich aus.
// 5. Schneeflocken und Blätter haben wenige Ecken und liegen höchstens 0,02 Punkte neben dem runden Rand. Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { grafikUrl } from './grafik.mjs';
import { readFileSync } from 'fs';
const [fmt = 'port'] = process.argv.slice(2);
const [VW, VH] = fmt === 'port' ? [360, 780] : [780, 360];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const UA = 'Mozilla/5.0 (Linux; Android 16; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, userAgent: UA, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const errs = []; p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 500)); });
const cdp = await ctx.newCDPSession(p);
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });

const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'], notes: [], cards: [], handover: 99 };
const city = { goals: Array.from({ length: 7 }, (_, i) => i < 2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus', 'wachhaus'],
  made: { kuhweide: 6, schreinerei: 3 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {}, wishes: [], wishId: 901 };
const ids = {}; for (const m of readFileSync('/home/user/milchwerk/src/config.ts', 'utf8').matchAll(/\{ id: '(\w+)'[^\n]*market: '(\w+)'/g)) (ids[m[2]] ||= []).push(m[1]);
const stock = Object.fromEntries((ids.gross || []).map((id, i) => [id, [[2, 4, 6], [3, 7], [5, 6, 8, 9], [4], [1, 5, 9]][i % 5]]));
const shops = {}; for (const id of ['hof', 'dorf', 'markt', 'bio']) shops[id] = shop({ taler: 3000 });
const save = { v: 3, mode: 'gross', shops, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, wishSeen: true, hubSeen: true, heuteSeen: true, schoenSeen: true, music: 0, sound: 0, lang: 'de', lastAt: Date.now(), story: STORY,
  ...shop({ stars: 12, seen: 13, day: 20, taler: 5000, level: 6, xp: 2000, upgrades: { regal: 1, h_leitung: 1, s_milch: 1, s_getraenke: 1, s_kuehl: 1 }, stock }), city };
// Gemessen und verglichen wird der Weg über WebGL. Ohne echte Grafikkarte nähme das Spiel seit 0.99.27 sonst Canvas.
const URL0 = grafikUrl(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html');
// Ein Tag ohne Fest, damit zur Jahreszeit etwas vom Himmel fällt und kein Festbild die Karte verdeckt.
await p.addInitScript(([s, t]) => {
  const D = Date, off = new D(t).getTime() - D.now();
  window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } };
  // Der Stand ist von eben (nach der verstellten Uhr): Sonst käme das Blatt „Während du weg warst“ und finge die Finger ab.
  const stand = JSON.parse(s); stand.lastAt = stand.tillAt = Date.now();
  localStorage.setItem('milchwerk-save-v2', JSON.stringify(stand));
}, [JSON.stringify(save), '2027-05-12T14:20:00']);
await p.goto(URL0);
const M = `window.__game.scene.getScene('Map')`;
const fertig = `(() => { const m = ${M}; return !!m && m.sys.settings.status === 5 && !!m.boden && m.boden.aufgebaut && m.bilder.aufgebaut; })()`;
await p.waitForFunction(fertig, null, { timeout: 180000 });
/** Schließt Blätter und Festbilder und wartet, bis nichts mehr über der Karte liegt, das einen Finger abfängt. */
const frei = async () => {
  for (let i = 0; i < 20; i++) {
    const zu = await p.evaluate(`(() => { const m = ${M}; if (m.festBox) m.endFest(); if (m.card) m.closeCard(false); return !m.card && !m.festBox && !m.busy && !m.children.list.some((o) => o.type === 'Rectangle' && o.input && o.input.enabled && o.visible && o.depth >= 100); })()`);
    await p.evaluate(() => new Promise((ok) => window.__game.events.once('postrender', ok)));
    if (zu && i > 1) return true;
  }
  return false;
};
await frei();

// Werkzeug in der Seite: Bild malen und lesen, Bilder vergleichen, auf Bilder warten.
await p.evaluate(() => {
  const g = window.__game, r = g.renderer, gl = r.gl, m = g.scene.getScene('Map');
  const T = window.__T = {};
  T.male = () => { r.preRender(); g.events.emit('prerender', r, 0, 0); g.scene.render(r); r.postRender(); g.events.emit('postrender', r, 0, 0); const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  // Zählt Bildpunkte, die um mehr als 2 von 255 abweichen.
  T.diff = (a, c) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - c[i]) > 2) n++; return n; };
  T.bilder = (n) => new Promise((ok) => { const f = () => { if (--n <= 0) { g.events.off('postrender', f); ok(); } }; g.events.on('postrender', f); });
  T.grobAus = () => m.boden.grob.filter((q) => q.bild && !q.bild.visible).length;
  /** Hält an und malt zweimal: so wie jetzt und mit allen groben Kacheln. Gibt die Zahl abweichender Werte und die ausgeblendeten Kacheln. */
  T.gleich = () => {
    g.loop.sleep();
    try {
      m.schritt(); const neu = T.male(), aus = T.grobAus();
      m.boden.grobImmer = true; m.schritt(); const alt = T.male(), immer = T.grobAus();
      m.boden.grobImmer = false; m.schritt();
      return { aus, immer, abweichend: T.diff(alt, neu), ebene: m.boden.stufe };
    } finally { g.loop.wake(); }
  };
  /** Alles da und keine Überblendung mehr unterwegs. */
  T.ruhig = () => m.boden.aufgebaut && m.bilder.aufgebaut && !m.boden.wechsel.size && m.boden.grob.every((q) => !q.alt && q.bild && q.bild.alpha === 1) && [...m.boden.fein].every((q) => !q.alt && (!q.bild || q.bild.alpha === 1));
});
const ruhig = () => p.waitForFunction(() => window.__T.ruhig(), null, { timeout: 60000 }).then(() => p.evaluate(() => window.__T.bilder(2)));
const blick = async (c, r, z) => { await p.evaluate(`(() => { const m = ${M}; m.setView(${c} * 96, ${r} * 96, Math.max(${z}, m.zMin)); })()`); await p.evaluate(() => window.__T.bilder(2)); await ruhig(); };

// ---------- 1. Grobe Kacheln aus, Bild gleich ----------
const ORTE = [[30, 30, 0.62], [45, 20, 1.0], [3, 60, 0.7], [20, 40, 0.5], [33, 33, 2.2]];
const orte = async (name, mindestens = 10) => {
  const out = [];
  for (const [c, r, z] of ORTE) { await blick(c, r, z); out.push(await p.evaluate(() => window.__T.gleich())); }
  check(out.every((o) => o.abweichend === 0 && o.immer === 0), `${name}: Das Bild ist an fünf Orten dasselbe wie mit allen groben Kacheln`, out.map((o) => o.abweichend));
  check(out.every((o) => o.ebene > 0 && o.aus >= mindestens), `${name}: Die meisten groben Kacheln sind ausgeblendet`, out.map((o) => o.aus));
};
await orte('Am Anfang');
const setze = (jahr, look) => p.evaluate(([jahr, look]) => { const m = window.__game.scene.getScene('Map'); m.boden.setze({ ...m.boden.stand, jahr, look }); }, [jahr, look]);
// Mitten im Wechsel der Jahreszeit: Solange feine Kacheln neu laden und überblenden, müssen die groben darunter mitzeichnen.
await blick(30, 30, 1.0);
await setze('herbst', 1);
const mitten = [];
for (let i = 0; i < 12; i++) {
  mitten.push(await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); const o = window.__T.gleich(); o.unterwegs = !window.__T.ruhig(); return o; }));
  if (!mitten[i].unterwegs && i > 2) break;
  await p.evaluate(() => window.__T.bilder(1));
}
check(mitten.every((o) => o.abweichend === 0), 'Mitten im Wechsel zum Herbst bleibt das Bild dasselbe', mitten.map((o) => `${o.aus}${o.unterwegs ? '*' : ''}`).join(' '));
check(mitten.some((o) => o.unterwegs), 'Der Wechsel wurde unterwegs erwischt (sonst prüft der Schritt nichts)', mitten.length);
await ruhig();
await orte('Herbst mit Look 1');
await setze('winter', 2);
await ruhig();
await orte('Winter mit Look 2');
// Kontextverlust: Das Handy vergisst alle Bilder. Danach liegen neue Kacheln da, und die Auswahl stimmt wieder.
await blick(30, 30, 1.0);
await p.evaluate(async () => { const e = window.__game.renderer.gl.getExtension('WEBGL_lose_context'); e.loseContext(); await new Promise((r) => setTimeout(r, 300)); e.restoreContext(); });
await p.waitForFunction(() => !window.__game.renderer.contextLost, null, { timeout: 30000 });
await p.evaluate(() => window.__T.bilder(3));
await ruhig();
await orte('Nach Kontextverlust');

// ---------- 2. Vorrat an feinen Kacheln ----------
await blick(30, 30, 1.0);
const vorrat = await p.evaluate(async () => {
  const T = window.__T, m = window.__game.scene.getScene('Map'), bo = m.boden;
  const da = [...bo.fein].filter((q) => q.zuletzt === bo.takt && q.bild);
  // Knapp neben dem Bild liegt eine Reserve, die geladen, aber nicht gezeichnet ist. Danach muss jede Kachel wieder so stehen wie vorher.
  const bilder = new Map(da.map((q) => [q, q.bild])), an = new Map(da.map((q) => [q, q.bild.visible]));
  const x = m.view.x, y = m.view.y, z = m.view.z, breit = window.__game.scale.width / z;
  let bestellt = 0; const lade = bo.lade; bo.lade = function (q) { const vor = !!q.stopp; lade.call(this, q); if (!vor && q.stopp && bilder.has(q)) bestellt++; };
  // Am Kartenrand federt der Blick zurück und nimmt dabei auch die Höhe mit: Darum beide Achsen zurückstellen.
  const hin = (dx) => { m.view.x = x + dx; m.view.y = y; m.apply(); return T.bilder(2); };
  await hin(breit * 0.9);
  const weg = da.filter((q) => q.zuletzt !== bo.takt);
  const unsichtbar = weg.every((q) => q.bild && !q.bild.visible);
  await hin(0);
  delete bo.lade;
  const sichtbar = [...bo.fein].filter((q) => q.zuletzt === bo.takt).length;
  return { vorher: da.length, ausDemBlick: weg.length, unsichtbar, nochDa: weg.filter((q) => q.bild === bilder.get(q) && q.bild.visible === an.get(q) && q.bild.alpha === 1).length, gezeigt: weg.filter((q) => an.get(q)).length, bestellt, sichtbar, geladen: bo.fein.size };
});
check(vorrat.ausDemBlick >= 3 && vorrat.unsichtbar, 'Kacheln, die aus dem Blick rutschen, bleiben unsichtbar geladen', vorrat);
check(vorrat.nochDa === vorrat.ausDemBlick && vorrat.gezeigt >= 3 && vorrat.bestellt === 0, 'Zurückgeschoben sind dieselben Bilder sofort wieder da, nichts wird neu bestellt', vorrat);
check(vorrat.sichtbar <= 17 && vorrat.geladen <= 17 + 14, 'Sichtbar sind höchstens 17 feine Kacheln, geladen höchstens 14 mehr', vorrat);
// Weit schieben füllt den Vorrat, er wächst aber nie über die Grenze.
const voll = await p.evaluate(async () => { const T = window.__T, m = window.__game.scene.getScene('Map'), bo = m.boden; let max = 0; for (let i = 0; i < 40; i++) { m.view.x += (i < 20 ? 60 : -60) / m.view.z; m.view.y += (i % 10 < 5 ? 50 : -50) / m.view.z; m.apply(); await T.bilder(1); max = Math.max(max, bo.fein.size); } return max; });
check(voll <= 17 + 14, 'Auch nach weitem Schieben bleiben höchstens 31 feine Kacheln geladen', voll);
await ruhig();
// Nach einem Wechsel der Jahreszeit darf im Vorrat nichts mit altem Stand liegen.
await setze('sommer', 0);
const altes = await p.evaluate(() => { const bo = window.__game.scene.getScene('Map').boden; return [...bo.fein].filter((q) => q.zuletzt !== bo.takt && q.bild).length; });
check(altes === 0, 'Nach dem Wechsel der Jahreszeit ist der unsichtbare Vorrat geleert', altes);
await ruhig();
check((await p.evaluate(() => window.__T.gleich())).abweichend === 0, 'Im Sommer mit Look 0 ist das Bild wieder dasselbe');
// Der Spieler schiebt weg, bevor die neuen Kacheln geliefert sind: Was noch den alten Stand zeigt, darf nicht in den Vorrat.
// Sonst stünde es beim Zurückschieben wieder da, über dem Boden, der längst gewechselt hat.
const liegen = await p.evaluate(() => {
  const m = window.__game.scene.getScene('Map'), bo = m.boden;
  const x = m.view.x, y = m.view.y, breit = window.__game.scale.width / m.view.z;
  const alt = (da) => [...bo.fein].filter((q) => (q.zuletzt === bo.takt) === da && q.bild && q.ist !== q.soll).length;
  bo.setze({ ...bo.stand, jahr: 'herbst' });
  const offen = alt(true);
  m.view.x = x + breit * 1.1; m.view.y = y; m.apply();
  const imVorrat = alt(false);
  // Was am Rand in beiden Blicken liegt, war nie weg und darf seinen alten Stand noch zeigen, bis es an der Reihe ist.
  const blieb = new Set([...bo.fein].filter((q) => q.zuletzt === bo.takt));
  m.view.x = x; m.view.y = y; m.apply();
  return { offen, imVorrat, wiederDa: [...bo.fein].filter((q) => q.zuletzt === bo.takt && !blieb.has(q) && q.bild && q.ist !== q.soll).length };
});
check(liegen.offen >= 3, 'Gleich nach dem Wechsel zeigen die feinen Kacheln noch den alten Stand (sonst prüft der Schritt nichts)', liegen);
check(liegen.imVorrat === 0 && liegen.wiederDa === 0, 'Weggeschoben vor der Lieferung: Keine Kachel mit altem Stand bleibt im Vorrat oder kommt zurück', liegen);
await ruhig();
check((await p.evaluate(() => window.__T.gleich())).abweichend === 0, 'Danach ist das Bild im Herbst dasselbe wie mit allen groben Kacheln');
await setze('sommer', 0);
await ruhig();

// ---------- 3. Schieben und Zoomen: einmal je Bild ----------
await blick(30, 30, 0.9);
check(await frei(), 'Über der Karte liegt kein Blatt, das die Finger abfängt');
await p.evaluate(() => {
  const g = window.__game, m = g.scene.getScene('Map'), Z = window.__Z = { apply: 0, schritt: 0, bilder: 0, an: false };
  const ap = m.apply, sch = m.bilder.schritt;
  m.apply = function () { if (Z.an) Z.apply++; ap.call(this); };
  m.bilder.schritt = function (a, c) { if (Z.an) Z.schritt++; sch.call(this, a, c); };
  g.events.on('postrender', () => { if (Z.an) Z.bilder++; });
});
const tp = (pts) => pts.map(([x, y], i) => ({ x, y, id: i }));
const mx = VW / 2, my = VH * 0.6;
const zug = async (punkte, ms = 1500) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(punkte(0)) });
  await p.evaluate(() => window.__T.bilder(1));
  await p.evaluate(() => { const Z = window.__Z; Z.apply = Z.schritt = Z.bilder = 0; Z.an = true; });
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(punkte((Date.now() - t0) / 1000)) }); await new Promise((r) => setTimeout(r, 3)); }
  const z = await p.evaluate(() => { const Z = window.__Z; Z.an = false; return { ...Z }; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  return z;
};
const v0 = await p.evaluate(`(() => { const v = ${M}.view; return [v.x, v.y, v.z]; })()`);
const schieben = await zug((t) => [[mx + Math.sin(t * 3) * 60, my + Math.cos(t * 2) * 70]]);
const v1 = await p.evaluate(`(() => { const v = ${M}.view; return [v.x, v.y, v.z]; })()`);
check(schieben.bilder >= 3 && schieben.apply <= schieben.bilder + 1 && schieben.schritt <= schieben.bilder + 1, 'Schieben mit einem Finger: Schilder und Bilder laufen höchstens einmal je Bild', schieben);
check(Math.hypot(v1[0] - v0[0], v1[1] - v0[1]) > 5, 'Die Karte ist dem Finger gefolgt', [v0, v1]);
await p.evaluate(() => window.__T.bilder(2));
const zoomen = await zug((t) => { const d = 50 + 30 * Math.sin(t * 3); return [[mx - d, my - d], [mx + d, my + d]]; });
const v2 = await p.evaluate(`(() => { const v = ${M}.view; return [v.x, v.y, v.z]; })()`);
check(zoomen.bilder >= 3 && zoomen.apply <= zoomen.bilder + 1 && zoomen.schritt <= zoomen.bilder + 1, 'Zoomen mit zwei Fingern: Schilder und Bilder laufen höchstens einmal je Bild', zoomen);
check(Math.abs(v2[2] - v1[2]) > 0.01, 'Die Karte hat gezoomt', [v1[2], v2[2]]);
// Ohne Bild dazwischen: Die Welt folgt sofort (Tippen und das Haus am Finger rechnen damit), und beim Loslassen stehen die Schilder.
await p.waitForFunction(`(() => { const m = ${M}; return m.touches.size === 0 && Math.hypot(m.vel.x, m.vel.y) < 12; })()`, null, { timeout: 20000 });
await blick(30, 30, 0.9);
const sofort = await p.evaluate(() => {
  const g = window.__game, m = g.scene.getScene('Map');
  g.loop.sleep();
  try {
    const lage = () => m.tags.map((t) => [t.box.visible, t.box.x, t.box.y, t.box.alpha].join()).join(';');
    const w0 = m.world.x, vorher = lage();
    const unterFinger = m.karteBei(200, 500);
    m.touches.set(99, { x: 200, y: 500 }); m.gestureMoved = false; m.startGesture(0);
    const t = m.touches.get(99); t.x = 260; t.y = 540; m.moveGesture(16);
    const nachZug = m.karteBei(260, 540);
    const o = { weltSofort: Math.abs(m.world.x - w0 - 60) < 0.01, fingerHaelt: Math.hypot(nachZug.x - unterFinger.x, nachZug.y - unterFinger.y) < 0.01, schilderWarten: lage() === vorher && m.blickNeu === true };
    m.release({ id: 99, x: 260, y: 540, upTime: 600, moveTime: 16, wasCanceled: false }, true);
    const nachLos = lage();
    m.apply();
    o.schilderStehen = nachLos !== vorher && nachLos === lage() && m.blickNeu === false;
    return o;
  } finally { g.loop.wake(); }
});
check(sofort.weltSofort && sofort.fingerHaelt, 'Die Welt folgt dem Finger sofort, der Punkt unter dem Finger bleibt unter dem Finger', sofort);
check(sofort.schilderWarten && sofort.schilderStehen, 'Die Schilder folgen erst im Bild, stehen beim Loslassen aber sofort am Platz', sofort);

// ---------- 4. Marken neu aufbauen malt nichts neu ----------
// Weitblick: Dort stehen die Bänder mit Rand.
await p.evaluate(`(() => { const m = ${M}; m.setView(m.t ? 30 * 96 : 0, 30 * 96, m.zMin); })()`);
await ruhig();
const marken = await p.evaluate(async () => {
  const g = window.__game, m = g.scene.getScene('Map'), gl = g.renderer.gl, T = window.__T;
  await T.bilder(2);
  g.loop.sleep();
  try {
    const texte = () => { const out = new Set(); const walk = (o) => { if (o.list) o.list.forEach(walk); else if (o.type === 'Text') out.add(o); }; m.tags.forEach((t) => walk(t.box)); return out; };
    // Erst alles frisch malen (ohne alte Marken gibt es nichts wiederzuverwenden), dann derselbe Aufbau noch einmal.
    m.tags.forEach((t) => t.box.destroy()); m.tags = [];
    m.buildTags(); m.apply();
    const frisch = T.male(), alt = texte();
    const mitRand = [...alt].filter((t) => t.style.strokeThickness >= 4).length;
    const wer = []; const tex = gl.texImage2D; gl.texImage2D = function (...a) { wer.push((new Error().stack.match(/at (?:Text\.)?(set\w+|label\w*|makeLabel|place|pill)\b/g) ?? []).slice(0, 3).join(' ')); return tex.apply(this, a); };
    m.buildTags(); m.apply();
    delete gl.texImage2D;
    const neu = texte();
    return { texte: neu.size, mitRand, wiederverwendet: [...neu].filter((t) => alt.has(t)).length, randWieder: [...neu].filter((t) => t.style.strokeThickness >= 4 && alt.has(t)).length, uploads: wer.length, wer, abweichend: T.diff(frisch, T.male()) };
  } finally { g.loop.wake(); }
});
check(marken.mitRand >= 2, 'Im Weitblick stehen Bänder mit Rand', marken);
check(marken.randWieder === marken.mitRand, 'Ein zweiter Aufbau der Marken verwendet jeden Text mit Rand wieder', marken);
check(marken.uploads <= 3, 'Ein zweiter Aufbau der Marken ohne Änderung malt (fast) keinen Text neu', marken);
check(marken.abweichend === 0, 'Die Marken sehen nach dem zweiten Aufbau genauso aus', marken.abweichend);

// ---------- 5. Flocken und Blätter mit wenigen Ecken ----------
for (const jahr of ['winter', 'herbst']) {
  const fl = await p.evaluate((jahr) => {
    const m = window.__game.scene.getScene('Map'), alt = m.season;
    m.season = jahr; m.seasonLook();
    const out = m.seasonBits.map((b) => {
      const n = b.pathData.length / 2 - 1;
      // Größter Abstand der geraden Strecken vom runden Rand: Halbachse mal (1 − cos(π / Ecken)).
      const r = b.type === 'Arc' ? b.radius : Math.max(b.width, b.height) / 2, ecken = b.type === 'Arc' ? Math.round(1 / b.iterations) : b.smoothness;
      return { art: b.type, n, daneben: r * (1 - Math.cos(Math.PI / ecken)) };
    });
    m.season = alt; m.seasonLook();
    return { zahl: out.length, art: out[0]?.art, ecken: [Math.min(...out.map((o) => o.n)), Math.max(...out.map((o) => o.n))], daneben: Math.max(...out.map((o) => o.daneben)) };
  }, jahr);
  check(fl.zahl >= 10 && fl.ecken[1] <= 40 && fl.ecken[0] >= 16, `${jahr}: Was vom Himmel fällt, hat nur noch wenige Ecken`, fl);
  check(fl.daneben <= 0.02, `${jahr}: Der Rand liegt höchstens 0,02 Punkte neben dem runden`, fl.daneben);
}

await b.close();
console.log('errors', errs);
console.log(fails.length || errs.length ? `FEHLER: ${fails.join(' · ')}` : 'ALLES OK');
