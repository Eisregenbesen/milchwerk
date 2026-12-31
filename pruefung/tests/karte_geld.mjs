// Freuden beim Ausgeben auf der Karte (seit 0.99.12):
// 1. Erleichterungen: „Tauschen“ kostenlos, „Alle Körbe“ auf einen Griff, vierter Bauplan (Bauhof mit drei und vier Plänen, nichts stößt an).
// 2. Wunschzettel der Stadt: merken, der Balken füllt sich mit der Kasse, klingelt einmal, führt zur Sache (Karte und Bauhof), nach dem Kauf ist er weg.
// 3. Kassen-Tonleiter: sieben Kassen mit Schlussakkord, drei mit kleinem Abschluss. 4. Urkunde: nur die höchste, einmal, auch übers Drehen, dazu die Statistik.
// 5. Dankeschön der Bewohner: nach einem Kauf, höchstens einmal in der Minute, nach dem Bauhof auf der Karte. 6. Richtfest auf Stufe 5 und 10, der Blick bleibt.
// 7. Mit `?titel` kommt nichts von selbst. 8. Dasselbe in Kurzform ohne die gebackenen Bilder (`?look=alt`).
//   node tests/karte_geld.mjs <port|land|lang> <de|en|es|ru>     Bilder nach /tmp/t (Kg<p|l|n>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = { port: { width: 720, height: 1280 }, land: { width: 1280, height: 720 }, lang: { width: 720, height: 1560 } }[fmt];
const tag = `Kg${{ port: 'p', land: 'l', lang: 'n' }[fmt]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || new URL('../dist-single/index.html', import.meta.url).href;
const KEY = 'milchwerk-save-v2';
await p.goto(URL0);
await p.waitForTimeout(800);

// ---------- Helfer ----------
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const tap = async (o, ms = 300) => { const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
/** Code mit `m` (Karte), `y` (Bauhof), `f` (Freuden der Karte) und `s` (Spielstand). */
const KOPF = `const m = window.__game.scene.getScene('Map'), y = window.__game.scene.getScene('Bauhof'), f = m.freude, s = window.__save();`;
const lies = (code) => p.evaluate(`(() => { ${KOPF} ${code} })()`);
const warte = (code, ms = 25000) => p.waitForFunction(`(() => { ${KOPF} ${code} })()`, null, { timeout: ms, polling: 50 }).then(() => true, () => false);
const ruhe = (ms) => warte(`return !!f && f.ruhe === 'frei'`, ms);
const szene = async (key, data = {}) => {
  await p.evaluate(([key, data]) => { const s = window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor'); if (s.scene.key !== key) s.scene.start(key, data); }, [key, data]);
  const da = await p.waitForFunction((key) => window.__game.scene.isActive(key) && window.__game.scene.getScene(key).sys.settings.status === 5, key, { timeout: 40000 }).then(() => true, () => false);
  if (!da) console.log('SZENE NOT FOUND', key);
  await p.waitForTimeout(500);
};
/** Ein Knopf der Szene: nach Beschriftung oder nach `name`. Gibt Mitte, Text und ob er sich drücken lässt. */
const knopf = (key, was) => p.evaluate(([key, was]) => {
  const treffer = [];
  const walk = (o, an) => {
    if (!o.visible) return;
    if (o.type === 'Container') {
      const t = o.list.find((c) => c.type === 'Text');
      if (o.input && (o.name === was || (t && t.text.includes(was)))) { const w = o.getWorldTransformMatrix(); treffer.push({ x: w.tx, y: w.ty, text: t?.text ?? '', an: o.input.enabled && o.getData('enabled') !== false, key: o.getData('key'), dran: o.getData('dran') }); }
      o.list.forEach((c) => walk(c));
    }
  };
  window.__game.scene.getScene(key).children.list.forEach((o) => walk(o));
  return treffer;
}, [key, was]);
const tippe = async (key, was, ms = 350) => { const k = (await knopf(key, was)).filter((x) => x.an).pop(); if (!k) { console.log('KNOPF NOT FOUND', was); return false; } await tap(k, ms); return true; };
const num = (n) => ({ de: n.toLocaleString('de-DE'), en: n.toLocaleString('en-US'), es: n.toLocaleString('de-DE'), ru: String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0') }[L]);
const T = {
  merken: { de: 'Merken', en: 'Pin it', es: 'Anotar', ru: 'На заметку' }[L],
  frei: { de: 'kostenlos', en: 'free', es: 'gratis', ru: 'бесплатно' }[L],
  koerbe: { de: 'Alle Körbe', en: 'All baskets', es: 'Todas las cestas', ru: 'Все корзины' }[L],
  summe: { de: 'Zusammen ausgegeben', en: 'Spent in total', es: 'Gastado en total', ru: 'Всего потрачено' }[L],
  pokale: { de: 'Pokale', en: 'Trophies', es: 'Trofeos', ru: 'Кубки' }[L],
};
/** Texte eines Behälters oder der ganzen Szene mit ihren Rahmen: Was stößt an, was ragt aus dem Bild? */
const eng = (key, wo = 'szene', tief = -1, hoch = 900) => p.evaluate(([key, wo, tief, hoch]) => {
  const sc = window.__game.scene.getScene(key), W = sc.scale.width, H = sc.scale.height, T = [];
  const walk = (o) => { if (!o.visible || o.alpha < 0.05) return; if (o.type === 'Text' && o.text.trim()) { const r = o.getBounds(); T.push({ t: o.text, x: r.x, y: r.y, r: r.right, b: r.bottom }); } if (o.list) o.list.forEach(walk); };
  (wo === 'blatt' ? sc.card?.parts ?? [] : sc.children.list.filter((o) => (o.depth ?? 0) > tief && (o.depth ?? 0) < hoch)).forEach(walk);
  const stoss = [];
  T.forEach((a, i) => T.slice(i + 1).forEach((c) => { const w = Math.min(a.r, c.r) - Math.max(a.x, c.x); const h = Math.min(a.b, c.b) - Math.max(a.y, c.y); if (w > 3 && h > Math.min(a.b - a.y, c.b - c.y) * 0.36) stoss.push([a.t.slice(0, 26), c.t.slice(0, 26), Math.round(w), Math.round(h)]); }));
  return { stoss, raus: T.filter((a) => a.x < 2 || a.r > W - 2 || a.y < 0 || a.b > H).map((a) => a.t.slice(0, 40)), n: T.length, texte: T.map((a) => a.t) };
}, [key, wo, tief, hoch]);
const passt = async (was, ...a) => { const v = await eng(...a); check(v.n > 0 && !v.stoss.length && !v.raus.length, `${was}: nichts stößt an, nichts ragt hinaus`, { stoss: v.stoss, raus: v.raus }); return v; };

// ---------- Spielstand: sieben Märkte, eine Stadt mit Häusern, alle Alben und Erfolge still ----------
const REIHE = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
const BLATT = ['kunden', 'herzen', ...[...REIHE, 'stadt'].map((m) => `waren-${m}`), 'gegner-dieb', 'gegner-boss', 'gegner-tag', 'tiere-stadt', 'tiere-laden', 'geschenke'];
const shop = (o) => ({ day: 9, stars: 95, seen: 15, taler: 900, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 50000, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), wishSeen: true, ...o });
const HAEUSER = { kuhweide: 1, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 4, brunnen: 1, springbrunnen: 1 };
/** `kassen`: So viele Märkte haben zwei Stunden lang Geld verdient, die anderen haben noch keine Filialleitung. */
const markt = (i, n) => shop({ tillAt: Date.now() - (i < n ? 72e5 : 0), upgrades: !n || i < n ? { h_leitung: 1 } : {} });
// Alle Erfolge gelten als geschafft, sonst decken ihre Schilder das Bild zu. Die Kennungen kommen aus dem Spiel selbst.
const ERFOLGE = await p.evaluate(() => [...window.__schmuck.erfolgeIds]);
const stand = ({ kassen = 0, city = {}, extra = {}, ...o } = {}) => ({
  v: 3, news: 15, started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ERFOLGE, tutDone: true, won: false, marktOpen: true, hubSeen: true, heuteSeen: true, music: 0, sound: 0, umgebung: 0, lang: L, lastAt: Date.now(),
  mode: 'bahnhof', know: 15, stadt: 900, miles: REIHE.map((id) => id + '-sterne'), ...markt(6, kassen),
  shops: Object.fromEntries(REIHE.slice(0, 6).map((id, i) => [id, markt(i, kassen)])),
  story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1'], handover: 99, szenen: REIHE }, extra: { urkunde: 6, summe: 5000, ...extra }, sammeln: { blatt: BLATT },
  city: { goals: Array.from({ length: 7 }, (_, i) => i < 6), shipped: REIHE, rankMin: 0, feste: [], built: HAEUSER, lots: Object.entries(HAEUSER).flatMap(([id, n]) => Array(n).fill(id)),
    made: {}, stock: {}, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [], rampAt: Date.now(), rush: {}, fresh: {}, crew: {}, crewOff: [], works: { steg: 10 }, name: 'Teststadt',
    tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, ...city }, ...o,
});
const karte = async (o, look = '') => { await laden(p, KEY, stand(o), { url: URL0 + look, ms: 1000 }); await szene('Map'); await warte('return !!m.freude'); };

// ---------- 1. Erleichterungen ----------
console.log('== Erleichterungen ==');
const WARE = { rohmilch: 60, brot: 60, eis: 40, kaese: 40, butter: 40, joghurt: 40, apfel: 20, kaffee: 20, geschenk: 20 };
await karte({ stadt: 500, city: { plans: ['rathaus', 'windmuehle', 'reihenhaus'], stock: WARE } });
await ruhe(40000);
await lies(`m.openHub('auftraege', false)`);
await p.waitForTimeout(300);
let t = await lies(`return { btn: m.hubBtns.filter((x) => x.kind === 'tausch').length, gratis: m.card.parts.flatMap((o) => o.list ?? [o]).flatMap((o) => o.list ?? [o]).some((o) => o.text?.endsWith('\\n${T.frei}')) }`);
check(t.btn === 3 && !t.gratis, 'Ohne Erleichterung kostet das Tauschen und niemand sagt „kostenlos“', t);
await lies(`m.openHub('liefern', false)`);
check(!(await lies(`return m.hubBtns.some((x) => x.kind === 'koerbe')`)), 'Ohne Erleichterung gibt es keinen Knopf „Alle Körbe“');
await szene('Bauhof', { back: 'Map' });
check(await lies(`return y.planMass().n`) === 3, 'Im Bauhof liegen drei Pläne');
await shot('1a_bauhof_drei');
await karte({ stadt: 500, perks: { tausch: 1, koerbe: 1, bauplatz: 1 }, city: { plans: ['milchwerk', 'rathaus', 'reihenhaus', 'windmuehle'], stock: WARE } });
await ruhe(40000);
await lies(`m.openHub('auftraege', false)`);
await p.waitForTimeout(300);
let v = await eng('Map', 'blatt');
// Seit 0.99.54 steht das Wort groß im Knopf statt auf einem kleinen Schildchen darüber.
const frei = v.texte.filter((x) => x.split(/\s*\n\s*/).at(-1) === T.frei).length;
check(frei === 3, 'An allen drei Aufträgen steht „kostenlos“', frei);
await shot('1b_tauschen');
const vorher = await lies(`return { taler: m.src.stadtkasse(), o: JSON.stringify(s.city.orders[0]) }`);
await tap(await lies(`return m.hubBtns.find((x) => x.kind === 'tausch')`), 500);
const nachher = await lies(`return { taler: m.src.stadtkasse(), o: JSON.stringify(s.city.orders[0]) }`);
check(nachher.taler === vorher.taler && nachher.o !== vorher.o, 'Getauscht, und die Kasse bleibt voll', [vorher.taler, nachher.taler]);
await lies(`m.openHub('liefern', false)`);
await p.waitForTimeout(300);
const kb = await lies(`return m.hubBtns.find((x) => x.kind === 'koerbe') ?? null`);
const geht = await lies(`return m.hubBtns.filter((x) => x.kind === 'korb' && x.on).length`);
check(!!kb?.on && geht > 1, '„Alle Körbe“ lässt sich drücken', { kb, geht });
await shot('1c_koerbe');
if (kb) await tap(kb, 700);
await shot('1d_koerbe_danach');
const bekam = await lies(`return Object.keys(s.city.rush).length + Object.keys(s.city.fresh).length`);
check(bekam === geht, 'Jeder Markt, bei dem es ging, hat seinen Korb', { bekam, geht });
await szene('Bauhof', { back: 'Map' });
const mass = await lies(`const M = y.planMass(); return { ...M, W: y.scale.width }`);
check(mass.n === 4 && mass.x >= 8 && mass.x + 4 * mass.w + 3 * mass.gap <= mass.W - 8, 'Vier Pläne liegen nebeneinander im Bild', mass);
await passt('Bauhof mit vier Plänen', 'Bauhof');
await shot('1e_bauhof_vier');

// ---------- 2. Wunschzettel der Stadt ----------
console.log('== Wunschzettel ==');
await karte({ stadt: 60, kassen: 7, city: { plans: ['rathaus'], stock: {} } });
await ruhe(40000);
check(!(await lies(`return f.wunsch.balken.visible`)), 'Ohne Zettel ist kein Balken da');
const uid = await lies(`const x = m.houses.find((x) => x.p.id === 'bauernhaus'); m.openHouse(x.p); return x.p.uid`);
await p.waitForTimeout(400);
let mk = (await knopf('Map', 'merken'))[0];
check(mk?.key === `haus:${uid}` && !mk.dran && mk.text === T.merken, 'Am Blatt des Hauses hängt „Merken“, solange das Geld fehlt', mk);
if (mk) await tap(mk, 400);
mk = (await knopf('Map', 'merken'))[0];
let bal = await lies(`const b = f.wunsch.balken; return { da: b.visible, z: b.zeigt, x: b.x, y: b.y, w: b.breit, gemerkt: s.extra.wunschStadt }`);
check(mk?.dran && bal.da && bal.gemerkt === `haus:${uid}` && bal.z.anteil > 0 && bal.z.anteil < 1, 'Gemerkt: Der Balken steht unter der Stadtkasse und ist noch nicht voll', bal);
await passt('Blatt des Hauses mit „Gemerkt“', 'Map', 'blatt');
await shot('2a_gemerkt');
await lies(`m.closeCard(false); window.__voll = 0; const b = f.wunsch.balken, alt = b.zeige.bind(b); b.zeige = (z, da) => { alt(z, da); if (b.zeigt && !b.zeigt.reicht) window.__voll = Math.max(window.__voll, b.zeigt.anteil); }`);
await lies(`m.collectEverything()`);
check(await warte(`return f.test.leiter.toene.length === 7 && (window.__frueh = f.wunsch.klingeln, true)`), 'Sieben Kassen klingen', await lies(`return f.test.leiter`));
check(await lies(`return window.__frueh`) === 0, 'Solange die Tonleiter spielt, klingelt der Zettel nicht');
check(await warte(`return f.test.leiter.schluss === 'akkord'`), 'Mit allen sieben gibt es den Schlussakkord');
const toene = await lies(`return f.test.leiter.toene`);
check(toene.every((x, i) => !i || x > toene[i - 1]), 'Jede Kasse klingt höher als die vorige', toene);
check(await warte(`return f.wunsch.klingeln === 1 && m.children.list.some((o) => o.texture?.key === 'wunsch_glocke')`), 'Es reicht: Die Klingel läutet, die Glocke ist zu sehen');
await p.waitForTimeout(250);
await shot('2b_glocke');
check(await lies(`return f.wunsch.balken.zeigt.reicht`), 'Der Balken ist voll');
await p.waitForTimeout(1800);
check(await lies(`return f.wunsch.klingeln`) === 1 && !(await lies(`return m.children.list.some((o) => o.texture?.key === 'wunsch_glocke')`)), 'Sie läutet nur einmal und verschwindet wieder');
bal = await lies(`const b = f.wunsch.balken; return { x: b.x + b.breit / 2, y: b.y + 20 }`);
await tap(bal, 600);
check(await lies(`return m.card?.id === 'haus' && f.h.offenesHaus() === ${uid}`), 'Ein Tipp auf den Balken öffnet das Haus');
const kauf = { de: 'Ausbauen', en: 'Upgrade', es: 'Mejorar', ru: 'Улучшить' }[L];
await tippe('Map', kauf, 500);
bal = await lies(`return { stufe: m.houses.find((x) => x.p.uid === ${uid}).p.level, da: f.wunsch.balken.visible, z: s.extra.wunschStadt }`);
check(bal.stufe === 2 && !bal.da && bal.z === '', 'Nach dem Kauf kommt der Zettel weg', bal);
await lies(`m.closeCard(false)`);
// Jede Art von Schlüssel: Ziel mit Namen und Preis, und der Tipp führt an den richtigen Ort.
await lies(`m.src.city; f.h.src().addTaler(-f.h.src().taler() + 5)`);
for (const [key, blatt] of [['grund:0', 'grund'], ['crew:milchbote', 'brett'], ['work:pflaster', 'brett'], ['fest', 'brett']]) {
  await lies(`s.extra.wunschStadt = '${key}'; f.kasse(5); m.closeCard(false)`);
  const z = await lies(`return { z: f.wunsch.balken.zeigt, key: s.extra.wunschStadt }`);
  if (z.key !== key) { check(false, `Schlüssel ${key} hat Namen und Preis`, z); continue; }
  await lies(`m.zumWunsch('${key}')`);
  await p.waitForTimeout(700);
  const offen = await lies(`return m.card?.id ?? ''`);
  check(!!z.z && offen === blatt, `${key}: hat Namen und Preis, der Tipp öffnet ein Blatt`, { ...z.z, offen });
}
await lies(`s.extra.wunschStadt = 'haus:99999'; f.kasse(5); m.closeCard(false)`);
check(await lies(`return s.extra.wunschStadt === '' && !f.wunsch.balken.visible`), 'Gibt es die Sache nicht mehr, verschwindet der Zettel');
// Von der Karte in den Bauhof und zurück.
await lies(`s.extra.wunschStadt = 'plan:rathaus'; f.kasse(5)`);
await tap(await lies(`const b = f.wunsch.balken; return { x: b.x + b.breit / 2, y: b.y + 20 }`), 100);
await warte(`return window.__game.scene.isActive('Bauhof') && y.sys.settings.status === 5`);
await p.waitForTimeout(700);
bal = await lies(`return { hier: window.__game.scene.isActive('Bauhof'), da: !!y.wunsch?.balken.visible, z: y.wunsch?.balken.zeigt }`);
check(bal.hier && bal.da && bal.z.key === 'plan:rathaus', 'Der Tipp auf einen Bauplan führt in den Bauhof, dort hängt derselbe Balken', bal);
await passt('Bauhof mit Wunschbalken', 'Bauhof');
await shot('2c_bauhof_balken');
mk = (await knopf('Bauhof', 'merken')).find((x) => x.key === 'plan:rathaus');
check(!!mk?.dran, 'Am Bauplan steckt der Zettel', mk);
if (mk) await tap(mk, 400);
check(await lies(`return s.extra.wunschStadt === '' && !y.wunsch.balken.visible`), 'Noch ein Tipp nimmt ihn wieder ab');

// ---------- 3. Kleiner Abschluss ----------
console.log('== Drei Kassen ==');
await karte({ stadt: 60, kassen: 3 });
await ruhe(40000);
await lies(`m.collectEverything()`);
check(await warte(`return f.test.leiter.schluss === 'klein' && f.test.leiter.toene.length === 3`), 'Drei Kassen: drei Töne und ein kleiner Abschluss', await lies(`return f.test.leiter`));

// ---------- 4. Urkunde ----------
console.log('== Urkunden ==');
await karte({ extra: { summe: 12e6, urkunde: 0 } });
check(await warte(`return !!f.urkunde`, 45000), 'Sobald Ruhe ist, kommt die Urkunde');
check(await lies(`return f.urkunde?.nr`) === 3, 'Nur die höchste (10 Mio.)', await lies(`return f.urkunde?.nr`));
check(await warte(`return f.urkunde.fertig()`), 'Der Stempel sitzt');
await p.waitForTimeout(250);
await passt('Urkunde', 'Map', 'szene', 4100, 4900);
await shot('4a_urkunde');
check(await lies(`return s.extra.urkunde`) === 0, 'Gesehen ist sie erst nach dem Schließen');
// Drehen: Die Karte baut sich neu auf, die Urkunde steht gleich fertig da.
const quer = VP.width > VP.height;
await p.setViewportSize(quer ? { width: 720, height: 1280 } : { width: 1280, height: 720 });
check(await warte(`return m.scale.width > m.scale.height === ${!quer} && !!m.freude?.urkunde && m.freude.urkunde.fertig()`, 45000), 'Nach dem Drehen steht sie gleich fertig da');
await shot('4b_gedreht');
await p.setViewportSize(VP);
check(await warte(`return m.scale.width > m.scale.height === ${quer} && !!m.freude?.urkunde?.fertig()`, 45000), 'Zurückgedreht: immer noch genau eine');
await lies(`f.urkunde.schliessen()`);
check(await lies(`return s.extra.urkunde === 3 && !f.urkunde && !m.children.getByName('urkunde')`), 'Geschlossen ist sie gemerkt und weg');
await p.waitForTimeout(2600);
check(!(await lies(`return !!f.urkunde`)), 'Sie kommt nicht noch einmal');
// Schließt etwas anderes die Karte darunter (hier das Menü), geht die Urkunde sauber mit.
await lies(`s.extra.urkunde = 2`);
check(await warte(`return !!f.urkunde?.fertig()`, 45000), 'Eine neue Urkunde kommt von selbst');
await lies(`m.openMenu(false)`);
check(await lies(`return !f.urkunde && !m.children.getByName('urkunde') && m.card?.id === 'menu'`), 'Geht das Menü auf, ist sie weg', await lies(`return m.card?.id`));
await lies(`m.closeCard(false)`);
await lies(`m.openMenu(false)`);
await p.waitForTimeout(300);
await tap(await lies(`return m.hubBtns.find((b) => b.kind === 'menu' && b.id === 'statistik')`), 500);
await tippe('Map', T.pokale, 500);
v = await passt('Statistik mit Urkunden', 'Map', 'szene', 4990, 5100);
check(v.texte.includes(T.summe) && v.texte.some((x) => x.includes(num(12e6))), 'Die Statistik nennt die Summe', v.texte.filter((x) => /12/.test(x)));
await shot('4c_statistik');
await tap(await lies(`const o = m.children.getByName('urkunde2'); return { x: o.x, y: o.y }`), 400);
check(await lies(`return !!m.children.getByName('urkunde')`), 'Eine verdiente Urkunde lässt sich wieder ansehen');
await shot('4d_wieder');
check(!(await lies(`return !!m.children.getByName('urkunde4')`)), 'Die noch nicht verdienten nicht');

// ---------- 5. Dankeschön ----------
console.log('== Dankeschön ==');
await karte({ stadt: 90000, city: { plans: ['rathaus'], stock: {} } });
await ruhe(40000);
await lies(`const c = f.h.src(); f.test.dank.vergiss(); m.openHub('auftraege', false)`);
await tap(await lies(`return m.hubBtns.find((x) => x.kind === 'tausch')`), 300);
check(await lies(`return !f.test.dank.wartet`), 'Für einen getauschten Auftrag bedankt sich niemand');
await lies(`const x = m.houses.find((x) => x.p.id === 'reihenhaus'); m.openHouse(x.p); window.__uid = x.p.uid`);
await p.waitForTimeout(500);
await tippe('Map', kauf, 200);
await lies(`m.closeCard(false)`);
check(await warte(`return !!f.dank && f.dank.laeuft && !!m.children.getByName('dank')`), 'Nach dem Ausbauen kommen zwei Bewohner und sagen danke', await lies(`return f.dank`));
// Die Blase steht nur drei Sekunden. Deshalb misst die Seite selbst, sobald sie ganz aufgesprungen ist: Auf langsamen Rechnern war sie nach dem Bild schon wieder weg.
const blase = await p.waitForFunction(`(() => { ${KOPF} const o = m.children.getByName('dank'); if (!o || Math.abs(o.scaleX - 1) > 0.001) return null; const r = o.getBounds(); return { l: r.x, r: r.right, o: r.y, W: m.scale.width, bar: m.bar }; })()`, null, { timeout: 10000, polling: 'raf' }).then((h) => h.jsonValue(), () => null);
await shot('5a_dank');
check(await lies(`return f.dank.uid === window.__uid`), 'Sie kommen aus dem Haus, um das es ging');
check(!!blase && blase.l >= 0 && blase.r <= blase.W && blase.o > blase.bar, 'Die Blase liegt im Bild', blase);
check(await warte(`return !f.dank.laeuft && !m.children.getByName('dank')`), 'Dann gehen sie wieder hinein');
// Hängt gerade eine Nachricht aus der Stadt im Bild (`lebenNews`, seit dem Leben in den Vierteln öfter), wartet alles andere, auch der nächste Dank.
// Gekauft wird deshalb erst, wenn die Karte Ruhe hat. Dann ist der Kauf bald erledigt, ohne dass jemand herauskommt.
await ruhe(30000);
// Im selben Aufruf nachsehen: Die Karte räumt die Vormerkung bald weg.
check(await lies(`window.__erster = f.dank; window.__seit = Date.now(); f.h.src().addTaler(-10); return !!f.test.dank.wartet`), 'Der nächste Kauf ist vorgemerkt');
const zweites = await warte(`return !f.test.dank.wartet || f.dank !== window.__erster`, 20000);
const danach = await lies(`return { neu: f.dank !== window.__erster, laeuft: f.dank.laeuft, wartet: f.test.dank.wartet, nachKauf: Date.now() - window.__seit, nachDank: Date.now() - f.test.dank.zuletzt }`);
check(zweites && !danach.neu && !danach.laeuft && !danach.wartet, 'In derselben Minute kommt kein zweites', danach);
check(await lies(`return new Set(f.test.saetze).size`) >= 12, 'Mindestens zwölf Sätze');
// Aus dem Bauhof: nur das letzte, sobald die Karte wieder da ist.
await lies(`f.test.dank.vergiss()`);
await szene('Bauhof', { back: 'Map' });
await lies(`y.src.addTaler(-20); y.src.addTaler(-30)`);
await p.waitForTimeout(400);
await szene('Map');
check(await warte(`return !!m.freude?.dank?.laeuft`), 'Ein Kauf im Bauhof: Der Dank kommt auf der Karte');
await warte(`return !f.dank.laeuft`);

// ---------- 6. Richtfest ----------
console.log('== Richtfest ==');
await lies(`const x = m.houses.find((x) => x.p.id === 'reihenhaus'); x.p.level = 4; f.test.fest.n = f.test.fest.jubel = 0; m.openHouse(x.p)`);
await p.waitForTimeout(900);
const blick = await lies(`return { x: Math.round(m.view.x), y: Math.round(m.view.y), z: +m.view.z.toFixed(3) }`);
await tippe('Map', kauf, 100);
check(await lies(`return f.test.fest.laeuft && f.test.fest.n === 1`), 'Stufe 5: Das Richtfest beginnt');
check(await warte(`return f.test.fest.jubel === 1 && f.test.fest.laeuft`), 'Das Gerüst ist gefallen, Kranz und Konfetti sind da');
await shot('6a_richtfest');
check(await warte(`return !f.test.fest.laeuft && !f.feiert`, 15000), 'Es endet von selbst');
check(JSON.stringify(await lies(`return { x: Math.round(m.view.x), y: Math.round(m.view.y), z: +m.view.z.toFixed(3) }`)) === JSON.stringify(blick), 'Die Karte steht, wo sie war', blick);
await p.waitForTimeout(1200);
check(await lies(`return !f.test.dank.wartet && !f.dank?.laeuft`), 'Doppelt gefeiert wird nicht: kein Dankeschön hinterher');
await lies(`const x = m.houses.find((x) => x.p.id === 'reihenhaus'); m.openHouse(x.p)`);
await p.waitForTimeout(400);
await tippe('Map', kauf, 300);
check(await lies(`return m.houses.find((x) => x.p.id === 'reihenhaus').p.level === 6 && f.test.fest.n === 1`), 'Stufe 6: kein Richtfest');
await lies(`m.closeCard(false); window.__fertig = 0; const x = m.houses.find((x) => x.p.id === 'bauernhaus'); m.feiereRichtfest(f.ortVon(x), () => window.__fertig++)`);
await p.waitForTimeout(500);
await tap({ x: VP.width / 2, y: VP.height * 0.75 }, 100);
check(await warte(`return window.__fertig === 1 && !f.test.fest.laeuft`, 4000), 'Mit einem Ort aufrufbar, ein Tipp beendet es');
// Mitten in der Feier gedreht: Alles ist aufgeräumt, nichts bleibt liegen.
await lies(`m.feiereRichtfest(f.ortVon(m.houses.find((x) => x.p.id === 'bauernhaus')))`);
await p.waitForTimeout(700);
await p.setViewportSize(quer ? { width: 720, height: 1280 } : { width: 1280, height: 720 });
check(await warte(`return m.scale.width > m.scale.height === ${!quer} && !!f && !f.test.fest.laeuft && !m.children.getByName('dank')`, 45000), 'Beim Drehen endet das Richtfest sauber');
await p.setViewportSize(VP);
await warte(`return m.scale.width > m.scale.height === ${quer} && !!f`, 45000);
await lies(`m.closeCard(false)`);

// ---------- 7. Mit `?titel` bleibt es still ----------
console.log('== ?titel ==');
await karte({ stadt: 90000, extra: { summe: 12e6, urkunde: 0, wunschStadt: 'fest' } }, '?titel');
await p.waitForTimeout(3500);
await lies(`f.test.dank.vergiss(); f.h.src().addTaler(-100)`);
await p.waitForTimeout(2500);
check(await lies(`return !f.urkunde && !f.dank && s.extra.urkunde === 0`), 'Keine Urkunde und kein Dankeschön von selbst');

// ---------- 8. Ohne die gebackenen Bilder ----------
console.log('== ?look=alt ==');
await karte({ stadt: 90000, extra: { summe: 2e5, urkunde: 0, wunschStadt: 'fest' } }, '?look=alt');
check(await warte(`return !!f.urkunde?.fertig()`, 45000), 'Urkunde auch im alten Look');
await shot('8a_alt');
await lies(`f.urkunde.schliessen(); m.feiereRichtfest(f.ortVon(m.houses[0]))`);
check(await warte(`return !f.test.fest.laeuft`, 15000), 'Richtfest auch im alten Look');

const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(!miss.length, 'keine fehlenden Übersetzungen', miss);
console.log('missing', JSON.stringify(miss));
console.log('errors', JSON.stringify(errs));
await b.close();
if (errs.length) console.log('FEHLER Seitenfehler', errs.length);
if (fails.length || errs.length) { console.log(`FEHLER (${fails.length}):`, fails.join(' | ')); process.exit(1); }
console.log('ALLES OK');
