// Eigene Einrichtung, nur im frischen Browserprofil.
// URL=http://127.0.0.1:5173/ BILDER=... node tests/atelier.mjs [land|lang|port] [de|en|es|ru] [hof|dorf|…]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const fmt = process.argv[2] || 'land';
const [width, height] = ({ land: [1280,720], lang: [390,812], port: [720,1280] })[fmt];
const lang = process.argv[3] || 'de', markt = process.argv[4] || 'hof';
const pfad = process.env.BILDER;
if (pfad) mkdirSync(pfad, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < height, locale: 'de-DE' });
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
try {
  await p.routeWebSocket('**', () => {});
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/', {timeout: 180000});
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, {timeout: 180000});
  await p.evaluate(({ lang, markt }) => {
    const g = window.__game, sv = window.__save();
    g.loop.sleep();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    window.bild = (n = 1) => {
      for (let i = 1; i < n; i++) { jetzt += 32; g.headlessStep(t += 32, 32); }
      jetzt += 32;
      g.step(t += 32, 32);
    };
    Object.assign(sv, { started: true, day: 18, stars: 12, level: 6, xp: 2000, taler: 5000,
      stadt: 1550, news: 15, know: 15, seen: 15, newSorts: [], wishSeen: true, tutDone: true, sound: 0, music: 0 });
    sv.erfolge = [...window.__schmuck.erfolgeIds];
    sv.funde.waren = window.__funde.ALBUM_WAREN.map(w => w.id);
    sv.funde.warenSeen = [...sv.funde.waren];
    sv.story.moments = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'kh-uhr', 'kh-hanne', 'kh-regen', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
    sv.lern.da = [...sv.story.moments];
    const stats = {
      visit: true, rank: 6, total: 12, done: false, sahne: 0, stadt: 4, sorted: 32, tidy: 28, wrong: 0, served: 9, bonusSales: 7,
      missed: 0, soured: 1, made: 2, homemadeSold: 2, leftSour: 0, earned: 187, bestCombo: 22, stars: 3, bonus: 30, penalty: 0,
      lost: 0, rent: 0, closed: false, bankrupt: false, pfand: 4, untidy: 0, inspect: 0, goal: 0, goalBonus: 0, bioSold: 0,
      bioSour: 0, seal: 0, won: false, xp: 30, newSorts: [], auto: 0, kasse: 0, korb: 0, wishes: 0, wishTotal: 0,
    };
    Object.assign(sv, { mode: markt, lang, calm: true, bigText: lang === 'ru' });
    sv.miles.push('hof-sterne', markt + '-sterne');
    window.shop = g.scene.getScene('Shop');
    window.tipp = key => {
      const o = shop.children.getByName(key);
      if (!o?.input?.enabled) throw Error('Kein Knopf für ' + key);
      o.emit('pointerdown', g.input.activePointer);
      bild(8);
    };
    g.scene.getScene('Menu').scene.start('Shop', stats);
    bild(180);
    shop.tab = 'einrichten';
    shop.scene.restart(shop.stats);
    bild(18);
  }, { lang, markt });
  const foto = async name => {
    if (pfad) await p.screenshot({path: pfad + '/' + fmt + '-' + lang + '-' + markt + '-' + name + '.png'});
  };
  const tippe = async key => {
    const [x,y] = await p.evaluate(key => {
      const o = shop.children.getByName(key), g = window.__game;
      const r = g.canvas.getBoundingClientRect();
      return [r.left + o.x * r.width / g.scale.width, r.top + o.y * r.height / g.scale.height];
    }, key);
    if (width < height) await p.touchscreen.tap(x,y);
    else await p.mouse.click(x,y);
    await p.evaluate(() => bild(8));
  };
  await foto('tafel');
  const kleid = ['stil-start','stil-schild-2','stil-fenster-3','stil-team-1'];
  await p.evaluate(() => { window.__save().taler = 5000000; });
  for (const key of kleid) await tippe(key);
  await foto('ausstattung');
  await tippe('stil-zurueck');
  assert.equal(await p.evaluate(() => window.__save().taler), 5000000);
  for (const key of kleid) await tippe(key);
  for (const [w,h] of [[height,width], [width,height]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => { window.dispatchEvent(new Event('resize')); bild(15); });
    assert.deepEqual(await p.evaluate(() => shop.probe.wahl), { schild:2, fenster:3, team:1 });
  }
  await tippe('stil-kauf');
  const preis = await p.evaluate(() => 5000000 - window.__save().taler);
  assert.ok(preis > 0);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('milchwerk-save-v2')).stil.laeden[window.__save().mode].an),
    { schild:2, fenster:3, team:1 });
  const vorher = await p.evaluate(() => JSON.stringify(window.__save().laden));
  for (const key of ['atelier','atelier-boden-1','atelier-wand-2','atelier-regal-1','atelier-licht-2','atelier-deko-1']) await tippe(key);
  await foto('muster');
  assert.equal(await p.evaluate(() => JSON.stringify(window.__save().laden)), vorher);
  const entwurf = await p.evaluate(() => shop.entwurf);
  assert.deepEqual(entwurf, await p.evaluate(() => {
    const [a,b] = window.__einrichtung.looksOf(window.__save().mode);
    return { boden: a.id, wand: b.id, regal: a.id, licht: b.id, deko: a.id };
  }));
  for (const [w,h] of [[height,width], [width,height]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => {
      window.dispatchEvent(new Event('resize'));
      bild(15);
    });
    assert.equal(await p.evaluate(() => window.__game.scale.width), w < h ? 720 : 1280);
    assert.deepEqual(await p.evaluate(() => shop.entwurf), entwurf, 'Entwurf übersteht das Drehen');
    if (w !== width) await foto('gedreht');
  }
  await tippe('atelier-speichern');
  assert.equal(await p.evaluate(() => shop.wahl), 'ev:mix');
  await foto('gespeichert');
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('milchwerk-save-v2')).laden.mix[window.__save().mode]), entwurf);
  await p.evaluate(() => { tipp('atelier'); tipp('atelier-reset'); });
  await foto('reset');
  await p.evaluate(() => tipp('atelier-abbrechen'));
  assert.deepEqual(await p.evaluate(() => window.__save().laden.mix[window.__save().mode]), entwurf);
  assert.equal(await p.evaluate(() => window.__game.textures.exists('atelier_raum')), false);
  await p.evaluate(() => {
    tipp('atelier'); tipp('atelier-reset'); tipp('atelier-speichern');
    if (window.__save().laden.mix || window.__save().laden.owned.length !== 2) throw Error('Zurücksetzen');
    tipp('atelier'); tipp('atelier-boden-1'); tipp('atelier-wand-2'); tipp('atelier-regal-1'); tipp('atelier-licht-2'); tipp('atelier-deko-1'); tipp('atelier-speichern');
    const g = window.__game, s = g.scene.getScene('Game');
    shop.scene.start('Game', {});
    bild(8);
    for (let i = 0; i < 4; i++) {
      const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input);
      if (!c) break;
      c.emit('pointerdown', g.input.activePointer);
    }
    const [a,b] = window.__einrichtung.looksOf(window.__save().mode);
    if (!s.running || s.th.licht !== b.licht || s.fur.floor.a !== a.floor.a || s.fur.wall.a !== b.wall.a
      || s.children.list.filter(o => o.name === 'pflanze').length !== a.plants.length) throw Error('Schicht oder Einrichtung');
    if (!s.children.getByName('ladenschild') || s.children.list.filter(o => o.name === 'fensterband').length !== 2) throw Error('Ausstattung der Schicht');
    bild(78);
  });
  await foto('schicht');
  assert.deepEqual(fehler, []);
  console.log('ALLES OK', fmt, lang, markt);
} finally { await browser.close(); }
