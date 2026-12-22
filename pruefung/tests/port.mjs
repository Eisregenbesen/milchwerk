import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const L = process.argv[2] || 'de';
const VW = +(process.env.VW || 720), VH = +(process.env.VH || 1280);
const tag = process.env.TAG || 'P';
const only = process.env.ONLY || '';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 700)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel');
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${L}_${n}.png` });
const seed = async (s) => { await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); }, { music: 0, sound: 0, lang: L, ...s }); await p.reload(); await p.waitForTimeout(1300); };
const S = `window.__game.scene.getScene('Game')`;
// Klickt den Knopf, dessen Text den Ausdruck enthält (in der obersten aktiven Szene).
const clickBtn = async (re, sceneKey) => {
  const pos = await p.evaluate(([re, sceneKey]) => {
    const g = window.__game; const r = new RegExp(re);
    const scenes = sceneKey ? [g.scene.getScene(sceneKey)] : g.scene.getScenes(true);
    let best = null;
    for (const sc of scenes) for (const o of sc.children.list) {
      if (o.type !== 'Container' || !o.input || !o.input.enabled) continue;
      const t = o.list.find(c => c.type === 'Text' && r.test(c.text));
      if (t && (!best || o.depth >= best.depth)) best = o;
    }
    return best ? { x: best.x, y: best.y } : null;
  }, [re, sceneKey]);
  if (!pos) { console.log('BUTTON NOT FOUND', re); return false; }
  const sc = await p.evaluate(() => { const c = window.__game.canvas.getBoundingClientRect(); return { l: c.left, t: c.top, k: c.width / window.__game.scale.width }; });
  await p.mouse.click(sc.l + pos.x * sc.k, sc.t + pos.y * sc.k); return true;
};
const pg = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const startBtn = async () => { const btn = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002); return c ? { x: c.x, y: c.y } : null; })()`); if (btn) { const q = await pg(btn); await p.mouse.click(q.x, q.y); } return !!btn; };
const size = await p.evaluate(() => [window.__game.scale.width, window.__game.scale.height]);
console.log('game size', size);

if (!only || only === 'menu') {
  await seed({}); await shot('menu0');
  await seed({ day: 14, taler: 900, upgrades: { regal: 1, glocke: 2, band: 1 }, level: 6, xp: 1900, stock: { vollmilch: [3, 5, 7], kakao: [4, 6], joghurt: [5, 106], butter: [2, 4] }, mode: 'markt', started: true, eventDay: 14, eventId: 'strom', streak: 2, sahne: 5, totalEarned: 4300, branch: 2, erfolge: ['tag1', 'sterne3', 'umzug'], tutDone: true, perks: { herz: 1 }, sahneSpent: 3, marktOpen: true });
  await shot('menu');
}
if (!only || only === 'tut') {
  await seed({});
  await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.start('Game'); }); await p.waitForTimeout(100);
  await seed({}); // frisch, damit newGame nicht nötig ist
  await clickBtn('Spiel starten|Start game|Empezar a jugar|Начать игру', 'Menu'); await p.waitForTimeout(1500); await shot('tut1');
  const st = () => p.evaluate(`(() => { const s = ${S}; const sh = s.shelves[0]; return { tut: s.tut, items: s.items.map(i => ({ x: i.x, y: i.y })), slot0: s.slotPos(sh, 0), order: s.orders.filter(Boolean).map(o => ({ x: o.box.x, y: o.box.y }))[0], trash: { x: s.trashImg.x, y: s.trashImg.y } }; })()`);
  // Auf langsamen Rechnern (GitHub) kommt die nächste Ware später als nach der festen Wartezeit: warten, bis eine da ist.
  const ware = () => p.waitForFunction(`${S}.items && ${S}.items.length > 0`, null, { timeout: 15000 });
  const drag = async (a0, c0) => { const a = await pg(a0), c = await pg(c0); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(c.x, c.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(900); };
  await ware(); let s = await st(); await drag(s.items[0], s.slot0); await shot('tut2');
  await ware(); s = await st(); await drag(s.items[0], { x: s.slot0.x - 10, y: s.slot0.y }); await p.waitForTimeout(500); s = await st(); await shot('tut4');
  { const q = await pg(s.order); await p.mouse.click(q.x, q.y); } await p.waitForTimeout(1400); await shot('tut5');
  await ware(); s = await st(); await drag(s.items[0], s.trash); await shot('tut6');
  console.log('tut step at end', (await st()).tut);
}
if (!only || only === 'game') {
  await seed({ day: 14, taler: 900, upgrades: { regal: 1, glocke: 2, band: 1 }, level: 6, xp: 1900, stock: { vollmilch: [3, 5, 7], kakao: [4, 6], joghurt: [5, 106], butter: [2, 4] }, mode: 'markt', started: true, eventDay: 14, eventId: 'strom', streak: 2, sahne: 5, totalEarned: 4300, branch: 2, erfolge: ['tag1', 'sterne3', 'umzug'], tutDone: true, perks: { herz: 1 }, sahneSpent: 3, marktOpen: true });
  await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.start('Game'); }); await p.waitForTimeout(1000); await shot('start');
  await startBtn(); await p.waitForTimeout(13000); await shot('game');
  await p.evaluate(`${S}.gainXp(0)`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(500); await shot('pause');
  await clickBtn('.', 'Game'); await p.waitForTimeout(400);
  await p.evaluate(`(() => { const s = ${S}; s.stats.inspect = 1; s.stats.pfand = 4; s.stats.made = 2; s.stats.homemadeSold = 1; s.timeLeft = 0.2; })()`);
  await p.waitForTimeout(2600); await shot('shop');
}
if (!only || only === 'panels') {
  await seed({ day: 15, taler: 900, upgrades: { regal: 1, glocke: 2 }, level: 3, xp: 700, stock: {}, mode: 'markt', started: true, sahne: 5, totalEarned: 4300, branch: 1, erfolge: ['tag1', 'sterne3', 'umzug'], tutDone: true, perks: { herz: 1 }, sahneSpent: 3, marktOpen: true });
  await p.evaluate(() => { const m = window.__game.scene.getScene('Menu'); }); 
  await clickBtn(L === 'de' ? '^Einstellungen' : L === 'en' ? '^Settings' : L === 'es' ? '^Ajustes' : '^Настройки', 'Menu'); await p.waitForTimeout(500); await shot('settings');
  await p.reload(); await p.waitForTimeout(1200);
  await clickBtn('\\d+/75', 'Menu'); await p.waitForTimeout(500); await shot('erfolge');
  await p.reload(); await p.waitForTimeout(1200);
  await clickBtn(L === 'de' ? '^Spielstand' : L === 'en' ? '^Save slot' : L === 'es' ? '^Partida' : '^Сохранение', 'Menu'); await p.waitForTimeout(500); await shot('slots');
  await p.reload(); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.start('Sahne'); }); await p.waitForTimeout(900); await shot('sahne');
  await p.evaluate(() => { window.__game.scene.getScene('Sahne').scene.start('Game'); }); await p.waitForTimeout(900);
  await startBtn(); await p.waitForTimeout(800);
  await p.evaluate(`(() => { const s = ${S}; s.stats.served = 9; s.stats.bonusSales = 9; s.timeLeft = 0.2; })()`);
  await p.waitForTimeout(4200); await shot('ending');
}
console.log('missing', await p.evaluate(`[...window.__i18n.missing]`));
await b.close();
console.log('errors', errs);
