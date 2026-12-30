// Der Bestellzettel zeigt, was noch fehlt (Idee 2 aus der Durchsicht nach 0.99.5), im Browser:
// 1. An jeder Ware steht der Fortschritt („2/3“), gezählt wie beim Verkaufen (Nörgler, Schnäppchen, Bio, gereifter Käse, „ganz frisch“,
//    „ordentlich“). Voll ist grün mit Haken. Genug da, aber durcheinander: weder fehlend noch fertig. Neu gemalt wird nur bei Änderungen.
// 2. Tipp auf eine unfertige Bestellung (auch am Rand der Karte): Ein Schild nennt, was fehlt, und es leuchten genau so viele passende
//    Waren in der Lieferzone. Liegt keine da, meldet sich der Wagen, aber nur, wenn er wirklich etwas bringt. Sonst das volle Fach, das
//    unordentliche Fach oder der Käse, der noch reift.
// 3. Greifen, Einräumen, viele schnelle Tipps, „Weniger Bewegung“ und Drehen lassen nichts hängen.
// 4. Eine bis acht Sorten in jedem Stand: Nichts stößt aneinander, alles bleibt auf der Karte, das Schild im Bild. Russisch immer mit großer Schrift.
// 5. Im geführten Einstieg trägt die fertige Bestellung ihren Haken, passend zu Jackis Satz.
//   node tests/bestellzettel.mjs <port|land|handy> <de|en|es|ru>   „handy“: 360 × 780 mit großer Schrift
// Bilder nach /tmp/t (BZ<p|l|h>_<sprache>_*.png). Endet mit „ALLES OK“. Die Regeln ohne Browser prüft tests/kundschaft.ts.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { mkdirSync, existsSync } from 'node:fs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const [VW, VH] = fmt === 'port' ? [720, 1280] : fmt === 'land' ? [1280, 720] : [360, 780];
mkdirSync('/tmp/t', { recursive: true });
const exe = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/opt/pw-browsers/chromium'].find(existsSync);
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
const KEY = 'milchwerk-save-v2';
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: fmt === 'handy' ? 2 : 1, timezoneId: 'Europe/Berlin', locale: 'de-DE' });
// Mitte November: kein Fest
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

const M = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'khelfer', 'wache'];
const stand = { v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne', 'gross-sterne', 'feinkost-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, hubSeen: true, lang: L, music: 0, sound: 0, umgebung: 0, calm: false, day: 9, stars: 14, seen: 15, taler: 300, upgrades: { regal: 1 }, stock: {}, eventDay: 9, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 20, newSorts: [], tillAt: 0, friends: { hanne: 2, erna: 3 }, wishSeen: true, bigText: fmt === 'handy' || L === 'ru', story: { prolog: 'gesehen', later: 0, moments: M, notes: [], cards: [], handover: 0 } };
const g = (code) => p.evaluate(`(() => { const s = window.__game.scene.getScene('Game'); ${code} })()`);
const bis = async (code, what, ms = 20000) => {
  for (let left = ms; left > 0; left -= 50) { if (await g(code)) return true; await p.waitForTimeout(50); }
  check(false, `Wartezeit vorbei: ${what}`);
  return false;
};
const seite = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const shot = (n) => p.screenshot({ path: `/tmp/t/BZ${fmt[0]}_${L}_${n}.png` });

/** Beginnt einen Tag in diesem Markt, ohne neu zu laden. Danach passiert nichts mehr von allein, Regale und Lieferzone sind leer. */
const tag = async (mode, mehr = {}) => {
  await p.evaluate(([mode, mehr]) => {
    Object.assign(window.__save(), { mode, day: 9, stock: {}, taler: 300, eventId: '', eventDay: 9, calm: false, ...mehr });
    const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game');
  }, [mode, mehr]);
  await p.waitForFunction(() => window.__game.scene.getScene('Game').sys.settings.status === 5 && window.__game.scene.getScene('Game').shelves.length > 0, null, { timeout: 30000 });
  for (let k = 0; k < 200 && !(await g('return s.running;')); k++) {
    // Die Tafel vor der Schicht wegblättern
    const at = await g(`const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null;`);
    if (at) { const q = await seite(at); await p.mouse.click(q.x, q.y); }
    await p.waitForTimeout(150);
  }
  check(await g('return s.running;'), `${mode}: Die Schicht läuft`);
  await leer();
};
// Der Wagen kommt erst, wenn `wagen()` ihn ruft: Sonst käme er von selbst, sobald die Lieferzone leer ist.
const wagen = () => g('delete s.deliver; s.deliveryIn = 0;');
const leer = () => g(`s.deliver = () => false; s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); }); s.orderIn = s.stammIn = s.vorIn = s.testIn = s.deliveryIn = s.outageAt = s.inspectAt = s.visitAt = 99999; s.tickIn = 99999; s.timeLeft = 80; s.visitState = 3; s.grafLeft = 0; s.offer = null;
  s.wishes = []; s.cafes = []; s.trains = []; for (const it of s.items) it.destroy(); s.items = []; for (const sh of s.shelves) { for (const it of sh.items) it.destroy(); sh.items = []; s.refreshShelf(sh); }`);
/** Füllt Fächer: [[Nummer der Sorte, [Stunden …], { bio, ripe, sour }], …]. */
const regal = (l) => g(`for (const [k, leben, o = {}] of ${JSON.stringify(l)}) { const sh = s.stockOf(s.products[k]); sh.items.forEach((i) => i.destroy()); sh.items = [];
  for (const n of leben) { s.spawn(sh.product, n, 300, 300, 300, 300, 0, false, !!o.bio); const it = s.items.pop(); s.tweens.killTweensOf(it); it.st = 'shelf'; it.shelf = sh; it.shade.setVisible(false); if (o.ripe) it.ripe = o.ripe; it.drawBadge(); if (o.sour) s.sourLook(it); sh.items.push(it); } s.relayout(sh); }`);
/** Legt Ware in die Lieferzone, sie liegt sofort: [[Nummer der Sorte, Stunden, { bio, pack, sour }], …]. Sie wird dort nicht warm: Auf langsamen Rechnern verlöre sie sonst mitten in der Prüfung eine Stunde. */
const zone = (l) => g(`const r = s.scale.width > 1000 ? { x: 70, y: 330 } : { x: 70, y: s.scale.height - 390 };
  ${JSON.stringify(l)}.forEach(([k, n, o = {}], i) => { const x = r.x + (i % 6) * 95, y = r.y + Math.floor(i / 6) * 90; s.spawn(s.products[k], n, x, y, x, y, 0, false, !!o.bio, o.pack || 0); const it = s.items[s.items.length - 1]; s.tweens.killTweensOf(it); it.setScale(1).setPosition(x, y); it.st = 'pile'; it.warm = -99999; if (o.sour) s.sourLook(it); });`);
/** Hängt eine Bestellung an die Pinnwand: Platz, Art, [[Nummer der Sorte, Menge], …]. */
const zettel = (slot, kind, counts, mehr = {}) => g(`const o = s.addOrder({ slot: ${slot}, kind: '${kind}', counts: ${JSON.stringify(counts)}.map(([k, n]) => [s.products[k], n]), pay: 10, max: 9000, patience: 9000, title: 'Test', face: 'face_3', ...${JSON.stringify(mehr)} });
  s.tweens.killTweensOf(o.box); o.box.setAlpha(1).setY(o.box.y + 30); s.updateOrders(0);`);
const lies = (slot) => g(`const o = s.orders[${slot}]; return o ? { t: o.needs.map((n) => n.text.text.replace('\\u00a0', ' ')).join(' '), f: o.needs.map((n) => n.text.style.color).join(' '), ready: o.ready } : null;`);
/** Was gerade leuchtet: Waren (Sorte und Stunden), Schild, Rahmen. */
const glanz = () => g(`const nr = (p) => s.products.indexOf(p); const alle = [...s.items, ...s.shelves.flatMap((q) => q.items)];
  const kranz = (it) => it.list.some((c) => c.texture && c.texture.key === 'zeig_schein');
  return { ware: alle.filter(kranz).map((it) => nr(it.product) + ':' + it.life + (it.bio ? 'b' : '') + (it.pack ? 'P' : '')).sort().join(' '), schild: s.zeig && s.zeig.schild.active ? s.zeig.schild.list.filter((c) => c.type === 'Text').map((c) => c.text) : [],
    bild: s.zeig && s.zeig.schild.active ? s.zeig.schild.list.filter((c) => c.type === 'Image' && c.texture.key.startsWith('item_')).map((c) => nr(s.products.find((q) => 'item_' + q.id === c.texture.key))).join() : '', rahmen: s.zeig ? s.zeig.rahmen.length : 0, da: !!s.zeig };`);
/** Tippt mit der Maus auf die Karte. dx, dy von -1 bis 1: vom linken bis zum rechten Rand, von oben bis unten. */
const tipp = async (slot, dx = 0, dy = 0) => {
  // Ein neuer Zettel blendet sich ein. Solange er ganz durchsichtig ist, nimmt Phaser keinen Tipp darauf an. So schnell tippt niemand,
  // auf schnellen Rechnern aber dieser Prüflauf: Darum erst warten, bis der Zettel zu sehen ist und einmal gemalt wurde.
  await bis(`return s.orders[${slot}] && s.orders[${slot}].box.alpha > 0;`, 'der Zettel ist zu sehen');
  const n = await g('return s.game.loop.frame;');
  await bis(`return s.game.loop.frame > ${n + 1};`, 'ein Bild vor dem Tipp');
  const at = await g(`const o = s.orders[${slot}]; return { x: s.kartenX(${slot}) + ${dx} * (o.box.width / 2 - 7), y: o.box.y + ${dy} * (o.box.height / 2 - 7) };`);
  const q = await seite(at);
  await p.mouse.click(q.x, q.y);
};
const weg = () => g('s.zeigWeg();');
const ROT = '#c62828', GRUEN = '#2e7d32', BRAUN = '#b35a1f';

await p.goto(URL0);
await laden(p, KEY, stand);
const T = {
  fehlt: { de: 'Es fehlt noch:', en: 'Still missing:', es: 'Aún falta:', ru: 'Не хватает:' }[L],
  wagen: { de: 'Der Wagen bringt bald mehr', en: 'The truck will bring more soon', es: 'El camión pronto traerá más', ru: 'Грузовик скоро привезёт ещё' }[L],
  erst: { de: 'Räum erst ein, dann kommt der Wagen', en: 'Shelve these first, then the truck comes', es: 'Primero coloca esto y vendrá el camión', ru: 'Сначала расставь товар, потом приедет грузовик' }[L],
  reift: { de: 'Der Käse reift noch', en: 'The cheese is still ripening', es: 'El queso aún está madurando', ru: 'Сыр ещё зреет' }[L],
  voll: { de: 'Fach voll', en: 'Shelf full', es: 'Estante lleno', ru: 'Полка полна' }[L],
  ordnen: { de: 'Erst das Fach ordnen: Alt nach vorn', en: 'Tidy the shelf first: oldest to the front', es: 'Primero ordena el estante: lo viejo delante', ru: 'Сначала наведи порядок: старое вперёд' }[L],
  sauer: { de: 'Sauer! Ab in die Tonne', en: 'Sour! Into the bin', es: '¡Agrio! A la basura', ru: 'Скисло! В бак' }[L],
};

// ---------- 1. Fortschritt ----------
console.log('== Fortschritt ==');
await tag('hof');
await regal([[0, [4, 6]], [1, [7]]]);
await zettel(0, 'normal', [[0, 3], [1, 1], [2, 1]]);
await zettel(1, 'normal', [[0, 2]]);
let l = await lies(0);
check(l.t === '2/3 1✓ ×1' && l.f === `${ROT} ${GRUEN} ${ROT}` && !l.ready, 'Mehrere zeigen den Fortschritt, eine fertige Sorte trägt den Haken', l);
l = await lies(1);
check(l.t === '2✓' && l.ready, 'Zwei Bestellungen mit derselben Ware zählen jede für sich', l);
await regal([[0, [4, 6, 7, 8]], [2, [5]]]);
await g('s.updateOrders(0);');
l = await lies(0);
check(l.t === '3✓ 1✓ 1✓' && l.ready, 'Alles da: überall ein Haken, die Bestellung ist bereit', l);
// Texte hochladen ist teuer: ohne Änderung wird nichts neu gemalt
const gemalt = await g(`let n = 0; const alle = s.orders.filter(Boolean).flatMap((o) => o.needs.map((x) => x.text)); alle.forEach((t) => { t.updateText = function () { n++; return Object.getPrototypeOf(t).updateText.call(t); }; });
  for (let i = 0; i < 120; i++) s.updateOrders(1 / 60); const ruhig = n; const sh = s.stockOf(s.products[0]); while (sh.items.length > 1) sh.items.pop().destroy(); s.updateOrders(0); return { alle: alle.length, ruhig, neu: n, t: alle.map((t) => t.text).join(' ') };`);
check(gemalt.alle === 4 && gemalt.ruhig === 0 && gemalt.neu > 0 && gemalt.t === '1/3 1✓ 1✓ 1/2', 'In 120 Bildern ohne Änderung wird kein Text neu gemalt', gemalt);
await leer();
await regal([[0, [2, 4, 6, 9]]]);
await zettel(0, 'noergler', [[0, 3]]);
await zettel(1, 'schnapper', [[0, 2]]);
check((await lies(0)).t === '2/3' && (await lies(1)).t === '1/2', 'Nörgler zählen nur grüne Ware, Schnäppchenjäger nur rote', [await lies(0), await lies(1)]);

// ---------- 2. Tipp auf eine unfertige Bestellung ----------
console.log('== Tipp ==');
await leer();
await regal([[0, [4]], [2, [6]]]);
await zone([[0, 6], [0, 3], [0, 8], [0, 1, { sour: true }], [1, 5], [3, 5]]);
await zettel(0, 'normal', [[0, 3], [2, 1]]);
await zettel(2, 'normal', [[0, 9], [1, 2]]);
const davor = await g(`return s.items.map((i) => ({ id: i.product.id, k: i.scale, t: i.depth, n: i.list.length, life: i.life }));`);
for (const [dx, dy, was] of [[-1, 1, 'links unten'], [1, -1, 'rechts oben']]) {
  await tipp(0, dx, dy);
  await bis('return !!s.zeig;', `Tipp ${was}`, 3000);
  const z = await glanz();
  check(z.ware === '0:3 0:6' && z.schild.join('|') === `${T.fehlt}|×2` && z.bild === '0', `Tipp ${was} am Rand der Karte: genau die zwei fehlenden Waren leuchten, die saure und fremde nicht`, z);
  if (dx < 0) await shot('leuchtet');
  await weg();
}
await tipp(2);
await bis('return !!s.zeig;', 'Tipp rechts', 3000);
let z = await glanz();
check(z.ware === '0:3 0:6 0:8 1:5' && z.schild.join('|') === `${T.fehlt}|×8|×2` && !z.rahmen, 'Reicht es nicht, leuchtet alles Passende', z);
await tipp(0);
await bis('return s.zeig && s.zeig.o === s.orders[0];', 'Tipp links', 3000);
z = await glanz();
check(z.ware === '0:3 0:6', 'Eine andere Bestellung angetippt: Nur ihre Ware leuchtet noch', z);
// Greifen und einräumen, mit der Maus
// Der Kranz erlischt nach 2,6 Sekunden. Auf einem langsamen Rechner wäre das vor der letzten Prüfung, deshalb hier länger.
await g('s.zeig.uhr.delay = 9000;');
const vorher = await g(`const it = s.items.find((i) => i.life === 3); return { x: it.x, y: it.y, d: it.depth, w: it.angle };`);
const fach = await g('return s.slotPos(s.stockOf(s.products[0]), 0);');
const q0 = await seite(vorher), q1 = await seite(fach);
await p.mouse.move(q0.x, q0.y); await p.mouse.down(); await p.mouse.move(q0.x + 20, q0.y - 20, { steps: 3 });
await bis(`return s.items.some((i) => i.st === 'drag');`, 'Ware in der Hand');
await bis(`return s.children.list.filter((i) => i.st === 'drag').every((i) => !i.list.some((c) => c.texture && c.texture.key === 'zeig_schein'));`, 'Was man greift, leuchtet nicht mehr', 3000);
z = await glanz();
check(z.ware === '0:6', 'Was man greift, leuchtet nicht mehr, das andere schon', z);
await p.mouse.move(q1.x, q1.y, { steps: 6 }); await p.mouse.up();
await bis(`return s.stockOf(s.products[0]).items.length === 2;`, 'Ware eingeräumt');
await bis(`return s.orders[0].needs[0].text.text === '2/3';`, 'Zettel zählt weiter', 4000);
z = await glanz();
check(!z.schild.length && z.ware === '0:6', 'Eingeräumt: Der Zettel zählt weiter, das alte Schild ist weg, der Rest leuchtet noch', z);
await g('if (s.zeig) s.zeig.uhr.delay = 2600;');
await bis('return !s.zeig;', 'Das Leuchten hört von selbst auf', 12000);
check(!(await glanz()).ware && !(await g(`return s.children.list.some((c) => c.type === 'Item' || (c.list && c.list.some((q) => q.texture && q.texture.key === 'zeig_schein')));`)), 'Danach leuchtet nirgends mehr etwas');
const ruhe = await g(`return s.items.map((i) => ({ id: i.product.id, k: i.scale, t: i.depth, n: i.list.length }));`);
check(JSON.stringify(ruhe) === JSON.stringify(davor.filter((x) => x.life !== 3).map(({ life, ...r }) => r)), 'Größe, Tiefe und Teile der übrigen Ware sind genau wie vorher', { davor, ruhe });

// Schnelles Tippen
await g('window.__anzahl = s.children.list.length;');
const mitte = await seite(await g('return { x: s.kartenX(0), y: s.orders[0].box.y };'));
for (let i = 0; i < 14; i++) { await p.mouse.click(mitte.x, mitte.y); await p.waitForTimeout(25); }
z = await glanz();
check(z.ware === '0:6' && z.schild.length === 2, 'Vierzehn schnelle Tipps: ein Schild, ein Kranz', z);
await bis('return !s.zeig && s.tweens.getTweensOf(s.orders[0].box).length === 0;', 'alles wieder ruhig', 12000);
check(await g('return s.orders[0].box.x === s.kartenX(0) && s.children.list.length <= window.__anzahl;'), 'und die Karte hängt genau an ihrem Platz, nichts bleibt liegen', await g('return [s.orders[0].box.x, s.kartenX(0), s.children.list.length, window.__anzahl];'));

// ---------- Der Wagen ----------
console.log('== Wagen ==');
await leer();
await regal([[0, [4]]]);
await zone([[1, 5]]);
await zettel(1, 'normal', [[0, 2]]);
await g('s.deliveryIn = 8; s.deliveryGap = 10;');
await tipp(1, 1, 1);
await bis('return !!s.zeig;', 'Tipp', 3000);
z = await glanz();
check(!z.ware && z.rahmen === 1 && z.schild.join('|') === `${T.fehlt}|×1|${T.wagen}`, 'Liegt keine da, meldet sich der Wagen', z);
await p.waitForTimeout(120);
await shot('wagen');
await wagen();
await bis('return s.items.some((i) => i.product === s.products[0] && !i.sour);', 'Der Wagen hält Wort', 6000);
await bis('return !s.zeig && s.truck.angle === 0 && !s.tweens.isTweening(s.truck);', 'Wagen steht wieder gerade', 12000);
check(await g('return s.truck.x === s.children.list.find((o) => o === s.truck).x && Math.abs(s.truck.angle) < 0.01;'), 'Er bringt die Ware wirklich und steht wieder gerade');
// Nörgler, ganz frisch, Bio: Was da liegt, passt nicht. Der Wagen bringt Passendes.
for (const [mode, kind, mehr, was, passt] of [['hof', 'noergler', {}, 'Nörgler', 'i.life >= 5'], ['bio', 'bio', {}, 'Bio-Kundschaft', 'i.bio'], ['dorf', 'wunsch', { who: 'hanne', wish: 'frisch' }, 'Hanne', 'i.life >= 5']]) {
  if (mode !== 'hof') await tag(mode); else await leer();
  await regal([[0, [3]]]);
  await zone([[0, 4]]);
  await zettel(0, kind, [[0, 2]], mehr);
  await g('s.deliveryIn = 8;');
  await tipp(0);
  await bis('return !!s.zeig;', 'Tipp', 3000);
  z = await glanz();
  check((await lies(0)).t === '0/2' && !z.ware && z.schild[2] === T.wagen, `${was}: Unpassende Ware zählt und leuchtet nicht, der Wagen meldet sich`, [await lies(0), z]);
  await wagen();
  await bis(`return s.items.some((i) => i.product === s.products[0] && ${passt});`, `${was}: Der Wagen bringt Passendes`, 6000);
  await bis(`return s.items.every((i) => i.st === 'pile');`, 'Ware liegt', 8000);
  await tipp(0);
  await bis('return !!s.zeig;', 'Tipp', 3000);
  z = await glanz();
  check(z.ware.split(' ').length <= 2 && /^0:/.test(z.ware) && z.schild.length === 2, `${was}: Jetzt leuchtet das Neue`, z);
}
// Nichts versprechen, was nicht stimmt
await tag('hof');
await regal([[0, [6]]]);
await zettel(0, 'schnapper', [[0, 2]]);
await zettel(1, 'normal', [[1, 2]]);
await g('s.deliveryIn = 8;');
await tipp(0);
await bis('return !!s.zeig;', 'Tipp', 3000);
z = await glanz();
check(!z.ware && !z.rahmen && z.schild.join('|') === `${T.fehlt}|×2`, 'Alte Ware für Schnäppchenjäger verspricht niemand', z);
await zone([[3, 6]]);
await g('s.timeLeft = 12; s.deliveryIn = 8;');
await tipp(1);
await bis('return s.zeig && s.zeig.o === s.orders[1];', 'Tipp', 3000);
z = await glanz();
check(!z.rahmen && z.schild.length === 2, 'Kommt vor Feierabend kein Wagen mehr, sagt es auch niemand', z);
await g('s.timeLeft = 80; s.deliveryIn = 99999;');
await zone([[2, 6], [2, 6], [3, 6], [4, 6]]);
await g('s.deliveryIn = 20;');
await tipp(1);
await bis('return s.zeig && s.zeig.o === s.orders[1];', 'Tipp', 3000);
z = await glanz();
check(z.schild[2] === T.erst && z.rahmen === 1, 'Im Hofladen wartet der Wagen aufs Einräumen, und das steht da', z);
await leer();
await regal([[0, Array(8).fill(3)]]);
await zettel(0, 'noergler', [[0, 2]]);
await g('s.deliveryIn = 8;');
await tipp(0);
await bis('return !!s.zeig;', 'Tipp', 3000);
z = await glanz();
check(!z.ware && z.rahmen === 1 && z.schild[2] === T.voll, 'Ein volles Fach leuchtet selbst', z);
await zettel(1, 'schnapper', [[0, 2]]);
await regal([[0, Array(8).fill(6)]]);
await tipp(1);
await bis('return s.zeig && s.zeig.o === s.orders[1];', 'Tipp', 3000);
z = await glanz();
check(!z.ware && !z.rahmen && z.schild.join('|') === `${T.fehlt}|×2`, 'Schnäppchenjägern hilft kein freier Platz: kein „Fach voll“, solange nichts Altes bereitliegt', z);
await zone([[0, 2]]);
await tipp(1);
await bis('return s.zeig && s.zeig.schein.length;', 'Tipp', 3000);
z = await glanz();
check(z.ware === '0:2' && z.rahmen === 1 && z.schild[2] === T.voll, 'Liegt etwas Altes bereit, leuchtet es, und das volle Fach dazu', z);

// ---------- Ordnung, Käse, Paletten ----------
console.log('== Ordnung, Käse, Paletten ==');
await tag('dorf');
await regal([[0, [8, 3, 6]]]);
await zettel(0, 'wunsch', [[0, 3]], { who: 'erna', wish: 'ordnung', title: 'Erna' });
l = await lies(0);
check(l.t === '3/3 ◀▶' && l.f === BRAUN && !l.ready, 'Genug da, aber durcheinander: nichts fehlt, fertig ist es nicht', l);
await tipp(0);
await bis('return !!s.zeig;', 'Tipp', 3000);
z = await glanz();
check(!z.ware && z.rahmen === 1 && z.schild.join('|') === T.ordnen, 'Dann leuchtet das Fach', z);
await p.waitForTimeout(120);
await shot('ordnen');
await regal([[0, [3, 6, 0, 8], {}]]);
await g(`const it = s.stockOf(s.products[0]).items[2]; it.sour = true; s.sourLook(it); s.refreshShelf(s.stockOf(s.products[0])); s.updateOrders(0);`);
await tipp(0);
await bis('return s.zeig && s.zeig.schild.active;', 'Tipp', 3000);
z = await glanz();
check((await lies(0)).t === '3/3 ◀▶' && z.rahmen === 1 && z.schild.join('|') === T.sauer, 'Stört nur Saures die Ordnung, hilft Umsortieren nicht: Das Schild schickt es in die Tonne', [await lies(0), z]);
await regal([[0, [3, 6, 8]]]);
await g('s.updateOrders(0);');
l = await lies(0);
check(l.t === '3✓' && l.f === GRUEN && l.ready, 'Aufgeräumt: der Haken', l);
await tag('feinkost');
const kaese = await g('return s.products.findIndex((q) => q.ripens);');
await regal([[kaese, [8, 9], { ripe: 3 }]]);
await zettel(0, 'kenner', [[kaese, 2]]);
await g('s.deliveryIn = 8;');
await tipp(0);
await bis('return !!s.zeig;', 'Tipp', 3000);
z = await glanz();
check((await lies(0)).t === '0/2' && z.rahmen === 1 && z.schild.join('|') === `${T.fehlt}|+20%|×2|${T.reift}`, 'Käse, der noch reift: Die Theke leuchtet, kein Wagen, und am Käse steht, wie reif er sein muss', [await lies(0), z]);
await p.waitForTimeout(200);
await shot('kaese');
await regal([[kaese, [8, 9], { ripe: 4 }]]);
await g('s.updateOrders(0);');
check((await lies(0)).t === '2✓', 'Gereift zählt er', await lies(0));
await tag('gross');
await zone([[0, 6, { pack: 4 }], [0, 7], [0, 5, { pack: 4 }]]);
await zettel(0, 'cafe', [[0, 3]]);
await tipp(0);
await bis('return !!s.zeig;', 'Tipp', 3000);
z = await glanz();
check(z.ware === '0:5P 0:7', 'Eine lose Packung und eine Palette reichen für drei', z);

// ---------- 4. Platz auf der Karte ----------
console.log('== Platz ==');
const eng = async (was) => {
  await g('s.updateOrders(0);');
  const r = await g(`const out = []; const W = s.scale.width;
    for (const o of s.orders) { if (!o) continue; o.pulse?.pause(); o.box.setAngle(0).setScale(1);
      const L0 = s.kartenX(o.slot) - o.box.width / 2, R0 = L0 + o.box.width; const bilder = o.needs.map((n) => o.box.list.find((c) => c.texture && c.texture.key === 'item_' + n.product.id)).map((c) => c.getBounds());
      o.needs.forEach((n, i) => { const t = n.text.getBounds();
        if (n.text.scaleX < 0.8) out.push('zu klein ' + n.text.text + ' ' + n.text.scaleX.toFixed(2));
        if (t.right > R0 - 3 || bilder[i].left < L0 + 3) out.push('steht über ' + n.text.text);
        if (t.bottom > o.box.y + o.box.height / 2 - 16) out.push('im Balken ' + n.text.text);
        bilder.forEach((q, k) => { if (k !== i && t.right > q.left + 1.5 && t.left < q.right && t.top < q.bottom && t.bottom > q.top + 4) out.push(n.text.text + ' stößt an ' + o.needs[k].product.id); }); });
    }
    return out;`);
  check(!r.length, `${was}: Nichts stößt aneinander, alles bleibt auf der Karte`, r);
};
for (const mode of ['gross', 'bio']) {
  if (mode !== 'gross') await tag(mode); else await leer();
  await g('s.offer = s.products[1];');
  const drei = [[0, 3], [1, 2], [2, 5]], vier = [...drei, [3, 1]], sechs = [[0, 3], [1, 2], [2, 3], [3, 1], [4, 2], [5, 3]];
  const art = mode === 'bio' ? 'bio' : 'gross';
  await zettel(0, art, drei); await zettel(1, art, vier); await zettel(2, art, sechs);
  await eng(`${mode}, leer, 3, 4 und 6 Sorten`);
  await regal([[0, [5, 6], { bio: true }], [1, [5, 6], { bio: true }], [2, [4, 5, 6, 6], { bio: true }], [4, [5, 6], { bio: true }], [5, [7], { bio: true }]]);
  await eng(`${mode}, halb voll`);
  await tipp(2);
  await bis('return !!s.zeig;', 'Tipp', 3000);
  await p.waitForTimeout(150);
  await shot(`sorten_${mode}`);
  await regal([0, 1, 2, 3, 4, 5].map((k) => [k, [5, 6, 7, 7, 8], { bio: true }]));
  await eng(`${mode}, alles fertig`);
  check((await lies(2)).t === '3✓ 2✓ 3✓ 1✓ 2✓ 3✓' && (await lies(2)).ready, `${mode}: sechs Haken`, await lies(2));
}
// Selten, aber möglich: Ein Großkunde will sieben oder acht Sorten
await leer();
await zettel(1, 'gross', [[0, 2], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1]]); await zettel(2, 'gross', [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k, 2]));
await eng('7 und 8 Sorten');
await tipp(2);
await bis('return s.zeig && !s.tweens.isTweening(s.zeig.schild);', 'Schild steht', 4000);
const acht = await g('const b = s.zeig.schild.getBounds(); return [b.left, s.scale.width - b.right, s.zeig.schild.scaleX, s.zeig.schild.list.filter((c) => c.texture && c.texture.key.startsWith("item_")).length];');
check(acht[0] >= 0 && acht[1] >= 0 && acht[2] >= 0.8 && acht[3] === 8, 'Auch acht fehlende Sorten passen auf das Schild', acht);
await shot('acht');
await leer();
await zettel(0, 'normal', [[0, 1]]); await zettel(1, 'normal', [[0, 2], [1, 1]]); await zettel(2, 'gross', [[0, 3], [1, 2], [2, 2], [3, 1], [4, 1]]);
await eng('1, 2 und 5 Sorten');
await g('s.deliveryIn = 8;');
// Die längsten Schilder an jedem Platz
for (const slot of [0, 1, 2]) {
  await tipp(slot);
  await bis(`return s.zeig && s.zeig.o === s.orders[${slot}] && s.zeig.schild.scaleX === 1;`, 'Schild steht', 4000);
  const r = await g(`const b = s.zeig.schild.getBounds(); return { l: b.left, r: b.right, W: s.scale.width, k: s.zeig.schild.list.filter((c) => c.type === 'Text').map((c) => c.scaleX), t: s.zeig.schild.list.filter((c) => c.type === 'Text').map((c) => c.text) };`);
  check(r.l >= 0 && r.r <= r.W && r.k.every((x) => x === 1), `Schild am Platz ${slot + 1} steht ganz im Bild`, r);
}
await shot('schild');

// ---------- 3. Drehen und „Weniger Bewegung“ ----------
console.log('== Drehen, weniger Bewegung ==');
await zone([[0, 6]]);
await tipp(0);
await bis('return s.zeig && s.zeig.o === s.orders[0];', 'Tipp', 3000);
await p.setViewportSize({ width: VH, height: VW });
await bis(`return (s.scale.width > s.scale.height) === ${VH > VW} && s.sys.settings.status === 5 && s.running;`, 'gedreht');
check(!(await glanz()).da && (await lies(0)).t === '×1' && (await lies(1)).t === '0/2 ×1', 'Mitten im Leuchten gedreht: Die Zettel stimmen, nichts leuchtet weiter', [await glanz(), await lies(0), await lies(1)]);
await tipp(0);
await bis('return !!s.zeig;', 'Tipp nach dem Drehen', 3000);
check((await glanz()).ware === '0:6', 'und ein neuer Tipp zeigt die Ware wieder', await glanz());
await p.setViewportSize({ width: VW, height: VH });
await bis(`return (s.scale.width > s.scale.height) === ${VW > VH} && s.sys.settings.status === 5 && s.running;`, 'zurückgedreht');
await tag('hof', { calm: true });
await zone([[0, 6]]);
await zettel(0, 'normal', [[0, 2]]);
await tipp(0);
await bis('return !!s.zeig;', 'Tipp', 3000);
const still = await g(`const k = s.zeig.schein[0].bild; return { n: s.tweens.getTweensOf(k).length + s.tweens.getTweensOf(s.zeig.schild).length + s.tweens.getTweensOf(s.orders[0].box).filter((t) => t.data.some((d) => d.key === 'x')).length, a: k.alpha, da: k.visible };`);
check(still.n === 0 && still.a === 1 && still.da, '„Weniger Bewegung“: Es leuchtet, aber nichts pulsiert oder rüttelt', still);
// Eine Bestellung, die geht, nimmt ihr Schild mit
await g('s.closeOrder(s.orders[0], 0);');
check(!(await glanz()).da && !(await glanz()).ware, 'Geht die Kundschaft, ist auch ihr Schild weg', await glanz());

// ---------- 5. Geführter Einstieg ----------
console.log('== Einstieg ==');
await p.evaluate(() => { Object.assign(window.__save(), { mode: 'hof', day: 1, tutDone: false, know: 0, level: 0, news: 0, stars: 0, stock: {}, calm: false }); const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game'); });
await bis('return s.sys.settings.status === 5 && s.tut === 1 && s.items.length === 1;', 'Einstieg');
for (const n of [1, 2]) {
  await bis(`return s.tut === ${n} && s.items.length > 0 && s.items[0].st === 'pile';`, `Schritt ${n}`);
  const [a, c] = await g(`const it = s.items[0]; return [{ x: it.x, y: it.y }, s.slotPos(s.stockOf(it.product), 0)];`);
  const qa = await seite(a), qc = await seite(c);
  await p.mouse.move(qa.x, qa.y); await p.mouse.down(); await p.mouse.move((qa.x + qc.x) / 2, (qa.y + qc.y) / 2, { steps: 5 }); await p.mouse.move(qc.x, qc.y, { steps: 5 }); await p.mouse.up();
}
await bis('return s.tut === 4 && s.orders[0] && s.orders[0].ready;', 'Erste Bestellung');
l = await lies(0);
check(l.t === '2✓' && l.f === GRUEN, 'Jackis erste Bestellung ist grün und trägt den Haken', l);
await p.waitForTimeout(400);
await shot('einstieg');
await tipp(0);
await bis('return s.tut === 5;', 'Bestellung bedient');
check(!(await glanz()).da, 'und lässt sich gleich bedienen');

const i18n = await p.evaluate(() => ({ missing: [...window.__i18n.missing], table: window.__i18n.checkTable() }));
check(!i18n.missing.length && !i18n.table.length, 'Keine fehlenden Übersetzungen', i18n);
console.log('missing', JSON.stringify(i18n.missing));
console.log('errors', JSON.stringify(errs));
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length} rot: ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length || errs.length ? 1 : 0);
