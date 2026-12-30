// URL=file:///.../index.html HOCH=1 BILDER=/... node tests/geschichten35.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'] });
const codes = [...readFileSync(new URL('../src/config.ts', import.meta.url), 'utf8').matchAll(/\{ id: '(\w+)'[^\n]*market: '\w+'/g)].map(m => m[1]);
const hoch = !!process.env.HOCH;
try {
  const page = await browser.newPage({ viewport: hoch ? { width: 390, height: 812 } : { width: 1280, height: 720 }, locale: 'de-DE' });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  await page.goto(process.env.URL || new URL('../dist-single/index.html', import.meta.url).href);
  await page.waitForFunction(() => window.__game?.scene?.isActive('Menu') && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });
  await page.evaluate(codes => {
    const g = window.__game, sv = window.__save(), s = g.scene.getScene('Game'), shop = g.scene.getScene('Shop');
    g.loop.sleep();
    let now = performance.now();
    const step = () => g.headlessStep(now += 34, 34);
    const check = (v, msg) => { if (!v) throw Error(msg + ' ' + JSON.stringify(sv.erzaehlt)); };
    Object.assign(sv, { mode: 'hof', started: true, day: 24, stars: 20, level: 6, xp: 2000, taler: 5000,
      news: 15, know: 15, seen: 15, newSorts: [], wishSeen: true, tutDone: true, sound: 0, music: 0 });
    sv.album.n.fill(6);
    sv.story.moments = sv.lern.da = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'kh-uhr', 'kh-hanne', 'kh-regen', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
    sv.city.built.eisdiele = 1;
    sv.city.tally.made.eis = 7;
    const start = () => {
      sv.stock = Object.fromEntries(codes.map(id => [id, Array(6).fill(8)]));
      (g.scene.isActive('Shop') ? shop : g.scene.getScene('Menu')).scene.start('Game', {});
      step(); step();
      for (let i = 0; i < 4; i++) {
        const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input);
        if (!c) break;
        c.emit('pointerdown', g.input.activePointer);
      }
      check(s.running, 'Schicht läuft nicht');
    };
    const tag = () => {
      start();
      const o = s.addOrder({ slot: 0, kind: 'normal', counts: [[s.products[0], 1]], pay: 10, title: 'Mia', patience: 10, max: 10, face: 'face_5' });
      s.updateOrders(0);
      check(o.ready, 'Ware fehlt'); s.tryServe(o);
      check(s.stats.gaeste?.[5], 'Mia nicht bedient');
      s.endDay(false);
      s.scene.start('Shop', { ...s.stats }); step(); step();
    };
    const tap = id => {
      const h = window.__story.notebookHits.find(h => h.id === id);
      check(h, 'Fehlender Knopf ' + id);
      const b = shop.children.list.find(o => o.input && o.x === h.x && o.y === h.y);
      check(b, 'Fehlendes Ziel ' + id); b.emit('pointerdown', g.input.activePointer);
    };
    /** Ein Ziel der Tafel „Bitten der Kundschaft“. */
    const tafel = id => {
      const h = window.__bitten.state.hits.find(h => h.id === id);
      check(h, 'Fehlt bei den Bitten: ' + id);
      const b = shop.children.list.find(o => o.input && o.x === h.x && o.y === h.y);
      check(b, 'Fehlendes Ziel ' + id); b.emit('pointerdown', g.input.activePointer);
    };
    const auf = () => {
      const b = shop.children.getByName('ladengeschichten');
      check(b, 'Zugang vom Bon fehlt'); b.emit('pointerdown', g.input.activePointer);
      for (let i = 0; i < 17; i++) step();
    };
    const foto = () => g.step(now += 34, 34);
    window.testBuch = { sv, s, g, shop, start, tag, tap, tafel, auf, check, foto };
    tag(); check(sv.erzaehlt.mia.phase === 1, 'Mias erster Besuch'); auf();
    for (const lang of ['ru', 'es', 'en', 'de']) {
      sv.lang = lang;
      tap('folge:mia');
      const labels = shop.children.list.filter(o => o.type === 'Text' && o.depth === 5602);
      for (const t of labels) {
        const r = t.getBounds();
        check(r.left > 0 && r.right < g.scale.width && r.top > 0 && r.bottom < g.scale.height, 'Einladung ' + t.text);
      }
    }
    foto();
  }, codes);
  const bild = async name => {
    if (process.env.BILDER) await page.screenshot({path: process.env.BILDER + '/' + name + (hoch ? '-hoch' : '') + '.png'});
  };
  await bild('wahl');
  await page.evaluate(() => {
    const { tag, tap, auf, check, foto, sv } = window.testBuch;
    tap('weg:2');
    check(sv.erzaehlt.mia.phase === 2, 'Wahl');
    sv.city.made.eisdiele = 3;
    const lieferung = window.__city.collectMade(window.__city.src, 'eisdiele');
    check(lieferung?.n === 3 && sv.city.tally.made.eis === 10, 'Eis einsammeln');
    tag(); check(sv.erzaehlt.mia.phase === 3, 'Erinnerung');
    tag(); check(sv.erzaehlt.mia.phase === 4, 'Abschluss');
    auf(); tap('rahmen'); check(sv.erzaehlt.fenster === 'mia', 'Bild ausstellen');
    foto();
  });
  await bild('rahmen');
  await page.evaluate(() => {
    const { start, tap, tafel, check, foto, sv, g, s, shop } = window.testBuch;
    // Seit 0.99.54 liegt hinter dem Buch die Tafel „Bitten der Kundschaft“.
    tap('zurueck');
    check(window.__bitten.state.open, 'Zurück führt zu den Bitten');
    tafel('erfuellt'); tafel('folge:mia');
    for (const lang of ['de', 'en', 'ru', 'es']) {
      sv.lang = lang;
      for (const person of ['mia', 'jan', 'erna']) {
        tap('folge:' + person);
        for (const text of shop.children.list.filter(o => o.type === 'Text' && o.depth === 5602)) {
          const r = text.getBounds();
          check(r.left > 0 && r.right < g.scale.width && r.top > 0 && r.bottom < g.scale.height, 'Rand ' + text.text);
        }
      }
    }
    sv.lang = 'de'; start(); check(s.children.getByName('erinnerungsbild'), 'Foto im Laden fehlt'); foto();
  });
  await bild('fenster');
  assert.deepEqual(errors, []);
  console.log('Mia über drei Schichten, echte Eisabholung, Wahl, Bild im Hofladen und vier Sprachen OK');
} finally { await browser.close(); }
