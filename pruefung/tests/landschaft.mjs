// Landschaft der Karte (G2 der Reihe nach 0.77, seit 0.84), im Browser (nur die Karte, `town.html?demo=4`):
//   node tests/landschaft.mjs      (Adresse mit DIST=file:///…/town.html ändern; Voreinstellung: dist-town der Hauptlinie)
// 1. Alle Baumbilder jeder Jahreszeit: Laubbäume sind im Sommer und Frühling grün (nicht grau), im Herbst warm, im Winter mit
//    Schnee; Nadelbäume bleiben grün (außer im Winter).
// 2. Die Karte baut in jeder Jahreszeit ihren Boden ohne Fehler, die Felder stehen im Modell, der Boden steht im Bild.
// Bilder nach /tmp/t (Land_<Jahreszeit>.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const DIST = process.env.DIST || 'file:///home/user/milchwerk/dist-town/town.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 720, height: 1280 } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 600)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(DIST + '?demo=4');
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: 'de', started: true })); Storage.prototype.setItem = () => {}; });
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 30000 });
await p.waitForTimeout(1500);
const T = `window.__game.scene.getScene('Town')`;

// ---------- 1. Baumbilder je Jahreszeit ----------
const ROWS = ['linde', 'apfel', 'birke', 'pappel', 'eiche', 'weide', 'fichte', 'tanne', 'kiefer', 'busch', 'stein', 'hecke'];
const stats = (season) => p.evaluate(([season, rows]) => {
  const scene = window.__game.scene.getScene('Town');
  const cv = window.__town.baumSheet(scene, season, 1);
  const cx = cv.getContext('2d');
  const W = cv.width, H = cv.height, rowH = H / rows.length;
  const img = cx.getImageData(0, 0, W, H).data;
  const bg = [img[0], img[1], img[2]];
  const hue = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 1) return -1; let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return h * 60; };
  const out = {};
  rows.forEach((name, row) => {
    let n = 0, green = 0, warm = 0, white = 0, grey = 0, snow = 0;
    for (let y = Math.floor(row * rowH); y < Math.floor((row + 1) * rowH); y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = img[i], g = img[i + 1], bl = img[i + 2];
        if (img[i + 3] < 200) continue;
        // Schnee: bläulich weiß (der Hintergrund ist im Winter blass grünlich, dort ist Blau nicht größer als Grün)
        if (r >= 235 && g >= 238 && bl >= r + 4 && bl >= g) snow++;
        // nur Bildpunkte, die sich vom Hintergrund unterscheiden
        if (Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(bl - bg[2]) < 60) continue;
        const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
        const l = (mx + mn) / 510, d = (mx - mn) / 255;
        const s = d < 1e-6 ? 0 : d / (1 - Math.abs(2 * l - 1));
        const h = hue(r, g, bl);
        // Stamm (Braun) und dunkle Kontur zählen nicht
        if (l < 0.18) continue;
        if (h >= 15 && h <= 40 && l < 0.45) continue;
        n++;
        if (l > 0.86) white++;
        if (s < 0.2) grey++;
        if (h >= 62 && h <= 175 && s >= 0.2) green++;
        if (((h >= 0 && h <= 70) || h >= 335) && s >= 0.25) warm++;
      }
    }
    out[name] = { n, green: n ? green / n : 0, warm: n ? warm / n : 0, white: n ? white / n : 0, grey: n ? grey / n : 0, snow };
  });
  return out;
}, [season, ROWS]);
const S = {};
for (const se of ['sommer', 'fruehling', 'herbst', 'winter']) S[se] = await stats(se);
const f = (x) => Math.round(x * 100) / 100;
for (const a of ['linde', 'eiche', 'pappel', 'busch', 'hecke']) {
  check(S.sommer[a].n > 200 && S.sommer[a].green >= 0.6, `Sommer: ${a} ist grün`, { n: S.sommer[a].n, grün: f(S.sommer[a].green) });
  check(S.fruehling[a].n > 200 && S.fruehling[a].green >= 0.45 && S.fruehling[a].grey < 0.4, `Frühling: ${a} ist frisch grün, nicht grau`, { grün: f(S.fruehling[a].green), grau: f(S.fruehling[a].grey) });
}
check(S.fruehling.apfel.grey < 0.4, 'Frühling: der Apfelbaum ist nicht grau', f(S.fruehling.apfel.grey));
for (const a of ['linde', 'eiche', 'busch', 'hecke']) check(S.herbst[a].warm >= 0.35, `Herbst: ${a} hat warmes Laub`, { warm: f(S.herbst[a].warm), grün: f(S.herbst[a].green) });
for (const a of ['fichte', 'tanne']) {
  check(S.sommer[a].green >= 0.5, `Sommer: ${a} ist grün`, f(S.sommer[a].green));
  check(S.herbst[a].green >= 0.45, `Herbst: ${a} bleibt grün`, f(S.herbst[a].green));
}
for (const a of ['linde', 'eiche']) check(S.winter[a].snow >= 120, `Winter: ${a} trägt Schnee`, S.winter[a].snow);
for (const a of ['fichte', 'busch', 'hecke']) check(S.winter[a].snow >= 25, `Winter: ${a} trägt Schnee`, S.winter[a].snow);
check(S.sommer.linde.snow < 20, 'Sommer: kein Schnee auf der Linde', S.sommer.linde.snow);
check(ROWS.every((a) => S.sommer[a].n > 60), 'jede Sorte hat ein Bild', ROWS.filter((a) => S.sommer[a].n <= 60));

// ---------- 2. Boden in jeder Jahreszeit ----------
const model = await p.evaluate(() => { const t = window.__town.town(); return { fields: t.fields.length, hecken: t.scenery.filter((o) => o.kind === 'hecke').length }; });
check(model.fields >= 15 && model.hecken >= 200, 'die Karte kennt Felder und Hecken', model);
for (const want of ['sommer', 'fruehling', 'herbst', 'winter']) {
  let got = await p.evaluate(`${T}.season`);
  for (let d = 0; d < 60 && got !== want; d += 1) {
    await p.evaluate((d) => { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(12); (window.__town.townConfig || window.__town).clock = () => t; window.__game.scene.getScene('Town').scene.restart(); }, d);
    await p.waitForTimeout(500);
    got = await p.evaluate(`${T}.season`);
  }
  await p.waitForTimeout(1500);
  check(got === want, `die Karte steht im ${want}`, got);
  const info = await p.evaluate(`(() => { const s = ${T}; const k = s.textures.getTextureKeys().filter((x) => x.startsWith('town_g')); const b = s.textures.getTextureKeys().filter((x) => x.startsWith('town_b_')); return { chunks: k.length, baeume: b.length }; })()`);
  check(info.chunks >= 4, `${want}: Boden gebacken`, info);
  await p.evaluate(`${T}.setView(1000, 3300, 0.8)`);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `/tmp/t/Land_${want}.png` });
}
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
