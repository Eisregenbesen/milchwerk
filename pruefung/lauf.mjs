// Prüfläufe von Milchwerk gleichzeitig ausführen, auswerten und merken.
//
//   node lauf.mjs feste titel            Läufe, deren Name eines der Muster enthält (Regex erlaubt: '^menue_')
//   node lauf.mjs --schnell              kleine Auswahl quer durchs Spiel (alle Regeln ohne Browser, dazu Kernläufe auf Deutsch)
//   node lauf.mjs --alles                alle Läufe aus tests/alle.sh
//   node lauf.mjs --rot                  nur, was beim letzten Mal rot war
//   node lauf.mjs --auswahl namen.txt    genau die Läufe, deren Namen in der Datei stehen (einer je Zeile)
//   node lauf.mjs --alles --teil 3/20    der dritte von zwanzig gleich langen Teilen (für mehrere Rechner)
//   node lauf.mjs --alles --liste        nur zeigen, was laufen würde, mit geschätzter Dauer
//
// Weitere Schalter: --p 3 (gleichzeitige Läufe, Standard 3), --neu (auch Läufe wiederholen, die für genau diesen Bau
// schon grün waren), --ohne-quelle (nur Läufe, die mit dem fertigen Spiel auskommen, ohne src/ und ohne dist-town).
//
// Die Liste steht nur einmal, in tests/alle.sh. Ein Lauf ist grün nach denselben Regeln wie in tests/pruefe.sh.
// Rote Läufe werden am Ende einmal einzeln wiederholt, weil manche Tests unter Last schwanken. Werden sie dabei grün,
// stehen sie als „wackelig“ in der Auswertung, nicht einfach als grün.
// Umgebung: SPIEL=Ordner des Spiels (Standard /home/user/milchwerk), LOGS=Ordner (Standard /tmp/t).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const SPIEL = process.env.SPIEL || '/home/user/milchwerk';
const LOGS = process.env.LOGS || '/tmp/t';
const MERK = path.join(LOGS, 'ergebnisse.json');
fs.mkdirSync(LOGS, { recursive: true });

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); if (i < 0) return false; args.splice(i, 1); return true; };
const wert = (n, std) => { const i = args.indexOf(n); if (i < 0) return std; const v = args[i + 1]; args.splice(i, 2); return v; };
const ALLES = flag('--alles'), SCHNELL = flag('--schnell'), ROT = flag('--rot'), LISTE = flag('--liste');
const NEU = flag('--neu'), OHNE_QUELLE = flag('--ohne-quelle');
const P = Number(wert('--p', 3)), TEIL = wert('--teil', ''), AUSWAHL = wert('--auswahl', '');
const muster = args;

// 1. Liste aus alle.sh: run() wird durch eine Ausgabe ersetzt, alles andere (Schleifen, Vorgaben) läuft wie immer.
const lies = (f) => fs.readFileSync(path.join(SPIEL, f), 'utf8');
const AUSGABE = `run() { local n=$1; shift; local e=; for v in STADT START FF VW VH TAG; do [ -n "\${!v}" ] && e="$e$v=\${!v} "; done; printf '%s\\x1f%s\\x1f%s' "$n" "\${TMO:-400}" "$e"; printf '\\x1f%s' "$@"; echo; }`;
const sh = lies('tests/alle.sh');
const RUN = /^run\(\) \{[^\n]*\n[^\n]*\}$/m;
if (!RUN.test(sh)) { console.error('run() in tests/alle.sh nicht gefunden, bitte lauf.mjs anpassen.'); process.exit(2); }
const roh = execFileSync('bash', ['-c', sh.replace(/^cd .*$/m, '').replace(RUN, () => AUSGABE)], { encoding: 'utf8', env: { PATH: process.env.PATH } });
const alle = roh.split('\n').filter((z) => z.includes('\x1f')).map((z) => {
  const [name, tmo, env, ...cmd] = z.split('\x1f');
  return { name, tmo: Number(tmo), env: Object.fromEntries(env.trim().split(' ').filter(Boolean).map((e) => e.split('='))), cmd };
});
const doppelt = alle.map((l) => l.name).filter((n, i, a) => a.indexOf(n) !== i);
if (doppelt.length) console.log('Achtung, doppelte Namen in alle.sh:', [...new Set(doppelt)].join(', '));

// 2. Auswahl
const testdatei = (l) => l.cmd.join(' ').match(/tests\/[\w.-]+/)?.[0] || '';
const regeln = (l) => l.cmd[0] === 'bash';
const townTests = new Set(fs.readdirSync(path.join(SPIEL, 'tests')).filter((f) => f.endsWith('.mjs') && /dist-(town|bauhof)/.test(lies('tests/' + f))).map((f) => 'tests/' + f));
// Braucht den Quelltext: liest src/, bündelt mit rolldown oder esbuild oder lädt eine Hilfsdatei, die das tut (auf GitHub gibt es nur den fertigen Bau).
const tiefe = new Map();
const brauchtQuelle = (f) => {
  if (tiefe.has(f)) return tiefe.get(f);
  tiefe.set(f, false);
  const t = fs.existsSync(path.join(SPIEL, 'tests', f)) ? lies('tests/' + f) : '';
  const ja = /\/src\/|['"]rolldown['"]|['"]esbuild['"]/.test(t) || [...t.matchAll(/(?:from|import)\s*\(?\s*['"]\.\/([\w.-]+\.mjs)['"]/g)].some((m) => brauchtQuelle(m[1]));
  tiefe.set(f, ja); return ja;
};
const srcTests = new Set(fs.readdirSync(path.join(SPIEL, 'tests')).filter((f) => f.endsWith('.mjs') && brauchtQuelle(f)).map((f) => 'tests/' + f));
const KERN = ['neu_de', 'lang_ru', 'safe', 'menue_port_de', 'menue_land_de', 'hof20_port_de', 'stadtneu_port_de', 'waren_land_de',
  'kampf_port_de', 'sichern_port_de', 'weg_port_de', 'laden_port_de', 'material_land_de', 'titel_port_de', 'sammlung_port_de'];
const alt = fs.existsSync(MERK) ? JSON.parse(fs.readFileSync(MERK, 'utf8')) : {};
let wahl = alle;
if (AUSWAHL) { const n = new Set(fs.readFileSync(AUSWAHL, 'utf8').split(/\s+/).filter(Boolean)); wahl = wahl.filter((l) => n.has(l.name)); }
else if (ROT) wahl = wahl.filter((l) => alt[l.name] && alt[l.name].stand !== 'grün');
else if (SCHNELL) wahl = wahl.filter((l) => regeln(l) || KERN.includes(l.name) || muster.some((m) => new RegExp(m).test(l.name)));
else if (!ALLES) wahl = muster.length ? wahl.filter((l) => muster.some((m) => new RegExp(m).test(l.name))) : [];
if (OHNE_QUELLE) wahl = wahl.filter((l) => !regeln(l) && !townTests.has(testdatei(l)) && !srcTests.has(testdatei(l)));

// 3. Dauer schätzen (gemessene Zeiten aus zeiten.json daneben) und in gleich lange Teile schneiden
const ZEITEN = path.join(HIER, 'zeiten.json');
const zeiten = fs.existsSync(ZEITEN) ? JSON.parse(fs.readFileSync(ZEITEN, 'utf8')) : {};
const gleicheTests = (l) => { const w = alle.filter((x) => testdatei(x) === testdatei(l) && zeiten[x.name]).map((x) => zeiten[x.name]); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0; };
const dauer = (l) => zeiten[l.name] || gleicheTests(l) || (regeln(l) ? 3 : 60);
if (TEIL) {
  const [i, n] = TEIL.split('/').map(Number);
  if (!(i >= 1 && i <= n)) { console.error('--teil i/n, zum Beispiel 3/20'); process.exit(2); }
  const eimer = Array.from({ length: n }, () => ({ s: 0, l: [] }));
  for (const l of [...wahl].sort((a, b) => dauer(b) - dauer(a) || a.name.localeCompare(b.name))) {
    const e = eimer.reduce((a, b) => (b.s < a.s ? b : a)); e.s += dauer(l); e.l.push(l);
  }
  wahl = eimer[i - 1].l;
}
if (!wahl.length && TEIL) { console.log('In diesem Teil ist nichts zu tun.'); process.exit(0); }
if (!wahl.length) { console.log(ROT ? 'Nichts ist rot.' : 'Kein Lauf gewählt. Muster angeben oder --schnell, --alles, --rot.'); process.exit(ROT ? 0 : 2); }
// Viele Tests öffnen fest /home/user/milchwerk. Zeigt das auf eine andere Arbeitskopie, prüfte der Lauf einen fremden Bau und meldete falsch grün.
const FEST = '/home/user/milchwerk';
if (!LISTE && !process.env.URL && fs.existsSync(FEST) && fs.realpathSync(FEST) !== fs.realpathSync(SPIEL)) {
  console.error(`HALT: Die Tests öffnen ${FEST}, das zeigt auf ${fs.realpathSync(FEST)} statt auf ${SPIEL}. Umlegen: ln -sfn ${SPIEL} ${FEST}`);
  process.exit(2);
}

// 4. Fingerabdruck: gleicher Bau und gleiche Testdatei, schon grün? Dann nicht noch einmal.
const hash = (f) => { const p = path.join(SPIEL, f); return fs.existsSync(p) && fs.statSync(p).isFile() ? crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 12) : '-'; };
const quellHash = () => { const h = crypto.createHash('sha256'); const geh = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = path.join(d, e.name); if (e.isDirectory()) geh(p); else h.update(e.name).update(fs.readFileSync(p)); } }; const s = path.join(SPIEL, 'src'); if (!fs.existsSync(s)) return '-'; geh(s); return h.digest('hex').slice(0, 12); };
const BAU = hash('dist-single/index.html'), TOWN = hash('dist-town/town.html'), QUELLE = wahl.some(regeln) ? quellHash() : '-';
const abdruck = (l) => [regeln(l) ? QUELLE : townTests.has(testdatei(l)) ? BAU + '+' + TOWN : BAU, hash(testdatei(l)), l.cmd.join(' '), JSON.stringify(l.env)].join('|');
const schon = NEU ? [] : wahl.filter((l) => alt[l.name]?.stand === 'grün' && alt[l.name].abdruck === abdruck(l));
const offen = wahl.filter((l) => !schon.includes(l));
const min = (s) => (s < 90 ? Math.round(s) + ' s' : Math.round(s / 60) + ' min');
console.log(`${wahl.length} Läufe gewählt${schon.length ? `, ${schon.length} davon für diesen Bau schon grün` : ''}. Geschätzt ${min(Math.max(offen.reduce((a, l) => a + dauer(l), 0) / P, ...offen.map(dauer), 0))} mit ${P} gleichzeitig.`);
if (LISTE) { for (const l of wahl) console.log(`${schon.includes(l) ? '✓' : ' '} ${l.name}  (${min(dauer(l))})  ${Object.entries(l.env).map((e) => e.join('=')).join(' ')} ${l.cmd.join(' ').slice(0, 110)}`); process.exit(0); }
if (offen.some((l) => !regeln(l)) && BAU === '-') { console.error('dist-single/index.html fehlt. Erst bauen: npx tsc && SINGLE=1 npx vite build'); process.exit(2); }

// 5. Laufen lassen
const schlechte = (log) => log.split('\n').filter((z) => /NOT FOUND|PAGEERROR|FEHLER/.test(z) || (/missing \[/.test(z) && !/missing \[\]/.test(z)) || (/errors \[/.test(z) && !/errors \[\]/.test(z)));
const pruefe = (log, code) => {
  const schlecht = (schlechte(log)[0] || '').trim().slice(0, 200);
  // Mit der ersten schlechten Zeile: Auf GitHub ist das Protokoll danach weg, und wackelige Läufe lassen sich sonst nicht aufklären.
  if (code !== 0) return (code === null ? 'Zeit abgelaufen' : 'exit ' + code) + (schlecht ? ': ' + schlecht : '');
  return schlecht;
};
const kinder = new Set();
const einer = (l) => new Promise((fertig) => {
  const t0 = Date.now(), datei = path.join(LOGS, `log_${l.name}.txt`), out = fs.openSync(datei, 'w');
  const k = spawn(l.cmd[0], l.cmd.slice(1), { cwd: SPIEL, env: { ...process.env, ...l.env }, stdio: ['ignore', out, out], detached: true });
  kinder.add(k);
  let zu = false;
  const uhr = setTimeout(() => { zu = true; try { process.kill(-k.pid, 'SIGKILL'); } catch {} }, l.tmo * 1000);
  k.on('close', (c) => {
    clearTimeout(uhr); kinder.delete(k); fs.closeSync(out);
    fs.appendFileSync(datei, `exit ${zu ? 124 : c}\n`);
    fertig({ grund: pruefe(fs.readFileSync(datei, 'utf8'), zu ? null : c), s: (Date.now() - t0) / 1000 });
  });
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { for (const k of kinder) try { process.kill(-k.pid, 'SIGKILL'); } catch {} process.exit(130); });
const merke = (l, stand, r) => {
  // Datei neu lesen: Ein zweiter Aufruf daneben darf seine Ergebnisse nicht verlieren.
  const m = fs.existsSync(MERK) ? JSON.parse(fs.readFileSync(MERK, 'utf8')) : {};
  m[l.name] = { stand, grund: r.grund || undefined, s: Math.round(r.s), abdruck: abdruck(l), am: new Date().toISOString() };
  fs.writeFileSync(MERK + '.neu', JSON.stringify(m, null, 1)); fs.renameSync(MERK + '.neu', MERK);
};
const start = Date.now(), rot = [], gruen = [], wackelig = [];
const schlange = [...offen].sort((a, b) => dauer(b) - dauer(a));
let nr = 0;
await Promise.all(Array.from({ length: Math.min(P, schlange.length) }, async () => {
  for (let l; (l = schlange.shift());) {
    const r = await einer(l);
    console.log(`${String(++nr).padStart(3)}/${offen.length} ${r.grund ? 'ROT ' : 'ok  '} ${l.name} ${Math.round(r.s)} s${r.grund ? '  ' + r.grund : ''}`);
    // Das erste Protokoll aufheben: Die Wiederholung schreibt sonst darüber, und bei „wackelig“ ist der Grund danach weg.
    if (r.grund) { fs.copyFileSync(path.join(LOGS, `log_${l.name}.txt`), path.join(LOGS, `erst_${l.name}.txt`)); rot.push({ l, r }); } else { gruen.push(l); merke(l, 'grün', r); }
  }
}));
const endRot = [];
if (rot.length && rot.length <= Math.max(3, offen.length / 5)) console.log(`\n${rot.length} rote Läufe einzeln noch einmal:`);
else if (rot.length) console.log(`\nMehr als jeder fünfte Lauf ist rot, deshalb keine Wiederholung. Das ist wohl ein echter Fehler.`);
for (const { l, r } of rot) {
  if (rot.length > Math.max(3, offen.length / 5)) { endRot.push({ l, r }); merke(l, 'rot', r); continue; }
  const r2 = await einer(l);
  console.log(`${r2.grund ? 'ROT ' : 'ok  '} ${l.name} ${Math.round(r2.s)} s${r2.grund ? '  ' + r2.grund : ''}`);
  if (r2.grund) { endRot.push({ l, r: r2 }); merke(l, 'rot', r2); } else { wackelig.push({ l, r }); merke(l, 'wackelig', { ...r2, grund: 'erst rot: ' + r.grund }); }
}

// 6. Auswertung
const zeile = `Grün: ${gruen.length + schon.length}${schon.length ? ` (${schon.length} von vorher)` : ''}  Wackelig: ${wackelig.length}  Rot: ${endRot.length}  Dauer: ${min((Date.now() - start) / 1000)}`;
console.log('\n' + zeile);
for (const { l, r } of wackelig) {
  console.log(`  wackelig ${l.name}: ${r.grund}   Erstes Protokoll: ${path.join(LOGS, `erst_${l.name}.txt`)}`);
  for (const z of schlechte(fs.readFileSync(path.join(LOGS, `erst_${l.name}.txt`), 'utf8')).slice(0, 6)) console.log('      · ' + z.trim().slice(0, 600));
}
for (const { l, r } of endRot) console.log(`  ROT ${l.name}: ${r.grund}   Log: ${path.join(LOGS, `log_${l.name}.txt`)}`);
if (process.env.GITHUB_ACTIONS) for (const { l } of endRot) console.log(`\n===== ${l.name} =====\n` + fs.readFileSync(path.join(LOGS, `log_${l.name}.txt`), 'utf8').split('\n').slice(-60).join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**${zeile}**\n\n` + [...wackelig.map(({ l, r }) => `- wackelig \`${l.name}\`: ${r.grund}`), ...endRot.map(({ l, r }) => `- **rot** \`${l.name}\`: ${r.grund}`)].join('\n') + '\n');
process.exit(endRot.length ? 1 : 0);
