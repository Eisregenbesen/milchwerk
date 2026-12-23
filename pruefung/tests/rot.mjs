import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 700)); });
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel');
const seedv = { music: 0, sound: 0, lang: 'de', day: 6, taler: 900, upgrades: { regal: 1 }, level: 3, xp: 700, stock: { vollmilch: [3, 5] }, mode: 'hof', started: true, sahne: 2, totalEarned: 2300, branch: 1, erfolge: ['tag1'], tutDone: true };
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, seedv); await p.reload(); await bereit(p, 1300);
const info = () => p.evaluate(() => { const g = window.__game; const c = g.canvas.getBoundingClientRect(); return { size: [g.scale.width, g.scale.height], canvas: [Math.round(c.left), Math.round(c.top), Math.round(c.width), Math.round(c.height)], scenes: g.scene.getScenes(true).map(s => s.scene.key) }; });
const rot = async (port) => { await p.setViewportSize(port ? { width: 412, height: 915 } : { width: 915, height: 412 }); await p.waitForTimeout(900); };
const shot = (n) => p.screenshot({ path: `/tmp/t/R_${n}.png` });
const S = `window.__game.scene.getScene('Game')`;
console.log('menu wide', JSON.stringify(await info()));
await rot(true); console.log('menu tall', JSON.stringify(await info())); await shot('menu_tall');
await rot(false); console.log('menu wide', JSON.stringify(await info())); await shot('menu_wide');
// Sahne
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Sahne')); await p.waitForTimeout(700);
await rot(true); console.log('sahne tall', JSON.stringify(await info())); await shot('sahne_tall');
await rot(false); console.log('sahne wide', JSON.stringify(await info()));
// Game: Starttafel
await p.evaluate(() => window.__game.scene.getScene('Sahne').scene.start('Game')); await p.waitForTimeout(900);
await rot(true); console.log('start tall', JSON.stringify(await info())); await shot('start_tall');
// Schicht beginnen, hochkant
const btn = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + c.x * k, y: r.top + c.y * k }; })()`);
await p.mouse.click(btn.x, btn.y); await p.waitForTimeout(6000);
// Bei Lieferverzug kommt der Wagen erst nach 15 Sekunden (bis 0.30: 18). Für den Test, ob Ziehen nach dem Drehen geht, kommt er sofort.
if (!(await p.evaluate(`${S}.items.length`))) { await p.evaluate(`${S}.deliveryIn = 0.1`); await p.waitForTimeout(1500); }
console.log('begun', await p.evaluate(`${S}.begun`), 'items', await p.evaluate(`${S}.items.length`), 'event', await p.evaluate(`${S}.event && ${S}.event.id`));
await shot('game_tall');
await rot(false); console.log('mid-shift wide', JSON.stringify(await info())); await shot('game_rotated');
// Ziehen funktioniert weiter (Koordinaten skaliert)?
const it = await p.evaluate(`(() => { const s = ${S}; const i = s.items.find(i => i.input && i.input.enabled) ; const sh = s.shelves.find(x => x.product.id === i.product.id && !x.locked); const sl = s.slotPos(sh, sh.items ? sh.items.length : 0); const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { a: { x: r.left + i.x * k, y: r.top + i.y * k }, c: { x: r.left + sl.x * k, y: r.top + sl.y * k }, n: s.stats.placed ?? s.stats.sorted }; })()`).catch(e => ({ err: String(e) }));
console.log('drag', JSON.stringify(it));
if (it.a) { await p.mouse.move(it.a.x, it.a.y); await p.mouse.down(); await p.mouse.move(it.c.x, it.c.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(600); console.log('stats after', JSON.stringify(await p.evaluate(`${S}.stats`))); }
await p.evaluate(`${S}.timeLeft = 0.2`); await p.waitForTimeout(2600);
console.log('shop after shift', JSON.stringify(await info())); await shot('shop_wide');
await rot(true); console.log('shop tall', JSON.stringify(await info())); await shot('shop_tall');
await rot(false); console.log('shop wide', JSON.stringify(await info()));
await b.close(); console.log('errors', errs);
