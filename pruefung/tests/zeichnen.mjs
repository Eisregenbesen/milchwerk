// Schneller zeichnen und gleichmäßiger Takt (seit 0.99.14), im Browser: `src/zeichnen.ts`, `src/takt.ts`, `src/messen.ts`.
//   node tests/zeichnen.mjs <handy|rechner>     (URL= für einen anderen Build)
// 1. Bilder und Gruppen in allen Lagen (gedreht, gespiegelt, gefärbt, durchscheinend, ineinander, halb und ganz neben dem Bildschirm,
//    beschnitten, maskiert, mit anderem Bezugspunkt, nicht mitlaufend) sehen auf dem schnellen Weg aus wie auf Phasers eigenem.
//    Dasselbe für Texte und für Graphics, die stillstehen, wandern und wachsen. Neue Texte: einmal malen, einmal hochladen.
// 2. Was ganz neben dem Bildschirm liegt, wird nicht gezeichnet, und kommt es herein, ist es sofort da.
// 3. Handy: Bei 120 Aufrufen je Sekunde zeichnet das Spiel 60 Bilder, bei 90 und 60 alle. Am Rechner immer alle.
// 4. Die Messung für Schärfe und Rückmeldung läuft und kennt den Ort. Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const handy = (process.argv[2] ?? 'handy') === 'handy';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const UA = 'Mozilla/5.0 (Linux; Android 16; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, ...(handy ? { userAgent: UA, hasTouch: true, isMobile: true } : {}) });
const p = await ctx.newPage();
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const errs = []; p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 500)); });
await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html');
await p.waitForFunction(() => window.__game?.scene?.getScenes(true).some((s) => s.scene.key !== 'Cursor' && s.sys.settings.status === 5) && window.__takt, null, { timeout: 60000 });
await p.waitForTimeout(2000);

// ---------- 1. und 2. Eine eigene Ebene über allem ----------
const r = await p.evaluate(() => {
  const g = window.__game;
  const s = g.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor');
  g.loop.sleep();
  // Ein Bild ohne Symmetrie, damit Spiegeln und Drehen auffallen, und ein Bogen mit zwei Ausschnitten.
  const c = document.createElement('canvas'); c.width = 96; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 96, 64); x.fillStyle = '#e33'; x.fillRect(4, 4, 40, 16); x.fillStyle = '#38c'; x.fillRect(60, 30, 30, 28); x.fillStyle = '#2a4'; x.beginPath(); x.moveTo(10, 60); x.lineTo(40, 60); x.lineTo(10, 30); x.fill();
  const t = s.textures.addCanvas('zeichnen_probe', c); t.add('links', 0, 0, 0, 48, 64); t.add('rechts', 0, 48, 0, 48, 64); const f = t.add('spitz', 0, 8, 8, 60, 40); f.setTrim(80, 56, 8, 8, 60, 40); f.customPivot = true; f.pivotX = 0.3; f.pivotY = 0.8;
  const W = s.scale.width, H = s.scale.height;
  const alles = s.add.container(0, 0).setDepth(1e6);
  alles.add(s.add.rectangle(0, 0, W, H, 0x224466).setOrigin(0));
  const bild = (px, py, fr) => s.make.image({ x: px, y: py, key: 'zeichnen_probe', frame: fr, add: false });
  const lage = [
    (o) => o, (o) => o.setAngle(33), (o) => o.setFlipX(true), (o) => o.setFlipY(true).setAngle(-70), (o) => o.setScale(1.7, 0.6), (o) => o.setScale(-0.8, 1.2),
    (o) => o.setTint(0xffcc00), (o) => o.setTint(0xff0000, 0x00ff00, 0x0000ff, 0xffffff), (o) => o.setTintFill(0x8800ff), (o) => o.setAlpha(0.4), (o) => o.setAlpha(1, 0.2, 0.7, 0),
    (o) => o.setOrigin(0, 1), (o) => o.setCrop(10, 8, 40, 30), (o) => o.setBlendMode(1), (o) => o.setVisible(false), (o) => o.setScale(0), (o) => o.setAlpha(0),
  ];
  let n = 0;
  for (const fr of [undefined, 'links', 'spitz']) for (const l of lage) { const o = l(bild(60 + (n % 6) * 118, 60 + Math.floor(n / 6) * 84, fr)); alles.add(o); n++; }
  // Gruppen in Gruppen, gedreht, verkleinert, durchscheinend, mit eigener Mischung, nicht mitlaufend.
  const y0 = 60 + Math.ceil(n / 6) * 84;
  const gr = (px, py, tu) => { const k = s.make.container({ x: px, y: py, add: false }); k.add([bild(-20, 0), bild(20, 14, 'rechts').setAngle(20), s.make.graphics({ add: false }).fillStyle(0xffffff).fillCircle(0, 0, 9)]); const in2 = s.make.container({ x: 10, y: 30, add: false }).setScale(0.5).setAngle(-25); in2.add(bild(0, 0, 'spitz')); k.add(in2); tu(k); return k; };
  [(k) => k, (k) => k.setAngle(40).setScale(0.7), (k) => k.setAlpha(0.5), (k) => k.setScrollFactor(0.5), (k) => k.setBlendMode(1), (k) => { k.list[0].setAlpha(0.3); k.list[1].setVisible(false); }].forEach((tu, i) => alles.add(gr(70 + i * 118, y0 + 30, tu)));
  // Texte: gerade, gedreht, gespiegelt, mehrzeilig mit Rand und Schatten, beschnitten, leer, und ein stillstehendes und ein wanderndes Graphics.
  const stil = { fontFamily: 'Nunito', fontSize: '26px', color: '#ffe08a', lineSpacing: 6, resolution: 2 };
  const y1 = y0 + 230;
  const texte = [
    s.add.text(20, y1, 'Käse 12', stil), s.add.text(180, y1 + 10, 'schräg', stil).setOrigin(0.5).setAngle(-20), s.add.text(260, y1, 'Spiegel', stil).setFlipX(true),
    s.add.text(400, y1 - 10, 'zwei\nZeilen', { ...stil, align: 'center' }).setStroke('#3b5b7a', 6).setShadow(2, 3, '#000000', 4, true, true), s.add.text(520, y1, 'beschnitten', stil).setCrop(10, 4, 70, 20),
    s.add.text(20, y1 + 60, '', stil), s.add.text(120, y1 + 60, 'blass', stil).setAlpha(0.4).setTint(0x88ff88), s.add.text(W - 30, y1 + 60, 'halb draußen', stil), s.add.text(W + 40, y1 + 60, 'draußen', stil),
  ];
  alles.add(texte);
  const viele = s.add.graphics(); for (let i = 0; i < 12; i++) viele.fillStyle(0x3366ff + i * 4000, i % 3 ? 1 : 0.5).fillRoundedRect(20 + i * 56, y1 + 110, 48, 40, 12).lineStyle(3, 0xffffff).strokeCircle(44 + i * 56, y1 + 130, 9); alles.add(viele);
  const maske = s.make.graphics({ add: false }).fillStyle(0xffffff).fillCircle(120, y0 + 150, 40); const m = gr(110, y0 + 150, () => {}); m.setMask(maske.createGeometryMask()); alles.add(m);
  const mk = bild(300, y0 + 150).setMask(maske.createGeometryMask()); alles.add(mk);
  // Am Rand: halb drin, gerade noch, ganz draußen, riesig (alle Ecken draußen, trotzdem zu sehen).
  const drin = [bild(0, H / 2), bild(W, H / 2 + 80).setAngle(45), bild(W / 2, 0), bild(W / 2, H), bild(W / 2, H - 120).setScale(30, 0.4).setAngle(12)];
  const draussen = [bild(-60, 300), bild(W + 60, 300), bild(300, -40), bild(300, H + 40), bild(-4000, -4000)];
  alles.add(drin); alles.add(draussen);
  const cam = s.cameras.main; const alt = [cam.scrollX, cam.scrollY, cam.zoom, cam.rotation];
  const male = (skip) => { window.__tempo.skip = skip; for (let i = 0; i < 4; i++) { g.renderer.preRender(); g.events.emit('prerender', g.renderer, 0, 0); g.scene.render(g.renderer); g.renderer.postRender(); }
    const k = window.__hidpi.factor(); const q = document.createElement('canvas'); q.width = Math.round(g.canvas.width * k); q.height = Math.round(g.canvas.height * k); const y = q.getContext('2d', { willReadFrequently: true }); y.drawImage(g.canvas, 0, 0); return y.getImageData(0, 0, q.width, q.height).data; };
  const gleich = () => { const a = window.__tempo.ausserhalb; const neu = male(false); const weg = (window.__tempo.ausserhalb - a) / 4; const old = male(true); window.__tempo.skip = false; let soft = 0, hard = 0; const farben = new Set(); for (let i = 0; i < old.length; i += 4) { const d = Math.max(Math.abs(old[i] - neu[i]), Math.abs(old[i + 1] - neu[i + 1]), Math.abs(old[i + 2] - neu[i + 2])); if (d > 2) soft++; if (d > 64) hard++; if (i % 256 === 0) farben.add(`${old[i]},${old[i + 1]},${old[i + 2]}`); } return { soft, hard, punkte: old.length / 4, farben: farben.size, weg }; };
  const out = { gerade: gleich() };
  cam.setScroll(37, -21); out.verschoben = gleich();
  cam.setScroll(0, 0); cam.setZoom(1.3); out.gross = gleich();
  cam.setZoom(1); cam.setRotation(0.2); out.gedreht = gleich();
  // Ein Graphics, das nach langem Stillstand wandert, wächst und wieder stillsteht: Es darf nie an der alten Stelle bleiben.
  cam.setRotation(alt[3]).setZoom(alt[2]).setScroll(alt[0], alt[1]); male(false); male(false); const k0 = window.__tempo.kopiert; male(false); out.kopiert = window.__tempo.kopiert - k0;
  viele.setPosition(13, -7); out.gewandert = gleich(); viele.fillStyle(0xff8800).fillCircle(300, y1 + 130, 30); out.gewachsen = gleich(); viele.setAlpha(0.6).setScale(0.8); male(false); male(false); out.blass = gleich();
  // Ein Text ändert sich mitten im Stillstand, und zwar mehrmals vor demselben Bild: gemalt wird oft, hochgeladen einmal.
  const g0 = window.__tempo.geladen; texte[0].setText('Butter 7').setColor('#ff0000').setText('Quark 99'); out.text = gleich(); out.geladen = window.__tempo.geladen - g0;
  const m0 = { ...window.__tempo }; const neu = s.add.text(20, 20, 'neu', stil); out.neuerText = { gemalt: window.__tempo.gemalt - m0.gemalt, geladen: window.__tempo.geladen - m0.geladen, breit: neu.width > 10 && neu.height > 10 };
  alles.add(neu); out.mitNeuem = gleich(); out.neuerText.danach = window.__tempo.geladen - m0.geladen;
  // Im selben Atemzug angelegt und gelöscht, und gleich in ein anderes Bild gezeichnet.
  s.add.text(0, 0, 'weg', stil).destroy(); const rt = s.make.renderTexture({ x: 0, y: 0, width: 80, height: 40 }, false); const inRt = s.add.text(4, 4, 'XXXX', stil).setTintFill(0xffffff); rt.draw(inRt).render?.(); inRt.destroy();
  out.rt = (() => { const px = new Uint8Array(80 * 40 * 4); const gl = g.renderer.gl; const ziel = rt.texture.renderTarget ?? rt.texture.camera?.renderTarget; if (!ziel?.framebuffer) return -1; gl.bindFramebuffer(gl.FRAMEBUFFER, ziel.framebuffer.webGLFramebuffer); gl.readPixels(0, 0, 80, 40, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); let voll = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 200) voll++; return voll; })(); rt.destroy();
  cam.setRotation(alt[3]).setZoom(alt[2]).setScroll(alt[0], alt[1]);
  alles.setPosition(-30, 18).setAngle(3).setScale(0.9); out.gruppe = gleich(); alles.setPosition(0, 0).setAngle(0).setScale(1);
  // Von draußen hereingeholt: sofort zu sehen.
  const farbe = (d, px, py) => { const k = window.__hidpi.factor(); const w = Math.round(g.canvas.width * k); const i = (Math.round(py * k) * w + Math.round(px * k)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const o = draussen[4].setTintFill(0xff00ff); alles.bringToTop(o); male(false); o.setPosition(200, 200); out.herein = farbe(male(false), 200, 200); o.setPosition(-4000, 0); out.hinaus = farbe(male(false), 200, 200);
  // ---------- 3. Takt ----------
  const takt = (hz) => { const st = window.__takt.stat; let bilder = 0; const f = () => { bilder++; }; g.events.on('postrender', f); let z = performance.now() + 1e4 + hz * 1e4; const aus = st.ausgelassen; for (let i = 0; i < hz; i++) { z += 1000 / hz + (i % 2 ? 0.3 : -0.3); g.loop.step(z); } g.events.off('postrender', f); return { bilder, ausgelassen: st.ausgelassen - aus }; };
  alles.destroy(); s.textures.remove('zeichnen_probe');
  out.takt = { an: window.__takt.stat.an, hz60: takt(60), hz90: takt(90), hz100: takt(100), hz120: takt(120), hz144: takt(144) };
  // Ein Wechsel der Schärfe leert die Zeichenfläche: Gleich das nächste Bild (8 ms danach) muss kommen, sonst wäre der Bildschirm kurz schwarz.
  { let bilder = 0; const f = () => { bilder++; }; const k = window.__hidpi.factor(); let z = performance.now() + 5e6; g.loop.step(z); g.events.on('postrender', f); for (const neu of [k === 1 ? 1.25 : 1, k]) { window.__hidpi.set(neu); g.loop.step(z += 8.3); } g.events.off('postrender', f); out.takt.nachWechsel = bilder; }
  g.loop.wake();
  return out;
});
for (const k of ['gerade', 'verschoben', 'gross', 'gedreht', 'gruppe', 'gewandert', 'gewachsen', 'blass', 'text', 'mitNeuem']) check(r[k].farben > 20 && r[k].soft < r[k].punkte * 0.0006 && r[k].hard < 20, `Alle Lagen, Blick ${k}: gleiches Bild auf beiden Wegen`, r[k]);
check(r.kopiert >= 4, 'Ein stillstehendes Graphics wird am Stück kopiert', String(r.kopiert));
check(r.geladen === 1, 'Ein dreimal geänderter Text geht einmal in die Grafikkarte', String(r.geladen));
check(r.neuerText.gemalt === 1 && r.neuerText.geladen === 0 && r.neuerText.danach === 1 && r.neuerText.breit, 'Ein neuer Text wird einmal gemalt, einmal hochgeladen und hat gleich seine Maße', r.neuerText);
check(r.rt > 60, 'Ein frischer Text, gleich in ein anderes Bild gezeichnet, ist dort zu sehen', String(r.rt));
check(r.gerade.weg >= 5, 'Was ganz neben dem Bildschirm liegt, wird nicht gezeichnet', String(r.gerade.weg));
check(String(r.herein) === '255,0,255' && String(r.hinaus) !== '255,0,255', 'Hereingeholt ist es sofort zu sehen, hinausgeschoben sofort weg', { herein: r.herein, hinaus: r.hinaus });
const T = r.takt;
check(T.an === handy, handy ? 'Am Handy ist der Takt an' : 'Am Rechner bleibt der Takt frei', String(T.an));
check(T.hz60.bilder === 60 && T.hz90.bilder === 90 && T.hz100.bilder === 100, 'Bei 60, 90 und 100 Hz wird jedes Bild gezeichnet', T);
check(handy ? Math.abs(T.hz120.bilder - 60) <= 1 && Math.abs(T.hz144.bilder - 72) <= 1 : T.hz120.bilder === 120 && T.hz144.bilder === 144, handy ? 'Bei 120 und 144 Hz wird jedes zweite Bild gezeichnet' : 'Am Rechner wird auch bei 120 und 144 Hz jedes Bild gezeichnet', T);
check(T.nachWechsel === 2, 'Nach einem Wechsel der Schärfe wird das nächste Bild immer gezeichnet', T);

// ---------- 4. Messung ----------
await p.waitForTimeout(2500);
const m = await p.evaluate(() => [...window.__takt.orte].map(([k, o]) => ({ ort: k, ...o })));
check(m.length > 0 && m.every((o) => o.ort && o.sek > 0 && o.fps > 0 && o.rechnen > 0 && o.min <= o.fps / o.sek + 0.01), 'Die Messung kennt den Ort und die Bilder je Sekunde', m);
const zeile = await p.evaluate(() => window.__hidpi.regler && { grenze: window.__hidpi.regler.grenze, fest: window.__hidpi.regler.fest });
check(zeile && zeile.grenze >= 1, 'Die Schärfe hat eine Obergrenze für dieses Gerät', zeile);
await b.close();
console.log('errors', errs);
console.log(fails.length || errs.length ? `FEHLER: ${fails.join(' · ')}` : 'ALLES OK');
