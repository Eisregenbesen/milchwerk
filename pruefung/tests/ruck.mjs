// Kein Standbild beim Antippen (0.45): Der Neuaufbau der Schilder verwendet die alten Texte wieder und ändert nichts am Bild,
// Zusammenlegen im Bauhof lässt Baupläne und Rampen stehen. Gibt die Zeiten mit vierfach gebremstem Prozessor aus.
// node tests/ruck.mjs   (vorher bauen: npx tsc && SINGLE=1 npx vite build && npx vite build -c vite.bauhof.config.ts)
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
const errs = [];
const open = async (vw, vh, url) => {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh } });
  const p = await ctx.newPage();
  p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', String(e)); });
  await p.goto(url); await p.waitForTimeout(800);
  return { ctx, p };
};
// ---------- Karte ----------
{
  const { ctx, p } = await open(720, 1280, process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel');
  const M = `window.__game.scene.getScene('Map')`;
  const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
  const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, lang: 'de', ...shop({}), ...o });
  const city = { goals: Array.from({ length: 7 }, (_, i) => i < 2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
    built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1 },
    lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus'],
    made: { kuhweide: 6, schreinerei: 3 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
    tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {},
    wishes: [{ id: 900, kind: 'bewohner', items: { rohmilch: 2 } }], wishId: 901 };
  await p.evaluate(([s]) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [v3({ mode: 'markt', stadt: 40000, taler: 9000, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], shops: { hof: shop({ taler: 3000 }), dorf: shop({ upgrades: {}, taler: 4000 }) }, city })]);
  await p.reload(); await p.waitForTimeout(1300);
  await p.evaluate(() => window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Map'));
  await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  await p.evaluate(`${M}.scene.pause()`);
  const dump = () => p.evaluate(`(() => { const m = ${M}; const out = []; const walk = (o) => { if (o.type === 'Text') { const w = o.getWorldTransformMatrix(); out.push([o.text, o.originX, o.originY, +o.scaleX.toFixed(3), o.alpha, o.visible, +w.tx.toFixed(1), +w.ty.toFixed(1), o.depth, o.style.color, o.style.fontSize, o.width]); } if (o.list) o.list.forEach(walk); }; m.tags.forEach(t => walk(t.box)); m.barParts.forEach(walk); return out.map(x => JSON.stringify(x)).sort(); })()`);
  const a = await dump();
  const made = await p.evaluate(`(() => { const m = ${M}; const n = []; const f = m.add.text.bind(m.add); m.add.text = (...x) => { n.push(x[2]); return f(...x); }; m.buildTags(); m.drawBar(); m.apply(); m.add.text = f; return n; })()`);
  const c = await dump();
  // Wunschblasen hüpfen (bis 5 Bildpunkte): Ihr Hüpfer beginnt beim Neuaufbau von vorn, das war schon vor 0.45 so.
  const same = (x, y) => { const u = JSON.parse(x), v = JSON.parse(y); return u.every((e, i) => (i === 6 || i === 7 ? Math.abs(e - v[i]) <= 6 : e === v[i])); };
  check(a.length > 30 && a.length === c.length && a.every((x, i) => same(x, c[i])), 'Neuaufbau der Schilder: jeder Text steht wie vorher', `${a.length} Texte, anders: ${JSON.stringify(a.filter((x) => !c.includes(x)).slice(0, 3))} -> ${JSON.stringify(c.filter((x) => !a.includes(x)).slice(0, 3))}`);
  check(made.length === 0, 'Neuaufbau ohne Änderung malt keinen Text neu', JSON.stringify(made));
  await p.evaluate(`${M}.scene.resume()`);
  // Keine Blase zuckt, wenn eine andere angetippt wird (0.47): Die übrigen hüpfen genau dort weiter, wo sie waren.
  // Jede hüpfende Marke steht dort, wo die gemeinsame Uhr sie haben will, auch direkt nach dem Neuaufbau. Vorher fing jede von vorn an.
  // Seit 0.99.51 bewegt das Spiel nur sichtbare Marken, verborgene holen den Takt nach, sobald sie zu sehen sind. Darum fährt die
  // Kamera danach jede Marke an, aus der Nähe und so weit weg wie im Weitblick. Verglichen wird mit genau der Uhrzeit, die das Bild bekommen hat.
  const twitch = await p.evaluate(`(async () => { const m = ${M}; const before = m.bobs.length; const v = { ...m.view };
    const gesehen = new Set(); let max = 0, moving = 0, erste = 0;
    const messen = () => new Promise((ok) => m.events.once('postupdate', (t) => { let n = 0;
      for (const b of m.bobs) { if (!b.o.parentContainer?.visible) continue; n++; gesehen.add(b.o); if (b.o.y !== b.y0) moving++;
        max = Math.max(max, Math.abs(b.o.y - (b.y0 - b.dy * (0.5 - 0.5 * Math.cos(Math.PI * t / b.ms))))); } ok(n); }));
    m.collectGoods('schreinerei'); erste = await messen();
    const zMin = m.zMin; m.zMin = m.zFit;
    for (const z of [v.z, 1, m.zFit]) for (const b of m.bobs) { if (gesehen.has(b.o)) continue;
      const t = m.tags.concat(m.followers).find(t => t.box === b.o.parentContainer); if (!t) continue; m.setView(t.wx, t.wy, z); await messen(); }
    m.zMin = zMin; m.view = { ...v }; m.apply(); return { before, n: m.bobs.length, gesehen: gesehen.size, erste, max, moving }; })()`);
  check(twitch.n > 3 && twitch.erste > 1 && twitch.gesehen === twitch.n && twitch.max < 0.01 && twitch.moving > 0, 'Andere Blasen zucken beim Antippen nicht, alle hüpfen im Takt weiter', JSON.stringify(twitch));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.waitForTimeout(400);
  for (const [what, act] of [['Ware einsammeln', `${M}.collectGoods('kuhweide')`], ['Wunsch erfüllen', `${M}.tapWish(900)`]]) {
    const ms = await p.evaluate(`(() => { const t = performance.now(); ${act}; return performance.now() - t; })()`);
    console.log(`Zeit ${what}: ${ms.toFixed(0)} ms (4x gebremst)`);
    await p.waitForTimeout(800);
  }
  await ctx.close();
}
// ---------- Bauhof ----------
{
  const { ctx, p } = await open(450, 800, process.env.FILE || 'file:///home/user/milchwerk/dist-bauhof/bauhof.html');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: 'de' })); Storage.prototype.setItem = () => {}; });
  await p.reload(); await p.waitForTimeout(1500);
  const S = `window.__game.scene.getScene('Bauhof')`;
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.waitForTimeout(400);
  await p.evaluate(`(() => { const s = ${S}; s.__plan = s.planObjs[0]; s.__ramp = s.rampObjs[0]; })()`);
  for (const [from, to, what] of [[14, 15, 'Zusammenlegen'], [20, 21, 'Dreierpack'], [16, 0, 'Verschieben']]) {
    const ms = await p.evaluate(`(() => { const s = ${S}; const q = s.cellPos(${to}); const t = performance.now(); s.drop(s.crates[${from}], ${from}, q.x, q.y); return performance.now() - t; })()`);
    console.log(`Zeit ${what}: ${ms.toFixed(0)} ms (4x gebremst)`);
    await p.waitForTimeout(500);
  }
  const bd = await p.evaluate(`${S}.src.city.board.map(c => c ? c.chain[0] + c.tier : '--')`);
  check(bd[21] === 'h3' && bd.filter((x) => x === 'h3').length === 2 && bd[0] === 'z1', 'Die Kisten liegen danach richtig', bd.filter((x) => x !== '--').join(','));
  check(await p.evaluate(`(() => { const s = ${S}; return s.planObjs[0] === s.__plan && s.rampObjs[0] === s.__ramp && s.__plan.active; })()`), 'Baupläne und Rampen bleiben dabei stehen');
  // Ändert sich an einem Bauplan etwas (hier: ein anderer Plan), wird er neu gezeichnet.
  await p.evaluate(`(() => { const s = ${S}; s.src.city.plans = s.src.city.plans.slice(1); s.changed(); })()`);
  check(await p.evaluate(`${S}.planObjs[0] !== ${S}.__plan`), 'Ändert sich ein Bauplan, wird neu gezeichnet');
  await ctx.close();
}
check(!errs.length, 'Keine Fehler in der Konsole', JSON.stringify(errs));
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
