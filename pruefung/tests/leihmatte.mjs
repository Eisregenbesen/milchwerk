// Zwei echte Feierabende mit angehaltener Uhr. Nur in einem frischen, isolierten Browserprofil.
// URL=http://127.0.0.1:5173/ node tests/leihmatte.mjs [handy] [es]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const p = process.argv[2] === 'handy', lang = process.argv[3] || 'de';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const seite = await browser.newPage({ viewport: p ? { width:390, height:812 } : { width:1280, height:720 }, hasTouch:p });
const fehler = [];
seite.on('pageerror', e => fehler.push(e.message));
try {
  await seite.goto(process.env.URL || 'http://127.0.0.1:5173/', {timeout:180000});
  await seite.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, {timeout:180000});
  const laden = await seite.evaluate(lang => {
    const g = window.__game, sv = window.__save();
    g.loop.sleep();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    window.bild = n => {
      for (let i = 1; i < n; i++) { jetzt += 32; g.headlessStep(t += 32, 32); }
      jetzt += 32; g.step(t += 32, 32);
    };
    Object.assign(sv, { started:true, tutDone:true, taler:3, day:1, lang, music:0, sound:0, calm:true });
    sv.story.moments = ['tag1','kauf'];
    window.spiel = g.scene.getScene('Game');
    window.shop = g.scene.getScene('Shop');
    window.los = () => {
      bild(8);
      for (let i = 0; i < 6; i++) {
        const c = spiel.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input);
        if (!c) break;
        c.emit('pointerdown', g.input.activePointer);
      }
      bild(4);
      if (!spiel.running) throw Error('Schicht läuft noch nicht');
    };
    g.scene.getScene('Menu').scene.start('Game', {});
    los();
    spiel.endDay();
    bild(200);
    if (!g.scene.isActive('Shop')) throw Error('Bon fehlt');
    const {x,y} = shop.spots.morgen;
    shop.children.list.find(o => o.x === x && o.y === y && o.input).emit('pointerdown', g.input.activePointer);
    bild(6);
    return { tag:sv.day, matte:sv.stil.matte, taler:sv.taler, gratis:!!shop.children.getByName('stil-kauf') };
  },lang);
  assert.equal(laden.tag,2);
  assert.ok(laden.matte && laden.gratis);
  if (process.env.BILDER) {
    mkdirSync(process.env.BILDER, {recursive:true});
    await seite.screenshot({path:process.env.BILDER + '/geschenk-' + lang + '.png'});
  }
  const probe = await seite.evaluate(() => {
    const sv = __save();
    for (const k of ['stil-schild-3','stil-kauf']) shop.children.getByName(k).emit('pointerdown', __game.input.activePointer);
    los();
    const start = { schild:sv.stil.laeden.hof.an.schild, aktiv:spiel.geliehen, taler:sv.taler, gekauft:sv.upgrades.kuehl || 0 };
    spiel.endDay();
    bild(200);
    return { start, tag:sv.day, aktiv:sv.stil.matte, gekauft:sv.upgrades.kuehl || 0 };
  });
  assert.deepEqual(probe, { start: { schild:3, aktiv:true, taler:laden.taler, gekauft:0 }, tag:3, aktiv:false, gekauft:0 });
  assert.deepEqual(fehler,[]);
  console.log('ALLES OK', lang, probe);
} finally { await browser.close(); }
