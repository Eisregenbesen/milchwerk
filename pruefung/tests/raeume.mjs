// Gleicher Spielstand für den Grafikvergleich. Nur das frische Browserprofil wird geändert.
// URL=http://127.0.0.1:5173/ BILDER=... node tests/raeume.mjs [land|lang|port]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const fmt = process.argv[2] || 'land';
const [width, height] = ({ land: [1280,720], lang: [390,812], port: [720,1280] })[fmt];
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
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/', {timeout: 90000});
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, {timeout: 120000});
  await p.evaluate(() => {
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
    sv.calm = false;
    sv.erfolge = [...window.__schmuck.erfolgeIds];
    sv.funde.waren = window.__funde.ALBUM_WAREN.map(w => w.id);
    sv.funde.warenSeen = [...sv.funde.waren];
    sv.story.moments = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'kh-uhr', 'kh-hanne', 'kh-regen', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
    sv.lern.da = [...sv.story.moments];
    Object.assign(sv.city.built, { bauernhaus: 4, wachhaus: 1, schmiede: 1, uebungsplatz: 1 });
    Object.assign(sv.city.kampf, { seen: true, stage: 1, best: 0, chests: [3, 1, 0, 0] });
    g.scene.getScene('Menu').scene.start('Battle', {quiet: true});
    bild(180);
  });
  const foto = async name => {
    if (pfad) await p.screenshot({path: pfad + '/' + fmt + '-' + name + '.png'});
  };
  for (const stage of [1, 10, 20, 30, 40, 50, 3]) {
    const result = await p.evaluate(stage => {
      const b = window.__battle, sv = window.__save();
      if (stage === 10) for (const slot of window.__kampf.SLOT_IDS) for (let i = 0; i < 3; i++)
        window.__kampf.takeItem(sv.city, slot, { p: 100 - i * 10, q: 4 - i, s: 1 });
      sv.city.kampf.stage = stage;
      b.showStage();
      b.refresh();
      bild(8);
      if (b.buehne) {
        const anzahl = name => b.children.list.filter(o => o.name === name).length;
        if (anzahl('wachschatten') !== b.guards.length + b.foes.length) throw Error('Schatten der Figuren');
        if (anzahl('wachlicht') !== (sv.calm ? 0 : 10)) throw Error('Lichter beim Gebietswechsel');
        if (b.textures.getTextureKeys().filter(k => k.startsWith('kw_bg')).length !== 1) throw Error('Alte Bühne noch geladen');
        if (b.foes[0].texture.getSourceImage().width < 300) throw Error('Zu kleine Gegnertextur');
      }
      return [b.bg.texture.key, b.shownZone, b.guards.length, b.foes.length, b.bg.displayWidth, b.bg.displayHeight, b.A.w, b.A.h];
    }, stage);
    console.log(stage, result.join(' '));
    if (!process.env.VERGLEICH) {
      assert.equal(await p.evaluate(() => !!window.__battle.buehne), true);
      assert.match(result[0], /^kw_bg[0-4]_\d+x\d+@1\.5$/);
    }
    assert.equal(result[1], Math.floor((stage - 1) / 10));
    assert.equal(result[2], 3);
    assert.equal(result[3], stage === 3 ? 3 : 1);
    assert.ok(Math.abs(result[4]-result[6]) < 1 && Math.abs(result[5]-result[7]) < 1);
    await foto('w'+stage);
  }
  await p.evaluate(() => {
    const b = window.__battle;
    window.neueBuehne = !!b.buehne;
    if (!b.buehne) return;
    const sv = window.__save();
    sv.calm = true;
    b.scene.restart({quiet: true});
    bild(4);
    if (b.children.list.some(o => o.name === 'wachlicht')) throw Error('Bewegte Lichter im ruhigen Modus');
    sv.calm = false;
  });
  for (const markt of ['hof','dorf','markt','bio','gross','feinkost','bahnhof','hof-sortierer']) {
    const id = markt.split('-')[0];
    await p.evaluate(({ id, sortierer }) => {
      const g = window.__game, sv = window.__save();
      sv.mode = id;
      sv.stock = {};
      if (sortierer) {
        Object.assign(sv.upgrades, { s_milch: 1, s_drinks: 1, s_kuehl: 1 });
        sv.bigText = true;
      }
      let seed = 891;
      Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const s = g.scene.getScene('Game');
      if (g.scene.isActive('Game')) s.scene.restart({});
      else window.__battle.scene.start('Game', {});
      bild(6);
      for (let i = 0; i < 4; i++) {
        const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input);
        if (!c) break;
        c.emit('pointerdown', g.input.activePointer);
      }
      if (!s.running) throw Error('Schicht läuft nicht ' + id);
      bild(263);
    }, { id, sortierer: markt !== id });
    assert.equal(await p.evaluate(() => window.__game.scene.getScene('Game').m.id), id);
    assert.ok(await p.evaluate(() => {
      const g = window.__game, s = g.scene.getScene('Game');
      return s.items.length && g.textures.getTextureKeys().some(k => k.startsWith('bg_zone@'))
        && (!window.neueBuehne || !g.textures.getTextureKeys().some(k => k.startsWith('kw_bg')));
    }), id + ' Lieferfläche, Waren und freigegebene Bühne');
    if (!process.env.VERGLEICH) {
      const hinweis = await p.evaluate(() => {
        const s = window.__game.scene.getScene('Game');
        const text = s.children.getByName('lieferhinweis');
        const rand = s.highest() - Math.round(40 * (innerWidth > innerHeight ? 1.15 : 1.2));
        return { schienen: s.sorters.length, lesbar: text.getBounds().bottom <= rand + 2 && !text.input };
      });
      assert.equal(hinweis.schienen, markt === id ? 0 : 3);
      assert.ok(hinweis.lesbar, 'Beschriftung vor der obersten Anlieferung');
    }
    console.log('Lieferung', markt);
    await foto(markt);
  }
  assert.deepEqual(fehler, []);
  console.log('ALLES OK',fmt);
} finally { await browser.close(); }
