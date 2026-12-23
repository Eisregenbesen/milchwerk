// Kundschaft geht mit Tüte heim und kleine Helfer zum Antippen, im Browser:
// 1. Heimweg: Wer bedient ist, geht im Fenster mit voller Tüte los (dieselbe Person, ihre Ware schaut heraus) und winkt. Wer zu
//    lange warten musste, stapft mit leerer Tüte davon. Höchstens drei zugleich, hinter dem Lieferwagen, am Ende ist die Straße leer.
//    „Weniger Bewegung“: kurz stehen, dann weg. Ein Besuch schaut mit seiner Tüte herein.
// 2. Kleine Helfer: Jacki erklärt jeden einmal, neue fliegen in ihren Knopf. „Jacki hält die Uhr an“ (Zeit, Geduld und Lieferung
//    stehen 10 Sekunden), „Oma Hanne räumt auf“ (Alt nach vorn, Saures raus), „Milchregen“ (Kombo hält 15 Sekunden, gerettete
//    Kombos zählen nicht als Bestwert). Ohne Vorrat und ohne Arbeit passiert nichts. Echte Tipps auf die Knöpfe.
// 3. Der Stand übersteht das Drehen. Wer den Tag abbricht, behält alle. Am Ende der Schicht: Benutztes weg, Neues für drei Sterne
//    und neue Stufe, Zeilen auf dem Bon.
// 4. Nicht ohne Belohnung (`tests/einstieg.mjs`), nicht am ersten Tag eines Ladens, nicht im Einstieg, in Meisterprüfung und Tages-Challenge, nicht mit `?titel`.
// 5. Die Knöpfe überdecken in keinem Markt etwas, auch im hohen Bild. Keine fehlenden Übersetzungen, keine Seitenfehler.
//   node tests/kundschaft.mjs <port|land> <de|en|es|ru>   Bilder nach /tmp/t (KH<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
// Die Regeln ohne Browser prüft tests/kundschaft.ts.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { mkdirSync, existsSync } from 'node:fs';
import { ganzerBon, nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const P = fmt === 'port';
const VW = P ? 720 : 1280, VH = P ? 1280 : 720;
const tag = `KH${fmt[0]}_${L}`;
mkdirSync('/tmp/t', { recursive: true });
const exe = existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : '/opt/pw-browsers/chromium';
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : (typeof info === 'string' ? info : JSON.stringify(info))); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const M = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const full = [8, 8, 9, 9];
const STOCK = { vollmilch: full, kakao: full, joghurt: full, fettarm: full, erdbeer: full, butter: full, hafer: full };
const KHS = (o = {}) => ({ n: { uhr: 2, hanne: 2, regen: 2 }, neu: [], aufgaben: 0, erspielt: 0, benutzt: 0, ...o });
const save = (o = {}) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 8, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, lang: L, music: 0, sound: 0, umgebung: 0, day: 9, stars: 14, seen: 15, taler: 300, upgrades: { regal: 1 }, stock: STOCK, eventDay: 9, eventId: 'markt', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 4, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, kh: KHS(), story: { prolog: 'gesehen', later: 0, moments: [...M, 'khelfer'], notes: [], cards: [], handover: 0 }, ...o });

const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin', locale: 'de-DE' });
// Mitte November: kein Fest, kein Schnee im Fenster
await ctx.addInitScript((t) => {
  const Real = Date;
  const off = t - Real.now();
  class Shifted extends Real {
    constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); }
    static now() { return Real.now() + off; }
  }
  window.Date = Shifted;
}, Date.UTC(2026, 10, 15, 11));
const p = await ctx.newPage();
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL0);
await p.waitForTimeout(400);

const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const g = (code, sc = 'Game') => p.evaluate(`(() => { const s = window.__game.scene.getScene('${sc}'); ${code} })()`);
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 350) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const kt = (de) => p.evaluate((de) => window.__kh.kt(de), de);
const load = async (s, query = '') => {
  await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(URL0 + query);
  // Seit 0.98 baut die Boot-Szene in Stücken auf: Warten, bis eine richtige Szene steht
  await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
  await p.waitForTimeout(700);
};
const startDay = async () => {
  await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game'); });
  await p.waitForFunction(() => window.__game.scene.isActive('Game'), null, { timeout: 15000 });
  await p.waitForTimeout(700);
  for (let k = 0; k < 6; k++) {
    const st = await g(`const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null;`);
    if (!st) break;
    await tap(st, 400);
  }
};
/** Rechnet Sekunden der Schicht vor, ohne sie abzuwarten. */
const vor = (sec) => g(`for (let i = 0; i < ${Math.round(sec * 40)} && s.running; i++) s.step(1/40);`);
/** Nichts Neues von allein: keine Bestellung, keine Lieferung, kein Besuch. */
const still = () => g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = s.stammIn = s.vorIn = s.testIn = s.deliveryIn = 9999; s.tickIn = 9999; s.timeLeft = 80; s.visitState = 3; s.grafLeft = 0; s.bunt = null;`);
const bestell = (slot, face, sorte, n = 1, extra = {}) => g(`const pr = s.products.find((x) => x.id === '${sorte}'); s.addOrder({ slot: ${slot}, kind: 'normal', counts: [[pr, ${n}]], pay: 10, max: 30, patience: 30, title: 'Test', face: 'face_${face}', ...${JSON.stringify(extra)} }); s.updateOrders(0);`);
const leute = () => g(`return s.heim.leute.map((q) => ({ face: q.face, mies: q.mies, teil: q.teil, x: Math.round(q.box.x), y: Math.round(q.box.y), key: q.img ? q.img.texture.key : '', kinder: q.box.list.map((c) => c.texture ? c.texture.key : c.type), alpha: q.box.alpha }));`);

// ---------- 1. Kundschaft geht heim ----------
console.log('== Heimweg ==');
await load(save());
await startDay();
await still();
await p.waitForTimeout(300);
await bestell(1, 4, 'vollmilch', 2);
await g('s.tryServe(s.orders[1]);');
let l = await leute();
check(l.length === 1 && l[0].face === 4 && !l[0].mies, 'Bedient: Die Person von der Karte geht los', l);
check(l[0]?.kinder.includes('item_vollmilch') && l[0]?.kinder.some((k) => k.startsWith('heim_tuete')), 'Aus ihrer Tüte schaut, was sie gekauft hat', l[0]?.kinder);
await vor(P ? 0.9 : 3.8);
l = await leute();
check(l[0]?.teil === 'winkt' && /winkt/.test(l[0].key), 'Sie bleibt stehen und winkt', l);
await p.waitForTimeout(150);
await shot('winkt');
const win = await g(`return { truck: s.children.getIndex(s.truck), heim: s.children.getIndex(s.children.getByName('heimweg')), tiefe: [s.truck.depth, s.children.getByName('heimweg').depth], maske: !!s.children.getByName('heimweg').mask };`);
check(win.maske && win.tiefe[0] === win.tiefe[1] && win.heim === win.truck - 1, 'Sie geht hinter dem Lieferwagen und nur im Fenster', win);
await bestell(0, 7, 'kakao');
await bestell(2, 2, 'butter');
const vorher = await g('return { missed: s.stats.missed, served: s.stats.served + 1 };');
await g('s.tryServe(s.orders[0]); s.orders[2].patience = 0.01;');
await vor(0.1);
l = await leute();
check(l.length === 3 && l.some((x) => x.mies && x.face === 2 && /stapft/.test(x.key) && !x.kinder.some((k) => k.startsWith('heim_tuete_') || k.startsWith('item_'))), 'Zu lange gewartet: Die Person stapft mit leerer Tüte davon', l);
check((await g('return s.stats.missed;')) === vorher.missed + 1, 'Verpasst zählt wie immer');
await vor(0.5);
await p.waitForTimeout(150);
await shot('drei');
await bestell(1, 9, 'joghurt');
await g('s.tryServe(s.orders[1]);');
check((await leute()).length === 3 && (await g('return s.stats.served;')) === vorher.served + 1, 'Höchstens drei zugleich, bedient ist trotzdem bedient');
// Nach dem Bedienen käme sonst gleich die nächste Bestellung
await still();
await vor(12);
check((await leute()).length === 0 && !(await g(`return s.children.getByName('heimweg').visible;`)), 'Danach ist die Straße wieder leer');
await g(`s.heim.froh({ face: 0, figur: 'hanne', waren: ['butter'], x: 358 });`);
await vor(0.8);
l = await leute();
check(l.length === 1 && l[0].kinder.some((k) => k.startsWith('fig_') || k.includes('hanne')), 'Besuch schaut mit seiner Tüte herein', l);
await vor(4);
l = await leute();
check(l.length === 0, 'und duckt sich wieder weg', l);
await load(save({ calm: true }));
await startDay();
await still();
await bestell(1, 10, 'kakao');
await g('s.tryServe(s.orders[1]);');
const x0 = (await leute())[0]?.x;
await vor(1);
l = await leute();
check(l[0]?.teil === 'steht' && l[0].x === x0 && l[0].alpha === 1, '„Weniger Bewegung“: Die Person steht nur kurz da', l);
await vor(2);
check((await leute()).length === 0, 'und blendet wieder aus');

// ---------- 2. Kleine Helfer ----------
console.log('== Kleine Helfer ==');
await load(save({ kh: KHS({ n: { uhr: 3, hanne: 1, regen: 1 }, neu: ['uhr'] }), lern: { da: [...M.slice(5), 'kh-uhr', 'kh-hanne', 'kh-regen'], tag: '', alt: false }, story: { prolog: 'gesehen', later: 0, moments: M, notes: [], cards: [], handover: 0 } }));
await startDay();
const kh = () => g('return s.kh ? { n: s.kh.knoepfe.map((k) => k.zahl.text), stand: s.kh.stand(), gesagt: s.kh.gesagt, zeit: s.timeLeft, combo: s.combo, best: s.stats.bestCombo } : null;');
const talk = await g('return { now: s.talkNow, running: s.running, text: s.talkBubble ? s.talkBubble.pages.join(" ") : "" };');
check(talk.now === 'kh-uhr' && !talk.running && talk.text.length > 60, 'Jacki erklärt die kleinen Helfer nacheinander, die Uhr steht solange', talk);
check((await kh())?.n[0] === '2', 'Der neue Helfer ist noch im Anflug', await kh());
await p.waitForTimeout(700);
await shot('jacki');
await g('while (s.talkNow) s.endTalk();');
await p.waitForTimeout(700);
check((await kh()).n.join() === '3,1,1', 'Jetzt ist er im Knopf angekommen', await kh());
await still();
const ort = (id) => g(`return s.kh.platz('${id}');`);
// Nichts zu tun: kostet nichts
await g('s.items.slice().forEach((it) => { s.items.splice(s.items.indexOf(it), 1); it.destroy(); }); s.updateOrders(0);');
await tap(await ort('uhr'));
let k = await kh();
check(k.stand.benutzt.uhr === 0 && k.gesagt === (await kt('Gerade eilt nichts')), 'Uhr anhalten ohne Arbeit: Der Helfer bleibt da', k);
await tap(await ort('hanne'));
k = await kh();
check(k.stand.benutzt.hanne === 0 && k.gesagt === (await kt('Hier ist schon alles ordentlich')), 'Oma Hanne ohne Unordnung: Sie bleibt da', k);
// Jacki hält die Uhr an
await bestell(0, 3, 'kakao', 8);
await g('s.deliveryIn = 5; s.orderIn = 5; s.shelves[0].items[0].life = 9;');
await tap(await ort('uhr'), 60);
await g('s.scene.pause();');
k = await kh();
check(k.stand.benutzt.uhr === 1 && k.stand.rest.uhr > 9 && k.n[0] === '2' && k.gesagt === (await kt('Jacki hält die Uhr an!')), 'Ein Tipp: Jacki hält die Uhr an', k);
const a = await g('return [s.timeLeft, s.orders[0].patience, s.deliveryIn, s.orderIn, s.tickIn];');
await vor(9);
const c = await g('return [s.timeLeft, s.orders[0].patience, s.deliveryIn, s.orderIn, s.tickIn];');
check(JSON.stringify(a) === JSON.stringify(c), 'Zeit, Geduld, Lieferung und neue Kundschaft stehen still', { a, c });
await g('s.scene.resume();');
await p.waitForTimeout(120);
await shot('uhr');
await vor(3);
const d = await g('return [s.timeLeft, s.orders[0].patience];');
check(d[0] < a[0] - 0.5 && d[1] < a[1] - 0.5 && !(await kh()).stand.rest.uhr, 'Nach 10 Sekunden läuft alles weiter', { a, d });
await g(`s.kh.tippen('uhr'); s.closeOrder(s.orders[0], 0); s.items.length = 0;`);
await vor(0.2);
check(!(await kh()).stand.rest.uhr, 'Ist nichts mehr zu tun, läuft die Uhr gleich weiter', await kh());
// Oma Hanne
await g(`const sh = s.shelves[0]; [9, 3, 7, 1].forEach((n, i) => { sh.items[i].life = n; }); s.relayout(sh); s.sourLook(s.shelves[1].items[1]); s.refreshShelf(s.shelves[1]); s.deliveryIn = 0;`);
await vor(0.2);
await p.waitForTimeout(900);
await g('s.deliveryIn = 9999; const it = s.items.find((x) => x.st === "pile"); if (it) s.sourLook(it);');
const sauer = await g('return s.sourNow();');
const strafe = await g('return [s.stats.wrong, s.stats.soured, s.combo];');
await tap(await ort('hanne'), 450);
await shot('hanne');
k = await kh();
const reg = await g('return { sauer: s.sourNow(), life: s.shelves[0].items.map((i) => i.life), n: s.shelves[1].items.length, stats: [s.stats.wrong, s.stats.soured, s.combo] };');
check(sauer >= 2 && reg.sauer === 0 && reg.n === 3, 'Oma Hanne wirft alles Saure weg', { sauer, reg });
check(reg.life.join() === '1,3,7,9' && JSON.stringify(reg.stats) === JSON.stringify(strafe), 'und stellt Alt nach vorn, ohne dass etwas als Fehler zählt', reg);
check(k.n[1] === '0' && k.stand.benutzt.hanne === 1, 'Ihr Zähler steht auf 0', k);
await tap(await ort('hanne'));
check((await kh()).gesagt === (await kt('Neue gibt es für drei Sterne, neue Stufen und die Tagesaufgabe')), 'Ohne Vorrat sagt der Knopf, woher es neue gibt', (await kh()).gesagt);
// Milchregen
// Die letzte Ware eines Fachs kommt wie frisch geliefert von Hand wieder an ihren Platz
const setz = `const sh = s.shelves[2]; const it = sh.items.pop(); it.shelf = null; it.origin = null; it.st = 'pile'; s.items.push(it); s.place(it, sh, sh.items.length, true);`;
await g(`s.combo = 6; s.comboLeft = s.comboWindow; s.komboGerettet = false; s.stats.bestCombo = 6; ${setz}`);
check((await kh()).combo === 7 && (await kh()).best === 7, 'Ohne Regen zählt die Kombo wie immer als Bestwert', await kh());
await tap(await ort('regen'), 200);
await vor(1);
check((await kh()).stand.rest.regen > 12 && (await g(`return !!s.children.getByName('milchregen');`)), 'Milchregen: Es tropft im Fenster', await kh());
await g(setz);
check((await kh()).best === 8, 'Solange die Kombo von allein hält, zählt sie weiter', await kh());
await vor(5);
check((await kh()).combo === 8, 'Die Kombo hält, auch ohne neue Ware', await kh());
await p.waitForTimeout(150);
await shot('regen');
await g(setz);
k = await kh();
check(k.combo === 9 && k.best === 8, 'Eine gerettete Kombo bringt weiter Taler, ist aber kein Bestwert', k);
const danach = await g(`while (s.kh.laeuft('regen')) s.step(1/40); return [s.combo, s.comboLeft];`);
check(danach[0] === 9 && danach[1] > 1, 'Nach dem Regen läuft die Kombo-Zeit wieder', danach);
await vor(4);
check((await kh()).combo === 0, 'und reißt wie immer', await kh());
// Hört der Regen auf, bevor er etwas retten musste, gibt es keine geschenkte Zeit: Sonst würde sie als Bestwert mitzählen
const rest = await g(`s.combo = 5; s.comboLeft = 0.3; s.komboGerettet = false; s.kh.st.rest.regen = 0.1; s.step(1/20); s.step(1/20); s.step(1/20); return [s.kh.laeuft('regen'), s.combo, s.comboLeft];`);
check(!rest[0] && rest[1] === 5 && rest[2] > 0 && rest[2] < 0.3, 'Regen vorbei ohne Rettung: Die Kombo-Zeit läuft einfach weiter', rest);
await vor(1);

// ---------- 3. Drehen, Abbrechen, Feierabend ----------
console.log('== Drehen und Feierabend ==');
await load(save({ kh: KHS({ n: { uhr: 2, hanne: 1, regen: 5 } }), xp: 0, level: 4 }));
await startDay();
await still();
await bestell(0, 3, 'kakao', 8);
await g(`s.kh.tippen('regen'); s.kh.tippen('uhr');`);
await vor(2);
const vorDreh = (await kh()).stand;
await p.setViewportSize({ width: VH, height: VW });
await p.waitForTimeout(1300);
let nach = (await kh()).stand;
check(JSON.stringify(nach.benutzt) === JSON.stringify(vorDreh.benutzt) && nach.rest.uhr > 0 && nach.rest.uhr <= vorDreh.rest.uhr && nach.rest.regen > 0, 'Nach dem Drehen läuft alles weiter', { vorDreh, nach });
await shot('gedreht');
await p.setViewportSize({ width: VW, height: VH });
await p.waitForTimeout(1300);
check(JSON.stringify((await kh()).stand.benutzt) === JSON.stringify(vorDreh.benutzt), 'auch zweimal gedreht');
check(JSON.stringify(await p.evaluate(() => window.__kh.state().n)) === '{"uhr":2,"hanne":1,"regen":5}', 'Bis zum Feierabend steht nichts davon im Spielstand: Wer abbricht, behält alle');
await g(`s.kh.stopp('uhr'); s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); }); s.stats.served = 9; s.stats.soured = 0; s.stats.missed = 0; s.items.concat(s.shelves.flatMap((sh) => sh.items)).forEach((i) => { i.sour = false; }); s.timeLeft = 0.05;`);
await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 20000 });
await p.waitForTimeout(1500);
const ende = await p.evaluate(() => JSON.parse(JSON.stringify(window.__kh.state())));
check(ende.benutzt === 2 && ende.erspielt === 1 && ende.n.uhr + ende.n.hanne + ende.n.regen === 7, 'Feierabend mit drei Sternen: zwei benutzt, einer neu', ende);
await nachFeier(p);
const bon = await ganzerBon(p);
check(bon.includes(await kt('Kleine Helfer dazu')) && bon.includes(await kt('Kleine Helfer benutzt')), 'Beides steht auf dem Bon', bon.slice(0, 40));
await shot('bon');

// ---------- 4. Wo es keine gibt ----------
console.log('== Ohne Helfer ==');
const gibt = () => g('return { kh: !!s.kh, heim: !!s.heim };');
await load(save({ know: 2, level: 0, stars: 1, news: 2, story: { prolog: 'gesehen', later: 0, moments: M, notes: [], cards: [], handover: 0 } }));
await startDay();
check(!(await gibt()).kh && (await gibt()).heim, 'Ohne Belohnung noch keine Knöpfe', await gibt());
await load(save({ day: 1 }));
await startDay();
check(!(await gibt()).kh, 'Am ersten Tag eines Ladens keine Knöpfe, auch wer sie schon hat', await gibt());
await load(save({ day: 1, tutDone: false, know: 0, level: 0, news: 0, stars: 0 }));
await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game'); });
await p.waitForTimeout(1200);
check(!(await gibt()).kh && (await g('return s.tut;')) > 0, 'Im geführten Einstieg keine', await gibt());
await load(save(), '?titel');
await startDay();
check(!(await gibt()).kh && !(await gibt()).heim, 'Mit `?titel` keins von beidem', await gibt());

// ---------- 5. Platz in jedem Markt ----------
console.log('== Platz ==');
const platz = async (mode, hoch) => {
  await load(save({ mode, know: 15, level: 20, stock: {}, shops: { hof: { day: 9, stars: 30, seen: 15, taler: 1, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 4, newSorts: [], tillAt: 0, friends: {}, wishSeen: true } }, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne', 'gross-sterne', 'feinkost-sterne'], upgrades: { regal: 1, s_milch: 3, s_kakao: 3, s_kuehl: 3 } }));
  await startDay();
  await p.waitForTimeout(400);
  const r = await g(`
    if (!s.kh) return null;
    const box = (o) => { const b = o.getBounds(); return { x: b.x, y: b.y, r: b.right, b: b.bottom, n: o.text || (o.texture && o.texture.key) || o.name }; };
    const r = s.kh.knoepfe.map((k) => { const m = k.bilder[0].getBounds(); return { x: m.x, y: m.y, r: m.right, b: m.bottom, n: k.id }; });
    const dinge = [s.trashImg, ...s.stations.map((q) => q.img), ...s.children.list.filter((o) => o.type === 'Text' && o.visible && o.y > 200)].map(box);
    if (s.crate) dinge.push({ x: s.crate.x, y: s.crate.y + 22, r: s.crate.right, b: s.crate.bottom, n: 'Pfandkiste' });
    const hit = [];
    for (const a of r) for (const d of dinge) if (a.x + 3 < d.r && a.r - 3 > d.x && a.y + 3 < d.b && a.b - 3 > d.y) hit.push(a.n + ' / ' + d.n);
    const W = s.scale.width, H = s.scale.height;
    return { hit, raus: r.filter((a) => a.x < 0 || a.r > W || a.b > H).length, ware: s.items.filter((it) => r.some((a) => Math.abs(it.restX - (a.x + a.r) / 2) < 30 && Math.abs(it.restY - (a.y + a.b) / 2) < 30)).length, H };`);
  check(!!r && !r.hit.length && !r.raus && !r.ware, `${mode}${hoch ? ' (hohes Bild)' : ''}: Die Knöpfe stehen frei`, r);
};
const alle = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
// Jede Sprache prüft alle Märkte im eigenen Format, die Beschriftungen sind verschieden lang.
for (const m of alle) await platz(m, false);
if (P) {
  await p.setViewportSize({ width: 360, height: 780 });
  await platz('hof', true);
  await p.waitForTimeout(200);
  await shot('hoch');
}

const i18n = await p.evaluate(() => ({ missing: [...window.__i18n.missing], table: window.__i18n.checkTable() }));
check(!i18n.missing.length && !i18n.table.length, 'Keine fehlenden Übersetzungen', i18n);
console.log('missing', JSON.stringify(i18n.missing));
console.log('errors', JSON.stringify(errs));
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length} rot: ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length || errs.length ? 1 : 0);
