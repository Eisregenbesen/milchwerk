// Neun vollständige Sets in Chromium. URL=http://127.0.0.1:5175/ node tests/techno.mjs [hof karte …]
// Node ab 24 liest die Partitur als TypeScript direkt.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { TECHNO, TAKTE } from '../src/config/techno.ts';

const b = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({ viewport: { width: 390, height: 812 }, hasTouch: true });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(process.env.URL || 'http://127.0.0.1:5175/', { timeout: 90000 });
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu'), null, { timeout: 120000 });
  await p.keyboard.press('q');
  const spielt = async id => {
    await p.waitForFunction(k => window.__music.music.now().song === k, id);
    return p.evaluate(() => window.__music.music.now().nr);
  };
  const vorher = await spielt('karte');
  const stil = art => p.evaluate(a => { window.__save().musicStyle = a; window.__music.music.restyle(); }, art);
  const besuch = async ort => {
    await p.evaluate(k => window.__music.music.play(k), ort);
    return spielt('techno:' + ort);
  };
  await stil('techno');
  const karte = await spielt('techno:karte');
  const hof = await besuch('hof');
  for (let i = 1; i <= 4; i++) {
    assert.equal(await besuch('karte'), (karte + i) % 4);
    assert.equal(await besuch('hof'), (hof + i) % 4);
    assert.equal(await besuch('hof'), (hof + i) % 4);
  }
  await besuch('karte');
  await stil('gemuetlich');
  assert.equal(await spielt('karte'), (vorher + 1) % 4);
  await stil('techno');
  assert.equal(await spielt('techno:karte'), (karte + 2) % 4);
  console.log('ok    Wiedereinstieg, Laden → Schicht und getrennte Positionen beider Stile');
  await p.evaluate(() => { window.__game.loop.sleep(); window.__save().music = 0; });
  const orte = process.argv.slice(2);
  for (const ort of orte.length ? orte : Object.keys(TECHNO)) {
    const id = 'techno:' + ort;
    const dauer = TAKTE * 240 / TECHNO[ort].bpm, ende = dauer * 4;
    const { peak, log, rms } = await p.evaluate(([id, s]) => window.__renderMusic(id, s + 2, {
      rate: 24000, chain: true, win: 0.1,
    }), [id, ende]);
    assert.deepEqual(log.map(([, k, nr]) => [k, nr]), [0, 1, 2, 3, 0].map(n => [id, n]));
    assert.ok(peak > 0.05 && peak < 0.9, id + ' Spitze ' + peak);
    const pegel = log.slice(1).map(([t], i) => {
      assert.ok(Math.abs(t - log[i][0] - dauer) < 0.02, id + ' Anschluss ' + i);
      const ix = Math.floor(t * 10);
      assert.ok(Math.min(...rms.slice(ix - 2, ix + 3)) > 0.002, id + ' Lücke vor Taktwechsel ' + i);
      const part = rms.slice(Math.ceil(log[i][0] * 10), ix);
      return Math.sqrt(part.reduce((s, x) => s + x * x, 0) / part.length);
    });
    const db = 20 * Math.log10(Math.max(...pegel) / Math.min(...pegel));
    assert.ok(db < 2, id + ' Lautstärkeunterschied ' + db);
    console.log(`ok    ${ort} · ${ende.toFixed(1)} s · Spitze ${peak} · Pegelunterschied ${db.toFixed(2)} dB`);
  }
  assert.deepEqual(errors, []);
  console.log('ALLES OK');
} finally { await b.close(); }
