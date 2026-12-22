// Spielarten der Wohnhäuser (G3 der Reihe nach 0.77, seit 0.85), im Browser (nur die Karte, `town.html?demo=4`):
//   node tests/haeuser.mjs      (Adresse mit DIST=file:///…/town.html ändern; Voreinstellung: dist-town der Hauptlinie)
// 1. Jedes Wohnhaus malt in jeder Stufe und Spielart ein Bild mit Inhalt, und die drei Spielarten sehen verschieden aus.
// 2. Auf der Karte (Beispiel 4) stehen mehrere Spielarten, und zwei Häuser derselben Sorte und Stufe, die links oder oben nebeneinander stehen,
//    haben nie dieselbe Spielart.
// 3. Die Gärten (Rasen mit klarer Kante) bauen in allen vier Jahreszeiten ohne Fehler. Bilder: /tmp/t/Haus_<Haus>.png. Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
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

// ---------- 1. Bilder aller Stufen und Spielarten ----------
for (const id of ['bauernhaus', 'reihenhaus', 'wohnblock', 'hochhaus']) {
  const res = await p.evaluate(({ id }) => {
    const cv = window.__town.hausSheet(window.__game.scene.getScene('Town'), id, 1);
    const c = cv.getContext('2d');
    const cw = cv.width / 3, ch = cv.height / 3;
    const bg = c.getImageData(2, 2, 1, 1).data;
    const rows = [];
    for (let v = 0; v < 3; v++) {
      const cols = [];
      for (let st = 0; st < 3; st++) {
        const d = c.getImageData(Math.round(st * cw), Math.round(v * ch), Math.round(cw), Math.round(ch)).data;
        // Wie viele Bildpunkte weichen vom Hintergrund ab, und die mittlere Farbe davon
        let n = 0, r = 0, g = 0, bl = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 60) { n++; r += d[i]; g += d[i + 1]; bl += d[i + 2]; }
        }
        cols.push({ n, r: n ? Math.round(r / n) : 0, g: n ? Math.round(g / n) : 0, b: n ? Math.round(bl / n) : 0 });
      }
      rows.push(cols);
    }
    return { rows, png: cv.toDataURL('image/png') };
  }, { id });
  fs.mkdirSync('/tmp/t', { recursive: true });
  fs.writeFileSync(`/tmp/t/Haus_${id}.png`, Buffer.from(res.png.split(',')[1], 'base64'));
  let empty = 0, same = 0;
  for (let st = 0; st < 3; st++) {
    for (let v = 0; v < 3; v++) {
      if (res.rows[v][st].n < 4000) empty++;
      for (let w = v + 1; w < 3; w++) {
        const a = res.rows[v][st], c2 = res.rows[w][st];
        // Mittlere Farbe und Fläche: Wenn alles fast gleich ist, sind es Zwillinge.
        if (Math.abs(a.r - c2.r) + Math.abs(a.g - c2.g) + Math.abs(a.b - c2.b) < 4 && Math.abs(a.n - c2.n) < a.n * 0.01) same++;
      }
    }
  }
  check(empty === 0, `${id}: alle neun Bilder haben Inhalt`, res.rows.map((r) => r.map((c) => c.n)));
  check(same === 0, `${id}: die drei Spielarten sehen verschieden aus`, res.rows);
}

// ---------- 2. Auf der Karte ----------
const map = await p.evaluate(() => {
  const sc = window.__game.scene.getScene('Town');
  const out = [];
  for (const h of sc.houses) {
    const m = /^tb_(\w+?)_(\d)(?:_v(\d))?$/.exec(h.img.texture.key);
    if (m) out.push({ id: h.p.id, c: h.p.c, r: h.p.r, st: +m[2], v: m[3] ? +m[3] : 0 });
  }
  return out;
});
const wohn = map.filter((h) => ['bauernhaus', 'reihenhaus', 'wohnblock', 'hochhaus'].includes(h.id));
const used = new Set(wohn.map((h) => h.v));
check(wohn.length >= 10, 'auf der Karte stehen mindestens zehn Wohnhäuser', wohn.length);
check(used.size === 3, 'alle drei Spielarten kommen auf der Karte vor', [...used]);
const at = new Map(wohn.map((h) => [`${h.id}:${h.c}:${h.r}`, h]));
let pairs = 0, twins = 0;
for (const h of wohn) for (const [dc, dr] of [[-1, 0], [0, -1]]) {
  const n = at.get(`${h.id}:${h.c + dc}:${h.r + dr}`);
  if (!n) continue;
  pairs++;
  if (n.v === h.v) twins++;
}
check(twins === 0, `gleiche Häuser nebeneinander haben nie dieselbe Spielart (${pairs} Paare)`, twins);

// ---------- 3. Gärten in allen Jahreszeiten ----------
// Die Jahreszeit wechselt alle drei Tage (SEASON_DAYS): vier Sprünge um drei Tage zeigen alle vier.
const seasons = [];
for (let k = 0; k < 4; k++) {
  const got = await p.evaluate(async ([k]) => {
    const t = new Date();
    t.setDate(t.getDate() + 3 * k);
    t.setHours(12);
    (window.__town.townConfig || window.__town).clock = () => t;
    window.__game.scene.getScene('Town').scene.restart();
    await new Promise((r) => setTimeout(r, 1500));
    const sc = window.__game.scene.getScene('Town');
    return { season: sc.season, houses: sc.houses.length, gardens: sc.houses.filter((h) => h.base).length };
  }, [k]);
  seasons.push(got);
}
check(new Set(seasons.map((s) => s.season)).size === 4, 'vier Sprünge zeigen alle vier Jahreszeiten', seasons.map((s) => s.season));
check(seasons.every((s) => s.houses >= 10 && s.gardens >= 10), 'die Karte baut in jeder Jahreszeit ihre Häuser und Gärten', seasons);
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `\n${fails.length} FEHLER` : '\nALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
