// Behobene Fehler rund um den Laden, jeder erst nachgestellt und dann behoben (die Regeln ohne Browser prüft `tests/repariert_b.ts`):
//  sortierer  Wartet ein Nörgler oder Bio-Kundschaft, räumt der Sortierer zuerst die Packung ein, die ihnen passt, nicht irgendeine der Sorte.
//  wand       Auf langen Handys passen die Bestellzettel ganz auf die Pinnwand.
//  pause      Wer Ware in der Pause loslässt, findet sie danach da, wo sie war. Der Lohn fürs Einräumen geht nicht verloren.
//  wagen      Im Biomarkt zählt eine Packung nicht für zwei Kunden: Der Wagen bringt die fehlende Sorte immer mit.
//  kontrolle  Der Kontrolleur wartet, bis die Hand leer ist: Tonne ist in Ordnung, zurück ins Regal ist gefunden, ewig festhalten hilft nicht.
//  vor        Die Vorbestellung kommt pünktlich und wird um 15 Uhr abgeholt, auch wenn morgens viel los ist.
//  pleite     Zwei Finger auf „Stadtkasse gleicht aus“ zahlen einmal. Kein Text liegt unter einem Knopf.
//  gehilfe    Der Molkerei-Gehilfe nimmt nicht die letzte Bio-Milch, auf die jemand wartet, weder aus dem Regal noch aus der Lieferzone.
//  schule     Im neuen Bahnhofsmarkt bestellt die Schulklasse, was auf der Karte steht.
//  cafe       Wer jedes Café beliefert, bekommt den Erfolg auch vor dem Liefervertrag.
//  jaeger     Die Morgentafel sagt, wann der Schnäppchenjäger kommt.
//  fest       Lebkuchenmilch vom Advent ist an Silvester gewöhnliche Milch.
//  tier       Das Ladentier sitzt nach einem Doppeltipp wieder auf seinem Platz.
//  depot      Das Lieferdepot bringt im Schnitt genau so viel mehr, wie auf dem Blatt steht. Neuladen bringt keinen Vorteil.
//   node tests/repariert_b.mjs <port|land> <de|en|es|ru> [nur diese Prüfungen, mit Komma]   Bilder nach /tmp/t (RB<p|l>_<sprache>_*.png)
// Endet mit „ALLES OK“, sonst mit einer Zeile je FEHLER.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [fmt = 'land', L = 'de', only = ''] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
mkdirSync('/tmp/t', { recursive: true });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
/** Eine Seite. `at`: Die Uhr der Seite steht auf diesem Zeitpunkt (Berlin), für die Feste. */
let p;
const seite = async (at = 0) => {
  await p?.context().close();
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin' });
  if (at) await ctx.addInitScript((t) => { const Real = Date, off = t - Real.now(); class S extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } } window.Date = S; }, at);
  p = await ctx.newPage();
  p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
};
const S = `window.__game.scene.getScene('Game')`;
const g = (code) => p.evaluate(`(() => { const s = ${S}; ${code} })()`);
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const shot = (n) => p.screenshot({ path: `/tmp/t/RB${fmt[0]}_${L}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
/** Wartet auf einen Zustand des Spiels statt auf die Uhr. Gezählt werden die Nachfragen, nicht die Sekunden (siehe `tests/logik.mjs`). */
const until = async (code, what, ms = 20000) => {
  for (let left = ms; left > 0; left -= 60) { if (await p.evaluate(`(() => { const s = ${S}; ${code} })()`)) return true; await p.waitForTimeout(60); }
  check(false, `Wartezeit vorbei: ${what}`);
  return false;
};
const shop = (o) => ({ day: 1, stars: 0, seen: 15, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
// Alle Jacki-Momente gelten als gesehen: Sonst hielte eine Blase im Spieltag die Uhr an.
const MOMENTE = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'khelfer', 'joghurt', 'gross', 'ereignis', 'pfand', 'stamm', 'schnapper', 'noergler', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 1, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, heuteSeen: true, music: 0, sound: 0, lang: L,
  story: { prolog: 'gesehen', later: 0, moments: MOMENTE, notes: [], cards: [], handover: 99 }, ...shop({}), ...o });
const hof = (o) => v3({ day: 9, stars: 14, know: 8, taler: 300, stock: { vollmilch: [5, 6, 8] }, ...o });
const MARKETS = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
/** Ein späterer Markt: Alle davor sind geschafft. */
const markt = (mode, o) => { const vor = MARKETS.slice(0, MARKETS.indexOf(mode)); return v3({ mode, know: 15, day: 9, stars: 8, taler: 900, miles: vor.map((m) => `${m}-sterne`), shops: Object.fromEntries(vor.map((m) => [m, shop({ stars: 30 })])), ...o }); };
/** Lädt einen Spielstand. `titel`: ohne Jacki, Feste und Tageskarten, wie bei den älteren Prüfläufen. */
const seed = async (s, titel = true) => {
  const url = URL0 + (titel ? '?titel' : '');
  await p.goto(url);
  await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(url);
  await p.waitForFunction(() => !!window.__game && window.__game.scene.scenes.length > 3 && window.__game.scene.getScenes(true).some((s) => ['Menu', 'Map'].includes(s.scene.key)), null, { timeout: 60000 });
  await p.waitForTimeout(300);
};
const start = async (key, data) => {
  await p.evaluate(([k, d]) => { window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]);
  await p.waitForFunction((k) => window.__game.scene.isActive(k) && window.__game.scene.getScene(k).sys.settings.status === 5, key, { timeout: 60000 });
  await p.waitForTimeout(300);
};
/** Blättert die Tafel vor der Schicht weg. */
const begin = async () => {
  for (let k = 0; k < 12; k++) {
    if (await g(`return s.running;`)) return;
    const at = await g(`const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null;`);
    if (at) { const q = await page(at); await p.mouse.click(q.x, q.y); }
    await p.waitForTimeout(300);
  }
  await until(`return s.running;`, 'Schicht beginnt');
};
/**
 * Der Laden steht still und ist leer: Nichts kommt von selbst, die Uhr läuft nur mit `lauf()`. So hängt keine Prüfung an der
 * Geschwindigkeit des Rechners. Ziehen, Tippen und Bewegungen gehen weiter.
 */
const still = () => g(`s.sys.sceneUpdate = () => {}; s.orderIn = s.stammIn = s.vorIn = s.testIn = s.deliveryIn = s.tickIn = 9999; s.inspectAt = s.outageAt = s.visitAt = Infinity; s.visitState = 3; s.grafLeft = 0;
  s.event = s.event2 = null; s.tripleNext = false; s.wishes = []; s.cafes = []; s.trains = []; s.combo = 0; s.leer = () => { s.orders.forEach((o, i) => { if (o) { o.box.destroy(); s.orders[i] = null; } }); s.items.forEach((i) => i.destroy()); s.items = []; s.shelves.forEach((q) => { q.items.forEach((i) => i.destroy()); q.items = []; s.refreshShelf(q); }); };
  s.lauf = (sek) => { for (let n = Math.round(sek * 60); n > 0; n--) s.step(1 / 60); };
  s.ins = (p, life, bio) => { const sh = s.stockOf(p); s.spawn(p, life, 0, 0, 100, 400, 0, false, !!bio); const it = s.items.pop(); s.tweens.killTweensOf(it); it.st = 'shelf'; it.shelf = sh; sh.items.push(it); s.relayout(sh); return it; };
  s.hin = (p, life, x, y, bio) => { s.spawn(p, life, x, y, x, y, 0, false, !!bio); const it = s.items[s.items.length - 1]; s.tweens.killTweensOf(it); it.st = 'pile'; it.setPosition(x, y).setScale(1).setAngle(0); return it; };
  s.will = (slot, kind, p, n) => s.addOrder({ slot, kind, counts: [[p, n]], pay: 20, max: 60, patience: 60, title: 'x', face: 'face_' + slot });
  s.leer();`);
/** Nimmt die Ware an diesem Platz mit der Maus und hält sie über `to`. */
const zieh = async (from, to) => {
  await p.waitForTimeout(250);
  const a = await page(await g(from)), z = await page(await g(to));
  await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + z.x) / 2, (a.y + z.y) / 2, { steps: 5 }); await p.mouse.move(z.x, z.y, { steps: 5 });
  await until(`return s.children.list.some(o => o.st === 'drag');`, 'Ware in der Hand');
};
const TONNE = `return { x: s.trashImg.x, y: s.trashImg.y };`;
/** Alle Texte und Knöpfe einer Szene mit ihrem Platz, so groß wie auf dem Bild. */
const teile = (key) => p.evaluate((key) => {
  const out = [];
  const walk = (o, box) => { if (!o.visible) return; if (o.type === 'Text' && o.text) { const r = o.getBounds(); out.push({ t: o.text, x: r.x, y: r.y, w: r.width, h: r.height, box }); } if (o.type === 'Container') { const kn = o.input?.enabled ? { x: o.x - o.displayWidth / 2, y: o.y - o.displayHeight / 2, w: o.displayWidth, h: o.displayHeight } : box; o.list.forEach((c) => walk(c, kn)); } };
  window.__game.scene.getScene(key).children.list.forEach((o) => walk(o, null));
  return out;
}, key);
const tr = (de, ...a) => p.evaluate(([de, a]) => window.__sichern.tr(de, ...a), [de, a]);
const run = async (id, f) => { if (only && !only.split(',').includes(id)) return; console.log(`-- ${id}`); await f(); };
await seite();

await run('sortierer', async () => {
  const up = { s_milch: 1, s_milch_mhd: 1 };
  await seed(markt('bio', { upgrades: up }));
  await start('Game'); await begin(); await still();
  // Zwei Packungen derselben Sorte liegen da, die alte zuerst. Wer wartet, will die andere.
  const r = await g(`const so = s.sorters[0], p = s.products.find((x) => x.group === so.group);
    const greift = (kind, alt, neu) => { s.leer(); if (kind) s.will(0, kind, p, 1); s.hin(p, alt[0], 200, 500, alt[1]); s.hin(p, neu[0], 300, 500, neu[1]); s.sorterStep(so); return s.stockOf(p).items.map((i) => i.life).join(); };
    return { mhd: so.mhd, noergler: greift('noergler', [2, false], [8, false]), bio: greift('bio', [2, false], [6, true]), normal: greift('normal', [2, false], [8, false]), ohne: greift('', [2, false], [8, false]) };`);
  check(r.mhd >= 2 && r.noergler === '8', 'Ein Nörgler wartet: Der Sortierer nimmt zuerst die frische Packung', r);
  check(r.bio === '6', 'Bio-Kundschaft wartet: Der Sortierer nimmt zuerst die Packung mit Blatt', r);
  check(r.normal === '2' && r.ohne === '2', 'Sonst nimmt er wie immer zuerst, was als Nächstes verdirbt', r);
});

await run('wand', async () => {
  // Ein langes Handy im Hochformat, quer das gewohnte Bild.
  if (fmt === 'port') await p.setViewportSize({ width: 390, height: 844 });
  await seed(hof({}));
  await start('Game'); await begin(); await still();
  await g(`s.will(0, 'normal', s.products[0], 1); s.will(1, 'normal', s.products[1], 2); s.updateOrders(0);`);
  await until(`return s.orders[1].box.alpha === 1 && !s.tweens.getTweensOf(s.orders[1].box).some((t) => t.isPlaying());`, 'Die Zettel hängen');
  await shot('wand');
  // Zwischen den beiden Zetteln ist die Wand zu sehen, bis dicht an die Ober- und Unterkante der Zettel. Danach kommt ihr Rahmen,
  // 10 Punkte breit: Darauf liegt ein Zettel höchstens zur Hälfte, auf die Tapete ragt er nie.
  const r = await g(`const o = s.orders[0].box, q = s.orders[1].box, x = Math.round((o.x + o.width / 2 + q.x - q.width / 2) / 2);
    const oben = Math.round(o.y - o.height / 2), unten = Math.round(o.y + o.height / 2), ab = oben - 8, n = unten + 8 - ab;
    return new Promise((ok) => s.game.renderer.snapshotArea(x - 3, ab, 6, n, (img) => { const c = document.createElement('canvas'); c.width = 6; c.height = n; const k = c.getContext('2d'); k.drawImage(img, 0, 0); const d = k.getImageData(0, 0, 6, n).data;
      const farbe = (y) => [0, 1, 2].map((i) => { let m = 0; for (let j = 0; j < 6; j++) m += d[((y - ab) * 6 + j) * 4 + i] / 6; return m; }), wand = farbe(Math.round(o.y - 20));
      const gleich = (y) => Math.max(...farbe(y).map((v, i) => Math.abs(v - wand[i]))) < 45;
      let von = oben - 8, bis = unten + 7; while (von < o.y && !gleich(von)) von++; while (bis > o.y && !gleich(bis)) bis--;
      ok({ h: o.height, wand: wand.map(Math.round), zettel: [oben, unten], von, bis: bis + 1 }); }));`);
  check(r.h >= (fmt === 'port' ? 170 : 150), fmt === 'port' ? 'Auf dem langen Handy sind die Zettel höher' : 'Quer haben die Zettel ihre gewohnte Höhe', r);
  check(r.von - r.zettel[0] <= 5 && r.zettel[1] - r.bis <= 5, 'Die Zettel hängen ganz auf der Pinnwand', r);
  if (fmt === 'port') await p.setViewportSize({ width: VW, height: VH });
});

await run('pause', async () => {
  await seed(hof({ taler: 1000, stock: {} }));
  await start('Game'); await begin(); await still();
  await g(`const z = s.trashImg; s.hin(s.products[0], 7, 220, z.y - 150);`);
  const stand = () => g(`const sv = window.__save(); return { taler: sv.taler, xp: sv.xp, sortiert: s.stats.sorted, regal: s.shelves[0].items.length, zone: s.items.map((i) => i.st).join(), pause: s.paused };`);
  const von = `const i = s.items[0]; return { x: i.x, y: i.y };`, fach = `return s.slotPos(s.shelves[0], 0);`;
  const vorher = await stand();
  await zieh(von, fach);
  await p.keyboard.press('Escape');
  await until(`return s.paused;`, 'Pause');
  await p.mouse.up();
  await until(`return s.items[0]?.st === 'pile' || s.shelves[0].items.length;`, 'Die Ware liegt wieder');
  const weiter = await tr('Weiterspielen'), k = (await teile('Game')).find((x) => x.t === weiter && x.box);
  check(!!k, 'Knopf „Weiterspielen“');
  if (k) { const q = await page({ x: k.box.x + k.box.w / 2, y: k.box.y + k.box.h / 2 }); await p.mouse.click(q.x, q.y); }
  await until(`return !s.paused;`, 'Die Schicht geht weiter');
  const danach = await stand();
  check(danach.sortiert === 0 && danach.regal === 0 && danach.zone === 'pile' && danach.taler === vorher.taler && danach.xp === vorher.xp, 'In der Pause losgelassen: Die Ware liegt wieder in der Lieferzone, nichts ist gezählt', { vorher, danach });
  if (danach.zone !== 'pile') return;
  await zieh(von, fach);
  await p.mouse.up();
  await until(`return s.shelves[0].items.length;`, 'Die Ware ist eingeräumt');
  const ende = await stand();
  check(ende.sortiert === 1 && ende.taler > vorher.taler && ende.xp > vorher.xp, 'Danach bringt das Einräumen seinen Lohn', { vorher, ende });
});

await run('wagen', async () => {
  await seed(markt('bio', { stars: 20, level: 6 }));
  await start('Game'); await begin(); await still();
  const r = await g(`const P = s.products[0]; const lauf = (a, c) => { let da = 0; for (let k = 0; k < 60; k++) { s.leer(); s.ins(P, 6, true); s.will(0, a, P, 1); s.will(1, c, P, 1); s.deliver(); if (s.items.some((i) => i.product === P)) da++; s.tweens.killAll(); } return da; };
    return { bio: lauf('bio', 'normal'), normal: lauf('normal', 'normal'), frisch: lauf('bio', 'noergler') };`);
  check(r.normal === 60, 'Zwei normale Bestellungen, ein Stück im Regal: Der Wagen bringt die Sorte jedes Mal', r);
  check(r.bio === 60 && r.frisch === 60, 'Bio-Kundschaft und eine andere Bestellung, ein Bio-Stück im Regal: Der Wagen bringt die Sorte jedes Mal', r);
});

await run('kontrolle', async () => {
  await seed(hof({ stars: 30, know: 15 }));
  await start('Game'); await begin(); await still();
  const text = await tr('Was hast du da in der Hand?');
  /** Saure Ware liegt im Regal oder in der Lieferzone, der Kontrolleur kündigt sich an, die Ware kommt in die Hand, seine zehn Sekunden laufen ab. */
  const bis = async (wo) => {
    await g(`s.leer(); s.stats.inspect = 0; s.timeLeft = 80; ${wo === 'regal' ? 's.sourLook(s.ins(s.products[0], 4));' : 's.sourLook(s.hin(s.products[0], 4, 220, s.trashImg.y - 150));'} s.shelves.forEach(q => s.refreshShelf(q)); s.inspectAt = 90 - s.timeLeft + 10;`);
    const mitte = `return { x: s.trashImg.x + 170, y: s.trashImg.y - 130 };`;
    await zieh(wo === 'regal' ? `const i = s.shelves[0].items[0]; return { x: i.x, y: i.y };` : `const i = s.items[0]; return { x: i.x, y: i.y };`, mitte);
    return g(`s.lauf(11.5); return { urteil: s.stats.inspect, text: s.inspectText?.text };`);
  };
  const urteil = () => g(`s.lauf(0.1); return s.stats.inspect;`);
  for (const wo of ['regal', 'zone']) {
    const r = await bis(wo);
    check(r.urteil === 0 && r.text === text, `Saures aus ${wo === 'regal' ? 'dem Regal' : 'der Lieferzone'} in der Hand: Er wartet mit dem Urteil und fragt nach`, r);
    if (wo === 'regal') { await p.waitForTimeout(300); await shot('kontrolle'); }
    const t = await page(await g(TONNE));
    await p.mouse.move(t.x, t.y, { steps: 5 }); await p.mouse.up();
    await until(`return !s.children.list.some(o => o.st === 'drag');`, 'Die Hand ist leer');
    check(await urteil() === 1, 'In die Tonne getragen: bestanden');
  }
  await bis('regal');
  await p.mouse.up();
  await until(`return s.shelves[0].items.length === 1;`, 'Die Ware ist zurück im Fach');
  check(await urteil() === -1, 'Zurück ins Regal gelegt: durchgefallen');
  await bis('regal');
  check(await g(`s.lauf(5); return s.stats.inspect;`) === -1, 'Ewig festhalten hilft nicht: nach fünf Sekunden durchgefallen');
  await p.mouse.up();
  await p.waitForTimeout(200);
  // Ohne Saures in der Hand entscheidet er wie immer sofort.
  const gleich = await g(`s.leer(); s.stats.inspect = 0; s.timeLeft = 80; s.ins(s.products[0], 6); s.inspectAt = 20; s.lauf(10.2); return s.stats.inspect;`);
  check(gleich === 1, 'Ordentlicher Laden, leere Hand: nach zehn Sekunden bestanden', gleich);
});

await run('vor', async () => {
  await seed(hof({ stars: 60, know: 15, level: 6, upgrades: { h_kasse: 3, s_milch: 1, s_drinks: 1, s_kuehl: 1 } }));
  await start('Game'); await begin(); await still();
  // Zwölf Morgen mit viel Betrieb: Vor der Vorbestellung drängen drei andere an die Pinnwand.
  const r = await g(`const out = []; s.fine = () => {}; for (let k = 0; k < 12; k++) { s.leer(); s.hearts = 99; s.timeLeft = 90; s.orderIn = 0.5; s.vorIn = 8; s.tickIn = 9999; let kam = 0, ging = 0, drei = 0;
      for (let n = 0; n < 80 * 60 && !ging; n++) { if (s.timeLeft > 82.5) s.orderIn = Math.min(s.orderIn, 2); else if (!kam) s.orderIn = Math.min(s.orderIn, 1); else s.orderIn = 9; s.step(1 / 60); s.hearts = 99; const v = s.orders.some((o) => o?.kind === 'vor'); if (!kam) drei = Math.max(drei, s.orders.filter(Boolean).length); if (v && !kam) { kam = 90 - s.timeLeft; } if (!v && kam) ging = 90 - s.timeLeft; }
      out.push([+kam.toFixed(1), +ging.toFixed(1), drei]); } return out;`);
  check(r.every(([kam]) => kam >= 7.9 && kam <= 8.2), 'Die Vorbestellung kommt jeden Morgen pünktlich um 8:45', r);
  check(r.every(([, ging]) => ging >= 69.8 && ging <= 70.3), 'Bleibt sie hängen, wird sie um 15 Uhr abgeholt', r);
  check(await g(`s.leer(); s.vorIn = Infinity; const a = [s.spawnOrder(), s.spawnOrder(), s.spawnOrder(), s.spawnOrder()]; return a.join();`) === 'true,true,true,false', 'Danach gehören wieder alle drei Plätze der Kundschaft');
});

await run('pleite', async () => {
  const satz = 'Die Kasse ist im Minus. Der Laden ist dicht.', knopf = 'Stadtkasse gleicht aus (−{0})';
  await seed(markt('markt', { taler: -9000, stadt: 40000, day: 8, stars: 12 }), false);
  await start('Game'); await g(`s.startOpen = 0; s.begun = true; s.running = true; s.sys.sceneUpdate = () => {}; Object.assign(s.stats, { served: 12, bonusSales: 12, missed: 0, soured: 0, wrong: 0 }); s.items.concat(s.shelves.flatMap((x) => x.items)).forEach((i) => { i.sour = false; }); s.endDay();`);
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 });
  // Die Feier läuft: Ein Tipp neben die Knöpfe zeigt gleich alles.
  await p.waitForFunction(() => { const f = window.__game.scene.getScene('Shop').feier; return !f?.laeuft || (f.fertig?.(), !f.laeuft); }, null, { timeout: 30000, polling: 300 }).catch(() => {});
  await p.waitForTimeout(800);
  await shot('pleite');
  const lies = async (wo) => {
    const alle = await teile('Shop'), text = await tr(satz), t = alle.find((x) => x.t === text);
    const drauf = t ? alle.filter((x) => x.box && x.box.y < t.y + t.h - 2 && x.box.y + x.box.h > t.y + 2 && x.box.x < t.x + t.w && x.box.x + x.box.w > t.x).map((x) => x.t) : ['fehlt'];
    check(!drauf.length, `Der Satz zur leeren Kasse steht frei (${wo})`, { t, drauf });
    const kn = [...new Map(alle.filter((x) => x.box && x.y > (t?.y ?? 0) - 40 && x.x < (fmt === 'port' ? 720 : 470)).map((x) => [JSON.stringify(x.box), x])).values()];
    // Das Erfolgs-Schild sitzt auf der Naht genau an den Reitern: Erst mehr als ein halber Punkt ist verdeckt.
    const stoesst = (a, c) => Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x) > 0.5 && Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y) > 0.5;
    const eng = kn.flatMap((a, i) => kn.slice(i + 1).filter((c) => stoesst(a.box, c.box)).map((c) => `${a.t} / ${c.t}`));
    check(kn.length >= 3 && !eng.length && kn.every((x) => x.box.y + x.box.h <= (fmt === 'port' ? 1280 : 682)), `Die Knöpfe liegen nebeneinander auf dem Papier (${wo})`, { eng, kn: kn.map((x) => [x.t, x.box]) });
  };
  await lies('am Abend');
  const vor = await sv(), schuld = -vor.taler;
  // Beide Finger landen im selben Bild, bevor der Laden sich neu aufbaut.
  const zahl = String(schuld).replace(/\B(?=(\d{3})+$)/g, { en: ',', ru: '\u00a0' }[L] ?? '.');
  const name = await tr(knopf, zahl), k = (await teile('Shop')).find((x) => x.t === name);
  check(!!k, 'Der Knopf zum Ausgleichen ist da', name);
  const q = await page({ x: k.box.x + k.box.w / 2, y: k.box.y + k.box.h / 2 });
  await p.evaluate((q) => { const c = window.__game.canvas; for (let k = 0; k < 2; k++) for (const t of ['mousemove', 'mousedown', 'mouseup']) c.dispatchEvent(new MouseEvent(t, { clientX: q.x, clientY: q.y, button: 0, buttons: t === 'mousedown' ? 1 : 0, bubbles: true, cancelable: true })); }, q);
  await p.waitForTimeout(700);
  const nach = await sv();
  check(schuld > 0 && nach.taler === 0 && nach.stadt === vor.stadt - schuld && nach.stars === 15 && nach.day === 9, 'Zwei Finger gleichen die Schuld einmal aus, der Tag zählt einmal', { schuld, vor: [vor.stadt, vor.stars, vor.day], nach: [nach.taler, nach.stadt, nach.stars, nach.day] });
  // Beim Besuch über die Karte sieht es genauso aufgeräumt aus.
  await seed(markt('markt', { taler: -400, stadt: 5000, day: 8, stars: 12 }));
  await p.evaluate(() => { window.__town.play(window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor')); });
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 }); await p.waitForTimeout(700);
  // Ein Schild, das gerade aufspringt, ist kurz größer als sein Platz.
  await p.waitForFunction(() => { const s = window.__game.scene.getScene('Shop'); return !s.children.list.some((o) => o.name === 'meldung' && s.tweens.getTweensOf(o).some((t) => t.isPlaying())); }, null, { timeout: 30000, polling: 100 });
  await shot('pleite_besuch');
  await lies('beim Besuch');
});

await run('gehilfe', async () => {
  await seed(markt('bio', { stars: 20, level: 6, upgrades: { h_molkerei: 1 } }));
  await start('Game'); await begin(); await still();
  // Regal: Bio 2 Stunden und normal 3 Stunden, dazu eine Bestellung über ein Stück.
  const r = await g(`const id = window.__game.scene.getScene('Game').stations.length; const m = s.products.find((x) => x.main) ?? s.products[0];
    const lauf = (kind, extra) => { s.leer(); s.stations.forEach((x) => { x.left = 0; }); s.ins(m, 2, true); s.ins(m, 3, false); if (extra) s.ins(m, 3, true); if (kind) s.will(0, kind, m, 1); s.updateOrders(0); const vor = s.orders[0]?.ready; const nahm = s.molkereiStep(); s.updateOrders(0); return { vor, nahm, nach: s.orders[0]?.ready, regal: s.stockOf(m).items.map((i) => (i.bio ? 'b' : 'n') + i.life).join() }; };
    return { maschinen: id, sorte: m.id, bio: lauf('bio', false), bioMehr: lauf('bio', true), schnapper: lauf('schnapper', false), ohne: lauf('', false) };`);
  check(r.maschinen > 0 && r.bio.vor && r.bio.nach && r.bio.regal.includes('b2'), 'Der Gehilfe lässt die letzte Bio-Milch für die Bio-Kundschaft stehen', r);
  check(r.bioMehr.nahm && r.bioMehr.nach && r.ohne.nahm, 'Ist genug da oder wartet niemand, arbeitet er weiter', r);
  check(r.schnapper.vor === r.schnapper.nach, 'Auch dem Schnäppchenjäger nimmt er nichts weg', r);
  // Dasselbe, wenn die Milch noch in der Lieferzone liegt.
  const z = await g(`const m = s.products.find((x) => x.main) ?? s.products[0];
    const lauf = (zone, regal, will) => { s.leer(); s.stations.forEach((x) => { x.left = 0; }); zone.forEach(([l, b], i) => s.hin(m, l, 200 + 70 * i, s.trashImg.y - 150, b)); regal.forEach(([l, b]) => s.ins(m, l, b)); will.forEach((k, i) => s.will(i, k, m, 1)); s.updateOrders(0); return s.molkereiStep(); };
    return { bio: lauf([[2, true]], [[4, false]], ['bio']), normal: lauf([[2, false]], [], ['normal']), zwei: lauf([[2, false]], [[4, false]], ['normal', 'normal']), genug: lauf([[2, true], [2, true]], [], ['bio']), niemand: lauf([[2, true]], [], []) };`);
  check(!z.bio && !z.normal && !z.zwei, 'Auch aus der Lieferzone nimmt er nicht die letzte Milch, auf die jemand wartet', z);
  check(z.genug && z.niemand, 'Ist in der Lieferzone genug da oder wartet niemand, arbeitet er weiter', z);
});

await run('schule', async () => {
  await seed(markt('bahnhof', { stars: 3, day: 2, level: 0 }));
  await start('Game'); await begin(); await still();
  const r = await g(`const e = s.event = { id: 'schule' }; const n = {}; for (let k = 0; k < 150; k++) { s.leer(); s.spawnOrder(); s.orders.filter((o) => o && o.needs.length === 1).forEach((o) => { n[o.needs[0].product.id] = (n[o.needs[0].product.id] ?? 0) + 1; }); }
    s.leer(); const tr = window.__sichern.tr; return { n, text: s.eventDesc(e), da: s.products.map((x) => [x.id, tr(x.name)]) };`);
  const oft = Object.entries(r.n).sort((a, c) => c[1] - a[1])[0][0];
  check(r.text.includes(r.da.find(([id]) => id === oft)?.[1] ?? '?'), 'Die Schulklasse bestellt vor allem die Sorte, die angekündigt ist', r);
});

await run('cafe', async () => {
  for (const [stars, cafes, closed, soll] of [[2, 1, false, true], [2, 1, true, false], [2, 0, false, false], [4, 1, false, true]]) {
    await seed(markt('gross', { stars, day: 3 }));
    await start('Game'); await begin(); await still();
    const n = await g(`s.stats.served = 9; s.stats.cafes = ${cafes}; const n = s.stats.cafeTotal; s.endDay(${closed}); return n;`);
    await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 });
    const st = await p.evaluate(() => ({ da: window.__save().erfolge.includes('vertrag'), praemie: window.__game.scene.getScene('Shop').stats.contract }));
    check(n === 1 && st.da === soll && (stars > 3 ? st.praemie > 0 : !(st.praemie > 0)), `${cafes} von 1 Café beliefert${closed ? ', Laden vorzeitig geschlossen' : ''}, ${stars} Sterne: ${soll ? 'Erfolg' : 'kein Erfolg'}`, { n, ...st });
  }
});

await run('jaeger', async () => {
  const VOR = ['ordnung', 'eil', 'khelfer', 'joghurt', 'gross', 'ereignis', 'pfand', 'stamm'];
  for (const [da, id] of [[VOR, 'schnapper'], [[...VOR, 'schnapper'], 'noergler']]) {
    await seed(hof({ stars: 14, day: 9, lern: { da, tag: '', alt: false }, story: { prolog: 'gesehen', later: 0, moments: MOMENTE.filter((x) => x !== id), notes: [], cards: [], handover: 0 } }), false);
    await start('Game');
    await until(`return !!s.startOpen;`, 'Die Morgentafel');
    await p.waitForTimeout(700);
    const hin = await p.evaluate(() => window.__lernen.lt('Kommt, sobald rote Ware im Regal liegt')), name = await p.evaluate((id) => window.__lernen.lt(window.__lernen.lektion(id).name), id);
    const alle = await teile('Game'), h = alle.find((x) => x.t === hin), n = alle.find((x) => x.t === name);
    if (id === 'schnapper') {
      await shot('jaeger');
      check(await g(`return s.lektion;`) === id && !!h && !!n && h.y > n.y && h.x >= 0 && h.x + h.w <= (fmt === 'port' ? 720 : 1280), 'Unter „Schnäppchenjäger“ steht, wann er kommt', { h, n });
      check(!!h && await g(`const t = s.children.list.filter((o) => o.depth === 4002 && o.type === 'Text' && o.visible).map((o) => o.getBounds()); const k = s.tisch?.stand ?? []; const h = s.children.list.find((o) => o.type === 'Text' && o.text === ${JSON.stringify(hin)}).getBounds(); return !t.some((r) => !(r.x === h.x && r.y === h.y) && r.y < h.bottom - 4 && r.bottom > h.y + 4 && r.x < h.right && r.right > h.x) && !k.some((c) => c.y - c.h / 2 < h.bottom && c.y + c.h / 2 > h.y);`), 'Der Zusatz liegt auf nichts anderem', { h, n });
    } else check(await g(`return s.lektion;`) === id && !h, 'Bei den anderen Lektionen steht kein Zusatz', { h });
  }
});

await run('fest', async () => {
  const tag = (m, d) => Date.UTC(2026, m - 1, d, 11);
  const regal = () => g(`return s.shelves.flatMap((x) => x.items.map((i) => i.product.id + ' ' + i.life + ' ' + (i.fest ?? '-')));`);
  // Am 26. Dezember bleibt Lebkuchenmilch übrig.
  await seite(tag(12, 26));
  await seed(hof({ stars: 8, know: 5, stock: { vollmilch: [308] }, stockFest: 'advent-2026' }), false);
  await start('Game');
  const a = await regal();
  await g(`s.startOpen = 0; s.begun = true; s.running = true; s.sys.sceneUpdate = () => {}; s.stats.served = 9; s.endDay();`);
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 });
  const abend = await sv();
  check(a.join() === 'vollmilch 8 advent' && abend.stock.vollmilch.join() === '307' && abend.stockFest === 'advent-2026', 'Im Advent bleibt Lebkuchenmilch über Nacht Lebkuchenmilch', { a, stock: abend.stock, fest: abend.stockFest });
  await seite(tag(12, 27));
  await seed({ ...abend, lang: L }, false);
  await start('Game');
  check((await regal()).join() === 'vollmilch 7 -', 'Am 27. Dezember ist sie gewöhnliche Milch und keine Glücksmilch', await regal());
  // Glücksmilch von heute bleibt es morgen.
  await seed({ ...abend, stockFest: 'silvester-2026' }, false);
  await start('Game');
  check((await regal()).join() === 'vollmilch 7 silvester', 'Glücksmilch bleibt an Silvester Glücksmilch', await regal());
  await seite();
});

await run('tier', async () => {
  await seed(markt('dorf', { stars: 30, day: 12, lern: { da: MOMENTE, tag: '', alt: true }, leben: { namen: { hof: 1, dorf: 2 } } }), false);
  await start('Game'); await begin(); await still();
  check(await g(`return !!s.sill;`), 'Das Ladentier sitzt auf der Fensterbank');
  // Der zweite Tipp kommt, während es gerade hochspringt.
  await g(`s.sill.hello();`);
  await until(`return s.sill.img.y < s.sill.host.y - 3;`, 'Es springt');
  await g(`s.sill.hello();`);
  await until(`return !s.tweens.getTweensOf(s.sill.img).length;`, 'Es sitzt wieder');
  const r = await g(`return [s.sill.img.y, s.sill.host.y];`);
  check(Math.abs(r[0] - r[1]) < 0.01, 'Nach dem Doppeltipp sitzt es auf seinem alten Platz', r);
});

await run('depot', async () => {
  const stadt = (level, rest = 0) => ({ goals: MARKETS.map(() => true), built: { depot: 1 }, town: { v: 1, placed: [], stock: [{ id: 'depot', level }] }, depotRest: rest });
  /** Zwanzig Lieferungen in leere Regale: so viele Stücke bringt der Wagen zusammen. */
  const fahrten = (n = 20) => g(`let sum = 0; for (let k = 0; k < ${n}; k++) { s.leer(); s.deliver(); sum += s.items.length; s.tweens.killAll(); } return { sum, cb: s.cb.delivery, rest: s.depotRest };`);
  const laden = async (city) => { await seed(hof({ stars: 30, know: 15, level: 6, upgrades: { regal: 3 }, miles: ['hof-sterne'], stock: {}, city })); await start('Game'); await begin(); await still(); };
  await laden(undefined);
  const ohne = await fahrten();
  for (const [level, soll] of [[1, 20], [2, 22], [9, 36]]) {
    await laden(stadt(level));
    const mit = await fahrten();
    check(mit.sum - ohne.sum === soll, `Depot Stufe ${level}: zwanzig Lieferungen bringen ${soll} Stück mehr`, { ohne, mit });
  }
  // Das angefangene Stück: Nach dem Drehen geht es weiter, ein Neubeginn des Tags fängt wieder mit dem Stand vom Morgen an.
  const a = await fahrten(2);
  await start('Game'); await begin(); await still();
  const neu = await g(`return s.depotRest;`);
  check(Math.abs(a.rest - 0.6) < 1e-6 && neu === 0, 'Wer den Tag neu beginnt, hat keinen Vorteil', { a, neu });
  await fahrten(2);
  await p.setViewportSize({ width: VH, height: VW });
  await until(`return s.scale.width === ${VH > VW ? 1280 : 720} && s.sys.settings.status === 5 && s.running;`, 'Der Laden steht gedreht');
  const gedreht = await g(`return s.depotRest;`);
  await p.setViewportSize({ width: VW, height: VH });
  await until(`return s.scale.width === ${VW} && s.sys.settings.status === 5 && s.running;`, 'Der Laden steht wieder');
  check(Math.abs(gedreht - 0.6) < 1e-6, 'Nach dem Drehen zählt es weiter', gedreht);
  await still();
  await g(`s.stats.served = 9; s.endDay();`);
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 });
  check(Math.abs((await sv()).city.depotRest - 0.6) < 1e-6, 'Am Abend wird es gesichert', (await sv()).city.depotRest);
});

const miss = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(!miss.length, 'Keine fehlenden Übersetzungen', miss);
check(!errs.length, 'Keine Seitenfehler', errs.slice(0, 4));
console.log('missing', miss, 'errors', errs);
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
