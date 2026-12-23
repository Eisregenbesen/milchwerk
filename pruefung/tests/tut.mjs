import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit as szeneDa } from './_laden.mjs';
// node tut.mjs <hof|markt> [untidy]
const [mode, untidy] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel');
await p.evaluate(() => localStorage.clear());
await p.reload(); await szeneDa(p, 900);
await p.screenshot({ path: `/tmp/t/t_menu.png` });
await p.mouse.click(mode === 'markt' ? 640 + 215 : 640 - 215, 552); await p.waitForTimeout(1200);
const S = `window.__game.scene.getScene('Game')`;
const st = () => p.evaluate(`(() => { const s = ${S}; const sh = s.shelves[0]; return { tut: s.tut, running: s.running, items: s.items.map(i => ({ x: i.x, y: i.y, life: i.life, sour: i.sour })), shelf: sh.items.map(i => ({ x: i.x, y: i.y, life: i.life })), slot0: s.slotPos(sh, 0), slot1: s.slotPos(sh, 1), text: s.tutText && s.tutText.text, taler: s.stats.earned, time: s.timeLeft }; })()`);
const drag = async (a, c) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + c.x) / 2, (a.y + c.y) / 2, { steps: 6 }); await p.mouse.move(c.x, c.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(900); };
// Wie schnell der nächste Schritt kommt, hängt vom Rechner ab: warten, bis Schritt n erreicht ist und die Ware ruhig liegt
// (sie fliegt vom Fenster herein), statt auf eine feste Zeit. Kommt der Schritt nicht, ist das ein Fehler.
const bereit = async (n, mitWare = true) => {
  for (let k = 0, alt = null; k < 75; k++, await p.waitForTimeout(200)) {
    const q = await st(), i = q.items[0];
    const ruhig = i && alt && Math.abs(i.x - alt.x) < 0.5 && Math.abs(i.y - alt.y) < 0.5;
    if (q.tut >= n && (!mitWare || (ruhig && (n !== 5 || i.sour)))) return;
    alt = i;
  }
  console.log('FEHLER Schritt', n, 'kommt nicht');
};
await bereit(1);
let s = await st(); console.log(1, s.tut, s.text.slice(0, 40)); await p.screenshot({ path: `/tmp/t/t_${mode}_1.png` });
await drag(s.items[0], s.slot0); await bereit(2);
s = await st(); console.log(2, s.tut, s.text.slice(0, 40)); await p.screenshot({ path: `/tmp/t/t_${mode}_2.png` });
// versuchen, die gute Milch wegzuwerfen
if (untidy) {
  await drag(s.items[0], s.slot1); s = await st(); console.log('3?', s.tut, s.text.slice(0, 40), s.shelf.map(i => i.life)); await p.screenshot({ path: `/tmp/t/t_${mode}_3.png` });
  const old = s.shelf.find(i => i.life === 3);
  await drag(old, { x: 77, y: 640 }); s = await st(); console.log('trash blocked', s.tut, s.shelf.map(i => i.life));
  const old2 = s.shelf.find(i => i.life === 3);
  await drag(old2, { x: s.slot0.x - 10, y: s.slot0.y });
} else await drag(s.items[0], { x: s.slot0.x - 10, y: s.slot0.y });
await bereit(4, false);
s = await st(); console.log(4, s.tut, s.text.slice(0, 40), s.shelf.map(i => i.life)); await p.waitForTimeout(600); await p.screenshot({ path: `/tmp/t/t_${mode}_4.png` });
await p.mouse.click(580 + 108, 66 + 75); await p.waitForTimeout(1400); await bereit(5);
s = await st(); console.log(5, s.tut, s.text.slice(0, 40), s.items, 'earned', s.taler); await p.screenshot({ path: `/tmp/t/t_${mode}_5.png` });
await drag(s.items[0], { x: 77, y: 640 }); await bereit(6, false);
s = await st(); console.log(6, s.tut, s.text.slice(0, 40), 'time', s.time); await p.screenshot({ path: `/tmp/t/t_${mode}_6.png` });
// Seit 0.53 steht der Knopf in Jackis Blase, auf ihrer letzten Seite: erst weiterblättern, dann tippen.
for (let k = 0; k < 30; k++) {
  const bb = await p.evaluate(`(() => { const b = window.__story.bubbles()[0]; return { tut: ${S}.tut, at: b && b.buttonAt(0), last: b && b.page >= b.pages.length - 1, c: b && b.center }; })()`);
  if (!bb.tut) break;
  if (bb.last && bb.at) await p.mouse.click(bb.at.x, bb.at.y);
  else if (bb.c) await p.mouse.click(bb.c.x, bb.c.y);
  await p.waitForTimeout(400);
}
await p.waitForTimeout(800);
await p.screenshot({ path: `/tmp/t/t_${mode}_7.png` });
if (mode === 'markt') { const btn = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return { x: c.x, y: c.y }; })()`); await p.mouse.click(btn.x, btn.y); }
await p.waitForTimeout(3000);
s = await st(); const done = JSON.parse(await p.evaluate(`localStorage.getItem('milchwerk-save-v2')`)).tutDone; console.log('after', s.tut, s.running, 'time', s.time, done);
if (!done || s.tut) console.log('FEHLER Der Einstieg wurde nicht zu Ende gespielt');
await p.screenshot({ path: `/tmp/t/t_${mode}_8.png` });
console.log('errors', errs);
await b.close();
