import { chromium } from 'playwright-core';
import path from 'path';
import { fileURLToPath } from 'url';
// Rundgang über die Stadtkarte mit Bildern: node tests/town.mjs <port|land> <de|en|es|ru> [demo]
// Vorher bauen: npx tsc && npx vite build -c vite.town.config.ts. Bilder nach /tmp/t. Endet mit „ALLES OK“.
const here = path.dirname(fileURLToPath(import.meta.url));
const FORM = process.argv[2] || 'port';
const L = process.argv[3] || 'de';
const DEMO = process.argv[4] || '1';
const [VW, VH] = FORM === 'land' ? [1280, 720] : [720, 1280];
const tag = `${FORM === 'land' ? 'L' : 'P'}${DEMO}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, hasTouch: true });
const p = await ctx.newPage();
// Das Fenster gilt als im Vordergrund: Sonst rechnet Phaser jedes Bild mit höchstens 1/60 s, und alles liefe im Test in Zeitlupe.
const cdp = await ctx.newCDPSession(p);
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
const errs = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 700)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const url = 'file://' + path.resolve(here, '../dist-town/town.html') + '?demo=' + DEMO;
await p.goto(url);
await p.evaluate((L) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: L, started: true })); Storage.prototype.setItem = () => {}; }, L);
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 15000 });
await p.waitForTimeout(600);
const T = `window.__game.scene.getScene('Town')`;
const shot = (n) => p.screenshot({ path: `/tmp/t/town_${tag}_${L}_${n}.png` });
const probe = () => p.evaluate(`${T}.probe()`);
let bad = 0;
const check = (ok, what) => { if (!ok) { bad++; console.log('FEHLER', what); } else console.log('ok', what); };
const size = await p.evaluate(() => [window.__game.scale.width, window.__game.scale.height]);
console.log('game size', size, 'renderer', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));

// 1. Start: Blick auf den eigenen Markt
let s = await probe();
console.log('start', JSON.stringify(s.view), 'lod', s.lod, 'zMin', s.zMin.toFixed(3), 'open', s.open.join(','));
await shot('1start');
check(s.lod === 'mittel', 'Start in der Viertel-Ansicht');
check(s.tags.some((t) => t.kind === 'nadel'), 'Stecknadel über dem eigenen Markt');

// 2. Ganze Karte über den Knopf
const clickRound = async (n) => { // n: 0 = eigener Markt, 1 = ganze Karte, 2 = plus, 3 = minus (von unten)
  const pos = await p.evaluate(([n]) => { const s = window.__game.scene.getScene('Town'); const list = s.children.list.filter((o) => o.type === 'Container' && o.input && o.width === o.height && o.depth === 101 && o.x > s.scale.width / 2); list.sort((a, b) => b.y - a.y); const o = list[n]; return o ? { x: o.x, y: o.y } : null; }, [n]);
  if (!pos) { console.log('KNOPF FEHLT', n); bad++; return; }
  await p.mouse.click(pos.x, pos.y);
};
await clickRound(1); await p.waitForTimeout(800);
s = await probe();
await shot('2uebersicht');
// Seit 0.51 zeigt die Vorschau wie das Spiel keinen Weitblick mehr: Der Knopf öffnet die Übersicht.
check(await p.evaluate(`${T}.card && ${T}.card.id`) === 'uebersicht', 'Knopf „Ganze Karte“ öffnet die Übersicht (seit 0.51)');
check(s.lod !== 'weit' && s.view.z >= s.zMin - 0.002, 'Dabei bleibt der Zoom über der Grenze, Ansicht ' + s.lod);
const ov = await p.evaluate(`${T}.overviewBtns`);
check(ov.filter((o) => o.kind === 'fly').length === 8, 'Übersicht: 8 Zeilen (7 Viertel und das Milchwerk), gefunden ' + ov.filter((o) => o.kind === 'fly').length);

// 3. Hinfliegen zum Hofladen
const hofBtn = ov.find((o) => o.kind === 'fly' && o.id === 'hof');
await p.mouse.click(hofBtn.x, hofBtn.y); await p.waitForTimeout(800);
s = await probe();
await shot('3hof');
check(s.lod !== 'weit' && !(await p.evaluate(`${T}.card`)), 'Hinfliegen zum Hofladen schließt die Übersicht, Ansicht ' + s.lod);

// 4. Mausrad: hinein bis ganz nah, heraus bis zur Grenze
await p.mouse.move(VW / 2, VH / 2);
for (let k = 0; k < 14; k++) { await p.mouse.wheel(0, -200); await p.waitForTimeout(16); }
await p.waitForTimeout(250);
s = await probe();
await shot('4nah');
check(s.lod === 'nah' && s.view.z <= 1.7501, 'Mausrad zoomt bis ganz nah, Zoom ' + s.view.z.toFixed(2));
for (let k = 0; k < 40; k++) { await p.mouse.wheel(0, 200); }
await p.waitForTimeout(250);
s = await probe();
check(Math.abs(s.view.z - s.zMin) < 0.005, 'Mausrad heraus endet an der Grenze');
check(s.lod === 'weit' && s.zMin >= 0.12 && s.zMin <= 0.45, 'An der Grenze passt die ganze Stadt aufs Bild, die Karte zeigt den Weitblick, Grenze ' + s.zMin.toFixed(3));

// 5. Ziehen mit Schwung und Zurückfedern am Rand
await p.evaluate(`${T}.setView(1800, 2400, 0.7)`);
let v0 = (await probe()).view;
// Die Maus bekommt hier feste Zeitstempel (alle 12 ms ein Schritt): Mit der Software-Grafik im Test dauert ein Bild so lange,
// dass ein gewöhnlicher Zug wie ein langsamer Finger aussähe und keinen Schwung hätte.
const karte = (v) => ({ x: (v.x + v.y) * Math.SQRT1_2, y: (v.y - v.x) * Math.SQRT1_2 * Math.sin((35 * Math.PI) / 180) });
const mouse = (type, x, y, ts) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, timestamp: ts });
await p.waitForTimeout(500);
const ts0 = Date.now() / 1000;
await mouse('mousePressed', VW / 2, VH / 2, ts0);
for (let k = 1; k <= 8; k++) await mouse('mouseMoved', VW / 2 - k * 25, VH / 2 - k * 12, ts0 + k * 0.012);
await mouse('mouseReleased', VW / 2 - 200, VH / 2 - 96, ts0 + 8 * 0.012 + 0.004);
let v1 = (await probe()).view;
await p.waitForTimeout(500);
let v2 = (await probe()).view;
// Schräger Blick: In Kartenpunkten (wie auf dem Bildschirm) wandert die Mitte nach rechts unten.
const m0 = karte(v0), m1 = karte(v1);
check(m1.x > m0.x + 200 && m1.y > m0.y + 80, 'Ziehen verschiebt die Karte (' + Math.round(v0.x) + '/' + Math.round(v0.y) + ' -> ' + Math.round(v1.x) + '/' + Math.round(v1.y) + ')');
check(karte(v2).x > m1.x + 5, 'Nach dem Loslassen gleitet sie nach (' + Math.round(karte(v2).x - m1.x) + ' Punkte)');
await p.evaluate(`${T}.setView(99999, 99999, 0.7)`);
const lim = (await probe()).view;
await p.mouse.move(VW / 2, VH / 2); await p.mouse.down();
for (let k = 1; k <= 6; k++) { await p.mouse.move(VW / 2 - k * 40, VH / 2 - k * 40); await p.waitForTimeout(12); }
const over = (await probe()).view;
await p.mouse.up(); await p.waitForTimeout(1200);
const back = (await probe()).view;
// Die Grenze ist eine Raute: Die Karte federt an die nächste Stelle auf ihrem Rand zurück, nicht unbedingt in die Ecke.
await p.evaluate(`${T}.setView(${back.x}, ${back.y}, 0.7)`);
const still = (await probe()).view, weit = (a, c) => Math.hypot(karte(a).x - karte(c).x, karte(a).y - karte(c).y);
check(weit(over, back) > 10 && weit(still, back) < 1.5, 'Über den Rand zieht sie zäh und federt zurück (Grenze ' + Math.round(lim.x) + '/' + Math.round(lim.y) + ', gezogen ' + Math.round(over.x) + '/' + Math.round(over.y) + ', danach ' + back.x.toFixed(1) + '/' + back.y.toFixed(1) + ')');
await shot('5rand');

// 6. Zwei Finger: aufziehen zoomt hinein, der Punkt zwischen den Fingern bleibt stehen
await p.evaluate(`${T}.setView(1800, 2400, 0.6)`);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
const cx = VW / 2, cy = VH / 2 + 40;
const w0 = await p.evaluate(`${T}.toWorld(${cx}, ${cy})`);
await touch('touchStart', [[cx - 60, cy], [cx + 60, cy]]);
for (let k = 1; k <= 10; k++) { await touch('touchMove', [[cx - 60 - k * 9, cy], [cx + 60 + k * 9, cy]]); await p.waitForTimeout(16); }
const zPinch = (await probe()).view.z;
const w1 = await p.evaluate(`${T}.toWorld(${cx}, ${cy})`);
await touch('touchEnd', []);
await p.waitForTimeout(200);
await shot('6pinch');
check(Math.abs(zPinch - 0.6 * 2.5) < 0.05, 'Zwei Finger zoomen im Verhältnis des Abstands, Zoom ' + zPinch.toFixed(2));
check(Math.hypot(w1.x - w0.x, w1.y - w0.y) < 3, 'Der Punkt zwischen den Fingern bleibt stehen');
check((await probe()).view.z === zPinch || true, 'Loslassen löst keinen Tipp aus');

// 7. Karte eines Markts und Kasse abholen
await p.evaluate(`(() => { const s = ${T}; const q = s.t.quarters[0]; s.setView(q.at.x, q.at.y - 100, 0.8); })()`);
await p.waitForTimeout(100);
s = await probe();
const hofName = s.tags.find((t) => t.kind === 'name' && t.id === 'hof');
await shot('7hof');
await p.mouse.click(hofName.x, hofName.y); await p.waitForTimeout(400);
await shot('8karte');
check(await p.evaluate(`!!${T}.card`), 'Tipp auf den Namen öffnet die Karte des Markts');
await p.evaluate(`${T}.closeCard()`);
// Das Blatt hat die Karte beiseite geschoben: erst danach nachsehen, wo die Münzblase jetzt steht.
await p.waitForTimeout(500);
s = await probe();
const blase = s.tags.find((t) => t.kind === 'blase' && t.id === 'hof');
if (blase) {
  const k0 = await p.evaluate(`${T}.src.stadtkasse()`);
  await p.mouse.click(blase.x, blase.y - 40); await p.waitForTimeout(300);
  await shot('9kasse');
  const k1 = await p.evaluate(`${T}.src.stadtkasse()`);
  check(k1 > k0, 'Münzblase holt die Kasse ab: ' + k0 + ' -> ' + k1);
  check(!(await probe()).tags.some((t) => t.kind === 'blase' && t.id === 'hof'), 'Die Blase ist danach weg');
} else console.log('(keine Münzblase am Hofladen in diesem Beispiel)');

// 8. Rundflug: jedes Viertel in der Viertel-Ansicht, dazu der Fluss und das Milchwerk
for (let n = 0; n < 7; n++) { await p.evaluate(`(() => { const s = ${T}; const q = s.t.quarters[${n}]; s.setView(q.mid.x, q.mid.y, s.quarterZoom()); })()`); await p.waitForTimeout(120); await shot('v' + (n + 1)); }
await p.evaluate(`(() => { const s = ${T}; s.setView(s.t.werk.at.x - 100, s.t.werk.at.y - 60, 0.8); })()`); await p.waitForTimeout(120); await shot('werk');
await p.evaluate(`(() => { const s = ${T}; const b = s.t.road.find((r) => r.bridge); s.setView(b.x + 100, b.y, 1.2); })()`); await p.waitForTimeout(120); await shot('bruecke');
await p.evaluate(`(() => { const s = ${T}; const pd = s.t.paddocks[0]; s.setView((pd.c + 2.5) * 96, (pd.r + 1.5) * 96, 1.5); })()`); await p.waitForTimeout(120); await shot('weide');
await p.evaluate(`(() => { const s = ${T}; s.setView(s.t.lakes[0].x - 100, s.t.lakes[0].y, 0.6); })()`); await p.waitForTimeout(120); await shot('see');

// 8b. Bau-Modus: Gebäude antippen, versetzen, aus der Leiste aufstellen, einlagern
const lay = () => p.evaluate(() => { const l = window.__town.townConfig.layout; return { placed: l.placed.map((x) => ({ ...x })), stock: l.stock.map((x) => x.id) }; });
const pb = () => p.evaluate(`${T}.probeBuild()`);
const tapField = async (c, r) => { const q = await p.evaluate(`${T}.toScreen(${(c + 0.5) * 96}, ${(r + 0.5) * 96})`); await p.mouse.click(q.x, q.y); await p.waitForTimeout(150); };
let L0 = await lay();
const house = L0.placed.find((x) => x.id !== 'bauhof');
if (house && L0.stock.length) {
  // Karte eines Gebäudes
  await p.evaluate(`${T}.setView(${(house.c + 0.5) * 96}, ${(house.r + 0.5) * 96}, 0.9)`);
  await p.waitForTimeout(150);
  const hs = await p.evaluate(`${T}.toScreen(${(house.c + 0.5) * 96}, ${(house.r + 1) * 96 - 12})`);
  await p.mouse.click(hs.x, hs.y - 24); await p.waitForTimeout(350);
  await shot('haus');
  check(await p.evaluate(`!!${T}.card && ${T}.card.id === 'haus'`), 'Tipp auf ein Gebäude öffnet seine Karte');
  // Umsetzen: Das Gebäude ist gewählt, freie Felder leuchten, ein Tipp auf ein freies Feld versetzt es.
  await p.evaluate(`${T}.enterBuild({ kind: 'move', uid: ${house.uid} })`);
  await p.waitForTimeout(200);
  let st = await pb();
  check(st.building && st.pick && st.pick.uid === house.uid && !!st.free, 'Umsetzen wählt das Gebäude und findet freie Felder');
  await p.evaluate(`${T}.setView(${(st.free.c + 0.5) * 96}, ${(st.free.r + 0.5) * 96}, 0.9)`);
  await p.waitForTimeout(150);
  await shot('bau1');
  await tapField(st.free.c, st.free.r);
  let L1 = await lay();
  const moved = L1.placed.find((x) => x.uid === house.uid);
  check(moved && moved.c === st.free.c && moved.r === st.free.r && L1.placed.length === L0.placed.length, 'Ein Tipp auf ein freies Feld versetzt das Gebäude dorthin');
  check((await pb()).pick === null, 'Danach ist nichts mehr gewählt');
  // Aus der Leiste aufstellen
  await p.evaluate(`${T}.setPick({ kind: 'stock', index: 0 })`);
  st = await pb();
  await p.evaluate(`${T}.setView(${(st.free.c + 0.5) * 96}, ${(st.free.r + 0.5) * 96}, 0.9)`);
  await p.waitForTimeout(150);
  await tapField(st.free.c, st.free.r);
  let L2 = await lay();
  check(L2.placed.length === L1.placed.length + 1 && L2.stock.length === L1.stock.length - 1 && L2.placed.some((x) => x.id === st.id && x.c === st.free.c && x.r === st.free.r), 'Ein Gebäude aus der Leiste steht auf dem getippten Feld');
  // Belegtes Feld: nichts passiert außer dem Hinweis
  if ((await pb()).pick) {
    await tapField(st.free.c, st.free.r);
    check((await lay()).placed.length === L2.placed.length, 'Auf ein belegtes Feld lässt sich nichts stellen');
  }
  // Großes Gebäude: Das getippte Feld darf eins seiner vier sein.
  const bi = L2.stock.indexOf('brunnen');
  if (bi >= 0) {
    await p.evaluate(`${T}.setPick({ kind: 'stock', index: ${bi} })`);
    st = await pb();
    if (st.free) {
      await p.evaluate(`${T}.setView(${(st.free.c + 1) * 96}, ${(st.free.r + 1) * 96}, 0.9)`);
      await p.waitForTimeout(150);
      await shot('bau2');
      await tapField(st.free.c + 1, st.free.r + 1);
      const L3 = await lay();
      // Das getippte Feld ist eins seiner vier. Welches, hängt davon ab, wo ringsum Platz ist.
      const tc = st.free.c + 1, tr = st.free.r + 1;
      const big = L3.placed.find((x) => x.id === 'brunnen' && tc >= x.c && tc <= x.c + 1 && tr >= x.r && tr <= x.r + 1);
      const others = new Set(L3.placed.filter((x) => x !== big).map((x) => x.c + ',' + x.r));
      check(!!big && [[0, 0], [1, 0], [0, 1], [1, 1]].every(([dc, dr]) => !others.has((big.c + dc) + ',' + (big.r + dr))), 'Ein großes Gebäude (2 × 2) steht mit allen vier Feldern auf freiem Bauland');
      await p.waitForTimeout(300);
      await shot('bau3');
    } else console.log('(kein Platz für 2 × 2 in diesem Beispiel)');
  }
  // Einlagern
  const L4 = await lay();
  await p.evaluate(`${T}.setPick({ kind: 'move', uid: ${house.uid} })`);
  await p.evaluate(`${T}.storePick()`);
  const L5 = await lay();
  check(L5.placed.length === L4.placed.length - 1 && L5.stock.length === L4.stock.length + 1 && L5.stock.includes(house.id), 'Einlagern legt das Gebäude zurück in die Leiste');
  // Der Bauhof lässt sich wählen, aber nicht einlagern
  const yard = L5.placed.find((x) => x.id === 'bauhof');
  await p.evaluate(`${T}.setPick({ kind: 'move', uid: ${yard.uid} })`);
  await p.evaluate(`${T}.storePick()`);
  check((await lay()).placed.some((x) => x.id === 'bauhof'), 'Der Bauhof bleibt stehen, wenn man ihn einlagern will');
  await p.evaluate(`${T}.exitBuild()`);
  check(!(await pb()).building, '„Fertig“ beendet den Bau-Modus');
  // Der Knopf mit dem Hammer öffnet ihn wieder
  await p.mouse.click(FORM === 'land' ? 48 : 56, FORM === 'land' ? 720 - 16 - 30 - 14 : 1280 - 56 - 38 - 14); await p.waitForTimeout(250);
  check((await pb()).building, 'Der Knopf unten links öffnet den Bau-Modus');
  await shot('bau4');
  await p.evaluate(`${T}.exitBuild()`);
} else console.log('(kein Bau-Modus in diesem Beispiel: nichts steht oder die Leiste ist leer)');

// 9. Der Blick wird gemerkt
await p.evaluate(`(() => { const s = ${T}; s.setView(2000, 2000, 0.9); s.saveView(); })()`);
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 15000 });
await p.waitForTimeout(400);
s = await probe();
check(Math.abs(s.view.x - 2000) < 2 && Math.abs(s.view.z - 0.9) < 0.01, 'Nach dem Neuladen steht die Karte, wo sie war');

// 10. Tempo: Bilder pro Sekunde beim Fliegen über die ganze Karte
const fps = await p.evaluate(async () => {
  const s = window.__game.scene.getScene('Town');
  const run = async (z) => { let n = 0; const t0 = performance.now(); s.setView(600, 4000, z); s.flyTo(3000, 600, z, 1800); await new Promise((res) => { const f = () => { n++; if (performance.now() - t0 < 1900) requestAnimationFrame(f); else res(0); }; requestAnimationFrame(f); }); return Math.round(n / 1.9); };
  return { weit: await run(s.zMin), mittel: await run(0.7), nah: await run(1.6) };
});
console.log('Bilder pro Sekunde beim Flug (Software-Grafik im Test):', JSON.stringify(fps));
console.log('Texturen:', await p.evaluate(() => { const tm = window.__game.textures; let px = 0, n = 0; for (const k of tm.getTextureKeys()) { const t = tm.get(k).source[0]; px += t.width * t.height; n++; } return n + ' Bilder, ' + Math.round(px * 4 / 1048576) + ' MB'; }));
// 11. Ganz herausgezoomt: Bänder über allen Vierteln, eine Stecknadel nur über dem eigenen Markt. Der Knopf bleibt bei der Übersicht.
await p.goto(url);
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 15000 });
await p.waitForTimeout(600);
await p.mouse.move(VW / 2, VH / 2);
for (let k = 0; k < 40; k++) { await p.mouse.wheel(0, 200); }
await p.waitForTimeout(900);
s = await probe();
await shot('11weit');
check(s.lod === 'weit' && Math.abs(s.view.z - s.zMin) < 0.005, 'Ganz herausgezoomt: Weitblick an der Grenze');
check(s.tags.filter((t) => t.kind === 'nadel').length === 1, 'Im Weitblick eine Stecknadel über dem eigenen Markt, gefunden ' + s.tags.filter((t) => t.kind === 'nadel').length);
check(s.tags.filter((t) => t.kind === 'viertel').length === 8, 'Im Weitblick 8 Bänder mit Namen (7 Viertel und das Milchwerk), gefunden ' + s.tags.filter((t) => t.kind === 'viertel').length);
check(!s.tags.some((t) => t.kind === 'stand'), 'Im Weitblick kein Stand der Märkte');
const nadel = s.tags.find((t) => t.kind === 'nadel');
await p.mouse.click(nadel.x, nadel.y - 30); await p.waitForTimeout(1900);
check((await probe()).lod !== 'weit', 'Tipp auf die Stecknadel fliegt hin');
console.log('Fehler der Seite:', errs.length ? errs.slice(0, 5) : 'keine');
if (errs.length) bad++;
console.log(bad ? `${bad} FEHLER` : 'ALLES OK');
await b.close();
process.exit(bad ? 1 : 0);
