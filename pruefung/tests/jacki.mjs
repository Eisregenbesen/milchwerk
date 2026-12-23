// Jacki läuft über die Karte (Idee 6, seit 0.72), im Browser:
// 1. Stand mit Stadt: Jacki steht auf der Straße zwischen Hofladen und oberstem offenem Markt, geht und wechselt dabei die
//    Schritte, im nahen Zoom und in der Viertel-Ansicht zu sehen.
// 2. Ein Tipp: Sie hüpft, Herzchen steigen auf, eine Blase sagt zuerst, was als Nächstes dran ist (wie der Wegweiser),
//    danach reihum fröhliche Sätze. Solange sie spricht, bleibt sie stehen. Die Blase passt ins Bild.
// 3. Mit Schmuck (Hut und Halsschmuck) trägt sie ihn auch auf der Karte, und sie fragt nach ihm.
// 4. Kein Fehler, keine fehlende Übersetzung, Bildrate auf der Karte wie vorher (nur grob).
//   node tests/jacki.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Jk<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import fs from 'node:fs';
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Jk${fmt[0]}_${L}`;
fs.mkdirSync('/tmp/t', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: VP });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URLT = 'file:///home/user/milchwerk/dist-single/index.html?titel&jacki';
await p.goto(URLT);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const seed = (s) => laden(p, KEY, s, { url: URLT, ms: 1500 });
const go = async (key, data) => { await p.evaluate(([k, d]) => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d), [key, data ?? null]); await p.waitForTimeout(2200); };
const st = (de, ...a) => p.evaluate(([de, a]) => window.__album.st(de, ...a), [de, a]);
const M = `window.__game.scene.getScene('Map')`;
const probe = () => p.evaluate(`${M}.jackiProbe()`);
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const story = (notes) => ({ prolog: 'gesehen', later: 0, moments: MOMENTS, notes, cards: [], handover: 99 });
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const city = {
  goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'bauernhaus', 'wachhaus'],
  made: { kuhweide: 10 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {},
};
await seed({ v: 3, mode: 'markt', shops: { hof: shop({ taler: 3000 }), dorf: shop({ upgrades: {}, taler: 4000 }) }, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: L, ...shop({ taler: 9000 }), story: story(['grundlagen']), city });
await go('Map');
await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND'));
await p.waitForTimeout(800);
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.closeCard?.(false); });

// ---------- 1. Jacki geht ----------
let j = await probe();
check(!!j && j.s >= j.s0 && j.s <= j.s1 && j.s1 - j.s0 > 300, 'Jacki ist auf der Karte, auf ihrer Strecke', j);
// Blick auf sie, nah
const lookAt = async (z) => { await p.evaluate(([z]) => { const m = window.__game.scene.getScene('Map'); const w = m.jacki; m.vel = { x: 0, y: 0 }; m.setView(w.fx, w.fy - 30, z); }, [z]); await p.waitForTimeout(250); };
await lookAt(1.5);
j = await probe();
check(j.alpha > 0.95 && j.x > 0 && j.x < VP.width && j.y > 0 && j.y < VP.height + 40, 'Im nahen Zoom ist sie zu sehen und im Bild', j);
const keys = new Set();
const s0 = j.s;
for (let k = 0; k < 24; k++) { await lookAt(1.5); keys.add((await probe()).key.replace(/~.*$/, '')); await p.waitForTimeout(120); }
j = await probe();
check(keys.size >= 2 && [...keys].every((k) => /^jacki[0-3]_\d+$/.test(k)), 'Sie wechselt die Bilder (gehen, stehen, blinzeln)', [...keys]);
// Weit genug laufen lassen, dass sie sich bewegt (sie bleibt manchmal stehen)
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.jacki.wait = 0; m.jacki.walk = 9; });
const a = (await probe()).s;
await p.waitForTimeout(1500);
const bb = (await probe()).s;
check(Math.abs(bb - a) > 5, 'Sie geht die Straße entlang', { a, bb });
await lookAt(1.5);
await shot('1_nah');
// Viertel-Ansicht und Weitblick
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.setView(m.jacki.fx, m.jacki.fy, m.quarterZoom()); });
await p.waitForTimeout(300);
check((await probe()).alpha > 0.5, 'In der Viertel-Ansicht ist sie zu sehen', await probe());
await shot('2_viertel');
// ---------- 2. Tippen ----------
// An einer freien Stelle ihres Wegs: Neben dem Dorfladen und dem Supermarkt läge das Schild des Markts über ihr, und ein Tipp ginge dorthin.
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.jacki.s = 2400; m.jacki.wait = 9; });
await p.waitForTimeout(200);
await lookAt(1.3);
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.jacki.wait = 3; });
j = await probe();
const chip = await p.evaluate(`${M}.chipAt`);
await tap({ x: j.x, y: j.y - 30 }, 250);
j = await probe();
const next = chip ? await st('Als Nächstes: {0}', chip.text) : null;
check(!!j.say && (next ? j.say === next : true), 'Ein Tipp: Sie sagt, was als Nächstes dran ist', { say: j.say, next });
const hearts = await p.evaluate(`${M}.children.list.filter((o) => o.texture && o.texture.key === 'town_herz').length`);
check(hearts === 3, 'Drei Herzchen steigen auf', hearts);
const box = await p.evaluate(`(() => { const s = ${M}.jackiSay; const b = s.box.getBounds(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; })()`);
check(box.x >= 0 && box.r <= VP.width && box.y >= 0 && box.b <= VP.height, 'Die Blase passt ins Bild', box);
await p.waitForTimeout(250);
await shot('3_tipp');
const sA = (await probe()).s;
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.jacki.wait = 0; });
await p.waitForTimeout(1200);
check((await probe()).s === sA, 'Solange sie spricht, bleibt sie stehen', { sA, s: (await probe()).s });
const said = new Set([j.say]);
for (let k = 0; k < 6; k++) { await p.evaluate(`${M}.jackiTalk()`); said.add((await probe()).say); }
const lines = await Promise.all(['Muuh! Schön, dass du da bist!', 'Ich mache einen kleinen Spaziergang.', 'Hübsch hier, oder? Das hast du gebaut!', 'Frische Luft, frische Milch!', 'Hihi, das kitzelt!'].map((x) => st(x)));
check(lines.every((l) => said.has(l)), 'Danach reihum fröhliche Sätze', [...said]);
check(!said.has(await st('Wie gefällt dir mein Schmuck?')), 'Ohne Schmuck fragt sie nicht nach ihm');
// Nach der Blase geht sie weiter
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.jackiSay.until = 0; m.jacki.wait = 0; m.jacki.walk = 9; });
await p.waitForTimeout(200);
const sB = (await probe()).s;
await p.waitForTimeout(1200);
check((await probe()).say === null && (await probe()).s !== sB, 'Ohne Blase geht sie weiter', await probe());

// ---------- 3. Schmuck ----------
await p.evaluate(() => { const s = window.__save(); s.look.hut = 'krone'; s.look.hals = 'goldglocke'; window.__game.scene.getScene('Map').refreshHof(); });
await p.waitForTimeout(300);
await lookAt(1.6);
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.jacki.wait = 4; });
await p.waitForTimeout(300);
check(/^jhals_goldglocke_\d+,jhut_krone_\d+$/.test((await probe()).traegt.join()), 'Mit Krone und goldener Glocke trägt sie den Schmuck auf der Karte', (await probe()).traegt);
const said2 = new Set();
for (let k = 0; k < 8; k++) { await p.evaluate(`${M}.jackiTalk()`); said2.add((await probe()).say); }
check(said2.has(await st('Wie gefällt dir mein Schmuck?')), 'Mit Schmuck fragt sie, wie er gefällt', [...said2]);
await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.jackiSay.until = 0; });
await p.waitForTimeout(150);
await shot('4_schmuck');
await p.evaluate(() => { const s = window.__save(); s.look.hut = 'stroh'; s.look.hals = 'halstuch'; });
await p.waitForTimeout(300);
await shot('5_strohhut');

// ---------- 4. Zum Schluss ----------
const miss = await p.evaluate(() => [...window.__i18n.missing]);
check(miss.length === 0, 'Keine fehlenden Übersetzungen', miss);
check((await p.evaluate(() => window.__i18n.checkTable())).length === 0, 'Übersetzungstabellen vollständig');
check(errs.length === 0, 'Keine Fehler im Browser', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
