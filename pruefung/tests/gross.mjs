// Großmarkt (0.25): eröffnen über die Karte, Paletten, Cafés mit Lieferterminen, Liefervertrag, Hotel, Drehen.
// node tests/gross.mjs <port|land> <de|en|es|ru>
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `G${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel');
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); };
const drag = async (a, z) => { const q = await page(a); const r = await page(z); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move((q.x + r.x) / 2, (q.y + r.y) / 2, { steps: 5 }); await p.mouse.move(r.x, r.y, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(500); };
const S = `window.__game.scene.getScene('Game')`;
const M = `window.__game.scene.getScene('Map')`;
const g = (code) => p.evaluate(`(() => { const s = ${S}; ${code} })()`);
const seed = (s) => laden(p, 'milchwerk-save-v2', { music: 0, sound: 0, lang: L, ...s });
const sv = () => p.evaluate(`JSON.parse(localStorage.getItem('milchwerk-save-v2'))`);
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key).filter(k => k !== 'Cursor').join(','));
const click = async (re, key) => {
  const pos = await p.evaluate(([re, key]) => {
    const g = window.__game; const r = new RegExp(re); let found = null;
    const scenes = key ? [g.scene.getScene(key)] : g.scene.getScenes(true);
    const walk = (o, ox, oy) => { if (o.type !== 'Container') return; if (o.input && o.input.enabled && o.list.some(c => c.type === 'Text' && r.test(c.text)) && (!found || o.depth >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth }; o.list.forEach(c => walk(c, ox + o.x, oy + o.y)); };
    for (const sc of scenes) sc.children.list.forEach(o => walk(o, 0, 0));
    return found;
  }, [re, key]);
  if (!pos) { console.log('BUTTON NOT FOUND', re); return false; }
  await tap(pos); await p.waitForTimeout(450); return true;
};
const begin = async (name) => {
  const pages = [];
  for (let k = 0; k < 6; k++) {
    const st = await g(`const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); const t = s.children.list.filter(o => o.type === 'Text' && o.depth === 4002).map(o => o.text); return c ? { x: c.x, y: c.y, t } : null;`);
    if (!st) break;
    pages.push(st.t.join(' | ').replace(/\n/g, ' / '));
    if (name) await shot(`${name}_p${k}`);
    await tap(st); await p.waitForTimeout(350);
  }
  return pages;
};
const finish = async (served = 6, missed = 0) => {
  await g(`s.stats.served = ${served}; s.stats.missed = ${missed}; s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05;`);
  await p.waitForTimeout(1700);
};
// Die Stadtkarte ist mit der Software-Grafik im Test langsamer als auf einem Gerät: auf den Zustand warten statt auf die Uhr.
/** Seit 0.99.54 wird ein neuer Markt erst groß gefeiert. „Laden ansehen“ führt danach auf sein Blatt. */
const ansehen = async () => {
  await p.waitForFunction(() => { const s = window.__game.scene.getScene('Map'); const w = (o) => o.type === 'Container' && (o.list.some((c) => c.type === 'Text' && /Laden ansehen|See the shop|Ver la tienda|Смотреть магазин/.test(c.text)) || o.list.some(w)); return s.children.list.some(w); }, null, { timeout: 15000 }).catch(() => console.log('FEIER NOT FOUND'));
  await p.waitForTimeout(400); await click('Laden ansehen|See the shop|Ver la tienda|Смотреть магазин', 'Map'); await p.waitForTimeout(600);
};
const onMap = async () => { await p.waitForFunction(() => { const g = window.__game; return g.scene.isActive('Map') && g.scene.getScene('Map').sys.settings.status === 5; }, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(500); };
const inShop = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 20000 }).catch(() => console.log('LADEN NOT FOUND')); await p.waitForTimeout(600); };
const tapHit = async (kind, id) => {
  const pos = await p.evaluate(`${M}.probeStop('${id}')`); await p.waitForTimeout(250);
  if (!pos) { console.log('HIT NOT FOUND', kind, id); return false; }
  await tap(pos); await p.waitForTimeout(600); return true;
};
const start = async () => { await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900); };
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, ...shop({}), ...o });
const T = { map: 'Zur Karte|To the map|Al mapa|На карту', open: 'Eröffnen|Open for|Abrir por|Открыть', enter: 'Betreten|Enter|Entrar|Войти', shift: '^(Schicht starten|Start shift|Empezar turno|Начать смену)$', next: 'Nächster Tag|Next day|Día siguiente|Следующий день' };
const done = ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne'];
const others = { hof: shop({ stars: 30, seen: 15 }), dorf: shop({ stars: 30, seen: 15 }), markt: shop({ stars: 30, seen: 15 }), bio: shop({ stars: 30, seen: 15, day: 16 }) };
const gross = (o) => v3({ mode: 'gross', shops: others, miles: done, level: 4, xp: 1000, taler: 3000, ...o });
const sorters = Object.fromEntries(['milch', 'drinks', 'kuehl'].flatMap(g => [[`s_${g}`, 1], [`s_${g}_tempo`, 3], [`s_${g}_arm`, 1], [`s_${g}_mhd`, 3], [`s_${g}_puffer`, 2]]));
// Alles Lose einräumen, Paletten direkt in ihr Fach auspacken.
const stock = async (n = 2) => {
  for (let k = 0; k < n; k++) {
    await g(`s.deliver();`); await p.waitForTimeout(1700);
    await g(`[...s.items].filter(i => !i.sour && i.st === 'pile').forEach(i => { const sh = s.stockOf(i.product); if (i.pack) { if (sh.items.length < sh.cap) s.unpack(i, sh); } else if (s.room(i.product) >= 0 && sh.items.length < sh.cap) s.autoPlace(i); });`); await p.waitForTimeout(600);
  }
};
const units = () => g(`return s.items.filter(i => !i.sour && !i.empty).reduce((a, i) => a + (i.pack || 1), 0);`);
const pallets = () => g(`return s.items.filter(i => i.pack && i.st === 'pile').length;`);

// 1. Ohne Biomarkt-Sterne ist der Großmarkt zu. Mit ihnen wird er auf der Karte eröffnet und betreten.
await seed(v3({ mode: 'bio', stars: 12, seen: 6, stadt: 90000, miles: done.slice(0, 3), shops: { hof: others.hof, dorf: others.dorf, markt: others.markt } }));
await click(T.map, 'Menu'); await onMap();
check(await p.evaluate(`${M}.src.market('gross').state`) === 'gesperrt', 'ohne Biomarkt-Sterne gesperrt', await p.evaluate(`JSON.stringify(${M}.src.market('gross'))`));
// Seit 0.34 ist ein Markt ein Bauprojekt: Das Ziel des Viertels davor muss erfüllt sein, und seine Teile müssen am Bauplan liegen.
const siteReady = (n, id, k = 3) => ({ goals: Array.from({ length: 7 }, (_, i) => i < n), feste: [], rankMin: 0, shipped: [], plans: ['markt_' + id], progress: { ['markt_' + id]: Array(k).fill(1) } });
await seed(v3({ mode: 'bio', stars: 30, seen: 15, day: 16, stadt: 60000, miles: done, shops: { hof: others.hof, dorf: others.dorf, markt: others.markt } }));
await click(T.map, 'Menu'); await onMap();
check(await p.evaluate(`${M}.src.market('gross').state`) === 'gesperrt', 'mit Biomarkt-Sternen, aber ohne Viertel-Ziel gesperrt', await p.evaluate(`JSON.stringify(window.__save().city.goals)`));
await seed(v3({ mode: 'bio', stars: 30, seen: 15, day: 16, stadt: 60000, miles: done, shops: { hof: others.hof, dorf: others.dorf, markt: others.markt }, city: siteReady(4, 'gross') }));
await click(T.map, 'Menu'); await onMap();
check(await p.evaluate(`${M}.src.market('gross').state`) === 'bereit', 'mit Biomarkt-Sternen und Viertel-Ziel bereit');
await tapHit('stop', 'gross'); await shot('karte_gross');
await click(T.open, 'Map'); await p.waitForTimeout(300); await onMap(); await ansehen();
let s = await sv();
check(!!s.shops.gross && s.stadt === 10000, 'eröffnet für 50000', `stadt ${s.stadt}`);
await click(T.enter, 'Map'); await inShop(); await shot('besuch');
await click(T.shift, 'Shop'); await p.waitForTimeout(900);
s = await sv();
check(s.mode === 'gross' && (await active()).includes('Game'), 'Schicht im Großmarkt', `${s.mode} ${await active()}`);
const t1 = await begin('d1');
console.log('tafel tag 1:', t1);
check(t1.some(x => /Palette|pallet|palé|поддон/i.test(x)), 'Tafel erklärt die Paletten');
const shelves = await g(`return s.shelves.map(x => x.product.id + '/' + x.product.market);`);
check(shelves.length > 0 && shelves.every(x => x.endsWith('/gross')), 'Regale nur mit Großmarkt-Ware', shelves.join(' '));

// 2. Paletten: Der Wagen bringt eingeschweißte Ware. Antippen packt aus, ins Fach ziehen räumt gleich ein.
await g(`s.items.forEach(i => i.destroy()); s.items.length = 0; s.shelves.forEach(sh => { sh.items.forEach(i => i.destroy()); sh.items = []; s.relayout(sh); }); s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99; s.truckIn = 99;`);
await g(`s.deliver();`); await p.waitForTimeout(1800);
// Mit der Software-Grafik im Test dauert es bei einer großen Lieferung länger, bis alles aus dem Wagen liegt: auf den Zustand warten.
await p.waitForFunction(() => { const s = window.__game.scene.getScene('Game'); return s.items.length > 0 && s.items.every((i) => i.st === 'pile'); }, null, { timeout: 8000 }).catch(() => console.log('LIEFERUNG NOT FOUND'));
const u0 = await units(); const p0 = await pallets();
console.log('lieferung:', await g(`return s.items.map(i => i.product.id + (i.pack ? '×' + i.pack : '')).join(' ');`));
check(p0 >= 1, 'Lieferung mit Paletten', `${p0} Paletten, ${u0} Teile`);
await shot('paletten');
const pal1 = await g(`const i = s.items.find(i => i.pack && i.st === 'pile'); return { x: i.x, y: i.y, id: i.product.id };`);
await tap(pal1); await p.waitForTimeout(700);
const loose1 = await g(`return s.items.filter(i => !i.pack && i.product.id === '${pal1.id}').length;`);
check((await pallets()) === p0 - 1 && (await units()) === u0 && loose1 >= 4, 'Antippen packt aus', `paletten ${await pallets()} teile ${await units()} lose ${loose1}`);
await shot('ausgepackt');
if (p0 >= 2) {
  const pal2 = await g(`const i = s.items.find(i => i.pack && i.st === 'pile'); const sh = s.stockOf(i.product); return { x: i.x, y: i.y, id: i.product.id, to: { x: sh.rect.centerX, y: sh.rect.centerY }, before: sh.items.length };`);
  await drag(pal2, pal2.to);
  const after = await g(`return s.stockOf(s.products.find(p => p.id === '${pal2.id}')).items.length;`);
  check(after === pal2.before + 4, 'Palette ins Fach gezogen', `${pal2.before} -> ${after}`);
}
// Auf eine Maschine darf keine Palette.
const st0 = await g(`const st = s.stations[0]; const i = s.items.find(i => i.pack && i.st === 'pile'); if (!st || !i) return null; return { x: i.x, y: i.y, to: { x: st.rect.centerX, y: st.rect.centerY } };`);
if (st0) {
  const p1 = await pallets();
  await drag(st0, st0.to); await p.waitForTimeout(400);
  check((await pallets()) === p1, 'Palette nicht in die Maschine', `${p1} -> ${await pallets()}`);
}
// Der Sortierer packt Paletten selbst aus, wenn nichts Loses mehr da ist.
await shot('tag1');
await finish(6, 0); await shot('bon1');

// 3. Stufe 5: zwei Cafés mit Lieferterminen und der Liefervertrag. Das erste wird beliefert, das zweite verpasst.
await seed(gross({ stars: 10, seen: 5, day: 6, upgrades: { regal: 1 } }));
await start();
const t5 = await begin('d6');
console.log('tafel stufe 5:', t5);
const plan = await g(`return s.cafes.map(c => c.id + '@' + c.hour + ':' + c.counts.map(([p, n]) => p.id + '×' + n).join('+'));`);
check(plan.length === 2, 'zwei Cafés geplant', plan.join(' '));
check(await g(`return !!s.cafeChip && s.contractOn && !!s.contractText;`), 'Merkzettel und Liefervertrag sichtbar');
await p.waitForTimeout(400); await shot('cafes_zettel');
await g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99; s.cafes[0].at = 0;`); await p.waitForTimeout(600);
const cafe1 = await g(`const o = s.orders.find(o => o && o.kind === 'cafe'); return o ? { who: o.who, pay: o.pay, needs: o.needs.map(n => n.product.id + '×' + n.n).join('+') } : null;`);
check(!!cafe1, 'erstes Café an der Pinnwand', JSON.stringify(cafe1));
// Drehen mitten im Tag: Paletten, Cafés und Vertrag bleiben.
await g(`s.deliver();`); await p.waitForTimeout(1800);
const before = await g(`return JSON.stringify({ pal: s.items.filter(i => i.pack).map(i => i.product.id + '×' + i.pack).sort(), cafes: s.cafes.map(c => c.id + c.state), orders: s.orders.filter(Boolean).map(o => o.kind + ':' + (o.who || '')).sort() });`);
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1600);
const after = await g(`return JSON.stringify({ pal: s.items.filter(i => i.pack).map(i => i.product.id + '×' + i.pack).sort(), cafes: s.cafes.map(c => c.id + c.state), orders: s.orders.filter(Boolean).map(o => o.kind + ':' + (o.who || '')).sort() });`);
check(before === after, 'Drehen behält Paletten und Cafés', before === after ? before : `${before} -> ${after}`);
await shot('gedreht');
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1600);
await stock(2);
const ready = await g(`const o = s.orders.find(o => o && o.kind === 'cafe'); return o ? { x: o.box.x, y: o.box.y, ready: o.ready } : null;`);
console.log('café bereit:', JSON.stringify(ready));
await shot('cafe_bereit');
if (ready) { await tap(ready); await p.waitForTimeout(600); }
check(await g(`return s.stats.cafes === 1 && s.cafes[0].state === 2;`), 'erstes Café beliefert', await g(`return s.stats.cafes + ' ' + s.cafes.map(c => c.state).join(',');`));
await shot('cafe_beliefert');
await g(`s.cafes[1].at = 0;`); await p.waitForTimeout(600);
await g(`const o = s.orders.find(o => o && o.kind === 'cafe'); if (o) o.patience = 0.05;`); await p.waitForTimeout(900);
check(await g(`return s.cafes[1].state === 3;`), 'zweites Café verpasst', await g(`return s.cafes.map(c => c.state).join(',') + ' ' + s.contractText.text;`));
await shot('vertrag_weg');
await finish(6, 1); await shot('bon_ohne_vertrag');
const rows1 = await p.evaluate(() => window.__game.scene.getScene('Shop').children.list.filter(o => o.type === 'Text').map(o => o.text).join(' # '));
check(await p.evaluate(() => window.__game.scene.getScene('Shop').stats.contract === -1), 'Bon: Vertrag verloren', (rows1.match(/[^#]*(Café|Liefervertrag|café|contract|contrato|кафе|контракт)[^#]*/gi) || []).join(' | '));

// 4. Am nächsten Tag beide Cafés pünktlich: Der Liefervertrag zahlt.
await seed(gross({ stars: 10, seen: 5, day: 7, upgrades: { regal: 1 } }));
await start(); await begin('');
await g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99;`);
for (const i of [0, 1]) {
  await g(`s.cafes[${i}].at = 0;`); await p.waitForTimeout(500);
  await stock(2);
  await g(`const o = s.orders.find(o => o && o.kind === 'cafe'); if (o) { o.patience = o.max; }`);
  const pos = await g(`const o = s.orders.find(o => o && o.kind === 'cafe'); return o ? { x: o.box.x, y: o.box.y, ready: o.ready } : null;`);
  if (pos) { await tap(pos); await p.waitForTimeout(600); }
}
check(await g(`return s.stats.cafes === 2;`), 'beide Cafés beliefert', await g(`return s.stats.cafes + '/' + s.stats.cafeTotal + ' ' + s.contractText.text;`));
const tb = (await sv()).taler;
await finish(6, 0); await shot('bon_vertrag');
const c2 = await p.evaluate(() => window.__game.scene.getScene('Shop').stats.contract);
check(c2 > 0, 'Bon: Vertrag zahlt', `bonus ${c2}, taler ${tb} -> ${(await sv()).taler}`);

// 5. Hotel statt Schulausflug: große Bestellungen mit der Hotel-Sorte.
await seed(gross({ stars: 10, seen: 5, day: 8, eventDay: 8, eventId: 'schule' }));
await start();
const th = await begin('hotel');
console.log('tafel hotel:', th);
check(th.some(x => /Hotel|отел/i.test(x)), 'Hotel-Ereignis auf der Tafel');
await finish(6, 0);

// 6. Vollausbau: Sortierer und Kasse arbeiten einen Tag lang mit Paletten und Cafés.
await seed(gross({ stars: 14, seen: 7, day: 10, taler: 9000, upgrades: { regal: 1, ...sorters, h_kasse: 3, h_molkerei: 1, h_strom: 1 } }));
await start(); await begin('');
await p.waitForTimeout(500);
await g(`s.cafes.forEach((c, i) => { c.at = 4 + 8 * i; });`);
await p.waitForTimeout(25000); await shot('voll');
console.log('vollausbau:', await g(`return 'paletten ' + s.items.filter(i => i.pack).length + ', lose ' + s.items.filter(i => !i.pack).length + ', im Regal ' + s.shelves.reduce((a, x) => a + x.items.length, 0) + ', cafés ' + s.cafes.map(c => c.state).join(',') + ', bedient ' + s.stats.served + ', kasse ' + s.stats.kasse;`));
check(await g(`return s.shelves.reduce((a, x) => a + x.items.length, 0) > 0;`), 'Sortierer räumen ein');
await finish(8, 0); await shot('bon_voll');

const miss = await p.evaluate(`[...window.__i18n.missing]`); const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
check(!miss.length && !table.length && !errs.length, 'Texte und Fehler');
await b.close();
console.log(fails.length ? `GROSS FEHLER: ${fails.join(', ')}` : 'GROSS OK');
if (fails.length) process.exit(1);
