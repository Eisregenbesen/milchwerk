// Belohnungen (seit 0.93), im Browser: Taler fliegen in die Kasse, erst dann zählt sie hoch. Der Spielstand ändert sich sofort.
//   node tests/belohnung.mjs <port|land>     (URL= für einen anderen Build, BILD=1 legt Bilder vom Flug nach /tmp/t)
// 1. Spieltag: verdienen mit Flug, Reihenfolge Spielstand, Landung, Zahl; viele Flüge auf einmal; nichts bleibt liegen.
// 2. Karte: Kasse abholen und Waren einsammeln. 3. Bauhof: Kiste verkaufen. 4. Milchwache: Beute. 5. „Weniger Bewegung“: ein Stück.
// 6. Szenenwechsel mitten im Flug ohne Fehler und ohne verlorenes Geld. 7. Kauf im Laden, Ring bei jedem Tipp. Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { nachFeier } from './_feier.mjs';
import { readFileSync } from 'fs';
const [fmt = 'port'] = process.argv.slice(2);
const [VW, VH] = fmt === 'port' ? [360, 780] : [780, 360];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: process.env.BILD ? 2 : 1 });
const p = await ctx.newPage();
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const errs = []; p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 500)); });
await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });

const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache', 'khelfer'], notes: [], cards: [], handover: 99 };
const city = { goals: Array.from({ length: 7 }, (_, i) => i < 2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus', 'wachhaus'],
  made: { kuhweide: 6, schreinerei: 3 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {}, wishes: [], wishId: 901 };
const ids = {}; for (const m of readFileSync('/home/user/milchwerk/src/config.ts', 'utf8').matchAll(/\{ id: '(\w+)'[^\n]*market: '(\w+)'/g)) (ids[m[2]] ||= []).push(m[1]);
const stock = Object.fromEntries((ids.gross || []).map((id, i) => [id, [[2, 4, 6], [3, 7], [5, 6, 8, 9], [4], [1, 5, 9]][i % 5]]));
const shops = {}; for (const id of ['hof', 'dorf', 'markt', 'bio']) shops[id] = shop({ taler: 3000 });
const save = { v: 3, mode: 'gross', shops, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: 'de', story: STORY,
  ...shop({ stars: 12, seen: 13, day: 20, taler: 5000, level: 6, xp: 2000, upgrades: { regal: 1, h_leitung: 1, s_milch: 1, s_getraenke: 1, s_kuehl: 1 }, stock }), city };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
await p.goto(URL0);
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, save);
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 60000 });
await p.waitForTimeout(3000);
const go = async (key, data) => {
  await p.evaluate(([k, d]) => { window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]);
  await p.waitForFunction((k) => window.__game.scene.isActive(k) && window.__game.scene.getScene(k).sys.settings.status === 5, key, { timeout: 20000 });
  await p.waitForTimeout(1300);
};

const bild = async (n) => { if (process.env.BILD) await p.screenshot({ path: `/tmp/t/bel_${fmt}_${n}.png` }); };
const stat = () => p.evaluate(() => ({ ...window.__belohnung }));
const S = (k) => `window.__game.scene.getScene('${k}')`;
// Bilder, die noch fliegen (oder liegen geblieben sind)
const rest = (k) => p.evaluate((k) => window.__game.scene.getScene(k).children.list.filter((o) => o.depth >= 300 && o.type === 'Image' && ['taler', 'stern_gold'].includes(o.texture.key)).length, k);
const until = (fn, ms = 9000) => p.waitForFunction(fn, null, { timeout: ms, polling: 30 }).then(() => true, () => false);

// ---------- 2. Karte ----------
await p.evaluate(`${S('Map')}.closeCard?.(false)`);
let a = await stat();
const vor = await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.src.collect = () => 250; const st = m.src.stadtkasse; let plus = 0; m.src.stadtkasse = () => st.call(m.src) + plus; const t = m.kasseText.text; plus = 250; m.collect('hof', { x: 200, y: 500 }); return { t, goal: m.kasse.goal, gleich: m.kasseText.text }; });
await p.waitForTimeout(350); await bild('karte');
check(vor.t === vor.gleich, 'Karte: Die Stadtkasse wartet auf die erste Münze', vor);
check(await until(() => { const m = window.__game.scene.getScene('Map'); return m.kasse.shown === m.kasse.goal && m.kasseText.text.replace(/\D/g, '') === String(m.kasse.goal); }), 'Karte: Danach steht der neue Stand da', await p.evaluate(`${S('Map')}.kasseText.text`));
let z = await stat();
check(z.flug > a.flug && z.stueck - a.stueck >= 8, 'Karte: Münzen sind geflogen', z);
await until(() => !window.__game.scene.getScene('Map').children.list.some((o) => o.type === 'Image' && o.texture.key === 'taler'));
check(await rest('Map') === 0, 'Karte: Keine Münze bleibt liegen');

// ---------- 1. Spieltag ----------
await go('Game');
await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.children.list.filter((o) => o.depth >= 1000 && o.type === 'Zone').forEach((o) => o); g.running = false; });
a = await stat();
const t0 = await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); const s = g.kasse.goal; const txt = g.talerText.text; g.earn(48, { x: 300, y: 400 }); return { vorher: s, txt, ziel: g.kasse.goal, gleich: g.talerText.text }; });
check(t0.ziel === t0.vorher + 48 && t0.gleich === t0.txt, 'Laden: Das Geld ist sofort verbucht, die Zahl wartet auf die Münzen', t0);
await p.waitForTimeout(380); await bild('laden');
check(await until(() => { const g = window.__game.scene.getScene('Game'); return g.talerText.text === String(g.kasse.goal); }), 'Laden: Die Kasse zeigt den neuen Stand', await p.evaluate(`${S('Game')}.talerText.text`));
await until(() => window.__game.scene.getScene('Game').imFlug === 0);
z = await stat();
check(z.stueck - a.stueck >= 5 && z.gelandet >= z.stueck && z.klang - a.klang === z.stueck - a.stueck, 'Laden: Jede Münze landet und klingt', { a, z });
a = await stat();
await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); for (let i = 0; i < 12; i++) g.earn(60, { x: 100 + i * 30, y: 500 }); });
const viele = await p.evaluate(`${S('Game')}.imFlug`);
check(viele <= 50, 'Laden: Viele Bestellungen auf einmal lassen nicht den ganzen Bildschirm voll Münzen fliegen', String(viele));
check(await until(() => { const g = window.__game.scene.getScene('Game'); return g.imFlug === 0 && g.talerText.text === String(g.kasse.goal); }), 'Laden: Auch danach stimmt die Kasse');
check(await rest('Game') === 0, 'Laden: Keine Münze bleibt liegen');
const minus = await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.m = { ...g.m, fines: true }; g.fine(10, 300, 400, 'Zu langsam!'); return g.talerText.text === String(g.kasse.goal); });
check(minus, 'Laden: Eine Strafe zählt sofort herunter');
// ---------- 6. Wechsel mitten im Flug ----------
await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.earn(48, { x: 300, y: 400 }); });
await p.waitForTimeout(150);
await go('Bauhof');
// ---------- 3. Bauhof ----------
const bau = await p.evaluate(() => { const s = window.__game.scene.getScene('Bauhof'); s.src.city.board[0] = { chain: 'holz', tier: 3 }; s.refresh(); const t = s.talerText.text; const r = s.sellRect; s.drop?.(0, r.centerX, r.centerY); return { t, sell: [r.centerX, r.centerY], cell: s.cellPos(0) }; });
a = await stat();
const tapAt = async (x, y) => p.evaluate(([x, y]) => { const c = window.__game.canvas.getBoundingClientRect(); const g = window.__game.scale; return [c.left + (x / g.width) * c.width, c.top + (y / g.height) * c.height]; }, [x, y]);
{
  const [x1, y1] = await tapAt(bau.cell.x, bau.cell.y); const [x2, y2] = await tapAt(...bau.sell);
  await p.mouse.move(x1, y1); await p.mouse.down(); await p.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 8 }); await p.mouse.move(x2, y2, { steps: 8 }); await p.waitForTimeout(120); await p.mouse.up();
}
await p.waitForTimeout(250); await bild('bauhof');
z = await stat();
check(z.flug === a.flug + 1, 'Bauhof: Eine verkaufte Kiste lässt Münzen fliegen', { a, z });
check(await until(() => { const s = window.__game.scene.getScene('Bauhof'); return s.talerText.text.replace(/\D/g, '') === String(Math.floor(s.src.taler())); }), 'Bauhof: Die Stadtkasse stimmt danach', bau.t);
// ---------- 4. Milchwache ----------
await go('Battle');
a = await stat();
await p.evaluate(() => { const s = window.__game.scene.getScene('Battle'); s.beute(80, true); s.src.addTaler?.(80); s.refresh(); });
await p.waitForTimeout(400); await bild('wache');
check(await until(() => { const s = window.__game.scene.getScene('Battle'); return s.kasse.shown === Math.floor(s.src.taler()) || s.kasse.shown === s.src.taler(); }), 'Milchwache: Die Beute kommt in der Kasse an');
check((await stat()).stueck - a.stueck >= 3, 'Milchwache: Münzen sind geflogen');
// ---------- 7. Kauf im Laden und Antwort auf jeden Tipp (seit 0.96) ----------
const leer = { rank: 13, total: 12, done: false, sahne: 0, stadt: 85, sorted: 214, tidy: 120, wrong: 3, served: 61, bonusSales: 22, missed: 2, soured: 3, made: 0, homemadeSold: 0, leftSour: 0, earned: 1240, bestCombo: 18, stars: 0, bonus: 120,
  penalty: 6, lost: 0, rent: 0, closed: false, bankrupt: false, pfand: 4, untidy: 0, kasse: 9, korb: 0, wishes: 0, wishTotal: 0, inspect: 0, goal: 900, goalBonus: 90, bioSold: 0, bioSour: 0, seal: 0, won: false, xp: 340, newSorts: [], auto: 88 };
await go('Shop', leer); await nachFeier(p);
const kauf = await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); return { taler: window.__save().taler, at: s.spots.kauf, wahl: s.wahl, u: JSON.stringify(window.__save().upgrades) }; });
check(kauf.wahl.startsWith('u:'), 'Ausbauen: Etwas Bezahlbares ist schon ausgewählt', kauf.wahl);
a = await stat();
{ const [x, y] = await tapAt(kauf.at.x, kauf.at.y); await p.mouse.click(x, y); }
await p.waitForTimeout(500); await bild('kauf');
z = await stat();
const da = await p.evaluate(() => ({ taler: window.__save().taler, u: JSON.stringify(window.__save().upgrades) }));
check(da.taler < kauf.taler && da.u !== kauf.u, 'Ausbauen: Der Kauf ist sofort verbucht', { vor: kauf.taler, nach: da.taler });
check(z.kauf === a.kauf + 1 && z.flug === a.flug + 1, 'Ausbauen: Die Taler fliegen zur gekauften Sache', { a, z });
check(z.tipp === a.tipp + 1, 'Ein Tipp gibt einen Ring', { a: a.tipp, z: z.tipp });
await p.waitForTimeout(1900);
check(await rest('Shop') === 0 && await p.evaluate(() => window.__game.scene.getScene('Cursor').children.list.filter((o) => o.visible && o.texture?.key.startsWith('tipp_')).length === 0), 'Danach ist nichts davon übrig');
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.restart(window.__game.scene.getScene('Shop').stats)); await p.waitForTimeout(500);
check((await stat()).kauf === z.kauf, 'Ohne neuen Kauf leuchtet nichts auf');
// ---------- 5. Weniger Bewegung ----------
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('milchwerk-save-v2')); s.calm = true; localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); });
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 60000 });
await go('Game');
if (await p.evaluate(() => window.__sehen.calmCount(40) === 10)) {
  a = await stat();
  const c = await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.earn(48, { x: 300, y: 400 }); return g.talerText.text === String(g.kasse.goal); });
  check(c && (await stat()).stueck - a.stueck === 1, 'Weniger Bewegung: ein Stück fliegt, die Zahl springt sofort');
} else check(false, 'Weniger Bewegung ist eingeschaltet');
check(!errs.length, 'Keine Fehler in der Konsole', errs.slice(0, 2));
console.log(fails.length ? `FEHLER: ${fails.length}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
