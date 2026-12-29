// WebGL-Pipeline auch bei Softwaregrafik. URL=http://127.0.0.1:5173/ node tests/bildfilter.mjs
import { grafikUrl } from './grafik.mjs';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: ['--enable-unsafe-swiftshader'],
});
const url = process.env.URL || new URL('../dist-single/index.html', import.meta.url).href;
const errors = [];

async function oeffne(touch) {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 812 } : { width: 1280, height: 720 },
    hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1,
  });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(grafikUrl(url), { timeout: 90000 });
  // Die Startauflösung prüfen, auch wenn die Softwaregrafik der CI die Bildrate des Spiels nicht schafft.
  await page.waitForFunction(() => !!window.__hidpi, null, { timeout: 90000 });
  await page.evaluate(() => window.__hidpi.regler.neu(300));
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, { timeout: 90000 });
  return page;
}

async function pruefe(page, pc) {
  const out = await page.evaluate(pc => {
    const { textures: t, renderer: { gl } } = window.__game;
    const falsch = [];
    const alle = t.getTextureKeys().filter(k => /^(ware_|item_|wface_|fbadge_)/.test(k));
    const alt = gl.getParameter(gl.TEXTURE_BINDING_2D);
    for (const k of alle) {
      const f = t.getFrame(k);
      const [w, h] = k.startsWith('ware_') ? [128, 160] : k.startsWith('item_') ? [64, 80] : k.startsWith('wface_') ? [60, 48] : [80, 84];
      const { source: s } = f;
      gl.bindTexture(gl.TEXTURE_2D, s.glTexture.webGLTexture);
      const param = id => gl.getTexParameter(gl.TEXTURE_2D, id);
      if (f.width !== w || f.height !== h || f.u0 !== 0 || f.v0 !== 0 || f.u1 !== 1 || f.v1 !== 1
        || param(gl.TEXTURE_MAG_FILTER) !== gl.LINEAR
        || param(gl.TEXTURE_MIN_FILTER) !== (pc ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
        || param(gl.TEXTURE_WRAP_S) !== gl.CLAMP_TO_EDGE || param(gl.TEXTURE_WRAP_T) !== gl.CLAMP_TO_EDGE
        || (pc ? s.width !== s.height || (s.width & (s.width - 1)) || s.width < w : s.width !== w || s.height !== h))
        falsch.push([k, f.width, f.height, s.width, s.height]);
    }
    gl.bindTexture(gl.TEXTURE_2D, alt);
    return { falsch, anzahl: alle.length, waren: alle.filter(k => k.startsWith('ware_')).length, gl: gl.getError() };
  }, pc);
  assert.equal(out.waren, 64);
  assert.ok(out.anzahl >= 138);
  assert.equal(out.gl, 0);
  assert.deepEqual(out.falsch, []);
  console.log('ok   ', out.anzahl, 'Texturen, Bildausschnitte, Filter und Ränder', pc ? 'am PC' : 'mit Touch');
}

try {
  const pc = await oeffne(false);
  await pruefe(pc, true);
  // Ein wiederhergestellter Kontext hat neue GPU-Texturen. Die Filter müssen ebenfalls wieder da sein.
  const verlust = await pc.evaluate(() => {
    const game = window.__game;
    const ext = game.renderer.gl.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    game.renderer.once('restorewebgl', () => { window.fertig = true; });
    game.canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 100), { once: true });
    ext.loseContext();
    return true;
  });
  if (verlust) {
    await pc.waitForFunction(() => window.fertig, null, { timeout: 60000 });
    await pruefe(pc, true);
  }

  for (const [width, height] of [[1920, 1080], [2560, 1440], [3840, 2160], [1280, 720]]) {
    await pc.setViewportSize({ width, height });
    const faktor = Math.max(2, width / 1280);
    await pc.waitForFunction(([w, h, cssW, cssH]) => {
      const { canvas, scale } = window.__game;
      const rect = canvas.getBoundingClientRect();
      return rect.width === cssW && rect.height === cssH
        && +canvas.getAttribute('width') === w && +canvas.getAttribute('height') === h
        && scale.width === 1280 && scale.height === 720;
    }, [1280 * faktor, 720 * faktor, width, height], { timeout: 30000 });
    console.log('ok    PC', width, '×', height);
  }
  await pc.close();
  const handy = await oeffne(true);
  await pruefe(handy, false);
  assert.ok(await handy.evaluate(() => window.__hidpi.factor() <= 2));
  await handy.close();
  assert.deepEqual(errors, []);
  console.log('ALLES OK');
} finally { await browser.close(); }
