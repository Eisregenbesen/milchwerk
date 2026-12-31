// 0.31: Lieferverzug (Kundschaft kommt wie immer), Automatisierungsgrad über alle Käufe, Kontrolle vom Amt.
// node tests/v031.mjs <port|land> <de|en|es|ru>   endet mit "ALLES OK"
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `V31${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [];
let bad = 0;
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLER', name, info); if (!ok) bad++; };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel');
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const tap = async (o) => { const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o); await p.mouse.click(q.x, q.y); };
const S = `window.__game.scene.getScene('Game')`;
const base = { v: 3, shops: {}, stadt: 0, news: 15, miles: [], music: 0, sound: 0, lang: L, started: true, tutDone: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], seen: 15, wishSeen: true, friends: {},
  level: 8, xp: 4000, streak: 0, totalEarned: 0, newSorts: [], regular: null, tillAt: 0 };
const load = async (extra) => {
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, { ...base, ...extra });
  await p.reload();
  await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Menu'), null, { timeout: 30000 });
  await p.waitForTimeout(400);
};
const startGame = async () => {
  await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.start('Game'); });
  await p.waitForFunction(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').startOpen > 0, null, { timeout: 15000 });
  await p.waitForTimeout(500);
};
const begin = async () => {
  for (let k = 0; k < 8; k++) {
    if (await p.evaluate(`${S}.running`)) break;
    const btn = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
    if (btn) await tap(btn);
    await p.waitForTimeout(350);
  }
};
const click = async (re) => {
  const pos = await p.evaluate((re) => {
    const sc = window.__game.scene.getScene('Shop'); const r = new RegExp(re);
    for (const o of sc.children.list) { if (o.type !== 'Container' || !o.input || !o.input.enabled) continue; const t = o.list.find((c) => c.type === 'Text' && r.test(c.text)); if (t) return { x: o.x, y: o.y }; }
    return null;
  }, re);
  if (!pos) { console.log('BUTTON NOT FOUND', re); bad++; return false; }
  await tap(pos); await p.waitForTimeout(450); return true;
};
const texts = (key) => p.evaluate((key) => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene(key).children.list.forEach(walk); return out; }, key);

// ---------- 1) Lieferverzug mit Disponent: Kundschaft kommt wie immer, der Wagen erst nach VERZUG.delay ----------
const mix = { s_milch: 1, s_milch_tempo: 2, s_milch_puffer: 1, s_kuehl: 1, s_kuehl_puffer: 2, s_kuehl_kuehl: 1, s_kuehl_mhd: 1, h_kasse: 1, h_dispo: 1, h_strom: 1 };
await load({ mode: 'hof', know: 15, day: 20, stars: 20, taler: 90000, upgrades: { regal: 1, glocke: 2, ...mix }, stock: { vollmilch: [3, 5], kakao: [4] }, eventDay: 20, eventId: 'verzug' });
await startGame();
await shot('verzug0');
const v0 = await p.evaluate(`(() => { const s = ${S}; return { orderIn: s.orderIn, deliveryIn: s.deliveryIn, stammIn: s.stammIn, triple: s.tripleNext, ev: s.event && s.event.id }; })()`);
check('Verzug: Ereignis aktiv', v0.ev === 'verzug' && v0.triple, JSON.stringify(v0));
check('Verzug: erste Bestellung nach 3 s', v0.orderIn === 3);
check('Verzug: Lieferung nach 15 s', v0.deliveryIn === 15);
check('Verzug: Stammkundin nicht verschoben', v0.stammIn === 14);
await begin();
await p.evaluate(`${S}.setSpeed(3)`);
let firstOrder = -1, firstDelivery = -1, lackSeen = false;
for (let k = 0; k < 120 && firstDelivery < 0; k++) {
  await p.waitForTimeout(100);
  const r = await p.evaluate(`(() => { const s = ${S}; return { t: 90 - s.timeLeft, orders: s.orders.filter(Boolean).length, pile: s.items.length, triple: s.tripleNext, lack: s.lacking() }; })()`);
  if (firstOrder < 0 && r.orders > 0) firstOrder = r.t;
  if (r.triple && r.lack) lackSeen = true;
  if (!r.triple) firstDelivery = r.t;
}
check('Verzug: Kundschaft vor der Lieferung', firstOrder > 0 && firstOrder < 6, `erste Bestellung ${firstOrder.toFixed(1)} s`);
check('Verzug: Wagen kommt trotz Disponent erst spät', firstDelivery >= 14.5 && firstDelivery < 17, `erste Lieferung ${firstDelivery.toFixed(1)} s, Ware fehlte vorher: ${lackSeen}`);
await shot('verzug1');

// ---------- 2) Kontrolle vom Amt: im Hofladen 10 % vom Tagesgewinn je Mangel, bis zu 30 % (seit 0.99.54 ohne Talergrenze) ----------
await p.evaluate(`(() => { const s = ${S}; s.setSpeed(1); s.inspectAt = 90 - s.timeLeft + 10.5; const it = s.shelves.flatMap(sh => sh.items)[0] || s.items[0]; s.makeSour(it); })()`);
await p.waitForTimeout(1200);
await shot('kontrolle0');
// Die Zeit bis zur Kontrolle überspringen, dabei sauer lassen.
await p.evaluate(`(() => { const s = ${S}; s.inspectLeft = 0.3; if (![...s.items, ...s.shelves.flatMap(sh => sh.items)].some(i => i.sour)) s.makeSour(s.shelves.flatMap(sh => sh.items)[0] || s.items[0]); })()`);
await p.waitForTimeout(900);
await shot('kontrolle1');
const k1 = await p.evaluate(`(() => { const s = ${S}; return { inspect: s.stats.inspect, earned: s.stats.earned, lost: s.stats.lost }; })()`);
check('Kontrolle: durchgefallen', k1.inspect === -1, JSON.stringify(k1));
await p.evaluate(`(() => { const s = ${S}; s.earn(1000); })()`);
await p.waitForTimeout(3600);
await shot('kontrolle2');
const before = await p.evaluate(`(() => { const s = ${S}; return { taler: window.__save().taler, earned: s.stats.earned, stadt: window.__save().stadt, morgen: s.dayStart.taler }; })()`);
// Bedient bis hierher noch niemand, gäbe es keinen Stern und damit keinen Bonus, der bleiben könnte. Der Tag zählt darum vier Gäste.
await p.evaluate(`(() => { const s = ${S}; s.stats.served = Math.max(4, s.stats.served); s.timeLeft = 0.05; })()`);
await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 15000 });
await p.waitForTimeout(1500);
await shot('bon');
const st = await p.evaluate(() => JSON.parse(JSON.stringify(window.__game.scene.getScene('Shop').stats)));
const after = await p.evaluate(() => ({ taler: window.__save().taler, stadt: window.__save().stadt }));
check('Kontrolle: richtige Stufe im Hofladen, keine Talergrenze', st.inspectIssues > 0 && st.inspectRate === Math.min(3, st.inspectIssues) * 10 && st.inspectCap === undefined);
const gewinn = after.taler + st.inspectCut - before.morgen;
check('Kontrolle: Abzug entspricht dem Urteil, gerechnet vom Tagesgewinn', st.inspectCut > 0 && st.inspectCut === Math.floor(Math.max(0, gewinn) * st.inspectRate / 100), `Gewinn ${gewinn}, Abzug ${st.inspectCut}`);
check('Kontrolle: Kasse stimmt', after.taler === before.taler + (st.earned - before.earned) + st.bonus - st.penalty - st.untidy - st.rent - st.inspectCut, `${before.taler} → ${after.taler}`);
check('Kontrolle: Sterne-Bonus bleibt', st.stars > 0 && st.bonus > 0, `${st.stars} Sterne, Bonus ${st.bonus}`);
// Der Anteil der Stadtkasse ist seit 0.63 10 % (vorher 15 %).
check('Kontrolle: Stadtkasse bekommt nur ihren Teil vom Rest', st.stadt === Math.round((st.earned - st.inspectCut + st.bonus) * 0.1), `${st.stadt}`);
check('Kontrolle: Zeile auf dem Bon', (await texts('Shop')).some((t) => t === `−${st.inspectCut}`));

// ---------- 3) Automatisierungsgrad: jeder Kauf bewegt die Zahl ----------
// Seit 0.99.11 steht der Grad nur noch im Reiter „Helfer“: links die Prozente, im Balken die Zahl der Käufe.
const auto = async () => { const t = await texts('Shop'); const n = t.map((x) => /^(\d+) \/ (49)$/.exec(x)).find(Boolean); const g = t.map((x) => /(\d+)\s?%$/.exec(x)).find(Boolean); return n && g ? { pct: +g[1], done: +n[1], total: +n[2] } : null; };
const tabS = { de: 'Sortierer', en: 'Sorters', es: 'Clasificadores', ru: 'Сортировщики' }[L];
const tabH = { de: 'Helfer', en: 'Helpers', es: 'Ayudantes', ru: 'Помощники' }[L];
// Im Regal kaufen (seit 0.99.11): die Sache antippen, dann den einen Knopf unten, solange er sich drücken lässt.
const laden = () => p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); const k = s.children.list.find((o) => o.type === 'Container' && o.input && Math.abs(o.x - s.spots.kauf.x) < 3 && Math.abs(o.y - s.spots.kauf.y) < 3); return { an: !!k && k.input.enabled && k.getData('enabled') !== false, spots: { ...s.spots }, wahl: s.wahl }; });
const kaufe = async (key, nachher) => {
  const v = await laden();
  if (v.wahl !== key) { await tap(v.spots[key]); await p.waitForTimeout(250); }
  for (let guard = 0; guard < 8 && (await laden()).an; guard++) {
    const d0 = await pctNow();
    await tap(v.spots.kauf); await p.waitForTimeout(700);
    const d1 = await pctNow();
    if (d1 === d0) break;
    steps++;
    await nachher(d1);
  }
};
await click(`^${tabH}$`); await shot('helfer0');
let a = await auto();
check('Grad: zählt alle Käufe', a && a.total === 49 && a.done === 12 && a.pct === 24, JSON.stringify(a));
// Alles kaufen, Kauf für Kauf. Nach jedem muss die Zahl steigen.
let steps = 0, stuck = 0, last = a.pct;
const pctNow = () => p.evaluate(() => { const up = window.__save().upgrades; const G = ['milch', 'drinks', 'kuehl']; const P = { tempo: 4, arm: 2, mhd: 3, puffer: 3 }; const H = { kasse: 3, molkerei: 1, strom: 1, korb: 2, pfand: 1, dispo: 1 }; let d = 0; for (const g of G) { if (!up['s_' + g]) continue; d++; for (const k in P) d += Math.min(P[k], up[`s_${g}_${k}`] || 0); } d += Math.min(1, up.s_kuehl ? up.s_kuehl_kuehl || 0 : 0); for (const h in H) d += Math.min(H[h], up['h_' + h] || 0); return d; });
// Helfer: einzeln kaufen und die Anzeige prüfen
for (const h of ['kasse', 'molkerei', 'strom', 'korb', 'pfand', 'dispo']) await kaufe(`h:${h}`, async () => { const n = await auto(); if (n.pct <= last) stuck++; last = n.pct; });
await shot('helfer1');
await click(`^${tabS}$`); await shot('sort0');
const zaehl = async (d1) => {
  const pct = d1 >= 49 ? 100 : Math.min(99, Math.round(d1 / 49 * 100));
  if (pct <= last) stuck++;
  last = pct;
  if (d1 === 30) await shot('sort1');
};
for (const g of ['milch', 'drinks', 'kuehl']) {
  await tap((await laden()).spots[`t:${g}`]); await p.waitForTimeout(400);
  if ((await laden()).wahl === `t:${g}`) await kaufe(`t:${g}`, zaehl);
  for (const key of Object.keys((await laden()).spots).filter((k) => k.startsWith('p:'))) await kaufe(key, zaehl);
}
await shot('sort2');
await click(`^${tabH}$`); await shot('helfer2');
a = await auto();
check('Grad: jeder Kauf hat die Zahl bewegt', stuck === 0 && steps >= 30, `${steps} Käufe, ${stuck} ohne Bewegung`);
check('Grad: 100 % erst mit allen Käufen', a && a.pct === 100 && a.done === 49, JSON.stringify(a));

// 98 % bei einem fehlenden Kauf, und die Filialleitung gibt es schon ohne die Ausbaustufen
await load({ mode: 'hof', know: 15, day: 20, stars: 20, taler: 30000, upgrades: { s_milch: 1, s_drinks: 1, s_kuehl: 1, h_kasse: 1, h_molkerei: 1, h_strom: 1, h_korb: 1, h_pfand: 1, h_dispo: 1 }, stock: {}, eventDay: 20, eventId: 'markt' });
await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.start('Shop', { visit: true }); });
await p.waitForTimeout(700);
await shot('besuch');
await click(`^${tabH}$`); await shot('leitung');
a = await auto();
check('Grad: nur Sortierer und Helfer ohne Stufen sind 18 %', a && a.done === 9 && a.pct === 18, JSON.stringify(a));
const lead = await p.evaluate(() => { const sc = window.__game.scene.getScene('Shop'); const c = sc.children.list.filter((o) => o.type === 'Container' && o.input && o.input.enabled && o.list.some((t) => t.type === 'Text' && /3[.,\s]?600/.test(t.text))); return c.length; });
check('Filialleitung: zu haben, sobald alle Sortierer und Helfer da sind', lead === 1);

const miss = await p.evaluate(`[...window.__i18n.missing]`);
const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
if (miss.length || table.length || errs.length) bad++;
console.log(bad ? `FEHLER: ${bad}` : 'ALLES OK');
await b.close();
process.exit(bad ? 1 : 0);
