import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 393, height: 852 } });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
let ok = true;
try { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34, left: 0, right: 0 } }); } catch (e) { ok = false; console.log('no override:', String(e).slice(0, 120)); }
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel'); await bereit(p, 1500);
console.log('override', ok, await p.evaluate(() => { const el = document.getElementById('game'); const r = el.getBoundingClientRect(); const c = window.__game.canvas.getBoundingClientRect(); return { game: [r.left, r.top, r.width, r.height], canvas: [c.left, c.top, c.width, c.height].map(Math.round), size: [window.__game.scale.width, window.__game.scale.height], inner: [innerWidth, innerHeight] }; }));
await p.evaluate(() => { localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: 'de', day: 6, taler: 300, mode: 'hof', started: true, tutDone: true, level: 3, xp: 700 })); }); await p.reload(); await bereit(p, 1300);
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(1000);
console.log(await p.evaluate(() => { const c = window.__game.canvas.getBoundingClientRect(); return { canvas: [c.left, c.top, c.width, c.height].map(Math.round), size: [window.__game.scale.width, window.__game.scale.height] }; }));
await p.screenshot({ path: '/tmp/t/safe.png' });
await b.close();
