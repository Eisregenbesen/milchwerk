import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => {
  window.__pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), connected: true, id: 'Mock', index: 0, mapping: 'standard', timestamp: 0 };
  window.__padOn = false;
  navigator.getGamepads = () => [window.__padOn ? window.__pad : null];
  // Steuert den Stick, bis der Zeiger am Ziel ist.
  window.__steer = (tx, ty) => new Promise((res) => {
    const t0 = performance.now();
    const step = () => {
      const mp = window.__game.input.mousePointer;
      const dx = tx - mp.x, dy = ty - mp.y, d = Math.hypot(dx, dy);
      if (d < 5 || performance.now() - t0 > 6000) { window.__pad.axes[0] = 0; window.__pad.axes[1] = 0; return res(d); }
      const m = d > 160 ? 1 : d > 40 ? 0.6 : 0.36;
      window.__pad.axes[0] = dx / d * m; window.__pad.axes[1] = dy / d * m;
      requestAnimationFrame(step);
    };
    step();
  });
});
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 8).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel');
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ lang: 'de', music: 0, sound: 0, tutDone: true, pad: Number(new URLSearchParams(location.search).get('pad') || 5) })); Storage.prototype.setItem = () => {}; });
await p.reload(); await p.waitForTimeout(1500);
await p.screenshot({ path: '/tmp/t/c_menu.png' });
const ptr = () => p.evaluate(`(() => { const m = window.__game.input.mousePointer; const c = window.__game.scene.getScene('Cursor').img; return { x: Math.round(m.x), y: Math.round(m.y), cur: c.visible, cx: Math.round(c.x), cy: Math.round(c.y), css: window.__game.canvas.style.cursor }; })()`);
const press = async (i, ms = 120) => { await p.evaluate((i) => { window.__pad.buttons[i].pressed = true; }, i); await p.waitForTimeout(ms); await p.evaluate((i) => { window.__pad.buttons[i].pressed = false; }, i); await p.waitForTimeout(80); };
const active = () => p.evaluate(`window.__game.scene.getScenes(true).map(s => s.scene.key)`);
console.log('before pad', await ptr());
// Tempo messen: 0,5 s voller Ausschlag nach rechts
// Der Browser meldet einen Controller nach dem ersten Tastendruck, erst dann fragt das Spiel ihn ab (seit 0.99.14).
await p.evaluate(() => { window.__padOn = true; window.dispatchEvent(new Event('gamepadconnected')); });
await p.waitForTimeout(200);
const a0 = await ptr();
for (const lvl of [1, 5, 10]) {
  await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('milchwerk-save-v2')); }, lvl);
}
await p.evaluate(() => { window.__pad.axes[0] = 1; }); await p.waitForTimeout(500); await p.evaluate(() => { window.__pad.axes[0] = 0; });
await p.waitForTimeout(100);
const a1 = await ptr();
console.log('speed test', a0, a1, 'px in 0.5 s:', a1.x - a0.x);
// Zum Hofladen-Knopf steuern und A drücken
console.log('steer rest', await p.evaluate(() => window.__steer(425, 552)), await ptr());
await p.screenshot({ path: '/tmp/t/c_hover.png' });
await press(0); await p.waitForTimeout(900);
console.log('after A on Hofladen ->', await active());
const S = `window.__game.scene.getScene('Game')`;
const btn = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return { x: c.x, y: c.y }; })()`);
await p.evaluate(([x, y]) => window.__steer(x, y), [btn.x, btn.y]);
await press(0); await p.waitForTimeout(1500);
console.log('running', await p.evaluate(`${S}.running`));
// Ware mit dem Controller ins Regal ziehen
let placed = 0;
for (let k = 0; k < 4; k++) {
  const info = await p.evaluate(`(() => { const s = ${S}; const top = (i) => !s.items.some(j => j !== i && j.depth >= i.depth && Math.abs(j.x - i.x) < 34 && Math.abs(j.y - i.y) < 42);
    const it = s.items.filter(i => i.st === 'pile' && !i.sour && top(i)).sort((a, b) => a.life - b.life)[0]; if (!it) return null;
    const sh = s.stockOf(it.product); let at = sh.items.findIndex(x => !x.sour && x.life > it.life); if (at < 0) at = sh.items.length; const sl = s.slotPos(sh, at);
    return { it: { x: it.x, y: it.y }, sl, sorted: s.stats.sorted }; })()`);
  if (!info) { await p.waitForTimeout(800); continue; }
  await p.evaluate(([x, y]) => window.__steer(x, y), [info.it.x, info.it.y]);
  await p.evaluate(() => { window.__pad.buttons[0].pressed = true; }); await p.waitForTimeout(120);
  await p.evaluate(([x, y]) => window.__steer(x, y), [info.sl.x, info.sl.y]);
  if (k === 0) await p.screenshot({ path: '/tmp/t/c_drag.png' });
  await p.evaluate(() => { window.__pad.buttons[0].pressed = false; }); await p.waitForTimeout(350);
  const now = await p.evaluate(`${S}.stats.sorted`);
  if (now > info.sorted) placed++;
}
console.log('placed with pad', placed, 'of 4');
// B pausiert
await press(1); await p.waitForTimeout(500);
console.log('paused after B', await p.evaluate(`${S}.paused`));
await p.screenshot({ path: '/tmp/t/c_pause.png' });
// Echte Maus übernimmt wieder
await p.mouse.move(300, 300); await p.mouse.move(320, 310); await p.waitForTimeout(200);
console.log('after real mouse', await ptr());
console.log('errors', errs);
await b.close();
