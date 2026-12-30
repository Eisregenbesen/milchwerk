// Macht aus der veröffentlichten Webseite (docs/index.html) wieder die reine Spieldatei für die Tests: Der Kopf der Web-App
// (Beschreibung, Manifest, Offline-Speicher, siehe web/kopf.html) kommt heraus.   node spiel-aus-docs.mjs <docs/index.html> <ziel>
import fs from 'node:fs';
import path from 'node:path';
const [von, nach] = process.argv.slice(2);
const html = fs.readFileSync(von, 'utf8');
const ohne = html.replace(/(<\/title>)\n<meta name="description"[\s\S]*?<\/script>/, '$1');
if (ohne === html) { console.error('Kopf der Web-App nicht gefunden, bitte web/kopf.html prüfen.'); process.exit(1); }
// Die Pakete (Stadtkarte, 3D-Look, Musik) liegen als eigene Dateien neben der Seite. Für die Tests kommen sie wieder in die Seite hinein.
const ganz = ohne.replace(/(<script id="(?:karte3d|stil3d|musik-\w+)-paket" type="text\/plain") data-src="([^"?]+)[^"]*">/g, (_, tag, datei) => `${tag}>${fs.readFileSync(path.join(path.dirname(von), datei)).toString('base64')}`);
fs.mkdirSync(path.dirname(nach), { recursive: true }); fs.writeFileSync(nach, ganz);
