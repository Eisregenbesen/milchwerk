// Landschaft der Karte (G2 der Reihe nach 0.77, seit 0.84), im Browser (nur die Karte, `town.html?demo=4`):
//   node tests/landschaft.mjs      (Adresse mit DIST=file:///…/town.html ändern; Voreinstellung: dist-town der Hauptlinie)
// 1. Bäume und Hecken aus dem Kartenpaket: Laub ist im Sommer und Frühling grün (mit Blüten), im Herbst warm, im Winter mit
//    Schnee; Tannen bleiben grün (außer im Winter).
// 2. Die Karte legt in jeder Jahreszeit ihren Boden ohne Fehler, die Felder stehen im Modell.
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
// Einfache Schärfe: `snapshotArea` liest echte Bildpunkte. Am Rechner zeichnet das Spiel feiner, dann träfe der Ausschnitt eine andere Stelle.
await p.evaluate(() => window.__hidpi?.set(1));
const T = `window.__game.scene.getScene('Town')`;

// ---------- 1. Bäume je Jahreszeit ----------
// Die Sommerbilder aus dem Kartenpaket färbt das Spiel um. Hier stehen sie einmal nebeneinander auf rosa Grund (den gibt es in keinem Baum).
const ROWS = ['baum_0', 'baum_1', 'baum_2', 'baum_3', 'obst_0', 'tanne_0', 'tanne_1', 'tanne_2', 'deko_hecke'];
const KW = 140, KH = 200, SP = 5;
const fertig = async () => { await p.waitForTimeout(250); await p.waitForFunction(`(() => { const t = ${T}; return t.sys.settings.status === 5 && t.bilder?.jahr === t.season && t.bilder.aufgebaut && t.boden.aufgebaut; })()`, null, { timeout: 40000 }).catch(() => console.log('KARTE NICHT FERTIG')); };
const stats = async () => {
  await p.evaluate(({ rows, KW, KH, SP }) => {
    const sc = window.__game.scene.getScene('Town');
    const teile = [sc.add.rectangle(0, 0, SP * KW, 2 * KH, 0xff00ff).setOrigin(0).setDepth(9000)];
    rows.forEach((n, i) => teile.push(sc.bilder.ausschnitt(n, (i % SP + 0.5) * KW, (Math.floor(i / SP) + 1) * KH - 6).setOrigin(0.5, 1).setDepth(9001)));
    window.__blatt = teile;
  }, { rows: ROWS, KW, KH, SP });
  await p.waitForFunction(() => window.__blatt.slice(1).every((o) => o.texture.key !== '__DEFAULT'), null, { timeout: 20000 });
  await p.waitForTimeout(400);
  return p.evaluate(({ rows, KW, KH, SP }) => new Promise((res) => window.__game.renderer.snapshotArea(0, 0, SP * KW, 2 * KH, (im) => {
    for (const o of window.__blatt) o.destroy();
    const cv = document.createElement('canvas'); cv.width = SP * KW; cv.height = 2 * KH;
    const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
    const out = {};
    rows.forEach((name, i) => {
      const d = cx.getImageData((i % SP) * KW, Math.floor(i / SP) * KH, KW, KH).data;
      let n = 0, green = 0, warm = 0, snow = 0, blossom = 0;
      for (let k = 0; k < d.length; k += 4) {
        const r = d[k], g = d[k + 1], b = d[k + 2];
        // rosa Grund und weicher Rand
        if (r > g + 90 && b > g + 90) continue;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), e = mx - mn;
        n++;
        const h = e < 1 ? -1 : (mx === r ? ((g - b) / e + 6) % 6 : mx === g ? (b - r) / e + 2 : (r - g) / e + 4) * 60;
        if (h >= 62 && h <= 175 && e > 25) green++;
        if ((h >= 0 && h < 58 || h > 335) && e > 40) warm++;
        if (mn > 170 && b >= r) snow++;
        if (r > 200 && r > g + 15 && b > g - 15 && mn > 120) blossom++;
      }
      out[name] = { n, green: green / n, warm: warm / n, snow: snow / n, blossom: blossom / n };
    });
    res(out);
  })), { rows: ROWS, KW, KH, SP });
};
const f = (x) => Math.round(x * 100) / 100;
const zahlen = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'n' ? v : f(v)]));
const laub = ['baum_0', 'baum_1', 'baum_2', 'baum_3', 'obst_0', 'deko_hecke'], nadel = ['tanne_0', 'tanne_1', 'tanne_2'];
const farben = {
  sommer: (S) => { for (const a of [...laub, ...nadel]) check(S[a].n > 1500 && S[a].green >= 0.6 && S[a].snow < 0.02, `Sommer: ${a} ist grün`, zahlen(S[a])); },
  fruehling: (S) => { for (const a of laub) check(S[a].green >= 0.4, `Frühling: ${a} ist frisch grün`, zahlen(S[a])); check(laub.some((a) => S[a].blossom > 0.05), 'Frühling: Laubbäume blühen', laub.map((a) => f(S[a].blossom))); for (const a of nadel) check(S[a].green >= 0.6, `Frühling: ${a} bleibt grün`, zahlen(S[a])); },
  herbst: (S) => { for (const a of laub) check(S[a].warm >= 0.5, `Herbst: ${a} hat warmes Laub`, zahlen(S[a])); for (const a of nadel) check(S[a].green >= 0.5, `Herbst: ${a} bleibt grün`, zahlen(S[a])); },
  winter: (S) => { for (const a of [...laub, ...nadel]) check(S[a].snow >= 0.05 && S[a].green < 0.35, `Winter: ${a} trägt Schnee`, zahlen(S[a])); },
};

// ---------- 2. Jede Jahreszeit auf der Karte ----------
const model = await p.evaluate(() => { const t = window.__town.town(); return { fields: t.fields.length, hecken: t.scenery.filter((o) => o.kind === 'hecke').length }; });
check(model.fields >= 15 && model.hecken >= 200, 'die Karte kennt Felder und Hecken', model);
for (const want of ['sommer', 'fruehling', 'herbst', 'winter']) {
  let got = await p.evaluate(`${T}.season`);
  for (let d = 0; d < 60 && got !== want; d += 1) {
    await p.evaluate((d) => { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(12); (window.__town.townConfig || window.__town).clock = () => t; window.__game.scene.getScene('Town').scene.restart(); }, d);
    await p.waitForTimeout(500);
    got = await p.evaluate(`${T}.season`);
  }
  await fertig();
  check(got === want, `die Karte steht im ${want}`, got);
  farben[want](await stats());
  await p.evaluate(`${T}.setView(1000, 3300, 0.8)`);
  await fertig(); await p.waitForTimeout(300);
  const teile = await p.evaluate(`(() => { const b = ${T}.boden; return { da: b.grob.filter((q) => q.bild).length, soll: b.grob.length, jahr: b.stand.jahr }; })()`);
  check(teile.da === teile.soll && teile.soll >= 8 && teile.jahr === want, `${want}: Der Boden liegt ganz da`, teile);
  await p.screenshot({ path: `/tmp/t/Land_${want}.png` });
}
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
