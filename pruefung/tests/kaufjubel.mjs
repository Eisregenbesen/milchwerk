// Medaillen und Kaufsiegel im echten Spiel. URL=... BILDER=... node tests/kaufjubel.mjs [port]
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const port = process.argv[2] === 'port';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.CANVAS ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: port ? { width: 720, height: 1280 } : { width: 1280, height: 720 }, locale: 'de-DE' });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  await page.goto(process.env.URL || 'http://127.0.0.1:5175/', { timeout: 90000 });
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });

  // Gleiche Spielzeit für Kamera, Animation und Kasse, auch bei wenigen Bildern pro Sekunde.
  await page.evaluate(() => {
    const g = window.__game;
    g.loop.stop();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    window.schritt = (n = 1) => {
      for (let i = 0; i < n; i++) {
        jetzt += 33;
        t += 33;
        if (i === n - 1) g.step(t, 33);
        else g.headlessStep(t, 33);
      }
    };
  });
  const schritt = n => page.evaluate(n => window.schritt(n), n);
  const foto = async name => {
    if (process.env.BILDER) await page.screenshot({ path: process.env.BILDER + '/' + name + (port ? '-hoch' : '-quer') + '.png' });
  };
  const tipp = async (scene, name) => {
    const ort = await page.evaluate(([scene, name]) => {
      const g = window.__game, s = g.scene.getScene(scene), r = g.canvas.getBoundingClientRect();
      const o = s.spots?.[name] ?? s.children.getByName(name);
      if (!o) throw Error('Tippziel fehlt ' + name);
      return [r.left + o.x * r.width / g.scale.width, r.top + o.y * r.height / g.scale.height];
    }, [scene, name]);
    await page.mouse.click(...ort);
    await schritt(2);
  };
  // Diese beiden Sterne sind Kinder des Schilds. Wegtippen kürzt auch den Glanz ab.
  await page.evaluate(() => {
    Object.assign(window.__save(), { started: true, day: 18, tutDone: true, sound: 0, music: 0, lang: 'de', calm: false, stars: 30 });
    window.__game.scene.getScene('Menu').scene.restart({ quiet: true });
  });
  await schritt(34);
  assert.ok(await page.evaluate(() => {
    const s = window.__game.scene.getScene('Menu'), box = s.children.getByName('meldung');
    const sterne = box?.list.filter(o => o.name === 'medaillen-glanz');
    return sterne?.length === 2 && sterne.every(o => o.displayWidth > 6 && o.x < -150 && !o.input);
  }));
  await foto('medaille');
  await tipp('Menu', 'meldung');
  await schritt(8);
  assert.ok(await page.evaluate(() => !window.__game.scene.getScene('Menu').children.getByName('meldung')));
  assert.equal(await page.evaluate(() => window.__game.scene.getScene('Menu').tweens.getTweens().some(t => t.targets?.some(o => o.name === 'medaillen-glanz'))), false);
  console.log('ok    Erfolg glitzert an der Medaille und lässt sich samt Reflexen wegschicken');

  // Der erste Taler löst das Siegel aus. Es sitzt oben rechts am Bild, nie auf dem Kaufknopf.
  const kauf = async (scene, name, bild) => {
    const vor = await page.evaluate(() => ({ ...window.__belohnung, geld: window.__save().taler }));
    await tipp(scene, name);
    assert.equal(await page.evaluate(() => window.__belohnung.kauf), vor.kauf + 1);
    if (scene === 'Shop') assert.deepEqual(await page.evaluate(geld => [
      window.__save().taler < geld, window.__belohnung.gelandet, !!window.__game.scene.getScene('Shop').children.getByName('kauf-siegel'),
    ], vor.geld), [true, vor.gelandet, false]);
    await schritt(scene === 'Shop' ? 26 : 7);
    const siegel = await page.evaluate(([scene, bild]) => {
      const s = window.__game.scene.getScene(scene), o = s.children.getByName('kauf-siegel'), p = s.spots[bild];
      return { x: o.x, y: o.y, w: o.displayWidth, p, alpha: o.alpha, n: window.__belohnung.gelandet, interaktiv: !!o.input };
    }, [scene, bild]);
    assert.equal(siegel.interaktiv, false);
    assert.equal(siegel.alpha, 1);
    if (scene === 'Shop') {
      assert.ok(siegel.n > vor.gelandet);
      assert.ok(siegel.x > siegel.p.x && siegel.y < siegel.p.y);
      assert.ok(siegel.w <= (bild === 'leitung' ? 23 : 40));
    } else {
      assert.ok(siegel.x + siegel.w / 2 < (port ? 122 : 300));
      assert.equal(await page.evaluate(() => window.__save().perks.start), 1);
    }
    await foto(bild === 'leitung' ? 'leitung' : scene === 'Shop' ? 'ausbau' : 'sahne');
    await schritt(25);
    assert.ok(await page.evaluate(scene => !window.__game.scene.getScene(scene).children.getByName('kauf-siegel'), scene));
    console.log('ok    Siegel am Bild ohne Trefferfläche, verschwindet wieder · ' + bild);
  };
  await page.evaluate(() => {
    Object.assign(window.__save(), { taler: 50000, know: 15, news: 15, seen: 15, sahne: 6, upgrades: {
      s_milch: 1, s_drinks: 1, s_kuehl: 1, h_kasse: 1, h_molkerei: 1, h_strom: 1, h_korb: 1, h_pfand: 1, h_dispo: 1,
    } });
    window.__game.scene.getScene('Menu').scene.start('Shop', { visit: true, total: 30, rank: 15, stars: 0, newSorts: [] });
  });
  await schritt(12);
  const wahl = await page.evaluate(() => window.__game.scene.getScene('Shop').wahl);
  assert.ok(wahl.startsWith('u:'));
  await kauf('Shop', 'kauf', wahl);
  await tipp('Shop', 'tab:helfer');
  assert.equal(await page.evaluate(() => window.__game.scene.getScene('Shop').wahl), 'leitung');
  await kauf('Shop', 'kauf', 'leitung');
  await page.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Sahne'));
  await schritt(12);
  await kauf('Sahne', 'start', 'start');

  await page.evaluate(() => { window.__save().calm = true; });
  await tipp('Sahne', 'start');
  assert.equal(await page.evaluate(() => window.__save().perks.start), 2);
  assert.equal(await page.evaluate(() => !!window.__game.scene.getScene('Sahne').children.getByName('kauf-siegel')), false);
  await page.evaluate(() => {
    window.__save().stars = 150;
    window.__game.scene.getScene('Sahne').scene.start('Menu', { quiet: true });
  });
  await schritt(34);
  assert.ok(await page.evaluate(() => window.__game.scene.getScene('Menu').children.getByName('meldung')?.list.some(o => o.texture?.key === 'medal')));
  assert.equal(await page.evaluate(() => !!window.__game.scene.getScene('Menu').children.getByName('meldung').getByName('medaillen-glanz')), false);
  console.log('ok    Weniger Bewegung lässt die beiden neuen Effekte weg');
  assert.deepEqual(errors, []);
  console.log('ALLES OK');
} finally {
  await browser.close();
}
