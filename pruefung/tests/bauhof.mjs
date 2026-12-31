// Bauhof-Testseite: node tests/bauhof.mjs <de|en|es|ru>   (VW/VH ändern die Fenstergröße)
// Vorher bauen: npx tsc && npx vite build -c vite.bauhof.config.ts
import { chromium } from 'playwright-core';
const L = process.argv[2] || 'de';
const VW = +(process.env.VW || 450), VH = +(process.env.VH || 800);
const tag = process.env.TAG || (VW > VH ? 'bhq' : 'bh');
const FILE = process.env.FILE || new URL('../dist-bauhof/bauhof.html', import.meta.url).href;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 700)); });
// Beim allerersten Laden ist die Musik noch an, und neben dieser Seite liegt kein Musikpaket: Das zählt nicht als Fehler.
p.on('console', m => { if (m.type() === 'error' && !/musik-\w+\.pack|net::ERR_FAILED/.test(m.text())) errs.push(m.text()); });
await p.goto(FILE);
await p.evaluate((L) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: L })); Storage.prototype.setItem = () => {}; }, L);
await p.reload(); await p.waitForTimeout(1500);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${L}_${n}.png` });
const S = `window.__game.scene.getScene('Bauhof')`;
const k = await p.evaluate(() => { const c = window.__game.canvas.getBoundingClientRect(); return { l: c.left, t: c.top, k: c.width / window.__game.scale.width }; });
const P = (o) => ({ x: k.l + o.x * k.k, y: k.t + o.y * k.k });
const cell = async (i) => P(await p.evaluate(`${S}.cellPos(${i})`));
const drag = async (a, c) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + c.x) / 2, (a.y + c.y) / 2, { steps: 4 }); await p.mouse.move(c.x, c.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(350); };
const board = () => p.evaluate(`${S}.src.city.board.map(c => c ? c.chain[0] + c.tier : '--')`);
const state = () => p.evaluate(`(() => { const s = ${S}.src; return { taler: s.taler(), ramp: s.city.ramp, plans: s.city.plans, progress: s.city.progress, built: s.city.built, toPlace: s.city.toPlace, bonus: window.__city.cityBonus(s.city) }; })()`);
const ok = (name, cond, extra = '') => console.log(cond ? 'ok  ' : 'FAIL', name, extra);
console.log('size', await p.evaluate(() => [window.__game.scale.width, window.__game.scale.height]));
await shot('1start');
// Hintergrund und Karten sind fertige Bilder (seit 0.40): Was der Renderer in jedem Bild neu in Dreiecke zerlegen muss, bleibt klein.
// Vorher waren es über 7000 Zeichenbefehle je Bild, das ruckelte auf dem Handy.
const cmds = await p.evaluate(`(() => { let n = 0; const walk = (o) => { if (o.type === 'Graphics') n += o.commandBuffer.length; if (o.list) o.list.forEach(walk); }; ${S}.children.list.forEach(walk); return n; })()`);
// Seit 0.99.54 sind auch die Rahmen um die nächsten Kisten und die Rinnen der Rampen Bilder. Übrig bleiben der Wunschzettel und die
// Füllung der drei laufenden Rampen: je nach ihrem Stand 852 bis 936.
ok('Hintergrund und Karten sind fertige Bilder', cmds < 1000, String(cmds));

// 1. Einfaches Zusammenlegen: Bretter 14 auf 15 ergibt Balken
let bd = await board();
ok('Start', bd[14] === 'h1' && bd[15] === 'h1' && bd[20] === 'h2' && bd[21] === 'h2' && bd[27] === 'h2', bd.filter(x => x !== '--').join(','));
await drag(await cell(14), await cell(15));
bd = await board(); ok('Bretter + Bretter = Balken', bd[14] === '--' && bd[15] === 'h2');
// 2. Dreierpack: 20 auf 21, daneben liegt 15 (über 21) und 27 (unter 21): es entstehen zwei Fachwerke
await drag(await cell(20), await cell(21));
bd = await board(); ok('Dreierpack: zwei Fachwerke', bd[21] === 'h3' && bd.filter(x => x === 'h3').length === 2 && bd[20] === '--', bd.filter(x => x !== '--').join(','));
await shot('2merge');
// 3. Verschieben auf ein freies Feld und Tauschen
await drag(await cell(16), await cell(0)); bd = await board(); ok('Verschieben', bd[0] === 'z1' && bd[16] === '--');
await drag(await cell(0), await cell(33)); bd = await board(); ok('Tauschen', bd[33] === 'z1' && bd[0] === 's1');
// 4. Rampe: zwei Bretter holen
const ramps = await p.evaluate(`(() => { const s = ${S}; const L = s.L; return [0,1,2,3,4].map(i => ({ x: L.ramp.x + i * (L.ramp.w + L.ramp.gap) + L.ramp.w / 2, y: L.ramp.y + L.ramp.h / 2 })); })()`);
const r0 = (await state()).ramp.holz;
// Bei voller Last braucht ein Tipp länger als 300 ms: auf die Kiste warten, nicht auf die Uhr.
for (let i = 1; i < 3; i++) {
  await p.mouse.click(P(ramps[0]).x, P(ramps[0]).y);
  await p.waitForFunction(([r, i]) => window.__game.scene.getScene('Bauhof').src.city.ramp.holz <= r - i, [r0, i], { timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(300);
}
let st = await state(); bd = await board();
ok('Rampe liefert zwei Bretter', bd.filter(x => x === 'h1').length === 2, `ramp ${r0} -> ${st.ramp.holz}`);
// Ab 100 Kisten steht die ganze Zahl da: Bis 0.99.54 wurde aus 111 kurz „1…“, beim Aufbau und beim Weiterzählen.
const zahlen = await p.evaluate(`(() => { const s = ${S}, r = s.src.city.ramp, alt = { ...r }; const lies = () => s.rampZahlen.map(({ c, t }) => [String(r[c.id]), t.text, Math.round(t.displayWidth)]);
  const setze = (n) => { for (const { c } of s.rampZahlen) r[c.id] = n; s.refreshRamps(); return lies(); };
  const weiter = [setze(111), setze(1234)]; s.rampSig = ''; const neu = setze(208); for (const k of Object.keys(r)) if (!(k in alt)) delete r[k]; Object.assign(r, alt); s.rampSig = ''; s.refreshRamps(); return [...weiter, neu].flat(); })()`);
ok('Rampe: Auch große Kistenzahlen stehen ganz im Kreis', zahlen.length >= 3 && zahlen.every(([soll, ist, w]) => soll === ist && w <= 33), JSON.stringify(zahlen));
await p.mouse.click(P(ramps[3]).x, P(ramps[3]).y); await p.waitForTimeout(200);
await p.mouse.click(P(ramps[4]).x, P(ramps[4]).y); await p.waitForTimeout(200); await shot('3ramp');
// 5. Bauplan Bauernhaus: Fachwerk und Balken anliefern, bauen
const plan0 = P(await p.evaluate(`(() => { const r = ${S}.planRects[0].rect; return { x: r.centerX, y: r.centerY - 10 }; })()`));
const find = async (code) => (await board()).indexOf(code);
// falsche Kiste wird abgewiesen
await drag(await cell(await find('z1')), plan0); st = await state(); ok('Falsches Teil abgewiesen', !st.progress.bauernhaus);
await drag(await cell(await find('h3')), plan0);
// Balken aus zwei Brettern
const h1 = (await board()).map((x, i) => x === 'h1' ? i : -1).filter(i => i >= 0);
await drag(await cell(h1[0]), await cell(h1[1]));
await drag(await cell(await find('h2')), plan0);
st = await state(); ok('Teile angeliefert', JSON.stringify(st.progress.bauernhaus) === '[1,1]', JSON.stringify(st.progress));
await shot('4plan');
const t0 = st.taler;
const btn = P(await p.evaluate(`(() => { const s = ${S}; const r = s.planRects[0].rect; return { x: r.centerX, y: r.bottom - 30 }; })()`));
await p.mouse.click(btn.x, btn.y); await p.waitForTimeout(500); await shot('5built');
st = await state(); ok('Bauernhaus gebaut', st.built.bauernhaus === 1 && st.taler === t0 - 150 && st.bonus.residents === 20 && st.toPlace.length === 1, JSON.stringify({ t: st.taler, b: st.built, r: st.bonus.residents }));
// Seit 0.99.54 feiert der Bauhof das neue Haus: Erst der Knopf darunter gibt das Brett wieder frei. Auf dieser Seite fehlt die Karte,
// darum gibt es hier nur „Weiter“ (beide Knöpfe prüft fertigfeier.mjs).
const bleiben = async () => {
  const k = await p.evaluate(`(() => { const b = ${S}.listObjs.find((o) => o.name === 'feier:weiter'); return b ? { x: b.x, y: b.y } : null; })()`);
  ok('Die Feier ist offen', !!k);
  if (!k) return;
  await p.waitForTimeout(600);
  await p.mouse.click(P(k).x, P(k).y); await p.waitForTimeout(300);
  ok('„Weiter“ schließt sie', await p.evaluate(`!${S}.listObjs.length`));
};
await bleiben();
// 6. Verkaufen
const sell = P(await p.evaluate(`(() => { const s = ${S}.L.sell; return { x: s.x, y: s.y }; })()`));
const t1 = st.taler; await drag(await cell(await find('z1')), sell); st = await state(); ok('Verkaufen bringt Taler', st.taler === t1 + 4);
// 7. Liste der Baupläne, alle Reiter
await p.evaluate(`${S}.src.city.plans = ['bauernhaus']; ${S}.refresh()`);
const empty = P(await p.evaluate(`(() => { const L = ${S}.L.plan; return { x: L.x + 2 * (L.w + L.gap) + L.w / 2, y: L.y + L.h / 2 }; })()`));
await p.mouse.click(empty.x, empty.y); await p.waitForTimeout(400); await shot('6list_wohnen');
for (const kd of ['markt', 'betrieb', 'versorgung', 'wahrzeichen']) { await p.evaluate(`${S}.openList('${kd}', true)`); await p.waitForTimeout(250); await shot('6list_' + kd); }
await p.evaluate(`${S}.closeList()`);
// 8. Rangaufstieg und volles Brett
await p.evaluate(`(() => { const s = ${S}; s.src.city.built = { bauernhaus: 2, baum: 3 }; s.src.city.progress = { bauernhaus: [1, 1] }; s.src.city.plans = ['bauernhaus', 'milchwerk', 'schreinerei']; s.src.addTaler(5000); s.refresh(); })()`);
const b2 = P(await p.evaluate(`(() => { const r = ${S}.planRects[0].rect; return { x: r.centerX, y: r.bottom - 30 }; })()`));
await p.mouse.click(b2.x, b2.y); await p.waitForTimeout(2300); await shot('7rank');
// Seit 0.34 zählt der Rang die erfüllten Viertel-Ziele. Im Beispiel sind es drei (Kleinstadt), die Einwohner ändern daran nichts.
st = await state(); ok('Einwohner gezählt, der Rang kommt aus den Viertel-Zielen', st.bonus.rank === 3 && st.bonus.residents === 66, JSON.stringify(st.bonus));
await bleiben();
await p.evaluate(`(() => { const s = ${S}; const C = window.__city.CHAINS; s.src.city.board = s.src.city.board.map((_, i) => ({ chain: C[i % 7].id, tier: 1 + (Math.floor(i / 7) % 4) })); s.src.city.ramp.holz = 3; s.src.persist(); s.refresh(); })()`);
await p.mouse.click(P(ramps[0]).x, P(ramps[0]).y); await p.waitForTimeout(250); await shot('8full');
ok('Volles Brett nimmt nichts an', (await board()).every(x => x !== '--') && (await state()).ramp.holz >= 3);
// 9. Speichern und neu laden
await p.reload(); await p.waitForTimeout(1500);
st = await state(); ok('Stand bleibt nach Neuladen', st.built.bauernhaus === 3 && (await board()).every(x => x !== '--'));
// 10. Helfer: Tafel, Kauf, Pause
const P0 = PORTRAITQ();
async function PORTRAITQ() { return p.evaluate(() => window.__game.scale.height > window.__game.scale.width); }
await p.evaluate(`(() => { const s = ${S}; s.src.city.board = s.src.city.board.map(() => null); s.src.city.plans = []; s.src.city.yard = {}; s.src.city.yardOff = []; s.src.city.goals = [true, false, false, false, false, false, false]; s.src.addTaler(-1e9); s.src.addTaler(3000); s.src.persist(); s.refresh(); })()`);
const hb = P({ x: (await P0) ? 478 : 560, y: (await P0) ? 44 : 32 });
await p.mouse.click(hb.x, hb.y); await p.waitForTimeout(400); await shot('9yard');
// Stapler (0) und Rampenhelfer (2) haben einen Knopf, die gesperrten Reihen liegen im gleichen Abstand.
const buyAt = async (i) => P(await p.evaluate(`(() => { const k = (n) => ${S}.listObjs.find((o) => o.name === 'hof:helfer:' + n); const a = k('stapler'), b = k('rampe'); return { x: a.x, y: a.y + ${i} * (b.y - a.y) / 2 }; })()`));
let b0 = await buyAt(0); await p.mouse.click(b0.x, b0.y); await p.waitForTimeout(300);
b0 = await buyAt(2); await p.mouse.click(b0.x, b0.y); await p.waitForTimeout(300);
b0 = await buyAt(3); await p.mouse.click(b0.x, b0.y); await p.waitForTimeout(300); // Bauleiter: erst ab Kleinstadt, darf nichts kaufen
let y = await p.evaluate(`({ yard: ${S}.src.city.yard, taler: ${S}.src.taler() })`);
ok('Stapler und Rampenhelfer gekauft, Bauleiter gesperrt', y.yard.stapler === 1 && y.yard.rampe === 1 && !y.yard.bauleiter && y.taler === 3000 - 400 - 300, JSON.stringify(y));
await p.evaluate(`${S}.src.city.goals = [true, true, true, false, false, false, false]`);
await shot('9yard2');
await p.evaluate(`${S}.closeList()`);
// 11. Helfer rechnen die Zeit nach (Logik ohne Oberfläche, mit eigener Uhr)
const sim = (setup, hours) => p.evaluate(([setup, hours]) => {
  const C = window.__city; let t = 1e9; let taler = 0;
  const city = C.freshCity(t);
  const src = { city, taler: () => taler, addTaler: (n) => { taler += n; }, cratesPerHour: (m) => (setup.rate && m === 'hof' ? setup.rate : 0), open: () => true, done: (m) => m === 'hof', persist: () => {}, now: () => t };
  (setup.board || []).forEach(([i, c, tier]) => { city.board[i] = { chain: c, tier }; });
  Object.assign(city, { ramp: setup.ramp || {}, yard: setup.yard || {}, plans: setup.plans || [], yardOff: setup.off || [] });
  t += hours * 3600000; C.advance(src);
  const cnt = {}; city.board.forEach((c) => { if (c) { const k = c.chain[0] + c.tier; cnt[k] = (cnt[k] || 0) + 1; } });
  return { cnt, ramp: city.ramp, taler, progress: city.progress, free: city.board.filter((c) => !c).length };
}, [setup, hours]);
let r = await sim({ board: [[0, 'holz', 1], [2, 'holz', 1], [4, 'holz', 1], [6, 'holz', 1], [8, 'holz', 2], [10, 'holz', 2]], yard: { stapler: 1 } }, 1);
ok('Stapler ohne Schulung: nur Stufe 1', r.cnt.h2 === 4 && !r.cnt.h1 && !r.cnt.h3, JSON.stringify(r.cnt));
r = await sim({ board: [[0, 'holz', 1], [2, 'holz', 1], [4, 'holz', 1], [6, 'holz', 1], [8, 'holz', 2], [10, 'holz', 2]], yard: { stapler: 1, schulung: 2 } }, 1);
ok('Stapler mit Schulung: bis Dachstuhl', r.cnt.h4 === 1 && Object.keys(r.cnt).length === 1, JSON.stringify(r.cnt));
r = await sim({ board: [[0, 'holz', 1], [1, 'holz', 1], [5, 'holz', 1]], yard: { stapler: 1, ordnung: 1 } }, 1);
ok('Ordnungssinn: Dreierpack', r.cnt.h2 === 2 && !r.cnt.h1, JSON.stringify(r.cnt));
r = await sim({ board: [[0, 'holz', 1], [1, 'holz', 1], [5, 'holz', 1]], yard: { stapler: 1 } }, 1);
ok('Ohne Ordnungssinn kein Dreierpack', r.cnt.h2 === 1 && r.cnt.h1 === 1, JSON.stringify(r.cnt));
r = await sim({ board: [[0, 'holz', 2], [1, 'holz', 2], [2, 'holz', 2]], yard: { stapler: 3, schulung: 2 }, plans: ['kuhweide'] }, 1);
ok('Stapler lässt liegen, was der Bauplan braucht', r.cnt.h2 === 3, JSON.stringify(r.cnt));
r = await sim({ board: [[0, 'holz', 2], [1, 'holz', 2], [2, 'holz', 2]], yard: { stapler: 3, schulung: 2, bauleiter: 1 }, plans: ['kuhweide'] }, 1);
ok('Bauleiter liefert an', JSON.stringify(r.progress.kuhweide) === '[2]' && r.cnt.h2 === 1, JSON.stringify(r));
r = await sim({ ramp: { holz: 12 }, yard: { rampe: 1 } }, 0.5);
ok('Rampenhelfer: 20 pro Stunde', r.cnt.h1 === 10 && r.ramp.holz === 2, JSON.stringify(r));
r = await sim({ ramp: { holz: 12 }, yard: { rampe: 3, stapler: 5, schulung: 2 }, rate: 6 }, 12);
ok('Zwölf Stunden weg: Brett läuft nicht über', r.free >= 6 && (r.cnt.h4 || 0) >= 5, JSON.stringify(r));
r = await sim({ board: Array.from({ length: 42 }, (_, i) => [i, 'holz', 4]), yard: { haendler: 2 } }, 0.1);
ok('Händler verkauft, bis 6 Felder frei sind', r.free === 6 && r.taler === 6 * 90, JSON.stringify(r));
r = await sim({ board: Array.from({ length: 42 }, (_, i) => [i, 'holz', 4]), yard: { haendler: 2 }, off: ['haendler'] }, 0.1);
ok('Pausierter Händler verkauft nichts', r.free === 0 && r.taler === 0);
// Texte
const i18n = await p.evaluate(() => ({ missing: [...window.__i18n.missing], bad: window.__i18n.checkCityTable(), n: window.__i18n.CITY_ROWS.length }));
ok('Texte vollständig', i18n.missing.length === 0 && i18n.bad.length === 0, JSON.stringify(i18n));
ok('Keine Fehler', errs.length === 0, errs.join(' | ').slice(0, 400));
await b.close();
