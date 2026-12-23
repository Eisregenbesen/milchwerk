import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel');
const base = { day: 15, taler: 900, upgrades: { regal: 1, produkt: 4, glocke: 2 }, stock: { vollmilch: [3, 5, 7], kakao: [4, 6], joghurt: [5, 6] }, mode: 'markt', started: true, eventDay: 15, eventId: 'markt', regular: null, streak: 2, sahne: 5, totalEarned: 4300, music: 0, sound: 0, branch: 1, erfolge: ['tag1', 'sterne3', 'umzug'], tutDone: true };
await p.evaluate((s) => localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)), base);
await p.reload(); await bereit(p, 900);
await p.screenshot({ path: '/tmp/t/m_menu.png' });
// „Fertig“ über seine Schrift suchen: Die Tafeln haben seit 0.60 und 0.63 andere Höhen, feste Stellen gingen daneben.
const fertig = (fx, fy) => p.evaluate(([fx, fy]) => { const s = window.__game.scene.getScene('Menu'); const t = window.__sichern.tr('Fertig'); let best = null; const walk = (o, ox, oy) => { if (o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((x) => x.type === 'Text' && x.text === t) && (!best || (o.depth ?? 0) >= best.d)) best = { x: ox + o.x, y: oy + o.y, d: o.depth ?? 0 }; if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); }; s.children.list.forEach((o) => walk(o, 0, 0)); return best ?? { x: fx, y: fy }; }, [fx, fy]);
const tippFertig = async (x, y) => { const f = await fertig(x, y); await p.mouse.click(f.x, f.y); };
await p.mouse.click(1280 - 300, 40); await p.waitForTimeout(400);
await p.screenshot({ path: '/tmp/t/m_erfolge.png' });
await tippFertig(640, 646); await p.waitForTimeout(300);
await p.mouse.click(1280 - 700, 40); await p.waitForTimeout(600);
await p.screenshot({ path: '/tmp/t/m_sahne1.png' });
await p.mouse.click(960, 134 + 41); await p.waitForTimeout(400);           // Startkapital
await p.mouse.click(960, 134 + 94 * 3 + 41); await p.waitForTimeout(400);  // Sorte
await p.mouse.click(960, 134 + 94 * 4 + 41); await p.waitForTimeout(400);  // Herz (zu teuer: 5-1-2=2 < 3)
await p.screenshot({ path: '/tmp/t/m_sahne2.png' });
console.log('after perks', await p.evaluate(`(() => { const j = JSON.parse(localStorage.getItem('milchwerk-save-v2')); return [j.taler, j.sahne, j.sahneSpent, j.perks]; })()`));
await tippFertig(1280 - 130, 668); await p.waitForTimeout(600);
await p.mouse.click(640, 545); await p.waitForTimeout(900);
await p.screenshot({ path: '/tmp/t/m_day15_start.png' });
const S = `window.__game.scene.getScene('Game')`;
const btn = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return { x: c.x, y: c.y }; })()`);
await p.mouse.click(btn.x, btn.y); await p.waitForTimeout(1500);
console.log('fächer', await p.evaluate(`${S}.shelves.map(s => s.product.id)`), 'hearts', await p.evaluate(`${S}.hearts`), 'goal', await p.evaluate(`${S}.stats.goal`));
await p.screenshot({ path: '/tmp/t/m_day15.png' });
await p.evaluate(`(() => { const s = ${S}; s.stats.served = 9; s.stats.bonusSales = 9; s.stats.bestCombo = 22; s.timeLeft = 0.2; })()`);
await p.waitForTimeout(1500);
await p.screenshot({ path: '/tmp/t/m_end1.png' });
await p.waitForTimeout(2200);
await p.screenshot({ path: '/tmp/t/m_end2.png' });
await p.mouse.click(640, 566); await p.waitForTimeout(500);
await p.screenshot({ path: '/tmp/t/m_shop.png' });
await p.mouse.click(250, 574); await p.waitForTimeout(300); await p.mouse.click(250, 574); await p.waitForTimeout(900);
await p.screenshot({ path: '/tmp/t/m_sahne3.png' });
console.log('after move', await p.evaluate(`(() => { const j = JSON.parse(localStorage.getItem('milchwerk-save-v2')); return { taler: j.taler, sahne: j.sahne, spent: j.sahneSpent, perks: j.perks, branch: j.branch, day: j.day, won: j.won, erfolge: j.erfolge }; })()`));
await tippFertig(1280 - 130, 668); await p.waitForTimeout(600);
await p.screenshot({ path: '/tmp/t/m_menu2.png' });
await p.mouse.click(640, 545); await p.waitForTimeout(900);
await p.screenshot({ path: '/tmp/t/m_f2_start.png' });
console.log('errors', errs);
await b.close();
