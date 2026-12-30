// Ein Ding, ein Name (seit 0.99.53). Sucht in allen Texten des Spiels nach Wörtern, die es nicht mehr geben soll, und nach Pfeilen und
// Gedankenstrichen. Gelesen werden nur Zeichenketten, keine Kommentare und keine Namen im Code.
//   schutz    Ladenschutz, Shop guard: nicht Wachschutz, Viertelschutz oder nur „Schutz“
//   geld      Ladentaler, shop coins: nicht Milchtaler
//   kasse     Stadtkasse, Town funds, Caja de la ciudad
//   bauhof    Bauhof, Builder’s yard, Almacén de obras
//   team      Durchsatz ist ein Fachwort
//   zeichen   keine Pfeile, keine Gedankenstriche (auf Russisch gehört der Strich zur Rechtschreibung, siehe `striche-ru`)
//   striche-ru  nur auf Wunsch: jeder Gedankenstrich im Russischen, für neue Texte
// Auf Russisch bleibt jede Datei bei dem Wort für die Kasse, das sie schon hat. Falsch ist nur, wenn eine Datei beide Wörter mischt.
//   node tests/wortliste.mjs [bereiche mit Komma, auch als BEREICH=…]     Endet mit „ALLES OK“.
// Ohne die Quelltexte (auf GitHub) liest die Prüfung das fertige Spiel. Dort gibt es keine Dateien mehr, also auch keine Mischung und keine Zeichen.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const QUELLE = path.join(HIER, '..', 'src');
/** Hier liegen Rechenstücke, die das Spiel benutzt. Man erkennt sie an ihrer Beschreibung `….d.mts`, alles andere dort ist Werkzeug. */
const BAUSTEINE = path.join(HIER, '..', 'bausteine');
const KYRILLISCH = /[а-яё]/i;

const WORTE = [
  { b: 'schutz', re: /Wachschutz|Viertelschutz/, statt: 'Ladenschutz' },
  // „Zum Schutz deines Fortschritts“ meint etwas anderes.
  { b: 'schutz', re: /(?<!Zum )(?<![\p{L}-])Schutz(?![\p{L}])/u, statt: 'Ladenschutz' },
  { b: 'schutz', re: /Watch duty|District patrol|Guarded shifts?/i, statt: 'Shop guard' },
  { b: 'schutz', re: /Vigilancia de barrio|Turnos? protegidos?/i, statt: 'Protección de tienda' },
  { b: 'schutz', re: /Охран\S* квартала/i, statt: 'Защита магазина' },
  { b: 'geld', re: /Milchtaler/, statt: 'Ladentaler' },
  { b: 'geld', re: /milk coins?/i, statt: 'shop coins' },
  { b: 'geld', re: /Fehlbetrag|shortfall/i, statt: 'Fehlende Taler' },
  { b: 'kasse', re: /City funds|town treasury/i, statt: 'Town funds' },
  { b: 'kasse', re: /Caja municipal/i, statt: 'Caja de la ciudad' },
  // Der Kassenwart („Казначей“) ist ein Erfolg und bleibt.
  { b: 'kasse', re: /казн(?!аче)\S*/i, statt: 'городская касса', gemischt: /городск\S* касс/i },
  // „High above the yard“ ist der Hof des Milchwerks. Ohne ein Wort davor oder danach ist es ein Name im Code.
  { b: 'bauhof', re: /(?<=[a-z] )(?<![Bb]uilder[’']s )(?<!High above the )yard\b|(?<![\w.])Yard(?= [a-z])/, statt: 'builder’s yard' },
  // Mehrzahl und „primer taller“ meinen die Betriebe.
  { b: 'bauhof', re: /\b(?:el|al|del) taller\b/i, statt: 'almacén de obras' },
  { b: 'bauhof', re: /стройбаз\S*/i, statt: 'стройдвор' },
  { b: 'team', re: /Durchsatz/, statt: 'ein einfaches Wort, was es bringt' },
  { b: 'zeichen', re: /[\u2190-\u21ff\u27f0-\u27ff\u2900-\u297f]/, statt: 'ein Wort oder ein kleines Bild', nurQuelle: true },
  // Auch ein Strich, der allein zwischen zwei Werten steht. Im Atelier heißt ein einzelner Strich „ohne Deko“, das ist ein Zeichen.
  { b: 'zeichen', re: /[\u2013\u2014]/, statt: 'ein Punkt, ein Komma oder „bis“', nurQuelle: true, ausser: KYRILLISCH, frei: (f, t) => f === path.join('scenes', 'atelier.ts') && t === '\u2013' },
  { b: 'striche-ru', re: /[\u2013\u2014]/, statt: 'zwei kurze Sätze', nurQuelle: true, nur: KYRILLISCH, wunsch: true },
];
const ALLE = [...new Set(WORTE.map((w) => w.b))];
const gewaehlt = process.argv[2] || process.env.BEREICH || '';
const bereiche = gewaehlt && gewaehlt !== 'alle' ? gewaehlt.split(',').map((b) => b.trim()) : ALLE.filter((b) => !WORTE.some((w) => w.b === b && w.wunsch));
for (const b of bereiche) if (!ALLE.includes(b)) throw Error(`Bereich „${b}“ gibt es nicht: ${ALLE.join(', ')}`);

/** Alle Zeichenketten: [Datei, Zeile, Text]. */
async function ausQuelle() {
  const { parseAst } = await import('rolldown/parseAst');
  const out = [];
  const datei = (f, name = path.relative(QUELLE, f)) => {
    const text = readFileSync(f, 'utf8');
    const enden = [...text.matchAll(/\n/g)].map((m) => m.index);
    const zeile = (i) => { let [a, b] = [0, enden.length]; while (a < b) { const m = (a + b) >> 1; if (enden[m] < i) a = m + 1; else b = m; } return a + 1; };
    const geh = (n) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach(geh);
      if (n.type === 'Literal' && typeof n.value === 'string') out.push([name, zeile(n.start), n.value]);
      else if (n.type === 'TemplateElement') out.push([name, zeile(n.start), n.value.cooked ?? n.value.raw]);
      for (const k in n) geh(n[k]);
    };
    geh(parseAst(text, { lang: 'ts' }).body);
  };
  const ordner = (d) => { for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(d, e.name); if (e.isDirectory()) ordner(p); else if (e.name.endsWith('.ts')) datei(p); } };
  ordner(QUELLE);
  if (existsSync(BAUSTEINE)) for (const e of readdirSync(BAUSTEINE).sort()) if (existsSync(path.join(BAUSTEINE, e.replace(/\.mjs$/, '.d.mts'))) && e.endsWith('.mjs')) datei(path.join(BAUSTEINE, e), `bausteine/${e}`);
  return out;
}
/** Das fertige Spiel, in Stücke um jeden Treffer geschnitten. */
function ausSpiel() {
  const text = readFileSync(path.join(HIER, '..', 'dist-single', 'index.html'), 'utf8');
  const out = [];
  for (const w of WORTE) {
    if (w.nurQuelle || w.gemischt) continue;
    for (const m of text.matchAll(new RegExp(w.re.source, w.re.flags + 'g'))) {
      // Bis zum nächsten Anführungszeichen, höchstens 60 Zeichen je Seite.
      const vor = text.slice(Math.max(0, m.index - 60), m.index).split(/["`\n]/).pop();
      const nach = text.slice(m.index, m.index + 60).split(/["`\n]/)[0];
      out.push(['Spiel', m.index, vor + nach]);
    }
  }
  return out;
}

const mitQuelle = existsSync(QUELLE);
const texte = mitQuelle ? await ausQuelle() : ausSpiel();
if (mitQuelle && texte.length < 5000) throw Error(`Nur ${texte.length} Texte gefunden, da stimmt etwas nicht`);
const jeDatei = new Map();
for (const [f, , t] of texte) jeDatei.set(f, (jeDatei.get(f) ?? '') + '\n' + t);
const funde = new Map();
for (const w of WORTE) {
  if (!bereiche.includes(w.b) || (w.nurQuelle && !mitQuelle)) continue;
  for (const [f, z, t] of texte) {
    if (w.ausser?.test(t) || w.frei?.(f, t) || (w.nur && !w.nur.test(t))) continue;
    if (w.gemischt && !w.gemischt.test(jeDatei.get(f))) continue;
    const m = t.match(w.re);
    if (!m) continue;
    const key = `${f}:${z}|${t}|${w.b}`;
    if (funde.has(key)) continue;
    const ab = Math.max(0, m.index - 40);
    const satz = (ab ? '…' : '') + t.slice(ab, ab + 90).replace(/\s+/g, ' ') + (t.length > ab + 90 ? '…' : '');
    funde.set(key, { b: w.b, zeile: `FEHLER ${w.b} ${f}:${z}: „${m[0].trim() || m[0]}“ in „${satz}“. Besser: ${w.statt}` });
  }
}
for (const b of bereiche) for (const x of funde.values()) if (x.b === b) console.log(x.zeile);
console.log(`\n${texte.length} ${mitQuelle ? 'Texte aus ' + jeDatei.size + ' Dateien' : 'Stellen im fertigen Spiel'}`);
for (const b of bereiche) console.log(`${b}: ${[...funde.values()].filter((x) => x.b === b).length}`);
console.log(funde.size ? `${funde.size} Stellen mit falschem Wort oder Zeichen` : 'ALLES OK');
process.exit(funde.size ? 1 : 0);
