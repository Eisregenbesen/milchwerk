// Bilderbogen: schreibt jedes Bild des Spiels als PNG, je Gruppe ein Ordner. Zum Nachsehen, was schon im 3D-Look ist, und als Vorlage.
//   npx vite build -c vite.bogen.config.ts && node tests/bogen.mjs <zielordner> [alt] [gruppe,gruppe]
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const [ziel = '/tmp/bogen', alt = '', nur = ''] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 720, height: 1280 } })).newPage();
const fehler = [];
p.on('pageerror', (e) => { fehler.push(String(e)); console.log('FEHLER', String(e.stack ?? e).slice(0, 400)); });
await p.goto('file:///home/user/milchwerk/dist-bogen/bogen.html' + (alt === 'alt' ? '?stil=alt' : ''));
await p.waitForFunction(() => window.__bogen && window.__game.scene.isActive('Menu'), null, { timeout: 40000 });
const gruppen = nur ? nur.split(',') : await p.evaluate(() => window.__bogen.gruppen);
for (const g of gruppen) {
  const namen = await p.evaluate((n) => window.__bogen.mache(n), g);
  fs.mkdirSync(`${ziel}/${g}`, { recursive: true });
  for (let i = 0; i < namen.length; i += 12) {
    const teil = await p.evaluate((l) => l.map((k) => { const s = window.__game.textures.get(k).getSourceImage(); const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); return [k, c.toDataURL()]; }), namen.slice(i, i + 12));
    for (const [k, u] of teil) fs.writeFileSync(`${ziel}/${g}/${k.replace(/[^\w@.-]/g, '-')}.png`, Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(g, namen.length);
}
await b.close();
console.log(fehler.length ? `${fehler.length} Fehler` : 'ALLES OK');
