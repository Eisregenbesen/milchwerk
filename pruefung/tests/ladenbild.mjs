// Bilder vom Spieltag in allen sieben Läden (seit 0.57, für den Vorher-Nachher-Vergleich der Grafik im Laden).
//   node tests/ladenbild.mjs <port|land|klein|lang> <name>   Bilder nach /tmp/t/LB_<name>_<format>_<laden>.png (SCALE=2 für doppelte Auflösung, SEED=1 für festen Zufall, EVENT=hitze für ein festes Tagesereignis)
// „klein“ ist ein Handy mit 360 Punkten Breite: Dort muss alles noch lesbar sein.  „lang“ ist ein langes Handy (390×812).
// Dazu die Galerie-Seiten Waren und Kundschaft. Endet mit „ALLES OK“, wenn es keine Fehler im Browser gab.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const [fmt = 'port', name = 'nachher', only = ''] = process.argv.slice(2);
const [VW, VH] = fmt === 'port' ? [720, 1280] : fmt === 'klein' ? [360, 640] : fmt === 'lang' ? [390, 812] : [1280, 720];
const BASE = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: +(process.env.SCALE || 1) });
// SEED=1: Zufall mit festem Anfang, damit zwei Fassungen (Vorher-Nachher) dieselbe Kundschaft und Lieferung zeigen.
if (process.env.SEED) await ctx.addInitScript(() => { let a = 12345; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
const p = await ctx.newPage();
await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });
const errs = []; p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', String(e).slice(0, 300)); });
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, ...o });
const order = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const S = `window.__game.scene.getScene('Game')`;
// Sortiment je Laden aus config.ts, damit die Regale schon voll sind.
import { readFileSync } from 'fs';
const ids = {}; for (const m of readFileSync('/home/user/milchwerk/src/config.ts', 'utf8').matchAll(/\{ id: '(\w+)'[^\n]*market: '(\w+)'/g)) (ids[m[2]] ||= []).push(m[1]);
for (const M of order) {
  if (only && only !== M) continue;
  await p.goto(BASE + '?titel');
  const shops = {}; for (const id of order.slice(0, order.indexOf(M))) shops[id] = shop({ stars: 30 });
  const s = { v: 3, mode: M, shops, stadt: 3000, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, music: 0, sound: 0, lang: 'de',
    ...shop({ stars: 12, seen: 13, day: 20, taler: 5000, level: 6, xp: 2000, wishSeen: true, upgrades: { regal: 1 }, ...(process.env.EVENT ? { eventDay: 20, eventId: process.env.EVENT } : {}),
      stock: Object.fromEntries((ids[M] || []).map((id, i) => [id, [[2, 4, 6], [3, 7], [5, 6, 8, 9], [4], [1, 5, 9]][i % 5]])) }) };
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, s);
  await p.reload(); await bereit(p, 1500);
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  for (let k = 0; k < 5; k++) {
    const c = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); if (!c) return null; const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + c.x * k, y: r.top + c.y * k }; })()`);
    if (!c) break; await p.mouse.click(c.x, c.y); await p.waitForTimeout(400);
  }
  await p.waitForTimeout(7000);
  // Ware in die Regale stellen, damit volle Fächer zu sehen sind; zwei Waren bald ablaufend, eine sauer.
  await p.evaluate(`(() => { const s = ${S}; const its = s.items.filter(i => i.st === 'rest' || i.st === 'zone' || true);
    const loose = s.items.filter(i => !i.shelf && i.product.id !== 'leergut');
    loose.slice(0, 2).forEach(i => { i.life = 2; i.drawBadge(); if (i.wareMood) i.wareMood(); });
    if (loose[2]) s.sourLook(loose[2]);
  })()`).catch((e) => console.log('setup', String(e).slice(0, 200)));
  await p.waitForTimeout(600);
  await p.screenshot({ path: `/tmp/t/LB_${name}_${fmt}_${M}.png` });
  console.log(M, JSON.stringify(await p.evaluate(`(() => { const s = ${S}; return { items: s.items.length, orders: s.orders.filter(Boolean).length, shelves: s.shelves.map(x => x.items.length).join(',') }; })()`)));
}
if (!only) for (const page of ['waren', 'kundschaft']) {
  await p.goto(BASE + '?galerie=' + page);
  await p.waitForFunction(() => window.__galerie, null, { timeout: 20000 }).catch(() => console.log('GALERIE NOT FOUND'));
  await p.waitForTimeout(800);
  await p.screenshot({ path: `/tmp/t/LB_${name}_${fmt}_galerie_${page}.png` });
}
console.log('errors', errs);
console.log(errs.length ? 'FEHLER' : 'ALLES OK');
await b.close();
process.exit(errs.length ? 1 : 0);
