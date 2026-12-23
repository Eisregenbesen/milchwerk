// Logo und Titelbild (0.90), im Browser:
//   node tests/titel.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Ti<p|l>_<sprache>_<neu|weiter>.png; SCALE=2 für doppelte Auflösung). Endet mit „ALLES OK“.
// 1. Das Wortbild „Milchwerk“ ist ein gebackenes Bild (kein Text in Standardschrift), liegt im Bild, über dem Schild mit dem Satz, hat dunkelblaue
//    Ränder und helle Buchstaben und fällt beim ersten Auftritt von oben herein.
// 2. Der Himmel ist ein weicher Farbverlauf ohne Streifen, die Sonne hat Strahlen und keinen Heiligenschein.
// 3. Das gemalte Bild (Hügel, Hof, Weg) ist ein gebackenes Bild in der Größe seines Ausschnitts; Jacki steht frei auf dem Hügel, blinzelt
//    und hüpft beim Antippen.
// 4. Die Tafel mit den Knöpfen und das Schild mit dem Satz sind Material (Papier auf Pappe, genähtes Etikett).
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const [VW, VH] = fmt === 'port' ? [720, 1280] : [1280, 720];
const SCALE = +(process.env.SCALE || 1);
const BASE = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: SCALE });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const shop = (o) => ({ day: 6, stars: 12, seen: 13, taler: 300, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, ...o });
const save = (started) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, music: 0, sound: 0, lang: L, ...shop({}), story: { prolog: 'gesehen', later: 0, moments: [], notes: [], cards: [], handover: 0 } });
const MENU = `window.__game.scene.getScene('Menu')`;
const P = fmt === 'port';

for (const started of [true, false]) {
  const tag = started ? 'weiter' : 'neu';
  console.log(`--- ${tag}`);
  await p.goto(BASE + '?titel');
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, save(started));
  await p.goto(BASE + '?titel');
  await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Menu'), null, { timeout: 15000 }).catch(() => console.log('MENU NOT FOUND'));
  await p.waitForTimeout(1800);
  // Der Titel fällt beim ersten Auftritt herein: Ein neuer Auftritt (Szene neu starten) beginnt über dem Bild und endet an seinem Platz.
  const fall = await p.evaluate(() => new Promise((ok) => {
    const g = window.__game; const t0 = g.scene.getScene('Menu').children.list.find((o) => o.name === 'wortbild').y;
    g.scene.getScene('Menu').scene.restart();
    let min = 1e9; let n = 0;
    const tick = () => { const s = g.scene.getScene('Menu'); const t = s && s.children && s.children.list.find((o) => o.name === 'wortbild'); if (t && s.sys.settings.status === 5) min = Math.min(min, t.y); if (++n < 100) requestAnimationFrame(tick); else ok({ t0, min, end: t ? t.y : null }); };
    requestAnimationFrame(tick);
  }));
  await p.waitForTimeout(600);

  // 1. Das Wortbild
  const w = await p.evaluate(`(() => {
    const s = ${MENU}; const t = s.children.list.find((o) => o.name === 'wortbild'); const e = s.children.list.find((o) => o.name === 'titel-etikett');
    if (!t) return null;
    const im = t.texture.getSourceImage(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
    let navy = 0, hell = 0, solid = 0, first = -1, last = -1;
    for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a < 200) continue; solid++; if (d[i] < 90 && d[i + 2] > 70 && d[i + 2] < 150) navy++; if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) hell++; }
    const b = t.getBounds();
    // Sichtbare Buchstaben (ohne den durchsichtigen Rand des Bilds) in Bildschirmpunkten
    let x0 = im.width, x1 = 0, y0 = im.height, y1 = 0;
    for (let yy = 0; yy < im.height; yy++) for (let xx = 0; xx < im.width; xx++) { if (d[(yy * im.width + xx) * 4 + 3] < 60) continue; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    const k = b.width / im.width;
    const vis = [b.x + x0 * k, b.y + y0 * k, b.x + (x1 + 1) * k, b.y + (y1 + 1) * k].map(Math.round);
    // Knöpfe, die sich antippen lassen und oberhalb der Titelmitte liegen (Leiste oben)
    const knoepfe = s.children.list.filter((o) => o !== t && o.input && o.input.enabled && o.visible && o.getBounds && o.getBounds().y < t.y).map((o) => { const q = o.getBounds(); return [q.x, q.y, q.right, q.bottom].map(Math.round); });
    // Wie viele sichtbare Bildpunkte der Buchstaben liegen unter einem Knopf? (Genau gezählt, nicht nur der Kasten)
    let unter = 0;
    for (let yy = y0; yy <= y1; yy += 2) for (let xx = x0; xx <= x1; xx += 2) {
      if (d[(yy * im.width + xx) * 4 + 3] < 60) continue;
      const wx = b.x + xx * k, wy = b.y + yy * k;
      if (knoepfe.some((q) => wx > q[0] + 1 && wx < q[2] - 1 && wy > q[1] + 1 && wy < q[3] - 1)) unter++;
    }
    return { key: t.texture.key, size: [im.width, im.height], text: t.getData('text'), b: [b.x, b.y, b.right, b.bottom].map(Math.round), vis, knoepfe, unter, y: t.y, ty: e ? e.y : null, navy: navy / solid, hell: hell / solid, solid: solid / (im.width * im.height),
      texts: s.children.list.filter((o) => o.type === 'Text' && o.text === 'Milchwerk').length, W: s.scale.width };
  })()`);
  check(!!w && /^wortbild@[12]$/.test(w.key) && w.text === 'Milchwerk', 'das Wortbild „Milchwerk“ ist ein gebackenes Bild', w && { key: w.key, text: w.text });
  check(!!w && w.texts === 0, 'es gibt keinen Text „Milchwerk“ in der Standardschrift mehr');
  check(!!w && w.size[0] === Math.ceil(700 * SCALE) && w.size[1] === Math.ceil(250 * SCALE), 'in 700 × 250 Punkten, so fein wie der Bildschirm', w && w.size);
  check(!!w && w.b[0] >= -2 && w.b[2] <= w.W + 2 && w.vis[0] >= 0 && w.vis[2] <= w.W && w.vis[1] >= 6, 'die Buchstaben liegen ganz im Bild', w && { bild: w.b, buchstaben: w.vis });
  check(!!w && w.unter === 0, 'und kein Knopf oben deckt einen Buchstaben zu', w && { buchstaben: w.vis, knoepfe: w.knoepfe, punkteUnterKnopf: w.unter });
  check(!!w && w.navy > 0.12 && w.navy < 0.7 && w.hell > 0.12, 'dunkelblauer Rand und helle Buchstaben', w && { navy: +w.navy.toFixed(2), hell: +w.hell.toFixed(2) });
  check(!!w && w.solid > 0.25 && w.solid < 0.75, 'die Buchstaben füllen einen guten Teil des Bilds', w && +w.solid.toFixed(2));
  check(fall.min < 0 && Math.abs(fall.end - fall.t0) < 1, 'beim ersten Auftritt fällt der Titel von oben herein und bleibt an seinem Platz', fall);
  check(!!w && w.ty !== null && w.y < w.ty, 'der Titel steht über dem Schild mit dem Satz', w && { titel: w.y, schild: w.ty });

  // 2. Himmel und Sonne
  const sky = await p.evaluate(`(() => {
    const s = ${MENU}; const im = s.children.list.find((o) => o.texture && o.texture.key === 'titel_himmel');
    if (!im) return null;
    const src = im.texture.getSourceImage(); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
    let step = 0, up = 0; const col = (y) => [d[(y * c.width) * 4], d[(y * c.width) * 4 + 1], d[(y * c.width) * 4 + 2]];
    for (let y = 1; y < c.height; y++) { const a = col(y - 1), b = col(y); step = Math.max(step, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])); if (b[0] >= a[0]) up++; }
    const strips = s.children.list.filter((o) => o.type === 'Graphics').length;
    return { size: [src.width, src.height], dw: im.displayWidth, dh: im.displayHeight, step, up, top: col(0), bottom: col(c.height - 1), strips, W: s.scale.width };
  })()`);
  check(!!sky && sky.size[1] === 256 && sky.dw >= sky.W, 'der Himmel ist eine schmale Verlaufstextur, auf die Breite gezogen', sky);
  check(!!sky && sky.step <= 3 && sky.up >= 235, 'der Verlauf ist weich: keine Stufe über 3 von 255, nach unten nur heller', sky && { step: sky.step, up: sky.up });
  check(!!sky && sky.top[2] > sky.top[0] + 80 && sky.bottom[0] > sky.top[0] + 80, 'oben kräftiges Blau, am Horizont fast weiß', sky && { top: sky.top, bottom: sky.bottom });
  const sun = await p.evaluate(`(() => {
    const s = ${MENU}; const t = s.children.list.find((o) => o.name === 'sonne');
    const ratio = (key) => { const src = window.__game.textures.get(key).getSourceImage(); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const x = c.getContext('2d'); x.drawImage(src, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let all = 0, part = 0;
      for (let i = 3; i < d.length; i += 4) { if (d[i] > 10) { all++; if (d[i] < 200) part++; } } return part / all; };
    return t ? { key: t.texture.key, size: [t.texture.getSourceImage().width, t.texture.getSourceImage().height], neu: ratio('sonne'), alt: ratio('sun'), suns: s.children.list.filter((o) => o.texture && o.texture.key === 'sun').length } : null;
  })()`);
  check(!!sun && sun.size[0] === 128 && sun.suns === 0, 'die Sonne ist das neue Bild (128 × 128), nicht mehr das mit dem Schein', sun);
  check(!!sun && sun.neu < 0.2, 'kein Heiligenschein: kaum halbdurchsichtige Punkte (0.17 im 3D-Look auch bei der Sonne der Erfolge)', sun && { neu: +sun.neu.toFixed(2), alt: +sun.alt.toFixed(2) });

  // 3. Das gemalte Bild und Jacki
  const S = await p.evaluate(`(() => { const k = ${MENU}.children.list.find((o) => o.name === 'titelbild'); return k ? +k.texture.key.split('@')[1] : 0; })()`);
  const land = await p.evaluate(`(() => {
    const s = ${MENU}; const k = s.children.list.find((o) => o.name === 'titelbild'); if (!k) return null;
    const src = k.texture.getSourceImage(); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
    let top = 0, mid = 0; for (let i = 0; i < c.width; i++) { top += d[i * 4 + 3]; mid += d[((c.height >> 1) * c.width + i) * 4 + 3]; }
    return { key: k.texture.key, size: [src.width, src.height], x: k.x, y: k.y, dw: k.displayWidth, dh: k.displayHeight, top: top / c.width, mid: mid / c.width, mb: src.width * src.height * 4 / 1048576, W: s.scale.width };
  })()`);
  const hh = P ? 310 : 228;
  check(!!land && S >= 1 && land.size[0] === Math.ceil(land.W * S) && land.size[1] === Math.ceil((hh + 12) * S), 'das gemalte Bild ist so groß wie sein Ausschnitt und so fein wie der Bildschirm', land && { size: land.size, S });
  check(!!land && land.top < 20 && land.mid > 250, 'oben im Bild ist noch Himmel (durchsichtig), in der Mitte alles gemalt', land && { top: Math.round(land.top), mid: Math.round(land.mid) });
  check(!!land && land.mb < 6 * S * S, 'das Bild kostet wenig Speicher', land && `${land.mb.toFixed(2)} MB`);
  const jk = await p.evaluate(`(() => {
    const s = ${MENU}; const j = s.children.list.find((o) => o.name === 'jacki-titel'); if (!j) return null;
    const panel = s.children.list.find((o) => o.name === 'titeltafel'); const pb = panel.getBounds();
    return { key: j.texture.key, w: j.displayWidth, h: j.displayHeight, x: j.x, y: j.y, input: !!j.input, panelTop: pb.y, W: s.scale.width, H: s.scale.height };
  })()`);
  check(!!jk && /^town_jacki_0/.test(jk.key) && jk.input, 'Jacki steht auf dem Hügel (das Bild der Karte, stehend) und lässt sich antippen', jk);
  check(!!jk && jk.w > 100 && jk.w < 130 && jk.x - jk.w / 2 > 0 && jk.x + jk.w / 2 < jk.W && jk.y < jk.panelTop - 40, 'sie steht ganz im Bild, über der Tafel', jk);
  const hop = await p.evaluate(`(() => { const j = ${MENU}.children.list.find((o) => o.name === 'jacki-titel'); const y0 = j.y; j.emit('pointerdown'); return y0; })()`);
  await p.waitForTimeout(170);
  const up = await p.evaluate(`${MENU}.children.list.find((o) => o.name === 'jacki-titel').y`);
  await p.waitForTimeout(700);
  const down = await p.evaluate(`${MENU}.children.list.find((o) => o.name === 'jacki-titel').y`);
  check(up < hop - 8 && Math.abs(down - hop) < 1.5, 'ein Tipp: Jacki macht einen Satz und steht wieder', { vorher: hop, oben: up, danach: down });
  // Blinzeln: Innerhalb von fünf Sekunden zeigt sie einmal das Bild mit geschlossenen Augen
  let blink = false;
  for (let i = 0; i < 60 && !blink; i++) { blink = await p.evaluate(`${MENU}.children.list.find((o) => o.name === 'jacki-titel').texture.key.startsWith('town_jacki_0z')`); await p.waitForTimeout(100); }
  check(blink, 'Jacki blinzelt');

  // 4. Tafel und Schild
  const tafel = await p.evaluate(`(() => {
    const s = ${MENU}; const t = s.children.list.find((o) => o.name === 'titeltafel'); const e = s.children.list.find((o) => o.name === 'titel-etikett');
    const btn = s.children.list.filter((o) => o.type === 'Container' && o.list && o.list[0] && o.list[0].type === 'NineSlice' && o.list[1] && o.list[1].type === 'Text' && o.y > t.y);
    const tb = t.getBounds(); const eb = e.getBounds();
    const tag = s.children.list.find((o) => o.type === 'Text' && o.depth === 1 && o.y === e.y); const gb = tag ? tag.getBounds() : null;
    return { tafel: [tb.x, tb.y, tb.right, tb.bottom].map(Math.round), type: t.type, n: t.list ? t.list.length : 0, btn: btn.map((o) => { const b = o.getBounds(); return [b.x, b.y, b.right, b.bottom].map(Math.round); }),
      eKey: e.texture.key, eb: [eb.x, eb.y, eb.right, eb.bottom].map(Math.round), gb: gb && [gb.x, gb.y, gb.right, gb.bottom].map(Math.round), W: s.scale.width };
  })()`);
  const inBox = (a, o, t = 0) => a[0] >= o[0] - t && a[1] >= o[1] - t && a[2] <= o[2] + t && a[3] <= o[3] + t;
  check(tafel.n >= 1 && tafel.btn.length >= (started ? 3 : 1) && tafel.btn.every((r) => inBox(r, tafel.tafel)), 'die Tafel ist Papier auf Pappe, alle Knöpfe liegen darauf', tafel);
  check(/^schild_etikett_/.test(tafel.eKey) && !!tafel.gb && inBox(tafel.gb, tafel.eb, 2) && tafel.eb[0] >= 0 && tafel.eb[2] <= tafel.W, 'das Schild mit dem Satz ist ein genähtes Etikett, der Satz liegt darin', tafel);
  // Nichts überdeckt sich: Titel, Satz, Knöpfe oben und Tafel
  const lap = await p.evaluate(`(() => {
    const s = ${MENU}; const bad = []; const texts = s.children.list.filter((o) => o.type === 'Text' && o.visible && o.alpha > 0.3 && o.text.trim());
    const boxes = texts.map((o) => ({ t: o.text.slice(0, 22), b: o.getBounds() }));
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].b, c = boxes[j].b; const ix = Math.max(0, Math.min(a.right, c.right) - Math.max(a.x, c.x)); const iy = Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.y, c.y));
      if (ix * iy > 0.25 * Math.min(a.width * a.height, c.width * c.height)) bad.push(boxes[i].t + ' × ' + boxes[j].t);
    }
    return bad;
  })()`);
  check(lap.length === 0, 'kein Text überdeckt einen anderen', lap);
  await p.screenshot({ path: `/tmp/t/Ti${fmt[0]}_${L}_${tag}.png` });
}
const miss = await p.evaluate(() => [...window.__i18n.missing]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `FEHLER (${fails.length})` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
