// Werkschicht (seit 0.99.54): Wie oft schaffen drei Testspieler eine Lieferung im echten Laden? Der Testspieler (`testspieler.js`, Zweig
// `werkStep`) spielt wie der Rechen-Spieler aus `tests/werkschicht.ts`, aber mit den Griffen des Ladens: langsam 1,5 s, mittel 0,85 s,
// flink 0,45 s je Griff, mit Schwanken und Denkpausen. Die Uhr läuft in festen Schritten von 0,05 Sekunden.
//   node tests/werkbilanz.mjs [port|land]      LAEUFE=6 (je Stadt, Stufe und Spieler), STUFEN=1,3,5, STAEDTE=alle, SPIELER=1.5,0.85,0.45
// Am Ende steht die Tabelle gegen die Zielwerte aus dem Plan (Abschnitt 3.3) und gegen die Messung des Rechen-Spielers. Endet mit „ALLES OK“.
import { fileURLToPath } from 'node:url';
import { oeffne } from './_orte.mjs';

const form = process.argv[2] || 'port';
const LAEUFE = Number(process.env.LAEUFE || 6);
const STUFEN = (process.env.STUFEN || '1,3,5').split(',').map(Number);
const SPIELER = (process.env.SPIELER || '1.5,0.85,0.45').split(',').map(Number);
const NAME = { 1.5: 'langsam 1,5 s', 0.85: 'mittel 0,85 s', 0.45: 'flink 0,45 s' };
let bad = 0;
const check = (ok, was, mehr = '') => { console.log(`${ok ? 'ok    ' : 'FEHLER'} ${was}${ok ? '' : ' ' + JSON.stringify(mehr)}`); if (!ok) bad++; };

const h = await oeffne(form);
await h.starte('bahnhof', 'de');
await h.p.addScriptTag({ path: fileURLToPath(new URL('testspieler.js', import.meta.url)) });
await h.bis(() => Object.getPrototypeOf(__game.scene.getScene('Game')).__botHooked, null, 'der Testspieler hängt am Laden');
const alle = await h.g(() => __werk.STAEDTE.map((s) => s.id));
const STAEDTE = process.env.STAEDTE ? process.env.STAEDTE.split(',') : alle;

/** Eine Lieferung von der Starttafel bis zum Ergebnis im Versand. */
const lauf = async (stadt, stufe, griff, nr) => {
  await h.g(({ stadt, stufe, griff, nr }) => {
    __werk.schalteWerk(true);
    __mess.wuerfel(`bilanz-${stadt}-${stufe}-${griff}-`);
    const s = __save();
    Object.assign(s.werk, __werk.freshWerk(), { gesehen: true, n: 5, lauf: 10 + nr });
    for (const st of __werk.STAEDTE) s.werk.siegel[st.id] = 5;
    s.werk.siegel[stadt] = (stufe - 1) * 5;
    s.stadt = 5e6;
    let samen = 7;
    for (const c of `${stadt}|${stufe}|${griff}|${nr}`) samen = (Math.imul(samen, 31) + c.charCodeAt(0)) >>> 0;
    Object.assign(window.__botCfg, { on: true, alltag: true, takt: samen, zug: griff, kasse: griff, drag: griff, serve: griff });
    window.__botStats.acts = {};
    window.__botErr = '';
    __mess.nach('Werk', {});
    __mess.szene().liefern(stadt);
    __mess.schritt(4);
    const b = __mess.szene().children.getByName('schicht-starten');
    b.emit('pointerdown'); b.emit('pointerup');
  }, { stadt, stufe, griff, nr });
  let r = null;
  for (let i = 0; i < 12 && !r; i++) {
    r = await h.g(() => {
      for (let k = 0; k < 20; k++) {
        __mess.schritt(10);
        const s = __mess.szene();
        if (s.scene.key === 'Werk') return { ...s.d.result, griffe: Object.values(window.__botStats.acts).reduce((a, b) => a + b, 0), fehler: window.__botErr };
      }
      return null;
    });
  }
  return r;
};

const Q = new Map();
const zaehl = (key, r) => {
  const q = Q.get(key) ?? { n: 0, erfuellt: 0, glanz: 0, geplatzt: 0, griffe: 0 };
  Q.set(key, q);
  q.n++;
  q.griffe += r.griffe;
  const st = r.abrechnung.sterne;
  if (st >= 2) q.erfuellt++;
  if (st >= 3) q.glanz++;
  if (st <= 0) q.geplatzt++;
};
let n = 0;
const anfang = Date.now();
for (const griff of SPIELER) for (const stufe of STUFEN) for (const stadt of STAEDTE) for (let nr = 0; nr < LAEUFE; nr++) {
  const r = await lauf(stadt, stufe, griff, nr);
  if (!r?.abrechnung || r.fehler) { check(false, `${stadt} Stufe ${stufe}, ${NAME[griff] ?? griff}, Lauf ${nr}: Die Schicht endet im Versand`, r?.fehler ?? 'kein Ergebnis'); continue; }
  if (r.stufe !== stufe || r.stadt !== stadt || !r.abrechnung.gebucht) check(false, `${stadt} Stufe ${stufe}: richtige Lieferung abgerechnet`, [r.stadt, r.stufe, r.abrechnung.gebucht]);
  zaehl(`${griff}|${stufe}`, r);
  zaehl(`${griff}|${stufe}|${stadt}`, r);
  n++;
}
console.log(`\n${n} Lieferungen gespielt in ${Math.round((Date.now() - anfang) / 1000)} s (${form}).`);
check(!h.fehler.length, 'kein Fehler in der Seite', h.fehler.slice(0, 5));

const pz = (a, b) => `${Math.round((100 * a) / Math.max(1, b))} %`.padStart(5);
// Zielwerte aus dem Plan (3.3) und die Messung des Rechen-Spielers aus bericht/werkregeln.md (erfüllt, Stufe 1 bis 5).
const ZIEL = { 1.5: { 1: '≥ 80', 3: '20–40', 5: '< 10' }, 0.85: { 1: '≥ 95', 3: '60–80', 5: '20–40' }, 0.45: { 1: '100', 3: '≥ 90', 5: '60–80' } };
const RECHNER = { 1.5: [95, 77, 29, 9, 3], 0.85: [99, 98, 74, 59, 23], 0.45: [100, 100, 100, 99, 76] };
console.log('\nSpieler         Stufe  erfüllt  Glanz  geplatzt  Griffe   Ziel 3.3   Rechen-Spieler');
for (const griff of SPIELER) for (const stufe of STUFEN) {
  const q = Q.get(`${griff}|${stufe}`);
  if (!q) continue;
  console.log(`${(NAME[griff] ?? String(griff)).padEnd(15)} ${String(stufe).padEnd(5)} ${pz(q.erfuellt, q.n)}    ${pz(q.glanz, q.n)}  ${pz(q.geplatzt, q.n)}     ${(q.griffe / q.n).toFixed(0).padStart(4)}     ${(ZIEL[griff]?.[stufe] ?? '').padEnd(9)}  ${RECHNER[griff]?.[stufe - 1] ?? ''} %   (${q.n} Läufe)`);
}
console.log(`\nErfüllt je Stadt, Stufe ${STUFEN.join(', ')} (je ${LAEUFE} Läufe):`);
for (const stadt of STAEDTE) {
  console.log(`      ${stadt.padEnd(12)} ${SPIELER.map((g) => STUFEN.map((st) => { const q = Q.get(`${g}|${st}|${stadt}`); return q ? pz(q.erfuellt, q.n) : '    –'; }).join(' ')).join('  |  ')}`);
}
console.log('');
// Geprüft wird grob: Mit 42 Läufen je Feld schwankt ein Wert um rund 15 Punkte. Nur was klar daneben liegt, ist ein Fehler.
const erf = (g, st) => { const q = Q.get(`${g}|${st}`); return q && q.n >= 20 ? (100 * q.erfuellt) / q.n : null; };
const grenze = (g, st, von, bis, was) => { const x = erf(g, st); if (x !== null) check(x >= von && x <= bis, `${NAME[g]}, Stufe ${st}: ${was} (geprüft ${von} bis ${bis})`, Math.round(x)); };
grenze(1.5, 1, 65, 100, 'Ziel mindestens 80 % erfüllt');
grenze(1.5, 3, 5, 55, 'Ziel 20 bis 40 %');
grenze(1.5, 5, 0, 20, 'Ziel unter 10 %');
grenze(0.85, 1, 85, 100, 'Ziel mindestens 95 %');
grenze(0.85, 3, 45, 92, 'Ziel 60 bis 80 %');
grenze(0.85, 5, 8, 55, 'Ziel 20 bis 40 %');
grenze(0.45, 1, 92, 100, 'Ziel 100 %');
grenze(0.45, 3, 78, 100, 'Ziel mindestens 90 %');
grenze(0.45, 5, 45, 92, 'Ziel 60 bis 80 %');
await h.zu();
console.log(bad ? `${bad} FEHLER` : 'ALLES OK');
process.exit(bad ? 1 : 0);
