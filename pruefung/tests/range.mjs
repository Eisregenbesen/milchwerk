// Eigene Sortimente je Laden: Regale, Maschinen, Umstellung alter Ware. Aufruf: node tests/range.mjs land de dorf|markt|bio|gross|feinkost|bahnhof
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const [fmt = 'land', L = 'de', M = 'dorf'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel');
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, ...o });
const order = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const shops = {}; for (const id of order.slice(0, order.indexOf(M))) shops[id] = shop({ stars: 30 });
// Alte Ware aus der Zeit vor den Sortimenten: wird beim Laden umgestellt.
const s = { v: 3, mode: M, shops, stadt: 3000, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, music: 0, sound: 0, lang: L,
  ...shop({ stars: 26, seen: 13, day: 20, taler: 50000, level: 6, xp: 2000, wishSeen: true, upgrades: { regal: 1, s_milch: 1, s_drinks: 1 }, stock: { vollmilch: [3, 5, 7], kakao: [4, 6], joghurt: [5, 106], butter: [2, 4], kaese: [9] }, regular: { id: 'kakao', n: 2 }, eventDay: 20, eventId: 'schule' }) };
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, s);
await p.reload(); await bereit(p, 1500);
console.log('nach dem Laden', JSON.stringify(await p.evaluate(() => { const v = window.__save(); return { stock: v.stock, regular: v.regular }; })));
await p.screenshot({ path: `/tmp/t/R_${M}_${fmt}_${L}_menu.png` });
const S = `window.__game.scene.getScene('Game')`;
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
await p.screenshot({ path: `/tmp/t/R_${M}_${fmt}_${L}_morgen.png` });
for (let k = 0; k < 5; k++) { const c = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); if (!c) return null; const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + c.x * k, y: r.top + c.y * k }; })()`); if (!c) break; await p.mouse.click(c.x, c.y); await p.waitForTimeout(400); }
await p.waitForTimeout(6000);
await p.screenshot({ path: `/tmp/t/R_${M}_${fmt}_${L}_tag.png` });
console.log(JSON.stringify(await p.evaluate(`(() => { const s = ${S}; return { shelves: s.shelves.map(x => x.product.id + ':' + x.items.map(i => i.life + (i.homemade ? 'h' : '') + (i.bio ? 'b' : '')).join(',')), stations: s.stations.map(x => x.def.id + '>' + x.product.id + ' ' + x.img.texture.key), items: s.items.map(i => i.product.id + ':' + i.life + (i.bio ? 'b' : '')).join(' '), orders: s.orders.filter(Boolean).map(o => o.kind + ' ' + o.needs.map(n => n.product.id + 'x' + n.n).join('+')) }; })()`)));
const chk = await p.evaluate(`(() => { const s = ${S}; return { markets: [...new Set(s.shelves.map(x => x.product.market))], n: s.shelves.length, tex: s.stations.map(x => x.img.texture.key !== '__MISSING'), items: s.items.every(i => i.product.market === '${M}' || i.product.id === 'leergut') }; })()`);
const v = await p.evaluate(() => window.__save());
const ok = chk.markets.length === 1 && chk.markets[0] === M && chk.n === 9 && chk.tex.length === 3 && chk.tex.every(Boolean) && chk.items && !Object.keys(v.stock).some(id => ['vollmilch', 'kakao', 'joghurt'].includes(id));
console.log('pruefung', JSON.stringify(chk), ok ? 'OK' : 'FEHLER');
console.log('missing', await p.evaluate(() => [...window.__i18n.missing]), 'table', await p.evaluate(() => window.__i18n.checkTable()), 'errors', errs);
await b.close();
if (!ok || errs.length) process.exit(1);
