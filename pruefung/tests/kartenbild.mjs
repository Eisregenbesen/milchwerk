// Grafik auf der Karte (seit 0.58): node tests/kartenbild.mjs [port|land]
// Prüft die neuen Bilder (Kuh blinzelt, Hühner, Katze, Mauer, Leute, Fahrzeuge), dass Hühner und Katze nur im nahen Zoom
// zu sehen sind, dass Kühe blinzeln, Hühner picken und Leute beim Gehen schaukeln, den Texturspeicher und die Galerie-Seiten.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const fmt = process.argv[2] || 'port';
const vp = fmt === 'land' ? { width: 1280, height: 720 } : { width: 720, height: 1280 };
const TOWN = process.env.DIST || 'file:///home/user/milchwerk/dist-town/town.html';
const GAME = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
// Texturspeicher in Beispiel 4 nach vier nahen Blicken: 0.57 hatte 113,2 MB, erlaubt sind 30 % mehr.
const MEM_BASE = 113.2;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: vp });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 600)); });
let bad = 0, good = 0;
const ok = (c, m) => { if (c) good++; else { bad++; console.log('FEHLER', m); } };

await p.goto(TOWN + '?demo=4');
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ music: 0, sound: 0, lang: 'de', started: true })); Storage.prototype.setItem = () => {}; });
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Town'), null, { timeout: 20000 });
await p.waitForTimeout(1200);
const T = "window.__game.scene.getScene('Town')";
const keys = ['town_kuh', 'town_kuh_zu', 'town_huhn0', 'town_huhn1', 'town_katze0', 'town_katze1', 'town_mauer', 'town_ped0_0', 'town_ped9_1', 'town_car0', 'town_bus', 'town_trecker', 'town_lok'];
const have = await p.evaluate((ks) => ks.filter((k) => !window.__game.textures.exists(k)), keys);
ok(have.length === 0, `Bilder fehlen: ${have}`);
// Weit weg: Hühner und Katze unsichtbar. Nah: sichtbar.
await p.evaluate(`${T}.setView(1800, 2400, 0.5)`);
await p.waitForTimeout(400);
let pr = await p.evaluate(`${T}.probe()`);
ok(pr.hens === 3 && pr.cat === true, `3 Hühner und eine Katze erwartet: ${pr.hens}, ${pr.cat}`);
ok(pr.life.hens === 0 && pr.life.cat === 0, `weit: Hühner/Katze sollen unsichtbar sein ${JSON.stringify(pr.life)}`);
await p.evaluate(`${T}.setView(960, 3600, 1.3)`);
await p.waitForTimeout(400);
pr = await p.evaluate(`${T}.probe()`);
ok(pr.life.hens === 1 && pr.life.cat === 1 && pr.life.cows === 1, `nah: alles sichtbar ${JSON.stringify(pr.life)}`);
// Leben: Kühe blinzeln, Hühner picken, Leute schaukeln (6 Sekunden zusehen).
await p.evaluate(`${T}.setView(1800, 3830, 1.6)`);
const seen = await p.evaluate(async () => {
  const s = window.__game.scene.getScene('Town');
  const out = { zu: 0, pick: 0, tilt: 0 };
  for (let k = 0; k < 120; k++) {
    for (const c of s.cows) {
      if (c.o.texture.key === 'town_kuh_zu') out.zu++;
      if (c.o.texture.key === 'town_huhn1') out.pick++;
    }
    for (const w of s.walkers) if (Math.abs(w.o.rotation) > 0.02) out.tilt++;
    await new Promise((r) => setTimeout(r, 50));
  }
  return out;
});
ok(seen.zu > 0, `keine Kuh hat geblinzelt ${JSON.stringify(seen)}`);
ok(seen.pick > 0, `kein Huhn hat gepickt ${JSON.stringify(seen)}`);
ok(seen.tilt > 0, `niemand schaukelt beim Gehen ${JSON.stringify(seen)}`);
await p.screenshot({ path: `/tmp/t/KB_${fmt}_weide.png` });
await p.evaluate(`${T}.setView(960, 3600, 1.5)`);
await p.waitForTimeout(800);
await p.screenshot({ path: `/tmp/t/KB_${fmt}_hof.png` });
// Texturspeicher nach vier nahen Blicken
for (const [x, y, z] of [[960, 3600, 1.3], [1800, 3830, 1.6], [1850, 3130, 1.5], [2560, 2550, 1.5]]) { await p.evaluate(`${T}.setView(${x}, ${y}, ${z})`); await p.waitForTimeout(900); }
const mem = await p.evaluate(() => { let sum = 0; const list = window.__game.textures.list; for (const k in list) { const src = list[k].source[0]; if (src && src.width) sum += src.width * src.height * 4; } return +(sum / 1048576).toFixed(1); });
console.log('Texturspeicher', mem, 'MB, Grenze', +(MEM_BASE * 1.3).toFixed(1));
if (fmt === 'port') ok(mem <= MEM_BASE * 1.3, `Texturspeicher ${mem} MB über der Grenze`);

// Galerie: Gebäude je Art und das Leben auf der Karte, ohne Fehler.
for (const [q, min] of [['galerie=leben', 40], ['galerie=bauten&art=wohnen', 12], ['galerie=bauten&art=maerkte', 15], ['galerie=bauten&art=betrieb,versorgung', 30], ['galerie=bauten&art=partner,wahrzeichen,stadt', 30]]) {
  await p.goto(`${GAME}?${q}`);
  await p.waitForFunction(() => window.__galerie, null, { timeout: 20000 });
  await p.waitForTimeout(600);
  const n = await p.evaluate(() => window.__galerie.arts());
  ok(n >= min, `${q}: ${n} Bilder, erwartet mindestens ${min}`);
  await p.screenshot({ path: `/tmp/t/KB_${fmt}_${q.replace(/[^a-z]+/g, '_')}.png` });
}
ok(errs.length === 0, `Seitenfehler: ${errs.length}`);
console.log(bad ? `ROT: ${bad} Fehler, ${good} ok` : `ALLES OK (${good} ok)`);
console.log('errors', JSON.stringify(errs));
await b.close();
process.exit(bad ? 1 : 0);
