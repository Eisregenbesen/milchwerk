// Ganze Musikfolgen im aktuellen Build prüfen. Aufruf: node tests/musikfolge.mjs [hof karte …]
// Ohne Ortsnamen laufen alle neun Folgen. URL kann auf einen lokalen Web-Build zeigen.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 812 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.URL || new URL('../dist-single/index.html', import.meta.url).href);
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu'), null, { timeout: 90000 });
  await page.keyboard.press('q');
  await page.waitForFunction(() => window.__music.music.now().song === 'karte');
  const play = async key => {
    await page.evaluate(k => window.__music.music.play(k), key);
    await page.waitForFunction(k => window.__music.music.now().song === k, key);
    return page.evaluate(() => window.__music.music.now().nr);
  };
  const entry = await play('hof');
  for (let i = 1; i <= 4; i++) {
    await play('karte');
    const nr = await play('hof');
    assert.equal(nr, (entry + i) % 4, 'Nächster Besuch im Hofladen');
    assert.equal(await play('hof'), nr, 'Dasselbe Lied läuft im Spieltag weiter');
  }
  console.log('ok    Vier kurze Besuche, beim fünften wieder das erste Lied');

  // Auf demselben Weg wie im Spiel, aber mit der Audio-Uhr statt auf die nächste echte Minute zu warten.
  const places = await page.evaluate(() => {
    window.__game.loop.sleep();
    window.__save().music = 0;
    return Object.keys(window.__music.LIEDER);
  });
  const requested = process.argv.slice(2);
  for (const id of requested.length ? requested : places) {
    assert.ok(places.includes(id), id);
    const lengths = await page.evaluate(key => [0, 1, 2, 3].map(n => window.__music.lengthOf(window.__klang.liedOf(key, n))), id);
    const total = lengths.reduce((a, b) => a + b, 0);
    const { log, peak, rms } = await page.evaluate(([key, seconds]) =>
      window.__renderMusic(key, seconds, { chain: true, rate: 24000, win: 0.5 }), [id, total + 2]);
    assert.deepEqual(log.map(([, k, nr]) => [k, nr]), [0, 1, 2, 3, 0].map(n => [id, n]), id);
    assert.ok(peak > 0.05 && peak < 0.9, `${id}: Spitze ${peak}`);
    const levels = lengths.map((len, i) => {
      const start = log[i][0], end = log[i + 1][0];
      assert.ok(Math.abs(end - start - len) < 0.02, `${id}: Anschluss nach Lied ${i + 1}`);
      const idx = Math.floor(end * 2);
      const seam = rms.slice(idx - 1, idx + 2);
      assert.ok(Math.min(...seam) > 0.003, `${id}: Lücke nach Lied ${i + 1}, Pegel ${seam}`);
      const body = rms.slice(Math.ceil(start * 2), idx);
      return Math.sqrt(body.reduce((sum, v) => sum + v * v, 0) / body.length);
    });
    const spread = 20 * Math.log10(Math.max(...levels) / Math.min(...levels));
    assert.ok(spread < 4, `${id}: Lautstärkeunterschied ${spread.toFixed(2)} dB`);
    console.log(`ok    ${id} · ${total.toFixed(1)} s · Spitze ${peak} · Pegelunterschied ${spread.toFixed(2)} dB`);
  }
  assert.deepEqual(errors, []);
  console.log('ALLES OK');
} finally {
  await browser.close();
}
