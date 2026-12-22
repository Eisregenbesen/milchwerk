// Ruhiger erster Tag (0.54): Ein langsamer Testspieler (1,2 s je Handgriff, wie in der Balancing-Prüfung) spielt fünfmal den
// ersten Tag im Hofladen. Alle fünf Läufe müssen drei Sterne bringen.
//   node tests/ersttag.mjs [läufe=5] [handgriff=1.2]      Mit CALM=0 zum Vergleich ohne den ruhigeren ersten Tag (kein Prüflauf).
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [runsArg = '5', dragArg = '1.2'] = process.argv.slice(2);
const RUNS = +runsArg, DRAG = +dragArg, CALM = process.env.CALM !== '0';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const errs = [];
const res = [];
for (let r = 1; r <= RUNS; r++) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', String(e.stack || e).slice(0, 500)); });
  await p.addInitScript({ path: '/home/user/milchwerk/tests/testspieler.js' });
  await p.addInitScript(`window.__botCfg = { drag: ${DRAG}, serve: ${Math.min(0.35, DRAG / 2)}, on: true };`);
  await p.goto('file:///home/user/milchwerk/dist-single/index.html');
  await p.waitForTimeout(600);
  // Ein neues Spiel nach dem geführten Einstieg: erster Tag im Hofladen, Prolog gesehen.
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: 'de', started: true, tutDone: true, day: 1, news: 1, story: { prolog: 'gesehen', later: 0, moments: ['tag1'], notes: ['grundlagen'], cards: [], handover: 0 } })); });
  await p.reload(); await p.waitForTimeout(1200);
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
  await p.waitForTimeout(1200);
  const calm = await p.evaluate((on) => { const s = window.__game.scene.getScene('Game'); if (!on) s.calm = false; return s.calm; }, CALM);
  // Die Tafel am Morgen schließen, dann spielt der Testspieler. Vierfaches Tempo, der Testspieler läuft im selben Takt.
  await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002); c.emit('pointerdown'); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.speed = 4; });
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    if (await p.evaluate(() => window.__game.scene.isActive('Shop'))) break;
    await p.waitForTimeout(500);
  }
  const st = await p.evaluate(() => { const s = window.__game.scene.getScene('Shop').stats; return s && { stars: s.stars, served: s.served, missed: s.missed, soured: s.soured, earned: s.earned }; });
  const bot = await p.evaluate(() => [window.__botStats.acts, window.__botErr || '']);
  console.log(`Lauf ${r}: ruhig=${calm}`, JSON.stringify(st), JSON.stringify(bot[0]), bot[1] ? `BOTFEHLER ${bot[1].slice(0, 200)}` : '', `${Math.round((Date.now() - t0) / 1000)} s`);
  res.push(st ? st.stars : 0);
  await ctx.close();
}
await b.close();
const three = res.filter((n) => n === 3).length;
console.log(`Drei Sterne: ${three} von ${RUNS}`, JSON.stringify(res));
if (!CALM) { console.log('Vergleichslauf ohne ruhigen ersten Tag'); process.exit(0); }
if (errs.length) console.log('FEHLER', errs.length, 'Seitenfehler');
if (three === RUNS && !errs.length) console.log('ALLES OK'); else { console.log('FEHLER nicht alle Läufe mit drei Sternen'); process.exit(1); }
