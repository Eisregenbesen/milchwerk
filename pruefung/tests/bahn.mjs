// Bahnhofsmarkt (0.27): eröffnen über die Karte, Züge nach Fahrplan, Pendler-Wellen, Alle erwischt, Express, Drehen, Bon.
// node tests/bahn.mjs <port|land> <de|en|es|ru>
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `B${fmt[0]}_${L}`;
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
const done = ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne', 'gross-sterne', 'feinkost-sterne'];
const full = shop({ stars: 30, seen: 15, day: 16 });
const others = { hof: full, dorf: full, markt: full, bio: full, gross: full, feinkost: full };
const bahn = (o) => v3({ mode: 'bahnhof', shops: others, miles: done, level: 4, xp: 1000, taler: 20000, ...o });
const sorters = Object.fromEntries(['milch', 'drinks', 'kuehl'].flatMap(g => [[`s_${g}`, 1], [`s_${g}_tempo`, 3], [`s_${g}_arm`, 1], [`s_${g}_mhd`, 3], [`s_${g}_puffer`, 2]]));
const quiet = () => g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99;`);
const plan = () => g(`return s.trains.map(t => t.hour + ':' + t.n + (t.ice ? ':X' : '') + ':' + t.state).join(' ');`);
const chip = () => g(`return s.trainChip ? s.trainChip.list.filter(o => o.type === 'Text').map(o => o.text).join(' ') : '';`);
const pendler = () => g(`return s.orders.filter(o => o && o.kind === 'pendler').map(o => o.title + ':' + o.who + ':' + o.needs.map(n => n.product.id + '×' + n.n).join('+') + (o.ready ? ':bereit' : '')).join(' ');`);
// Legt für jeden wartenden Pendler genug Ware ins Regal.
const supply = async () => {
  await g(`for (const o of s.orders) if (o && o.kind === 'pendler') for (const n of o.needs) for (let k = 0; k < n.n + 1; k++) s.spawn(n.product, 9, 200, 600, 200 + k * 4, 600, 0);`);
  // Mit der Software-Grafik im Test läuft der Spieltag langsamer als die Uhr. Deshalb nicht auf die Uhr warten,
  // sondern einräumen, bis jede Bestellung der Pendler bereit ist (höchstens rund 8 Sekunden).
  for (let k = 0; k < 12; k++) {
    await p.waitForTimeout(700);
    await g(`[...s.items].filter(i => !i.sour && i.st === 'pile').forEach(i => { const sh = s.stockOf(i.product); if (sh.items.length < sh.cap) s.autoPlace(i); });`);
    if (k > 0 && await g(`return s.orders.filter(o => o && o.kind === 'pendler').every(o => o.ready);`)) break;
  }
  await p.waitForTimeout(700);
};
const serveAll = () => g(`let n = 0; for (const o of [...s.orders]) if (o && o.kind === 'pendler' && o.ready) { s.tryServe(o); n++; } return n;`);
// Lässt Zug i sofort einfahren und wartet, bis alle Pendler ausgestiegen sind.
const arrive = async (i) => {
  const n = await g(`const t = s.trains[${i}]; s.trains.forEach((x, k) => { if (k < ${i} && x.state === 0) x.state = 2; }); t.at = 0; return t.n;`);
  await p.waitForTimeout(1200 + n * 1200);
  return n;
};

// 1. Ohne Feinkost-Sterne ist der Bahnhofsmarkt zu. Mit ihnen wird er auf der Karte eröffnet und betreten.
await seed(v3({ mode: 'feinkost', stars: 12, seen: 6, stadt: 500000, miles: done.slice(0, 5), shops: { hof: full, dorf: full, markt: full, bio: full, gross: full } }));
await click(T.map, 'Menu'); await onMap();
check(await p.evaluate(`${M}.src.market('bahnhof').state`) === 'gesperrt', 'ohne Feinkost-Sterne gesperrt');
// Seit 0.34 ist ein Markt ein Bauprojekt: Das Ziel des Viertels davor muss erfüllt sein, und seine Teile müssen am Bauplan liegen.
const siteReady = (n, id, k = 3) => ({ goals: Array.from({ length: 7 }, (_, i) => i < n), feste: [], rankMin: 0, shipped: [], plans: ['markt_' + id], progress: { ['markt_' + id]: Array(k).fill(1) } });
await seed(v3({ mode: 'feinkost', stars: 30, seen: 15, day: 16, stadt: 400000, miles: done, shops: { hof: full, dorf: full, markt: full, bio: full, gross: full } }));
await click(T.map, 'Menu'); await onMap();
check(await p.evaluate(`${M}.src.market('bahnhof').state`) === 'gesperrt', 'mit Feinkost-Sternen, aber ohne Viertel-Ziel gesperrt', await p.evaluate(`JSON.stringify(window.__save().city.goals)`));
await seed(v3({ mode: 'feinkost', stars: 30, seen: 15, day: 16, stadt: 400000, miles: done, shops: { hof: full, dorf: full, markt: full, bio: full, gross: full }, city: siteReady(6, 'bahnhof') }));
await click(T.map, 'Menu'); await onMap();
check(await p.evaluate(`${M}.src.market('bahnhof').state`) === 'bereit', 'mit Feinkost-Sternen und Viertel-Ziel bereit');
await tapHit('stop', 'bahnhof'); await shot('karte_bahn');
await click(T.open, 'Map'); await p.waitForTimeout(300); await onMap(); await ansehen();
let s = await sv();
check(!!s.shops.bahnhof && s.stadt === 200000, 'eröffnet für 200000', `stadt ${s.stadt}`);
await click(T.enter, 'Map'); await inShop(); await shot('besuch');
await click(T.shift, 'Shop'); await p.waitForTimeout(900);
s = await sv();
check(s.mode === 'bahnhof' && (await active()).includes('Game'), 'Schicht im Bahnhofsmarkt', `${s.mode} ${await active()}`);
const t1 = await begin('d1');
console.log('tafel tag 1:', t1);
check(t1.some(x => /Zug|train|tren|поезд/i.test(x)), 'Tafel erklärt die Züge');
const shelves = await g(`return s.shelves.map(x => x.product.id + '/' + x.product.market);`);
check(shelves.length > 0 && shelves.every(x => x.endsWith('/bahnhof')), 'Regale nur mit Bahnhofs-Ware', shelves.join(' '));
const p1 = await plan();
console.log('fahrplan stufe 1:', p1);
check(p1 === '9.5:3:0 12:3:0 15:3:0', 'drei Züge mit je drei Pendlern', p1);
check(/9:30/.test(await chip()) && /×3/.test(await chip()), 'Fahrplan im Fenster', await chip());
await shot('fahrplan');

// 2. Ein Zug fährt ein: drei Pendler nacheinander, der Zug steht am Gleis. Stufe 1: noch kein Bonus.
await quiet();
await arrive(0);
const w1 = await pendler();
console.log('pendler:', w1);
check((w1.match(/zug0/g) || []).length === 3, 'drei Pendler aus dem ersten Zug', w1);
check(await g(`return !!s.trainImg && s.trains[0].state === 1;`), 'Zug steht im Fenster');
check(/Zug ist da|train is in|un tren|поезд/i.test(await chip()), 'Fenster meldet den Zug', await chip());
await shot('zug_da');
await supply();
const n1 = await serveAll();
await p.waitForTimeout(400);
const st1 = await g(`return s.stats.caught + '/' + s.stats.trainTotal + ' bonus ' + s.stats.trainBonus;`);
check(n1 === 3 && st1.startsWith('1/3 bonus 0'), 'alle bedient, auf Stufe 1 ohne Bonus', `${n1} ${st1}`);
await p.waitForTimeout(2600);
check(await g(`return s.trains[0].state === 2 && !s.trainImg;`), 'Zug fährt weiter', await plan());
check(/12:00/.test(await chip()), 'Fenster zeigt den nächsten Zug', await chip());
await shot('zug_weg');
await finish(6, 0); await shot('bon1');
const bon1 = await p.evaluate(() => { const st = window.__game.scene.getScene('Shop').stats; return `${st.caught}/${st.trainTotal}/${st.trainBonus}`; });
check(bon1 === '1/3/0', 'Bon zählt die Züge', bon1);

// 3. Stufe 2: Alle erwischt bringt die Hälfte obendrauf. Wer einen Pendler gehen lässt, verliert den Bonus, aber kein Herz.
// Das Tagesereignis wird sonst gewürfelt. Mit „Lieferverzug“ (seit 0.31) schafft dieser einfache Testspieler die Welle nicht:
// Dann scheitert „Alle erwischt“, etwa jeder vierte Lauf. Deshalb liegt das Ereignis hier fest (EVENT2= für ein anderes).
await seed(bahn({ stars: 2, seen: 1, day: 2, upgrades: { regal: 1 }, eventDay: 2, eventId: process.env.EVENT2 || 'markt' }));
await start();
console.log('tafel stufe 2:', await begin('d2'));
await quiet();
await arrive(0);
await supply();
const e0 = await g(`return s.stats.earned;`);
const pays = await g(`return s.orders.filter(o => o && o.kind === 'pendler').reduce((a, o) => a + o.pay, 0);`);
await serveAll(); await p.waitForTimeout(500);
const e1 = await g(`return s.stats.earned;`);
const bonus = await g(`return s.stats.trainBonus;`);
console.log('welle', pays, 'verdient', e1 - e0, 'bonus', bonus);
check(bonus === Math.round(pays * 0.5) && e1 - e0 >= pays + bonus, 'Alle erwischt: halber Bonus', `karten ${pays}, bonus ${bonus}, verdient ${e1 - e0}`);
await shot('alle_erwischt');
await p.waitForTimeout(2600);
const h0 = await g(`return s.hearts;`);
await quiet();
await arrive(1);
await g(`const o = s.orders.find(o => o && o.kind === 'pendler'); o.patience = 0.01;`);
await p.waitForTimeout(800);
await supply(); await serveAll(); await p.waitForTimeout(500);
const st2 = await g(`return s.stats.caught + ' bonus ' + s.stats.trainBonus + ' missed ' + s.stats.missed + ' herzen ' + s.hearts;`);
check(st2 === `1 bonus ${bonus} missed 1 herzen ${h0}`, 'ein Pendler weg: kein Bonus, kein Herz', st2);
await finish(6, 1);

// 4. Stufe 3: Der letzte Zug ist ein Express mit zwei Fahrgästen mehr, die das Doppelte zahlen.
await seed(bahn({ stars: 4, seen: 2, day: 3, upgrades: { regal: 1 } }));
await start();
console.log('tafel stufe 3:', await begin('d3'));
const p3 = await plan();
console.log('fahrplan stufe 3:', p3);
check(p3 === '9.5:3:0 12:3:0 15:5:X:0', 'letzter Zug ist der Express', p3);
await quiet();
await g(`s.trains[0].state = 2; s.trains[1].state = 2; s.drawTrainChip();`);
check(/Express|Exprés|Экспресс/.test(await chip()), 'Fenster kündigt den Express an', await chip());
await shot('express_kommt');
await arrive(2);
const w3 = await pendler();
console.log('express:', w3);
// Mehr Fahrgäste als Platz an der Pinnwand: Die übrigen warten, bis eine Karte frei wird.
const wait3 = await g(`return s.trains[2].left;`);
check((w3.match(/zug2/g) || []).length + wait3 === 5 && (await g(`return s.orders.filter(o => o && o.who === 'zug2').every(o => /^(Express|Exprés|Экспресс) ×2$/.test(o.title));`)), 'fünf Express-Fahrgäste', `${w3} + ${wait3} warten`);
await shot('express_da');
// Gleiche Ware als Pendler und als Express-Fahrgast: Der Express zahlt mehr.
await g(`s.trains[2].next = 60;`);
const cmp = await g(`s.offer = null; const t = s.trains[2]; const a = s.orders.find(o => o && o.who === 'zug2'); s.closeOrder(a, 0); t.ice = false; s.spawnPendler(t); t.ice = true; const per = (o) => o.pay / o.needs.reduce((x, k) => x + k.n * k.product.price, 0); const all = s.orders.filter(o => o && o.who === 'zug2'); const plain = all.find(o => !/×2/.test(o.title)); const ex = all.find(o => /×2/.test(o.title)); const r = { normal: per(plain), express: per(ex) }; s.closeOrder(plain, 0); return r;`);
console.log('preis je taler ware:', JSON.stringify(cmp));
check(cmp.express > cmp.normal * 1.2, 'Express zahlt mehr als ein Pendler', JSON.stringify(cmp));
// Drehen, während der Zug steht: Er steht danach wieder da, die Wartenden bleiben.
const before = await pendler();
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1600);
const after = await pendler();
check(await g(`return !!s.trainImg && s.trains[2].state === 1;`), 'nach dem Drehen steht der Zug noch da');
check(before.split(' ').length === after.split(' ').length, 'Pendler bleiben beim Drehen', `${before} -> ${after}`);
await shot('gedreht');
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1600);
await finish(6, 0); await shot('bon3');

// 5. Mehr Züge auf höheren Stufen.
await seed(bahn({ stars: 6, seen: 3, day: 4 }));
await start(); await begin('');
check((await plan()).split(' ').length === 4, 'Stufe 4: vier Züge', await plan());
await finish(6, 0);
await seed(bahn({ stars: 14, seen: 7, day: 8 }));
await start(); await begin('');
const p8 = await plan();
check(p8.split(' ').length === 5 && /:X:/.test(p8.split(' ')[4]), 'Stufe 8: fünf Züge, der letzte ein Express', p8);
await finish(6, 0);

// 6. Vollausbau: Sortierer und Kasse arbeiten, zwei Züge kommen gleich.
await seed(bahn({ stars: 20, seen: 10, day: 12, taler: 60000, upgrades: { regal: 1, ...sorters, h_kasse: 3, h_molkerei: 1, h_strom: 1 } }));
await start(); await begin('');
await g(`s.trains[0].at = 2; s.trains[1].at = 14;`);
await p.waitForTimeout(25000); await shot('voll');
console.log('vollausbau:', await g(`return 'im Regal ' + s.shelves.reduce((a, x) => a + x.items.length, 0) + ', bedient ' + s.stats.served + ', kasse ' + s.stats.kasse + ', züge ' + s.trains.map(t => t.state + ':' + t.served + '/' + t.n).join(' ') + ', erwischt ' + s.stats.caught;`));
check(await g(`return s.shelves.reduce((a, x) => a + x.items.length, 0) > 0;`), 'Sortierer räumen ein');
check(await g(`return s.trains[0].state >= 1 && s.trains[0].served + s.trains[0].missed + (s.trains[0].left || 0) > 0;`), 'Züge kommen im Vollausbau');
await finish(8, 0); await shot('bon_voll');

const miss = await p.evaluate(`[...window.__i18n.missing]`); const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
check(!miss.length && !table.length && !errs.length, 'Texte und Fehler');
console.log(fails.length ? `BAHN FEHLER: ${fails.join(', ')}` : 'BAHN OK');
await b.close();
process.exit(fails.length ? 1 : 0);
