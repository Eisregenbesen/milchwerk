// URL=http://127.0.0.1:5173/ [BILDER=...] [CANVAS=1] node tests/wachstube.mjs [land|port|lang] [de|en|es|ru]
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [format = 'land', lang = 'de'] = process.argv.slice(2);
const viewport = format === 'land' ? { width: 1280, height: 720 } : { width: 720, height: format === 'lang' ? 1560 : 1280 };
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.CANVAS ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport, locale: 'de-DE', hasTouch: true });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  await page.goto(process.env.URL || 'http://127.0.0.1:5173/', { timeout: 120000 });
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });
  const foto = async name => {
    if (process.env.BILDER) await page.screenshot({ path: process.env.BILDER + '/' + [name, format, lang].join('-') + '.png' });
  };
  await page.evaluate(lang => {
    const save = window.__save(), g = window.__game;
    g.loop.stop();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    window.schritt = (n = 1) => {
      for (let i = 0; i < n; i++) {
        t += 33; jetzt += 33;
        if (i === n - 1) g.step(t, 33);
        else g.headlessStep(t, 33);
      }
    };
    Object.assign(save, { lang, sound: 0, music: 0, stadt: 67890 });
    Object.assign(save.city.built, { bauernhaus: 8, wachhaus: 1, uebungsplatz: 1 });
    const gear = {};
    for (const slot of ['w', 'r', 'g']) gear[slot] = Array.from({ length: 16 }, (_, i) => ({ q: 4 - i % 5, s: 20, p: 700 - 20 * i }));
    Object.assign(save.city.kampf, { best: 9, stage: 10, gear, chests: [12, 2, 1, 0], seen: true, auto: false, fast: true, buff: { f: 0.15, left: 3 } });
    window.__kampf.config.rand = () => 0.8;
    window.__kampf.config.clock = () => new Date(2026, 11, 31, 23, 59, 59);
    g.scene.getScene('Menu').scene.start('Battle');
    window.schritt(30);
  }, lang);
  const tap = async name => {
    const ort = await page.evaluate(name => {
      const s = window.__battle, g = window.__game, r = g.canvas.getBoundingClientRect();
      const o = name === 'name' ? s.guardZones[0] : s.children.getByName(name) ?? s[name].box;
      return [r.left + o.x * r.width / g.scale.width, r.top + o.y * r.height / g.scale.height];
    }, name);
    if (format === 'land') await page.mouse.click(...ort);
    else await page.touchscreen.tap(...ort);
    await page.evaluate(() => window.schritt(6));
  };
  assert.ok(await page.evaluate(() => window.__stil.da()));
  await foto('wache');
  const zuordnung = await page.evaluate(() => {
    const s = window.__battle, k = window.__kampf, keys = new Set();
    for (let i = 0; i < 4; i++) for (let w = -1; w <= 4; w++) for (let r = -1; r <= 4; r++) keys.add(s.guardKey(i, w, r));
    for (const id of k.ENEMIES) keys.add(s.foeKey(id, false)).add(s.foeKey(id, true, true));
    for (const z of k.ZONES) keys.add(s.foeKey(z.boss, true));
    for (const slot of ['w', 'r', 'g']) for (let i = 0; i < 5; i++) keys.add(s.itemKey(slot, i));
    for (let i = 0; i < 4; i++) keys.add(s.chestKey(i)).add(s.chestKey(i, true));
    const selbst = window.__stil.stat.selbst;
    return {
      n: keys.size, fehlt: [...keys].filter(key => !s.textures.exists(key) || selbst.has(key.split('@')[0])),
      gross: [...s.guards, ...s.foes].every(o => keys.has(o.texture.key) && o.texture.source[0].width >= 300),
    };
  });
  assert.deepEqual(zuordnung, { n: 184, fehlt: [], gross: true });
  console.log('ok    144 Wächterkombinationen, 17 Gegner, 15 Ausrüstungsbilder und 8 Truhenbilder aus dem Paket');
  assert.ok(await page.evaluate(() => {
    const s = window.__battle;
    return s.bFeast.box.list[1].displayHeight <= s.bFeast.box.height - 7
      && s.tPower.getBounds().right < Math.min(s.tGuards.getBounds().left, s.tBuff.getBounds().left)
      && s.children.getByName('ausruestung').getBounds().bottom <= s.scale.height;
  }));
  // Seit 0.99.54 entstehen manche Texte vor der Tafel, damit sie so hoch wird wie nötig. Auch sie stehen auf dem Blatt, nicht dahinter.
  const aufDemBlatt = async (was, mindest) => {
    const [n, dahinter] = await page.evaluate(() => {
      const s = window.__battle, wo = o => s.children.getIndex(o), blatt = wo(s.sheetObjs[2]);
      const texte = s.sheetObjs.filter(o => o.type === 'Text');
      return [texte.length, texte.filter(o => wo(o) < blatt).map(o => o.text)];
    });
    assert.ok(n >= mindest, `${was}: ${n} Texte`);
    assert.deepEqual(dahinter, [], `${was}: Text hinter dem Blatt`);
  };
  await tap('kraft');
  await aufDemBlatt('kraft', 14);
  await foto('kraft');
  await tap('sheetClose');
  await tap('daily');
  assert.ok(await page.evaluate(() => !!window.__battle.children.getByName('dailyGo')));
  await foto('tagesboss');
  await tap('sheetClose');
  await tap('ausruestung');
  await aufDemBlatt('ausruestung', 10);
  await foto('waechter');
  await tap('name');
  await page.locator('input:visible').fill('Ella');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => window.__save().city.kampf.names[0]), 'Ella');
  await tap('sheetClose');
  await tap('chest0');
  await page.evaluate(() => window.schritt(50));
  await foto('truhe');
  await tap('chestMore');
  await tap('sheetClose');
  assert.equal(await page.evaluate(() => window.__save().city.kampf.chests[0]), 10);
  console.log('ok    Kampfkraft, Tagesboss, Wächter benennen und zwei Holztruhen öffnen');
  const voll = await page.evaluate(() => {
    const s = window.__battle, city = window.__save().city;
    city.built.bauernhaus = 170;
    city.town = { placed: [], stock: [{ id: 'uebungsplatz', level: 10 }] };
    s.gearSheet();
    window.schritt(3);
    const close = s.children.getByName('sheetClose').getBounds().top;
    const namen = s.sheetObjs.filter(o => o.type === 'Text' && s.guardZones.some(({ i }) => window.__kampf.guardName(city, i) === o.text));
    return [s.guardZones.length, namen.length, namen.every(o => o.getBounds().bottom < close && o.getBounds().right < s.scale.width)];
  });
  assert.deepEqual(voll, [16, 16, true]);
  await foto('alle-waechter');
  await tap('sheetClose');

  // Auf Stufe 10 erst die reguläre Silbertruhe und nach erneuter Auswahl die Extra-Truhe gewinnen.
  const silber = () => page.evaluate(() => {
    const k = window.__save().city.kampf, s = window.__battle;
    return [k.stage, k.chests[1], k.silverDay, s.tChestHint.text.includes('25')];
  });
  const kaempfen = async () => { await tap('bFight'); await page.evaluate(() => window.schritt(48)); };
  await page.evaluate(() => { window.__kampf.config.rand = () => 0.1; });
  await kaempfen();
  assert.deepEqual(await silber(), [11, 3, '', false]);
  await tap('bPrev');
  assert.deepEqual(await silber(), [10, 3, '', true]);
  await foto('silber-chance');
  await kaempfen();
  assert.deepEqual(await silber(), [10, 4, '2026-12-31', false]);
  await foto('silber-gefunden');
  await kaempfen();
  assert.deepEqual(await silber(), [10, 4, '2026-12-31', false]);
  await page.evaluate(() => {
    window.__kampf.config.clock = () => new Date(2027, 0, 1, 0, 0);
    window.schritt(40);
  });
  assert.deepEqual(await silber(), [10, 4, '2026-12-31', true]);
  await kaempfen();
  assert.deepEqual(await silber(), [10, 5, '2027-01-01', false]);
  console.log('ok    Erste Silbertruhe, Tagesbonus bei Wiederholung und neue Chance ab Mitternacht');

  await page.evaluate(() => { window.__battle.scene.start('Menu', { quiet: true }); window.schritt(3); });
  assert.equal(await page.evaluate(() => window.__game.textures.getTextureKeys().filter(k => k.startsWith('kw_g')).length), 0);
  assert.deepEqual(errors, []);
  console.log('ok    16 Namen sichtbar und Wächterbilder beim Verlassen freigegeben');
  console.log('ALLES OK');
} finally {
  await browser.close();
}
