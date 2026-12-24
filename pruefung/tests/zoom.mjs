// Zoom-Grenze (0.51, von 0.86 bis 0.99.9 offen, seit 0.99.10 wieder da): Kein Weg führt unter die Grenze. Man sieht das eigene Viertel und
// seine Nachbarn, nie die ganze Karte und nie den Weitblick. Der Knopf mit der Karte öffnet die Übersicht (Hinfliegen, Einsammeln).
// Mausrad, Tasten, Controller, zwei Finger und der Knopf, in vier Sprachen.
//   node tests/zoom.mjs <port|land>     Bilder nach /tmp/t (Z<p|l>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden, bereit } from './_laden.mjs';
const [fmt = 'port'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `Z${fmt[0]}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, hasTouch: true });
// Ein Controller zum Ausprobieren: Er meldet sich nur, solange window.__pad gesetzt ist.
await ctx.addInitScript(() => { navigator.getGamepads = () => (window.__pad ? [window.__pad] : []); });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
await p.goto(URL0);
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const M = `window.__game.scene.getScene('Map')`;
const KEY = 'milchwerk-save-v2';
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); };
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (L, o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, lastAt: Date.now(), music: 0, sound: 0, lang: L, story: { prolog: 'gesehen', moments: [], notes: [], cards: [], handover: 99 }, ...shop({}), ...o });
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
const city = { goals: goals(0), shipped: ['hof'], rankMin: 0, feste: [], built: { kuhweide: 1, schreinerei: 1, bauernhaus: 3 }, lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'bauernhaus'] };
const seed = (s) => laden(p, KEY, s);
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(700); };
const probe = () => p.evaluate(`(() => { const s = ${M}.probe(); return { view: s.view, zMin: s.zMin, lod: s.lod }; })()`);
const calm = async () => { await p.evaluate(`(() => { const s = ${M}; if (s.card) s.closeCard(false); })()`); await p.waitForTimeout(300); };
const cardId = () => p.evaluate(`${M}.card ? ${M}.card.id : null`);
const texts = () => p.evaluate(`(() => { const out = []; const s = ${M}; const walk = (o, ox, oy) => { if (o.type === 'Text' && o.visible) { const bb = o.getBounds(); out.push({ t: o.text, x0: bb.x, x1: bb.right }); } if (o.list) o.list.forEach((c) => walk(c)); }; (s.card ? s.card.parts : []).forEach((o) => walk(o)); return out; })()`);
const sheetBox = () => p.evaluate(`(() => { const s = ${M}; const c = s.card && s.card.parts.find((o) => o.type === 'Container'); if (!c) return null; const g = c.list[0]; return { x0: c.x, x1: c.x + (${VW === 720} ? ${VW} - 24 : 620) }; })()`);
const above = (s, what) => check(s.view.z >= s.zMin - 0.002, `${what}: Zoom bleibt an der Grenze`, `z ${s.view.z.toFixed(3)} zMin ${s.zMin.toFixed(3)} ${s.lod}`);
const reset = async () => { await p.evaluate(`(() => { const s = ${M}; const q = s.t.quarters[0]; s.setView(q.mid.x, q.mid.y, 0.9); })()`); await p.waitForTimeout(250); };
const roundBtn = async (n) => p.evaluate(([n]) => { const s = window.__game.scene.getScene('Map'); const list = s.children.list.filter((o) => o.type === 'Container' && o.input && o.width === o.height && o.depth === 101 && o.x > s.scale.width / 2); list.sort((a, b) => b.y - a.y); const o = list[n]; return o ? { x: o.x, y: o.y } : null; }, [n]);

await seed(v3('de', { city }));
await mapReady();
await calm();
let s = await probe();
const q = await p.evaluate(`${M}.quarterZoom()`);
console.log('Start', JSON.stringify(s), 'Viertel-Zoom', q.toFixed(3));
const ganz = await p.evaluate(`${M}.zFit`);
check(s.zMin >= 0.49 && s.zMin <= 0.6 && s.zMin >= ganz * 1.8 && s.zMin < q, 'Grenze: weiter heraus als das Viertel, aber nie die ganze Karte', `${s.zMin.toFixed(3)}, Viertel ${q.toFixed(3)}, ganze Karte ${ganz.toFixed(3)}`);

// 1. Mausrad
await reset();
await p.mouse.move(VW / 2, VH / 2);
for (let k = 0; k < 40; k++) await p.mouse.wheel(0, 240);
await p.waitForTimeout(400);
s = await probe(); above(s, 'Mausrad');
check(Math.abs(s.view.z - s.zMin) < 0.005, 'Mausrad heraus endet genau an der Grenze', s.view.z.toFixed(3));
check(s.lod === 'mittel', 'An der Grenze stehen Häuser und Schilder, nicht der Weitblick', s.lod);
const eckig = await p.evaluate(`(() => { const s = ${M}; return s.t.quarters.filter((q) => { const o = s.toScreen(q.mid.x, q.mid.y); return o.x > 0 && o.x < s.scale.width && o.y > 72 && o.y < s.scale.height; }).length; })()`);
check(eckig <= 4, 'Höchstens vier der sieben Viertel sind zugleich im Bild', String(eckig));
await shot('1rad');

// 2. Tasten + und −
await reset();
for (let k = 0; k < 12; k++) { await p.keyboard.press('-'); await p.waitForTimeout(260); }
await p.waitForTimeout(300);
s = await probe(); above(s, 'Taste −');
await p.keyboard.press('+'); await p.waitForTimeout(400);
const s2 = await probe();
check(s2.view.z > s.view.z + 0.05, 'Taste + zoomt wieder hinein', s2.view.z.toFixed(3));

// 3. Controller: linke Schultertaste zoomt heraus
await reset();
await p.evaluate(() => { const btns = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); btns[4] = { pressed: true, value: 1 }; window.__pad = { id: 'test', index: 0, connected: true, axes: [0, 0, 0, 0], buttons: btns, mapping: 'standard', timestamp: 0 }; window.dispatchEvent(new Event('gamepadconnected')); });
await p.waitForTimeout(2500);
await p.evaluate(() => { window.__pad = null; });
s = await probe(); above(s, 'Controller');

// 4. Zwei Finger: auseinander und wieder zusammen, weit über die Grenze hinaus
await reset();
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((t, i) => ({ x: t[0], y: t[1], id: i + 1 })) });
const cx = VW / 2, cy = VH / 2 + 40;
await touch('touchStart', [[cx - 220, cy], [cx + 220, cy]]);
let minZ = 9;
for (let k = 1; k <= 14; k++) {
  const d = 220 - k * 14;
  await touch('touchMove', [[cx - d, cy], [cx + d, cy]]);
  await p.waitForTimeout(30);
  const z = (await probe()).view.z;
  minZ = Math.min(minZ, z);
}
const pinchLod = (await probe()).lod;
await touch('touchEnd', []);
await p.waitForTimeout(1200);
s = await probe(); above(s, 'Zwei Finger');
check(minZ >= 0.46 - 0.002 && minZ >= s.zMin * 0.85 - 0.002 && pinchLod === 'mittel', 'Beim Zusammenziehen gibt die Karte nur wenig nach, nie bis in den Weitblick', `${minZ.toFixed(3)} ${pinchLod}`);
await shot('2klein');

// 5. Der Knopf mit der Karte öffnet die Übersicht
const kb = await roundBtn(1);
check(!!kb, 'Knopf mit der Karte unten rechts');
await tap(kb); await p.waitForTimeout(900);
check((await cardId()) === 'uebersicht', 'Der Knopf öffnet die Übersicht', String(await cardId()));
s = await probe(); above(s, 'Knopf');
let ov = await p.evaluate(`${M}.overviewBtns`);
check(ov.filter((o) => o.kind === 'fly').length === 8, 'Übersicht: acht Zeilen (sieben Viertel und das Milchwerk) mit „Hinfliegen“', JSON.stringify(ov.map((o) => o.kind + ':' + o.id)));
check(ov.some((o) => o.kind === 'collect' && o.id === 'hof'), 'Im Hofviertel wartet Ware: „Einsammeln“');
await shot('3uebersicht');

// 6. Einsammeln über die Übersicht
const before = await p.evaluate(() => JSON.parse(JSON.stringify(window.__save().city)));
await tap(ov.find((o) => o.kind === 'collect' && o.id === 'hof')); await p.waitForTimeout(900);
const after = await p.evaluate(() => JSON.parse(JSON.stringify(window.__save().city)));
check((after.made.kuhweide || 0) < 1 && (after.stock.rohmilch || 0) > (before.stock.rohmilch || 0), 'Einsammeln holt die Ware des Viertels ins Stadtlager', JSON.stringify([before.made, after.stock]));
ov = await p.evaluate(`${M}.overviewBtns`);
check((await cardId()) === 'uebersicht' && !ov.some((o) => o.kind === 'collect' && o.id === 'hof'), 'Die Übersicht steht danach neu da, ohne „Einsammeln“ im Hofviertel');

// 7. Hinfliegen: Ein Tipp auf das Dorfviertel fliegt dorthin
const dorf = ov.find((o) => o.kind === 'fly' && o.id === 'dorf');
await tap(dorf); await p.waitForTimeout(1200);
s = await probe();
const qm = await p.evaluate(`(() => { const q = ${M}.t.quarters[1]; return q.mid; })()`);
check((await cardId()) === null && Math.hypot(s.view.x - qm.x, s.view.y - qm.y) < 260, 'Hinfliegen schließt die Übersicht und landet im Dorfviertel', JSON.stringify([s.view, qm]));
check(s.view.z >= q - 0.01, 'Dort zeigt die Karte das Viertel', s.view.z.toFixed(3));
await shot('4dorf');
const werk = await (async () => { await tap(kb); await p.waitForTimeout(800); return (await p.evaluate(`${M}.overviewBtns`)).find((o) => o.id === 'werk'); })();
await tap(werk); await p.waitForTimeout(1200);
s = await probe();
const wm = await p.evaluate(`${M}.t.werk.at`);
check(Math.abs(s.view.x - wm.x) < 300 && Math.abs(s.view.y - wm.y) < 400, 'Hinfliegen zum Milchwerk', JSON.stringify([s.view, wm]));

// 7b. Runde Knöpfe (seit 0.99.3): Mit den Fingern stehen rechts nur zwei. Mit der Maus kommen „+“ und „−“ dazu, das prüft menue.mjs.
check(!!(await roundBtn(1)) && !(await roundBtn(2)), 'Am Handy stehen rechts nur zwei runde Knöpfe: eigener Markt und Übersicht');

// 8. Die Übersicht in vier Sprachen: Kein Text ragt über das Blatt
for (const L of ['de', 'en', 'es', 'ru']) {
  await seed(v3(L, { city }));
  await mapReady(); await calm();
  await p.evaluate(`${M}.openOverview(false)`); await p.waitForTimeout(500);
  const box = await sheetBox();
  const tx = await texts();
  const out = tx.filter((t) => t.x0 < box.x0 + 8 || t.x1 > box.x1 - 8);
  check(tx.length >= 18 && !out.length, `Übersicht auf ${L}: ${tx.length} Texte, keiner ragt hinaus`, JSON.stringify(out.slice(0, 4)));
  await shot(`5uebersicht_${L}`);
  // Bild beim kleinsten Zoom
  await calm();
  await p.evaluate(`(() => { const s = ${M}; const q = s.t.quarters[0]; s.setView(q.mid.x, q.mid.y - 400, 0.05); })()`); await p.waitForTimeout(800);
  s = await probe(); above(s, `setView auf ${L}`);
  if (L === 'de') await shot('6kleinster_zoom');
}

// 9. Gespeicherter Blick beim Laden: ein alter, weiter Blick wird auf die Grenze gehoben
await p.evaluate(() => localStorage.setItem('milchwerk-town-view-v1', JSON.stringify({ x: 2000, y: 2000, z: 0.2 })));
await p.reload(); await bereit(p, 1300); await mapReady();
s = await probe(); above(s, 'Gespeicherter Blick');

const miss = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(!miss.length, 'Keine fehlenden Texte', JSON.stringify(miss));
check(!errs.length, 'Keine Fehler in der Konsole', JSON.stringify(errs.slice(0, 3)));
console.log('missing', JSON.stringify(miss));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
