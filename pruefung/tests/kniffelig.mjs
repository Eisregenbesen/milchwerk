// Schalter „Kniffelig“ und strengere drei Sterne (0.63, Balancing-Vorschlag Pakete A und B), im Browser:
// 1. Ein Spielstand von vor 0.63 spielt „Gemütlich“. Die Tafel „Einstellungen“ im Hauptmenü hat die Zeile „Schwierigkeit“
//    mit „Gemütlich“ und „Kniffelig“ (mit Peperoni). Die Tafel passt ins Spielbild, auch quer mit Vibration und dem Knopf
//    für die Sahne-Punkte (dann sind es drei Zeilen unter den Reglern). Keine Schrift liegt unter einem Knopf.
// 2. „Kniffelig“ wird gespeichert. In der Tafel „Spielstände“ steht eine Peperoni hinter dem Spielstand, im Laden hinter
//    dem Namen des Markts. Der Laden hat 70 % Geduld, 35 % mehr Bestellungen und Hofladen-Ware für 3 bis 7 Stunden.
// 3. Eine Sicherung (0.62) nimmt den Schalter mit. „Gemütlich“ stellt alles zurück.
// 4. Drei Sterne nur mit höchstens einer sauren Ware: zwei saure geben zwei Sterne.
//   node tests/kniffelig.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Kn<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Kn${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP });
const p = await ctx.newPage();
// Quer tut das Spiel so, als könne das Gerät vibrieren: Dann hat die Tafel „Einstellungen“ die meisten Zeilen.
if (fmt === 'land') {
  await p.addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q));
    if (!navigator.vibrate) navigator.vibrate = () => true;
  });
}
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URLT = 'file:///home/user/milchwerk/dist-single/index.html?titel';
await p.goto(URLT);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const seed = async (s) => { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, s]); await p.goto(URLT); await p.waitForTimeout(1400); };
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const tr = (de, ...a) => p.evaluate(([de, a]) => window.__sichern.tr(de, ...a), [de, a]);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  const s = window.__game.scene.getScene(sc);
  const hit = (o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re).test(t.text));
  let found = null;
  const walk = (o, ox, oy) => { if (hit(o) && (!found || (o.depth ?? 0) >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth ?? 0 }; if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
/** Die Tafel über dem Menü: liegt alles im Spielbild, und liegt keine Schrift unter einem Knopf? */
const panelLayout = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Menu');
  const { width: W, height: H } = window.__game.scale;
  const objs = s.children.list.filter((o) => o.visible && (o.depth ?? 0) >= 5001 && o.active);
  const out = [];
  for (const o of objs) {
    if (o.type === 'Graphics') continue;
    const r = o.getBounds();
    if (r.x < -1 || r.y < -1 || r.right > W + 1 || r.bottom > H + 1) out.push(`ragt heraus: ${o.text ?? o.type} ${[r.x, r.y, r.right, r.bottom].map(Math.round)}`);
  }
  const texts = objs.filter((o) => o.type === 'Text' && o.text);
  const boxes = objs.filter((o) => o.type === 'Container' && o.input).map((o) => o.getBounds());
  for (const t of texts) {
    const a = t.getBounds();
    for (const bb of boxes) if (a.right > bb.x + 2 && a.x < bb.right - 2 && a.bottom > bb.y + 2 && a.y < bb.bottom - 2) out.push(`unter einem Knopf: ${t.text.slice(0, 30)}`);
  }
  return out;
});
const boxOf = (name) => p.evaluate((n) => {
  const o = window.__game.scene.getScene('Menu').children.list.find((c) => c.name === n && c.active);
  return o ? { x: o.x, y: o.y, peperoni: o.list.some((c) => c.type === 'Image' && c.texture.key === 'peperoni') } : null;
}, name);
const gameM = () => p.evaluate(() => { const s = window.__game.scene.getScene('Game'); return { patience: s.m.patience, pace: s.m.pace, life: s.m.life, pep: s.children.list.some((o) => o.name === 'peperoni' && o.visible) }; });
const near = (a, b) => Math.abs(a - b) < 1e-9;
const startGame = async () => {
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').m), 6000);
  await p.waitForTimeout(700);
};
const toMenu = async () => {
  await p.evaluate(() => { for (const s of window.__game.scene.getScenes(true)) if (s.scene.key !== 'Menu' && s.scene.key !== 'Cursor') s.scene.stop(); window.__game.scene.start('Menu'); });
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Menu')), 6000);
  await p.waitForTimeout(700);
};

// ---------- 1. Alter Spielstand, Tafel „Einstellungen“ ----------
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer'];
const game = {
  v: 3, mode: 'hof', day: 9, stars: 14, seen: 7, know: 7, news: 7, taler: 777, started: true, tutDone: true, sahne: 5, erfolge: ['erster'], lang: L, music: 0, sound: 0,
  upgrades: {}, stock: {}, shops: {}, story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: [], handover: 0 },
};
await seed(game);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Menu')), 8000);
await p.waitForTimeout(600);
check(await p.evaluate(() => window.__save().hard) === false, 'Spielstand von vor 0.63 spielt „Gemütlich“');
await tap(await btn('Menu', `^${esc(await tr('Einstellungen'))}$`), 700);
const rowT = await tr('Schwierigkeit');
check(await p.evaluate((t) => window.__game.scene.getScene('Menu').children.list.some((o) => o.type === 'Text' && o.text === t && o.visible), rowT), 'Zeile „Schwierigkeit“ in den Einstellungen', rowT);
const cozy = await boxOf('gemuetlich');
const hard = await boxOf('kniffelig');
check(!!cozy && !!hard && !cozy.peperoni && hard.peperoni, '„Gemütlich“ und „Kniffelig“ mit Peperoni', { cozy, hard });
check(await p.evaluate(() => window.__game.scene.getScene('Menu').children.list.some((o) => o.type === 'Text' && o.visible && o.depth >= 5001 && /Vibration|Vibra|Вибра/.test(o.text))) === (fmt === 'land'), fmt === 'land' ? 'quer mit Zeile „Vibration“ (die meisten Zeilen)' : 'hochkant ohne Vibration');
const lay1 = await panelLayout();
check(lay1.length === 0, 'Tafel passt ins Spielbild, keine Schrift unter einem Knopf', lay1);
await shot('1_einstellungen');

// ---------- 2. Kniffelig ----------
await tap(hard, 500);
check(await p.evaluate(() => window.__save().hard) === true, '„Kniffelig“ ist eingeschaltet');
check(await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).hard, KEY) === true, '… und gespeichert');
check((await panelLayout()).length === 0, 'Tafel danach weiter in Ordnung', await panelLayout());
await shot('2_kniffelig');
await tap(await btn('Menu', `^${esc(await tr('Fertig'))}$`), 500);
await tap(await btn('Menu', `^${esc(await tr('Spielstand {0}', 1))}$`), 700);
const pep = await p.evaluate(() => window.__game.scene.getScene('Menu').children.list.filter((o) => o.name === 'peperoni' && o.visible && o.active).length);
check(pep === 1, 'Peperoni hinter dem Spielstand in der Tafel „Spielstände“', pep);
check(await p.evaluate(() => window.__sichern && window.__game.scene.getScene('Menu').children.list.some((o) => o.type === 'Text' && o.visible)), 'Tafel „Spielstände“ ist offen');
await shot('3_spielstaende');
await tap(await btn('Menu', `^${esc(await tr('Fertig'))}$`), 500);
await startGame();
const m1 = await gameM();
check(near(m1.patience, 1.35 * 0.7) && near(m1.pace, 1.15 / 1.35) && m1.life[0] === 3 && m1.life[1] === 7, 'Laden: Geduld 70 %, 35 % mehr Bestellungen, Ware 3 bis 7 Stunden', m1);
check(m1.pep, 'Peperoni hinter dem Namen des Markts');
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002); if (c) c.emit('pointerdown'); });
await p.waitForTimeout(600);
await shot('4_laden');

// ---------- 3. Sicherung, zurück auf Gemütlich ----------
const kept = await p.evaluate(async () => { const S = window.__sichern; const r = await S.readBackup(JSON.stringify(S.makeBackup(window.__save(), 1, '0.63', new Date()))); return r.ok && r.save.hard === true; });
check(kept, 'Eine Sicherung nimmt „Kniffelig“ mit');
await toMenu();
await tap(await btn('Menu', `^${esc(await tr('Einstellungen'))}$`), 700);
await tap(await boxOf('gemuetlich'), 500);
check(await p.evaluate(() => window.__save().hard) === false, '„Gemütlich“ schaltet zurück');
await tap(await btn('Menu', `^${esc(await tr('Fertig'))}$`), 500);
await startGame();
const m2 = await gameM();
check(near(m2.patience, 1.35) && near(m2.pace, 1.15) && m2.life[0] === 4 && m2.life[1] === 9 && !m2.pep, 'Laden wieder wie gewohnt, ohne Peperoni', m2);

// ---------- 4. Drei Sterne strenger ----------
const starsWith = (sour) => p.evaluate((sour) => {
  const s = window.__game.scene.getScene('Game');
  s.running = true;
  Object.assign(s.stats, { served: 12, missed: 0, soured: sour, wrong: 0 });
  s.endDay(false);
  return s.stats.stars;
}, sour);
check(await starsWith(1) === 3, 'eine saure Ware: drei Sterne');
await toMenu();
await startGame();
check(await starsWith(2) === 2, 'zwei saure Waren: zwei Sterne (bis 0.62 drei)');
await toMenu();

const missing = await p.evaluate(() => [...window.__i18n.missing]);
console.log('missing', JSON.stringify(missing));
console.log('errors', JSON.stringify(errs));
check(missing.length === 0 && errs.length === 0, 'keine fehlenden Übersetzungen, keine Fehler');
await b.close();
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
