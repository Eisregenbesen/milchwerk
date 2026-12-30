// Weitblick auf der Karte im schrägen Blick, im Browser (nur die Karte, `town.html?demo=4&weit`; im Spiel endet das Herauszoomen vorher):
//   node tests/weitblick.mjs <port|land>     (Adresse mit DIST=file:///…/town.html ändern; Voreinstellung: dist-town der Hauptlinie)
// 1. Von nah bis weit steht dieselbe Karte im Bild: Der Boden ist überall geladen, nirgends ein Loch.
// 2. Ganz herausgezoomt: acht Bänder mit Namen im Bild, keins verdeckt ein anderes, eine Nadel nur über dem eigenen Markt.
// 3. Schwenken am Rand hält die Karte im Bild. Ein Tipp auf ein Band und auf die Nadel fliegt ins Viertel.
// 4. In jeder Jahreszeit steht der Weitblick, ohne Fehler (Bilder nach /tmp/t, WB<p|l>_<Jahreszeit>.png). Endet mit „ALLES OK“.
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
// Alles im Blick ist geladen und trägt die Farben der Jahreszeit.
const fertig = async () => { await p.waitForTimeout(250); await p.waitForFunction(`(() => { const t = ${T}; return t.sys.settings.status === 5 && t.bilder?.jahr === t.season && t.bilder.aufgebaut && t.boden.aufgebaut; })()`, null, { timeout: 40000 }).catch(() => console.log('KARTE NICHT FERTIG')); };
const ready = async () => {
  await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 30000 });
  await fertig();
  await p.waitForTimeout(500);
};
const pixel = (x, y) => p.evaluate(([x, y]) => new Promise((res) => { window.__game.renderer.snapshotPixel(x, y, (c) => res([c.r, c.g, c.b])); }), [x, y]);

await p.goto(DIST + '?demo=4&weit');
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: 'de', started: true })); Storage.prototype.setItem = () => {}; });
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 30000 });

// Der Himmel hinter der Karte ist hell und bläulich. Wo er mitten im Bild durchscheint, fehlt eine Kachel.
const loecher = async () => { const n = []; for (const fx of [0.2, 0.35, 0.5, 0.65, 0.8]) for (const fy of [0.35, 0.5, 0.65]) { const c = await pixel(Math.round(VW * fx), Math.round(VH * fy)); if (c[0] + c[1] + c[2] < 24) n.push([fx, fy, c]); } return n; };

// ---------- 1. Von nah bis weit ----------
await ready();
let s = await probe();
check(s.lod === 'mittel', 'Start in der Viertel-Ansicht', s.lod);
check(s.zMin >= 0.12 && s.zMin <= 0.45, 'Die Zoom-Grenze ist die ganze Stadt auf einem Bild', s.zMin.toFixed(3));
for (const z of [1.7, 0.9, 0.5, 0.3]) {
  await p.evaluate(`${T}.setView(1800, 2300, ${z})`); await fertig();
  const l = await loecher();
  check(l.length === 0, `Bei Zoom ${z} ist der Boden überall da`, l);
}
await shot('1viertel');

// ---------- 2. Ganz herausgezoomt ----------
await p.mouse.move(VW / 2, VH / 2);
for (let k = 0; k < 40; k++) await p.mouse.wheel(0, 200);
await p.waitForTimeout(900);
s = await probe();
check(s.lod === 'weit' && Math.abs(s.view.z - s.zMin) < 0.005, 'Das Mausrad endet an der Grenze im Weitblick', `${s.view.z.toFixed(3)} ${s.lod}`);
const bands = s.tags.filter((t) => t.kind === 'viertel');
const pins = s.tags.filter((t) => t.kind === 'nadel');
check(bands.length === 8 && bands.every((t) => t.alpha >= 0.9), 'Acht Bänder (sieben Viertel und das Milchwerk) sind deutlich zu sehen', JSON.stringify(bands.map((t) => t.alpha)));
check(pins.length <= 1, 'Höchstens eine Nadel: die über dem eigenen Markt', JSON.stringify(pins));
const names = await p.evaluate(`${T}.tags.filter((t) => t.kind === 'viertel').map((t) => t.box.list.filter((o) => o.type === 'Text').map((o) => o.text))`);
check(names.every((n) => n.length >= 1 && n[0].length >= 3) && new Set(names.map((n) => n[0])).size === 8, 'Jedes Band trägt einen eigenen Namen', JSON.stringify(names));
// Trefferfläche = Band mit Enden: kein Band ragt über den Bildrand, keins liegt auf einem anderen.
const wide = await p.evaluate(`${T}.tags.filter((t) => t.kind === 'viertel' && t.box.visible).map((t) => ({ id: t.id, x0: Math.round(t.box.x - t.box.scaleX * t.hit.w / 2), x1: Math.round(t.box.x + t.box.scaleX * t.hit.w / 2), y0: Math.round(t.box.y + t.box.scaleY * (t.hit.oy - t.hit.h / 2)), y1: Math.round(t.box.y + t.box.scaleY * (t.hit.oy + t.hit.h / 2)) }))`);
check(wide.length === 8 && wide.every((w) => w.x0 >= 4 && w.x1 <= VW - 4 && w.y0 > 40 && w.y1 < VH - 4), 'Alle Bänder liegen im Bild', JSON.stringify(wide));
const drauf = []; wide.forEach((a, i) => wide.slice(i + 1).forEach((c) => { if (Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > 4 && Math.abs(a.y0 + a.y1 - c.y0 - c.y1) / 2 < 40) drauf.push([a.id, c.id]); }));
check(drauf.length === 0, 'Kein Band liegt auf einem anderen', JSON.stringify([drauf, wide]));
await shot('3weit');
// Nur die Marken des Weitblicks sind da: keine Namen, Stände, Wünsche der Häuser und Leute
const unwanted = s.tags.filter((t) => ['name', 'stand', 'wunsch', 'schild', 'bauhof', 'tor', 'ortsschild', 'ware', 'fehlt'].includes(t.kind));
check(unwanted.length === 0, 'Ganz heraus stehen keine Haus-Schilder im Bild', JSON.stringify(unwanted.map((t) => t.kind)));

// ---------- 3. Schwenken und hinfliegen ----------
for (const [x, y] of [[0, 0], [3648, 0], [0, 4416], [3648, 4416]]) {
  await p.evaluate(`${T}.setView(${x}, ${y}, 0.5)`); await p.waitForTimeout(250);
  const v = (await probe()).view;
  check(v.x >= 0 && v.x <= 3648 && v.y >= 0 && v.y <= 4416, `Schwenken in die Ecke ${x},${y} hält die Karte im Bild`, JSON.stringify(v));
}
const hinflug = async (kind, id, n) => {
  await p.evaluate(`${T}.setView(1800, 2300, ${T}.zMin)`); await p.waitForTimeout(700);
  const t = (await probe()).tags.find((x) => x.kind === kind && (!id || x.id === id));
  if (!t) { check(false, `${kind} ${id}: steht im Bild`); return; }
  await p.mouse.click(t.x, t.y - (kind === 'nadel' ? 30 : 0));
  // Warten, bis der Flug da ist: Ohne Grafikkarte schafft der Browser hier nur zwei Bilder je Sekunde, eine feste Zeit reicht dann nicht.
  const mid = await p.evaluate(`${T}.t.quarters[${n}].mid`), da = (s) => s.lod !== 'weit' && Math.hypot(s.view.x - mid.x, s.view.y - mid.y) < 420;
  let s = await probe();
  for (let i = 0; i < 60 && !da(s); i++) { await p.waitForTimeout(500); s = await probe(); }
  check(da(s), `Tipp auf ${kind} ${id} fliegt ins Viertel`, JSON.stringify([s.view, mid]));
};
await hinflug('viertel', 'dorf', 1);
await shot('4dorf');
await hinflug('viertel', 'hof', 0);

// ---------- 4. Jede Jahreszeit ----------
for (const want of ['sommer', 'fruehling', 'herbst', 'winter']) {
  let got = await p.evaluate(`${T}.season`);
  for (let d = 0; d < 60 && got !== want; d += 1) {
    await p.evaluate((d) => { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(12); (window.__town.townConfig || window.__town).clock = () => t; window.__game.scene.getScene('Town').scene.restart(); }, d);
    await p.waitForTimeout(500);
    got = await p.evaluate(`${T}.season`);
  }
  check(got === want, `die Karte steht im ${want}`, got);
  await ready();
  await p.evaluate(`${T}.setView(1800, 2300, ${T}.zMin)`); await fertig(); await p.waitForTimeout(500);
  s = await probe();
  const l = await loecher();
  check(s.tags.filter((t) => t.kind === 'viertel').length === 8 && l.length === 0, `${want}: Weitblick mit acht Bändern steht`, l);
  await shot(want);
}
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
