// Hänger beim Tippen in Laden, Sahne-Laden und Aufräum-Rätsel (seit 0.99.14), im Browser: `grundBild` und `grundFrei` in `src/ui.ts`.
//   node tests/tempo_laden.mjs <port|land>     (URL= für einen anderen Build)
// Der bildgroße Hintergrund bleibt über Reiter, Kauf und Merken stehen, und nur kleine Ausschnitte gehen neu an die Grafikkarte.
// 1. Nach jedem Tipp ist das Bild (Leinwand, Grafikkarte, Bildschirm) Punkt für Punkt dasselbe wie ein ganz neu gemaltes.
// 2. Neuer Look, gedrehtes Gerät und die Feier am Abend bekommen ein neues Bild, kein altes.
// 3. Nach dem Verlassen ist der Speicher frei, beim Wiederkommen ist das Bild wieder da. In den Wänden steht keine Schrift (Deutsch gegen Englisch).
// 4. Im Look von früher (`?look=alt`) wird nichts behalten: Dort geht alles wie bisher.
// Endet mit „ALLES OK“.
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
await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });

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
const save = { v: 3, mode: 'gross', shops, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: 'de', story: STORY,
  ...shop({ stars: 12, seen: 13, day: 20, taler: 5000, level: 6, xp: 2000, upgrades: { regal: 1, h_leitung: 1, s_milch: 1, s_getraenke: 1, s_kuehl: 1 }, stock }), city };
// Gemessen und verglichen wird der Weg über WebGL. Ohne echte Grafikkarte nähme das Spiel seit 0.99.27 sonst Canvas.
const adresse = (frage = '') => grafikUrl((process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html') + frage);

// Was die Seite zum Prüfen braucht: Bildpunkte der Leinwand, der Grafikkarte und des Bildschirms (nur die Hintergründe), und was hochgeladen wird.
const werkzeug = () => {
  const g = window.__game;
  const T = window.__t = { starts: 0, hoch: [], merk: {}, horcht: new Set() };
  const ort = T.ort = () => g.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor');
  T.daten = (key) => { const c = g.textures.get(key).getSourceImage(); const q = document.createElement('canvas'); q.width = c.width; q.height = c.height; const k = q.getContext('2d', { willReadFrequently: true }); k.drawImage(c, 0, 0); return k.getImageData(0, 0, c.width, c.height).data; };
  T.karte = (key) => { const gl = g.renderer.gl; const t = g.textures.get(key).source[0].glTexture; const alt = gl.getParameter(gl.FRAMEBUFFER_BINDING); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.webGLTexture, 0); const d = new Uint8Array(t.width * t.height * 4); gl.readPixels(0, 0, t.width, t.height, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, alt); gl.deleteFramebuffer(fb); return d; };
  // Das stehende Bild dieses Orts, in dem nur die Hintergründe zu sehen sind: So zählt auch, wo und wie groß sie liegen.
  T.schirm = (keys) => { const weg = []; const tu = (o) => { if (o.list) { o.list.forEach(tu); return; } if (o.visible && !keys.includes(o.texture?.key)) { o.visible = false; weg.push(o); } }; ort().children.list.forEach(tu);
    g.loop.sleep(); const r = g.renderer; r.preRender(); ort().sys.render(r); r.postRender(); const f = window.__hidpi.factor(); const q = document.createElement('canvas'); q.width = Math.round(g.canvas.width * f); q.height = Math.round(g.canvas.height * f); const k = q.getContext('2d', { willReadFrequently: true }); k.drawImage(g.canvas, 0, 0); const d = k.getImageData(0, 0, q.width, q.height).data; weg.forEach((o) => { o.visible = true; }); g.loop.wake(); return d; };
  T.nimm = (name, keys) => { const da = keys.filter((k) => g.textures.exists(k)); T.merk[name] = { keys: da, daten: da.map(T.daten), karte: da.map(T.karte), schirm: T.schirm(keys) }; return da; };
  const anders = (a, b) => { if (a.length !== b.length) return -1; let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
  T.vergleich = (x, y) => { const a = T.merk[x], c = T.merk[y]; if (a.keys.join() !== c.keys.join()) return { keys: [a.keys, c.keys] }; return { leinwand: a.daten.map((d, i) => anders(d, c.daten[i])), karte: a.karte.map((d, i) => anders(d, c.karte[i])), schirm: anders(a.schirm, c.schirm), bunt: new Set(new Uint32Array(a.schirm.buffer).filter((_, i) => i % 97 === 0)).size }; };
  // Jeder Neustart eines Orts zählt, auch der desselben.
  T.horch = () => { const s = ort(); if (T.horcht.has(s)) return; T.horcht.add(s); s.events.on('shutdown', () => { T.starts++; }); };
  const gl = g.renderer.gl;
  for (const k of ['texImage2D', 'texSubImage2D']) { const f = gl[k]; gl[k] = function (...a) { const i = a[a.length - 1]; T.hoch.push([k, i?.width ?? a[3], i?.height ?? a[4]]); return f.apply(this, a); }; }
  T.flaeche = (key) => { const t = g.textures.get(key).source[0]; return t.width * t.height; };
};
const lade = async (lang, frage = '') => {
  await p.goto(adresse(frage));
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, { ...save, lang, laden: { on: {}, owned: ['gross_backstein', 'gross_hafen'] } });
  await p.reload();
  await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 60000 });
  // Feiner als ein Spielpunkt, wie am Handy: Dann liegen die Ausschnitte nicht von selbst auf ganzen Bildpunkten.
  await p.evaluate(() => window.__hidpi.set(1.5));
  await p.evaluate(werkzeug);
};
const ev = (code) => p.evaluate((code) => (0, eval)('(function(S, T){' + code + '})')(window.__t.ort(), window.__t), code);
const bilder = () => p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
/** Wartet, bis der Ort `key` nach mindestens einem (Neu-)Start wieder läuft und zwei Bilder gezeichnet sind. */
const laeuft = async (key, seit) => {
  await p.waitForFunction(([k, n]) => { const s = window.__t.ort(); return window.__t.starts > n && s && s.scene.key === k && s.sys.settings.status === 5; }, [key, seit], { timeout: 30000 });
  // Die Blende beim Hereinkommen liegt über allem: Verglichen wird erst danach.
  await p.waitForFunction(() => !window.__t.ort().cameras.main.fadeEffect.isRunning, null, { timeout: 5000 });
  await ev('T.horch()'); await bilder();
};
const starts = () => ev('return T.starts');
/** Führt `code` aus und wartet auf den Neustart. Gibt zurück, was dabei an die Grafikkarte ging. */
const tu = async (key, code) => { const n = await starts(); await ev('T.hoch.length = 0;' + code); await laeuft(key, n); return ev('return T.hoch.slice()'); };
const geh = async (key, data) => { const n = await starts(); await ev(`T.horch(); S.scene.start('${key}', ${JSON.stringify(data)})`); await laeuft(key, n); };
/** Tippt auf einen Platz aus `spots`. Gibt zurück, ob der Ort danach neu gestartet ist, und was hochgeladen wurde. */
const tipp = async (spot) => {
  const n = await starts();
  const q = await ev(`T.hoch.length = 0; const q = S.spots['${spot}']; if (!q) return null; const c = S.game.canvas.getBoundingClientRect(); return { x: c.left + q.x * c.width / S.scale.width, y: c.top + q.y * c.height / S.scale.height }`);
  if (!q) return null;
  await p.mouse.click(q.x, q.y);
  const neu = await p.waitForFunction((n) => window.__t.starts > n && window.__t.ort()?.sys.settings.status === 5, n, { timeout: 1500 }).then(() => true, () => false);
  if (neu) { await ev('T.horch()'); await bilder(); }
  return neu ? ev('return T.hoch.slice()') : null;
};
const NEU = { Shop: 'S.scene.restart(S.stats)', Sahne: 'S.scene.restart({ quiet: true, tab: S.tab })', Raetsel: 'S.scene.restart({ ...S.d, quiet: true })' };
/**
 * Das Bild, wie es jetzt ist, gegen ein ganz neu gemaltes: Die Hintergründe werden weggeworfen und der Ort im selben Zustand neu gestartet.
 * `kette`: mehrere Tipps hintereinander ohne Neumalen dazwischen.
 */
const pruefe = async (was, key, keys) => {
  await ev(`T.nimm('a', ${JSON.stringify(keys)})`);
  await tu(key, `for (const k of ${JSON.stringify(keys)}) if (S.textures.exists(k)) S.textures.remove(k); ${NEU[key]}`);
  await ev(`T.nimm('b', ${JSON.stringify(keys)})`);
  const r = await ev(`return T.vergleich('a', 'b')`);
  const gleich = !r.keys && r.schirm === 0 && r.bunt > 20 && r.leinwand.every((n) => n === 0) && r.karte.every((n) => n === 0);
  check(gleich, `${was}: dasselbe Bild wie neu gemalt`, r);
};
/** Der größte Upload und die Summe der Ausschnitte, als Anteil am bildgroßen Hintergrund. */
const anteil = async (hoch, key) => { const f = await ev(`return T.flaeche('${key}')`); const voll = Math.max(0, ...hoch.filter((h) => h[0] === 'texImage2D').map((h) => h[1] * h[2])) / f; const teil = hoch.filter((h) => h[0] === 'texSubImage2D').reduce((a, h) => a + h[1] * h[2], 0) / f; return { voll: +voll.toFixed(2), teil: +teil.toFixed(2) }; };
const merke = (key) => ev(`T.alt = S.textures.get('${key}')`);
const blieb = (key) => ev(`return S.textures.exists('${key}') && T.alt === S.textures.get('${key}')`);

await lade('de');
await ev('T.horch()');

// ---------- Laden ----------
const SHOP = ['bg_shop'];
await geh('Shop', { visit: true });
check(await ev(`return S.textures.exists('bg_shop') && S.textures.get('bg_shop').source[0].width === Math.ceil(S.scale.width * 1.5)`), 'Laden: der Hintergrund aus gebackenen Teilen ist da (3D-Look), anderthalbfach fein');
await ev(`T.nimm('start', ['bg_shop'])`);
await merke('bg_shop');
const reiter = (await ev(`return Object.keys(S.spots).filter((k) => k.startsWith('tab:'))`)).map((k) => k.slice(4));
check(reiter.length >= 4, 'Laden: Reiter gefunden', reiter.join());
// Eine Runde durch alle Reiter ohne Neumalen dazwischen, am Ende wieder vorn.
for (const t of [...reiter.slice(1), reiter[0]]) {
  const hoch = await tipp('tab:' + t);
  const a = hoch ? await anteil(hoch, 'bg_shop') : null;
  check(!!hoch && await blieb('bg_shop') && a.voll < 0.6 && a.teil < 0.3, `Laden, Reiter ${t}: der Hintergrund bleibt, nur Ausschnitte gehen neu hoch`, a ?? 'kein Neustart');
}
await ev(`T.nimm('rund', ['bg_shop'])`);
const rund = await ev(`return T.vergleich('start', 'rund')`);
check(rund.schirm === 0 && rund.leinwand[0] === 0 && rund.karte[0] === 0, 'Laden: nach einer Runde durch alle Reiter dasselbe Bild wie am Anfang', rund);
for (const t of reiter.slice(1)) { await tipp('tab:' + t); await pruefe(`Laden, Reiter ${t}`, 'Shop', SHOP); }
// Kauf
await tipp('tab:' + reiter[0]);
await merke('bg_shop');
let hoch = await tipp('kauf');
check(!!hoch && await blieb('bg_shop'), 'Laden, Kauf: der Hintergrund bleibt', hoch ? await anteil(hoch, 'bg_shop') : 'kein Neustart');
await pruefe('Laden, Kauf', 'Shop', SHOP);
// Merken: eine Sache suchen, für die das Geld nicht reicht.
let merkbar = '';
for (const k of await ev(`return Object.keys(S.spots).filter((k) => /^[uh]:/.test(k))`)) { await tipp(k); if (await ev(`return !!S.spots.merken`)) { merkbar = k; break; } }
if (!merkbar) { for (let i = 0; i < 12 && !(await ev(`return !!S.spots.merken`)); i++) if (!(await tipp('kauf'))) break; merkbar = (await ev(`return !!S.spots.merken`)) ? 'nach Käufen' : ''; }
await merke('bg_shop');
hoch = merkbar ? await tipp('merken') : null;
check(!!hoch && await blieb('bg_shop'), 'Laden, Merken: der Hintergrund bleibt', hoch ? { sache: merkbar, ...(await anteil(hoch, 'bg_shop')) } : 'nichts zum Merken gefunden');
await pruefe('Laden, Merken', 'Shop', SHOP);
// Look wechseln: Die Wand ist eine andere, also ein neues Bild.
if (reiter.includes('einrichten')) {
  await tipp('tab:einrichten');
  let gewechselt = 0;
  for (const k of [...(await ev(`return Object.keys(S.spots).filter((k) => k.startsWith('ev:') && k !== 'ev:gewohnt')`)), 'ev:gewohnt']) {
    await ev(`T.nimm('vor', ['bg_shop'])`); await merke('bg_shop');
    await tipp(k);
    if (!(await tipp('kauf'))) continue;
    gewechselt++;
    await ev(`T.nimm('nach', ['bg_shop'])`);
    const v = await ev(`return T.vergleich('vor', 'nach')`);
    check(!(await blieb('bg_shop')) && v.leinwand[0] > 1000, `Laden, Look ${k}: neue Wand, neues Bild`, { anders: v.leinwand[0] });
    await pruefe(`Laden, Look ${k}`, 'Shop', SHOP);
  }
  check(gewechselt >= 2, 'Laden: Look gewechselt und zurück', gewechselt);
} else check(false, 'Laden: Reiter „Einrichten“ fehlt');
// Drehen
const dreh = async (w, h, key, keys, was) => {
  await merke(keys[0]); const n = await starts();
  await p.setViewportSize({ width: w, height: h });
  await laeuft(key, n);
  check(!(await blieb(keys[0])), `${was}: gedreht gibt es ein neues Bild`);
  await pruefe(`${was}, gedreht`, key, keys);
};
await dreh(VH, VW, 'Shop', SHOP, 'Laden');
hoch = await tipp('tab:' + reiter[0]);
check(!!hoch, 'Laden, gedreht: Reiter gehen', hoch ? await anteil(hoch, 'bg_shop') : '');
await pruefe('Laden, gedreht, Reiter', 'Shop', SHOP);
await dreh(VW, VH, 'Shop', SHOP, 'Laden zurück');
// Der Browser verliert seine Grafik (Handy im Hintergrund, wenig Speicher): Danach sind auch die Leinwände leer. Der nächste Tipp malt alles neu.
await merke('bg_shop');
await ev(`T.nimm('ganz', ['bg_shop']); const c = S.textures.get('bg_shop').getSourceImage(); c.getContext('2d').clearRect(0, 0, c.width, c.height); S.game.renderer.emit('losewebgl', S.game.renderer); S.game.renderer.emit('restorewebgl', S.game.renderer)`);
await bilder();
await tipp('tab:' + reiter[1]); await tipp('tab:' + reiter[0]);
await ev(`T.nimm('wieder', ['bg_shop'])`);
const wieder = await ev(`return T.vergleich('ganz', 'wieder')`);
check(!(await blieb('bg_shop')) && !wieder.keys && wieder.leinwand[0] === 0 && wieder.karte[0] === 0, 'Laden nach dem Verlust der Grafik: ein Tipp, und das Bild ist wieder ganz', wieder);
// Verlassen und wiederkommen
const stats = await ev('return JSON.parse(JSON.stringify(S.stats))');
await ev(`T.beimGehen = null; S.events.once('shutdown', () => { T.beimGehen = window.__game.textures.exists('bg_shop'); })`);
await geh('Menu');
check(await ev('return T.beimGehen === false'), 'Laden verlassen: der Hintergrund ist schon weg, bevor sich der nächste Ort aufbaut');
check(await ev(`return !S.textures.exists('bg_shop') && !S.textures.exists('laden_bretter')`), 'Laden verlassen: der Speicher ist frei');
await geh('Shop', { visit: true });
await pruefe('Laden, wiedergekommen', 'Shop', SHOP);
// Genau in dem Augenblick gedreht, in dem der nächste Ort schon bestellt ist: Nur der kommt, nicht der Laden dazu. (Bis 0.99.13 lagen beide übereinander.)
{
  const n = await starts();
  await ev(`S.game.loop.sleep(); S.scene.start('Menu')`);
  await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(400);
  await ev('S.game.loop.wake()'); await laeuft('Menu', n);
  const da = await ev(`return S.game.scene.getScenes(true).map((x) => x.scene.key).filter((k) => k !== 'Cursor')`);
  check(da.join() === 'Menu', 'Beim Verlassen gedreht: Es gibt nur einen Ort', da);
  check(await ev(`return (S.scale.width > S.scale.height) === (innerWidth > innerHeight)`), 'Beim Verlassen gedreht: Der neue Ort hat gleich das neue Format');
  await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(600);
}
// Feierabend: erst die Feier (frisch), dann ein Tipp mitten hinein, dann nach der Feier.
await geh('Shop', { ...stats, visit: false, stars: 3, earned: 420, served: 14, made: 3, total: 15 });
check(await ev(`return !!S.feier`), 'Laden am Abend: Die Feier läuft');
await merke('bg_shop');
hoch = await tu('Shop', `S.tab = '${reiter[2]}'; S.wahl = ''; S.scene.restart(S.stats)`);
check(await blieb('bg_shop'), 'Laden am Abend, Tipp in die Feier: der Hintergrund bleibt', await anteil(hoch, 'bg_shop'));
await pruefe('Laden am Abend, nach dem Tipp', 'Shop', SHOP);
await ev(`S.feier?.ueberspringen?.()`); await bilder();
await tipp('tab:' + reiter[0]);
await pruefe('Laden am Abend, nach der Feier', 'Shop', SHOP);

// ---------- Sahne-Laden ----------
const SAHNE = ['bg_sahne3d', 'bg_sahne'];
await geh('Sahne');
check(await ev(`return !S.textures.exists('bg_shop') && S.textures.exists('bg_sahne3d')`), 'Sahne-Laden: Wand da, der Laden ist weggeräumt');
await merke('bg_sahne3d');
for (const t of ['fein', 'vorteile']) {
  hoch = await tipp('tab:' + t);
  const a = hoch ? await anteil(hoch, 'bg_sahne3d') : null;
  check(!!hoch && await blieb('bg_sahne3d') && a.voll < 0.6, `Sahne-Laden, Reiter ${t}: die Wand bleibt und geht nicht neu hoch`, a ?? 'kein Neustart');
  await pruefe(`Sahne-Laden, Reiter ${t}`, 'Sahne', SAHNE);
  await merke('bg_sahne3d');
}
let gekauft = '';
for (const k of await ev(`return Object.keys(S.spots).filter((k) => !/^tab:|sahnetorte|spielen/.test(k))`)) { await merke('bg_sahne3d'); if (await tipp(k)) { gekauft = k; break; } }
check(!!gekauft && await blieb('bg_sahne3d'), 'Sahne-Laden, Kauf: die Wand bleibt', gekauft);
await pruefe('Sahne-Laden, Kauf', 'Sahne', SAHNE);
await dreh(VH, VW, 'Sahne', SAHNE, 'Sahne-Laden');
await dreh(VW, VH, 'Sahne', SAHNE, 'Sahne-Laden zurück');
await geh('Menu');
check(await ev(`return !S.textures.exists('bg_sahne3d') && !S.textures.exists('bg_sahne')`), 'Sahne-Laden verlassen: der Speicher ist frei');

// ---------- Aufräum-Rätsel ----------
const RAETSEL = ['raetsel_grund'];
await geh('Raetsel', {});
check(await ev(`return S.textures.exists('raetsel_grund')`), 'Rätsel: Hintergrund da');
for (const seite of [1, 0]) {
  await ev(`T.nimm('vor', ['raetsel_grund'])`); await merke('raetsel_grund');
  const m = await ev('return S.markt');
  await tu('Raetsel', `S.scene.restart({ seite: ${seite}, quiet: true })`);
  // Jedes Regal zeigt einen anderen Laden: Bleibt das Bild stehen, muss es auch derselbe Laden sein.
  check((await blieb('raetsel_grund')) === (m === await ev('return S.markt')), `Rätsel, Regal ${seite + 1}: das Bild bleibt genau dann, wenn der Laden derselbe ist`, await ev('return S.markt'));
  await pruefe(`Rätsel, Regal ${seite + 1}`, 'Raetsel', RAETSEL);
}
await geh('Raetsel', { nr: 1 });
await pruefe('Rätsel, Kiste 1', 'Raetsel', RAETSEL);
await merke('raetsel_grund');
hoch = await tu('Raetsel', `S.scene.restart({ nr: 1, quiet: true })`);
const ar = await anteil(hoch, 'raetsel_grund');
check(await blieb('raetsel_grund') && ar.voll < 0.6, 'Rätsel, dieselbe Kiste von vorn: das Bild bleibt und geht nicht neu hoch', ar);
await pruefe('Rätsel, Kiste 1 von vorn', 'Raetsel', RAETSEL);
for (const nr of [2, 5]) { await geh('Raetsel', { nr }); await pruefe(`Rätsel, Kiste ${nr}`, 'Raetsel', RAETSEL); }
await geh('Raetsel', { seite: 0 });
await pruefe('Rätsel, zurück im Regal', 'Raetsel', RAETSEL);
await dreh(VH, VW, 'Raetsel', RAETSEL, 'Rätsel');
await dreh(VW, VH, 'Raetsel', RAETSEL, 'Rätsel zurück');
await geh('Menu');
check(await ev(`return !S.textures.exists('raetsel_grund')`), 'Rätsel verlassen: der Speicher ist frei');

// ---------- Der Look von früher (`?look=alt`): Dort malt der Stift alles, behalten wird nichts ----------
await lade('de', '?look=alt'); await ev('T.horch()');
await geh('Shop', { visit: true });
check(await ev(`return S.textures.exists('bg_shop') && S.textures.get('bg_shop').source[0].width === S.scale.width`), 'Alter Look, Laden: Hintergrund in Spielpunkten');
for (const t of [reiter[2], reiter[0]]) { hoch = await tipp('tab:' + t); check(!!hoch, `Alter Look, Laden: Reiter ${t} geht`); await pruefe(`Alter Look, Laden, Reiter ${t}`, 'Shop', SHOP); }
await geh('Sahne');
hoch = await tipp('tab:fein'); check(!!hoch && !(await ev(`return S.textures.exists('bg_sahne3d')`)), 'Alter Look, Sahne-Laden: Reiter geht, keine gebackene Wand');
await pruefe('Alter Look, Sahne-Laden', 'Sahne', SAHNE);
await geh('Raetsel', {});
await tu('Raetsel', `S.scene.restart({ seite: 1, quiet: true })`);
await pruefe('Alter Look, Rätsel, Regal 2', 'Raetsel', RAETSEL);
await geh('Menu');
check(await ev(`return !['bg_shop', 'bg_sahne', 'bg_sahne3d', 'raetsel_grund'].some((k) => S.textures.exists(k))`), 'Alter Look, alles verlassen: der Speicher ist frei');

// ---------- Sprache: In den behaltenen Wänden steht keine Schrift ----------
// Im Laden malt der Stift auch auf den Hintergrund, und wie breit er malt, hängt an der Schrift (der Balken beginnt hinter seinem Titel):
// Dort zählt, dass auch auf Englisch nach einem Tipp dasselbe Bild steht wie neu gemalt.
const summe = `const h = (d) => { let x = 2166136261; for (let i = 0; i < d.length; i++) { x ^= d[i]; x = Math.imul(x, 16777619); } return x >>> 0; }; return `;
const jeSprache = {};
for (const lang of ['de', 'en']) {
  await lade(lang); await ev('T.horch()');
  if (lang !== 'de') {
    await geh('Shop', { visit: true });
    for (const t of [reiter[2], reiter[0]]) { await merke('bg_shop'); hoch = await tipp('tab:' + t); check(!!hoch && await blieb('bg_shop'), `Laden auf Englisch, Reiter ${t}: der Hintergrund bleibt`); await pruefe(`Laden auf Englisch, Reiter ${t}`, 'Shop', SHOP); }
  }
  await geh('Sahne'); const sahne = await ev(`${summe} h(T.daten('bg_sahne3d'))`);
  await geh('Raetsel', {}); const raetsel = await ev(`${summe} h(T.daten('raetsel_grund'))`);
  jeSprache[lang] = [sahne, raetsel].join();
}
check(jeSprache.de === jeSprache.en, 'Deutsch und Englisch: dieselben Wände in Sahne-Laden und Rätsel', jeSprache);

check(errs.length === 0, 'Keine Fehler im Browser', errs.slice(0, 3).join(' | '));
await b.close();
console.log(fails.length || errs.length ? `FEHLER: ${fails.join(' · ')}` : 'ALLES OK');
process.exit(fails.length || errs.length ? 1 : 0);
