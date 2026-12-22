// Weitblick als Landkarte (G4 der Reihe nach 0.77, seit 0.86), im Browser (nur die Karte, `town.html?demo=4`):
//   node tests/weitblick.mjs <port|land>     (Adresse mit DIST=file:///…/town.html ändern; Voreinstellung: dist-town der Hauptlinie)
// 1. Die Landkarte wird nach dem Start gebacken (ein Bild), liegt aber nur ganz herausgezoomt über der Stadt.
// 2. Beim Herauszoomen blendet sie über die Landschaft: Zwischenstand halb, ganz herausgezoomt ruht die Landschaft darunter.
// 3. Ganz herausgezoomt: acht Bänder mit Namen und acht Nadeln stehen im Bild, nichts ragt hinaus, kein Himmel mehr.
// 4. Ein Tipp auf eine Nadel und auf ein Band fliegt ins Viertel; dort ist die Landkarte wieder weg.
// 5. In jeder Jahreszeit steht die Landkarte, ohne Fehler (Bilder nach /tmp/t, WB<p|l>_<Jahreszeit>.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `WB${fmt[0]}`;
const DIST = process.env.DIST || 'file:///home/user/milchwerk/dist-town/town.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 600)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const T = `window.__game.scene.getScene('Town')`;
const probe = () => p.evaluate(`${T}.probe()`);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const ready = async () => {
  await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 30000 });
  await p.waitForFunction(`${T}.probe().karte.baked`, null, { timeout: 30000 }).catch(() => console.log('KARTE NICHT GEBACKEN'));
  await p.waitForTimeout(500);
};
const pixel = (x, y) => p.evaluate(([x, y]) => new Promise((res) => { window.__game.renderer.snapshotPixel(x, y, (c) => res([c.r, c.g, c.b])); }), [x, y]);

await p.goto(DIST + '?demo=4');
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: 'de', started: true })); Storage.prototype.setItem = () => {}; });
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 30000 });

// ---------- 1. Die Landkarte entsteht von selbst, bleibt aber unsichtbar ----------
let s = await probe();
check(s.lod === 'mittel' && s.karte.a === 0 && !s.karte.rests, 'Start in der Viertel-Ansicht: die Landkarte liegt nicht darüber', s.karte);
await ready();
s = await probe();
check(s.karte.baked && s.karte.roofs && s.karte.a === 0 && !s.karte.rests && s.karte.world >= 1, 'Nach dem Start ist die Landkarte gebacken (mit Dächern), die Landschaft bleibt zu sehen', s.karte);
const tex = await p.evaluate(`(() => { const t = ${T}.textures.get('town_karte'); const im = t.source[0]; return { w: im.width, h: im.height, mb: +(im.width * im.height * 4 / 1048576).toFixed(1) }; })()`);
check(tex.w >= 600 && tex.w <= 1600 && tex.h >= 700 && tex.h <= 1900 && tex.mb < 12, 'Die Landkarte ist ein Bild (Größe und Speicher im Rahmen)', tex);
await shot('1viertel');

// ---------- 2. Herauszoomen: Überblendung ----------
const mid = await p.evaluate(`(() => { const q = ${T}.t.quarters[0]; return { x: q.mid.x, y: q.mid.y }; })()`);
const zoomMin = s.zMin;
check(zoomMin >= 0.12 && zoomMin <= 0.26, 'Die Zoom-Grenze ist die ganze Stadt auf einem Bild', zoomMin.toFixed(3));
await p.evaluate(`${T}.setView(1800, 2300, 0.7)`); await p.waitForTimeout(300);
s = await probe();
check(s.karte.a === 0 && !s.karte.rests, 'Bei Zoom 0,7 keine Landkarte', s.karte);
await p.evaluate(`${T}.setView(1800, 2300, 0.41)`); await p.waitForTimeout(400);
s = await probe();
check(s.karte.a > 0.05 && s.karte.a < 0.95 && !s.karte.rests && s.karte.world >= 1, 'Bei Zoom 0,41 blendet die Landkarte gerade über die Landschaft', s.karte);
await shot('2blende');
await p.evaluate(`${T}.setView(1800, 2300, 0.3)`); await p.waitForTimeout(400);
s = await probe();
check(s.karte.a === 1 && s.karte.rests && s.karte.world === 0, 'Bei Zoom 0,3 liegt die Landkarte ganz da und die Landschaft darunter ruht', s.karte);

// ---------- 3. Ganz herausgezoomt ----------
await p.mouse.move(VW / 2, VH / 2);
for (let k = 0; k < 40; k++) await p.mouse.wheel(0, 200);
await p.waitForTimeout(900);
s = await probe();
check(s.lod === 'weit' && Math.abs(s.view.z - s.zMin) < 0.005, 'Das Mausrad endet an der Grenze im Weitblick', `${s.view.z.toFixed(3)} ${s.lod}`);
check(s.karte.a === 1 && s.karte.rests && s.karte.world === 0, 'Die Landkarte liegt ganz da', s.karte);
const bands = s.tags.filter((t) => t.kind === 'viertel');
const pins = s.tags.filter((t) => t.kind === 'nadel');
check(bands.length === 8 && pins.length === 8, 'Acht Bänder (sieben Viertel und das Milchwerk) und acht Nadeln', `${bands.length} Bänder, ${pins.length} Nadeln`);
check(bands.every((t) => t.alpha >= 0.9) && pins.every((t) => t.alpha >= 0.9), 'Alle sind deutlich zu sehen', JSON.stringify(bands.map((t) => t.alpha)));
const inside = s.tags.filter((t) => t.kind === 'viertel' || t.kind === 'nadel').every((t) => t.x > 40 && t.x < VW - 40 && t.y > 40 && t.y < VH - 20);
check(inside, 'Bänder und Nadeln liegen im Bild', JSON.stringify(s.tags.filter((t) => t.kind === 'viertel').map((t) => [t.id, Math.round(t.x), Math.round(t.y)])));
const names = await p.evaluate(`${T}.tags.filter((t) => t.kind === 'viertel').map((t) => t.box.list.filter((o) => o.type === 'Text').map((o) => o.text))`);
check(names.every((n) => n.length >= 1 && n[0].length >= 3) && new Set(names.map((n) => n[0])).size === 8, 'Jedes Band trägt einen eigenen Namen', JSON.stringify(names));
// Breite der Bänder (Trefferfläche = Band mit Enden): kein Band ragt über den Bildrand
const wide = await p.evaluate(`${T}.tags.filter((t) => t.kind === 'viertel' && t.box.visible).map((t) => [t.id, Math.round(t.box.x - t.box.scaleX * t.hit.w / 2), Math.round(t.box.x + t.box.scaleX * t.hit.w / 2)])`);
check(wide.length === 8 && wide.every((w) => w[1] >= 8 && w[2] <= VW - 8), 'Kein Band ragt über den Bildrand (und nicht über den Rahmen der Landkarte)', JSON.stringify(wide));
// Kein Himmel und kein Schwarz: Die Ecken zeigen das Papier der Landkarte (warm, nicht blau).
const corner = await pixel(6, Math.round(VH / 2));
check(corner[0] >= corner[2] && corner[0] > 150, 'Am Rand liegt Papier statt Himmel', corner);
await shot('3weit');
// Nur die Karten-Marken sind da: keine Namen, Stände, Wünsche der Häuser und Leute
const unwanted = s.tags.filter((t) => ['name', 'stand', 'wunsch', 'schild', 'bauhof', 'tor', 'ortsschild', 'ware', 'fehlt'].includes(t.kind));
check(unwanted.length === 0, 'Ganz heraus stehen keine Haus-Schilder im Bild', JSON.stringify(unwanted.map((t) => t.kind)));
// Schwenken im Weitblick bleibt in der Karte
await p.evaluate(`${T}.setView(300, 300, ${T}.zMin)`); await p.waitForTimeout(300);
s = await probe();
check(s.karte.a === 1 && s.view.z <= s.zMin + 0.002, 'Schwenken am Rand hält die Karte im Bild', JSON.stringify(s.view));
await p.evaluate(`${T}.setView(1800, 2300, ${T}.zMin)`); await p.waitForTimeout(300);

// ---------- 4. Tipp auf eine Nadel und auf ein Band ----------
s = await probe();
const pin = s.tags.find((t) => t.kind === 'nadel' && t.id === 'hof');
await p.mouse.click(pin.x, pin.y - 30); await p.waitForTimeout(1900);
s = await probe();
const hofMid = await p.evaluate(`${T}.t.quarters[0].mid`);
check(s.lod !== 'weit' && s.karte.a === 0 && !s.karte.rests && s.karte.world >= 1, 'Tipp auf die Nadel des Hofs fliegt hin, die Landkarte verschwindet', JSON.stringify([s.view, s.karte]));
check(Math.hypot(s.view.x - hofMid.x, s.view.y - hofMid.y) < 420, 'Der Blick liegt im Hofviertel', JSON.stringify([s.view, hofMid]));
await shot('4hof');
await p.evaluate(`${T}.setView(1800, 2300, ${T}.zMin)`); await p.waitForTimeout(700);
s = await probe();
const band = s.tags.find((t) => t.kind === 'viertel' && t.id === 'dorf');
check(!!band && band.alpha > 0.9, 'Das Band des Dorfs steht im Bild', JSON.stringify(band));
await p.mouse.click(band.x, band.y); await p.waitForTimeout(1900);
s = await probe();
const dorfMid = await p.evaluate(`${T}.t.quarters[1].mid`);
check(s.lod !== 'weit' && Math.hypot(s.view.x - dorfMid.x, s.view.y - dorfMid.y) < 420, 'Tipp auf das Band des Dorfs fliegt ins Dorfviertel', JSON.stringify([s.view, dorfMid]));
await shot('4dorf');

// ---------- 5. Jede Jahreszeit ----------
for (const want of ['sommer', 'fruehling', 'herbst', 'winter']) {
  let got = await p.evaluate(`${T}.season`);
  for (let d = 0; d < 60 && got !== want; d += 1) {
    await p.evaluate((d) => { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(12); (window.__town.townConfig || window.__town).clock = () => t; window.__game.scene.getScene('Town').scene.restart(); }, d);
    await p.waitForTimeout(500);
    got = await p.evaluate(`${T}.season`);
  }
  check(got === want, `die Karte steht im ${want}`, got);
  await ready();
  await p.evaluate(`${T}.setView(1800, 2300, ${T}.zMin)`); await p.waitForTimeout(900);
  s = await probe();
  check(s.karte.baked && s.karte.a === 1 && s.karte.rests && s.tags.filter((t) => t.kind === 'viertel').length === 8, `${want}: Landkarte und acht Bänder stehen`, s.karte);
  const c = await pixel(6, Math.round(VH / 2));
  if (want !== 'winter') check(c[0] >= c[2] && c[0] > 150, `${want}: Am Rand liegt Papier`, c); else check(c[0] > 150 && c[1] > 150 && c[2] > 150, `${want}: Am Rand liegt helles Papier`, c);
  await shot(want);
}
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
