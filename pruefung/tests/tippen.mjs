// Ein Tipp geht nie ins Leere, auch wenn sich die Knöpfe gerade neu aufbauen (seit 0.99.3, `src/tippen.ts`).
// Alles passiert im selben Atemzug, also bevor das Spiel das nächste Bild zeichnet: bauen und tippen. Von außen träfe man diesen Moment nur
// manchmal, und genau deshalb waren Läufe auf langsamen Rechnern manchmal rot.
//   node tests/tippen.mjs <port|land> <de|en|es|ru>     Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const [VW, VH] = { port: [720, 1280], land: [1280, 720] }[fmt];
const FILE = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: VW, height: VH } });
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ')); });

const shop = (o) => ({ day: 12, stars: 30, seen: 15, taler: 900, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), friends: {}, wishSeen: true, ...o });
const BLATT = ['kunden', 'herzen', ...['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof', 'stadt'].map((x) => `waren-${x}`), 'gegner-dieb', 'gegner-boss', 'gegner-tag', 'tiere-stadt', 'tiere-laden', 'geschenke'];
const save = {
  v: 3, mode: 'dorf', stadt: 5000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L,
  story: { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'wache', 'open-dorf', 'khelfer'], notes: [], cards: [], handover: [], hand: 99 }, zahl: { tage: 30 }, lastAt: Date.now() - 60000, ...shop({ stars: 40 }), shops: { hof: shop({}) },
  city: { goals: [true, true, false, false, false, false, false], built: { bauernhaus: 4, wachhaus: 1 }, kampf: { best: 12, stage: 13, seen: true } }, sammeln: { blatt: BLATT, stand: { tage: 30, auftrag: 0, daily: 0 } },
};
await p.goto(FILE);
await laden(p, 'milchwerk-save-v2', save);
await p.evaluate(() => {
  const g = window.__game, c = g.canvas;
  /** Tippt auf einen Punkt in Spielpunkten, so wie der Browser es meldet. */
  window.__tipp = (x, y) => {
    const r = c.getBoundingClientRect(), k = r.width / g.scale.width;
    for (const [t, an] of [['mousemove', 0], ['mousedown', 1], ['mouseup', 0]]) c.dispatchEvent(new MouseEvent(t, { clientX: r.left + x * k, clientY: r.top + y * k, button: 0, buttons: an, bubbles: true, cancelable: true }));
  };
  window.__bilder = (n) => new Promise((ok) => { const takt = () => (n-- > 0 ? requestAnimationFrame(takt) : ok()); takt(); });
});

// 1. Auf der Karte baut sich die Leiste neu auf, und im selben Moment kommt der Tipp auf ihre Knöpfe
const M = `window.__game.scene.getScene('Map')`;
check(await p.evaluate(`!!${M}.heuteAt && !${M}.card && !${M}.busy`), 'die Karte ist da, mit dem Knopf „Heute“');
const auf = await p.evaluate(`(async () => { const m = ${M}; m.drawBar(); window.__tipp(m.heuteAt.x, m.heuteAt.y); await window.__bilder(3); return m.card?.id ?? ''; })()`);
check(!!auf, 'Leiste neu gebaut und sofort getippt: „Heute“ geht auf', auf);
await p.waitForFunction(() => window.__heute.state.hits.some((h) => h.id === 'zu'), null, { timeout: 15000 }).catch(() => console.log('ZU NOT FOUND'));
await p.waitForTimeout(500);
await p.evaluate(() => { const z = window.__heute.state.hits.find((h) => h.id === 'zu'); window.__tipp(z.x, z.y); });
check(await p.waitForFunction(`!${M}.card`, null, { timeout: 15000 }).then(() => true, () => false), 'und wieder zu');
await p.waitForTimeout(600);
const bau = await p.evaluate(`(async () => { const m = ${M}; m.drawBar(); window.__tipp(m.buildAt.x, m.buildAt.y); await window.__bilder(2); return m.building; })()`);
check(bau, 'genauso der Hammer');

// 2. Wer liegt oben? Mit Kästen in Kästen, und mit etwas, das noch nie gezeichnet wurde
const lagen = await p.evaluate(`(async () => {
  const s = ${M}, raus = {}; let wer = [];
  const knopf = (name, tiefe, in_ = null) => { const k = s.add.container(360, 360).setSize(200, 80).setDepth(tiefe).setInteractive(); k.on('pointerdown', () => wer.push(name)); in_?.add(k.setPosition(0, 0)); return k; };
  const runde = async (name, bauen) => { wer = []; const alle = bauen(); const x = [...alle]; window.__tipp(360, 360); raus[name] = wer.join(); await window.__bilder(2); wer = []; window.__tipp(360, 360); raus[name + ' danach'] = wer.join(); x.forEach((k) => k.destroy()); wer = []; window.__tipp(360, 360); raus[name + ' weg'] = wer.join(); await window.__bilder(2); };
  const alt = knopf('alt', 9000); await window.__bilder(2);
  await runde('neu darüber', () => [knopf('neu', 9001)]);
  await runde('neu darunter', () => [knopf('neu', 8999)]);
  await runde('gleiche Ebene, später gebaut', () => [knopf('neu', 9000)]);
  await runde('neu im Kasten darüber', () => { const k = s.add.container(360, 360).setDepth(9002); return [knopf('innen', 0, k), k]; });
  await runde('neu im Kasten darunter', () => { const k = s.add.container(360, 360).setDepth(8998); return [knopf('innen', 9999, k), k]; });
  await runde('Kasten und Knopf darin', () => { const k = knopf('kasten', 9003); return [knopf('innen', 0, k), k]; });
  alt.destroy(); wer = []; window.__tipp(360, 360); raus['alles weg'] = wer.join();
  return raus;
})()`);
const soll = { 'neu darüber': 'neu', 'neu darunter': 'alt', 'gleiche Ebene, später gebaut': 'neu', 'neu im Kasten darüber': 'innen', 'neu im Kasten darunter': 'alt', 'Kasten und Knopf darin': 'innen' };
for (const [name, wer] of Object.entries(soll)) check(lagen[name] === wer && lagen[`${name} danach`] === wer && lagen[`${name} weg`] === 'alt', `${name}: Es trifft „${wer}“, sofort und nach dem Zeichnen gleich`, lagen);
check(lagen['alles weg'] === '', 'was weg ist, nimmt keinen Tipp mehr an', lagen);

check(!errs.length, 'keine Fehler im Browser', errs.slice(0, 3));
await b.close();
if (fails.length) { console.log(`FEHLER: ${fails.length}`, fails.join(' / ')); process.exit(1); }
console.log('ALLES OK');
