// Galerie der Figuren (0.52): `?galerie` zeigt Jacki, Oma Hanne, Graf Schimmel und Inspektor Pingel in allen Stimmungen.
// Bilder in beiden Formaten, keine Fehler, und die Figuren blinzeln (zwei Bilder im Abstand verglichen).
// Seit 0.57 auch die Seiten „waren“ (alle Waren je Markt, dazu frisch, bald ablaufend, sauer) und „kundschaft“
// (zwölf Gesichter in drei Stimmungen, die blinzeln). Seit 0.59 hat Graf Schimmel eine vierte Stimmung (Käsemeister),
// und die Seite „gastgeber“ zeigt die sechs Gastgeber der Märkte in je zwei Stimmungen.
//   node tests/galerie.mjs     Bilder nach /tmp/t (galerie_<p|l>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
const URL0 = (process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html') + '?galerie';
let want = null;
for (const [w, h, t] of [[720, 1280, 'p'], [1280, 720, 'l']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  // Das Fenster gilt als im Vordergrund, sonst laufen die Uhren der Szene gedrosselt.
  await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });
  const errs = [];
  p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 700)); });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL0);
  await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Galerie') && window.__galerie, null, { timeout: 20000 }).catch(() => console.log('GALERIE NOT FOUND'));
  await p.waitForTimeout(800);
  const n = await p.evaluate(() => window.__galerie.count());
  want = want ?? 15;
  check(n === want, `${t}: Galerie zeigt alle ${want} Figurenbilder (Jacki 7 mit jubelt und troestet, Oma Hanne 2, Graf Schimmel 4 mit Käsemeister, Inspektor Pingel 2)`, String(n));
  const keys = await p.evaluate(() => window.__game.textures.getTextureKeys().filter((k) => k.startsWith('fig_')).length);
  check(keys >= want, `${t}: Bilder der Figuren sind gezeichnet`, String(keys));
  const size = await p.evaluate(() => { const t = window.__game.textures.get('fig_jacki_freut').source[0]; return [t.width, t.height]; });
  check(size[0] === 400 && size[1] === 400, `${t}: in doppelter Größe gezeichnet (400 × 400)`, JSON.stringify(size));
  await p.screenshot({ path: `/tmp/t/galerie_${t}_1.png` });
  // Blinzeln: alle Figuren schließen die Augen, das Bild ändert sich; danach sind sie wieder offen.
  const a = await p.screenshot();
  // Für das Bild bleiben die Augen hier 1,5 Sekunden zu (gewöhnlich 0,13 Sekunden).
  const shut = await p.evaluate(() => { window.__galerie.blinkAll(1500); return window.__galerie.shut(); });
  await p.waitForTimeout(150);
  const z = await p.screenshot({ path: `/tmp/t/galerie_${t}_blinzeln.png` });
  // Die Uhr der Szene läuft im Test mit Software-Grafik langsamer als die echte: Warten, bis sie die 1,5 Sekunden erreicht.
  await p.waitForFunction(() => window.__galerie.shut() <= 2, null, { timeout: 10000 }).catch(() => {});
  const open = await p.evaluate(() => window.__galerie.shut());
  check(!a.equals(z) && shut === n, `${t}: Beim Blinzeln ändern sich die Augen (alle ${n} zu)`, String(shut));
  check(open <= 2, `${t}: Danach sind die Augen wieder offen`, `${open} noch zu`);
  const b0 = await p.evaluate(() => window.__galerie.blinks());
  await p.waitForTimeout(6500);
  const b1 = await p.evaluate(() => window.__galerie.blinks());
  check(b1 - b0 >= n, `${t}: Von selbst blinzelt jede Figur alle 3 bis 6 Sekunden`, `${b1 - b0} in 6,5 s`);
  // Waren (seit 0.57): alle 63 Sorten, drei Zustände in zwei Größen und Leergut; doppelt aufgelöst, jede mit Gesicht.
  await p.evaluate(() => window.__galerie.page('waren'));
  await p.waitForFunction(() => window.__galerie.current() === 'waren' && window.__galerie.wares() > 0, null, { timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(500);
  const wares = await p.evaluate(() => window.__galerie.wares());
  check(wares === 70, `${t}: Galerie zeigt alle 63 Waren, seit 0.64 grün, gelb, rot und drei saure Gesichter, dazu Leergut`, String(wares));
  const tex = await p.evaluate(() => { const g = window.__game.textures; const w = g.get('ware_vollmilch').source[0]; const i = g.get('item_vollmilch').source[0];
    const all = g.getTextureKeys(); return { ware: [w.width, w.height], item: [i.width, i.height], wares: all.filter((k) => k.startsWith('ware_')).length, faces: ['frisch', 'bald', 'sauer'].every((k) => g.exists('wface_' + k)), badges: ['g', 'gq', 'o', 'r', 's0', 's1', 's2'].every((k) => g.exists('fbadge_' + k)), sour: g.exists('sour_vollmilch') }; });
  check(tex.ware[0] === 128 && tex.ware[1] === 160 && tex.item[0] === 64 && tex.item[1] === 80, `${t}: Ware doppelt aufgelöst (128 × 160), kleines Bild bleibt 64 × 80`, JSON.stringify(tex));
  check(tex.wares === 64 && tex.faces && tex.badges && tex.sour, `${t}: Alle 64 Warenbilder, Gesichter, sieben Frische-Kreise (mit dem ruhigen grünen) und saure Ware mit Schimmel`, JSON.stringify(tex));
  const anchors = await p.evaluate(() => window.__game.textures.getTextureKeys().filter((k) => k.startsWith('ware_')).map((k) => window.__galerie.anchor(k.slice(5))));
  check(anchors.every((a) => Math.abs(a.x) <= 24 && Math.abs(a.y) <= 32 && !(a.x > 4 && a.y > 12)), `${t}: Jedes Warengesicht sitzt auf der Ware und nicht unter der Haltbarkeitszahl`, JSON.stringify(anchors.filter((a) => !(Math.abs(a.x) <= 24 && Math.abs(a.y) <= 32 && !(a.x > 4 && a.y > 12)))));
  await p.screenshot({ path: `/tmp/t/galerie_${t}_waren.png` });
  // Kundschaft (seit 0.57): zwölf Gesichter in drei Stimmungen, sie blinzeln, wer sich freut, hat lachende Augen.
  await p.evaluate(() => window.__galerie.page('kundschaft'));
  await p.waitForFunction(() => window.__galerie.current() === 'kundschaft' && window.__galerie.customers() > 0, null, { timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(500);
  const custs = await p.evaluate(() => window.__galerie.customers());
  check(custs === 36, `${t}: Galerie zeigt 12 Gesichter in 3 Stimmungen`, String(custs));
  const faceSize = await p.evaluate(() => { const g = window.__game.textures; return [0, 6, 11].map((n) => { const s = g.get('face_' + n).get(); return [s.width, s.height]; }); });
  check(faceSize.every(([w, h]) => w === 66 && h === 66), `${t}: Kleine Gesichter face_0 bis face_11 sind gezeichnet`, JSON.stringify(faceSize));
  await p.screenshot({ path: `/tmp/t/galerie_${t}_kundschaft.png` });
  const c0 = await p.screenshot();
  const cshut = await p.evaluate(() => { window.__galerie.blinkAll(1500); return window.__galerie.shut(); });
  await p.waitForTimeout(150);
  const c1 = await p.screenshot();
  check(!c0.equals(c1) && cshut === 24, `${t}: Kundschaft blinzelt (wartend und ungeduldig, 24 Gesichter)`, String(cshut));
  // Gastgeber (seit 0.59): sechs Figuren in je zwei Stimmungen, sie blinzeln wie alle Figuren.
  await p.evaluate(() => window.__galerie.page('gastgeber'));
  await p.waitForFunction(() => window.__galerie.current() === 'gastgeber' && window.__galerie.count() > 0, null, { timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(500);
  const hosts = await p.evaluate(() => window.__galerie.count());
  check(hosts === 12, `${t}: Galerie zeigt sechs Gastgeber in je zwei Stimmungen`, String(hosts));
  await p.screenshot({ path: `/tmp/t/galerie_${t}_gastgeber.png` });
  const h0 = await p.screenshot();
  const hshut = await p.evaluate(() => { window.__galerie.blinkAll(1500); return window.__galerie.shut(); });
  await p.waitForTimeout(150);
  const h1 = await p.screenshot();
  check(!h0.equals(h1) && hshut === 12, `${t}: Gastgeber blinzeln`, String(hshut));
  check(!errs.length, `${t}: Keine Fehler in der Konsole`, JSON.stringify(errs.slice(0, 3)));
  await ctx.close();
}
// Titelbild mit der neuen Kuh
const p = await (await b.newContext({ viewport: { width: 720, height: 1280 } })).newPage();
await p.goto((process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html') + '?titel');
await p.waitForFunction(() => window.__game?.scene.isActive('Menu'), null, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(1200);
// Seit 0.90 steht Jacki als ganze Kuh auf dem Hügel (das Bild der Karte, stehend), nicht mehr nur ihr Kopf im Himmel.
const cow = await p.evaluate(() => { const s = window.__game.scene.getScene('Menu'); const c = s.children.list.find((o) => o.type === 'Image' && o.name === 'jacki-titel'); return c ? { w: c.displayWidth, h: c.displayHeight, key: c.texture.key } : null; });
check(!!cow && /^town_jacki_0/.test(cow.key) && Math.abs(cow.w - 112) < 4 && Math.abs(cow.h - 109) < 4, 'Titelbild: Jacki als ganze Kuh auf dem Hügel (112 breit)', JSON.stringify(cow));
await p.screenshot({ path: '/tmp/t/galerie_titel.png' });
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
