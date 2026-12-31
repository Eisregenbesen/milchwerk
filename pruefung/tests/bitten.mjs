// Die Bitten der Kundschaft (seit 0.99.54): Marktbriefe, Ladengeschichten und Genusstouren in einer Tafel (`bittenPanel.ts`).
// Öffnen vom Zettel „Heute“, aus dem Notizbuch und vom Kassenbon, im Blick behalten (auch nach dem Neuladen), blättern, die drei Arten
// aufschlagen, Zurück-Taste, der Weg zur Karte, in der Schicht kein Weg, leerer und voller Stand, ein alter Stand ohne das neue Feld.
// In allen vier Sprachen passen die Texte in die Tafel und sind groß genug. Die Regeln dahinter prüft tests/bitten.ts.
//   node tests/bitten.mjs <port|land|handy> <de|en|es|ru>
// Bilder nach /tmp/t (Bi<p|l|h>_<sprache>_*.png). Endet mit „ALLES OK“.
import { readFileSync } from 'node:fs';
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { zettel } from './_zettel.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const [VW, VH] = { port: [720, 1280], land: [1280, 720], handy: [390, 844] }[fmt];
const tall = VW < VH;
const tag = `Bi${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin' });
const p = await ctx.newPage();
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

// ---------- Helfer ----------
const Z = zettel(p);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const waitFor = async (fn, ms = 9000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(100); } return v; };
const aktiv = (k) => p.evaluate((k) => window.__game.scene.isActive(k), k);
const live = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const bi = (de, ...a) => p.evaluate(([de, a]) => window.__bitten.bi(de, ...a), [de, a]);
const tafel = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__bitten.state)));
const buch = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__story.notebookHits)));
const offen = async (ja = true) => waitFor(async () => (await tafel()).open === ja, 6000);
/** Tippt auf eine Kennung der Tafel. */
const tippe = async (id, ms = 350) => { const h = (await tafel()).hits.find((x) => x.id === id); if (!h) { check(false, `Knopf „${id}“ ist da`, (await tafel()).hits.map((x) => x.id)); return; } await Z.tap(h, ms); };
const imBuch = async (id, ms = 450) => { const h = (await buch()).find((x) => x.id === id); if (!h) { check(false, `Notizbuch: „${id}“ ist da`, (await buch()).map((x) => x.id)); return; } await Z.tap(h, ms); };
const taste = async (ms = 450) => { await p.keyboard.press('Escape'); await p.waitForTimeout(ms); };
const ids = (t) => t.hits.filter((h) => /^(brief|folge|tour):/.test(h.id)).map((h) => h.id);
const szene = async (key, daten = {}) => {
  await p.evaluate(([key, daten]) => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start(key, daten); }, [key, daten]);
  await waitFor(() => aktiv(key)); await p.waitForTimeout(1300);
};
const ready = async () => { await p.waitForFunction(() => !!window.__game && ['Map', 'Menu'].some((k) => window.__game.scene.isActive(k)), null, { timeout: 60000 }); await p.waitForTimeout(1200); };
const lade = async (s) => {
  await p.goto(URL0);
  await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(URL0);
  await ready();
};
/** Auf der Karte geht nach „Zur Karte“ ein Blatt auf: die Tour, solange die Karte sie noch nicht kennt das Milchwerk. Es soll die nächsten Schritte nicht stören. */
const ankunft = async () => {
  await waitFor(() => p.evaluate(() => !!window.__game.scene.getScene('Map').card), 12000);
  await p.evaluate(() => window.__game.scene.getScene('Map').closeCard(false));
  await p.waitForTimeout(400);
};
/** Texte der Tafel, die über ihren Rand ragen, sich überdecken oder zu klein sind. */
const lage = () => p.evaluate((min) => {
  const st = window.__bitten.state, r = st.rahmen, raus = [], klein = [], alle = [];
  const walk = (o, d, k) => {
    const dd = Math.max(d, o.depth || 0);
    if (o.type === 'Text' && o.visible && o.text.trim() && dd >= 5601 && dd < 5700) {
      const bb = o.getBounds();
      if (bb.x < r.x + 4 || bb.right > r.x + r.w - 4 || bb.y < r.y || bb.bottom > r.y + r.h) raus.push([o.text.slice(0, 40), Math.round(bb.x), Math.round(bb.right), Math.round(bb.y), Math.round(bb.bottom)]);
      const gr = parseFloat(o.style.fontSize) * o.scaleX * k;
      if (gr < min && /[\p{L}\p{N}]/u.test(o.text)) klein.push([o.text.slice(0, 40), Math.round(gr * 10) / 10]);
      alle.push([o.text, bb]);
    }
    if (o.type === 'Container') o.list.forEach((c) => walk(c, dd, k * o.scaleX));
  };
  window.__game.scene.getScenes(true).filter((s) => s.scene.key !== 'Cursor').forEach((s) => s.children.list.forEach((o) => walk(o, 0, 1)));
  const quer = [];
  alle.forEach(([t, a], i) => alle.slice(i + 1).forEach(([u, c]) => { if (Math.min(a.right, c.right) - Math.max(a.x, c.x) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.y, c.y) > 5) quer.push([t.slice(0, 24), u.slice(0, 24)]); }));
  const g = window.__game.scale;
  return { raus, klein, quer, n: alle.length, bild: r.x >= 0 && r.y >= 0 && r.x + r.w <= g.width && r.y + r.h <= g.height };
}, tall ? 20.3 : 15.9);
const passt = async (was) => { const l = await lage(); check(l.n > 3 && !l.raus.length && !l.klein.length && !l.quer.length && l.bild, `Texte passen und sind groß genug: ${was}`, l); };

// ---------- Ein alter Spielstand ohne das neue Feld, in dem jede Art von Bitte vorkommt ----------
console.log('== Alter Stand ==');
const alt = JSON.parse(readFileSync(new URL('./staende/feinkost.json', import.meta.url), 'utf8'));
const jetzt = Date.now();
alt.lastAt = jetzt - 60000;
Object.assign(alt, { lang: L, sound: 0, music: 0, started: true, tutDone: true, hubSeen: true, wishSeen: true, heuteSeen: true, schoenSeen: true });
delete alt.bitteBlick;
for (const k of Object.keys(alt.zahl)) if (k.startsWith('marktbrief')) delete alt.zahl[k];
Object.assign(alt.zahl, { 'marktbrief-hof': 4, 'marktbrief-dorf': 1 });
alt.album = { ...alt.album, n: Array.from({ length: 12 }, (_, i) => (i === 10 ? 0 : 6)), seen: Array(12).fill(3) };
alt.erzaehlt = { erna: { phase: 2, wahl: 1, anfang: 0, fortschritt: 1, neu: false }, jan: { phase: 4, wahl: 2, anfang: 0, fortschritt: 3, neu: true }, mia: { phase: 1, wahl: 0, anfang: 0, fortschritt: 0, neu: true }, fenster: '' };
alt.touren = { gewonnen: { jan: 0, mia: 0, erna: 0 }, rekord: { jan: 0, mia: 0, erna: 0 }, aktiv: { gast: 'mia', start: 0, tage: 1, werte: [1, 0] } };
// Die vollen Blätter der Sammlung sind schon gefeiert, sonst liegt ihre Tafel über der Karte.
alt.sammeln = { ...alt.sammeln, blatt: ['kunden', 'herzen', ...['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof', 'stadt'].map((x) => `waren-${x}`), 'gegner-dieb', 'gegner-boss', 'gegner-tag', 'tiere-stadt', 'tiere-laden', 'geschenke'] };
// Auch die Urkunden für große Ausgaben hat er schon.
alt.extra = { ...alt.extra, urkunde: 6 };
alt.city.tally = { ...alt.city.tally, made: { ...alt.city.tally?.made, eis: 0 } };
Object.assign(alt.city.built, { baeckerei: 1, eisdiele: 1 });
alt.city.picknick = { korb: 6, ware: ['joghurt', 'butter', 'kakao', 'joghurt', 'butter', 'kakao'], feste: 0 };
await lade(alt);
await p.evaluate(() => { const s = window.__save(); s.story.moments = [...new Set([...s.story.moments, ...window.__story.MOMENTS.map((m) => m.id), ...Object.keys(window.__story.SCENES)])]; s.lern.da = window.__lernen.LEKTIONEN.map((l) => l.id); s.erfolge = [...window.__schmuck.erfolgeIds]; });
await szene('Map', { quiet: true });
let s0 = await live();
check(s0.bitteBlick === '' && s0.erzaehlt.jan.phase === 4 && s0.touren.aktiv.gast === 'mia' && s0.zahl['marktbrief-hof'] === 4, 'Geladen: nichts gewählt, kein Fortschritt verloren', [s0.bitteBlick, s0.erzaehlt, s0.touren]);

// ---------- Vom Zettel „Heute“ ----------
console.log('== Zettel ==');
let z = await Z.auf();
const da = z.hits.map((h) => h.id);
check(da.includes('bitte') && da.includes('los:bitte'), 'Auf dem Zettel steht die Bitte, die wartet, mit einem Knopf', da);
check(da.includes('picknick'), 'Das volle Stadtpicknick steht auf dem Zettel', da);
await shot('01_zettel');
await Z.los('bitte');
check(await offen(), 'Der Knopf öffnet die Tafel');
let t = await tafel();
check(ids(t)[0] === 'folge:jan' && t.reiter === 0, 'Oben steht, was wartet', ids(t));
check(t.hits.some((h) => h.id === 'vor') && !t.hits.some((h) => h.id === 'zurueck'), 'Es gibt eine zweite Seite', t.hits.map((h) => h.id));
await passt('Offen, Seite 1');
await shot('02_offen');
const seite1 = ids(t);
await tippe('vor');
t = await tafel();
check(t.seite === 1 && ids(t).length > 0 && !ids(t).some((x) => seite1.includes(x)), 'Blättern zeigt andere Bitten', ids(t));
const letzte = async () => { while ((await tafel()).hits.some((h) => h.id === 'vor')) await tippe('vor'); return tafel(); };
t = await letzte();
check(t.texts.includes(await bi('Kommt bald')), 'Ganz hinten steht eine Vorschau', t.texts);
await passt('letzte Seite');
await shot('03_letzte');
while ((await tafel()).seite > 0) await tippe('zurueck');
check(ids(await tafel()).join() === seite1.join(), 'Zurückgeblättert: dieselben wie vorher');

// ---------- Im Blick behalten ----------
console.log('== Im Blick ==');
const andere = (await tafel()).hits.find((h) => h.id.startsWith('stern:brief:'))?.id.slice(6) ?? 'tour:mia';
await tippe('stern:' + andere);
check((await live()).bitteBlick === andere && (await stored()).bitteBlick === andere, 'Der Stern wählt eine Bitte, gleich gespeichert', [andere, (await stored()).bitteBlick]);
check((await tafel()).open && ids(await tafel())[1] === andere, 'Sie steht jetzt gleich unter dem, was wartet', ids(await tafel()));

// ---------- Eine Ladengeschichte: im Notizbuch, zurück in die Liste ----------
await tippe('los:folge:jan', 600);
check(!(await tafel()).open && (await buch()).some((h) => h.id === 'rahmen'), 'Jans Geschichte geht im Notizbuch auf', (await buch()).map((h) => h.id));
await shot('04_geschichte');
await imBuch('zurueck');
check(await offen() && !(await buch()).length, '„Zurück“ führt in die Liste');
t = await tafel();
check(!ids(t).includes('folge:jan'), 'Angesehen: Sie steht nicht mehr unter „Offen“', ids(t));
await tippe('erfuellt');
t = await tafel();
check(t.reiter === 1 && ids(t).includes('folge:jan') && ids(t).includes('brief:hof'), 'Sie steht bei „Erfüllt“', ids(t));
await passt('Erfüllt');
await shot('05_erfuellt');

// Von der Geschichte aus weiterblättern: „Zurück“ führt eine Ebene höher, erst Schließen führt wieder zu den Bitten
await tippe('los:folge:jan', 600);
await imBuch('tab2');
await imBuch('seite:waren');
const waren = (await buch()).map((h) => h.id);
const ware = waren.find((x) => x.startsWith('ware:'));
await imBuch(ware);
check(!(await buch()).some((h) => h.id === ware) && (await buch()).some((h) => h.id === 'zurueck'), 'Von der Geschichte zur Sammlung: Eine Ware ist aufgeschlagen', (await buch()).map((h) => h.id));
await imBuch('zurueck');
check(!(await tafel()).open && (await buch()).map((h) => h.id).join() === waren.join(), '„Zurück“ führt zu den Waren, nicht zu den Bitten', [(await tafel()).open, (await buch()).map((h) => h.id)]);
await imBuch('fertig');
t = await tafel();
check(t.open && t.reiter === 1 && !(await buch()).length, '„Fertig“ führt dorthin, wo man herkam: zu den Bitten', t.reiter);
await tippe('los:folge:jan', 600);
await imBuch('tab1');
await imBuch('ladengeschichten');
t = await tafel();
check(t.open && t.reiter === 1 && !(await buch()).length, 'Auch der Knopf im Notizbuch führt zur selben Tafel zurück', t.reiter);

// ---------- Ein Brief ----------
await tippe('brief:hof');
t = await tafel();
check(t.detail === 'brief:hof' && t.texts.some((x) => x.includes(1)), 'Max’ Briefe lassen sich nachlesen', t.texts);
await passt('Brief, erfüllt');
await shot('06_brief');
await taste();
t = await tafel();
check(t.open && !t.detail && t.reiter === 1, 'Die Zurück-Taste führt aus dem Brief in die Liste', t);
await tippe('offen');
await tippe(andere);
if (andere.startsWith('brief:')) {
  check((await tafel()).detail === andere, 'Ein laufender Brief geht auf');
  await passt('Brief, läuft');
  await shot('07_brief_laeuft');
  await taste();
}
await taste();
check(!(await tafel()).open && await waitFor(async () => (await Z.stand()).open), 'Noch einmal: Die Tafel ist zu, der Zettel wieder da');
await Z.zu();
check(await p.evaluate(() => window.__game.scene.getScene('Map').card === null), 'Danach ist die Karte frei');

// ---------- Eine Genusstour auf der Karte ----------
console.log('== Tour ==');
await p.evaluate(() => { window.__tourAn = []; const m = window.__game.scene.getScene('Map'); m.events.removeAllListeners('tour-zeigen'); m.events.on('tour-zeigen', (i) => window.__tourAn.push(i)); });
await Z.los('bitte');
await offen();
await tippe('los:tour:mia', 700);
check((await p.evaluate(() => window.__tourAn.join())) === '1' && !(await tafel()).open && !(await Z.stand()).open, 'Auf der Karte: Mias Tour wird gezeigt, Tafel und Zettel sind weg', await p.evaluate(() => window.__tourAn));

// ---------- Neu geladen ----------
console.log('== Neu geladen ==');
await p.evaluate(() => window.__game.scene.getScene('Map').scene.start('Menu'));
await p.waitForTimeout(400);
await p.goto('about:blank'); await p.goto(URL0); await ready();
check((await live()).bitteBlick === andere, 'Nach dem Neuladen ist dieselbe Bitte im Blick', (await live()).bitteBlick);
await szene('Map', { quiet: true });
const imBlick = await p.evaluate(() => window.__bitten.imBlick());
z = await Z.auf();
check(imBlick.id === andere && z.texts.some((x) => x.includes(imBlick.wer)) && !z.hits.some((h) => h.id === 'los:bitte'), 'Der Zettel zeigt sie, ohne Knopf, weil nichts wartet', [imBlick.id, z.texts.slice(-6)]);
await Z.zu();
// Mit Anschluss der Karte: Das volle Picknick steht auf dem Zettel
await p.evaluate(() => { window.__gedeckt = 0; window.__heute.open(window.__game.scene.getScene('Map'), { picknick: () => { window.__gedeckt++; } }); });
await p.waitForTimeout(500);
await Z.los('picknick', 500);
check((await p.evaluate(() => window.__gedeckt)) === 1 && !(await Z.stand()).open, 'Volles Picknick: „Auftischen“ ruft die Karte, der Zettel ist zu');

// ---------- Aus dem Notizbuch ----------
console.log('== Notizbuch ==');
await p.evaluate(() => window.__album.notebook(window.__game.scene.getScene('Map'), { tab: 1 }));
await p.waitForTimeout(500);
await imBuch('ladengeschichten');
check(await offen() && !(await buch()).length, 'Der Knopf unten im Notizbuch öffnet dieselbe Tafel');
await taste();
check(!(await tafel()).open && (await buch()).some((h) => h.id === 'ladengeschichten'), 'Zurück im Notizbuch', (await buch()).map((h) => h.id));
await taste();
check(!(await buch()).length, 'Und dann ganz zu');

// ---------- Aus dem Titelbild: Eine Tour führt zur Karte ----------
console.log('== Titelbild ==');
await szene('Menu', { quiet: true });
await p.evaluate(() => window.__bitten.open(window.__game.scene.getScene('Menu'), { detail: 'tour:mia' }));
await p.waitForTimeout(400);
await passt('Genusstour');
await shot('08_tour');
await tippe('karte', 300);
check(await waitFor(() => aktiv('Map')), '„Zur Karte“ führt zur Karte');
await ankunft();
check(!errs.length && !(await tafel()).open, 'Und dort stört der Wunsch nach der Tour nicht', errs.slice(0, 2));

// ---------- In der Schicht: ansehen ja, weggehen nein ----------
await szene('Game', {});
await p.evaluate(() => window.__bitten.open(window.__game.scene.getScene('Game'), { detail: 'tour:mia' }));
await p.waitForTimeout(300);
t = await tafel();
check(!t.hits.some((h) => h.id === 'karte') && t.texts.includes(await bi('Genusstouren findest du nach der Schicht auf der Karte.')), 'Mitten in der Schicht gibt es keinen Weg zur Karte, nur einen Hinweis', t.texts);
await passt('Genusstour in der Schicht');
await taste(300); await taste(300);
check(!(await tafel()).open, 'Zwei Schritte zurück: zu');

// Der Marktbrief zeigt in der Schicht dieselbe Zahl wie das Schild im Laden, obwohl erst am Abend gebucht wird
const brief = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Game'), id = window.__save().mode, b = window.__bitten.briefJetzt(id);
  window.__save().album.n.fill(6);
  s.stats.marktbrief = { ...b, stand: b.stand + 1 };
  const soll = window.__bitten.bitten().find((x) => x.id === 'brief:' + id).soll;
  return { id, da: soll === b.stand + 1 ? `✓ ${soll}` : `${b.stand + 1} / ${soll}`, liste: `${b.stand + 1} / ${soll}` };
});
await p.evaluate((id) => window.__bitten.open(window.__game.scene.getScene('Game'), { detail: 'brief:' + id }), brief.id);
await p.waitForTimeout(300);
t = await tafel();
check(t.detail === 'brief:' + brief.id && t.texts.includes(brief.da), 'In der Schicht steht im Brief, was das Schild im Laden zeigt', [brief, t.texts]);
await passt('Brief in der Schicht');
await shot('14_brief_schicht');
await taste(300);
const alleTexte = [...(await tafel()).texts];
while ((await tafel()).hits.some((h) => h.id === 'vor')) { await tippe('vor'); alleTexte.push(...(await tafel()).texts); }
check(alleTexte.includes(brief.liste), 'In der Liste auch', [brief, alleTexte]);
await taste(300);
check(!(await tafel()).open, 'Tafel in der Schicht wieder zu');
await p.evaluate(() => { delete window.__game.scene.getScene('Game').stats.marktbrief; });

// ---------- Am Kassenbon ----------
console.log('== Bon ==');
const tagStats = (mehr) => p.evaluate((mehr) => {
  const g = window.__game, s = g.scene.getScene('Game');
  return JSON.parse(JSON.stringify({ ...s.stats, served: 12, sorted: 30, stars: 2, closed: false, bankrupt: false, visit: false, exam: undefined, done: null, ...mehr }));
}, mehr);
const bon = () => p.evaluate(() => { const o = window.__game.scene.getScene('Shop').children.getByName('ladengeschichten'); return o ? { x: o.x, y: o.y, text: o.list.find((k) => k.type === 'Text')?.text, punkt: o.list.some((k) => k.type === 'Arc') } : null; });
const abend = async (mehr) => { const st = await tagStats(mehr); await szene('Shop', st); await p.waitForTimeout(600); return bon(); };
await p.evaluate(() => { window.__save().erzaehlt.mia.phase = 0; });
let k = await abend({});
check(k === null, 'Ein Abend ohne Neues: kein Knopf am Bon', k);
await szene('Game', {});
k = await abend({ tour: { gast: 'mia', ist: 1, n: 3 } });
check(k && k.text === (await p.evaluate(() => window.__bitten.bitten().find((x) => x.id === 'tour:mia').wer)) && !k.punkt, 'Die Tour kam heute voran: ein Knopf mit dem Namen, ohne roten Punkt', k);
await shot('09_bon');
for (let i = 0; i < 12 && !(await tafel()).open; i++) { await Z.tap(k, 500); }
t = await tafel();
check(t.open && t.detail === 'tour:mia', 'Er schlägt Mias Tour auf', t);
await shot('10_bon_tour');
await tippe('zurueck');
check((await tafel()).open && !(await tafel()).detail, 'Dahinter liegt die ganze Liste');
await tippe('fertig');
check(!(await tafel()).open && await aktiv('Shop'), 'Fertig: wieder am Bon');
await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); s.children.getByName('ladengeschichten').emit('pointerdown'); });
await p.waitForTimeout(400);
await tippe('karte', 300);
check(await waitFor(() => aktiv('Map'), 15000), 'Vom Bon geht es durch die Tür zur Karte');
await ankunft();

// ---------- Voller Stand ----------
console.log('== Voll und leer ==');
await szene('Map', { quiet: true });
await p.evaluate(() => {
  const s = window.__save();
  for (const m of ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof']) { s.zahl['marktbrief-' + m] = 99; if (s.mode !== m) s.shops[m] ??= { ...Object.values(s.shops)[0] }; }
  s.album.n.fill(9);
  for (const id of ['erna', 'jan', 'mia']) s.erzaehlt[id] = { phase: 4, wahl: 1, anfang: 0, fortschritt: 0, neu: false };
  s.touren.gewonnen = { jan: 3, mia: 4, erna: 3 }; delete s.touren.aktiv;
  window.__bitten.open(window.__game.scene.getScene('Map'));
});
await p.waitForTimeout(400);
t = await tafel();
check(!ids(t).length && t.texts.includes(await bi('Alle Bitten sind erfüllt!')), 'Alles erfüllt: Die offene Liste sagt es', t.texts);
await passt('alles erfüllt');
await tippe('erfuellt');
let n = ids(await tafel()).length;
while ((await tafel()).hits.some((h) => h.id === 'vor')) { await tippe('vor'); n += ids(await tafel()).length; }
check(n === 13, 'Unter „Erfüllt“ stehen alle dreizehn', n);
await passt('Erfüllt, letzte Seite');
await shot('11_voll');
await taste();
z = await Z.auf();
await shot('13_zettel_ohne');
check(z.open && !z.hits.some((h) => h.id === 'bitte'), 'Bittet niemand, steht auch nichts auf dem Zettel', z.hits.map((h) => h.id));
await Z.zu();

// ---------- Alle vier Sprachen: jede Ansicht ----------
console.log('== Sprachen ==');
await lade(alt);
await szene('Menu', { quiet: true });
for (const lang of ['de', 'en', 'es', 'ru']) {
  for (const [was, v] of [['Offen', { reiter: 0, seite: 0, detail: '' }], ['Offen 2', { reiter: 0, seite: 1, detail: '' }], ['Erfüllt', { reiter: 1, seite: 0, detail: '' }], ['Brief', { reiter: 0, seite: 0, detail: 'brief:hof' }], ['Tour', { reiter: 0, seite: 0, detail: 'tour:mia' }]]) {
    await p.evaluate(([lang, v]) => { window.__save().lang = lang; window.__bitten.open(window.__game.scene.getScene('Menu'), {}, v, false); }, [lang, v]);
    await p.waitForTimeout(120);
    await passt(`${lang}, ${was}`);
    while ((await tafel()).open) await taste(120);
  }
}

// ---------- Leerer Stand ----------
await lade(null);
await p.evaluate((L) => { const s = window.__save(); s.lang = L; window.__bitten.open(window.__game.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor')); }, L);
await p.waitForTimeout(400);
t = await tafel();
check(t.open && !ids(t).length && t.texts.includes(await bi('Kommt bald')) && t.texts.includes(await bi('Noch keine Bitte. Bediene deine Kundschaft, dann meldet sich jemand.')), 'Neuer Spielstand: eine Vorschau und ein freundlicher Satz', t.texts);
await passt('neuer Spielstand');
await shot('12_leer');

check(!errs.length, 'Keine Fehler in der Seite', errs.slice(0, 3));
console.log(fails.length ? `FEHLER: ${fails.length}\n${fails.join('\n')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
