// Milchseilbahn und Festprogramm auf der Karte (seit 0.99.13):
// 1. Alter Spielstand ohne `extra`: nichts steht, nichts fehlt. 2. Alle 21 Käufe der Seilbahn über das Blatt „Schöne Stadt“: der Reihe nach, das Geld geht
//    genau einmal ab, gemerkt ist es sofort, die Einnahmen der Märkte bleiben gleich, auch ein doppelter Tipp kauft nur einmal.
// 3. Gondeln fahren, außerhalb des Blicks ruht alles. 4. Mitfahren: Blatt an der Station, Fahrt bis zur Endstation, Abbruch mit einem Tipp, Drehen mitten in
//    der Fahrt, große Rundfahrt mit der Panoramagondel, „Weniger Bewegung“. 5. Festprogramm: vom Schild mit der Restzeit und vom Auftragsbrett aus,
//    Buchen, Neuladen, Drehen, Fest zu Ende, neues Fest ohne Programm. 6. Mit `?titel` und im alten Look (`?look=alt`).
//   node tests/schoen_b.mjs <port|land|lang> <de|en|es|ru>     Bilder nach /tmp/t (Sb<p|l|n>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = { port: { width: 720, height: 1280 }, land: { width: 1280, height: 720 }, lang: { width: 720, height: 1560 } }[fmt];
const quer = VP.width > VP.height, ANDERS = quer ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Sb${{ port: 'p', land: 'l', lang: 'n' }[fmt]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || new URL('../dist-single/index.html', import.meta.url).href;
const KEY = 'milchwerk-save-v2', MIO = 1e6;
await p.goto(URL0);
await p.waitForTimeout(800);

// ---------- Helfer ----------
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const tap = async (o, ms = 300) => { const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o); await p.mouse.click(q.x, q.y); if (ms) await p.waitForTimeout(ms); };
/** Code mit `m` (Karte), `b` (Seilbahn), `f` (Festprogramm), `s` (Spielstand). */
const KOPF = `const m = window.__game.scene.getScene('Map'), b = m.seilbahn, f = m.festProgramm, s = window.__save();`;
const lies = (code) => p.evaluate(`(() => { ${KOPF} ${code} })()`);
const warte = (code, ms = 90000) => p.waitForFunction(`(() => { ${KOPF} ${code} })()`, null, { timeout: ms, polling: 60 }).then(() => true, () => false);
const DA = `m.sys.settings.status === 5 && !!b && !!f && m.boden?.aufgebaut && m.bilder?.aufgebaut`;
const knopf = (kind, id) => lies(`return m.hubBtns.find((x) => x.kind === ${JSON.stringify(kind)} && x.id === ${JSON.stringify(id)}) ?? null`);
const drehe = async (vp) => { await p.setViewportSize(vp); return warte(`return m.scale.width > m.scale.height === ${vp.width > vp.height} && ${DA}`); };
const blick = async (c, r, z) => { await lies(`m.closeCard(false); m.stopFly(); m.setView(${(c + 0.5) * 96}, ${(r + 0.5) * 96}, ${z})`); await warte(`return ${DA}`); await p.waitForTimeout(300); };
/** Was auf dem offenen Blatt steht: Stößt etwas an, ragt etwas hinaus? */
const eng = () => p.evaluate(() => {
  const sc = window.__game.scene.getScene('Map'), W = sc.scale.width, H = sc.scale.height, T = [];
  const walk = (o) => { if (!o.visible || o.alpha < 0.05) return; if (o.type === 'Text' && o.text.trim()) { const r = o.getBounds(); T.push({ t: o.text, x: r.x, y: r.y, r: r.right, b: r.bottom }); } if (o.list) o.list.forEach(walk); };
  (sc.card?.parts ?? []).forEach(walk);
  const stoss = [];
  T.forEach((a, i) => T.slice(i + 1).forEach((c) => { const w = Math.min(a.r, c.r) - Math.max(a.x, c.x), h = Math.min(a.b, c.b) - Math.max(a.y, c.y); if (w > 3 && h > Math.min(a.b - a.y, c.b - c.y) * 0.36) stoss.push([a.t.slice(0, 26), c.t.slice(0, 26), Math.round(w), Math.round(h)]); }));
  return { stoss, raus: T.filter((a) => a.x < 2 || a.r > W - 2 || a.y < 0 || a.b > H).map((a) => a.t.slice(0, 40)), n: T.length };
});
const passt = async (was) => { const v = await eng(); check(v.n > 0 && !v.stoss.length && !v.raus.length, `${was}: nichts stößt an, nichts ragt hinaus`, { stoss: v.stoss, raus: v.raus }); };
/** Was die Märkte in der Stunde bringen, so wie es auf ihren Schildern steht. */
const einnahmen = () => lies(`const T = []; const g = (o) => { if (o.type === 'Text' && /·.*\\d/.test(o.text)) T.push(o.text); o.list?.forEach(g); }; m.tagLayer.list.forEach(g); return T.sort().join(' | ')`);

// ---------- Spielstand: sieben fertige Märkte, eine kleine Stadt, alles andere still ----------
const REIHE = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache', 'finale'];
const BLATT = ['kunden', 'herzen', ...[...REIHE, 'stadt'].map((m) => `waren-${m}`), 'gegner-dieb', 'gegner-boss', 'gegner-tag', 'tiere-stadt', 'tiere-laden', 'geschenke'];
const ERFOLGE = await p.evaluate(() => [...window.__schmuck.erfolgeIds]);
const shop = () => ({ day: 9, stars: 95, seen: 15, taler: 900, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 50000, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), wishSeen: true });
const HAEUSER = { bauernhaus: 3, reihenhaus: 3, brunnen: 1 };
const stand = ({ city = {}, ...o } = {}) => ({
  v: 3, news: 15, started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ERFOLGE, tutDone: true, won: true, marktOpen: true, hubSeen: true, heuteSeen: true, music: 0, sound: 0, umgebung: 0, lang: L, lastAt: Date.now(),
  mode: 'bahnhof', know: 15, stadt: 900, miles: REIHE.map((id) => `${id}-sterne`), ...shop(), shops: Object.fromEntries(REIHE.slice(0, 6).map((id) => [id, shop()])),
  story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1'], handover: 99, szenen: REIHE }, extra: { urkunde: 6, summe: 5000 }, sammeln: { blatt: BLATT },
  city: { goals: Array.from({ length: 7 }, () => true), shipped: REIHE, rankMin: 0, feste: [], fest: true, built: HAEUSER, lots: Object.entries(HAEUSER).flatMap(([id, n]) => Array(n).fill(id)),
    made: {}, stock: {}, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [], rampAt: Date.now(), rush: {}, fresh: {}, crew: {}, crewOff: [], works: { steg: 10 }, name: 'Teststadt',
    tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, ...city }, ...o,
});
/** Fehlende Übersetzungen merkt sich jede Seite neu, also vor jedem Laden einsammeln. */
const fehlt = new Set();
const sammle = async () => { for (const x of await p.evaluate(() => [...window.__i18n.missing])) fehlt.add(x); };
const auf = async (o, look = '') => {
  await sammle();
  await laden(p, KEY, stand(o), { url: URL0 + look, ms: 1000 });
  await p.evaluate(() => { const s = window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor'); if (s.scene.key !== 'Map') s.scene.start('Map', {}); });
  const da = await warte(`return ${DA}`, 60000);
  if (!da) console.log('KARTE NOT FOUND');
  await p.waitForTimeout(600);
  await lies(`if (m.festBox) m.endFest(); m.closeCard(false)`);
};
/** Diese Seite soll neu laden dürfen, was sie selbst gespeichert hat (`laden` friert den Speicher sonst ein). */
const neuLaden = async () => { const s = await p.evaluate(() => JSON.stringify(window.__save())); await auf(JSON.parse(s)); };
const G = (n) => Array.from({ length: 7 }, (_, i) => (Array.isArray(n) ? n[i] ?? 0 : n));
const extra = (seil) => ({ anbau: 0, glanz: G(0), seil: G(seil) });

// ---------- 1. Alter Spielstand ----------
console.log('== Alter Spielstand ==');
await auf({ stadt: 60 * MIO });
let t = await lies(`return { extra: s.city.extra, p: b.probe(), f: f.probe(), schild: !!m.partyPill }`);
check(t.extra.seil.length === 7 && t.extra.seil.every((n) => n === 0) && t.p.stationen.every((x) => !x) && !t.p.gondeln.length && !t.f.da.length && !t.schild, 'Ohne `extra`: keine Station, keine Gondel, kein Programm', t.extra);

// ---------- 2. Alle Käufe über das Blatt ----------
console.log('== Käufe ==');
const PREISE = [[0.5, 1, 2], [0.5, 1, 2], [1, 2, 3], [1, 2, 3], [2, 3, 5], [2, 3, 5], [3, 5, 8]];
const vorher = await einnahmen();
let kasse = await lies(`return m.src.stadtkasse()`), gut = true;
const start = kasse;
await lies(`m.openSchoen('seil', false)`);
check((await knopf('schoen', 'seil:0'))?.on === true && !(await knopf('schoen', 'seil:1'))?.on, 'Zu Beginn gibt es nur die Station im Hofviertel');
await shot('2a_blatt');
await lies(`m.closeCard(false)`);
for (let q = 0; q < 7; q++) for (let n = 0; n < 3; n++) {
  await lies(`m.stopFly(); m.closeCard(false); m.openSchoen('seil', false)`);
  const k = await knopf('schoen', `seil:${q}`), nach = q < 6 ? await knopf('schoen', `seil:${q + 1}`) : null;
  if (!k?.on) { gut = false; check(false, `Viertel ${q}, Stufe ${n + 1}: Knopf fehlt`, { k }); continue; }
  // Die nächste Station gibt es erst, wenn die Strecke davor steht.
  if (q < 6 && !!nach?.on !== n >= 2) { gut = false; check(false, `Viertel ${q}, Stufe ${n + 1}: die Reihenfolge stimmt nicht`, { nach }); }
  // Zwei schnelle Tipps auf dieselbe Stelle: gekauft wird nur einmal.
  const zusehen = q === 0 || (q === 6 && n === 1);
  await tap(k, 0); await tap(k, 0);
  await warte(`return s.city.extra.seil[${q}] >= ${n + 1}`, 20000);
  await p.waitForTimeout(q ? 120 : 400);
  t = await lies(`return { n: s.city.extra.seil[${q}], taler: m.src.stadtkasse(), blatt: m.card?.id ?? null }`);

  if (t.n !== n + 1 || t.taler !== kasse - PREISE[q][n] * MIO) { gut = false; check(false, `Viertel ${q}, Stufe ${n + 1}: falsch bezahlt`, { ...t, kasse }); }

  kasse = t.taler;
  if (zusehen) {
    await warte(`return !m.fly`, 30000);
    const fertig = await warte(`const x = b.probe(); return ${n === 0 ? `!!x.stationen[${q}]` : n === 1 ? `x.gondeln.some((g) => g.q === ${q} && g.da)` : `x.gondeln.some((g) => g.q === ${q} && g.art === 'seil_panorama')`}`, 60000);
    await p.waitForTimeout(900);
    await shot(`2b_kauf_${q}${n}`);
    const los = n !== 1 || await warte(`return !b.baut`, 60000);
    check(fertig && los, `Viertel ${q}, Stufe ${n + 1}: es steht auf der Karte`);
    await warte(`return !m.freude?.test.fest.laeuft`, 45000);
  }
}
t = await lies(`return { seil: s.city.extra.seil, p: b.probe() }`);
check(gut && t.seil.every((n) => n === 3) && start - kasse === 55 * MIO, 'Alle 21 Käufe der Reihe nach, zusammen genau 55 Millionen', { seil: t.seil, weg: start - kasse });
check(t.p.stationen.length === 8 && t.p.stationen[7] === 'seil_ende' && t.p.strecken === 7 && t.p.gondeln.length === 14 && t.p.gondeln.filter((g) => g.art === 'seil_panorama').length === 7, 'Sieben Stationen, die Bergstation, sieben Strecken, je Strecke eine Panoramagondel und eine gewöhnliche', { ...t.p, gondeln: t.p.gondeln.map((g) => g.art).join() });
await lies(`m.closeCard(false); m.buildTags?.()`);
check((await einnahmen()) === vorher && vorher.length > 0, 'Die Einnahmen der Märkte sind gleich geblieben', vorher.slice(0, 120));
await lies(`m.openSchoen('seil', false)`);
check(!(await lies(`return m.hubBtns.some((x) => x.kind === 'schoen' && x.on)`)), 'Danach gibt es nichts mehr zu kaufen');
await passt('Blatt der Seilbahn');
await shot('2c_fertig');
const nochmal = await lies(`return m.src.stadtkasse()`);
await lies(`m.schoenKaufe('seil', 0)`);
check(await lies(`return m.src.stadtkasse()`) === nochmal, 'Ein Kauf zu viel kostet nichts');
await neuLaden();
check(await lies(`return b.probe().stationen.filter(Boolean).length === 8 && m.src.stadtkasse() === ${nochmal}`), 'Nach dem Neuladen steht alles noch da');

// ---------- 3. Gondeln ----------
console.log('== Gondeln ==');
await auf({ stadt: 1000, city: { extra: extra([2, 2, 2, 1]) } });
await blick(18, 36.5, 0.7);
const g0 = await lies(`return b.probe().gondeln`);
check(g0.length === 6 && g0.filter((g) => g.q === 0 && g.da).length === 2, 'Zwei Gondeln je Strecke, im Blick sind sie da', g0.length);
const reist = await warte(`const g = b.probe().gondeln; return Math.hypot(g[0].x - ${g0[0].x}, g[0].y - ${g0[0].y}) > 40 && Math.hypot(g[1].x - ${g0[1].x}, g[1].y - ${g0[1].y}) > 40`, 90000);
check(reist, 'Beide fahren');
await shot('3a_gondeln');
await blick(26, 8, 0.9);
const weit = await lies(`return b.probe().gondeln.filter((g) => g.q === 0)`);
await p.waitForTimeout(1500);
const weit2 = await lies(`return b.probe().gondeln.filter((g) => g.q === 0)`);
check(weit.every((g) => !g.da) && JSON.stringify(weit) === JSON.stringify(weit2), 'Außerhalb des Blicks ruht alles');

// ---------- 4. Mitfahren ----------
console.log('== Mitfahren ==');
/** Tippt auf die Station eines Viertels, so wie man es auf der Karte macht. */
const zurStation = async (q) => {
  const [c, r] = [[15, 37], [21, 36], [26, 33], [23, 26], [14, 19], [12, 12], [22, 15]][q];
  await blick(c, r, 0.9);
  const at = await lies(`const d = b.stationen[${q}]; return { x: m.world.x + d.x * m.view.z, y: m.world.y + (d.y - 34) * m.view.z }`);
  await tap(at, 200);
  return warte(`return m.hubBtns.some((x) => x.kind === 'mitfahren') || (!!m.card && m.card.id === 'schoen')`, 30000);
};
const steigEin = async (q) => { await zurStation(q); await p.waitForTimeout(450); const k = await knopf('mitfahren', String(q)); if (k) await tap(k, 0); return warte(`return !!b.probe().faehrt`, 30000); };
check(await zurStation(0) && !!(await knopf('mitfahren', '0'))?.on && !!(await knopf('schoen', '0')), 'Ein Tipp auf die Station öffnet das Blatt mit „Mitfahren“ und „Schöne Stadt“');
await p.waitForTimeout(450);
await passt('Blatt der Station');
await shot('4a_station');
await tap(await knopf('schoen', '0'), 500);
check(await lies(`return m.card?.id === 'schoen' && m.hubBtns.some((x) => x.id === 'seil:0')`), 'Der Weg zu „Schöne Stadt“ stimmt');
check(await steigEin(0), 'Die Fahrt beginnt');
let v0 = await lies(`return { ...m.view }`);
check(await warte(`return Math.hypot(m.view.x - ${v0.x}, m.view.y - ${v0.y}) > 120 && !!b.probe().faehrt`, 90000), 'Die Karte fährt mit');
await shot('4b_fahrt');
const mitte = await lies(`const x = b.probe().faehrt; return { x: m.world.x + x.x * m.view.z, y: m.world.y + x.y * m.view.z, W: m.scale.width, H: m.scale.height, blatt: !!m.card, z: m.view.z, min: m.zMin }`);
check(mitte.x > mitte.W * 0.15 && mitte.x < mitte.W * 0.85 && mitte.y > mitte.H * 0.15 && mitte.y < mitte.H * 0.85 && !mitte.blatt, 'Die Gondel bleibt im Bild, kein Blatt liegt darüber', mitte);
check(await warte(`return !b.probe().faehrt`, 180000), 'Die Fahrt endet von selbst an der nächsten Station');
t = await lies(`return { fly: !!m.fly, schild: m.tagLayer.alpha, flaeche: !!m.children.getByName('fahrtflaeche'), schein: !!m.children.getByName('fahrschein'), z: m.view.z, min: m.zMin }`);
check(!t.flaeche && !t.schein && t.schild === 1 && t.z >= t.min, 'Danach steht die Karte sinnvoll da: Schilder zurück, nichts bleibt liegen', t);

// Abbruch mit einem Tipp, die Karte lässt sich danach ganz normal bedienen.
check(await steigEin(1), 'Zweite Fahrt');
await warte(`return b.probe().faehrt?.s > 6`, 90000);
await tap({ x: VP.width * 0.5, y: VP.height * 0.5 }, 250);
t = await lies(`return { faehrt: !!b.probe().faehrt, blatt: m.card?.id ?? null, flaeche: !!m.children.getByName('fahrtflaeche'), schild: m.tagLayer.alpha }`);
check(!t.faehrt && !t.blatt && !t.flaeche && t.schild === 1, 'Ein Tipp irgendwohin, und man steigt aus', t);
v0 = await lies(`return { ...m.view }`);
await p.mouse.move(VP.width * 0.5, VP.height * 0.45); await p.mouse.down(); await p.mouse.move(VP.width * 0.5 + 60, VP.height * 0.45 + 20, { steps: 5 }); await p.mouse.move(VP.width * 0.5 + 130, VP.height * 0.45 + 50, { steps: 5 }); await p.mouse.up();
check(await warte(`return Math.hypot(m.view.x - ${v0.x}, m.view.y - ${v0.y}) > 30`, 20000), 'Die Karte lässt sich danach wieder schieben');

// Drehen mitten in der Fahrt.
check(await steigEin(0), 'Dritte Fahrt');
await warte(`return b.probe().faehrt?.s > 6`, 90000);
check(await drehe(ANDERS), 'Mitten in der Fahrt gedreht');
const weiter = await warte(`return !!b.probe().faehrt`, 30000);
await p.waitForTimeout(700);
await shot('4c_gedreht');
t = await lies(`return { stationen: b.probe().stationen.filter(Boolean).length, gondeln: b.probe().gondeln.length, flaechen: m.children.list.filter((o) => o.name === 'fahrtflaeche').length, scheine: m.children.list.filter((o) => o.name === 'fahrschein').length }`);
check(weiter && t.stationen === 4 && t.gondeln === 6 && t.flaechen === 1 && t.scheine === 1, 'Die Fahrt geht weiter, nichts ist doppelt', t);
await drehe(VP);
await lies(`m.stopFly()`);
check(await lies(`return !b.probe().faehrt && m.tagLayer.alpha === 1`), 'Zurückgedreht und ausgestiegen');

// Drehen, während die Gondel an der Endstation noch kurz steht: Die Fahrt ist vorbei, das Spiel läuft weiter.
check(await steigEin(0), 'Vierte Fahrt');
await lies(`b.fahrt.s = b.fahrt.halte[b.fahrt.route.length] - 1; b.fahrt.naechster = b.fahrt.route.length`);
check(await warte(`const x = b.probe().faehrt; if (!x || x.halt <= x.von) return false; b.fahrt.ruht = 60; return true`, 60000), 'An der Endstation');
check(await drehe(ANDERS), 'Dort gedreht');
const bilder = await p.evaluate(() => window.__game.loop.frame);
await p.waitForTimeout(1200);
t = await lies(`return { faehrt: !!b.probe().faehrt, lebt: window.__game.loop.frame > ${bilder}, schilder: m.tagLayer.alpha, wegschild: m.children.getByName('wegschild')?.visible ?? true }`);
check(!t.faehrt && t.lebt && t.schilder === 1 && t.wegschild, 'Danach steht die Karte ganz normal da', t);
await drehe(VP);

// Panoramagondel: über alle fertigen Strecken, mit mehr Weite, aber nie weiter als die Karte erlaubt.
await auf({ stadt: 1000, city: { extra: extra([3, 2, 2, 2, 1]) } });
check(await steigEin(0), 'Mit der Panoramagondel');
t = await lies(`return b.probe().faehrt`);
check(t?.pan && t.von >= 4, 'Sie fährt über alle fertigen Strecken', t);
await warte(`return (b.probe().faehrt?.halt ?? 0) >= 2`, 60000);
await p.waitForTimeout(500);
await shot('4d_panorama');
t = await lies(`return { z: m.view.z, min: m.zMin, viertel: m.quarterZoom() }`);
check(t.z >= t.min - 1e-6 && t.z < t.viertel, 'Sie zeigt etwas mehr Weite, die Zoom-Grenze der Karte bleibt', t);
await lies(`m.openHub('auftraege', false)`);
check(await lies(`return !b.probe().faehrt && m.card?.id === 'brett' && !m.children.getByName('fahrschein')`), 'Geht ein Blatt auf, endet die Fahrt, nie liegt beides übereinander');
await lies(`m.closeCard(false)`);

// Die letzte Strecke führt hinauf zur Bergstation beim Milchwerk.
await auf({ stadt: 1000, city: { extra: extra(2) } });
check(await steigEin(6), 'Ab dem Bahnhofsviertel geht es zur Bergstation');
await warte(`return (b.probe().faehrt?.s ?? 0) > 20`);
t = await lies(`return m.children.getByName('fahrschein')?.list.filter((o) => o.type === 'Text').map((o) => o.text).join(' | ') ?? ''`);
check(t.includes({ de: 'Milchwerk', en: 'Dairy', es: 'Lechería', ru: 'Молокозавод' }[L]), 'Auf dem Schild steht das Milchwerk als Endstation', t);
await shot('4f_bergstation');
await lies(`m.stopFly()`);

// „Weniger Bewegung“: Die Karte springt ruhig von Station zu Station.
await auf({ stadt: 1000, calm: true, city: { extra: extra([3, 2, 2, 1]) } });
check(await steigEin(0), '„Weniger Bewegung“: Mitfahren geht auch');
const orte = new Set();
for (let i = 0; i < 900; i++) { const x = await lies(`const x = b.probe().faehrt; return x ? Math.round(m.view.x / 8) + ':' + Math.round(m.view.y / 8) : null`); if (!x) break; orte.add(x); if (i === 12) await shot('4e_ruhig'); await p.waitForTimeout(60); }
check(orte.size >= 2 && orte.size <= 8, 'Es ist keine Kamerafahrt, nur ein ruhiges Springen', [...orte]);

// ---------- 5. Festprogramm ----------
console.log('== Festprogramm ==');
const fest = () => ({ from: Date.now() - 60000, until: Date.now() + 7140000 });
await auf({ stadt: 3.6 * MIO, city: { extra: extra(0), party: fest() } });
check(await warte(`return !!m.partyPill`, 10000), 'Das Schild mit der Restzeit hängt');
const ein0 = await einnahmen();
await tap(await lies(`return { x: m.partyPill.x, y: m.partyPill.y }`), 600);
t = await lies(`return m.hubBtns.filter((x) => x.kind === 'programm').map((x) => x.id + ':' + x.on).join()`);
check(t === 'kapelle:true,feuerwerk:true,ballons:true', 'Ein Tipp auf das Schild öffnet das Programm', t);
await passt('Fest-Blatt');
await shot('5a_blatt');
const buche = async (id, preis) => {
  const k = await knopf('programm', id), vor = await lies(`return m.src.stadtkasse()`);
  if (!k) { check(false, `Knopf ${id} fehlt`); return; }
  await tap(k, 0); await tap(k, 150);
  t = await lies(`return { da: s.city.party.programm ?? [], taler: m.src.stadtkasse(), p: f.probe(), offen: !!m.card }`);
  check(t.da.includes(id) && t.p.da.includes(id) && t.taler === vor - preis * MIO && !t.offen, `${id} gebucht, bezahlt genau einmal, der zweite Tipp öffnet nichts`, { ...t.p, taler: t.taler, vor });
};
await buche('kapelle', 0.5);
check(await warte(`return f.probe().noten === 3 && window.__game.scene.getScene('Map').festProgramm.takt > 4`, 60000), 'Die Blaskapelle spielt, Noten steigen auf');
const wechselt = await warte(`window.__kb ??= new Set(); window.__kb.add(f.probe().kapelle); return window.__kb.size > 1`, 45000);
check(wechselt, 'Sie wippt im Takt');
await shot('5b_kapelle');
// Vom Auftragsbrett.
await lies(`m.stopFly(); m.closeCard(false); m.openHub('wuensche', false)`); await p.waitForTimeout(350);
check(!!(await knopf('festprogramm', ''))?.on, 'Auch am Auftragsbrett geht es zum Programm');
await passt('Auftragsbrett während des Fests');
await shot('5c_brett');
await tap(await knopf('festprogramm', ''), 600);
check(!!(await knopf('gebucht', 'kapelle')) && !!(await knopf('programm', 'feuerwerk')), 'Was gebucht ist, steht mit Haken da');
await buche('feuerwerk', 1);
check(await warte(`return f.probe().feuer`, 45000), 'Das Feuerwerk steigt gleich nach dem Buchen');
await p.waitForTimeout(1800);
await shot('5d_feuerwerk');
// Jetzt fehlt ein wenig Geld (2,1 Millionen sind noch da, die Ballons kosten 2).
await lies(`m.src.city; f.h.src().addTaler(-200000); f.h.zu(); f.oeffne(false)`);
check((await knopf('programm', 'ballons'))?.on === false, 'Reicht das Geld nicht, ist der Knopf grau');
await lies(`f.h.src().addTaler(200000)`);
check(await warte(`return m.hubBtns.find((x) => x.id === 'ballons')?.on === true`, 20000), 'Reicht es wieder, wird der Knopf von allein grün');
// Kurz vor dem Ende gibt es nichts mehr zu buchen, das Blatt sagt warum.
await lies(`window.__bis = s.city.party.until; s.city.party.until = Date.now() + 300000`);
check(await warte(`return m.hubBtns.find((x) => x.id === 'ballons')?.on === false`, 20000), 'In den letzten Minuten des Fests lässt sich nichts mehr buchen');
await passt('Fest-Blatt kurz vor dem Ende');
await shot('5e_spaet');
await lies(`s.city.party.until = window.__bis`);
await warte(`return m.hubBtns.find((x) => x.id === 'ballons')?.on === true`, 20000);
await buche('ballons', 2);
check(await warte(`return f.probe().ballons.filter((x) => x.da).length >= 2`, 60000), 'Die Ballons steigen auf');
await p.waitForTimeout(2500);
await shot('5e_ballons');
check((await einnahmen()) === ein0, 'Das Programm ändert nichts an den Einnahmen');
// Drehen und Neuladen: noch da, nichts doppelt.
await drehe(ANDERS);
check(await lies(`const x = f.probe(); return x.da.length === 3 && x.ballons.length === 4 && !!x.kapelle && f.noten.length === 3`), 'Nach dem Drehen ist alles noch da');
await p.waitForTimeout(1200);
await lies(`f.oeffne(false)`); await p.waitForTimeout(300);
await passt('Fest-Blatt gedreht');
await shot('5f_gedreht');
await drehe(VP);
await neuLaden();
check(await lies(`const x = f.probe(); return x.da.length === 3 && x.ballons.length === 4 && m.src.stadtkasse() === ${Math.round(0.1 * MIO)}`), 'Nach dem Neuladen auch, und es kostet nichts noch einmal', await lies(`return m.src.stadtkasse()`));
// Das Fest geht zu Ende, während das Blatt offen ist.
await lies(`f.oeffne(false)`);
await lies(`s.city.party.until = Date.now() - 10`);
check(await warte(`const x = f.probe(); return !x.da.length && !x.ballons.length && !x.kapelle && !x.noten && !m.card`, 45000), 'Mit dem Fest endet das Programm, das Blatt geht von selbst zu');
check(await warte(`return !m.children.list.some((o) => o.type === 'ParticleEmitter' && o.active && o.texture?.key === 'prog_funke')`, 20000), 'Auch das Feuerwerk ist aus');
await p.waitForTimeout(500);
await shot('5g_vorbei');
await lies(`f.oeffne(false)`);
check(!(await lies(`return !!m.card`)), 'Ohne Fest gibt es kein Fest-Blatt');
// Ein neues Fest beginnt ohne Programm.
await lies(`s.city.party = { from: Date.now(), until: Date.now() + 7200000 }`);
await p.waitForTimeout(900);
check(await lies(`return !f.probe().da.length`), 'Das nächste Fest beginnt wieder leer');

// ---------- 6. Mit `?titel` und im alten Look ----------
console.log('== ?titel und ?look=alt ==');
await auf({ stadt: 60 * MIO, city: { extra: extra([2, 1]), party: fest() } }, '?titel');
await lies(`m.openSchoen('seil', false)`);
await tap(await knopf('schoen', 'seil:0'), 300);
check(await lies(`return s.city.extra.seil[0] === 3 && m.src.stadtkasse() === ${58 * MIO}`), 'Mit `?titel` lässt sich kaufen');
await auf({ stadt: 60 * MIO, city: { extra: extra([2, 1]), party: { ...fest(), programm: ['kapelle', 'feuerwerk', 'ballons'] } } }, '?look=alt');
await p.waitForTimeout(1500);
check(await lies(`return !!b && !!f`), 'Der alte Look kommt ohne die gebackenen Bilder zurecht');
await shot('6_alt');

await sammle();
const miss = [...fehlt, ...await p.evaluate(() => window.__i18n.checkTable())];
check(!miss.length, 'keine fehlenden Übersetzungen', miss);
console.log('errors', JSON.stringify(errs));
await b.close();
if (errs.length) console.log('FEHLER Seitenfehler', errs.length);
if (fails.length || errs.length) { console.log(`FEHLER (${fails.length}):`, fails.join(' | ')); process.exit(1); }
console.log('ALLES OK');
