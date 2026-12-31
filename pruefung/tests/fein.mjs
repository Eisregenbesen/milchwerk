// Feinkost-Kaufhaus (0.26): eröffnen über die Karte, Käse reift an der Theke, Feinschmecker, Reifeprämie, Weinprobe, Drehen.
// node tests/fein.mjs <port|land> <de|en|es|ru>
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `F${fmt[0]}_${L}`;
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
const done = ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne', 'gross-sterne'];
const others = { hof: shop({ stars: 30, seen: 15 }), dorf: shop({ stars: 30, seen: 15 }), markt: shop({ stars: 30, seen: 15 }), bio: shop({ stars: 30, seen: 15 }), gross: shop({ stars: 30, seen: 15, day: 16 }) };
const fein = (o) => v3({ mode: 'feinkost', shops: others, miles: done, level: 4, xp: 1000, taler: 5000, ...o });
const sorters = Object.fromEntries(['milch', 'drinks', 'kuehl'].flatMap(g => [[`s_${g}`, 1], [`s_${g}_tempo`, 3], [`s_${g}_arm`, 1], [`s_${g}_mhd`, 3], [`s_${g}_puffer`, 2]]));
const stock = async (n = 2) => {
  for (let k = 0; k < n; k++) {
    await g(`s.deliver();`); await p.waitForTimeout(1700);
    await g(`[...s.items].filter(i => !i.sour && i.st === 'pile').forEach(i => { const sh = s.stockOf(i.product); if (sh.items.length < sh.cap) s.autoPlace(i); });`); await p.waitForTimeout(600);
  }
};
const cheese = () => g(`return s.shelves.filter(x => x.product.ripens).map(x => x.product.id + ':' + x.items.map(i => i.life + '/' + i.ripe).join(','));`);
// Eine Bestellung direkt an die Pinnwand: so lässt sich der Aufschlag genau messen.
const sell = (id, n, kind = 'normal', ripe = null) => g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99; const pr = s.products.find(p => p.id === '${id}'); const sh = s.stockOf(pr); ${ripe === null ? '' : `sh.items.forEach(i => { i.ripe = ${ripe}; i.drawBadge(); });`} const before = s.stats.earned; const o = s.addOrder({ slot: 0, kind: '${kind}', counts: [[pr, ${n}]], pay: 100, max: 20, patience: 20, title: 'x', face: 'face_1' }); s.refreshOrders && s.refreshOrders(); const ready = sh.items.filter(i => !i.sour && (!pr.ripens || '${kind}' !== 'kenner' || Math.floor(i.ripe / 2) >= 2)).length >= ${n}; o.ready = ready; s.tryServe(o); return { ready, verdient: s.stats.earned - before, reif: s.stats.ripeSold };`);

// 1. Ohne Großmarkt-Sterne ist das Feinkost-Kaufhaus zu. Mit ihnen wird es auf der Karte eröffnet und betreten.
await seed(v3({ mode: 'gross', stars: 12, seen: 6, stadt: 200000, miles: done.slice(0, 4), shops: { hof: others.hof, dorf: others.dorf, markt: others.markt, bio: others.bio } }));
await click(T.map, 'Menu'); await onMap();
check(await p.evaluate(`${M}.src.market('feinkost').state`) === 'gesperrt', 'ohne Großmarkt-Sterne gesperrt');
// Seit 0.34 ist ein Markt ein Bauprojekt: Das Ziel des Viertels davor muss erfüllt sein, und seine Teile müssen am Bauplan liegen.
const siteReady = (n, id, k = 3) => ({ goals: Array.from({ length: 7 }, (_, i) => i < n), feste: [], rankMin: 0, shipped: [], plans: ['markt_' + id], progress: { ['markt_' + id]: Array(k).fill(1) } });
await seed(v3({ mode: 'gross', stars: 30, seen: 15, day: 16, stadt: 140000, miles: done, shops: { hof: others.hof, dorf: others.dorf, markt: others.markt, bio: others.bio } }));
await click(T.map, 'Menu'); await onMap();
check(await p.evaluate(`${M}.src.market('feinkost').state`) === 'gesperrt', 'mit Großmarkt-Sternen, aber ohne Viertel-Ziel gesperrt', await p.evaluate(`JSON.stringify(window.__save().city.goals)`));
await seed(v3({ mode: 'gross', stars: 30, seen: 15, day: 16, stadt: 140000, miles: done, shops: { hof: others.hof, dorf: others.dorf, markt: others.markt, bio: others.bio }, city: siteReady(5, 'feinkost') }));
await click(T.map, 'Menu'); await onMap();
check(await p.evaluate(`${M}.src.market('feinkost').state`) === 'bereit', 'mit Großmarkt-Sternen und Viertel-Ziel bereit');
await tapHit('stop', 'feinkost'); await shot('karte_fein');
await click(T.open, 'Map'); await p.waitForTimeout(300); await onMap(); await ansehen();
let s = await sv();
check(!!s.shops.feinkost && s.stadt === 10000, 'eröffnet für 130000', `stadt ${s.stadt}`);
await click(T.enter, 'Map'); await inShop(); await shot('besuch');
await click(T.shift, 'Shop'); await p.waitForTimeout(900);
s = await sv();
check(s.mode === 'feinkost' && (await active()).includes('Game'), 'Schicht im Feinkost-Kaufhaus', `${s.mode} ${await active()}`);
const t1 = await begin('d1');
console.log('tafel tag 1:', t1);
check(t1.some(x => /Käse|cheese|queso|сыр/i.test(x)), 'Tafel erklärt die Reifung');
const shelves = await g(`return s.shelves.map(x => x.product.id + '/' + x.product.market);`);
check(shelves.length > 0 && shelves.every(x => x.endsWith('/feinkost')), 'Regale nur mit Feinkost-Ware', shelves.join(' '));

// 2. Käse reift an der Theke: alle zwei Stunden 10 % mehr. Andere Ware reift nicht.
await g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99;`);
await stock(2);
console.log('käse vorher:', (await cheese()).join(' '));
await g(`s.shelves.forEach(sh => sh.items.forEach(i => { i.ripe = 0; i.life = Math.max(i.life, 9); i.drawBadge(); }));`);
for (let k = 0; k < 4; k++) { await g(`s.tick();`); await p.waitForTimeout(150); }
const after4 = await g(`return s.shelves.map(x => x.product.id + ':' + x.items.map(i => i.ripe).join(','));`);
console.log('nach vier Stunden:', after4.join(' '));
check(await g(`return s.shelves.every(x => x.items.every(i => x.product.ripens ? i.ripe === 4 : !i.ripe));`), 'nur Käse reift, vier Stunden', after4.join(' '));
check(await g(`const it = s.shelves.find(x => x.product.ripens).items[0]; return it.ripeTag && it.ripeTag.text === '+20';`), 'Käse zeigt +20');
await shot('gereift');
// Gleiche Bestellung einmal mit frischem, einmal mit gereiftem Käse: Der Unterschied ist der Aufschlag.
const cid = await g(`return s.shelves.find(x => x.product.ripens).product.id;`);
const price = await g(`return s.products.find(p => p.id === '${cid}').price;`);
const fresh = await sell(cid, 1, 'normal', 0);
const aged = await sell(cid, 1, 'normal', 4);
const factor = await p.evaluate(() => window.__game.scene.getScene('Game').stats && 1);
console.log('frisch', JSON.stringify(fresh), 'gereift', JSON.stringify(aged), 'preis', price);
check(aged.verdient > fresh.verdient, 'gereifter Käse bringt mehr', `${fresh.verdient} -> ${aged.verdient}`);
await p.waitForTimeout(300); await shot('verkauft');
// Drehen: Die Reife bleibt.
const r0 = await g(`return s.shelves.flatMap(x => x.items.map(i => i.ripe)).join(',');`);
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1600);
const r1 = await g(`return s.shelves.flatMap(x => x.items.map(i => i.ripe)).join(',');`);
// Beim Drehen kann gerade eine Stunde voll werden, dann ist jeder Käse um eins reifer.
const [alt, neu] = [r0, r1].map((x) => x.split(',').map(Number));
check(alt.length === neu.length && (r0 === r1 || neu.every((v, i) => v === alt[i] + (alt[i] > 0 ? 1 : 0))), 'Drehen behält die Reife', r0 === r1 ? r0 : `${r0} -> ${r1}`);
await shot('gedreht');
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1600);
// Über Nacht reift der Käse weiter.
await finish(6, 0); await shot('bon1');
s = await sv();
const codes = Object.entries(s.stock).filter(([id]) => ['bergkaese', 'brie', 'blauschimmel'].includes(id)).flatMap(([, c]) => c);
check(codes.length > 0 && codes.every(c => c >= 5000), 'Vorrat über Nacht mit Reife', codes.join(','));
await click(T.next, 'Shop'); await p.waitForTimeout(900); await begin('');
check(await g(`return s.shelves.filter(x => x.product.ripens).flatMap(x => x.items).every(i => i.ripe >= 5);`), 'am Morgen noch gereift', (await cheese()).join(' '));

// 3. Stufe 2: Feinschmecker nehmen nur gereiften Käse und zahlen das Doppelte.
await seed(fein({ stars: 4, seen: 2, day: 3, upgrades: { regal: 1 } }));
await start();
console.log('tafel stufe 2:', await begin('d3'));
await g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99;`);
await stock(2);
await g(`s.shelves.forEach(sh => sh.items.forEach(i => { i.ripe = 0; i.life = Math.max(i.life, 9); i.drawBadge(); }));`);
const callKenner = () => g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99; const seq = [0.9, 0.9, 0.1]; const real = Math.random; Math.random = () => (seq.length ? seq.shift() : real()); s.spawnOrder(); Math.random = real; return s.orders.filter(o => o).map(o => o.kind + ':' + o.needs.map(n => n.product.id + '×' + n.n).join('+') + (o.ready ? ':bereit' : '')).join(' ');`);
check(!/kenner/.test(await callKenner()), 'ohne gereiften Käse kein Feinschmecker');
await g(`s.shelves.filter(x => x.product.ripens).forEach(sh => sh.items.forEach(i => { i.ripe = 3; i.drawBadge(); }));`);
const k1 = await callKenner();
console.log('feinschmecker:', k1);
check(/kenner/.test(k1) && !/bereit/.test(k1), 'Feinschmecker kommt, Käse noch nicht reif genug');
await p.waitForTimeout(300); await shot('kenner_wartet');
await g(`s.tick();`); await p.waitForTimeout(500);
const k2 = await g(`return s.orders.filter(o => o).map(o => o.kind + (o.ready ? ':bereit' : '')).join(' ');`);
check(/kenner:bereit/.test(k2), 'nach einer Stunde bereit', k2);
await shot('kenner_bereit');
const kpos = await g(`const o = s.orders.find(o => o && o.kind === 'kenner'); return { x: o.box.x, y: o.box.y, pay: o.pay };`);
const e0 = await g(`return s.stats.earned;`);
await tap(kpos); await p.waitForTimeout(600);
const e1 = await g(`return s.stats.earned;`);
check(e1 - e0 > kpos.pay, 'Feinschmecker bedient, mit Aufschlag', `karte ${kpos.pay}, verdient ${e1 - e0}`);
await shot('kenner_bedient');
await finish(6, 0);

// 4. Stufe 3: die Reifeprämie. Fünf gereifte Käse an einem Tag.
await seed(fein({ stars: 6, seen: 3, day: 4, upgrades: { regal: 1 } }));
await start(); await begin('d4');
check(await g(`return !!s.prizeText && /0\\/5/.test(s.prizeText.text);`), 'Reifeprämie 0/5 in der Leiste', await g(`return s.prizeText ? s.prizeText.text : 'keine';`));
await g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99;`);
await stock(2);
await p.waitForTimeout(300); await shot('praemie_leiste');
// Kisten fliegen erst zum Tisch, auf einem langsamen Rechner dauert das länger: Darum zählt, was verkauft ist, nicht die Zahl der Runden.
for (let k = 0; k < 20 && (await g(`return s.stats.ripeSold;`)) < 5; k++) {
  await g(`const sh = s.shelves.find(x => x.product.ripens && x.items.length); if (sh || s.items.some(i => i.product.ripens && i.st === 'fly')) return; s.deliver();`); await p.waitForTimeout(400);
  await g(`[...s.items].filter(i => !i.sour && i.st === 'pile' && i.product.ripens).forEach(i => { const sh = s.stockOf(i.product); if (sh.items.length < sh.cap) s.autoPlace(i); });`);
  const id = await g(`const sh = s.shelves.find(x => x.product.ripens && x.items.length); return sh ? sh.product.id : null;`);
  if (id) await sell(id, 1, 'normal', 6);
}
const pr = await g(`return s.stats.ripeSold + ' ' + s.prizeText.text;`);
check(/^5 /.test(pr) && /✓/.test(pr), 'fünf gereifte Käse verkauft', pr);
await shot('praemie_geschafft');
await finish(6, 0); await shot('bon_praemie');
const prize = await p.evaluate(() => window.__game.scene.getScene('Shop').stats.ripePrize);
check(prize > 0, 'Bon: Reifeprämie', `${prize}`);
await click(T.next, 'Shop'); await p.waitForTimeout(900); await begin('');
await finish(6, 0);
const prize2 = await p.evaluate(() => window.__game.scene.getScene('Shop').stats.ripePrize);
check(prize2 === -1, 'Tag ohne gereiften Käse: Prämie verfehlt', `${prize2}`);
await shot('bon_ohne_praemie');

// 5. Weinprobe statt Schulausflug.
await seed(fein({ stars: 6, seen: 3, day: 8, eventDay: 8, eventId: 'schule' }));
await start();
const tw = await begin('wein');
console.log('tafel weinprobe:', tw);
check(tw.some(x => /Weinprobe|wine|vinos|вин/i.test(x)), 'Weinprobe auf der Tafel');
await finish(6, 0);

// 6. Vollausbau: Sortierer und Kasse arbeiten einen Tag lang, Käse reift dabei.
await seed(fein({ stars: 14, seen: 7, day: 10, taler: 20000, upgrades: { regal: 1, ...sorters, h_kasse: 3, h_molkerei: 1, h_strom: 1 } }));
await start(); await begin('');
await p.waitForTimeout(25000); await shot('voll');
console.log('vollausbau:', await g(`return 'im Regal ' + s.shelves.reduce((a, x) => a + x.items.length, 0) + ', käse ' + s.shelves.filter(x => x.product.ripens).map(x => x.items.map(i => i.ripe).join('/')).join(' ') + ', bedient ' + s.stats.served + ', kasse ' + s.stats.kasse + ', gereift verkauft ' + s.stats.ripeSold;`));
check(await g(`return s.shelves.reduce((a, x) => a + x.items.length, 0) > 0;`), 'Sortierer räumen ein');
await finish(8, 0); await shot('bon_voll');

const miss = await p.evaluate(`[...window.__i18n.missing]`); const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
check(!miss.length && !table.length && !errs.length, 'Texte und Fehler');
await b.close();
console.log(fails.length ? `FEIN FEHLER: ${fails.join(', ')}` : 'FEIN OK');
if (fails.length) process.exit(1);
