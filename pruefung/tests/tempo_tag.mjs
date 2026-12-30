// Der Spieltag läuft flüssiger (seit 0.99.14), im Browser: Was dabei kaputtgehen könnte.
//   node tests/tempo_tag.mjs <port|land>     (URL= für einen anderen Build)
// 1. Balken der Kopfleiste: Jeder hat sein eigenes Bild und wird nur neu gemalt, wenn er sich bewegt. Die Uhr rückt in ganzen Bildpunkten
//    des Geräts. Leere Balken sind leer, volle sind im Bild zu sehen.
// 2. Runde Enden laufender Balken: wenige Punkte, höchstens 0,02 Spielpunkte neben dem Kreis, kein Bogen von Phaser mehr.
// 3. Bestellzettel: Die Rinne bleibt stehen, nur der Geduldsbalken wird neu gemalt.
// 4. Ware: kein unsichtbarer Text mehr.
// 5. Durchsichtige Flächen: Mittags sind Abendrot und Schatten unsichtbar, morgens, abends und beim Stromausfall sind sie da.
// 6. Kundschaft geht heim: Ihre Bilder werden weiter gemalt. Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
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
// Diese Prüfung liest WebGL-Pixel und zählt die vom WebGL-Renderer wiederholten Pfade.
const url = new URL(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html');
url.searchParams.set('grafik', 'webgl');
await p.goto(url.href);
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, save);
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 60000 });

// Den Spieltag starten: Die Tafeln davor werden weggetippt, bis die Schicht läuft.
await p.evaluate(() => window.__game.scene.getScene('Map').scene.start('Game'));
await p.waitForFunction(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').sys.settings.status === 5, null, { timeout: 60000 });
await p.waitForFunction(() => {
  const s = window.__game.scene.getScene('Game');
  if (s.running) return true;
  const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input?.enabled);
  if (c) c.emit('pointerdown');
  return false;
}, null, { timeout: 60000, polling: 300 });
// Ein paar Bilder laufen lassen, bis Ware geliefert ist: Dann steht alles, was geprüft wird.
await p.waitForFunction(() => { const s = window.__game.scene.getScene('Game'); return s.items.length > 0 && s.items.every((it) => it.st !== 'fly'); }, null, { timeout: 60000 });

const r = await p.evaluate(() => {
  const g = window.__game;
  const s = g.scene.getScene('Game');
  const S = window.__hidpi.factor();
  // plastik.fuellung besteht beim aktuellen Stil aus Schatten und Farbfläche.
  // Im einfachen Stil gibt es nur die Farbfläche.
  const out = { S, sollPfade: window.__stil.da() ? 2 : 1 };
  g.loop.sleep();
  // Wie oft jedes Bild geleert wird.
  const zaehle = (bilder) => { const n = bilder.map(() => 0); bilder.forEach((b, i) => { b.clear = function () { n[i]++; return Object.getPrototypeOf(this).clear.call(this); }; }); return { n, ende: () => bilder.forEach((b) => { delete b.clear; }) }; };
  // Die Pfade eines Bilds: Punkte je gefülltem Pfad. `fremd`: Befehle, die ein laufender Balken nicht haben darf (0 ist Phasers Bogen).
  const pfade = (b) => { const c = b.commandBuffer; const l = []; const rechtecke = []; let fremd = 0; let jetzt = null;
    for (let i = 0; i < c.length;) { const k = c[i];
      if (k === 7) i += 3; else if (k === 1) { jetzt = []; i++; } else if (k === 5 || k === 4) { jetzt?.push([c[i + 1], c[i + 2]]); i += 3; } else if (k === 8) { if (jetzt) l.push(jetzt); jetzt = null; i++; }
      else if (k === 3) { rechtecke.push([c[i + 1], c[i + 2], c[i + 3], c[i + 4]]); i += 5; } else { fremd++; break; } }
    return { l, rechtecke, fremd }; };
  const kasten = (pts) => { const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
  // Abstand eines Punkts vom Rand eines Rechtecks mit runden Ecken.
  const abstand = (q, k, rr) => { const qx = Math.abs(q[0] - k.x - k.w / 2) - (k.w / 2 - rr), qy = Math.abs(q[1] - k.y - k.h / 2) - (k.h / 2 - rr); return Math.abs(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr); };
  const rund = (pts) => { const k = kasten(pts); const rr = Math.min(k.w, k.h) / 2; let ecke = 0, sehne = 0; pts.forEach((q, i) => { const n = pts[(i + 1) % pts.length]; ecke = Math.max(ecke, abstand(q, k, rr)); sehne = Math.max(sehne, abstand([(q[0] + n[0]) / 2, (q[1] + n[1]) / 2], k, rr)); }); return { punkte: pts.length, ecke, sehne, ...k }; };
  const male = () => { for (let i = 0; i < 4; i++) { g.renderer.preRender(); g.events.emit('prerender', g.renderer, 0, 0); g.scene.render(g.renderer); g.renderer.postRender(); }
    const q = document.createElement('canvas'); q.width = Math.round(g.canvas.width * S); q.height = Math.round(g.canvas.height * S); const y = q.getContext('2d', { willReadFrequently: true }); y.drawImage(g.canvas, 0, 0);
    return (px, py) => [...y.getImageData(Math.round(px * S), Math.round(py * S), 1, 1).data].slice(0, 3); };
  const alt = { timeLeft: s.timeLeft, deliveryIn: s.deliveryIn, combo: s.combo, comboLeft: s.comboLeft, outageLeft: s.outageLeft, tripleNext: s.tripleNext };

  // ---------- 1. Balken der Kopfleiste ----------
  const B = s.balken.map((x) => x.g);
  out.zahl = { balken: B.length, soll: 4 + s.sorters.length + s.stations.length, lieferung: s.hud === B[2] };
  s.tripleNext = false; s.timeLeft = 60; s.deliveryIn = s.deliveryGap * 0.5; s.combo = 0;
  s.drawHud();
  let z = zaehle(B); s.drawHud(); s.drawHud(); out.still = z.n.slice();
  z.n.fill(0); s.deliveryIn = s.deliveryGap * 0.25; s.drawHud(); out.lieferung = z.n.slice();
  out.lieferBreit = kasten(pfade(B[2]).l[0]).w;
  z.n.fill(0); s.timeLeft = 5; s.drawHud(); out.lieferLeer = { n: z.n.slice(), befehle: B[2].commandBuffer.length }; s.timeLeft = 60; s.drawHud();
  // Uhr: In kleinen Schritten rückt sie selten, ein großer Sprung malt sie einmal neu. Ihre Breite ist eine ganze Zahl von Bildpunkten.
  z.n.fill(0); for (let i = 0; i < 10; i++) { s.timeLeft -= 0.002; s.drawHud(); } out.uhrKlein = z.n.slice();
  z.n.fill(0); s.timeLeft = 41.37; s.drawHud(); out.uhrSprung = z.n.slice();
  const uhr = pfade(B[0]);
  const marken = uhr.rechtecke.filter((q) => Math.abs(q[2] - 2) < 1e-9);
  const tw = (marken[1][0] - marken[0][0]) * 9;
  const uk = kasten(uhr.l[0]);
  out.uhr = { marken: marken.length, pfade: uhr.l.length, fremd: uhr.fremd, tw, breit: uk.w, soll: tw * (41.37 / 90), punkte: uk.w * S, x: uk.x, y: uk.y, h: uk.h };
  // Kombo
  z.n.fill(0); s.combo = 3; s.comboLeft = s.comboWindow * 0.5; s.drawHud(); out.kombo = { n: z.n.slice(), befehle: B[3].commandBuffer.length };
  z.n.fill(0); s.combo = 0; s.drawHud(); out.komboWeg = { n: z.n.slice(), befehle: B[3].commandBuffer.length };
  // Sortierer und Maschinen
  if (s.sorters.length) { const so = s.sorters[0]; const war = so.wait;
    z.n.fill(0); so.wait = so.every * 0.5; s.drawHud(); const halb = z.n.slice();
    z.n.fill(0); so.wait = 0; s.drawHud(); const voll = z.n.slice(); z.n.fill(0); s.drawHud(); out.sortierer = { halb, voll, still: z.n.slice() }; so.wait = war; s.drawHud(); }
  if (s.stations.length) { const st = s.stations[0]; const nr = 4 + s.sorters.length; const war = st.left;
    z.n.fill(0); st.left = st.def.seconds / 2; s.drawHud(); const an = z.n.slice(); const befehle = B[nr].commandBuffer.length;
    z.n.fill(0); st.left = 0; s.drawHud(); out.maschine = { nr, an, befehle, aus: z.n.slice(), leer: B[nr].commandBuffer.length }; st.left = war; }
  z.ende();

  // ---------- 2. Runde Enden ----------
  s.deliveryIn = s.deliveryGap * 0.4; s.drawHud();
  const lf = pfade(B[2]);
  out.rund = { fremd: lf.fremd, pfade: lf.l.map(rund), uhr: rund(uhr.l[0]) };
  // Im Bild: Die Uhr ist gelb, der Lieferbalken blau.
  const lk = kasten(lf.l[0]);
  let farbe = male();
  out.bild = { uhr: farbe(uk.x + uk.w / 2, uk.y + uk.h * 0.45), hinterUhr: farbe(uk.x + uk.w + 12, uk.y + uk.h * 0.45), lieferung: farbe(lk.x + lk.w / 2, lk.y + lk.h * 0.45) };

  // ---------- 3. Bestellzettel ----------
  if (!s.orders.some(Boolean)) s.spawnOrder();
  const o = s.orders.find(Boolean);
  if (o) {
    s.updateOrders(0);
    const rinne = o.box.list[o.box.list.indexOf(o.bar) - 1];
    z = zaehle([rinne, o.bar]);
    s.updateOrders(0); const still = z.n.slice();
    z.n.fill(0); o.patience = o.max * 0.37; s.updateOrders(0);
    const bp = pfade(o.bar);
    out.zettel = { rinne: rinne?.type, rinneBefehle: rinne?.commandBuffer?.length, still, bewegt: z.n.slice(), fremd: bp.fremd, pfade: bp.l.length, vorKunde: o.box.list.indexOf(o.bar) < o.box.list.indexOf(o.cust) };
    z.ende();
  }

  // ---------- 4. Ware ----------
  const waren = s.items.concat(s.shelves.flatMap((sh) => sh.items));
  out.ware = { n: waren.length, num: waren.filter((it) => 'num' in it).length, stumm: waren.filter((it) => it.list.some((c) => c.type === 'Text' && (!c.visible || c.text === ''))).length, kreis: waren.filter((it) => it.badge?.visible).length };

  // ---------- 5. Durchsichtige Flächen ----------
  const sx = s.shade.x, sy = s.shade.y;
  s.outageLeft = 0; s.shade.fillAlpha = 0;
  s.timeLeft = 90 * 0.6; s.updateScenery(0); out.mittag = { himmel: s.skyTint.visible, schatten: s.shade.visible };
  const hell = male()(sx, sy);
  s.timeLeft = 90 * 0.95; s.updateScenery(0); out.morgen = { himmel: s.skyTint.visible, alpha: s.skyTint.fillAlpha };
  s.timeLeft = 90 * 0.1; s.updateScenery(0); out.abend = { himmel: s.skyTint.visible, alpha: s.skyTint.fillAlpha };
  s.timeLeft = 90 * 0.6; s.outageLeft = 5; for (let i = 0; i < 5; i++) s.updateScenery(0.1);
  out.strom = { schatten: s.shade.visible, alpha: s.shade.fillAlpha, hell, dunkel: male()(sx, sy) };
  s.outageLeft = 0; for (let i = 0; i < 5; i++) s.updateScenery(0.1); out.stromVorbei = { schatten: s.shade.visible, alpha: s.shade.fillAlpha };

  // ---------- 6. Kundschaft geht heim ----------
  if (s.heim) { const vor = window.__heimweg.stat.gemalt; s.heim.vorbereiten(3); for (let i = 0; i < 200 && s.heim.offen.length; i++) s.heim.update(0); out.heim = { gemalt: window.__heimweg.stat.gemalt - vor, da: ['heim_3_geht0', 'heim_3_winkt1', 'heim_3_stapft0', 'heim_tuete_3'].filter((k) => g.textures.exists(k)).length }; }

  Object.assign(s, alt); s.updateScenery(0); s.drawHud();
  out.bilder = window.__tempo.replay;
  g.loop.wake();
  return out;
});

const nur = (n, ...welche) => n.every((v, i) => (welche.includes(i) ? v === 1 : v === 0));
const hp = 0.5 / r.S + 1e-6;
check(r.zahl.balken === r.zahl.soll && r.zahl.lieferung, 'Jeder Balken der Kopfleiste hat sein eigenes Bild', r.zahl);
check(r.still.every((v) => v === 0), 'Ändert sich nichts, wird kein Balken neu gemalt', r.still);
check(nur(r.lieferung, 2) && r.lieferBreit > 100, 'Rückt die Lieferung, wird nur ihr Balken neu gemalt', { n: r.lieferung, breit: r.lieferBreit });
check(r.lieferLeer.befehle === 0, 'In den letzten Sekunden ist der Lieferbalken leer', r.lieferLeer);
check(r.uhrKlein[0] <= 1 && r.uhrKlein.slice(1).every((v) => v === 0), 'Die Uhr wird nicht in jedem Schritt neu gemalt', r.uhrKlein);
check(nur(r.uhrSprung, 0), 'Springt die Uhr, wird nur sie neu gemalt', r.uhrSprung);
check(r.uhr.marken === 8 && r.uhr.pfade === r.sollPfade && r.uhr.fremd === 0, 'Die Uhr hat ihren Balken und acht Stundenmarken', r.uhr);
check(Math.abs(r.uhr.breit - r.uhr.soll) <= hp && Math.abs(r.uhr.punkte - Math.round(r.uhr.punkte)) < 1e-6, 'Die Uhr rückt in ganzen Bildpunkten und liegt höchstens einen halben daneben', r.uhr);
check(nur(r.kombo.n, 3) && r.kombo.befehle > 0 && nur(r.komboWeg.n, 3) && r.komboWeg.befehle === 0, 'Der Kombo-Balken kommt und geht für sich allein', [r.kombo, r.komboWeg]);
if (r.sortierer) check(nur(r.sortierer.halb, 4) && nur(r.sortierer.voll, 4) && r.sortierer.still.every((v) => v === 0), 'Ein Sortierer malt nur seinen eigenen Balken neu, ein wartender gar nicht', r.sortierer);
else check(false, 'Der Laden hat Sortierer (sonst prüft dieser Lauf zu wenig)');
if (r.maschine) check(nur(r.maschine.an, r.maschine.nr) && r.maschine.befehle > 0 && nur(r.maschine.aus, r.maschine.nr) && r.maschine.leer === 0, 'Eine Maschine malt nur ihren eigenen Balken, steht sie still, ist er leer', r.maschine);
const runde = [...r.rund.pfade, r.rund.uhr];
check(r.rund.fremd === 0 && r.rund.pfade.length === r.sollPfade, 'Laufende Balken kommen ohne Phasers Bögen aus', { fremd: r.rund.fremd, pfade: r.rund.pfade.length });
check(runde.every((q) => q.punkte >= 8 && q.punkte <= 80), 'Runde Enden haben wenige Punkte', runde.map((q) => q.punkte));
check(runde.every((q) => q.ecke < 1e-6 && q.sehne <= 0.0201), 'Runde Enden liegen höchstens 0,02 Spielpunkte neben dem Kreis', runde.map((q) => +q.sehne.toFixed(4)));
const gelb = (c) => c[0] > 200 && c[1] > 170 && c[2] < 190;
check(gelb(r.bild.uhr) && !gelb(r.bild.hinterUhr), 'Im Bild: Die Uhr ist gelb und hört an ihrem Ende auf', r.bild);
check(r.bild.lieferung[2] > 170 && r.bild.lieferung[0] < 140, 'Im Bild: Der Lieferbalken ist blau', r.bild.lieferung);
if (r.zettel) {
  check(r.zettel.rinne === 'Graphics' && r.zettel.rinneBefehle > 0 && r.zettel.vorKunde, 'Bestellzettel: Die Rinne liegt als eigenes Bild unter dem Geduldsbalken', r.zettel);
  check(r.zettel.still.join() === '0,0' && r.zettel.bewegt.join() === '0,1' && r.zettel.fremd === 0 && r.zettel.pfade === r.sollPfade, 'Bestellzettel: Sinkt die Geduld, wird nur der Balken neu gemalt', r.zettel);
} else check(false, 'Es gibt eine Bestellung (sonst prüft dieser Lauf zu wenig)');
check(r.ware.n > 0 && r.ware.num === 0 && r.ware.stumm === 0 && r.ware.kreis > 0, 'Ware: kein unsichtbarer Text mehr, der Frische-Kreis ist da', r.ware);
check(!r.mittag.himmel && !r.mittag.schatten, 'Mittags sind Abendrot und Schatten unsichtbar', r.mittag);
check(r.morgen.himmel && r.morgen.alpha > 0 && r.abend.himmel && r.abend.alpha > 0, 'Morgens und abends ist der Himmel gefärbt', [r.morgen, r.abend]);
check(r.strom.schatten && r.strom.alpha > 0.2 && r.strom.dunkel.reduce((a, c) => a + c, 0) < r.strom.hell.reduce((a, c) => a + c, 0) - 30, 'Beim Stromausfall wird es am Regal dunkel', r.strom);
check(!r.stromVorbei.schatten && r.stromVorbei.alpha === 0, 'Nach dem Stromausfall ist der Schatten wieder weg', r.stromVorbei);
if (r.heim) check(r.heim.da === 4, 'Kundschaft geht heim: Ihre Bilder und die Tüte werden gemalt', r.heim);

// Danach läuft der Tag weiter, ohne Fehler.
await p.waitForFunction((n) => window.__tempo.replay > n + 50 && window.__game.scene.getScene('Game').running, r.bilder, { timeout: 60000 });
// Feierabend beim Vorspulen, mitten in den Schritten eines Bilds: Die Uhr bleibt wie im normalen Tempo auf der letzten Viertelstunde stehen.
const abend = await p.evaluate(() => {
  const g = window.__game, s = g.scene.getScene('Game'), dt = 1 / 60;
  g.loop.sleep(); s.setSpeed(3); s.deliveryIn = 99; s.timeLeft = 1.5 * dt; s.drawHud(); const vor = s.timeText.text;
  s.update(g.loop.time, 1000 * dt); const out = { vor, nach: s.timeText.text, ende: s.ended, rest: s.timeLeft }; g.loop.wake(); return out;
});
check(abend.ende && abend.rest < 0 && abend.nach === abend.vor, 'Feierabend beim Vorspulen: Die Uhr springt nicht mehr weiter', abend);
await b.close();
console.log('errors', errs);
if (fails.length || errs.length) process.exitCode = 1;
console.log(fails.length || errs.length ? `FEHLER: ${fails.join(' · ')}` : 'ALLES OK');
