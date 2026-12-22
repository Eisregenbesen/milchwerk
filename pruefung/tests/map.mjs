import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
// Rundgang über die Karte mit Bildern: node tests/map.mjs <de|en|es|ru>. VW/VH ändern die Fenstergröße, DEMO wählt die Beispielwerte.
// Vorher bauen: npx tsc && npx vite build -c vite.map.config.ts
const L = process.argv[2] || 'de';
const VW = +(process.env.VW || 720), VH = +(process.env.VH || 1280);
const DEMO = process.env.DEMO || '1';
const tag = process.env.TAG || (VW > VH ? 'L' : 'P');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 700)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const url = 'file:///home/user/milchwerk/dist-map/map.html?demo=' + DEMO;
await p.goto(url);
await p.evaluate((L) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: L, started: true, day: 9, mode: 'markt', tutDone: true, sahne: 5, sahneSpent: 3, perks: { herz: 1 }, marktOpen: true })); Storage.prototype.setItem = () => {}; }, L);
await p.reload(); await p.waitForTimeout(1500);
const shot = (n) => p.screenshot({ path: `/tmp/t/map_${tag}_${L}_${DEMO}_${n}.png` });
const M = `window.__game.scene.getScene('Map')`;
const toScreen = async (x, y) => { const c = await p.evaluate(() => { const c = window.__game.canvas.getBoundingClientRect(); return { l: c.left, t: c.top, k: c.width / window.__game.scale.width }; }); return [c.l + x * c.k, c.t + y * c.k]; };
const click = async (x, y) => { const [sx, sy] = await toScreen(x, y); await p.mouse.click(sx, sy); };
// Tippt auf einen Halt (Markt oder Milchwerk) oder seine Münzblase.
const tapHit = async (kind, id) => {
  const pos = await p.evaluate(`(() => { const s = ${M}; const h = s.hits.find(h => h.kind === '${kind}' && h.id === '${id}'); if (!h) return null; s.card || s.scrollTo(s.scale.height * 0.5 - (h.y + h.h / 2)); return { x: h.x + h.w / 2, y: h.y + h.h / 2 + s.world.y }; })()`);
  if (!pos) { console.log('HIT NOT FOUND', kind, id); return false; }
  await click(pos.x, pos.y); return true;
};
const clickBtn = async (re) => {
  const pos = await p.evaluate(([re]) => {
    const r = new RegExp(re); const s = window.__game.scene.getScene('Map'); let found = null;
    const walk = (o, ox, oy) => { if (o.type === 'Container') { if (o.input && o.input.enabled && o.list.some(c => c.type === 'Text' && r.test(c.text))) found = { x: ox + o.x, y: oy + o.y }; o.list.forEach(c => walk(c, ox + o.x, oy + o.y)); } };
    s.children.list.forEach(o => walk(o, 0, 0)); return found;
  }, [re]);
  if (!pos) { console.log('BUTTON NOT FOUND', re); return false; }
  await click(pos.x, pos.y); return true;
};
const size = await p.evaluate(() => [window.__game.scale.width, window.__game.scale.height]);
console.log('game size', size);
await shot('0menu');
// Mini-Map im Hauptmenü antippen
const mm = await p.evaluate(() => { const s = window.__game.scene.getScene('Menu'); const c = s.children.list.filter(o => o.type === 'Container' && o.list.some(x => x.texture && x.texture.key === 'map_pin'))[0]; return c ? { x: c.x, y: c.y } : null; });
if (!mm) console.log('MINIMAP NOT FOUND'); else await click(mm.x, mm.y);
await p.waitForTimeout(700);
console.log('active', await p.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key)));
await shot('1map');
// ganz nach unten und ganz nach oben
await p.evaluate(`${M}.scrollTo(-99999)`); await p.waitForTimeout(150); await shot('2bottom');
await p.evaluate(`${M}.scrollTo(99999)`); await p.waitForTimeout(150); await shot('3top');
for (const y of [0.25, 0.5, 0.75]) { await p.evaluate(`(() => { const s = ${M}; s.scrollTo(s.scale.height - s.g.worldH * ${y} - 300); })()`); await p.waitForTimeout(120); await shot('4mid' + y); }
// Karten der Märkte
for (const id of ['hof', 'dorf', 'markt', 'bio', 'werk']) {
  await tapHit('stop', id); await p.waitForTimeout(550); await shot('5card_' + id);
  await p.evaluate(`${M}.closeCard()`); await p.waitForTimeout(100);
}
// Kasse über die Münzblase abholen
const before = await p.evaluate(`${M}.src.stadtkasse()`);
await tapHit('bubble', 'hof'); await p.waitForTimeout(350); await shot('6rain');
await p.waitForTimeout(1800);
const after = await p.evaluate(`${M}.src.stadtkasse()`);
console.log('kasse', before, '->', after, 'shown', await p.evaluate(`${M}.kasseText.text`));
await shot('7after');
// Kasse über die Karte abholen
await tapHit('stop', 'dorf'); await p.waitForTimeout(500);
await clickBtn('abholen|Collect|Recoger|Забрать'); await p.waitForTimeout(2200);
console.log('kasse nach Dorfladen', await p.evaluate(`${M}.src.stadtkasse()`));
await shot('8card_empty');
if (DEMO === '2') {
  await p.evaluate(`${M}.closeCard()`);
  await tapHit('stop', 'bio'); await p.waitForTimeout(500); await shot('9ready');
  await clickBtn('Eröffnen|Open for|Abrir por|Открыть'); await p.waitForTimeout(500); await shot('9opened');
  await p.evaluate(`${M}.closeCard()`);
}
// In den Hofladen fahren
await p.evaluate(`${M}.closeCard()`);
await tapHit('stop', 'hof'); await p.waitForTimeout(500);
await clickBtn('Betreten|Enter|Entrar|Войти'); await p.waitForTimeout(700); await shot('10drive');
await p.waitForTimeout(2800);
console.log('current', await p.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key)));
await shot('11menu_after');
// Drehen auf der Karte
await p.goto(url + '&start=map'); await p.waitForTimeout(1500);
await tapHit('stop', 'hof'); await p.waitForTimeout(500);
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(900); await shot('12turned');
console.log('turned size', await p.evaluate(() => [window.__game.scale.width, window.__game.scale.height]), 'card', await p.evaluate(`${M}.card && ${M}.card.id`));
console.log('missing', await p.evaluate(() => [...window.__i18n.missing]));
console.log('errors', errs.length, errs.slice(0, 5));
await b.close();
