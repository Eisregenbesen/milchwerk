// Bilderpaket stil3d.pack: lädt es mit dem echten src/stil3d.ts, malt jedes Bild einmal und prüft die Bilder, auf die das Spiel zählt.
// node tests/stilpaket.mjs   (ALT=<älteres stil3d.pack>: dessen Bilder müssen Punkt für Punkt gleich geblieben sein)
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'rolldown';
import { chromium } from 'playwright-core';

const AUS = 'kreide hofkueche stammtisch treue schnell miete test frisch biohof siegel folie cafe grosskunde kaeseglocke reife kenner thermo stehtisch stempel';
/** Seit 0.99.53 dabei, mit der Größe in Spielpunkten. Ohne sie zeigt das Spiel ein Rückfallbild. */
const NEU = {
  fig_jacki_traurig: [400, 400], fig_jacki_traurig_z: [400, 400], karte_bild_grossandrang: [194, 158],
  siegel: [96, 96], bau_kasse: [96, 96], bau_brotzeit: [96, 96], bitte_zettel: [96, 96],
  zug_werk: [260, 50], blick_werk: [680, 152], wand_werk: [240, 240], boden_werk: [240, 240], picknick_winter: [638, 225],
  ...Object.fromEntries(AUS.split(' ').map((n) => ['aus_e_' + n, [112, 104]])),
};
const ordner = mkdtempSync(join(tmpdir(), 'stilpaket-'));
writeFileSync(join(ordner, 'x.ts'), `import * as s from ${JSON.stringify(resolve('src/stil3d.ts'))}; Object.assign(window, { s })`);
const js = (await build({ input: join(ordner, 'x.ts'), write: false, output: { format: 'iife' } })).output[0].code.replace(/<\/script/g, '<\\/script');
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'), args: ['--disable-webgl'] });
async function lies(datei) {
  const b = readFileSync(datei), n = b.readUInt32LE(0), namen = Object.keys(JSON.parse(b.subarray(4, 4 + n)).bild);
  const p = await browser.newPage(), fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  p.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') fehler.push(m.text()); });
  writeFileSync(join(ordner, 'x.html'), `<!doctype html><body><script id="stil3d-paket" type="text/plain">${b.toString('base64')}</script><script>${js}</script></body>`);
  await p.goto('file://' + join(ordner, 'x.html'));
  const erg = await p.evaluate(async (namen) => {
    await s.ladeStil();
    const aus = {};
    for (const n of namen) {
      const c = s.hatStil(n) ? s.stilBild(n) : null;
      if (!c) { aus[n] = null; continue; }
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let h = 2166136261, deckt = 0;
      for (let i = 0; i < d.length; i++) { h = Math.imul(h ^ d[i], 16777619); if (i % 4 === 3 && d[i] > 20) deckt++; }
      const m = s.stilMass(n);
      aus[n] = [h >>> 0, deckt, m.w, m.h];
    }
    return aus;
  }, namen);
  assert.deepEqual(fehler, []);
  await p.close();
  return erg;
}
try {
  const jetzt = await lies(process.env.STIL3D_PAKET || 'assets/stil3d.pack'), namen = Object.keys(jetzt);
  assert.deepEqual(namen.filter((n) => !jetzt[n] || !jetzt[n][1]), [], 'Bilder fehlen oder sind leer');
  for (const [n, mass] of Object.entries(NEU)) assert.deepEqual(jetzt[n]?.slice(2), mass, n);
  assert.ok(namen.length >= 1190, 'Im Paket fehlen Bilder: ' + namen.length);
  if (process.env.ALT) {
    const alt = await lies(process.env.ALT);
    assert.deepEqual(Object.keys(alt).filter((n) => JSON.stringify(alt[n]) !== JSON.stringify(jetzt[n])), [], 'alte Bilder sehen anders aus');
    console.log(Object.keys(alt).length, 'alte Bilder gleich');
  }
  console.log('stilpaket ok', namen.length, 'Bilder');
} finally { await browser.close(); rmSync(ordner, { recursive: true, force: true }); }
