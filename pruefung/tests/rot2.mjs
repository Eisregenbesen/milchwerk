import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const WIDE = { width: 915, height: 412 }, TALL = { width: 412, height: +(process.env.TH || 915) };
const p = await (await b.newContext({ viewport: process.env.START === 'tall' ? TALL : WIDE })).newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel');
const seedv = { music: 0, sound: 0, lang: 'de', day: 9, taler: 900, upgrades: { regal: 1, band: 0 }, level: 6, xp: 1900, stock: { vollmilch: [3, 5, 107], kakao: [2, 4], joghurt: [5, 6] }, mode: 'markt', started: true, sahne: 2, totalEarned: 2300, branch: 1, erfolge: ['tag1'], tutDone: true, eventDay: 9, eventId: 'strom', marktOpen: true, ...(JSON.parse(process.env.EXTRA || '{}')) };
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, seedv); await p.reload(); await bereit(p, 1300);
const S = `window.__game.scene.getScene('Game')`;
const state = () => p.evaluate(`(() => { const g = window.__game; const s = ${S}; const sv = JSON.parse(localStorage.getItem('milchwerk-save-v2') || '{}');
  return { size: [g.scale.width, g.scale.height], scenes: g.scene.getScenes(true).map(x => x.scene.key), running: s.running, paused: s.paused, time: +s.timeLeft.toFixed(1), hour: s.hour,
    pile: s.items.map(i => i.product.id + ':' + i.life + (i.sour ? 's' : '') + (i.homemade ? 'h' : '') + '/' + i.st).sort().join(' '),
    shelf: s.shelves.map(sh => sh.product.id + '=' + sh.items.map(i => i.life + (i.sour ? 's' : '') + (i.homemade ? 'h' : '')).join(',')).join(' '),
    orders: s.orders.map(o => o ? o.kind + ':' + o.needs.map(n => n.product.id + 'x' + n.n).join('+') + ':' + o.pay + ':' + o.patience.toFixed(0) : '-').join(' | '),
    empties: s.empties.length, crate: s.crateCount, hearts: s.hearts, combo: s.combo, stats: JSON.stringify(s.stats), stations: s.stations.map(t => t.def.id + ':' + t.left.toFixed(0)).join(' '),
    outage: [s.outageAt, +s.outageLeft.toFixed(0)], inspect: [s.inspectAt, +s.inspectLeft.toFixed(0), !!s.inspectBox], zone: null, tut: s.tut, startOpen: s.startOpen,
    inZone: s.items.concat(s.empties).every(i => i.restX >= 0 && i.restY >= 0) }; })()`);
const show = (t, s) => console.log(`--- ${t}\n`, JSON.stringify({ ...s, stats: undefined }), '\n stats', s.stats);
const pt = (x, y) => p.evaluate(([x, y]) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + x * k, y: r.top + y * k }; }, [x, y]);
const rot = async (tall) => { await p.setViewportSize(tall ? TALL : WIDE); await p.waitForTimeout(900); };
const shot = (n) => p.screenshot({ path: `/tmp/t/R2_${n}.png` });
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
console.log('start panel', (await state()).startOpen, (await state()).size);
await rot(process.env.START !== 'tall'); console.log('start panel after turn', (await state()).startOpen, (await state()).size); await rot(process.env.START === 'tall');
const sb = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return { x: c.x, y: c.y }; })()`);
let q = await pt(sb.x, sb.y); await p.mouse.click(q.x, q.y); await p.waitForTimeout(9000);
// eine Ware einräumen, eine Maschine starten wenn möglich
await p.evaluate(`(() => { const s = ${S}; s.inspectAt = 90 - s.timeLeft + 2; })()`); await p.waitForTimeout(2600);
const before = await state(); show('before turn', before); await shot('a_before');
await rot(process.env.START !== 'tall');
const after = await state(); show('after turn', after); await shot('b_after');
const strip = (s) => s.replace(/\/\w+/g, '');
console.log('CHECK pile same', strip(before.pile) === strip(after.pile), '| shelf same', before.shelf === after.shelf, '| orders', before.orders.replace(/:\d+( |$)/g, ' ') === after.orders.replace(/:\d+( |$)/g, ' '), '| time', before.time, after.time, '| running', after.running, '| inspect', before.inspect, after.inspect, '| hearts', before.hearts, after.hearts);
// Ware ziehen im neuen Format
const it = await p.evaluate(`(() => { const s = ${S}; const i = s.items.find(i => i.st === 'pile' && !i.sour && s.stockOf(i.product).items.length < s.stockOf(i.product).cap); if (!i) return null; const sh = s.stockOf(i.product); const sl = s.slotPos(sh, sh.items.length); return { a: [i.x, i.y], c: [sl.x, sl.y], sorted: s.stats.sorted }; })()`);
if (it) { const a = await pt(...it.a), c = await pt(...it.c); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(c.x, c.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500); console.log('CHECK drag after turn: sorted', it.sorted, '->', JSON.parse((await state()).stats).sorted); }
// Pause, drehen in der Pause
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
const talerPaused = await p.evaluate(() => JSON.parse(localStorage.getItem('milchwerk-save-v2')).taler);
const pz = await state(); await rot(process.env.START === 'tall'); const pz2 = await state(); await shot('c_paused');
console.log('CHECK paused turn', pz.paused, pz2.paused, 'running', pz2.running, 'time', pz.time, pz2.time, 'size', pz2.size, 'shelf same', pz.shelf === pz2.shelf);
// Pause schließen
const done = await p.evaluate(`(() => { const s = ${S}; let best = null; for (const o of s.children.list) { if (o.type !== 'Container' || !o.input || !o.input.enabled) continue; const t = o.list.find(c => c.type === 'Text' && /Weiterspielen/.test(c.text)); if (t) best = o; } return best ? { x: best.x, y: best.y } : null; })()`);
q = await pt(done.x, done.y); await p.mouse.click(q.x, q.y); await p.waitForTimeout(600);
const un = await state(); console.log('CHECK unpaused running', un.running, 'paused', un.paused);
// mehrmals schnell drehen
for (let k = 0; k < 4; k++) { await p.setViewportSize(k % 2 ? WIDE : TALL); await p.waitForTimeout(150); }
await p.waitForTimeout(900); const multi = await state(); console.log('CHECK after 4 quick turns', multi.size, multi.running, 'shelf same', strip(un.shelf) === strip(multi.shelf) || multi.shelf);
await p.evaluate(`${S}.timeLeft = 0.2`); await p.waitForTimeout(2600);
console.log('after day', await p.evaluate(() => [window.__game.scale.width, window.__game.scale.height, ...window.__game.scene.getScenes(true).map(x => x.scene.key)]));
// nächster Tag: kein alter Schnappschuss
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Game')); await p.waitForTimeout(900);
const next = await state(); console.log('CHECK next day fresh', next.startOpen, next.time, next.running, JSON.parse(next.stats).day);
console.log('missing', await p.evaluate(`[...window.__i18n.missing]`));
await b.close(); console.log('errors', errs);
