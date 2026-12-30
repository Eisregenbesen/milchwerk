// [URL=…] node tests/ausblick.mjs   (ohne URL die gebaute dist-single, ohne ?titel)
// Je einmal mit WebGL und mit Canvas: Ohne echte Grafikkarte zeichnet das Spiel seit 0.99.27 mit Canvas, der Schärferegler
// (window.__hidpi) gehört nur zu WebGL.
// Optional schreibt BILDER=… je ein Blatt aller Aussichten im Hoch- und Querformat.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { grafikUrl } from './grafik.mjs';

const starte = webgl => chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [webgl ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
let browser;
const url = process.env.URL || new URL('../dist-single/index.html', import.meta.url).href;
const bilder = process.env.BILDER;
if (bilder) mkdirSync(bilder, { recursive: true });
const fehler = [];
const orte = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof', 'hof'];

async function pruefe(hoch, webgl) {
  const page = await browser.newPage({
    viewport: hoch ? { width: 390, height: 812 } : { width: 1280, height: 720 },
    hasTouch: hoch, isMobile: hoch, deviceScaleFactor: hoch ? 2 : 1,
  });
  page.on('pageerror', e => fehler.push(e.message));
  await page.addInitScript(() => localStorage.setItem('milchwerk-save-v2', JSON.stringify({
    v: 3, mode: 'hof', day: 2, started: true, tutDone: true, stars: 0, music: 0, sound: 0, umgebung: 0, lang: 'de',
    story: { prolog: 'gesehen', moments: ['tag1', 'kauf', 'helfer', 'sortierer'], handover: 0 },
  })));
  await page.goto(grafikUrl(url, webgl), { timeout: 180000 });
  await page.waitForFunction(() => !!window.__game?.isBooted && !!window.__game.renderer, null, { timeout: 180000 });
  assert.equal(await page.evaluate(() => !!window.__game.renderer.gl), webgl, 'Zeichenweg');
  if (webgl) {
    await page.waitForFunction(() => !!window.__hidpi, null, { timeout: 180000 });
    await page.evaluate(() => window.__hidpi.regler.neu(600));
  }
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, { timeout: 180000 });
  // Mit festen Schritten, damit bei allen Orten die gleiche Uhrzeit und keine Startschrift im Bild ist.
  const result = await page.evaluate(({ orte, bilder }) => {
    const g = window.__game;
    g.loop.stop();
    let zeit = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    const schritt = () => { jetzt += 67; g.headlessStep(zeit += 67, 67); };
    const blatt = document.createElement('canvas'), k = blatt.getContext('2d');
    const orteImBild = orte.map((mode, i) => {
      Object.assign(window.__save(), { mode, stars: i === 7 ? 19 : 0, stock: {}, day: 2, calm: true });
      const ort = g.scene.getScenes(true).find(s => s.scene.key !== 'Cursor');
      if (ort.scene.key === 'Game') ort.scene.restart({});
      else ort.scene.start('Game', {});
      schritt(); schritt();
      const spiel = g.scene.getScene('Game');
      for (let j = 0; j < 5 && spiel.startOpen; j++) {
        const knopf = spiel.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input);
        knopf.emit('pointerdown', g.input.activePointer);
      }
      for (let j = 0; j < 54; j++) schritt();
      const teile = spiel.children.list;
      const land = teile.find(o => o.texture?.key === 'bg_land');
      const garten = teile.filter(o => o.name === 'hofgarten');
      const w = Math.round(land.displayWidth), h = Math.round(land.displayHeight);
      if (bilder) {
        if (!i) { blatt.width = w + 20; blatt.height = (h + 18) * orte.length; }
        g.step(zeit += 67, 67);
        // HiDPI meldet Phaser Spielpunkte. Beim Ausschneiden braucht Canvas die echten Bildpunkte.
        const f = Number(g.canvas.getAttribute('width')) / spiel.scale.width;
        const fy = Number(g.canvas.getAttribute('height')) / spiel.scale.height;
        k.drawImage(g.canvas, (land.x - 10) * f, (land.y - 7) * fy, (w + 20) * f, (h + 18) * fy, 0, i * (h + 18), w + 20, h + 18);
      }
      // Die oberste Reihe lässt den Himmel frei. Der Weg unten schließt das Fenster lückenlos ab.
      const cv = land.texture.getSourceImage(), c = cv.getContext('2d');
      const zeile = y => c.getImageData(0, y, cv.width, 1).data.filter((_, n) => n % 4 === 3);
      if (mode === 'bahnhof') spiel.showTrain(false);
      return {
        name: land.name, w, h, frei: zeile(0).every(alpha => alpha === 0),
        weg: zeile(Math.floor(cv.height * 0.9)).every(alpha => alpha === 255),
        maske: !!land.mask && land.mask === spiel.winMask && !land.input,
        zug: mode === 'bahnhof' && spiel.trainImg.mask === land.mask && spiel.trainImg.depth > land.depth,
        reihenfolge: teile.indexOf(spiel.sun) < teile.indexOf(land) && teile.indexOf(land) < teile.indexOf(spiel.truck)
          && garten.every(o => teile.indexOf(land) < teile.indexOf(o) && teile.indexOf(o) < teile.indexOf(spiel.skyTint)),
        garten: garten.length,
      };
    });
    return { orteImBild, png: bilder && blatt.toDataURL().split(',')[1] };
  }, { orte, bilder: !!bilder });
  if (bilder) writeFileSync(bilder + (hoch ? '/neu-390' : '/neu-1280') + (webgl ? '.png' : '-canvas.png'), Buffer.from(result.png, 'base64'));
  assert.deepEqual(result.orteImBild, orte.map((mode, i) => ({
    name: 'blick_' + mode, w: hoch ? 680 : 540, h: 152, frei: true, weg: true, maske: true,
    zug: mode === 'bahnhof', reihenfolge: true, garten: i === 7 ? 7 : 0,
  })));
  await page.close();
  console.log('ok   Sieben Ausblicke mit Himmel, Weg und unverändertem Fenster, Hofgarten', hoch ? 'hochkant' : 'quer', webgl ? 'WebGL' : 'Canvas');
}
try {
  for (const webgl of [true, false]) {
    browser = await starte(webgl);
    await pruefe(false, webgl);
    await pruefe(true, webgl);
    await browser.close();
  }
  assert.deepEqual(fehler, []);
} finally {
  await browser?.close();
}
