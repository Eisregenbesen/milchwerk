// Sortierer: Spieltag ohne Eingriff und der Reiter im Laden, hochkant oder quer.
// node tests/sort.mjs <port|land> <de|en|es|ru> [stufe: full|base|mix] [hof|markt] [tag]
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const [fmt = 'port', L = 'de', kit = 'full', mode = 'hof', dayArg = '12'] = process.argv.slice(2);
const day = +dayArg;
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `S${fmt[0]}_${L}_${kit}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel');
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
// Das Spielfeld ist hochkant höher als das Fenster: Punkte im Spiel werden in Punkte der Seite umgerechnet.
const tap = async (o) => { const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o); await p.mouse.click(q.x, q.y); };
const S = `window.__game.scene.getScene('Game')`;
const kits = {
  full: Object.fromEntries(['milch', 'drinks', 'kuehl'].flatMap(g => [[`s_${g}`, 1], [`s_${g}_tempo`, 4], [`s_${g}_arm`, 2], [`s_${g}_mhd`, 3], [`s_${g}_puffer`, 3]]).concat([['s_kuehl_kuehl', 1]])),
  base: { s_milch: 1 },
  mix: { s_milch: 1, s_milch_tempo: 2, s_milch_puffer: 1, s_kuehl: 1, s_kuehl_puffer: 2, s_kuehl_kuehl: 1, s_kuehl_mhd: 1 },
  band: { band: 3 },
  slow: { s_milch: 1, s_milch_puffer: 3, s_drinks: 1, s_drinks_puffer: 2, s_kuehl: 1, s_kuehl_puffer: 3, s_kuehl_kuehl: 1 },
  mhd3: { s_milch: 1, s_milch_mhd: 2, s_milch_tempo: 2, s_drinks: 1, s_drinks_mhd: 2, s_kuehl: 1, s_kuehl_mhd: 2 },
  mhd4: { s_milch: 1, s_milch_mhd: 3, s_milch_tempo: 2, s_drinks: 1, s_drinks_mhd: 3, s_kuehl: 1, s_kuehl_mhd: 3, s_kuehl_puffer: 2 },
  none: {},
};
const save = { music: 0, sound: 0, lang: L, day, taler: +(process.env.TALER || 2500), upgrades: { regal: 1, glocke: 2, laster: 1, ...kits[kit] }, level: 6, xp: 1900, stock: process.env.STOCK ? JSON.parse(process.env.STOCK) : { vollmilch: [3, 5, 7], kakao: [4, 6], joghurt: [5, 106], butter: [2, 4] }, mode, started: true, eventDay: day, eventId: process.env.EVENT || 'markt', streak: 2, sahne: 0, totalEarned: 4300, branch: mode === 'markt' ? 1 : 0, erfolge: ['tag1'], tutDone: true, perks: {}, sahneSpent: 0, marktOpen: true };
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, save);
await p.reload(); await bereit(p, 1300);
console.log('upgrades after load', await p.evaluate(`JSON.stringify(JSON.parse(localStorage.getItem('milchwerk-save-v2') || '{}').upgrades)`));
await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.start('Game'); }); await p.waitForTimeout(1000);
const btn = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
await tap(btn);
const secs = +(process.env.SECS || 30);
const serve = process.env.SERVE !== '0';
let t = 0;
for (; t < secs * 2; t++) {
  await p.waitForTimeout(500);
  // Nur Bestellungen anklicken. Alles andere machen die Sortierer.
  if (serve) {
    const o = await p.evaluate(`(() => { const s = ${S}; if (!s.running) return null; const o = s.orders.find(o => o && o.ready); return o ? { x: o.box.x, y: o.box.y } : null; })()`);
    if (o) await tap(o);
  }
  if (t === 4 && process.env.SOUR) console.log('sour', await p.evaluate(`(() => { const s = ${S}; const a = s.items.filter(i => i.st === 'buf').slice(0, 1).concat(s.items.filter(i => i.st === 'pile').slice(0, 2), s.shelves.flatMap(sh => sh.items).slice(0, 2)); a.forEach(i => s.makeSour(i)); return a.map(i => i.st + ':' + i.product.id).join(','); })()`));
  if (t === 6 && process.env.SOUR) { await shot('game3'); console.log('after sour', await p.evaluate(`(() => { const s = ${S}; return s.items.concat(s.shelves.flatMap(sh => sh.items)).filter(i => i.sour).map(i => i.st + ':' + i.product.id + (i.buf ? ':BUF' : '')).join(','); })()`)); }
  if (t === 12) await shot('game6');
  if (t === 50) await shot('game25');
  const run = await p.evaluate(`window.__game.scene.isActive('Game') && ${S}.running`);
  if (!run) break;
}
const st = await p.evaluate(`(() => { const s = ${S}; return JSON.stringify({ stats: s.stats, sorters: s.sorters.map(x => ({ g: x.group, every: x.every, arm: x.arm, mhd: x.mhd, slots: x.slots.length, cool: x.cool })), pile: s.items.filter(i => i.st === 'pile').length, buf: s.items.filter(i => i.st === 'buf').length, tidy: s.shelves.map(sh => sh.items.length + (sh.items.every((it, i, a) => !it.sour && (i === 0 || a[i - 1].life <= it.life)) ? 'ok' : 'X')).join(' ') }); })()`);
console.log(st);
if (process.env.SHOP !== '0') {
  await p.evaluate(`(() => { const s = ${S}; if (s.running) s.timeLeft = 0.05; })()`); await p.waitForTimeout(1600);
  await shot('shop1');
  const click = async (re) => {
    const pos = await p.evaluate((re) => {
      const sc = window.__game.scene.getScene('Shop'); const r = new RegExp(re);
      for (const o of sc.children.list) { if (o.type !== 'Container' || !o.input || !o.input.enabled) continue; const t = o.list.find(c => c.type === 'Text' && r.test(c.text)); if (t) return { x: o.x, y: o.y }; }
      return null;
    }, re);
    if (!pos) { console.log('BUTTON NOT FOUND', re); return false; }
    await tap(pos); await p.waitForTimeout(500); return true;
  };
  const tabName = { de: 'Sortierer', en: 'Sorters', es: 'Clasificadores', ru: 'Сортировщики' }[L];
  await click(`^${tabName}$`); await shot('shop2');
  // Die zweite und dritte Auswahl oben anklicken.
  const zones = await p.evaluate(() => window.__game.scene.getScene('Shop').children.list.filter(o => o.type === 'Zone').map(o => ({ x: o.x, y: o.y })));
  if (zones[1]) { await tap(zones[1]); await p.waitForTimeout(500); await shot('shop3'); }
  if (zones[2]) { await tap(zones[2]); await p.waitForTimeout(500); await shot('shop4'); }
  if (process.env.BUY) { for (let k = 0; k < +process.env.BUY; k++) { const pos = await p.evaluate(() => { const sc = window.__game.scene.getScene('Shop'); const c = sc.children.list.filter(o => o.type === 'Container' && o.input && o.input.enabled && o.list.some(t => t.type === 'Text' && /\d+ (Taler|coins|monedas|тал\.)/.test(t.text))); return c[0] ? { x: c[0].x, y: c[0].y } : null; }); if (!pos) break; await tap(pos); await p.waitForTimeout(500); } await shot('shop5'); console.log('after buy', await p.evaluate(`JSON.stringify(JSON.parse(localStorage.getItem('milchwerk-save-v2')).upgrades)`), await p.evaluate(`JSON.parse(localStorage.getItem('milchwerk-save-v2')).taler`)); }
}
console.log('missing', await p.evaluate(`[...window.__i18n.missing]`), 'table', await p.evaluate(`window.__i18n.checkTable()`));
console.log('errors', errs);
await b.close();
