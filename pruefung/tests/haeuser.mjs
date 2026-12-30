// Spielarten der Wohnhäuser (G3 der Reihe nach 0.77, seit 0.85), im Browser (nur die Karte, `town.html?demo=4`):
//   node tests/haeuser.mjs      (Adresse mit DIST=file:///…/town.html ändern; Voreinstellung: dist-town der Hauptlinie)
// 1. Jedes Wohnhaus hat im Kartenpaket in jeder Stufe und Spielart ein Bild mit Inhalt, und die drei Spielarten sehen verschieden aus.
// 2. Auf der Karte (Beispiel 4) stehen mehrere Spielarten, und zwei Häuser derselben Sorte und Stufe, die links oder oben nebeneinander stehen,
//    haben nie dieselbe Spielart.
// 3. Die Karte steht in allen vier Jahreszeiten, alle Bilder tragen die Farben der Jahreszeit. Bilder: /tmp/t/Haus_<Haus>.png. Endet mit „ALLES OK“.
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
// Einfache Schärfe: `snapshotArea` liest echte Bildpunkte. Am Rechner zeichnet das Spiel feiner, dann träfe der Ausschnitt eine andere Stelle.
await p.evaluate(() => window.__hidpi?.set(1));

// ---------- 1. Bilder aller Stufen und Spielarten ----------
// Neun Bilder nebeneinander auf glattem Grund, so wie sie auch im Hausblatt stehen, und dann ein Foto vom Bildschirm.
const KW = 200, KH = 260;
for (const id of ['bauernhaus', 'reihenhaus', 'wohnblock', 'hochhaus']) {
  await p.evaluate(({ id, KW, KH }) => {
    const sc = window.__game.scene.getScene('Town');
    const teile = [sc.add.rectangle(0, 0, 3 * KW, 3 * KH, 0xbde5a0).setOrigin(0).setDepth(9000)];
    for (let v = 0; v < 3; v++) for (let st = 0; st < 3; st++) teile.push(sc.bilder.ausschnitt(`${id}_${st + 1}_${v}`, (st + 0.5) * KW, (v + 1) * KH - 12).setOrigin(0.5, 1).setDepth(9001));
    window.__blatt = teile;
  }, { id, KW, KH });
  await p.waitForFunction(() => window.__blatt.slice(1).every((o) => o.texture.key !== '__DEFAULT'), null, { timeout: 20000 });
  await p.waitForTimeout(300);
  const res = await p.evaluate(({ KW, KH }) => new Promise((fertig) => window.__game.renderer.snapshotArea(0, 0, 3 * KW, 3 * KH, (im) => {
    const cv = document.createElement('canvas');
    cv.width = 3 * KW; cv.height = 3 * KH;
    const c = cv.getContext('2d');
    c.drawImage(im, 0, 0);
    const rows = [];
    for (let v = 0; v < 3; v++) {
      const cols = [];
      for (let st = 0; st < 3; st++) {
        const d = c.getImageData(st * KW, v * KH, KW, KH).data;
        // Wie viele Bildpunkte weichen vom Hintergrund ab, und die mittlere Farbe davon
        let n = 0, r = 0, g = 0, bl = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (Math.abs(d[i] - 0xbd) + Math.abs(d[i + 1] - 0xe5) + Math.abs(d[i + 2] - 0xa0) > 60) { n++; r += d[i]; g += d[i + 1]; bl += d[i + 2]; }
        }
        cols.push({ n, r: n ? Math.round(r / n) : 0, g: n ? Math.round(g / n) : 0, b: n ? Math.round(bl / n) : 0 });
      }
      rows.push(cols);
    }
    for (const o of window.__blatt) o.destroy();
    fertig({ rows, png: cv.toDataURL('image/png') });
  })), { KW, KH });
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
const map = await p.evaluate(() => window.__game.scene.getScene('Town').houses.map((h) => {
  const m = /^\w+?_(\d)(?:_(\d))?$/.exec(h.ding.key);
  return { id: h.p.id, c: h.p.c, r: h.p.r, st: m ? +m[1] : 0, v: m && m[2] ? +m[2] : 0 };
}));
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

// ---------- 3. Alle vier Jahreszeiten ----------
// Die Jahreszeit wechselt alle drei Tage (SEASON_DAYS): vier Sprünge um drei Tage zeigen alle vier.
const seasons = [];
for (let k = 0; k < 4; k++) {
  const got = await p.evaluate(async ([k]) => {
    const t = new Date();
    t.setDate(t.getDate() + 3 * k);
    t.setHours(12);
    (window.__town.townConfig || window.__town).clock = () => t;
    window.__game.scene.getScene('Town').scene.restart();
    const sc = window.__game.scene.getScene('Town');
    await new Promise((r) => setTimeout(r, 500));
    for (let i = 0; i < 100 && !(sc.sys.settings.status === 5 && sc.bilder?.jahr === sc.season && sc.bilder.aufgebaut); i++) await new Promise((r) => setTimeout(r, 200));
    return { season: sc.season, houses: sc.houses.length, fertig: sc.bilder.aufgebaut };
  }, [k]);
  seasons.push(got);
}
check(new Set(seasons.map((s) => s.season)).size === 4, 'vier Sprünge zeigen alle vier Jahreszeiten', seasons.map((s) => s.season));
check(seasons.every((s) => s.houses >= 10 && s.fertig), 'die Karte baut in jeder Jahreszeit ihre Häuser und färbt alle Bilder um', seasons);
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `\n${fails.length} FEHLER` : '\nALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
