// Sprechblasen der Wünsche verdecken sich nie (0.40): Stehen Leute mit Wunsch dicht beieinander, bleibt die vordere Blase an ihrem
// Platz, die hintere rückt darüber. Jeder Tipp trifft genau die Blase, auf die er zielt.
// Seit 0.99.54 (große Schrift) ist der Schritt 52 statt 46, und Blasen weichen auch den Schildern der Märkte, des Baulands und der Häuser aus.
// node tests/blasen.mjs <port|land>   (URL= für einen anderen Build)
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { readFileSync } from 'node:fs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `Bl${fmt[0]}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel');
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); };
const M = `window.__game.scene.getScene('Map')`;
const KEY = 'milchwerk-save-v2';
const ALL = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, lang: L, ...shop({}), ...o });
const seed = (s) => laden(p, KEY, s);
const live = () => p.evaluate(`(() => { const s = window.__save(); return JSON.parse(JSON.stringify({ city: s.city, stadt: s.stadt, sahne: s.sahne })); })()`);
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(600); };
const toMap = async () => { await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Map')); await mapReady(); };
const texts = (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`);
const cardTexts = () => texts(`${M}.card && ${M}.card.parts`);
const cardId = () => p.evaluate(`${M}.card ? ${M}.card.id : null`);
const closeCard = async () => { await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(250); };
const C = (body) => p.evaluate(`(() => { const c = window.__city; const s = window.__save(); const city = s.city; ${body} })()`);
const sep = L === 'en' ? ',' : L === 'ru' ? '\u00a0' : '.';
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
const has = (list, ...parts) => list.some((x) => parts.every((q) => x.includes(q)));
const btns = () => p.evaluate(`${M}.hubBtns.map(b => ({ ...b }))`);
const btn = async (kind, id) => (await btns()).find((x) => x.kind === kind && x.id === id) || null;
const hub = async (tab) => { await p.evaluate(`${M}.openHub('${tab}', false)`); await p.waitForTimeout(400); };
const hubTap = async (kind, id, wait = 450) => { const k = await btn(kind, id); if (!k) { console.log('BUTTON NOT FOUND', kind, id); return false; } await tap(k); await p.waitForTimeout(wait); return true; };
const probe = () => p.evaluate(`${M}.probe()`);
// Rechnet die Stadt nach und zeichnet neu, wie es die Karte alle paar Sekunden tut.
const tick = async () => { await p.evaluate(`${M}.goodsTick()`); await p.waitForTimeout(250); };
// Wer welchen Wunsch trägt: [Wunsch, Gast?, x, y] je Fußgänger mit Wunsch.
const carriers = () => p.evaluate(`${M}.walkers.filter(w => w.wish !== null).map(w => ({ wish: w.wish, guest: w.guest, x: w.fx, y: w.fy }))`);
const bubble = async (id) => (await probe()).tags.find((t) => t.kind === 'wunsch' && t.id === String(id)) || null;
// Rückt den Fußgänger mit diesem Wunsch in die Bildmitte.
const lookAt = async (id, z = 0.9) => { const w = (await carriers()).find((x) => x.wish === id); if (!w) { console.log('WALKER NOT FOUND', id); return; } await p.evaluate(`${M}.setView(${w.x}, ${w.y}, ${z})`); await p.waitForTimeout(300); };
const floats = () => p.evaluate(`${M}.children.list.filter(o => o.type === 'Text' && o.depth === 3000).map(o => o.text)`);
const crates = (s) => s.city.board.filter(Boolean).length + Object.values(s.city.ramp).reduce((a, x) => a + (x || 0), 0);
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));
const cityA = {
  goals: goals(2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus'],
  made: {}, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {},
};
await seed(v3({ mode: 'markt', stadt: 40000, taler: 9000, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], shops: { hof: shop({ taler: 3000 }), dorf: shop({ upgrades: {}, taler: 4000 }) }, city: cityA }));
await toMap();
let s = await live();
// Die Blasen der Wünsche, wie die Karte sie führt: Platz im Bild, Breite der Trefferfläche und wie weit sie nach oben gerückt sind.
const bubbles = () => p.evaluate(`${M}.followers.filter(t => t.box.visible).map(t => ({ id: Number(t.id), x: t.box.x, y: t.box.y, w: t.hit.w, up: t.up || 0 })).sort((a, b) => a.id - b.id)`);
// Stellt die Leute mit Wunsch an feste Plätze entlang der Straße: `d[i]` Weltpunkte hinter der Person mit Wunsch 900.
const stand = async (d) => {
  await p.evaluate(`(() => { const m = ${M}; const by = (id) => m.walkers.find(w => w.wish === id); const a = by(900); const d = ${JSON.stringify(d)};
    [900, 901, 902].forEach((id, i) => { const w = by(id); if (!w) return; w.s0 = w.s1 = w.s = a.s + d[i]; w.side = a.side; }); })()`);
  await p.waitForTimeout(120);
  await tick();
};
// Liegen zwei Blasen im Bild übereinander? Gemessen an der gezeichneten Blase (16 schmaler als die Trefferfläche, 34 hoch, 5 Hüpfer).
const clash = (list) => { const out = []; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], c = list[j]; if (Math.abs(a.x - c.x) < (a.w + c.w) / 2 - 16 && Math.abs(a.y - c.y) < 40) out.push([a.id, c.id]); } return out; };
// Überschneiden sich zwei Trefferflächen an der Mitte einer Blase? Dann könnte ein Tipp die falsche treffen.
const steals = (list) => list.filter((a) => list.some((c) => c.id !== a.id && Math.abs(a.x - c.x) <= c.w / 2 && Math.abs(a.y - c.y) <= 28)).map((a) => a.id);

// ---------- 1. Drei Wünsche, die Leute stehen weit auseinander: Keine Blase rückt ----------
await C(`city.wishes = [{ id: 900, kind: 'bewohner', items: { rohmilch: 2 } }, { id: 901, kind: 'bewohner', items: { rohmilch: 3 } }, { id: 902, kind: 'besucher', items: { rohmilch: 4 }, crate: { chain: 'holz', tier: 2 } }]; city.wishId = 903;`);
// Bis Teil 4 geht es nur um die Blasen untereinander: Die Schilder zählen so lange nicht (`__schilder`).
await p.evaluate(`(() => { const m = ${M}; window.__schilder = false; for (const k of ['marktSchilder', 'baulandSchilder', 'hausSchilder']) { let da = m[k]; Object.defineProperty(m, k, { configurable: true, get: () => (window.__schilder || window.__baut ? da : []), set: (v) => { da = v; } }); }
  const bau = m.buildTags.bind(m); m.buildTags = () => { window.__baut = true; try { bau(); } finally { window.__baut = false; } }; })()`);
await tick();
let who = await carriers();
check(who.length === 3, 'Drei Leute tragen einen Wunsch', JSON.stringify(who.map((w) => [w.wish, w.guest])));
await stand([0, 420, -420]);
await lookAt(900, 0.6);
let bs = await bubbles();
check(bs.length >= 1 && bs.every((x) => x.up === 0) && !clash(bs).length, 'Weit auseinander: Jede Blase sitzt an ihrem gewöhnlichen Platz', JSON.stringify(bs));
const free = bs.find((x) => x.id === 900);

// ---------- 2. Alle drei auf demselben Fleck: Die Blasen stapeln sich, keine verdeckt eine andere ----------
await stand([0, 0, 0]);
for (const z of [0.6, 0.9, 1.4]) {
  await lookAt(900, z);
  bs = await bubbles();
  const ups = bs.map((x) => x.up).sort((a, c) => a - c);
  check(bs.length === 3 && !clash(bs).length && !steals(bs).length && JSON.stringify(ups) === '[0,52,104]', `Derselbe Fleck, Zoom ${z}: drei Blasen übereinander, keine verdeckt eine andere`, JSON.stringify(bs));
  if (z === 0.6) {
    check(!!free && bs.some((x) => x.up === 0 && x.x === free.x && x.y === free.y), 'Die vorderste Blase sitzt dort, wo sie auch allein säße', JSON.stringify([free, bs]));
    await shot('2stapel');
    // Die Blasen stehen ruhig: fünf Blicke in einer guten halben Sekunde, immer dasselbe Bild.
    const seen = new Set();
    for (let i = 0; i < 5; i++) { seen.add(JSON.stringify(await bubbles())); await p.waitForTimeout(130); }
    check(seen.size === 1, 'Die gestapelten Blasen stehen ruhig', String(seen.size));
  }
}

// ---------- 3. Dicht nebeneinander: nur wer wirklich überlappt, rückt nach oben ----------
// Die dritte Person steht wirklich abseits: Biegt die Straße dort ab, stünde sie sonst unter der gerückten Blase.
const abseits = await p.evaluate(`(() => { const m = ${M}, a = m.walkers.find((w) => w.wish === 900), x = m.roadAt(a.s).x; return [420, -420, 700, -700, 1000, -1000].find((d) => Math.abs(m.roadAt(a.s + d).x - x) * 0.6 > 140) ?? 420; })()`);
await stand([0, 50, abseits]);
await lookAt(900, 0.6);
bs = await bubbles();
let near2 = bs.filter((x) => x.id !== 902);
check(near2.length === 2 && !clash(bs).length && !steals(bs).length && near2.filter((x) => x.up > 0).length === 1 && (bs.find((x) => x.id === 902)?.up ?? 0) === 0, 'Zwei dicht nebeneinander: genau eine rückt nach oben, die dritte weiter weg bleibt', JSON.stringify(bs));
await shot('3nebeneinander');
// Im Querformat und Hochformat gleich: Beim Schwenken und Zoomen bleibt es dabei.
await p.evaluate(`${M}.setView(${M}.view.x + 60, ${M}.view.y - 40, 0.75)`); await p.waitForTimeout(300);
bs = await bubbles();
check(!clash(bs).length && !steals(bs).length, 'Nach Schwenk und Zoom verdeckt weiter keine Blase eine andere', JSON.stringify(bs));

// ---------- 4. Jeder Tipp trifft die Blase, auf die er zielt ----------
await stand([0, 0, 0]);
await lookAt(900, 0.6);
for (const id of [902, 901, 900]) {
  bs = await bubbles();
  const bub = bs.find((x) => x.id === id);
  const before = await live();
  const need = before.city.wishes.find((w) => w.id === id)?.items.rohmilch ?? 0;
  if (!bub) { check(false, `Blase ${id} ist zu sehen`, JSON.stringify(bs)); continue; }
  await tap({ x: bub.x, y: bub.y - 24 }); await p.waitForTimeout(500);
  s = await live();
  const left = s.city.wishes.map((w) => w.id).filter((x) => x >= 900 && x <= 902);
  const want = before.city.wishes.map((w) => w.id).filter((x) => x >= 900 && x <= 902 && x !== id);
  check(JSON.stringify(left) === JSON.stringify(want) && s.city.stock.rohmilch === before.city.stock.rohmilch - need && s.stadt > before.stadt, `Tipp auf die Blase ${id} erfüllt genau diesen Wunsch`, JSON.stringify([left, s.city.stock, s.stadt - before.stadt]));
  bs = await bubbles();
  check(!bs.some((x) => x.id === id) && !clash(bs).length, `Danach ist die Blase ${id} weg, der Rest rückt wieder zusammen`, JSON.stringify(bs));
}
bs = await bubbles();
check(!bs.some((x) => x.id >= 900 && x.id <= 902), 'Alle drei Wünsche sind erfüllt');

// ---------- 5. Mit Schildern (seit 0.99.54): Keine Blase liegt auf dem Namen eines Markts, seinem Stand, dem Schild vom Bauland, vom Bauhof oder vom Wachhaus ----------
await C(`city.wishes = [{ id: 910, kind: 'bewohner', items: { rohmilch: 2 } }, { id: 911, kind: 'bewohner', items: { rohmilch: 3, brot: 2 } }, { id: 912, kind: 'besucher', items: { rohmilch: 4 } }]; city.wishId = 913; window.__schilder = true;`);
await tick();
// Alle drei stehen nacheinander genau hinter jedem sichtbaren Schild, in drei Zoomstufen.
const hinterSchildern = () => p.evaluate(`(() => {
  const m = ${M}, faul = []; let blicke = 0, gerueckt = 0;
  for (const z of [m.zMin, 0.6, 0.9, 1.4]) for (const name of [...m.marktSchilder.map((q) => q[0]), ...m.hausSchilder]) for (const [dx, dy] of [[0, 0], [-60, 20], [70, 40], [0, 90]]) {
    m.setView(name.wx, name.wy, z); m.apply();
    if (!name.box.visible) continue;
    m.followers.forEach((t, i) => { const w = m.toWorld(name.box.x + dx + i * 24, name.box.y + dy + 46); t.follow.fx = w.x; t.follow.fy = w.y; });
    m.apply(); blicke++;
    const da = [...m.marktSchilder.flat(), ...m.baulandSchilder, ...m.hausSchilder].filter((t) => t.box.visible && t.box.alpha > 0.5);
    for (const t of m.followers.filter((t) => t.box.visible)) {
      if (t.up) gerueckt++;
      const b = Object.values(t.wunsch).find((f) => f.visible), y = t.box.y - 29;
      for (const s of da) {
        const x = s.box.x + (s.hit.ox ?? 0), sy = s.box.y + s.hit.oy;
        if (Math.abs(t.box.x - x) < (b.width + s.hit.w) / 2 - 4 && Math.abs(y - sy) < 20 + s.hit.h / 2 - 4) faul.push([z.toFixed(2), name.id, dx, dy, t.id, s.kind, s.id].join(' '));
      }
    }
  }
  return { blicke, gerueckt, faul };
})()`);
const auf = await hinterSchildern();
check(auf.blicke > 20 && auf.gerueckt > 20 && !auf.faul.length, 'Keine Blase liegt auf einem Schild, auch nicht hinter jedem Namen in vier Zoomstufen', JSON.stringify({ ...auf, faul: auf.faul.slice(0, 8), n: auf.faul.length }));
await shot('5schilder');

// ---------- 6. Bauhof und Wachhaus Wand an Wand (seit 0.99.54): Ihre Schilder decken sich nicht zu, jedes lässt sich antippen ----------
await p.evaluate(`(() => {
  const l = window.__save().city.town, y = l.placed.find((q) => q.id === 'bauhof'), weg = (f) => Math.hypot(f.c - y.c, f.r - y.r);
  l.placed = l.placed.filter((q) => q.id !== 'wachhaus');
  const f = ${M}.t.quarters[0].fields.filter((f) => !l.placed.some((q) => q.c === f.c && q.r === f.r) && !${M}.open.locked?.has(f.c + ',' + f.r)).sort((a, b) => weg(a) - weg(b))[0];
  l.placed.push({ uid: 99001, id: 'wachhaus', level: 1, c: f.c, r: f.r });
  window.__save().city.built.wachhaus = 1;
})()`);
await toMap(); await p.waitForTimeout(900);
const paar = await p.evaluate(`(() => {
  const m = ${M}, [a, b] = ['bauhof', 'wachhaus'].map((id) => m.hausSchilder.find((t) => t.id === id)), faul = []; let blicke = 0, gerueckt = 0;
  if (!a || !b) return { fehlt: m.hausSchilder.map((t) => t.id), steht: window.__town.layout.placed.filter((q) => ['bauhof', 'wachhaus'].includes(q.id)), tueren: Object.keys(window.__town.doors) };
  // Der Zettel mit Kampfkraft und Tagesboss macht das Schild am Wachhaus hoch, wie im Spiel nach der Übergabe.
  // Gemessen wird das sichtbare Schild ohne den Schatten.
  const rechteck = (t) => t.box.list.filter((o) => o.type === 'Container').reduce((r, o) => ({
    l: Math.min(r.l, t.box.x + o.x - o.width / 2), r: Math.max(r.r, t.box.x + o.x + o.width / 2),
    o: Math.min(r.o, t.box.y + o.y - o.height / 2), u: Math.max(r.u, t.box.y + o.y + o.height / 2),
  }), { l: 1e9, r: -1e9, o: 1e9, u: -1e9 });
  const auf = m.openHouse; let was = '';
  m.openHouse = (q) => { was = q.id; };
  const start = { ...b.anker };
  for (const z of [0.6, 0.9, 1.4]) for (const dx of [-120, -60, -10, 0, 10, 60, 120]) for (const dy of [-60, -30, 0, 30, 60]) {
    b.anker = { x: a.anker.x + dx / z, y: a.anker.y + dy / z };
    m.setView(a.wx, a.wy, z); m.apply();
    // Hier zählen nur die zwei Häuser. Steht gerade jemand mit einem Wunsch davor, bekommt seine Blase den Tipp, und das ist richtig so.
    for (const t of m.followers) t.box.setVisible(false);
    if (!a.box.visible || !b.box.visible) continue;
    blicke++;
    if (Math.abs(b.box.x - a.box.x - dx) > 2 || Math.abs(b.box.y - a.box.y - dy) > 2) gerueckt++;
    const A = rechteck(a), B = rechteck(b), quer = Math.min(A.r, B.r) - Math.max(A.l, B.l), hoch = Math.min(A.u, B.u) - Math.max(A.o, B.o);
    if (quer > 3 && hoch > 3) faul.push(['deckt', z, dx, dy, Math.round(quer), Math.round(hoch)].join(' '));
    for (const [t, r] of [[a, A], [b, B]]) { was = ''; m.tap((r.l + r.r) / 2, (r.o + r.u) / 2); if (was !== t.id) faul.push(['Tipp', z, dx, dy, t.id, was].join(' ')); }
  }
  b.anker = start; m.apply();
  m.openHouse = auf;
  return { blicke, gerueckt, hoehe: b.hit.h, faul };
})()`);
check(paar.blicke > 60 && paar.gerueckt > 20 && !paar.faul.length, 'Bauhof und Wachhaus: Kein Schild deckt das andere, jeder Tipp trifft sein Haus', JSON.stringify({ ...paar, faul: paar.faul?.slice(0, 8), n: paar.faul?.length }));
await shot('6haeuser');
// Auch die Blasen der Wünsche lassen beide Schilder frei.
await tick();
const amHof = await hinterSchildern();
check(amHof.blicke > 24 && amHof.gerueckt > 20 && !amHof.faul.length, 'Keine Blase liegt auf dem Schild vom Bauhof oder vom Wachhaus', JSON.stringify({ ...amHof, faul: amHof.faul.slice(0, 8), n: amHof.faul.length }));

// ---------- 7. Jede Kasse lässt sich abholen (seit 0.99.54), auch unter dem Schild des Markts dahinter ----------
const shops = (hier) => Object.fromEntries(ALL.filter((id) => id !== hier).map((id) => [id, shop({ taler: 3000, tillAt: Date.now() - 6 * 3600e3 })]));
const stadt7 = (hier, lang = L) => v3({ mode: hier, lang, stadt: 40000, miles: ALL.map((id) => id + '-sterne'), shops: shops(hier), city: { ...cityA, goals: goals(6), made: { kuhweide: 6, baeckerei: 3 },
  wishes: [{ id: 920, kind: 'bewohner', items: { rohmilch: 2 } }, { id: 921, kind: 'bewohner', items: { rohmilch: 3 } }, { id: 922, kind: 'besucher', items: { rohmilch: 4 } }], wishId: 923 } });
for (const hier of ['hof', 'gross']) {
  await seed(stadt7(hier)); await toMap();
  await p.waitForFunction(`${M}.tags.some((t) => t.kind === 'voll') && !${M}.card`, null, { timeout: 20000 }).catch(() => check(false, 'Die vollen Kassen stehen auf der Karte'));
  // Gerechnet: Über den ganzen Zoom liegt kein Schild auf Münze oder Zettel, und beim Zoomen springt nichts.
  const lage = await p.evaluate(`(() => {
    const m = ${M}, deckt = [], sprung = [], fremd = []; let paare = 0, tipps = 0;
    const schilder = () => m.tags.filter((t) => ['name', 'stand', 'bauhof', 'tor'].includes(t.kind) && t.box.visible && t.box.alpha > 0.5);
    const mass = (t) => { const c = t.box.list[0]; return t.kind === 'blase' ? [t.box.x, t.box.y - 42, 70, 84] : [t.box.x + c.x, t.box.y + c.y, c.width, c.height]; };
    const zeit = m.time.now;
    for (const id of ${JSON.stringify(ALL)}) {
      const q = m.t.quarters.find((q) => q.market === id); let vor = null;
      for (let z = 1.5; z >= m.zMin; z *= 0.98) {
        m.setView(q.mid.x, q.mid.y, z);
        const da = m.tags.filter((t) => ['blase', 'voll'].includes(t.kind) && t.id === id && t.box.visible && t.box.alpha > 0.5);
        for (const t of da) for (const s of schilder()) {
          paare++;
          const a = mass(t), b = mass(s), quer = (a[2] + b[2]) / 2 - Math.abs(a[0] - b[0]), hoch = (a[3] + b[3]) / 2 - Math.abs(a[1] - b[1]);
          // Im letzten Stück vor der Grenze darf es eng werden, dort liegt die Münze vorn.
          if (quer > 8 && hoch > 4 && z > 0.54) deckt.push([z.toFixed(2), t.kind, id, s.kind, s.id, Math.round(quer) + 'x' + Math.round(hoch)].join(' '));
        }
        const blase = da.find((t) => t.kind === 'blase'), nun = blase && blase.box.y - m.toScreen(blase.wx, blase.wy).y + blase.lift * z;
        if (blase && vor !== null && Math.abs(nun - vor) > 14) sprung.push([z.toFixed(2), id, Math.round(nun - vor)].join(' '));
        vor = blase ? nun : null;
      }
    }
    // Und getippt: Auf jeder Kasse und jeder Ware gewinnt nie ein Schild.
    let was = null;
    const fns = m.tags.filter((t) => t.hit).map((t) => [t, t.hit.fn]);
    for (const [t] of fns) t.hit.fn = () => { was = t; };
    for (const q of m.t.quarters) for (const z of [m.zMin, m.quarterZoom(), 1.2]) {
      m.setView(q.mid.x, q.mid.y, z);
      for (const t of m.tags.filter((t) => ['blase', 'ware'].includes(t.kind) && t.box.visible && t.box.alpha > 0.5 && t.box.x > 40 && t.box.x < ${VW} - 40 && t.box.y > 160 && t.box.y < ${VH} - 40)) for (const [x, y] of [[0, -42], [-20, -50], [20, -50], [0, -20], [0, -70]]) {
        was = null; tipps++;
        m.tap(t.box.x + x, t.box.y + y);
        if (!was || ['name', 'stand', 'bauhof', 'tor', 'schild'].includes(was.kind)) fremd.push([z.toFixed(2), t.kind, t.id, x, y, 'trifft', was?.kind, was?.id].join(' '));
      }
    }
    for (const [t, fn] of fns) t.hit.fn = fn;
    return { paare, tipps, deckt, sprung, fremd };
  })()`);
  check(lage.paare > 500 && !lage.deckt.length, `Kassen (${hier}): Kein Schild liegt auf einer Münze oder ihrem Zettel`, JSON.stringify([lage.paare, lage.deckt.length, lage.deckt.slice(0, 8)]));
  check(!lage.sprung.length, `Kassen (${hier}): Beim Zoomen springt keine Münze`, JSON.stringify(lage.sprung.slice(0, 8)));
  check(lage.tipps > 100 && !lage.fremd.length, `Kassen (${hier}): Kein Schild fängt den Tipp auf Münze oder Ware ab`, JSON.stringify([lage.tipps, lage.fremd.length, lage.fremd.slice(0, 8)]));
  // Mit dem Finger: Jede Kasse, ganz herausgezoomt und im gewohnten Blick auf das Viertel, an drei Stellen der Münze.
  const daneben = []; let geholt = 0;
  for (const id of ALL.filter((id) => id !== hier)) for (const blick of ['zMin', 'viertel']) for (const [dx, dy] of blick === 'viertel' ? [[0, -42], [-18, -56], [16, -24]] : [[0, -42], [0, -62]]) {
    const o = await p.evaluate(`(() => { const m = ${M}; if (m.card) m.closeCard(false); window.__save().shops['${id}'].tillAt = Date.now() - 6 * 3600e3; m.buildTags();
      const q = m.t.quarters.find((q) => q.market === '${id}'); m.setView(q.mid.x, q.mid.y, '${blick}' === 'zMin' ? m.zMin : m.quarterZoom());
      const t = m.tags.find((t) => t.kind === 'blase' && t.id === '${id}' && t.box.visible); window.__vor = window.__save().stadt; return t && { x: t.box.x + ${dx}, y: t.box.y + ${dy} }; })()`);
    if (!o) { daneben.push(`${id} ${blick}: keine Münze`); continue; }
    await tap(o); await p.waitForTimeout(120);
    const r = await p.evaluate(`(() => ({ geld: window.__save().stadt - window.__vor, blatt: ${M}.card ? ${M}.card.id : null }))()`);
    if (r.geld > 0 && !r.blatt) geholt++; else daneben.push(`${id} ${blick} ${dx},${dy}: ${JSON.stringify(r)}`);
  }
  check(geholt === 30 && !daneben.length, `Kassen (${hier}): Jeder Tipp auf eine Münze bringt das Geld in die Stadtkasse`, JSON.stringify([geholt, daneben]));
  await p.evaluate(`(() => { const m = ${M}; for (const s of Object.values(window.__save().shops)) s.tillAt = Date.now() - 6 * 3600e3; m.buildTags(); const q = m.t.quarters.find((q) => q.market === '${hier === 'gross' ? 'feinkost' : 'gross'}'); m.setView(q.mid.x, q.mid.y, m.quarterZoom()); })()`);
  await p.waitForTimeout(300); await shot('7kassen_' + hier);
}

// ---------- 8. Preise im Bau-Modus (seit 0.99.54): Keiner liegt auf einem Namen, auf „Bauland“ oder auf der Nadel ----------
// Der Stand mit sechs Märkten: Das Schild „Bauland“ vom Bahnhofsviertel steht genau bei den Grundstücken am Feinkostladen.
for (const lang of ['de', 'es']) {
  await seed({ ...JSON.parse(readFileSync(new URL('./staende/feinkost.json', import.meta.url), 'utf8')), lang }); await toMap();
  await p.evaluate(`${M}.enterBuild()`); await p.waitForTimeout(400);
  const preise = await p.evaluate(`(() => {
    const m = ${M}, auf = []; let paare = 0;
    const mass = (t) => {
      if (t.kind === 'nadel') return [t.box.x, t.box.y - 32, 40, 62];
      if (t.kind === 'schild') return [t.box.x + t.hit.ox, t.box.y + t.hit.oy, t.hit.w, t.hit.h];
      const c = t.box.list[0]; return [t.box.x + c.x, t.box.y + c.y, c.width, c.height];
    };
    for (const q of m.t.quarters) for (const z of [m.zMin, 0.6, 0.75, 0.9, 1.1, 1.4]) {
      m.setView(q.mid.x, q.mid.y, z);
      const da = m.tags.filter((t) => t.box.visible && t.box.alpha > 0.3);
      for (const g of da.filter((t) => t.kind === 'grund')) for (const s of da.filter((t) => ['name', 'schild', 'nadel', 'bauhof', 'tor'].includes(t.kind))) {
        paare++;
        const a = mass(g), b = mass(s), quer = (a[2] + b[2]) / 2 - Math.abs(a[0] - b[0]), hoch = (a[3] + b[3]) / 2 - Math.abs(a[1] - b[1]);
        if (quer > 3 && hoch > 3) auf.push([z.toFixed(2), g.id, s.kind, s.id ?? '', Math.round(quer) + 'x' + Math.round(hoch)].join(' '));
      }
    }
    return { paare, auf };
  })()`);
  check(preise.paare > 100 && !preise.auf.length, `Bau-Modus ${lang}: Kein Preis liegt auf einem Namen, auf dem Bauland oder auf der Nadel`, JSON.stringify([preise.paare, preise.auf.length, preise.auf.slice(0, 8)]));
  await p.evaluate(`(() => { const m = ${M}, q = m.t.quarters.find((q) => q.market === 'feinkost'); m.setView(q.mid.x, q.mid.y, m.quarterZoom()); })()`);
  await p.waitForTimeout(300); await shot('8preise_' + lang);
}

console.log('errors', errs);
check(!errs.length, 'Keine Fehler in der Konsole');
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
