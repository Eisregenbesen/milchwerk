import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel');
const L = process.argv[2] || 'de';
const seed = (s) => laden(p, 'milchwerk-save-v2', { music: 0, sound: 0, lang: L, tutDone: true, started: true, mode: 'hof', day: 4, taler: 300, stock: { vollmilch: [3, 5, 7] }, ...s }, { ms: 1000 });
const sv = () => p.evaluate(`JSON.parse(localStorage.getItem('milchwerk-save-v2'))`);
const S = `window.__game.scene.getScene('Game')`;
const start = async () => { await p.mouse.click(640, 545); await p.waitForTimeout(900); const btn = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return { x: c.x, y: c.y }; })()`); await p.mouse.click(btn.x, btn.y); await p.waitForTimeout(600); };
// 1 alter Spielstand mit gekauften Sorten
await seed({ upgrades: { regal: 1, produkt: 4 } });
let j = await sv(); 
await start();
console.log('1 migrate produkt 4 ->', await p.evaluate(`${S}.products.map(x => x.id)`), await p.evaluate(`(() => { const j = JSON.parse(JSON.stringify(window.__game.scene.getScene('Game').stats)); return [j.xp]; })()`));
await p.evaluate(`${S}.timeLeft = 0.1`); await p.waitForTimeout(1500);
j = await sv(); console.log('1 after day', { level: j.level, xp: j.xp, upgrades: j.upgrades, newSorts: j.newSorts });
// 2 Stufenaufstieg mitten in der Schicht
await seed({ upgrades: {}, xp: 318, level: 1 });
await start();
await p.evaluate(`${S}.gainXp(3)`); await p.waitForTimeout(500);
await p.screenshot({ path: `/tmp/t/x2_${L}_levelup.png` });
await p.evaluate(`${S}.timeLeft = 0.1`); await p.waitForTimeout(2200);
await p.screenshot({ path: `/tmp/t/x2_${L}_shop.png` });
j = await sv(); console.log('2 after level-up day', { level: j.level, xp: j.xp, newSorts: j.newSorts });
// 3 Tag abbrechen gibt die XP des Tages zurück
await seed({ upgrades: {}, xp: 200, level: 1 });
await start();
await p.evaluate(`${S}.gainXp(50)`); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
for (const name of ['tag-abbrechen', 'abbruch-ja']) {
  const { x, y } = await p.evaluate(name => {
    const o = window.__game.scene.getScene('Game').children.getByName(name);
    return { x: o.x, y: o.y };
  }, name);
  await p.mouse.click(x, y); await p.waitForTimeout(450);
}
j = await sv(); console.log('3 after abort', await p.evaluate(`window.__game.scene.getScenes(true).map(s => s.scene.key)`), 'xp in memory via slot panel n/a, saved xp', j.xp);
// 4 Sahne-Ausbau "Bekannte Marke" 2: nur noch 4 Stufen, alles frei bei 960
await seed({ upgrades: {}, xp: 955, level: 3, sahne: 6, sahneSpent: 5, perks: { sorte: 2 }, erfolge: [] });
await start();
console.log('4 perk sorte 2, level 3 ->', await p.evaluate(`${S}.products.length`), 'products');
await p.screenshot({ path: `/tmp/t/x2_${L}_perk.png` });
await p.evaluate(`${S}.gainXp(10)`); await p.waitForTimeout(400);
await p.evaluate(`${S}.timeLeft = 0.1`); await p.waitForTimeout(2200);
await p.screenshot({ path: `/tmp/t/x2_${L}_max.png` });
j = await sv(); console.log('4 after', { level: j.level, xp: j.xp, newSorts: j.newSorts, erfolge: j.erfolge });
await p.mouse.click(250, 625); await p.waitForTimeout(900);
await p.screenshot({ path: `/tmp/t/x2_${L}_maxstart.png` });
console.log('missing', await p.evaluate(`[...window.__i18n.missing]`), 'errors', errs);
await b.close();
