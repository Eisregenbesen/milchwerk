// Startbild und Fahrt in den Laden (seit 0.98), im Browser:
//   node tests/start.mjs <port|land> [sprache]     (URL= für einen anderen Build)
// 1. Das Startbild steht in der Seite, bevor das Spiel geladen ist, sein Milchglas wird nur voller, und es geht erst weg, wenn die Karte steht.
// 2. In den Laden, den Bauhof und die Milchwache fährt die Karte hinein: Die neue Szene beginnt erst, wenn die Tür das ganze Bild zudeckt.
//    Auf der Tür steht der Name. Danach ist die Tür weg, zurück steht die Karte wieder am selben Ort.
//    Beim Eintreten bleibt die Zeichenfläche an ihrem Platz, auch wenn Phaser gerade dann nachmisst.
// 3. Doppelte Tipps, Drehen mitten in der Fahrt, der Lieferwagen zu einem anderen Markt. „Weniger Bewegung“ und `?titel` kennen keine Fahrt.
// 4. Nach dem Wechsel der Sprache kommt das Startbild mit leerem Glas zurück. Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { readFileSync } from 'fs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const [VW, VH] = fmt === 'port' ? [360, 780] : [780, 360];
const tag = `St${fmt[0]}${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const errs = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 500)); });
p.on('console', (m) => { if (m.type() === 'error') { errs.push(m.text()); console.log('KONSOLE', m.text()); } });
await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });

const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'], notes: [], cards: [], handover: 99 };
const city = { goals: Array.from({ length: 7 }, (_, i) => i < 2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus', 'wachhaus'],
  made: { kuhweide: 6, schreinerei: 3 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {}, wishes: [], wishId: 901 };
const save = (o = {}) => ({ v: 3, mode: 'hof', shops: { dorf: shop({ taler: 3000 }), markt: shop({ taler: 3000 }) }, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, calm: false, ...shop({ day: 20, taler: 5000, level: 6, xp: 2000 }), city, ...o });
const KEY = 'milchwerk-save-v2';
const FILE = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const NAMEN = { hof: 'Hofladen', dorf: 'Dorfladen' };

// Schreibt von der ersten Zeile der Seite an mit: das Startbild, das Glas, und bei jeder neuen Szene, ob eine Tür das Bild deckt.
await ctx.addInitScript(([k, s]) => {
  if (location.protocol === 'about:') return;
  if (s && !sessionStorage.getItem('gesetzt')) { localStorage.setItem(k, JSON.stringify(s)); sessionStorage.setItem('gesetzt', '1'); }
  const w = window.__mit = { vorSpiel: false, glas: [], milch: [], weg: null, szenen: [], tueren: 0, blenden: 0 };
  const deckt = () => {
    const f = document.getElementById('fahrt'), c = window.__game?.canvas;
    if (!f || !c) return null;
    const t = f.firstElementChild.getBoundingClientRect(), r = c.getBoundingClientRect();
    return { zu: t.left <= r.left + 1 && t.top <= r.top + 1 && t.right >= r.right - 1 && t.bottom >= r.bottom - 1 && getComputedStyle(f.firstElementChild).opacity === '1', name: f.querySelector('text')?.textContent };
  };
  let hatte = false; const gehoert = new Set();
  const schau = () => {
    const s = document.getElementById('start'), g = window.__game;
    const da = !!s && !s.hidden && !s.classList.contains('weg');
    if (da && !g && document.body && s.getBoundingClientRect().width >= innerWidth - 1) w.vorSpiel = true;
    // Das Glas meldet jeden Schritt selbst: Zwischen zwei Stücken Arbeit kommt ein Zeitgeber nicht immer dran.
    if (s && !w.horcht) {
      w.horcht = true;
      const lies = () => { if (s.hidden || s.classList.contains('weg')) return; const v = Number(s.getAttribute('aria-valuenow') || 0); if (w.glas[w.glas.length - 1] === v) return; w.glas.push(v);
        // Von wo aus die Milch weiter steigt (0 = randvoll, 100 = leer)
        const a = (s.querySelector('.milch')?.getAnimations() ?? []).map((x) => x.effect.getKeyframes()[0]?.transform).find((x) => /translateY/.test(x || '')); if (a && v) w.milch.push(parseFloat(a.replace(/^.*\(/, ''))); };
      lies(); new MutationObserver(lies).observe(s, { attributes: true });
    }
    if (hatte && !da && w.weg === null) w.weg = g ? g.scene.getScenes(true).map((x) => x.scene.key).filter((x) => x !== 'Cursor').join(',') : 'ohne Spiel';
    hatte = hatte || da;
    const f = !!document.getElementById('fahrt'); if (f && !w.tuer) w.tueren++; w.tuer = f;
    if (g?.scene?.scenes) for (const x of g.scene.scenes) if (!gehoert.has(x) && x.sys?.events) {
      gehoert.add(x);
      x.sys.events.on('create', () => { w.szenen.push({ key: x.sys.settings.key, tuer: deckt() }); if (x.cameras?.main?.fadeEffect?.isRunning) w.blenden++; });
    }
  };
  (function takt() { schau(); requestAnimationFrame(takt); })();
  setInterval(schau, 10);
}, [KEY, save()]);
const mit = () => p.evaluate(() => { const { tuer, horcht, ...r } = window.__mit; return JSON.parse(JSON.stringify(r)); });
const voll = () => p.evaluate(() => document.getElementById('start').getAttribute('aria-valuenow') === '100');
const leer = () => p.evaluate(() => { Object.assign(window.__mit, { szenen: [], tueren: 0, blenden: 0 }); });
const da = (k) => p.waitForFunction((k) => window.__game && window.__game.scene.getScene(k)?.sys.settings.status === 5 && !document.getElementById('fahrt'), k, { timeout: 30000, polling: 50 }).then(() => true).catch(async () => { console.log('NICHT DA', k, await p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).join(',') + ' Tür ' + !!document.getElementById('fahrt'))); return false; });
const setze = async (o, q = '') => { await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, save(o)]); await p.goto('about:blank'); await p.goto(FILE + q); };
const M = `window.__game.scene.getScene('Map')`;
const blick = () => p.evaluate(`(() => { const v = ${M}.view; return { x: Math.round(v.x), y: Math.round(v.y), z: Math.round(v.z * 100) / 100 }; })()`);
const gleich = (a, c) => Math.abs(a.x - c.x) < 3 && Math.abs(a.y - c.y) < 3 && Math.abs(a.z - c.z) < 0.02;
/** Tippt auf einen Text der laufenden Szene, `n` Mal schnell hintereinander. */
const tippText = async (key, text, n = 1) => {
  const o = await p.evaluate(([k, t]) => {
    const suche = (l) => { for (const x of l) { if (x.type === 'Text' && x.text === t && x.visible) return x; if (x.list) { const r = suche(x.list); if (r) return r; } } return null; };
    const x = suche(window.__game.scene.getScene(k).children.list); if (!x) return null;
    const m = x.getWorldTransformMatrix(), r = window.__game.canvas.getBoundingClientRect(), s = r.width / window.__game.scale.width;
    return { x: r.left + (m.tx + (0.5 - x.originX) * x.displayWidth) * s, y: r.top + (m.ty + (0.5 - x.originY) * x.displayHeight) * s };
  }, [key, text]);
  if (!o) { console.log('TEXT NICHT DA', key, text); return false; }
  for (let i = 0; i < n; i++) { await p.mouse.click(o.x, o.y); await p.waitForTimeout(40); }
  return true;
};
const tr = (t) => p.evaluate((t) => window.__sichern.tr(t), t);
const bt = (t) => p.evaluate((t) => window.__funde.bt(t), t);
const ct = (t) => p.evaluate((t) => window.__funde.ct(t), t);

// 1. Start
await p.goto(FILE);
await da('Map');
await p.waitForTimeout(700);
let m = await mit();
check(m.vorSpiel, 'das Startbild steht da, bevor das Spiel geladen ist');
check(m.glas.length >= 3 && m.glas.every((v, i) => i === 0 || v > m.glas[i - 1]) && await voll(), 'das Glas wird nur voller, bis es voll ist', m.glas.join(' '));
// Beim letzten Schritt steigt sie manchmal noch auf den vorigen zu (seit 0.99.14 lädt das Spiel schneller), sie muss dann aber schon ein gutes Stück oben sein.
check(m.milch.length >= 3 && m.milch.every((v, i) => i === 0 || v <= m.milch[i - 1] + 0.5) && m.milch[m.milch.length - 1] < 70, 'die Milch steigt dabei stetig und springt nie zurück', m.milch.join(' '));
check(m.weg === 'Map' && m.blenden === 0, 'es geht erst weg, wenn die Karte läuft, ohne zweite Blende', { weg: m.weg, blenden: m.blenden });
check(await p.waitForFunction(() => document.getElementById('start').hidden && getComputedStyle(document.getElementById('start')).display === 'none', null, { timeout: 5000 }).then(() => true, () => false), 'danach ist es ganz aus dem Weg');
const seite = readFileSync('/home/user/milchwerk/startbild/startbild.html').length;
check(seite < 220000, 'das Startbild ist klein', `${Math.round(seite / 1024)} KB`);

// 2. Hinein und heraus
const hin = async (name, key, los, tuer, zurueck) => {
  await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(300);
  const vor = await blick(); await leer();
  await p.evaluate(los); await p.waitForTimeout(330);
  if (key === 'Shop' || key === 'Bauhof') await p.screenshot({ path: `/tmp/t/${tag}_${key}_hin.png` });
  await da(key);
  let w = await mit(); let s = w.szenen.find((x) => x.key === key);
  check(!!s?.tuer?.zu && s.tuer.name === tuer && w.blenden === 0, `${name}: Die Szene beginnt hinter der geschlossenen Tür`, s);
  await leer(); await p.waitForTimeout(150);
  await zurueck(); await da('Map'); await p.waitForTimeout(500);
  w = await mit(); s = w.szenen.find((x) => x.key === 'Map');
  check(!!s?.tuer?.zu && s.tuer.name === tuer && w.tueren === 1 && w.blenden === 0, `${name}: Zurück geht es durch dieselbe Tür`, s);
  const nach = await blick();
  check(gleich(vor, nach), `${name}: Die Karte steht wieder am selben Ort`, { vor, nach });
  check(await p.evaluate(`!${M}.busy && !${M}.fly && !${M}.ziel`), `${name}: Die Karte ist frei`);
};
await p.evaluate(`${M}.setView(${M}.stopAt('hof').x + 60, ${M}.stopAt('hof').y - 90, 0.7)`);
await hin('Laden', 'Shop', `${M}.enter('hof')`, await tr(NAMEN.hof), async () => tippText('Shop', await tr('Zur Karte'), 3));
check((await mit()).szenen.filter((x) => x.key === 'Map').length === 1, 'drei schnelle Tipps auf „Zur Karte“ bauen sie nur einmal');
// Wer schon weitertippt, während die Tür noch aufgeht, muss nicht warten, und die Karte kennt danach noch ihren alten Blick.
// Gewartet wird in der Seite selbst: Die Tür geht in einer halben Sekunde auf, das trifft man von außen unter Last nicht immer.
const sobald = (k, tun) => p.evaluate(([k, tun]) => new Promise((fertig) => {
  const uhr = setInterval(() => {
    const s = window.__game.scene.getScene(k);
    if (s.sys.settings.status !== 5 || document.getElementById('fahrt')?.style.pointerEvents !== 'none') return;
    clearInterval(uhr); s[tun[0]](tun[1]); fertig(true);
  }, 5);
  setTimeout(() => { clearInterval(uhr); fertig(false); }, 15000);
}), [k, tun]);
// Der Laden rückt beim Eintreten ein Stück heran. Phaser misst alle 500 ms nach, wo die Zeichenfläche liegt; hier in jedem Bild, damit es den
// Zoom sicher trifft. Bis 0.99 verrutschte das Bild dann bis zum nächsten Nachmessen, und ein Tipp landete daneben.
const platz = await p.evaluate(() => new Promise((ok) => {
  const g = window.__game, c = g.canvas, raender = new Set();
  const lage = () => { const r = c.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(' '); };
  const vor = lage(); let tuer = false, weg = 0, ohneTuer = '';
  const takt = () => {
    if (document.getElementById('fahrt')) tuer = true;
    else if (tuer && !weg) { weg = performance.now(); ohneTuer = lage(); }
    raender.add(`${c.style.marginLeft} ${c.style.marginTop}`);
    if (weg && performance.now() - weg > 700) { ok({ vor, ohneTuer, nach: lage(), raender: [...raender], takt: g.scale.resizeInterval }); return; }
    g.scale._lastCheck = 1e6;
    requestAnimationFrame(takt);
  };
  g.scene.getScene('Map').enter('hof'); takt();
}));
check(platz.raender.length === 1 && platz.ohneTuer === platz.vor && platz.nach === platz.vor && platz.takt < 1000, 'beim Eintreten bleibt das Bild an seinem Platz', platz);
await tippText('Shop', await tr('Zur Karte')); await da('Map'); await p.waitForTimeout(500);
const alt = await blick(); await leer();
await p.evaluate(`${M}.enter('hof')`);
const f1 = await sobald('Shop', ['zurKarte']);
const f2 = await sobald('Map', ['enter', 'hof']);
const f3 = await sobald('Shop', ['zurKarte']);
await da('Map'); await p.waitForTimeout(500);
m = await mit();
check(f1 && f2 && f3 && m.szenen.map((x) => x.key).join() === 'Shop,Map,Shop,Map' && m.szenen.every((x) => x.tuer?.zu), 'schnell hin und her: Eine Tür, die noch aufgeht, hält niemanden auf', { f1, f2, f3, wege: m.szenen });
check(gleich(alt, await blick()), 'danach steht die Karte am alten Ort', { alt, neu: await blick() });
await hin('Bauhof', 'Bauhof', `${M}.goYard()`, await p.evaluate(() => window.__fahrt.name('bauhof')), async () => tippText('Bauhof', await ct('Zurück')));
await hin('Milchwache', 'Battle', `${M}.goDoor(window.__town.doors.wachhaus)`, await bt('Milchwache'), async () => {
  // Beim ersten Mal erklärt eine Tafel die Milchdiebe.
  await tippText('Battle', await bt('Schließen')); await p.waitForTimeout(500);
  await tippText('Battle', await bt('Zurück'));
});

// 3. Ein anderer Markt: erst der Lieferwagen, dann durch dessen Tür
await leer(); await p.evaluate(`${M}.enter('dorf')`); await da('Shop');
m = await mit();
check(m.szenen.find((x) => x.key === 'Shop')?.tuer?.name === await tr(NAMEN.dorf) && await p.evaluate(() => window.__save().mode === 'dorf'), 'nach der Fahrt mit dem Lieferwagen geht es durch die Tür des anderen Markts', m.szenen);
// Drehen, während die Tür zufällt: Es bleibt nichts stehen.
await leer(); await tippText('Shop', await tr('Zur Karte')); await p.waitForTimeout(120);
await p.setViewportSize({ width: VH, height: VW }); await da('Map'); await p.waitForTimeout(700);
check(await p.evaluate(`${M}.sys.settings.status === 5 && !document.getElementById('fahrt') && !${M}.busy`), 'Drehen mitten in der Fahrt: Die Karte steht, keine Tür bleibt');
await p.screenshot({ path: `/tmp/t/${tag}_gedreht.png` });
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(900);
// Beim Drehen baut sich die Karte neu auf. Bis die Tür zu ist, darf sie trotzdem keine Tipps annehmen, sonst liefen am Ende zwei Bilder
// gleichzeitig (bis 0.99.1 fand das der Zufallstipper). Und hat doch schon etwas anderes angefangen, holt die Fahrt nichts mehr dazu.
const laeuft = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor').join());
const neuGebaut = await p.evaluate(() => new Promise((ok) => {
  const karte = window.__game.scene.getScene('Map');
  karte.goYard(); karte.events.once('create', () => ok({ eingabe: karte.input.enabled, tuer: !!document.getElementById('fahrt') })); karte.scene.restart();
}));
await da('Bauhof');
check(neuGebaut.tuer && !neuGebaut.eingabe && await laeuft() === 'Bauhof', 'Karte mitten in der Fahrt neu gebaut: Sie bleibt still, und nur der Bauhof läuft', { ...neuGebaut, laeuft: await laeuft() });
await tippText('Bauhof', await ct('Zurück')); await da('Map'); await p.waitForTimeout(500);
await p.evaluate(`${M}.goYard(); ${M}.scene.start('Galerie')`); await da('Galerie'); await p.waitForTimeout(900);
check(await laeuft() === 'Galerie', 'fängt während der Fahrt etwas anderes an, kommt der Bauhof nicht dazu', await laeuft());
await p.evaluate(() => { window.__game.scene.getScene('Galerie').scene.start('Map'); }); await da('Map'); await p.waitForTimeout(500);
// Ist dagegen gar nichts mehr da, geht die Fahrt weiter: Ein leerer Bildschirm hinter der Tür wäre das Schlimmste.
await p.evaluate(`${M}.goYard(); ${M}.scene.stop()`); await da('Bauhof'); await p.waitForTimeout(900);
check(await laeuft() === 'Bauhof', 'läuft gar nichts mehr, geht die Fahrt trotzdem zu ihrem Ziel', await laeuft());
await tippText('Bauhof', await ct('Zurück')); await da('Map'); await p.waitForTimeout(500);

// 4. „Weniger Bewegung“: keine Tür, die alte weiche Blende
await p.evaluate(() => { window.__save().calm = true; }); await leer();
await p.evaluate(`${M}.enter('dorf')`); await da('Shop'); await p.waitForTimeout(400);
await tippText('Shop', await tr('Zur Karte')); await da('Map'); await p.waitForTimeout(400);
m = await mit();
check(m.tueren === 0 && m.blenden === 2, '„Weniger Bewegung“: keine Fahrt, nur die weiche Blende', { tueren: m.tueren, blenden: m.blenden });
await p.evaluate(() => { window.__save().calm = false; });

// 5. Neue Sprache: Alle Bilder entstehen neu, solange liegt das Startbild wieder darüber
await p.evaluate(() => { Object.assign(window.__mit, { glas: [], weg: null }); });
await p.evaluate(`(() => { const s = window.__save(); s.lang = s.lang === 'en' ? 'es' : 'en'; ${M}.scene.start('Boot'); })()`);
await p.waitForFunction(() => window.__mit.glas.length > 0, null, { timeout: 20000 }).catch(() => 0);
await p.waitForFunction(() => document.getElementById('start').hidden, null, { timeout: 30000 }).catch(() => 0); await da('Map');
m = await mit();
check(m.glas.length >= 2 && m.glas[0] < 40 && await voll(), 'nach dem Sprachwechsel kommt das Startbild mit leerem Glas zurück', m.glas.join(' '));
const fehlt = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(fehlt.length === 0, 'keine fehlende Übersetzung', fehlt);

// 6. Ältere Prüfläufe: `?titel` kennt keine Fahrt, `?titel&fahrt` doch
const url = FILE + (FILE.includes('?') ? '&' : '?') + 'titel';
await p.goto('about:blank'); await p.goto(url);
await p.waitForFunction(() => window.__game?.scene.isActive('Menu'), null, { timeout: 30000 }).catch(() => 0); await p.waitForTimeout(300);
check(await p.evaluate(() => document.getElementById('start').hidden), 'mit ?titel ist das Startbild sofort weg');
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map')); await da('Map'); await leer();
await p.evaluate(`${M}.enter(window.__save().mode)`); await da('Shop');
check((await mit()).tueren === 0, 'mit ?titel gibt es keine Fahrt');

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
