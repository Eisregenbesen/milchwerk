import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errs = [];
const S = `const s = window.__game.scene.getScene('Game');`;
async function run(eventId, mode, day) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(eventId + ': ' + String(e)));
  p.on('console', m => { if (m.type() === 'error') errs.push(eventId + ': ' + m.text()); });
  await p.goto((process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel'));
  await p.evaluate(([eventId, mode, day, extra]) => localStorage.setItem('milchwerk-save-v2', JSON.stringify({ day, taler: 500, upgrades: { regal: 1, produkt: 4, glocke: 2 }, sahne: 0, stock: {}, mode, started: true, eventDay: day, eventId, regular: null, streak: 2, totalEarned: 0, music: JSON.parse(extra).music || 0, sound: JSON.parse(extra).music || 0, perks: JSON.parse(extra).perks || {}, lang: JSON.parse(extra).lang || 'de', branch: JSON.parse(extra).branch || (mode === 'markt' ? 1 : 0) })), [eventId, mode, day, process.env.EXTRA || '{}']);
  await p.reload(); await bereit(p, 1000);
  await p.mouse.click(640, 540); await p.waitForTimeout(600);
  await p.screenshot({ path: `/tmp/t/f_${eventId}_start.png` });
  // Alle Ansagen am Morgen wegklicken (im Dorfladen sind es mehrere).
  for (let k = 0; k < 5; k++) {
    const btn = await p.evaluate(`(() => { ${S} const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
    if (!btn) break;
    await p.mouse.click(btn.x, btn.y); await p.waitForTimeout(700);
  }
  await p.evaluate(`(() => { ${S} const of = s.fine.bind(s); window.__log = []; s.fine = (n, x, y, msg) => { window.__log.push(Math.round(90 - s.timeLeft) + 's ' + msg + ' ' + s.orders.filter(o => o && o.patience <= 0).map(o => o.kind + '/' + o.needs.map(n => n.product.id + n.n + ':' + s.stockOf(n.product).items.length + '+' + s.items.filter(i => i.product === n.product).length).join(',')).join('|')); of(n, x, y, msg); }; })()`);
  const kinds = {}; let outage = 0, cooks = 0, shot = 0, nst = 0; const acts = {}; let fpsSum = 0, fpsMin = 999, maxItems = 0; const t0 = Date.now(); let rounds = 0;
  for (let round = 0; round < 500; round++) {
    const info = await p.evaluate(`(() => { ${S}
      if (!window.__game.scene.isActive('Game') || !s.running) return null;
      const top = (i) => ![...s.items, ...s.empties].some(j => j !== i && j.depth >= i.depth && Math.abs(j.x - i.x) < 34 && Math.abs(j.y - i.y) < 42);
      const o = s.orders.find(o => o && o.ready);
      let sourShelf = null; for (const sh of s.shelves) for (const i of sh.items) if (i.sour) sourShelf = { x: i.x, y: i.y };
      const sourPile = s.items.find(i => i.st === 'pile' && i.sour && top(i));
      const cands = s.items.filter(i => i.st === 'pile' && !i.sour && top(i) && s.stockOf(i.product).items.length < s.stockOf(i.product).cap).sort((a, b) => a.life - b.life);
      const it = cands[0];
      const em = s.crate && s.empties.find(e => e.st === 'pile' && top(e));
      const empty = em && { x: em.x, y: em.y, tx: s.crate.centerX, ty: s.crate.centerY + 20 };
      const idle = s.stations.find(st => st.left <= 0 && s.stockOf(st.product).items.length <= 2 && s.stockOf(st.product).items.length + s.items.filter(i => i.product === st.product).length < s.stockOf(st.product).cap);
      const milk = idle && s.items.filter(i => i.st === 'pile' && !i.sour && top(i) && ['vollmilch', 'fettarm', 'landmilch', 'buttermilch', 'hmilch', 'laktosefrei', 'heumilch'].includes(i.product.id) && s.stockOf(i.product).items.length >= 2).sort((a, b) => a.life - b.life)[0];
      const cook = milk && { x: milk.x, y: milk.y, tx: idle.rect.centerX, ty: idle.rect.centerY };
      let slot = null;
      if (it) { const sh = s.stockOf(it.product); let at = sh.items.findIndex(x => !x.sour && x.life > it.life); if (at < 0) at = sh.items.length; slot = s.slotPos(sh, at); }
      return { fps: window.__game.loop.actualFps, nitems: s.items.length, kinds: s.orders.filter(Boolean).map(o => o.kind), outage: s.outageLeft > 0, o: o && { x: o.box.x, y: o.box.y }, sourShelf, sourPile: sourPile && { x: sourPile.x, y: sourPile.y }, it: it && { x: it.x, y: it.y }, slot, cook, empty, nst: s.stations.length, star: s.shelves.reduce((n, sh) => n + sh.items.filter(i => i.homemade).length, 0) };
    })()`);
    if (!info) break;
    nst = info.nst; if (info.star >= 2 && !shot) { shot = 1; await p.screenshot({ path: `/tmp/t/g_${eventId}_${mode}_star.png` }); }
    info.kinds.forEach(k => kinds[k] = (kinds[k] || 0) + 1);
    if (info.outage && !outage) { outage = 1; await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/t/f_${eventId}_outage.png` }); }
    const drag = async (a, bx, by) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(bx, by, { steps: 5 }); await p.mouse.up(); };
    fpsSum += info.fps; fpsMin = Math.min(fpsMin, info.fps); maxItems = Math.max(maxItems, info.nitems);
    rounds++; const act = info.o ? 'order' : info.sourShelf ? 'sourShelf' : info.sourPile ? 'sourPile' : info.cook ? 'cook' : info.it ? 'it' : info.empty ? 'empty' : 'none'; acts[act] = (acts[act] || 0) + 1;
    if (info.o) await p.mouse.click(info.o.x, info.o.y);
    else if (info.sourShelf) await drag(info.sourShelf, 77, 640);
    else if (info.sourPile) await drag(info.sourPile, 77, 640);
    else if (info.cook) { await drag(info.cook, info.cook.tx, info.cook.ty); cooks++; }
    else if (info.it) await drag(info.it, info.slot.x, info.slot.y);
    else if (info.empty) await drag(info.empty, info.empty.tx, info.empty.ty);
    await p.waitForTimeout(430);
    if (round === 60) await p.screenshot({ path: `/tmp/t/f_${eventId}_mid.png` });
  }
  await p.waitForTimeout(900);
  await p.screenshot({ path: `/tmp/t/g_${eventId}_${mode}_shop.png` });
  const st = JSON.parse(await p.evaluate(`JSON.stringify(window.__game.scene.getScene('Shop').stats)`));
  const sv = await p.evaluate(`JSON.parse(localStorage.getItem('milchwerk-save-v2'))`);
  console.log((await p.evaluate(`window.__log`)).filter(l => !l.includes('Sauer')).join('\n'));
  console.log('missing', await p.evaluate(`[...window.__i18n.missing]`));
  return `${eventId}/${mode} d${st.day}: sorted ${st.sorted} served ${st.served} bonus ${st.bonusSales} missed ${st.missed} sour ${st.soured} earned ${st.earned} stars ${st.stars} lost ${st.lost} closed ${st.closed} bankrupt ${st.bankrupt} | stations ${nst} cooks ${cooks} made ${st.made} homemadeSold ${st.homemadeSold} pfand ${st.pfand} untidy ${st.untidy} inspect ${st.inspect} goal ${st.goal}→${st.goalBonus} | erfolge ${sv.erfolge} rent ${st.rent} | streak ${sv.streak} regular ${JSON.stringify(sv.regular)} | acts ${JSON.stringify(acts)} fps avg ${(fpsSum / rounds).toFixed(0)} min ${fpsMin.toFixed(0)} maxItems ${maxItems} rounds ${rounds} in ${((Date.now() - t0) / 1000).toFixed(0)} s`;
}
const jobs = [process.argv.slice(2)].map(a => [a[0], a[1], +a[2]]);
const res = await Promise.all(jobs.map(j => run(...j)).map(p => p.catch(e => 'FAILED ' + e)));
console.log(res.join('\n')); console.log('errors', errs);
await b.close();
