// Bilder der Stadt für den Vergleich vorher/nachher: node tests/organisch.mjs <name> [demo]
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const name = process.argv[2] || 'x', DEMO = process.argv[3] || '4';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 720, height: 1280 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 800)); });
await p.goto((process.env.DIST || 'file:///home/user/milchwerk/dist-town/town.html') + '?demo=' + DEMO);
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: 'de', started: true })); Storage.prototype.setItem = () => {}; });
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 20000 });
await p.waitForTimeout(1500);
const T = `window.__game.scene.getScene('Town')`;
const want = process.env.SEASON || 'sommer';
if (process.env.STONE) await p.evaluate(() => { const sc = window.__game.scene.getScene('Town'); Object.getPrototypeOf(sc).groundWorks = () => ({ look: 0, stone: true, steg: true }); sc.scene.restart(); });
for (let d = 0; d < 60; d++) {
  const se = await p.evaluate(`${T}.season`);
  if (se === want) break;
  await p.evaluate((d) => { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(12); (window.__town.townConfig || window.__town).clock = () => t; window.__game.scene.getScene('Town').scene.restart(); }, d + 1);
  await p.waitForTimeout(400);
}
await p.waitForTimeout(1200);
const views = JSON.parse(process.env.VIEWS || '[]');
const s = await p.evaluate(`${T}.probe()`);
console.log('start', JSON.stringify(s.view));
await p.screenshot({ path: `/tmp/t/org_${name}_0.png` });
let i = 1;
for (const [x, y, z] of views) {
  await p.evaluate(`${T}.setView(${x}, ${y}, ${z})`);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `/tmp/t/org_${name}_${i++}.png` });
}
console.log('fehler', errs.length);
await b.close();
