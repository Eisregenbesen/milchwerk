// URL=http://127.0.0.1:5173/ node tests/vorplatz.mjs  (optional BILDER=...)
// Die Märkte stehen vor diesem Test bereits im isolierten Browserprofil.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.CANVAS ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
});
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
const ids = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const laden = stars => ({ stars, day: 16, seen: 15, tillAt: Date.now(), upgrades: {}, stock: {} });
try {
  await p.addInitScript(s => localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)), {
    v: 3, mode: 'bahnhof', ...laden(30), shops: Object.fromEntries(ids.slice(0, -1).map(id => [id, laden(30)])),
    stadt: 90000, tutDone: true, music: 0, sound: 0, started: true, wishSeen: true, hubSeen: true, lang: 'de',
    sammeln: { blatt: ['tiere-laden'] },
    story: { prolog: 'gesehen', moments: ['tag1', 'kauf'], handover: 99 },
  });
  await p.goto(process.env.URL || new URL('../dist-single/index.html', import.meta.url).href, { timeout: 120000 });
  await p.waitForFunction(() => window.__game?.scene.isActive('Map')
    && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });
  await p.evaluate(() => {
    window.karte = window.__game.scene.getScene('Map');
    window.anzahl = id => [...karte.bilder.dinge].filter(d => d.name === 'vorplatz_' + id).length;
  });
  await p.waitForFunction(() => karte.scene.isActive() && karte.bilder?.dinge.size, null, { timeout: 60000 });
  console.log('Karte geöffnet');
  assert.deepEqual(await p.evaluate(ids => ids.map(anzahl), ids), ids.map(() => 3));
  await p.evaluate(() => karte.enterPhoto());
  for (const id of ids) {
    const clip = await p.evaluate(id => {
      const { x, y } = karte.stopAt(id);
      karte.setView(x, y, 1.75);
      const m = karte.toScreen(x, y);
      const g = window.__game, r = g.canvas.getBoundingClientRect(), k = r.width / g.scale.width;
      return { x: r.x + m.x * k - 240, y: r.y + m.y * k - 260, width: 480, height: 420 };
    }, id);
    // Nach einem Sprung lädt die Karte noch fehlende Bögen im Hintergrund.
    await p.waitForFunction(id => [...karte.bilder.dinge].filter(d =>
      d.name === 'vorplatz_' + id && d.visible && d.koerper?.visible
    ).length === 3, id, { timeout: 60000 });
    if (process.env.BILDER) {
      await p.waitForTimeout(1400);
      await p.screenshot({path: process.env.BILDER + '/vorplatz-' + id + '.png', clip});
    }
  }
  console.log('Alle sieben Märkte mit je drei Motiven');
  // Dieselbe Karte nach dem Drehen. Die ersten sechs Märkte bekommen die Grenzfälle.
  await p.evaluate(() => {
    const stand = window.__save();
    window.vorher = karte.bilder;
    stand.miles = ['hof-sterne'];
    for (const [id, sterne] of Object.entries({ hof: 0, dorf: 0, markt: 1, bio: 14, gross: 15, feinkost: 29 })) {
      stand.shops[id].stars = sterne;
    }
  });
  await p.setViewportSize({ width: 390, height: 812 });
  await p.waitForFunction(() => karte.bilder !== vorher && karte.bilder.dinge.size, null, { timeout: 60000 });
  assert.deepEqual(await p.evaluate(ids => ids.map(anzahl), ids), [3, 0, 1, 1, 2, 2, 3]);
  console.log('Hochformat, Sternschwellen und bereits abgeschlossener Hof OK');
  assert.deepEqual(fehler, []);
} finally { await browser.close(); }
