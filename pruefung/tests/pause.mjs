// Vom ersten Karton bis zur Schicht mit Maus, Touch und Esc. Ein frisches Profil, kein Testschalter.
// URL=http://127.0.0.1:5173/ node tests/pause.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.CANVAS ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 812 }, hasTouch: true, locale: 'de-DE' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.URL || 'http://127.0.0.1:5175/', { timeout: 90000 });
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });
  await page.evaluate(() => {
    Object.assign(window.__save(), { started: true, music: 0, sound: 0, lang: 'de' });
    window.__game.scene.getScene('Menu').scene.start('Game');
  });
  const status = () => page.evaluate(() => {
    const s = window.__game.scene.getScene('Game');
    return [s.tut, s.running, s.paused, !!s.children.getByName('abbruch-ja'), s.timeLeft, s.items.map(i => i.life), s.shelves[0].items.map(i => i.life), s.orders.filter(Boolean).length];
  });
  const button = name => page.evaluate(name => {
    const g = window.__game, s = g.scene.getScene('Game'), r = g.canvas.getBoundingClientRect();
    const box = s.children.getByName(name);
    if (!box?.input?.enabled) throw Error('Knopf fehlt ' + name);
    return [r.left + box.x * r.width / g.scale.width, r.top + box.y * r.height / g.scale.height];
  }, name);
  const tap = async name => page.touchscreen.tap(...await button(name));
  const esc = () => page.keyboard.press('Escape');
  const step = n => page.waitForFunction(n => {
    const s = window.__game.scene.getScene('Game');
    return s.tut === n && s.items.every(i => i.st === 'pile') && (n !== 4 || s.orders[0]?.ready);
  }, n);
  const turn = async portrait => {
    await page.setViewportSize(portrait ? { width: 390, height: 812 } : { width: 812, height: 390 });
    await page.waitForFunction(portrait => {
      const g = window.__game;
      return g.scale.width === (portrait ? 720 : 1280) && !!g.scene.getScene('Game').children.getByName('einstellungen-fertig');
    }, portrait);
  };
  const drag = async trash => {
    const [a, b] = await page.evaluate(trash => {
      const g = window.__game, s = g.scene.getScene('Game'), r = g.canvas.getBoundingClientRect();
      return [s.items[0], trash ? s.trashImg : s.slotPos(s.shelves[0], 0)].map(o => [r.left + o.x * r.width / g.scale.width, r.top + o.y * r.height / g.scale.height]);
    }, trash);
    await page.mouse.move(...a);
    await page.mouse.down();
    await page.mouse.move(...b, { steps: 3 });
    await page.mouse.up();
  };
  await step(1);
  const start = await status();
  await tap('pause');
  assert.deepEqual(await status(), [1, false, true, false, 90, [7], [], 0]);
  await esc();
  assert.deepEqual(await status(), start);
  console.log('ok    Erster Karton, Pause mit Touch, zurück mit Esc');

  await drag(false);
  await step(2);
  await esc();
  const second = [2, false, true, false, 90, [3], [7], 0];
  assert.deepEqual(await status(), second);
  await page.mouse.dblclick(...await button('tag-abbrechen'));
  assert.equal((await status())[3], true);
  await turn(false);
  assert.deepEqual(await status(), second);
  await tap('einstellungen-fertig');
  assert.deepEqual(await status(), [2, false, false, false, 90, [3], [7], 0]);
  console.log('ok    Zweiter Karton, Doppeltipp, Drehen verwirft die Frage und behält die Pause');

  await drag(false);
  await step(4);
  await page.mouse.click(...await button('pause'));
  const order = await status();
  assert.equal(order[7], 1);
  await turn(true);
  assert.deepEqual(await status(), order);
  await tap('einstellungen-fertig');
  // Noch im selben Bild pausieren, bevor die neue Milch nach einer halben Sekunde sauer wird.
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('Game');
    s.tryServe(s.orders[0]);
    s.pause();
  });
  const waiting = await status();
  assert.deepEqual(waiting.slice(0, 6), [5, false, true, false, 90, [1]]);
  await page.waitForTimeout(700);
  assert.deepEqual(await status(), waiting);
  await esc();
  await page.waitForFunction(() => window.__game.scene.getScene('Game').items[0]?.sour);
  await drag(true);
  await step(6);
  assert.equal((await status())[4], 90);
  console.log('ok    Bestellung bleibt einmal da, Beispielmilch wird erst nach der Pause sauer');

  const play = await page.evaluate(() => {
    const g = window.__game, j = g.scene.getScene('Game').jacki, r = g.canvas.getBoundingClientRect();
    const b = j.btns[0].box.getBounds();
    return [r.left + b.centerX * r.width / g.scale.width, r.top + b.centerY * r.height / g.scale.height];
  });
  await page.mouse.click(...play);
  await page.waitForFunction(() => window.__game.scene.getScene('Game').running);
  for (const [lang, text] of Object.entries({ de: 'Ja, abbrechen', en: 'Yes, abandon', es: 'Sí, abandonar', ru: 'Да, прервать' })) {
    await page.evaluate(lang => { window.__save().lang = lang; }, lang);
    await esc();
    const paused = await status();
    assert.deepEqual(paused.slice(0, 4), [0, false, true, false]);
    await tap('tag-abbrechen');
    const words = await page.evaluate(() => {
      const s = window.__game.scene.getScene('Game');
      return s.children.getByName('abbruch-ja').list.find(o => o.type === 'Text').text;
    });
    assert.equal(words, text);
    if (process.env.BILDER) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: process.env.BILDER + '/abbruch-' + lang + '.png' });
    }
    if (lang === 'de') await esc(); else await tap('abbruch-zurueck');
    assert.deepEqual(await status(), paused);
    await tap('einstellungen-fertig');
    assert.equal((await status())[1], true);
    console.log('ok    ' + lang + ' · Rückfrage und zurück ohne Zeitverlust');
  }
  await esc();
  await page.evaluate(() => {
    const s = window.__game.scene.getScene('Game');
    s.children.getByName('tag-abbrechen').emit('pointerdown');
    s.children.getByName('abbruch-ja').emit('pointerdown');
  });
  assert.equal((await status())[3], true, 'Ein zweiter Finger im selben Augenblick darf nicht bestätigen');
  await page.waitForTimeout(400);
  await tap('abbruch-ja');
  await page.waitForFunction(() => window.__game.scene.isActive('Menu'));
  assert.deepEqual(await page.evaluate(() => {
    const stand = s => [s.day, s.taler, s.xp, s.tutDone];
    return [stand(window.__save()), stand(JSON.parse(localStorage.getItem('milchwerk-save-v2'))), [...window.__i18n.missing]];
  }), [[1, 0, 0, true], [1, 0, 0, true], []]);
  assert.deepEqual(errors, []);
  console.log('ok    Erst bewusstes Bestätigen beendet die Schicht, der Stand vom Morgen gilt');
  console.log('ALLES OK');
} finally {
  await browser.close();
}
