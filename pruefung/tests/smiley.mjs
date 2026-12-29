// Smileys statt Haltbarkeitszahlen (0.64, Wunsch von Eisi), im Browser:
// 1. Jede Ware trägt unten rechts einen Frische-Kreis: grün (ab 5 Stunden), gelb (3 und 4), rot (bis 2). Auf keiner Ware steht
//    eine Zahl, das Gesicht auf der Ware selbst ist weg. Saure Ware hat einen lila Kreis mit einem von drei Ekel-Gesichtern.
//    Leergut hat keinen Kreis. Die Stunden zählen weiter (item.life).
// 2. Alt nach vorn nach Farbe: rot, gelb, grün ist ordentlich (✓ am Fach), zwei gelbe in beliebiger Reihenfolge auch,
//    grün vor gelb nicht (✗).
// 3. Nörgler nehmen nur grüne Ware, Schnäppchenjäger nur rote, der Wunsch „ganz frisch“ nur grüne.
// 4. Ruhiges Regal (seit 0.89, Voreinstellung an): Das grüne Gesicht ist klein und ohne weißen Rand (Bild gq), Gelb, Rot und saure
//    Ware bleiben groß. Ausgeschaltet gibt es das große grüne wie bis 0.88.
//   node tests/smiley.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Smi<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Smi${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URLT = (process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html') + '?titel';
await p.goto(URLT);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer'];
const game = {
  v: 3, mode: 'hof', day: 9, stars: 14, seen: 7, know: 7, news: 7, taler: 777, started: true, tutDone: true, sahne: 5, erfolge: ['erster'], lang: L, music: 0, sound: 0,
  upgrades: {}, stock: {}, shops: {}, story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: [], handover: 0 },
};
await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, game]);
await p.goto(URLT);
await waitFor(() => p.evaluate(() => window.__game && window.__game.scene.isActive('Menu')), 8000);
await p.waitForTimeout(500);
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').m), 6000);
await p.waitForTimeout(700);
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); if (c) c.emit('pointerdown'); });
await p.waitForTimeout(600);

// Laden anhalten, das Milchfach leeren, neue Ware mit bekannten Stunden liefern.
const prep = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  s.running = false;
  for (const it of s.items.slice()) it.destroy();
  s.items = [];
  for (const sh of s.shelves) { for (const it of sh.items) it.destroy(); sh.items = []; s.relayout(sh); s.refreshShelf(sh); }
  const milk = s.shelves[0].product;
  return { shelves: s.shelves.length, milk: milk.id };
});
check(prep.shelves > 0, 'Laden geladen', prep);
const LIVES = [7, 5, 4, 3, 2, 1];
await p.evaluate((lives) => {
  const s = window.__game.scene.getScene('Game');
  const milk = s.shelves[0].product;
  const taken = [];
  lives.forEach((life, i) => { const at = s.freeSpot(taken); taken.push(at); s.spawn(milk, life, at.x, at.y - 120, at.x, at.y, i * 30); });
}, LIVES);
await p.waitForTimeout(900);
const look = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  const all = s.items.concat(s.shelves.flatMap((sh) => sh.items));
  return all.map((it) => ({
    life: it.life, sour: it.sour, badge: it.badge.visible ? it.badge.texture.key : '', face: 'face' in it || it.list.some((c) => c.texture?.key.startsWith('wface_')), num: 'num' in it,
    digits: it.list.filter((c) => c.type === 'Text' && c.visible && /\d/.test(c.text) && !/%|×/.test(c.text)).map((c) => c.text),
  }));
});
let items = await look();
const want = { 7: 'fbadge_gq', 5: 'fbadge_gq', 4: 'fbadge_o', 3: 'fbadge_o', 2: 'fbadge_r', 1: 'fbadge_r' };
check(items.length === LIVES.length, 'sechs Waren geliefert', items.length);
check(items.every((it) => it.badge === want[it.life]), 'Kreise: grün (klein im ruhigen Regal) ab 5, gelb bei 3 und 4, rot bis 2', items.map((it) => `${it.life}:${it.badge}`));
// Weder die alte Zahl noch das alte Gesicht werden als unsichtbare Objekte angelegt.
check(items.every((it) => !it.face && !it.num && it.digits.length === 0), 'keine Zahl und kein Gesicht auf der Ware selbst', items);
check(await p.evaluate(() => ['g', 'gq', 'o', 'r', 's0', 's1', 's2'].every((k) => window.__game.textures.exists('fbadge_' + k))), 'alle sieben Kreise gezeichnet');
await shot('1_lieferung');

// Die Stunden zählen weiter: aus 5 wird 4, der Kreis wird gelb.
const aged = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  const it = s.items.find((i) => i.life === 5);
  it.life = 4; it.drawBadge();
  return it.badge.texture.key;
});
check(aged === 'fbadge_o', 'aus 5 Stunden werden 4: der Kreis wird gelb', aged);

// Saure Ware: drei Gesichter, je Ware gewürfelt.
const sour = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  const it = s.items.find((i) => i.life === 1);
  it.sick = 2; s.makeSour(it);
  const keys = [0, 1, 2].map((k) => { it.sick = k; it.drawBadge(); return it.badge.texture.key; });
  it.sick = 1; it.drawBadge();
  return { keys, visible: it.badge.visible, num: 'num' in it };
});
check(sour.keys.join() === 'fbadge_s0,fbadge_s1,fbadge_s2' && sour.visible && !sour.num, 'saure Ware: lila Kreis mit drei möglichen Ekel-Gesichtern', sour);
const sick = await p.evaluate(() => window.__game.scene.getScene('Game').items.map((i) => i.sick));
check(sick.every((k) => Number.isInteger(k) && k >= 0 && k < 3), 'jede Ware hat eins der drei Gesichter gewürfelt', sick);
await p.waitForTimeout(300);
await shot('2_sauer');

// ---------- 2. Alt nach vorn nach Farbe ----------
const order = (lives) => p.evaluate((lives) => {
  const s = window.__game.scene.getScene('Game');
  const sh = s.shelves[0];
  for (const it of sh.items) it.destroy();
  sh.items = [];
  const milk = sh.product;
  lives.forEach((life, i) => { s.spawn(milk, life, 300, 700, 300, 700, 0); s.place(s.items[s.items.length - 1], sh, i, false); });
  s.refreshShelf(sh);
  return { text: sh.count.text, lives: sh.items.map((i) => i.life) };
}, lives);
const o1 = await order([2, 4, 7]);
check(o1.text.endsWith('✓'), 'rot, gelb, grün: ordentlich', o1);
const o2 = await order([4, 3, 6]);
check(o2.text.endsWith('✓'), 'zwei gelbe, die ältere hinten: ordentlich (bis 0.63 ✗)', o2);
const o3 = await order([6, 3]);
check(o3.text.endsWith('✗'), 'grün vor gelb: unordentlich', o3);
const o4 = await order([3, 1]);
check(o4.text.endsWith('✗'), 'gelb vor rot: unordentlich', o4);

// ---------- 3. Besondere Kundschaft ----------
await order([1, 2, 3, 4, 5, 6, 8]);
const picks = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  const sh = s.shelves[0];
  const lives = (o) => s.pick(o, sh, 9).map((i) => i.life).sort((a, b) => a - b).join();
  return { noergler: lives({ kind: 'noergler' }), schnapper: lives({ kind: 'schnapper' }), frisch: lives({ kind: 'normal', wish: 'frisch' }), normal: lives({ kind: 'normal' }) };
});
check(picks.noergler === '5,6,8', 'Nörgler nehmen nur grüne Ware', picks);
check(picks.schnapper === '1,2', 'Schnäppchenjäger nehmen nur rote Ware', picks);
check(picks.frisch === '5,6,8', 'Wunsch „ganz frisch“: nur grüne Ware', picks);
check(picks.normal === '1,2,3,4,5,6,8', 'alle anderen nehmen jede Farbe', picks);
await p.waitForTimeout(400);
await shot('3_regal');

// Leergut hat keinen Kreis.
const pfand = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  s.bringEmpties(300, 700, 1);
  const it = s.empties[s.empties.length - 1];
  return { empty: it.empty, badge: it.badge.visible, num: 'num' in it };
});
check(pfand.empty && !pfand.badge && !pfand.num, 'Leergut ohne Kreis und ohne Zahl', pfand);
await p.waitForTimeout(700);
await shot('4_leergut');

// ---------- 4. Ruhiges Regal ----------
const px = (key) => p.evaluate((key) => {
  const im = window.__game.textures.get(key).getSourceImage();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, white = 0, solid = 0;
  for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) {
    const i = (y * c.width + xx) * 4; const a = d[i + 3];
    if (a > 40) { x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, y); y1 = Math.max(y1, y); solid++; }
    if (a > 200 && d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) white++;
  }
  return { w: x1 - x0 + 1, h: y1 - y0 + 1, white, solid, size: [c.width, c.height] };
}, key);
const big = await px('fbadge_g'); const small = await px('fbadge_gq');
check(small.w <= 0.6 * big.w && small.h <= 0.6 * big.h && small.solid < 0.4 * big.solid, 'Das ruhige grüne Gesicht ist deutlich kleiner als das große', { big, small });
check(big.white > 150 && small.white === 0, 'Das große hat einen weißen Rand, das ruhige keinen (und keinen Glanz)', { big: big.white, small: small.white });
const bigCb = await px('fbadge_g_cb'); const smallCb = await px('fbadge_gq_cb');
check(smallCb.w <= 0.6 * bigCb.w && smallCb.white === 0, 'Dasselbe in den Farben für Rot-Grün-Schwäche', { bigCb, smallCb });
check(small.size.join() === big.size.join(), 'Alle Kreise sind gleich groß gezeichnet (nur das Gesicht darin ist kleiner)', { big: big.size, small: small.size });
const quietOff = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  const keys = () => s.items.concat(s.shelves.flatMap((sh) => sh.items)).filter((i) => i.badge.visible).map((i) => `${i.life}:${i.badge.texture.key}`);
  const on = keys();
  window.__save().quiet = false; window.__sehen.installAccess(); window.__sehen.refreshBadges(window.__game);
  const off = keys();
  window.__save().quiet = true; window.__sehen.installAccess(); window.__sehen.refreshBadges(window.__game);
  return { on, off, again: keys() };
});
const greens = (l) => l.filter((k) => /^(5|6|7|8|9):/.test(k)).map((k) => k.split(':')[1]);
check(greens(quietOff.on).every((k) => k === 'fbadge_gq') && greens(quietOff.on).length > 0, 'Ruhiges Regal an: alle grünen Waren tragen das kleine Gesicht', quietOff.on);
check(greens(quietOff.off).every((k) => k === 'fbadge_g') && greens(quietOff.off).length > 0 && quietOff.off.filter((k) => !/^(5|6|7|8|9):/.test(k)).join() === quietOff.on.filter((k) => !/^(5|6|7|8|9):/.test(k)).join(), 'Aus: das große grüne Gesicht, alles andere gleich', quietOff.off);
check(quietOff.again.join() === quietOff.on.join(), 'Wieder an: wie vorher', quietOff.again);
await shot('5_ruhig');

const missing = await p.evaluate(() => [...window.__i18n.missing]);
console.log('missing', JSON.stringify(missing));
console.log('errors', JSON.stringify(errs));
check(missing.length === 0 && errs.length === 0, 'keine fehlenden Übersetzungen, keine Fehler');
await b.close();
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
