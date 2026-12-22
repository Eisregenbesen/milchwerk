import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const url = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
if (process.env.NOPAD) await ctx.addInitScript(() => { navigator.getGamepads = undefined; });
const p = await ctx.newPage();
await p.goto(url);
// MUSIC=1: mit Musik und Tönen (Vergleich der Rechenlast der Musik), sonst stumm wie bisher.
const MUSIC = !!process.env.MUSIC;
const SAVE = { day: 8, taler: 500, upgrades: { regal: 1, produkt: 5 }, stock: { vollmilch: [2, 4, 6], kakao: [1, 3, 105], joghurt: [3, 104, 7, 8], butter: [5, 2] }, mode: 'hof', started: true, eventDay: 8, eventId: 'hitze', regular: null, streak: 2, sahne: 0, totalEarned: 0, ...(MUSIC ? { music: 0.5, sound: 0.8 } : { muted: true }) };
await p.evaluate((s) => localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)), SAVE);
await p.reload(); await p.waitForTimeout(2500);
const menu = await p.evaluate(() => window.__game.loop.actualFps.toFixed(1));
await p.mouse.click(640, 540); await p.waitForTimeout(700);
const btn = await p.evaluate(`(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return { x: c.x, y: c.y }; })()`);
await p.mouse.click(btn.x, btn.y);
await p.waitForTimeout(6000);
console.log(process.env.URL ? 'old' : 'new', process.env.NOPAD ? 'nopad' : '', process.env.MUSIC ? 'musik' : '', 'menu fps', menu, 'game fps', await p.evaluate(() => window.__game.loop.actualFps.toFixed(1)), 'fade', await p.evaluate(() => { const c = window.__game.scene.getScene('Game').cameras.main; return [c.fadeEffect.isRunning, c.fadeEffect.alpha]; }));
await b.close();
