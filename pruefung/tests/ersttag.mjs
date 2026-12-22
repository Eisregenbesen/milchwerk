// Ruhiger erster Tag (0.54): Ein langsamer Testspieler (1,2 s je Handgriff, wie in der Balancing-Prüfung) spielt den ersten Tag
// im Hofladen viele Male. Fast alle Tage (95 %) müssen drei Sterne bringen.
//   node tests/ersttag.mjs [tage=60] [handgriff=1.2]      Mit CALM=0 zum Vergleich ohne den ruhigeren ersten Tag (kein Prüflauf).
// Seit 0.99 rechnet das Spiel dabei Schritt für Schritt, ohne zu zeichnen (30 Bilder je Spielsekunde). Vorher lief es vierfach
// vorgespult nach der Uhr: Auf einem langsamen Rechner flog die Ware dann im Spiel viermal so lange, und einer von zwölf Tagen
// wurde nur zwei Sterne, ohne dass sich am Spiel etwas geändert hatte.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [runsArg = '60', dragArg = '1.2'] = process.argv.slice(2);
const RUNS = +runsArg, DRAG = +dragArg, CALM = process.env.CALM !== '0';
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', String(e.stack || e).slice(0, 500)); });
await p.addInitScript({ path: '/home/user/milchwerk/tests/testspieler.js' });
await p.addInitScript(`window.__botCfg = { drag: ${DRAG}, serve: ${Math.min(0.35, DRAG / 2)}, on: true };`);
await p.goto(URL0);
// Ein neues Spiel nach dem geführten Einstieg: erster Tag im Hofladen, Prolog gesehen.
const SAVE = { music: 0, sound: 0, lang: 'de', started: true, tutDone: true, day: 1, news: 1, story: { prolog: 'gesehen', later: 0, moments: ['tag1'], notes: [], cards: [], handover: 99 } };
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, SAVE);
await p.reload();
await p.waitForFunction(() => !!window.__game && window.__game.scene.isActive('Menu') && Object.getPrototypeOf(window.__game.scene.getScene('Game')).__botHooked, null, { timeout: 30000 });
await p.evaluate(() => {
  const g = window.__game;
  g.loop.stop();
  // Animationen richten sich nach Date.now(): Die Uhr der Seite geht im Takt der Schritte mit.
  const echt = Date.now.bind(Date);
  let t = performance.now(), plus = 0;
  Date.now = () => echt() + plus;
  const schritt = (n) => { for (let i = 0; i < n; i++) { t += 33; plus += 33; g.headlessStep(t, 33); } };
  const atem = () => new Promise((r) => { setTimeout(r, 0); });
  const morgen = JSON.stringify(window.__save());
  window.__ersttag = async (calm) => {
    const s = window.__save();
    Object.assign(s, JSON.parse(morgen));
    window.__botStats.acts = {};
    g.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor').scene.start('Game');
    schritt(5);
    await atem();
    const day = g.scene.getScene('Game');
    if (!calm) day.calm = false;
    // Die Tafel am Morgen schließen, dann spielt der Testspieler.
    day.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input).emit('pointerdown');
    for (let k = 0; k < 6000 && !g.scene.isActive('Shop'); k++) { schritt(1); if (k % 200 === 0) await atem(); }
    if (!g.scene.isActive('Shop')) return null;
    const st = g.scene.getScene('Shop').stats;
    return { ruhig: day.calm, stars: st.stars, served: st.served, missed: st.missed, soured: st.soured, earned: st.earned, acts: { ...window.__botStats.acts }, err: window.__botErr || '' };
  };
});
const res = [];
for (let r = 1; r <= RUNS; r++) {
  const st = await p.evaluate((calm) => window.__ersttag(calm), CALM);
  res.push(st);
  if (r <= 3 || !st || st.stars < 3 || st.err) console.log(`Tag ${r}:`, JSON.stringify(st));
}
await b.close();
const three = res.filter((s) => s?.stars === 3).length;
const served = res.reduce((n, s) => n + (s?.served ?? 0), 0) / RUNS;
console.log(`Drei Sterne: ${three} von ${RUNS}, im Schnitt ${served.toFixed(1)} bedient`);
if (!CALM) { console.log('Vergleichslauf ohne ruhigen ersten Tag'); process.exit(0); }
const fails = [];
if (errs.length) fails.push(`${errs.length} Seitenfehler`);
if (res.some((s) => !s || s.err)) fails.push('Der Testspieler ist nicht durch jeden Tag gekommen');
if (res.some((s) => s && !s.ruhig)) fails.push('Der erste Tag ist nicht der ruhige');
if (three < RUNS * 0.95) fails.push('Zu wenige Tage mit drei Sternen');
for (const f of fails) console.log('FEHLER', f);
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
