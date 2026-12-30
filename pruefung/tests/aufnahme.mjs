// Das Abspielen der langen Musikstücke (`src/aufnahme.ts`): keine Nähte, keine Aussetzer, keine Knackser.
// node tests/aufnahme.mjs     Endet mit „ALLES OK“.
// 1. Ein Stück mit bekanntem Inhalt (Rauschen aus vielen Tönen): Was der Spieler ausgibt, stimmt Wert für Wert mit dem Stück überein, über
//    alle Teile und über die Schleife hinaus, auch wenn es mitten in einem Teil beginnt. Kurz vor dem Ende eines Teils beginnt es mit
//    dem nächsten, sonst wäre der nicht rechtzeitig entpackt.
// 2. Die echten Musikpakete: Jeder Teil lässt sich entpacken, und wo zwei Teile sich überlappen (auch vom letzten zum ersten), steht
//    dieselbe Musik an derselben Stelle. Sonst hörte man alle 16 Sekunden eine Naht.
// 3. Das Spiel steht im ungünstigsten Augenblick vier Sekunden still: Die Musik ist so weit im Voraus geplant, dass sie nicht aussetzt.
//    Genau das hat bei den live berechneten Liedern (bis 0.99.52) geknackt.
// 4. Am Lautstärkeregler ziehen: Die Lautstärke gleitet, statt zu springen (jeder Sprung knackt).
// 5. Das Musikpaket fehlt oder ist kaputt: Das Spiel läuft ohne Musik weiter, die kurzen Melodien gehen trotzdem.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const seite = async (vorher) => {
  const p = await (await b.newContext({ viewport: { width: 390, height: 812 } })).newPage();
  p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', String(e)); });
  if (vorher) await p.addInitScript(vorher);
  await p.goto(URL0);
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu'), null, { timeout: 90000 });
  return p;
};
const p = await seite();
const now = () => p.evaluate(() => window.__music.music.now());

// ---------- 3. Stillstand (zuerst, solange die Seite frisch ist) ----------
await p.keyboard.press('q');
await p.waitForFunction(() => window.__music.music.now().song, null, { timeout: 20000 });
const plan = await p.evaluate(async () => {
  const m = window.__music.music, warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  // Der ungünstigste Augenblick: kurz bevor der nächste Teil geplant wird. Einmal bis hinter die Planung zusehen, dann auf den nächsten warten.
  let kleinste = Infinity;
  for (let vor = m.now().voraus, bis = performance.now() + 25000; performance.now() < bis;) {
    await warte(20);
    const v = m.now().voraus;
    if (v > vor + 1) break;
    kleinste = Math.min(kleinste, vor = v);
  }
  for (const bis = performance.now() + 25000; performance.now() < bis && m.now().voraus > kleinste + 0.15;) await warte(20);
  const vorher = m.now();
  for (const t = performance.now(); performance.now() - t < 4000;) { /* nichts geht mehr */ }
  const direkt = m.now();
  await warte(1500);
  return { kleinste, vorher, direkt, danach: m.now() };
});
check(plan.kleinste > 5.5, 'die Musik ist immer mindestens fünfeinhalb Sekunden im Voraus geplant', plan.kleinste.toFixed(2));
check(plan.direkt.voraus > 1, 'vier Sekunden Stillstand: danach ist noch Musik da', plan.direkt.voraus.toFixed(2));
const lief = plan.danach.stelle - plan.vorher.stelle;
check(plan.danach.voraus > 6 && lief > 5 && lief < 7, 'und sie läuft weiter, ohne zu springen', { lief: +lief.toFixed(2), voraus: +plan.danach.voraus.toFixed(1) });

// ---------- 4. Regler ----------
const regler = await p.evaluate(async () => {
  const { music, applyVolume } = window.__music, s = window.__save(), warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  s.music = 0.9; applyVolume();
  await warte(500);
  const oben = music.now().pegel;
  s.music = 0.1; applyVolume();
  const direkt = music.now().pegel;
  await warte(500);
  return { oben, direkt, unten: music.now().pegel };
});
check(regler.oben > regler.unten * 3 && regler.direkt > regler.unten + (regler.oben - regler.unten) * 0.5, 'die Lautstärke gleitet zum neuen Wert, statt zu springen', regler);

// ---------- 1. Bekannter Inhalt ----------
await p.evaluate(() => { window.__game.loop.sleep(); window.__save().music = 0; });
const genau = (ab) => p.evaluate(async (ab) => {
  const RATE = 24000, STUECK = 5, N = 4, VOR = 0.1, L = STUECK * N, PEGEL = 0.6;
  // 40 Töne, die nach L Sekunden genau aufgehen: Das Stück schließt ohne Naht an sich selbst an, und jede Verschiebung fällt auf.
  const toene = Array.from({ length: 40 }, (_, i) => [Math.round(60 * 1.13 ** i * L) / L, (i * 2.399) % 6.283]);
  const x = (t) => { let s = 0; for (const [f, ph] of toene) s += Math.sin(6.283185307179586 * f * t + ph); return s / 40; };
  const wav = (nr) => {
    const n = Math.round((STUECK + 2 * VOR) * RATE), d = new DataView(new ArrayBuffer(44 + n * 2));
    const txt = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
    txt(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); txt(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); txt(36, 'data'); d.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.round(x(nr * STUECK - VOR + i / RATE) * 32767), true);
    return new Uint8Array(d.buffer);
  };
  const paket = { art: 'gemuetlich', laenge: L, vor: VOR, pegel: PEGEL, teile: Array.from({ length: N }, (_, i) => wav(i)) };
  const r = await window.__renderMusic('gemuetlich', L + 9, { ab, rate: RATE, pcm: true, pakete: { gemuetlich: paket } });
  const roh = Uint8Array.from(atob(r.pcm), (c) => c.charCodeAt(0)), y = new Int16Array(roh.buffer);
  // Ab 1,5 Sekunden ist fertig eingeblendet. Die Musik beginnt 0,05 Sekunden nach dem Start.
  const von = STUECK - ab % STUECK < 1.5 ? Math.ceil(ab / STUECK) * STUECK : ab;
  let groesste = 0, wo = 0, kraft = 0;
  for (let i = Math.round(1.5 * RATE); i < y.length; i++) {
    const t = i / RATE, soll = x(t - r.log[0][0] + von) * PEGEL * 0.5, a = Math.abs(y[i] / 32767 - soll);
    kraft = Math.max(kraft, Math.abs(soll));
    if (a > groesste) { groesste = a; wo = t; }
  }
  return { groesste, wo, kraft, log: r.log };
}, ab);
for (const ab of [0, 7.25, 18.4, 19.5]) {
  const g = await genau(ab);
  check(g.groesste < g.kraft * 0.001, `ab ${ab} s: Die Ausgabe ist genau das Stück, über alle Nähte und die Schleife`, { abweichung: g.groesste.toExponential(1), bei: +g.wo.toFixed(3), lautstaerke: +g.kraft.toFixed(3) });
  check(g.log.slice(1).every(([t, nr], i) => nr === (g.log[i][1] + 1) % 4 && (i === 0 || Math.abs(t - g.log[i][0] - 5) < 1e-6)), `ab ${ab} s: alle Teile der Reihe nach`, g.log);
}

// ---------- 2. Die echten Pakete ----------
for (const art of await p.evaluate(() => [...window.__music.STUECKE])) {
  const n = await p.evaluate(async (art) => {
    const m = await window.__music.ladeMusik(art);
    if (!m) return null;
    const RATE = 44100, c = new OfflineAudioContext(2, RATE, RATE), stueck = m.laenge / m.teile.length;
    const breit = Math.round(2 * m.vor * RATE), naehte = [];
    let ende = null, erster = null, kurz = 0;
    const nimm = (buf, ab) => { const l = buf.getChannelData(0), r = buf.getChannelData(1 % buf.numberOfChannels), o = new Float32Array(breit); for (let i = 0; i < breit; i++) o[i] = (l[ab + i] ?? 0) + (r[ab + i] ?? 0); return o; };
    // Am Anfang und Ende eines MP3-Teils fehlt dem Kodierer der Nachbar, verglichen wird die Mitte der Überlappung (dort blendet der Spieler).
    const vergleich = (a, b) => {
      const v = Math.round(breit * 0.35), z = Math.round(breit * 0.3);
      let bestes = -2, lag = 0, null0 = 0;
      for (let d = -60; d <= 60; d++) {
        let ab = 0, aa = 0, bb = 0;
        for (let i = v; i < v + z; i++) { const x = a[i], y = b[i + d]; ab += x * y; aa += x * x; bb += y * y; }
        const k = ab / Math.sqrt(aa * bb + 1e-12);
        if (d === 0) null0 = k;
        if (k > bestes) { bestes = k; lag = d; }
      }
      return { gleich: +null0.toFixed(3), lag };
    };
    for (let i = 0; i <= m.teile.length; i++) {
      const buf = i < m.teile.length ? await c.decodeAudioData(m.teile[i].slice().buffer) : null;
      if (buf && buf.duration < stueck + 2 * m.vor - 0.001) kurz++;
      const kopf = buf ? nimm(buf, 0) : erster;
      erster ??= kopf;
      if (ende) naehte.push(vergleich(ende, kopf));
      if (buf) ende = nimm(buf, Math.round(stueck * RATE));
    }
    return { teile: m.teile.length, laenge: m.laenge, stueck, vor: m.vor, naehte, kurz, titel: m.titel, angaben: m.angaben };
  }, art);
  check(!!n, `${art}: das Paket lässt sich lesen`);
  if (!n) continue;
  check(n.kurz === 0 && n.stueck <= 20, `${art}: ${n.teile} Teile zu ${n.stueck.toFixed(1)} s, jeder vollständig`, { kurz: n.kurz });
  // Rauschige Stellen kodiert MP3 in jedem Teil etwas anders. 0,85 heißt: In den 12 ms der Blende wird es höchstens 0,4 dB leiser.
  const schlecht = n.naehte.map((x, i) => ({ nach: i, ...x })).filter((x) => Math.abs(x.lag) > 1 || x.gleich < 0.85);
  check(schlecht.length === 0, `${art}: an allen ${n.naehte.length} Nähten dieselbe Musik an derselben Stelle`, schlecht.length ? schlecht : `Übereinstimmung mindestens ${Math.min(...n.naehte.map((x) => x.gleich))}`);
}

// Beginnt ein Teil zwischen zwei Tonwerten, dämpft Chrome dessen Höhen (gemessen: 3 dB bei 12 kHz), und jeder Teil klänge etwas anders.
for (const [art, rate] of [['gemuetlich', 48000], ['techno', 44100]]) {
  const log = await p.evaluate(async ([art, rate]) => (await window.__renderMusic(art, 60, { ab: 3.3, rate })).log, [art, rate]);
  check(log.length >= 4 && log.every(([t]) => t * rate <= Math.round(t * rate) && Math.round(t * rate) - t * rate < 1e-6), `${art}: bei ${rate} Hz beginnt jeder Teil auf einem ganzen Tonwert`, log.map(([t]) => t * rate));
}

// ---------- 5. Ohne Paket ----------
for (const [was, text] of [['fehlt', ''], ['ist kaputt', 'AAAAAAAA']]) {
  // Das Paket verschwindet aus der Seite, bevor das Spiel danach sucht. Daneben liegt bei einer einzelnen Datei keins.
  const q = await seite(`const g = document.getElementById.bind(document); document.getElementById = (id) => id.startsWith('musik-') ? ${text ? `{ textContent: '${text}', dataset: {} }` : 'null'} : g(id);`);
  await q.keyboard.press('q');
  await q.waitForTimeout(1500);
  const n = await q.evaluate(() => { window.__music.music.tusch('sterne'); return window.__music.music.now(); });
  check(n.running && n.song === null && n.tusch === 'sterne', `Paket ${was}: keine Musik, die kurzen Melodien gehen`, n);
  const bild = await q.evaluate(() => window.__game.loop.frame);
  await q.waitForTimeout(500);
  check((await q.evaluate(() => window.__game.loop.frame)) > bild, `Paket ${was}: Das Spiel läuft weiter`);
  await q.context().close();
}

check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
