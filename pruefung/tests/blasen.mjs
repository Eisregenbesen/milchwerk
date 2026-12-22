// Sprechblasen der Wünsche verdecken sich nie (0.40): Stehen Leute mit Wunsch dicht beieinander, bleibt die vordere Blase an ihrem
// Platz, die hintere rückt darüber und bekommt einen längeren Zipfel. Jeder Tipp trifft genau die Blase, auf die er zielt.
// node tests/blasen.mjs <port|land>   (URL= für einen anderen Build)
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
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
const seed = async (s) => { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, s]); await p.reload(); await p.waitForTimeout(1300); };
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
  check(bs.length === 3 && !clash(bs).length && !steals(bs).length && JSON.stringify(ups) === '[0,46,92]', `Derselbe Fleck, Zoom ${z}: drei Blasen übereinander, keine verdeckt eine andere`, JSON.stringify(bs));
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
await stand([0, 50, 420]);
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

console.log('errors', errs);
check(!errs.length, 'Keine Fehler in der Konsole');
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
