import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 700)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel');
const ls = () => p.evaluate(`(() => { const o = {}; for (const k of Object.keys(localStorage)) { try { const j = JSON.parse(localStorage.getItem(k)); o[k] = typeof j === 'object' ? { started: j.started, mode: j.mode, day: j.day, taler: j.taler, sahne: j.sahne, erf: j.erfolge && j.erfolge.length, lang: j.lang, music: j.music, pad: j.pad } : j; } catch { o[k] = localStorage.getItem(k); } } return o; })()`);
const lang = process.argv[2] || 'de';
// Alter Spielstand (ohne Slots) liegt in Platz 1
await p.evaluate((lang) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ day: 7, taler: 432, upgrades: { regal: 1 }, stock: {}, mode: 'hof', started: true, music: 0, sound: 0, erfolge: ['tag1', 'sterne3'], tutDone: true, sahne: 0, lang })); Storage.prototype.setItem = () => {}; }, lang);
await p.reload(); await bereit(p, 1500);
const top = 360 - (196 + 3 * 92) / 2;
const rowY = (n) => top + 106 + (n - 1) * 92 + 40;
await p.mouse.click(1280 - 490, 40); await p.waitForTimeout(500);
await p.screenshot({ path: `/tmp/t/sl_${lang}_1.png` });
// Platz 2: Neu
await p.mouse.click(640 + 160, rowY(2)); await p.waitForTimeout(700);
console.log('after switch to 2', await ls());
await p.screenshot({ path: `/tmp/t/sl_${lang}_2menu.png` });
// Einstellung ändern (Musik Stufe 3) in Platz 2 -> soll global gelten
await p.mouse.click(1280 - 110, 40); await p.waitForTimeout(400);
const sTop = 360 - 574 / 2;
await p.screenshot({ path: `/tmp/t/sl_${lang}_settings.png` });
await p.mouse.click(640 - 120 + 3 * 34, sTop + 104); await p.waitForTimeout(200);
await p.mouse.click(640 - 120 + 8 * 34, sTop + 278); await p.waitForTimeout(200);
await p.mouse.click(640, sTop + 574 - 48); await p.waitForTimeout(400);
// Neues Spiel im Hofladen in Platz 2
await p.mouse.click(425, 552); await p.waitForTimeout(900);
console.log('slot 2 started', await p.evaluate(`window.__game.scene.getScenes(true).map(s => s.scene.key)`));
await p.evaluate(`window.__game.scene.getScene('Game').scene.start('Menu')`); await p.waitForTimeout(800);
// zurück zu Platz 1
await p.mouse.click(1280 - 490, 40); await p.waitForTimeout(500);
await p.screenshot({ path: `/tmp/t/sl_${lang}_3.png` });
await p.mouse.click(640 + 160, rowY(1)); await p.waitForTimeout(700);
console.log('back on 1', await ls());
await p.screenshot({ path: `/tmp/t/sl_${lang}_4menu.png` });
// Platz 2 löschen (nicht aktiv): zwei Klicks
await p.mouse.click(1280 - 490, 40); await p.waitForTimeout(500);
await p.mouse.click(640 + 290, rowY(2)); await p.waitForTimeout(300);
await p.screenshot({ path: `/tmp/t/sl_${lang}_5.png` });
await p.mouse.click(640 + 290, rowY(2)); await p.waitForTimeout(600);
console.log('after delete 2', await ls());
await p.screenshot({ path: `/tmp/t/sl_${lang}_6.png` });
// Aktiven Platz 1 löschen
await p.mouse.click(640 + 290, rowY(1)); await p.waitForTimeout(300);
await p.mouse.click(640 + 290, rowY(1)); await p.waitForTimeout(700);
console.log('after delete 1 (active)', await ls());
await p.screenshot({ path: `/tmp/t/sl_${lang}_7menu.png` });
await p.reload(); await bereit(p, 1200);
console.log('after reload', await ls());
console.log('missing', await p.evaluate(`[...window.__i18n.missing]`), 'errors', errs);
await b.close();
