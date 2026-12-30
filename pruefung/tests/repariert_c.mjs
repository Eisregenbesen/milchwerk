// Repariertes auf der Stadtkarte (Durchsicht nach 0.99.5), jeder Fehler erst nachgestellt und dann behoben. Die Regeln dazu: `repariert_c.ts`.
//  weit      Beginnt die Karte so weit herausgezoomt, wie es geht (neu geladen, gedreht), liegen Boden und Häuser gleich da, ohne Lücken.
//  abbruch   Bricht das Handy eine Berührung ab (Wischgeste vom Rand, Anruf), öffnet sich kein Gebäude. Ein echter Tipp öffnet es.
//  graf      Graf Schimmel steht nach vielen schnellen Tipps wieder auf dem Boden.
//  blatt     Das offene Blatt eines Betriebs zeigt neue Ware von selbst, und der Knopf sammelt sie ein.
//  brett     Das offene Auftragsbrett zeigt neue Mengen von selbst. Ohne Änderung wird es nicht neu gezeichnet.
//  voll      Die Blase eines vollen Betriebs ist auf jeder Ausbaustufe die große.
//  wunsch    Ein offener Wunsch behält seine Person, wenn man die Karte neu öffnet oder dreht. Ein neuer hat am offenen Brett dieselbe wie auf der Karte.
//  tausch    Gibt es keinen anderen Auftrag, sagt das Brett es, und der Tausch kostet nichts.
//  kasse     „Einsammeln“ in der Übersicht holt auch die Marktkasse, wenn die Ware gerade ein Viertel-Ziel erfüllt.
//  jacki     Ist während Jackis Einführung das falsche Gebäude offen, zeigt sie aufs Kreuz statt auf einen Knopf, den es nicht gibt.
//  eule      Unter der Eule öffnet ein Tipp das Blatt der Laterne, oben antwortet die Eule.
//  eier      Bleibt die Karte an Ostern über Nacht offen, liegen am nächsten Tag fünf neue Eier da.
//   node tests/repariert_c.mjs <port|land> <de|en|es|ru> [nur diese Prüfungen, mit Komma]   Bilder nach /tmp/t (RC<p|l>_<sprache>_*.png)
// Endet mit „ALLES OK“, sonst mit einer Zeile je FEHLER.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [fmt = 'land', L = 'de', only = ''] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
mkdirSync('/tmp/t', { recursive: true });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2', VIEW = 'milchwerk-town-view-v1', UHR = 'test-uhr';
const HOUR = 3600000;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: VP, hasTouch: true, timezoneId: 'Europe/Berlin' });
// Der Stand kommt über `window.name` in die neu geladene Seite. Direkt in den Speicher geschrieben geht er manchmal verloren: Unter file://
// wechselt Chrome beim Neuladen den Prozess, und der neue kennt noch den alten Speicher.
// Die Uhr des Spiels geht nach `window.__plus` vor (Millisekunden) und beginnt auf Wunsch an einem festen Tag.
await ctx.addInitScript((key) => {
  try { const neu = JSON.parse(window.name || 'null'); if (neu) { localStorage.clear(); for (const [k, v] of neu) localStorage.setItem(k, v); window.name = ''; } } catch { /* noch keine Seite */ }
  const Real = Date;
  let off = 0;
  try { const at = +(localStorage.getItem(key) || 0); if (at) off = at - Real.now(); } catch { /* noch keine Seite */ }
  window.__plus = 0;
  const now = () => Real.now() + off + window.__plus;
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } };
}, UHR);
const p = await ctx.newPage();
const errs = [], fails = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
// Zum künstlichen Abbruch einer Berührung (Prüfung `abbruch`) meldet Chrome selbst einen Hinweis, der kein Fehler des Spiels ist.
p.on('console', (m) => { if (m.type() === 'error' && !/cancel a touchcancel event/.test(m.text())) errs.push(m.text()); });
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
/** Code in der Szene der Karte (s). */
const g = (code) => p.evaluate(`(() => { const s = window.__game.scene.getScene('Map'); ${code} })()`);
const save = (code) => p.evaluate(`(() => { const save = window.__save(); ${code} })()`);
const shot = (n) => p.screenshot({ path: `/tmp/t/RC${fmt[0]}_${L}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.touchscreen.tap(q.x, q.y); };
/** Wartet auf einen Zustand statt auf die Uhr. Gezählt werden die Nachfragen, damit ein stehender Rechner keine Wartezeit verbraucht. */
const until = async (code, ms = 20000) => {
  for (let left = ms; left > 0; left -= 80) { const v = await g(code); if (v) return v; await p.waitForTimeout(80); }
  return null;
};
/** So viele Bilder hat das Spiel gezeichnet: Danach ist verarbeitet, was vorher angestoßen war. */
const frames = (n = 4) => p.evaluate((n) => new Promise((done) => { let k = 0; const f = () => { if (++k >= n) { window.__game.events.off('poststep', f); done(); } }; window.__game.events.on('poststep', f); }), n);
const ready = async () => {
  await p.waitForFunction(() => { const s = window.__game?.scene?.getScene('Map'); return !!s && s.sys.settings.status === 5 && s.scale.width === (innerWidth < innerHeight ? 720 : 1280); }, null, { timeout: 60000 });
  await frames();
};
const NOW = Date.now();
const shop = (o) => ({ day: 9, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: NOW, wishSeen: true, ...o });
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
// `lots`: Alle Gebäude in `built` stehen auf der Karte (Bauplätze von früher, die das Spiel in seine Aufstellung übernimmt).
const city = (o) => fill({
  goals: goals(2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [], built: { kuhweide: 1, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1 },
  made: {}, stock: {}, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [], rampAt: NOW, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {}, name: 'Teststadt',
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, ...o,
});
const fill = (c) => ({ lots: Object.entries(c.built).flatMap(([id, n]) => Array.from({ length: Math.min(n, 9) }, () => id)), ...c });
const town = (o = {}) => ({
  v: 3, news: 15, started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, music: 0, sound: 0, lang: L, hubSeen: true, lastAt: 0,
  mode: 'markt', know: 15, stadt: 40000, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], ...shop({ taler: 9000 }), shops: { hof: shop({ taler: 3000 }), dorf: shop({ taler: 4000, upgrades: {} }) },
  story: { prolog: 'nein', later: 0, moments: [], notes: [], cards: [], handover: 99 }, city: city({}), ...o,
});
/** Lädt das Spiel mit diesem Stand neu und wartet auf die Karte. `at`: Datum der Uhr, `view`: gemerkter Blick der Karte. */
const seed = async (s, { at = 0, view = null } = {}) => {
  await p.setViewportSize(VP);
  const neu = [[KEY, JSON.stringify(s)]];
  if (view) neu.push([VIEW, JSON.stringify(view)]);
  if (at) neu.push([UHR, String(at)]);
  await p.evaluate((neu) => { window.name = JSON.stringify(neu); Storage.prototype.setItem = () => {}; }, neu);
  await p.reload();
  await ready();
  await g(`s.closeCard(false);`);
};
const turn = async () => { const v = p.viewportSize(); await p.setViewportSize({ width: v.height, height: v.width }); await p.waitForTimeout(200); await ready(); };
/** Rückt ein Gebäude ins Bild und gibt den Bildpunkt darauf zurück. */
const house = async (id, z = 1.1) => { const at = await g(`const h = s.houses.find((x) => x.p.id === '${id}'), at = s.hits.find((x) => x.p === h.p).at; s.setView(at.x, at.y, ${z}); const q = s.toScreen(at.x, at.y); return { x: q.x, y: q.y - 25 };`); await frames(); return at; };
/** Texte auf dem offenen Blatt, und ob der Knopf dazu gedrückt werden kann. */
const TEXTS = `const out = []; const walk = (o, x, y) => { x += o.x; y += o.y; if (o.type === 'Text' && o.text) { const k = o.parentContainer; out.push({ t: o.text, on: k?.getData?.('enabled') ?? null, x: k?.input ? k.x + (k.parentContainer?.x ?? 0) : x, y: k?.input ? k.y + (k.parentContainer?.y ?? 0) : y }); } o.list?.forEach((c) => walk(c, x, y)); }; (s.card?.parts ?? []).forEach((o) => walk(o, 0, 0));`;
const T = {
  sammeln: '^(Einsammeln|Collect|Recoger|Собрать): ', alle: '^(Alles einsammeln|Collect all|Recoger todo|Собрать всё) \\(',
  keiner: 'keinen anderen Auftrag|no other order|no hay otro pedido|другого заказа нет',
};
const find = (re) => g(`${TEXTS} return out.find((o) => new RegExp(${JSON.stringify(re)}).test(o.t)) ?? null;`);
const run = async (id, f) => { if (only && !only.split(',').includes(id)) return; console.log(`-- ${id}`); await f(); };

await p.goto(URL0);

await run('weit', async () => {
  await seed(town(), { view: { x: 1824, y: 2300, z: 0.17 } });
  const karte = `const b = s.boden; return s.view.z < 0.6 && b.aufgebaut && s.bilder.aufgebaut && b.grob.every((q) => q.bild && q.bild.alpha > 0.99) && s.houses.every((h) => h.ding.koerper) ? s.view.z : null;`;
  // Die Karte rührt hier niemand an.
  check(!!(await until(karte, 15000)), 'So weit heraus, wie es geht, geladen: Boden und Häuser liegen von selbst da', await g(`return [s.boden.aufgebaut, s.bilder.aufgebaut, s.view.z];`));
  await shot('weit');
  await turn();
  check(!!(await until(karte, 15000)), 'Nach dem Drehen auch', await g(`return [s.boden.aufgebaut, s.bilder.aufgebaut, s.view.z];`));
  await seed(town(), { view: { x: 1824, y: 2300, z: 0.9 } });
  check(!!(await until(`return s.boden.aufgebaut && [...s.boden.fein].some((q) => q.bild && q.zuletzt === s.boden.takt);`, 15000)), 'Nah geladen liegt der feine Boden da');
});

await run('abbruch', async () => {
  await seed(town());
  const at = await page(await house('schreinerei', 1.2));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
  check(!!(await until(`return s.touches.size === 1;`, 8000)), 'Der Finger liegt auf der Schreinerei');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await until(`return s.touches.size === 0;`, 8000);
  await frames();
  check(await g(`return s.card === null;`), 'Bricht das Handy die Berührung ab, bleibt das Gebäude zu', await g(`return s.card?.id;`));
  await p.touchscreen.tap(at.x, at.y);
  check(!!(await until(`return s.card?.id === 'haus';`, 8000)), 'Ein echter Tipp öffnet es');
  // Dasselbe unten in der Bau-Leiste.
  await g(`s.closeCard(false); s.enterBuild();`);
  await frames();
  const k = await page(await g(`return s.shopAt[0];`));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: k.x, y: k.y }] });
  await frames();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await frames();
  check(await g(`return s.pick === null;`), 'In der Bau-Leiste nimmt eine abgebrochene Berührung nichts in die Hand', await g(`return s.pick;`));
  await p.touchscreen.tap(k.x, k.y);
  check(!!(await until(`return s.pick !== null;`, 8000)), 'Ein echter Tipp schon');
});

await run('graf', async () => {
  await seed(town({ city: city({ goals: goals(7), built: { kuhweide: 1, kaeserei: 1, bauernhaus: 1 } }), story: { prolog: 'nein', later: 0, moments: ['finale'], notes: [], cards: ['finale'], handover: 99 } }));
  await g(`s.probeGraf();`);
  await frames();
  // Zehn schnelle Tipps, jeder mitten im Hüpfer davor.
  const y0 = await g(`return s.graf.img.y;`);
  const up = await g(`let up = 0; for (let k = 0; k < 10; k++) { s.grafTalk(); for (let j = 0; j < 6; j++) { s.stepLife(0.016); up = Math.max(up, ${y0} - s.graf.img.y); } } return up;`);
  await until(`return s.graf.hop === 0;`);
  await frames();
  const end = await g(`return ${y0} - s.graf.img.y;`);
  check(up > 0 && up <= 6.01, 'Graf Schimmel hüpft bei jedem Tipp gleich hoch', up);
  check(Math.abs(end) < 0.01, 'Nach vielen schnellen Tipps steht er wieder auf dem Boden', end);
});

await run('blatt', async () => {
  await seed(town({ city: city({ made: { kuhweide: 0, baeckerei: 0, schreinerei: 0 } }) }));
  await tap(await house('kuhweide'));
  await until(`return s.card?.id === 'haus';`, 8000);
  const first = await g(`${TEXTS} s.__blatt = s.card; return out.map((o) => o.t);`);
  check(!(await find(T.sammeln)), 'Leerer Speicher: Es gibt noch nichts einzusammeln', first);
  await p.evaluate(() => { window.__plus += 25 * 60000; });
  const neu = await until(`${TEXTS} return out.find((o) => new RegExp(${JSON.stringify(T.sammeln)}).test(o.t)) ?? null;`, 20000);
  check(!!neu && neu.on === true && / 2$/.test(neu.t), 'Nach 25 Minuten zeigt das offene Blatt zwei Rohmilch und gibt den Knopf frei', { neu, first });
  check(await g(`${TEXTS} return s.__blatt === s.card && out.some((o) => /^2 \\S+ 24$/.test(o.t));`), 'Zahl und Balken gehen mit, ohne dass sich das Blatt neu öffnet', await g(`${TEXTS} return out.map((o) => o.t);`));
  await shot('blatt');
  if (neu) await tap(neu);
  check(!!neu && !!(await until(`return (window.__save().city.stock.rohmilch ?? 0) === 2 && !s.card;`, 8000)), 'Der Knopf sammelt sie ein', await save(`return save.city.stock;`));
});

await run('brett', async () => {
  await seed(town({ city: city({ made: { kuhweide: 0, baeckerei: 0, schreinerei: 0 }, orders: [{ items: { rohmilch: 6 }, crate: { chain: 'holz', tier: 2 } }, { items: { rohmilch: 9 }, crate: { chain: 'holz', tier: 2 } }, { items: { rohmilch: 12 }, crate: { chain: 'holz', tier: 2 } }] }) }));
  await g(`s.openHub('auftraege', false);`);
  await p.evaluate((ms) => { window.__plus += ms; }, HOUR);
  const n = await until(`${TEXTS} const k = out.find((o) => new RegExp(${JSON.stringify(T.alle)}).test(o.t)); const m = s.makers().reduce((a, x) => a + x.n, 0); return k && m >= 6 && k.t.includes('(' + m + ')') ? m : 0;`, 20000);
  check(n >= 6, 'Eine Stunde später steht am offenen Brett, was fertig ist', await g(`${TEXTS} return [s.makers(), out.map((o) => o.t)];`));
  // Kommt Ware ins Lager, während das Brett offen ist, wird „Liefern“ frei.
  const off = await g(`return s.hubBtns.find((k) => k.kind === 'auftrag' && k.id === '0').on;`);
  await save(`save.city.stock.rohmilch = 6;`);
  check(!off && !!(await until(`return s.hubBtns.find((k) => k.kind === 'auftrag' && k.id === '0')?.on;`, 20000)), 'Liegt genug im Lager, lässt sich der Auftrag gleich liefern');
  await shot('brett');
  // Tut sich nichts, bleibt dasselbe Blatt stehen.
  await g(`s.__brett = s.card; for (let k = 0; k < 5; k++) s.goodsTick();`);
  check(await g(`return s.__brett === s.card;`), 'Ohne Änderung wird das Brett nicht neu gezeichnet');
});

await run('voll', async () => {
  await seed(town({ city: city({ stock: { rohmilch: 30 } }) }));
  await g(`const c = window.__city; const src = c.src; window.__save().stadt = 1e6; const u = s.houses.find((h) => h.p.id === 'kuhweide').p; c.upgradeUnit(src, u.uid); s.layoutChanged();`);
  await p.evaluate((ms) => { window.__plus += ms; }, 6 * HOUR);
  const got = await until(`const t = s.tags.find((x) => x.kind === 'ware' && x.id === 'kuhweide'); const m = window.__save().city.made.kuhweide; return t && m > 28 ? { made: m, level: s.houses.find((h) => h.p.id === 'kuhweide').p.level, bild: t.box.list[0].texture.key, blase: +(t.box.list[0].displayWidth / 84).toFixed(2), hub: s.bobs.find((b) => b.o === t.box.list[0])?.dy } : null;`);
  check(got?.level === 2 && Math.abs(got.made - 28.8) < 1e-6, 'Kuhweide auf Stufe 2: Der Speicher ist voll mit 28,8', got);
  // Die Marke ist 84 Punkte breit gemalt (`art/sammelMarke.ts`), je nach Grafikweg feiner gebacken: Es zählt die Größe auf dem Bild.
  check(got?.blase === 0.98 && got?.hub === 8 && got.bild.startsWith('stadt_marke_voll_'), 'Ihre Blase ist die große, schnelle für den vollen Speicher', got);
});

await run('wunsch', async () => {
  const W = (id) => ({ id, kind: 'bewohner', items: { rohmilch: 1 } });
  await seed(town({
    album: { n: [3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0], seen: [] }, leben: { da: {}, seen: [], news: [], namen: {}, ladenSeen: [], wer: { 4: 2, 6: 0 } },
    city: city({ goals: goals(3), stock: { rohmilch: 40 }, wishes: [W(4), W(5), W(6), W(7)], wishId: 8 }),
  }));
  const wer = () => g(`return { wer: { ...window.__save().leben.wer }, da: Object.fromEntries(s.walkers.filter((w) => w.wish !== null && w.kunde !== undefined).map((w) => [w.wish, w.kunde])) };`);
  const same = (x) => x.wer[4] === 2 && x.wer[6] === 0 && x.da[4] === 2 && x.da[6] === 0;
  let x = await wer();
  check(same(x), 'Gleich nach dem Laden gehören die Wünsche noch denselben Leuten', x);
  await p.evaluate(() => window.__game.scene.getScene('Map').scene.start('Shop'));
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 });
  await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Map'));
  await ready();
  x = await wer();
  check(same(x), 'Zurück aus dem Laden auch', x);
  await turn();
  x = await wer();
  check(same(x), 'Nach dem Drehen auch', x);
  // Kommt ein Wunsch dazu, während das Brett offen steht, zeigt seine Zeile dieselbe Person wie die Blase auf der Karte.
  const neu = await g(`const c = window.__save().city; s.openHub('wuensche', false); for (let id = 20; id < 40; id++) { c.wishes = [{ id, kind: 'bewohner', items: { rohmilch: 1 } }]; s.goodsTick();
    const k = s.walkers.find((w) => w.wish === id)?.kunde; if (k !== undefined) return { k, id }; } return null;`);
  // Das Bild der Person kommt nach, sobald sein Bogen da ist.
  const brett = await until(`const l = s.card.parts.flatMap((o) => o.list ?? []).map((o) => o.frame?.name ?? '').filter((q) => /^(kunde|ped)\\d/.test(q)).map((q) => q.split('_')[0]); return l.length ? l : null;`, 8000);
  check(!!neu && brett?.length === 1 && brett[0] === `kunde${neu.k}`, 'Neuer Wunsch am offenen Brett: dieselbe Person wie auf der Karte', { ...neu, brett });
  await shot('wunsch');
});

await run('tausch', async () => {
  // `zahl.startgeld`: Oma Hannes Startgeld (seit 0.99.54, 3.000 Taler für Stände ohne Dorfladen) ist schon ausgegeben.
  await seed(town({ zahl: { startgeld: 1 }, city: city({ built: { kuhweide: 1 }, goals: goals(0), shipped: ['hof'], made: { kuhweide: 0 }, orders: [6, 8, 10].map((n) => ({ items: { rohmilch: n }, crate: { chain: 'holz', tier: 2 } })), ruf: { level: 1, xp: 0 } }), stadt: 1000, mode: 'hof', miles: ['hof-sterne'], shops: {} }));
  await g(`s.openHub('auftraege', false);`);
  await frames();
  const at = await g(`return s.hubBtns.find((k) => k.kind === 'tausch' && k.id === '0');`);
  // Ein Würfel, der nur klein fällt: Es kommt immer wieder „6 Rohmilch“ heraus (bis 0,5 ein kleiner Auftrag).
  await p.evaluate(() => { const echt = window.__echt = Math.random; Math.random = () => echt() * 0.4; });
  await tap(at);
  const sagt = await until(`const t = s.children.list.find((o) => o.type === 'Text' && o.depth === 3000 && new RegExp(${JSON.stringify(T.keiner)}).test(o.text)); if (!t) return null; s.tweens.pauseAll(); const k = t.getBounds(); return { t: t.text, x: k.x, r: k.right, y: k.y, b: k.bottom };`, 8000);
  await shot('tausch');
  await p.evaluate(() => { Math.random = window.__echt; });
  await g(`s.tweens.resumeAll();`);
  check(!!sagt && sagt.x > 0 && sagt.r < VP.width && sagt.y > 0 && sagt.b < VP.height, 'Der Satz passt ins Bild', sagt);
  const r = await g(`return { stadt: window.__save().stadt, o: window.__save().city.orders[0].items };`);
  check(at?.on === true && r.stadt === 1000 && r.o.rohmilch === 6 && !!sagt, 'Kein anderer Auftrag: nichts abgebucht, und das Brett sagt es', { ...r, sagt });
  await tap(at);
  await until(`return window.__save().stadt === 950;`, 8000);
  const n = await g(`return { stadt: window.__save().stadt, o: window.__save().city.orders[0].items };`);
  check(n.stadt === 950 && n.o.rohmilch !== 6, 'Sonst hängt ein anderer Auftrag da, für 50 Taler', n);
});

await run('kasse', async () => {
  await seed(town({
    mode: 'hof', ...shop({ stars: 40 }), stadt: 40000, shops: { dorf: shop({ stars: 40 }), markt: shop({ stars: 40, taler: 5000, tillAt: NOW - 10 * HOUR }) },
    city: city({ built: { kuhweide: 1, baeckerei: 1, schreinerei: 1, bauernhaus: 6, reihenhaus: 20, brunnen: 1, eisdiele: 1, rathaus: 1 }, made: { eisdiele: 6 }, tally: { orders: 5, ordersWith: {}, delivered: { dorf: 2 }, made: { eis: 17 }, rush: 0 } }),
  }));
  // Die Eisdiele steht im Viertel des Supermarkts.
  await g(`const l = window.__town.layout; let e = l.placed.find((x) => x.id === 'eisdiele'); if (!e) { l.stock = l.stock.filter((x) => x.id !== 'eisdiele'); e = { uid: l.uid++, id: 'eisdiele', c: 0, r: 0, level: 1 }; l.placed.push(e); } const f = s.t.quarters[2].fields.find((f) => !l.placed.some((x) => x !== e && Math.abs(x.c - f.c) < 2 && Math.abs(x.r - f.r) < 2)); e.c = f.c; e.r = f.r; s.scene.restart({ quiet: true });`);
  await p.waitForTimeout(300);
  await ready();
  await g(`s.closeCard(false); s.openOverview(false);`);
  await frames();
  const vor = await g(`return { r: s.readyIn(2), stadt: window.__save().stadt };`);
  const at = await g(`return s.overviewBtns.find((k) => k.kind === 'collect' && k.id === 'markt') ?? null;`);
  check(!!at && vor.r.till && vor.r.goods > 0, 'Im Viertel warten Eis und eine Marktkasse', vor);
  if (at) await tap(at);
  await until(`return window.__save().city.tally.made.eis >= 20;`, 8000);
  const nach = await g(`return { stadt: window.__save().stadt, busy: s.busy, till: s.readyIn(2).till };`);
  check(nach.busy && nach.stadt > vor.stadt && !nach.till, 'Das Fest beginnt, und das Geld der Marktkasse ist trotzdem da', { vor, nach });
  // Der Neuaufbau mit dem Fest läuft ungestört durch.
  check(!!(await until(`return s.sys.settings.status === 5 && !!s.festBox;`)), 'Danach feiert das Viertel');
});

await run('jacki', async () => {
  await seed(town({
    mode: 'hof', know: 5, news: 5, stadt: 3000, miles: ['hof-sterne'], ...shop({ stars: 22, upgrades: {} }), shops: {},
    city: city({ goals: goals(0), shipped: ['hof'], built: { kuhweide: 1 }, stock: { rohmilch: 3 }, made: { kuhweide: 0 }, ramp: { holz: 12 }, board: [], plans: [], tally: { orders: 1, ordersWith: {}, delivered: {}, made: { rohmilch: 5 }, rush: 0 } }),
    story: { prolog: 'gesehen', later: 0, moments: [], notes: [], cards: [], handover: 9 },
  }));
  // Der Ratzenkönig war schon da: Jacki schickt zum Bauhof.
  await g(`s.handRat = true;`);
  check(!!(await until(`return s.handNow?.key === 'wachhaus';`)), 'Jacki schickt für das Wachhaus zum Bauhof', await g(`return s.handNow;`));
  await g(`s.stopFly();`);
  await tap(await house('kuhweide', 0.9));
  await until(`return s.card?.id === 'haus' && s.handNow?.key !== 'wachhaus' && s.handNow;`, 12000);
  const r = await g(`const f = s.hand?.finger; const to = f?.to; const at = typeof to === 'function' ? to() : to ?? null; return { key: s.handNow?.key, zu: s.closeAt, finger: at, knopf: s.hubBtns.map((k) => k.id) };`);
  check(r.key === 'wachhaus:zu' && !r.knopf.includes('oeffnen'), 'Auf dem Blatt der Kuhweide bittet Jacki, es zu schließen', r);
  await shot('jacki');
  if (r.zu) await tap(r.zu);
  check(!!(await until(`return !s.card && s.handNow?.key === 'wachhaus';`)), 'Danach geht es am Bauhof weiter', await g(`return s.handNow;`));
  await g(`s.openHouse(window.__town.layout.placed.find((x) => x.id === 'bauhof'));`);
  check(!!(await until(`return s.handNow?.key === 'wachhaus:oeffnen';`)), 'Auf dem Blatt des Bauhofs zeigt sie auf „Öffnen“', await g(`return [s.handNow, s.hubBtns.map((k) => k.id)];`));
});

await run('eule', async () => {
  await seed(town({ city: city({ built: { bauernhaus: 1, kuhweide: 1, laterne: 1 } }) }));
  await g(`const l = window.__town.layout; const i = l.stock.findIndex((x) => x.id === 'laterne'); if (i >= 0) { s.pick = { kind: 'buy', id: 'laterne' }; const f = s.probeBuild().free; s.pick = null; l.stock.splice(i, 1); l.placed.push({ uid: l.uid++, id: 'laterne', c: f.c, r: f.r, level: 1 }); } s.layoutChanged();`);
  await until(`return s.leben?.beasts.some((x) => x.tier.id === 'eule');`);
  await g(`s.closeCard(false);`);
  const tipp = async (hoch) => {
    const at = await g(`s.closeCard(false); s.leben.sayBox?.box.destroy(); s.leben.sayBox = null; const e = s.leben.beasts.find((x) => x.tier.id === 'eule'); s.setView(e.home.x, e.home.y - 40, 1.2); const q = s.toScreen(e.home.x, e.home.y); return { x: q.x, y: q.y - (${hoch} < 0 ? e.lift + 8 : ${hoch}) * s.view.z };`);
    await frames();
    await tap(at);
    await until(`return s.card || s.leben.saying;`, 8000);
    return g(`return { blatt: s.card?.id ?? null, sagt: s.leben.saying };`);
  };
  const unten = await tipp(20);
  check(unten.blatt === 'haus' && !unten.sagt, 'Ein Tipp auf die Laterne öffnet ihr Blatt', unten);
  const oben = await tipp(-1);
  check(!oben.blatt && !!oben.sagt, 'Ein Tipp oben auf die Eule: Sie antwortet', oben);
});

await run('eier', async () => {
  // Karfreitag, 26. März 2027, 20 Uhr
  const at = Date.UTC(2027, 2, 26, 19);
  await seed(town({ ...shop({ taler: 9000, tillAt: at }), city: city({ rampAt: at }) }), { at });
  const eggs = `s.hunt.eggs.filter((e) => !e.gone && s.bilder.dinge.has(e.o))`;
  const n0 = await g(`return ${eggs}.length;`);
  check(n0 === 5, 'Karfreitag: fünf Eier sind versteckt', n0);
  // Zwei davon gefunden, drei bleiben liegen.
  for (let k = 0; k < 2; k++) {
    const e = await g(`const e = ${eggs}[0]; s.setView(e.x, e.fy - 10, 1.6); const q = s.toScreen(e.x, e.fy - 8); return { ...q, i: e.i };`);
    await frames();
    await tap(e);
    await until(`return s.hunt.eggs.find((x) => x.i === ${e.i}).gone;`, 8000);
  }
  const alt = await g(`return { n: ${eggs}.length, at: ${eggs}.map((e) => [e.x, e.fy].join()), offen: window.__fest.festHunt().open.length };`);
  check(alt.n === 3 && alt.offen === 3, 'Zwei gefunden, drei liegen noch da', alt);
  // Die App lag über Nacht im Hintergrund, ohne neu zu laden.
  await p.evaluate((ms) => {
    let vis = 'hidden';
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => vis });
    document.dispatchEvent(new Event('visibilitychange'));
    window.__plus += ms;
    vis = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
  }, 12 * HOUR);
  const da = await until(`return ${eggs}.length === 5;`, 20000);
  const neu = await g(`return { n: ${eggs}.length, at: ${eggs}.map((e) => [e.x, e.fy].join()), offen: window.__fest.festHunt().open.length, dinge: [...s.bilder.dinge].filter((d) => d.etikett === 'osterei').length };`);
  check(!!da && neu.offen === 5 && neu.dinge === 5, 'Am nächsten Tag liegen fünf neue Eier auf derselben offenen Karte, die alten sind weg', neu);
  check(neu.at.some((x) => !alt.at.includes(x)), 'An neuen Plätzen', { alt: alt.at, neu: neu.at });
  // Sie sind nur im nahen Zoom zu sehen und lassen sich finden.
  await g(`s.closeCard(false); s.setView(s.view.x, s.view.y, 0.6);`);
  await frames();
  check(await g(`return ${eggs}.every((e) => e.o.alpha === 0);`), 'Aus der Ferne sind sie nicht zu sehen');
  const e = await g(`const e = ${eggs}[0]; s.setView(e.x, e.fy - 10, 1.6); const q = s.toScreen(e.x, e.fy - 8); return { ...q, i: e.i };`);
  await frames();
  await shot('eier');
  await tap(e);
  check(!!(await until(`return window.__fest.festHunt().got === 1 && ${eggs}.length === 4;`, 8000)), 'Eins davon gefunden zählt für heute', await g(`return window.__fest.festHunt();`));
  check((await g(`window.__game.scene.getScene('Map').huntDay?.(); return ${eggs}.length;`)) === 4, 'Am selben Tag wird nichts neu versteckt');
});

const miss = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(!miss.length, 'Keine fehlenden Übersetzungen', miss);
check(!errs.length, 'Keine Seitenfehler', errs.slice(0, 4));
console.log('missing', miss, 'errors', errs);
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
