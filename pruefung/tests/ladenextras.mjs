// Neues im Laden (seit 0.99.12): Reiter „Extras“ mit buntem Tag, Wunschzettel, Kuckucksuhr und Kassenlade beim ersten Verkauf.
// 1. „Extras“ gibt es erst im geschafften Markt, als sechsten und letzten Reiter. Bestellen kostet den Preis auf dem Schild, ist sofort gespeichert und geht je Tag einmal. Der bestellte Tag
//    kommt wirklich: auch nach einem Abbruch, nach „Laden geschlossen“, bei Hitzewelle und im Advent, in der Meisterprüfung und mit `?titel`. Neu aufgebaut: weg.
// 2. „Merken“ steht unter dem Kaufknopf, wenn das Geld nicht reicht. Der Zettel klebt an der Sache, der Balken wächst im Laden und in der Schicht, es klingelt
//    einmal, nach dem Kauf ist alles weg. Am ersten Tag im Spiel gibt es ihn nicht. 3. Kuckucksuhr je Markt einmal, auch bei alten Ständen, wegtippbar.
// 4. Kassenlade einmal je Schicht, unter einer Sekunde, nicht in der Tages-Challenge. 5. Alter Look, Drehen, keine fehlenden Texte.
//   node tests/ladenextras.mjs <port|land|lang> <de|en|es|ru>     Bilder nach /tmp/t (Le<p|l|n>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const FORM = { port: { width: 720, height: 1280 }, land: { width: 1280, height: 720 }, lang: { width: 720, height: 1560 } };
const VP = FORM[fmt];
const tag = `Le${{ port: 'p', land: 'l', lang: 'n' }[fmt]}_${L}`;
const URL0 = process.env.URL || new URL('../dist-single/index.html', import.meta.url).href;
const KEY = 'milchwerk-save-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL0);
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const wort = (...z) => z[['de', 'en', 'es', 'ru'].indexOf(L)];
const TXT = {
  extras: wort('Extras', 'Extras', 'Extras', 'Экстра'), morgen: wort('Morgen: ', 'Tomorrow: ', 'Mañana: ', 'Завтра: '), bestellt: wort('✓ Bestellt', '✓ Booked', '✓ Reservado', '✓ Заказано'),
  heute: wort('Heute, wie bestellt: ', 'Today, as booked: ', 'Hoy, como pediste: ', 'Сегодня, как заказано: '), kuckuck: wort('Kuckuh!', 'Cuck-moo!', '¡Cu-muu!', 'Ку-муу!'),
  reicht: wort('Reicht für: ', 'Enough for: ', 'Alcanza para: ', 'Хватает на: '), nachTag1: wort('nach dem ersten Tag', 'after the first day', 'tras el primer día', 'после первого дня'),
};
const ARTEN = ['regen', 'konzert', 'ernte', 'geburtstag', 'sonne'];
const REIHE = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
const shop = (o) => ({ day: 9, taler: 900, stars: 12, seen: 15, upgrades: {}, wishSeen: true, ...o });
/** Ein weit gespielter Stand. `fertig`: Der aktuelle Markt ist geschafft. */
const stand = ({ fertig = true, ...o } = {}) => {
  const m = REIHE.indexOf(o.mode ?? 'hof');
  return { v: 3, mode: 'hof', stadt: 12800, know: 15, news: 15, started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ['erster'], tutDone: true, won: false, marktOpen: true, hubSeen: true, heuteSeen: true, music: 0, sound: 0, umgebung: 0, lang: L,
    shops: Object.fromEntries(REIHE.slice(0, m).map((id) => [id, shop({ stars: 90 })])), miles: REIHE.slice(0, m + (fertig ? 1 : 0)).map((id) => `${id}-sterne`),
    story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1'], handover: 99, szenen: REIHE }, ...shop({ stars: fertig ? 95 : 12, day: 14 }), ...o };
};
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const warte = async (fn, arg, ms = 12000) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 60 }); return true; } catch { return false; } };
const tap = async (o, ms = 250) => { const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
/** Schreibt mit, wann Uhr, Kassenlade und Klingel kommen und gehen, und wie oft Jacki aus der Uhr springt. */
const horche = () => p.evaluate(() => {
  const spur = (window.__spur = { kuckuck: [], kassenlade: [], 'wunsch-glocke': [], sprung: 0 });
  const da = {};
  window.__game.events.on('poststep', () => {
    for (const sc of ['Shop', 'Game']) {
      const s = window.__game.scene.getScene(sc);
      if (!s?.sys?.isActive()) continue;
      for (const n of ['kuckuck', 'kassenlade', 'wunsch-glocke']) {
        const o = s.children.getByName(n);
        if (o && da[n] !== o) { da[n] = o; spur[n].push({ an: s.time.now, aus: 0, taste: !!o.input }); }
        else if (!o && da[n]) { da[n] = null; spur[n].at(-1).aus = s.time.now; }
      }
      const uhr = sc === 'Shop' && s.children.list.find((o) => o.type === 'Container' && o.getByName?.('kuckuck-jacki'));
      const j = uhr && uhr.getByName('kuckuck-jacki');
      // Jeder Sprung stellt sie einmal in die Tür zurück. Gezählt wird das, nicht das Bild: Bei wenigen Bildern je Sekunde fiele sonst einer weg.
      if (j && !j.gezaehlt) { const alt = j.setPosition; j.gezaehlt = true; j.setPosition = function (...a) { spur.sprung++; return alt.apply(this, a); }; }
    }
  });
});
const spur = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__spur)));
const imLaden = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Shop') && window.__game.scene.getScene('Shop').sys.settings.status === 5 && window.__game.scene.getScene('Shop').tafel, null, { timeout: 30000 }); };
/** Spielstand laden und den Markt über die Karte betreten. */
const hinein = async (s, look = '') => {
  await laden(p, KEY, s, { url: URL0 + look, ms: 1100 });
  await horche();
  await p.evaluate(() => window.__town.play(window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor'), window.__save().mode));
  await imLaden();
  await p.waitForTimeout(1000);
};
/** Tippt auf eine Stelle der Tafel (`tab:extras`, `b:regen`, `kauf`, `merken` …). */
const auf = async (k, ms = 420) => {
  const o = await p.evaluate((k) => window.__game.scene.getScene('Shop').spots[k] ?? null, k);
  if (!o) return check(false, `Stelle „${k}“ gibt es`);
  await tap(o, ms);
  await imLaden();
};
/** Zwei Tipps kurz nacheinander, wie mit dem Finger: Der zweite wartet nicht, bis das Spiel den ersten verarbeitet hat. */
const cdp = await p.context().newCDPSession(p);
const doppel = async (k) => {
  const q = await p.evaluate((k) => { const o = window.__game.scene.getScene('Shop').spots[k]; const r = window.__game.canvas.getBoundingClientRect(); const f = r.width / window.__game.scale.width; return { x: r.left + o.x * f, y: r.top + o.y * f }; }, k);
  await p.mouse.move(q.x, q.y);
  const alle = [];
  for (let i = 0; i < 2; i++) {
    for (const type of ['mousePressed', 'mouseReleased']) alle.push(cdp.send('Input.dispatchMouseEvent', { type, ...q, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }));
    await new Promise((r) => setTimeout(r, 120));
  }
  await Promise.all(alle);
  await p.waitForTimeout(900);
};
/** Was auf der Tafel und dem Blatt daneben steht. Schilder und Tafeln darüber zählen nicht. */
const bild = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Shop'); const W = s.scale.width; const H = s.scale.height; const T = []; const K = [];
  const walk = (o) => {
    if (!o.visible || o.alpha === 0) return;
    if (o.type === 'Text' && o.text) { const r = o.getBounds(); T.push({ t: o.text, x: r.x, y: r.y, r: r.right, b: r.bottom }); }
    if (o.list) { if (o.input && o.list.some((c) => c.type === 'Text')) K.push({ t: o.list.find((c) => c.type === 'Text').text, x: o.x, y: o.y, w: o.width, h: o.height, an: o.input.enabled && o.getData('enabled') !== false, punkt: !!o.getData('hinweis') }); o.list.forEach((c) => walk(c)); }
  };
  s.children.list.filter((o) => (o.depth ?? 0) < 900 && o.depth !== 20).forEach((o) => walk(o));
  const stoss = [];
  T.forEach((a, i) => T.slice(i + 1).forEach((c) => { const w = Math.min(a.r, c.r) - Math.max(a.x, c.x); const h = Math.min(a.b, c.b) - Math.max(a.y, c.y); if (w > 3 && h > Math.min(a.b - a.y, c.b - c.y) * 0.34) stoss.push([a.t.slice(0, 24), c.t.slice(0, 24), Math.round(w), Math.round(h)]); }));
  // Zwei Knöpfe dürfen sich nicht berühren (die Kante unter dem Knopf zählt mit).
  K.forEach((a, i) => K.slice(i + 1).forEach((c) => { if (Math.abs(a.x - c.x) < (a.w + c.w) / 2 && Math.abs(a.y - c.y) < (a.h + c.h) / 2 + 4) stoss.push([a.t, c.t, 'Knopf']); }));
  const w = s.wunsch?.balken;
  return { texte: T.map((a) => a.t), knoepfe: K, stoss, raus: T.filter((a) => a.x < 4 || a.r > W - 4 || a.y < 0 || a.b > H).map((a) => a.t), wahl: s.wahl, tab: s.tab, spots: s.spots,
    zettel: s.tafel.regal.list.filter((o) => o.name === 'wunsch-zettel').map((o) => ({ x: o.x, y: o.y })), balken: w ? { ...w.zeigt, x: w.x, y: w.y, w: w.breit } : null, W, H };
});
const passt = async (was) => { const v = await bild(); check(!v.stoss.length && !v.raus.length, `${was}: alles lesbar, nichts stößt an`, { stoss: v.stoss, raus: v.raus }); return v; };
const kauf = (v) => v.knoepfe.find((k) => Math.abs(k.x - v.spots.kauf.x) < 3 && Math.abs(k.y - v.spots.kauf.y) < 3);
/** Startet den nächsten Tag und gibt zurück, was er ist. */
const schicht = async () => {
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
  await p.waitForFunction(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').sys.settings.status === 5, null, { timeout: 30000 });
  await p.waitForTimeout(350);
  return p.evaluate(() => { const s = window.__game.scene.getScene('Game'); return { bunt: s.bunt, texte: s.children.list.filter((o) => o.type === 'Text' && o.depth >= 4000).map((o) => o.text), besuch: s.visitWho }; });
};
const G = (code) => p.evaluate((code) => new Function('s', code)(window.__game.scene.getScene('Game')), code);
/** Die Tafel vor der Schicht zu und los. Die Uhr des Tages steht, damit nichts von selbst passiert.
 *  Das Datum bestimmt das Ereignis der Tages-Challenge: Bei Lieferverzug kommt der erste Wagen erst nach `deliveryIn` Sekunden. */
const los = async () => {
  await G('s.children.list.filter((o) => o.depth >= 3990).forEach((o) => o.destroy()); s.startOpen = 0; s.begun = true; s.running = true;');
  await G('const bis = 120 + Math.ceil(s.deliveryIn / 0.05); for (let i = 0; i < bis && s.items.filter((x) => !x.sour).length < 3; i++) s.step(0.05); s.step = () => {}; s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); });');
  await p.waitForTimeout(500);
};
/** Ein Verkauf für `pay` Taler, wie ihn ein Tipp auf die fertige Karte auslöst. */
const verkaufe = (pay) => G(`const it = s.items.find((x) => !x.sour && s.shelves.some((q) => q.product === x.product)); const sh = s.shelves.find((q) => q.items.some((i) => !i.sour)) ?? s.shelves.find((q) => q.product === it.product);
  if (!sh.items.length) s.autoPlace(it); sh.items.forEach((i) => { i.sour = false; });
  const o = s.addOrder({ slot: 0, kind: 'normal', counts: [[sh.product, 1]], pay: ${pay}, max: 20, patience: 20, title: 'x', face: 'face_1' }); o.ready = true; s.tryServe(o); return s.stats.served;`);
const abend = async (code = '', zu = false) => {
  await G(`${code}; s.running = true; s.endDay(${zu});`);
  await p.waitForFunction(() => window.__game.scene.isActive('Shop') && window.__game.scene.getScene('Shop').feier, null, { timeout: 30000 });
  await imLaden();
};
const feierVorbei = () => warte(() => !window.__game.scene.getScene('Shop').feier?.laeuft, null, 20000);
/** Die drei Geräte der Küche je Markt. Seit 0.99.25 gehören sie zu „alles gekauft“. */
const KUECHE = { dorf: ['sahne', 'kuchen', 'quark'], markt: ['kaffee', 'pudding', 'milchreis'] };
/** Alles in diesem Markt gekauft, bis auf das, was in `ohne` steht. */
const voll = (id, ohne = {}) => p.evaluate(([kueche, ohne]) => {
  const c = window.__costs; const up = Object.fromEntries(kueche.map((g) => [`m_${g}`, 1]));
  for (const u of c.UPGRADES) up[u.id] = u.max;
  for (const g of c.GROUPS) { up[`s_${g.id}`] = 1; for (const q of c.SORTER_PARTS) if (!q.only || q.only === g.id) up[`s_${g.id}_${q.id}`] = q.max; }
  for (const h of c.HELPERS) up[`h_${h.id}`] = h.max;
  return { ...up, h_leitung: 1, ...ohne };
}, [KUECHE[id], ohne]);

// ---------- 1. Bunten Tag bestellen ----------
console.log('== Extras ==');
await hinein(stand({ mode: 'dorf', fertig: false, taler: 90000 }));
let v = await bild();
check(!v.spots['tab:extras'] && !v.texte.includes(TXT.extras), 'Markt noch nicht geschafft: kein Reiter „Extras“');
// Die Murmelbahn ist schon ganz da (seit 0.99.13 kann man sie wirklich kaufen): So geht es hier nur um den bunten Tag.
await hinein(stand({ mode: 'dorf', taler: 90000, extra: { murmel: { dorf: 3 } } }));
v = await bild();
// Seit 0.99.25 steht „Küche“ gleich neben „Ausbauen“: Aus fünf Reitern sind sechs geworden.
const reiter = v.knoepfe.filter((k) => Math.abs(k.y - v.spots['tab:laden'].y) < 3).sort((a, b) => a.x - b.x);
const namen = [...(await Promise.all(['Ausbauen', 'Sortierer', 'Helfer', 'Einrichten'].map((t) => p.evaluate((t) => window.__einrichtung.tr(t), t)))), TXT.extras];
namen.splice(1, 0, wort('Küche', 'Kitchen', 'Cocina', 'Кухня'));
check(reiter.map((k) => k.t).join() === namen.join() && reiter[5].punkt, 'Geschafft: „Extras“ ist der sechste und letzte Reiter, mit Punkt', reiter);
await auf('tab:extras');
v = await passt('Extras');
check(v.tab === 'extras' && v.spots['e:bunt'] && ARTEN.every((a) => v.spots[`b:${a}`]) && v.wahl === 'b:regen', 'Oben der bunte Tag, darunter die fünf Arten', { wahl: v.wahl, spots: Object.keys(v.spots) });
await auf('e:bunt');
check((await bild()).wahl === 'b:regen', 'Ein Tipp aufs obere Brett kauft nichts und ändert hier nichts');
await auf('b:konzert');
v = await passt('Platzkonzert gewählt');
const preis = Number(kauf(v).t.replace(/\D/g, ''));
check(kauf(v).an && preis > 0, 'Kaufknopf mit Preis', kauf(v));
await shot('1_extras');
await auf('kauf', 700);
v = await passt('Bestellt');
let s = await sv();
check(s.taler === 90000 - preis && s.extra.bunt.dorf?.id === 'konzert' && s.extra.bunt.dorf.day === s.day, 'Bezahlt und für den nächsten Tag vorgemerkt', { taler: s.taler, preis, bunt: s.extra.bunt, day: s.day });
check(v.texte.some((t) => t.startsWith(TXT.morgen)) && kauf(v).t === TXT.bestellt && !kauf(v).an, 'Die Tafel zeigt „Morgen: …“ und „Bestellt“', { kauf: kauf(v) });
await shot('2_bestellt');
await auf('kauf');
await auf('b:sonne');
v = await passt('Andere Art nach der Bestellung');
check(!kauf(v).an, 'Eine zweite Bestellung geht heute nicht');
await auf('kauf');
await p.evaluate(() => window.__game.scene.getScene('Shop').tafel.angebote.extras.forEach((a) => a.kaufen()));
s = await sv();
check(s.taler === 90000 - preis && s.extra.bunt.dorf.id === 'konzert', 'Auch nicht mit Gewalt, nichts wird abgebucht', s.extra.bunt);
await auf('tab:laden');
check(!(await bild()).knoepfe.find((k) => k.t === TXT.extras).punkt, 'Nach der ersten Bestellung lädt kein Punkt mehr ein');
await p.reload();
await p.waitForFunction(() => window.__game?.isRunning && window.__save?.().extra.bunt.dorf, null, { timeout: 45000 }).catch(() => undefined);
check((await sv()).extra.bunt.dorf?.id === 'konzert', 'Nach dem Neuladen ist noch bestellt');

console.log('== Der bestellte Tag kommt ==');
await hinein(stand({ mode: 'hof', extra: { bunt: { hof: { id: 'ernte', day: 14 } } } }));
await schicht();
check(await G('const m = s.products.reduce((n, q) => n + q.price, 0) / s.products.length; const w = s.products.find((q) => q.id === s.buntWant); return s.bunt === "ernte" && (!w || w.price <= m);'), 'Ein bestellter Tag bringt nicht mehr Geld: Gefragt ist nur, was höchstens so viel kostet wie der Durchschnitt');
await hinein(stand({ mode: 'dorf', extra: { bunt: { dorf: { id: 'geburtstag', day: 14 } } } }));
let t = await schicht();
check(t.bunt === 'geburtstag' && t.texte.some((x) => x.includes(TXT.heute)), 'Er kommt, und die Tafel sagt „wie bestellt“', t);
await shot('3_tag');
t = await schicht();
check(t.bunt === 'geburtstag', 'Tag abgebrochen: Er kommt noch einmal', t);
await los();
await abend('s.hearts = 0', true);
check((await sv()).day === 14, 'Laden geschlossen: Der Tag wird wiederholt');
t = await schicht();
check(t.bunt === 'geburtstag', 'Tag wiederholen: Er kommt auch dann', t);
await los();
await abend('Object.assign(s.stats, { served: 9, missed: 0 })');
await feierVorbei();
s = await sv();
await p.evaluate(() => { const x = window.__game.scene.getScene('Shop'); window.__save().taler = 90000; x.tab = 'extras'; x.scene.restart(x.stats); });
await p.waitForTimeout(700);
v = await passt('Extras am Abend');
check(s.day === 15 && kauf(v).an && !v.texte.some((x) => x.startsWith(TXT.morgen)), 'Am Tag danach geht die nächste Bestellung', { day: s.day, kauf: kauf(v) });
await auf('b:ernte');
await auf('kauf', 700);
check((await sv()).extra.bunt.dorf.day === 15, 'Am Abend bestellt gilt für morgen');
for (const id of ARTEN) {
  await p.evaluate((id) => { const x = window.__save(); x.extra.bunt[x.mode] = { id, day: x.day }; }, id);
  // Hitzewelle als Tageskarte und Advent: Bezahlt ist bezahlt, auch wenn der Zufall diese Art heute nicht nähme.
  t = await schicht();
  const hitze = await G("const a = s.has; s.has = (e) => e === 'hitze' || a.call(s, e); s.planSurprises(); s.has = a; return s.bunt;");
  check(t.bunt === id && hitze === id, `${id}: kommt, auch bei Hitzewelle`, { t: t.bunt, hitze });
}
await hinein(stand({ mode: 'dorf', extra: { bunt: { dorf: { id: 'sonne', day: 14 } } } }));
await p.evaluate(() => window.__meister.sondertag.startPruefung('frisch'));
t = await schicht();
check(t.bunt === 'sonne' && !t.besuch, 'In der Meisterprüfung kommt er auch', t);
await p.evaluate(() => window.__meister.sondertag.endSondertag());
await hinein(stand({ mode: 'dorf', extra: { bunt: { dorf: { id: 'regen', day: 14 } }, wunschLaden: { dorf: 'h:kasse' } } }), '?titel');
t = await schicht();
check(t.bunt === 'regen' && !t.besuch, 'Mit ?titel kommt genau der bestellte Tag, kein Besuch', t);
check(await G('return !s.wunsch'), 'Mit ?titel zeigt sich kein Wunschzettel');

console.log('== Neu aufgebaut ==');
await hinein(stand({ mode: 'markt', taler: -400, stadt: 50, day: 14, extra: { bunt: { markt: { id: 'regen', day: 14 } } } }));
const neu = await p.evaluate(() => window.__einrichtung.tr('Markt neu aufbauen'));
const nk = (await bild()).knoepfe.find((k) => k.t === neu);
check(!!nk, 'Pleite: „Markt neu aufbauen“');
if (nk) { await tap(nk, 900); await tap(nk, 1200); }
s = await sv();
check(s.day === 1 && !s.extra.bunt.markt, 'Nach dem Neuaufbau liegt keine alte Bestellung herum', { day: s.day, bunt: s.extra.bunt });
await hinein(stand({ mode: 'markt', taler: 90000, day: 1 }));
await auf('tab:extras');
v = await passt('Extras am ersten Tag des Markts');
check(!kauf(v).an && v.texte.some((x) => x.replace(/\n/g, ' ') === TXT.nachTag1), 'Am ersten Tag gibt es noch nichts zu bestellen', kauf(v));

// ---------- 2. Wunschzettel ----------
console.log('== Wunschzettel ==');
await laden(p, KEY, { ...stand({ fertig: false, taler: 20, day: 2, stars: 3, know: 2, news: 2 }), stadt: 0, hubSeen: false, lern: { da: [], tag: '', alt: false } }, { url: URL0, ms: 1100 });
await horche();
await p.evaluate(async () => { const g = window.__game; const x = g.scene.getScenes(true).find((q) => q.scene.key !== 'Cursor'); window.__save().extra.wunschLaden.hof = 'u:regal'; x.scene.start('Game'); });
await p.waitForFunction(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').sys.settings.status === 5, null, { timeout: 30000 });
check(await G('return !s.wunsch'), 'Neu im Spiel, zweiter Morgen: noch kein Balken an der Kasse');
await hinein(stand({ mode: 'markt', taler: 600, upgrades: { s_milch: 1 } }));
await auf('tab:sortierer');
await auf('p:arm');
v = await passt('Merken');
check(v.spots.merken && !kauf(v).an && !v.zettel.length && !v.balken, 'Zu teuer: Unter dem Kaufknopf steht „Merken“', { spots: v.spots.merken, kauf: kauf(v) });
await auf('merken', 700);
v = await passt('Gemerkt');
s = await sv();
check(s.extra.wunschLaden.markt === 'p:milch:arm' && v.wahl === 'p:arm' && v.tab === 'sortierer', 'Gemerkt und gespeichert, die Sache bleibt gewählt', { w: s.extra.wunschLaden, wahl: v.wahl });
const nah = (z, o, r) => z && o && Math.hypot(z.x - o.x, z.y - o.y) < r;
check(v.zettel.length === 1 && nah(v.zettel[0], v.spots['p:arm'], 110), 'Der Zettel klebt an der Sache', { z: v.zettel, s: v.spots['p:arm'] });
const armPreis = Number(kauf(v).t.replace(/\D/g, ''));
check(v.balken && v.balken.key === 'p:milch:arm' && Math.abs(v.balken.anteil - 600 / armPreis) < 0.01, 'Neben der Kasse steht der Balken', v.balken);
await shot('4_gemerkt');
await auf('merken', 700);
v = await bild();
check(!(await sv()).extra.wunschLaden.markt && !v.zettel.length && !v.balken, 'Noch einmal: Der Zettel ist wieder weg');
await auf('t:drinks');
// Doppeltipp: Der zweite Tipp nimmt den Zettel nicht gleich wieder ab.
await doppel('merken');
await auf('tab:laden');
v = await passt('Balken von einem anderen Reiter aus');
check((await sv()).extra.wunschLaden.markt === 't:drinks' && !!v.balken, 'Eine andere Sache gemerkt: Der Balken bleibt in jedem Reiter');
await tap({ x: v.balken.x + v.balken.w / 2, y: v.balken.y + 20 }, 700);
v = await bild();
check(v.tab === 'sortierer' && v.wahl === 't:drinks', 'Ein Tipp auf den Balken öffnet die Sache', { tab: v.tab, wahl: v.wahl });
await auf('tab:laden');
check(!(await bild()).spots.merken, 'Was man sich leisten kann, hat kein „Merken“', (await bild()).wahl);

console.log('== Balken in der Schicht ==');
/** Der Balken der Kasse und alle Texte der Leiste: Nichts darf darunterliegen. */
const leiste = () => G(`const z = s.wunsch?.zeigt; if (!z) return null; const T = [s.timeText, s.heartText, s.goalText, s.sealText, s.contractText, s.prizeText, s.talerText, s.levelText].filter((t) => t?.active && t.text).map((t) => { const r = t.getBounds(); return { t: t.text, x: r.x, y: r.y + r.height * 0.18, r: r.right, b: r.bottom - r.height * 0.18 }; });
  const teile = [s.wunsch.bild, s.wunsch.zettel].filter((o) => o?.visible).map((o) => o.getBounds()).map((r) => ({ x: r.x, y: r.y, r: r.right, b: r.bottom })); teile.push({ x: z.x, y: z.y, r: z.x + z.w, b: z.y + (z.neben ? 16 : 10) });
  const c = s.coin.getBounds(); T.push({ t: 'Münze', x: c.x + 5, y: c.y + 5, r: c.right - 5, b: c.bottom - 5 });
  return { ...z, stoss: T.filter((a) => teile.some((q) => Math.min(a.r, q.r) - Math.max(a.x, q.x) > 1 && Math.min(a.b, q.b) - Math.max(a.y, q.y) > 1)).map((a) => a.t), unten: Math.max(...teile.map((q) => q.b)) };`);
const preisDrinks = Number((await (async () => { await auf('tab:sortierer'); await auf('t:drinks'); return kauf(await bild()); })()).t.replace(/\D/g, ''));
await p.evaluate((n) => { window.__save().taler = n; }, preisDrinks - 200);
await schicht();
await los();
let k = await leiste();
check(k && k.key === 't:drinks' && !k.reicht && !k.stoss.length, 'An der Kasse steht der Balken und verdeckt nichts', k);
await verkaufe(40);
await warte(() => !window.__game.scene.getScene('Game').children.getByName('kassenlade') && window.__spur.kassenlade.at(-1)?.aus, null, 8000);
const k2 = await leiste();
check(k2.anteil > k.anteil && !k2.reicht && !(await spur())['wunsch-glocke'].length, 'Mit der Einnahme wächst er', { vor: k.anteil, nach: k2.anteil });
await shot('5_schicht');
await verkaufe(400);
// Sie steht keine zwei Sekunden. Deshalb misst die Seite selbst, sobald sie ganz aufgesprungen ist: Auf langsamen Rechnern war sie sonst schon wieder weg.
const gl = await p.waitForFunction(() => {
  const s = window.__game.scene.getScene('Game');
  const g = s.children.getByName('wunsch-glocke');
  if (!g || g.alpha < 1 || Math.abs(g.scaleX - 1) > 0.001) return null;
  const r = g.getBounds();
  return { t: g.list.find((o) => o.type === 'Text').text, x: r.x, r: r.right, W: s.scale.width };
}, null, { timeout: 12000, polling: 'raf' }).then((h) => h.jsonValue(), () => null);
await shot('6_klingel');
check(gl && gl.t.startsWith(TXT.reicht) && gl.x > 0 && gl.r < gl.W, 'Das Geld reicht: Die Klingel steht im Bild und nennt die Sache', gl);
k = await leiste();
check(k.reicht && !k.stoss.length, 'Der Balken ist voll', k);
await verkaufe(100);
await warte(() => window.__spur['wunsch-glocke'].at(-1)?.aus);
await p.waitForTimeout(900);
let sp = await spur();
check(sp['wunsch-glocke'].length === 1 && !sp['wunsch-glocke'][0].taste, 'Es klingelt einmal, und die Klingel fängt keinen Tipp ab', sp['wunsch-glocke']);
check(sp.kassenlade.length === 1, 'Drei Verkäufe, eine Kassenlade', sp.kassenlade);
check((sp.kassenlade[0]?.aus - sp.kassenlade[0]?.an) < 1000 && !sp.kassenlade[0]?.taste, 'Sie ist unter einer Sekunde wieder weg und fängt keinen Tipp ab', sp.kassenlade);
// Drehen mitten in der Schicht: Der Balken ist wieder da, die Lade kommt nicht noch einmal.
await p.setViewportSize(FORM[fmt === 'land' ? 'port' : 'land']);
await p.waitForTimeout(1500);
await p.setViewportSize(VP);
await p.waitForTimeout(1500);
k = await leiste();
check(k?.reicht && !k.stoss.length, 'Nach dem Drehen steht der Balken wieder da', k);
await los();
await verkaufe(60);
await p.waitForTimeout(1500);
sp = await spur();
check(sp.kassenlade.length === 1 && sp['wunsch-glocke'].length === 1, 'Nach dem Drehen springt nichts ein zweites Mal auf', sp);

console.log('== Abend und Kauf ==');
await abend('window.__save().taler = 60000; Object.assign(s.stats, { served: 9, missed: 0 })');
await feierVorbei();
await p.waitForTimeout(400);
v = await passt('Abend mit Balken');
check(v.balken?.reicht && (await spur())['wunsch-glocke'].length === 1, 'Am Abend steht der Balken neben „Alles zeigen“, es klingelt nicht noch einmal', v.balken);
await shot('7_abend');
await auf('tab:sortierer');
await auf('t:drinks');
v = await bild();
check(v.spots.merken && kauf(v).an && v.zettel.length === 1, 'Es reicht: Kaufknopf an, der Zettel klebt noch und lässt sich abnehmen', { zettel: v.zettel, kauf: kauf(v) });
await auf('kauf', 800);
v = await bild();
check(!(await sv()).extra.wunschLaden.markt && !v.zettel.length && !v.balken, 'Nach dem Kauf ist der Zettel weg', (await sv()).extra.wunschLaden);
await hinein(stand({ mode: 'markt', taler: 60000, extra: { wunschLaden: { markt: 't:drinks' } }, upgrades: { s_milch: 1 } }));
await auf('tab:sortierer');
await auf('t:drinks');
await auf('merken', 700);
v = await bild();
check(!(await sv()).extra.wunschLaden.markt && !v.zettel.length && !v.spots.merken && kauf(v).an, 'Auch wenn das Geld reicht, geht der Zettel wieder ab', { w: (await sv()).extra.wunschLaden, spots: v.spots.merken });
// Doppeltipp auf den Kaufknopf: Danach fehlt das Geld, und wo eben noch der Knopf war, liegt „Merken“.
await hinein(stand({ mode: 'markt', taler: 60000, extra: { wunschLaden: { markt: 't:drinks' } }, upgrades: { s_milch: 1 } }));
await auf('tab:sortierer');
await auf('p:arm');
await p.evaluate((n) => { window.__save().taler = n; }, armPreis);
v = await bild();
await tap({ x: v.spots.kauf.x, y: v.spots.kauf.y + 24 }, 90);
await tap({ x: v.spots.kauf.x, y: v.spots.kauf.y + 24 }, 700);
v = await bild();
check((await sv()).extra.wunschLaden.markt === 't:drinks' && v.spots.merken, 'Doppeltipp auf den Kaufknopf heftet nichts Neues an', { w: (await sv()).extra.wunschLaden, merken: v.spots.merken });

console.log('== Klingel am Abend ==');
await hinein(stand({ mode: 'dorf', taler: 200, extra: { wunschLaden: { dorf: 'h:kasse' } } }));
await schicht();
await los();
await abend('window.__save().taler = 30000; Object.assign(s.stats, { served: 9, missed: 0 })');
await feierVorbei();
check(await warte(() => window.__spur['wunsch-glocke'].length === 1), 'Bringt erst der Abschluss genug, klingelt es am Abend');
await p.waitForTimeout(200);
await shot('8_abendklingel');
await p.setViewportSize(FORM[fmt === 'land' ? 'port' : 'land']);
await p.waitForTimeout(1200);
await p.setViewportSize(VP);
await imLaden();
await p.waitForTimeout(1200);
check((await bild()).balken?.key === 'h:kasse' && (await spur())['wunsch-glocke'].length <= 2, 'Gedreht: Der Balken steht noch da', (await bild()).balken);

// Nach einem geschlossenen Laden bleibt es still (seit 0.99.54), auch wenn das Geld reicht.
await hinein(stand({ mode: 'dorf', taler: 200, extra: { wunschLaden: { dorf: 'h:kasse' } } }));
await schicht();
await los();
await abend('window.__save().taler = 30000; Object.assign(s.stats, { served: 9, missed: 0 })', true);
await feierVorbei();
await p.waitForTimeout(1500);
v = await bild();
check(v.balken?.reicht && !(await spur())['wunsch-glocke'].length && await p.evaluate(() => { const f = window.__game.scene.getScene('Shop').feier; return f.jacki.mood === 'traurig'; }), 'Laden geschlossen: Das Geld reicht, aber es klingelt nicht, und Jacki ist traurig', { balken: v.balken, spur: await spur() });

// ---------- 3. Kuckucksuhr ----------
console.log('== Kuckucksuhr ==');
await hinein(stand({ mode: 'markt', taler: 90000, upgrades: await voll('markt', { h_leitung: 0 }) }));
await p.waitForTimeout(1200);
check(!(await spur()).kuckuck.length && !(await sv()).extra.kuckuck.length, 'Es fehlt noch etwas: keine Uhr');
await auf('tab:helfer');
await auf('leitung');
await auf('kauf', 300);
check(await warte(() => window.__spur.kuckuck.length === 1), 'Das Letzte gekauft: Die Kuckucksuhr klappt auf');
check((await sv()).extra.kuckuck.includes('markt'), 'Gemerkt, sobald sie da ist');
await warte(() => window.__spur.sprung >= 1);
await p.waitForTimeout(150);
await shot('9_kuckuck');
const ku = await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); return s.children.list.filter((o) => o.depth === 6002 && o.type === 'Text').map((o) => { const r = o.getBounds(); return { t: o.text, drin: r.x > 0 && r.right < s.scale.width && r.bottom < s.scale.height }; }); });
check(ku.length === 2 && ku[0].t === TXT.kuckuck && ku.every((x) => x.drin), 'Mit Satz, ganz im Bild', ku);
check(await warte(() => window.__spur.kuckuck[0]?.aus > 0, null, 15000), 'Sie geht von selbst wieder');
sp = await spur();
check(sp.sprung === 3 && sp.kuckuck[0].aus - sp.kuckuck[0].an < 4000, 'Dreimal heraus und hinein, unter vier Sekunden', sp);
await auf('tab:laden', 1800);
check((await spur()).kuckuck.length === 1, 'Danach kommt sie in diesem Markt nicht wieder');
await hinein(stand({ mode: 'markt', taler: 90000, upgrades: await voll('markt') }));
check(await warte(() => window.__spur.kuckuck.length === 1), 'Alter Stand, schon alles gekauft: Sie kommt beim Besuch');
// Ganz am Anfang (eine Viertelsekunde) zählt kein Tipp, sonst schlösse sie der Tipp vom Kauf davor.
await warte(() => (window.__game.scene.getScene('Shop').children.getByName('kuckuck')?.listenerCount('pointerdown') ?? 1) > 0);
await tap({ x: 60, y: 60 }, 100);
await warte(() => window.__spur.kuckuck[0]?.aus > 0, null, 3000);
sp = await spur();
check(sp.kuckuck[0]?.aus > 0 && (sp.sprung < 3 || sp.kuckuck[0].aus - sp.kuckuck[0].an < 2000), 'Ein Tipp schließt sie sofort', sp);
check(await p.evaluate(() => !window.__game.textures.exists('kuckuck_auf')), 'Ihre Bilder sind wieder aus dem Speicher');
await auf('tab:extras');
await auf('b:regen');
check((await bild()).wahl === 'b:regen', 'Danach ist der Laden wieder bedienbar');
await hinein(stand({ mode: 'markt', taler: 90000, upgrades: await voll('markt') }), '?titel');
await p.waitForTimeout(1800);
check(!(await spur()).kuckuck.length && !(await sv()).extra.kuckuck.length, 'Mit ?titel kommt keine Uhr');

// ---------- 4. Kassenlade in der Tages-Challenge ----------
console.log('== Kassenlade ==');
await hinein(stand({ mode: 'dorf', taler: 200, extra: { wunschLaden: { dorf: 'h:kasse' }, bunt: { dorf: { id: 'regen', day: 14 } } } }));
await p.evaluate(() => { const m = window.__meister; m.sondertag.startTages(m.tages.tagesPlan(m.tages.dateKey(new Date()))); });
t = await schicht();
await los();
await verkaufe(40);
await p.waitForTimeout(1500);
check(!t.bunt && !(await spur()).kassenlade.length && (await G('return !s.wunsch')), 'Tages-Challenge: kein bunter Tag, keine Lade, kein Balken', { bunt: t.bunt, spur: await spur() });
await p.evaluate(() => window.__meister.sondertag.endSondertag());
s = await sv();
check(s.extra.bunt.dorf?.day === 14 && s.extra.wunschLaden.dorf === 'h:kasse', 'Danach sind Bestellung und Zettel noch da', s.extra);

// ---------- 5. Alter Look ----------
console.log('== Alter Look ==');
await hinein(stand({ mode: 'dorf', taler: 900, upgrades: {}, extra: { wunschLaden: { dorf: 't:milch' } } }), '?look=alt');
await auf('tab:extras');
v = await passt('Alter Look, Extras');
await auf('merken', 700);
v = await passt('Alter Look, gemerkt');
check(v.zettel.length === 1 && v.balken, 'Alter Look: Zettel und Balken sind da');
await shot('10_alt');
await schicht();
await los();
await verkaufe(40);
check(await warte(() => window.__spur.kassenlade.length === 1), 'Alter Look: Die Lade springt auf');
await p.waitForTimeout(150);
await shot('11_alt_schicht');
await hinein(stand({ mode: 'dorf', taler: 900, upgrades: await voll('dorf') }), '?look=alt');
check(await warte(() => window.__spur.kuckuck.length === 1), 'Alter Look: Die Uhr kommt');
await p.waitForTimeout(900);
await shot('12_alt_kuckuck');

const missing = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(!missing.length, 'Keine fehlenden Übersetzungen', missing);
check(!errs.length, 'Keine Fehler im Browser', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
process.exitCode = fails.length ? 1 : 0;
