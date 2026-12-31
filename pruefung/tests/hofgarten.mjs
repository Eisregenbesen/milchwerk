// Vom ersten Stern bis zum Garten. Ohne Spielschalter, nur im isolierten Browserprofil.
// URL=http://127.0.0.1:5173/ node tests/hofgarten.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: process.env.CANVAS ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'],
});
const url = process.env.URL || new URL('../dist-single/index.html', import.meta.url).href;
const seite = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const fehler = [];
seite.on('pageerror', e => fehler.push(e.message));

async function morgen() {
  await seite.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });
  await seite.evaluate(() => {
    const g = window.__game;
    g.loop.stop();
    // Wie in ersttag.mjs laufen Uhr und Animationen gemeinsam, unabhängig von der Bildrate.
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    window.schritt = (n = 1) => {
      for (let i = 0; i < n; i++) { jetzt += 33; t += 33; g.headlessStep(t, 33); }
    };
    window.garten = () => g.scene.getScene('Game').children.list
      .filter(o => o.name === 'hofgarten' && o.visible && o.mask && !o.input).map(o => o.texture.key);
    g.scene.getScene('Menu').scene.start('Game');
    window.schritt(4);
  });
}

try {
  await seite.addInitScript(() => {
    const key = 'milchwerk-save-v2';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      v: 3, day: 1, started: true, mode: 'hof', stars: 0, tutDone: true, lang: 'de', music: 0, sound: 0,
      story: { prolog: 'gesehen', moments: ['tag1', 'kauf'], handover: 99 },
    }));
  });
  await seite.goto(url, { timeout: 120000 });
  await morgen();
  assert.deepEqual(await seite.evaluate(() => window.garten()), []);
  const abend = await seite.evaluate(() => {
    const g = window.__game, tag = g.scene.getScene('Game');
    for (let i = 0; tag.startOpen && i < 6; i++)
      tag.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input).emit('pointerdown', g.input.activePointer);
    // Ein Verkauf und drei verpasste Bestellungen ergeben genau einen Stern.
    Object.assign(tag.stats, { served: 1, missed: 3 });
    tag.endDay();
    for (let i = 0; i < 100 && !g.scene.isActive('Shop'); i++) window.schritt();
    const shop = g.scene.getScene('Shop'), stempel = shop.children.getByName('hofstempel');
    const vorher = stempel.visible;
    window.schritt(21);
    const bewegt = shop.tweens.isTweening(stempel);
    shop.feier.ueberspringen();
    return [window.__save().stars, vorher, bewegt, stempel.visible,
      // Seit 0.99.54 ist der Stempel so groß, dass seine Schrift lesbar bleibt.
      stempel.scale === shop.feier.hofMass && stempel.scale >= 1, stempel.angle,
      stempel.list.find(o => o.texture?.key.startsWith('deko_'))?.texture.key];
  });
  assert.deepEqual(abend, [1, false, true, true, true, 0, 'deko_sonnenblumen']);
  await seite.reload({ timeout: 120000 });
  await morgen();
  assert.deepEqual(await seite.evaluate(() => [window.__save().stars, ...window.garten()]), [1, 'deko_sonnenblumen']);
  console.log('ok    Erster Stern, animierter Aufkleber, Überspringen und Neuladen');
  const stufen = await seite.evaluate(() => {
    const g = window.__game, tag = g.scene.getScene('Game'), stand = window.__save();
    const stadt = () => JSON.stringify([stand.city.built, stand.city.town, stand.city.toPlace]);
    const vorher = stadt();
    const starte = stars => {
      stand.stars = stars;
      tag.scene.restart();
      window.schritt(3);
      return window.garten();
    };
    const reihe = [3, 4, 7, 10, 13, 16, 19, 20].map(n => starte(n));
    const modelle = window.__stil.da() && reihe.at(-1).every(key => !window.__stil.stat.selbst.has(key));
    // Drei Sterne auf einmal nehmen die Schwelle mit. Danach bleibt der nächste Bon frei.
    const shop = g.scene.getScene('Shop');
    const bon = (total, stars) => {
      Object.assign(stand, { stars: total, calm: true });
      g.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Shop', { ...tag.stats, total, stars, served: stars ? 1 : 0 });
      window.schritt(40);
      return shop.children.list.filter(o => o.name === 'hofstempel' && o.visible && !shop.tweens.isTweening(o))
        .map(o => o.list.find(b => b.texture?.key.startsWith('deko_'))?.texture.key);
    };
    const ruhig = [bon(0, 0), bon(5, 3), bon(6, 1)];
    stand.mode = 'dorf';
    shop.scene.start('Game');
    window.schritt(3);
    return { reihe, modelle, ruhig, nachbar: window.garten(), unveraendert: vorher === stadt() };
  });
  const bilder = ['sonnenblumen', 'kuhbriefkasten', 'herzbank', 'rosenbogen', 'vogelhaus', 'laterne', 'blumenkuebel']
    .map(id => 'deko_' + id);
  assert.deepEqual(stufen.reihe, [1, 2, 3, 4, 5, 6, 7, 7].map(n => bilder.slice(0, n)));
  assert.ok(stufen.modelle);
  assert.deepEqual(stufen.ruhig, [[], ['deko_kuhbriefkasten'], []]);
  assert.deepEqual(stufen.nachbar, []);
  assert.ok(stufen.unveraendert);
  assert.deepEqual(fehler, []);
  console.log('ok    Alle sieben Stufen, keine Änderung an Stadt und Nachbarmarkt');
} finally {
  await browser.close();
}
