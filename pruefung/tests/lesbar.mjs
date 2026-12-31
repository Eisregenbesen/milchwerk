// Lesbare Schrift (seit 0.99.53). Geht durch Laden, Abend, Milchwache, Bauhof, Karte und Einstellungen und misst jede Schrift, die
// dort zu sehen ist: Schriftgröße mal Verkleinerung mal Zoom.
//   hochkant  mindestens 11 CSS-Pixel bei 390 × 844, das sind 20,3 Spielpunkte. Die Ausnahmen unten dürfen bis 10.
//   quer      mindestens 16 Spielpunkte.
// Was sich schieben oder blättern lässt (Bauliste, Bauleiste, Projekte am Brett), misst die Prüfung bis zum Ende.
// Zeichen ohne Buchstabe, Ziffer oder Prozent (Pfeile, Haken, Sterne) sind Zier und zählen nicht. Liegt eine Tafel über allem, zählt nur die Tafel.
// Endet ein Wort mit „…“, weil es nicht hinpasst, ist das auch ein Fehler (seit 0.99.54). Alle Fälle im Laden einzeln: abgeschnitten.mjs.
// Jede zu kleine Schrift bekommt eine Zeile mit Ort, Text, Größe und Platz im Bild. Steht dasselbe gleich groß an mehreren Orten, zählt es einmal.
//   node tests/lesbar.mjs <port|gross|kurz|land> <de|en|es|ru|alle> [bereiche]
//   Bereiche mit Komma, auch als BEREICH=…: laden, abend, wache, bauhof, karte, einstellungen oder ein Ort wie laden/kontrolle.
//   „gross“ ist hochkant mit „Große Schrift“, „kurz“ ein Handy mit 360 × 640.
//   BILDER=<ordner> legt von jedem Ort ein Bild ab. Endet mit „ALLES OK“.
import { FORMEN, K, ORTE, gewaehlt, gibtEs, oeffne, werte } from './_orte.mjs';

const { form, sprachen, bereiche } = werte();
const NOETIG = FORMEN[form].hoch ? 11 / K : 16;
/** Bis hierhin dürfen die Ausnahmen, nur hochkant und nur in diesen Sprachen: Dort passt das Wort sonst nicht in die Zeile. */
const AUSNAHME = 10 / K;
const AUSNAHMEN = [
  { rolle: 'brett-reiter', sprachen: ['ru'] },
];
const grenze = (t, lang) => (FORMEN[form].hoch && AUSNAHMEN.some((a) => a.rolle === t.rolle && a.sprachen.includes(lang)) ? AUSNAHME : NOETIG);
const zahl = (n) => n.toFixed(1).replace('.', ',');

gibtEs(ORTE, bereiche);
const orte = gewaehlt(ORTE, bereiche);
const h = await oeffne(form);
const kaputt = [];
const bilanz = [];
let gesamt = 0;
for (const lang of sprachen) {
  // Gleiche Stände nacheinander: So lädt die Seite je Sprache nur dreimal. Berichtet wird in der Reihenfolge des Spiels.
  const messung = new Map();
  for (const stand of [...new Set(orte.map((o) => o.stand))]) {
    await h.starte(stand, lang);
    for (const o of orte.filter((x) => x.stand === stand)) {
      h.ort(`${o.id} ${lang}`);
      try {
        await o.auf(h);
        if (!(await h.ruhe())) kaputt.push(`${o.id} ${lang}: wird nicht ruhig`);
        const texte = [];
        for await (const n of h.ansichten(o)) {
          texte.push(...await h.schriften());
          await h.foto(`${form}_${lang}_${o.id}${n > 1 ? '_' + n : ''}`);
        }
        if (o.da && !(await h.g(o.da))) kaputt.push(`${o.id} ${lang}: die Tafel ist nicht da`);
        for (const t of new Set(texte.map((x) => x.text.replace(/\d+/g, '0')).filter((x) => /[^\s…]…/.test(x)))) kaputt.push(`${o.id} ${lang}: abgeschnitten „${t}“`);
        if (texte.length < (o.mindest ?? 4)) kaputt.push(`${o.id} ${lang}: nur ${texte.length} Schriften`);
        messung.set(o.id, texte);
      } catch (e) {
        kaputt.push(`${o.id} ${lang}: ${e.message.split('\n')[0]}`);
      }
    }
  }
  const klein = new Map();
  const alle = new Map();
  for (const o of orte) for (const t of messung.get(o.id) ?? []) {
    const bereich = o.id.split('/')[0];
    const key = `${bereich}|${t.text.replace(/\d+/g, '0')}|${Math.round(t.punkte)}`;
    alle.set(key, 1);
    if (t.punkte >= grenze(t, lang) - 0.05) continue;
    const da = klein.get(key);
    if (!da) klein.set(key, { ...t, bereich, wo: o.id, orte: [o.id], noetig: grenze(t, lang) });
    else {
      if (!da.orte.includes(o.id)) da.orte.push(o.id);
      if (t.punkte < da.punkte) Object.assign(da, { punkte: t.punkte, x: t.x, y: t.y, text: t.text, wo: o.id });
    }
  }
  for (const t of klein.values()) {
    const auch = t.orte.filter((o) => o !== t.wo).map((o) => o.split('/')[1]);
    console.log(`FEHLER ${lang} ${t.wo}: „${t.text.slice(0, 80)}“ ${zahl(t.punkte * K)} px (${zahl(t.punkte)} von ${zahl(t.noetig)} Punkten) bei ${t.x},${t.y}${auch.length ? '. Auch in ' + auch.join(', ') : ''}`);
  }
  gesamt += klein.size;
  for (const b of new Set(orte.map((o) => o.id.split('/')[0]))) {
    const n = [...klein.values()].filter((t) => t.bereich === b);
    const von = [...alle.keys()].filter((k) => k.startsWith(b + '|')).length;
    bilanz.push(`${lang} ${b}: ${n.length} von ${von} Schriften zu klein${n.length ? `, die kleinste ${zahl(Math.min(...n.map((t) => t.punkte)) * K)} px` : ''}`);
  }
}
await h.zu();
console.log(`\n${form}, mindestens ${zahl(NOETIG)} Spielpunkte (${zahl(NOETIG * K)} px bei 390 breit), ${orte.length} Orte`);
bilanz.forEach((z) => console.log(z));
for (const k of kaputt) console.log('NOT FOUND ' + k);
console.log('errors ' + JSON.stringify([...new Set(h.fehler)]));
const gut = !gesamt && !kaputt.length && !h.fehler.length;
console.log(gut ? 'ALLES OK' : `${gesamt} zu kleine Schriften`);
process.exit(gut ? 0 : 1);
