// Der Tagesabschluss als kleine Feier und was im Laden gefeiert wird (seit 0.96).
// 1. Schichtbeginn: „Bereit?“ und „Los!“ stehen im Fenster, die Uhr läuft dabei schon.
// 2. Runde Kombos bekommen einen Ruf, jedes Mal einen anderen. Nie über Ware, Regal oder Bestellungen, nie über der Kombo-Anzeige.
//    Eine neue Stufe zeigt ein Band, ein Ruf verdrängt es nicht, ein Tipp schickt es weg.
// 3. „Feierabend!“: Alles ist schon gespeichert, solange das Schild hängt, ändert sich nichts mehr. Ein Tipp geht sofort weiter.
// 4. Tagesabschluss: Sterne nacheinander, der Verdienst rollt hoch, die Ladenkasse zählt vom Morgen bis zum Spielstand. Der Verdienst ist
//    genau das, was sich in der Kasse geändert hat. Schilder kommen erst danach und liegen auf keinem Titel, keiner Kasse, keinem Knopf.
// 5. „Alles zeigen“ hat jede Zeile des alten Kassenbons und die Summe.
// 6. Ein Tipp überspringt die Feier, ohne einen Knopf zu treffen. Drehen mittendrin startet sie neu. Nach einem Kauf bleibt sie aus.
// 7. Kein, ein, zwei Sterne, geschlossen, Pleite: Jacki tröstet, kein Konfetti. „Weniger Bewegung“ geht ohne Konfetti.
//    Jacki sagt dabei, woran es lag, und nennt die Grenze für den dritten Stern.
// 8. Schilder in jeder Szene auf freiem Platz, auch das mit dem längsten Satz, und sie warten auf ein offenes Fenster.
// 9. Mit `?titel` ist alles aus wie bis 0.92.
//   node tests/feiern.mjs <port|land|lang> <de|en|es|ru>     Bilder nach /tmp/t (Fe<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { schilder, messe } from './_schilder.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : fmt === 'lang' ? { width: 360, height: 780 } : { width: 1280, height: 720 };
const tag = `Fe${fmt === 'lang' ? 'h' : fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: process.env.CANVAS ? ['--disable-webgl'] : ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL ?? 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const G = (f, ...a) => p.evaluate(f, ...a);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const wait = (fn, arg = null, ms = 15000) => p.waitForFunction(fn, arg, { timeout: ms, polling: 30 }).then(() => true, () => false);
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache', 'khelfer'];
const base = { v: 3, mode: 'hof', day: 5, stars: 6, seen: 3, taler: 300, stadt: 60, started: true, tutDone: true, sahne: 0, erfolge: [], lang: L, music: 0, sound: 0, upgrades: {}, stock: {}, shops: {}, zahl: { kombo: 12, besterTag: 100 },
  story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: ['grundlagen'], cards: [], handover: 99 } };
const seed = async (s, url = URL0) => {
  if (p.url() === 'about:blank') await p.goto(url, {timeout: 120000});
  await G(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]); await p.goto(url, {timeout: 120000});
  await wait(() => window.__game?.scene.getScenes(true).some((s) => ['Menu', 'Map'].includes(s.scene.key)), null, 60000); await p.waitForTimeout(500);
};
const go = (k, d = {}) => G(([k, d]) => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d), [k, d]);
const tap = async (x, y) => { const q = await G(({ x, y }) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + x * k, y: r.top + y * k }; }, { x, y }); await p.mouse.click(q.x, q.y); };
const fe = (t, ...a) => G(([t, a]) => window.__feier.fe(t, ...a), [t, a]);
const tr = (t, ...a) => G(([t, a]) => window.__schmuck.tr(t, ...a), [t, a]);
const rufe = () => G(() => [...window.__feier.jubelLog]);
/** Rechteck eines benannten Objekts, sonst null. */
const kasten = (sc, name) => G(([sc, name]) => { const o = window.__game.scene.getScene(sc).children.list.find((x) => x.name === name && x.active && x.visible); if (!o) return null; const r = o.getBounds(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, a: o.alpha }; }, [sc, name]);
const trifft = (a, c, rand = 0) => a.x < c.r - rand && a.r > c.x + rand && a.y < c.b - rand && a.b > c.y + rand;
/** Alle sichtbaren Texte einer Szene bis zu einer Tiefe, mit Rechteck. */
const texte = (sc, von = -1, bis = 1e6) => G(([sc, von, bis]) => { const out = []; const geh = (o, d) => { const dd = Math.max(d, o.depth || 0); if (!o.visible) return; if (o.type === 'Text' && o.text && dd >= von && dd < bis) { const r = o.getBounds(); out.push({ t: o.text, x: r.x, y: r.y, r: r.right, b: r.bottom }); } if (o.type === 'Container') o.list.forEach((c) => geh(c, dd)); }; window.__game.scene.getScene(sc).children.list.forEach((o) => geh(o, 0)); return out; }, [sc, von, bis]);
const stand = () => G((k) => localStorage.getItem(k), KEY);

await seed(base);
check((await G(() => window.__i18n.checkTable())).length === 0, 'Tabelle der Texte vollständig', await G(() => window.__i18n.checkTable()));
const RUFE = await G(() => window.__feier.KOMBO_RUFE.map((t) => window.__feier.fe(t)));
check(new Set(RUFE).size === RUFE.length && RUFE.length >= 6, 'jeder Kombo-Ruf ist ein eigenes Wort', RUFE);

// ---------- 1. „Bereit? Los!“ ----------
await go('Game');
await wait(() => window.__game.scene.getScene('Game').children.list.some((o) => o.type === 'Container' && o.depth === 4002 && o.input));
await p.waitForTimeout(600);
const los = await G(() => { const g = window.__game.scene.getScene('Game'); const o = g.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return { x: o.x, y: o.y }; });
await tap(los.x, los.y);
check(await wait(() => window.__feier.jubelLog.length > 0, null, 3000), 'Ruf nach dem Start');
check(await G(() => window.__game.scene.getScene('Game').running), 'die Schicht läuft sofort');
const uhr = () => G(() => window.__game.scene.getScene('Game').timeLeft);
const u0 = await uhr();
const ware = () => G(() => { const g = window.__game.scene.getScene('Game'); const out = g.items.filter((i) => i.st !== 'fly').map((i) => i.getBounds()); g.shelves.forEach((s) => out.push({ x: s.x, y: s.y, right: s.x + 10, bottom: s.y + 10 })); return out.map((r) => ({ x: r.x, y: r.y, r: r.right, b: r.bottom })); });
const frei = async (name, was, da) => { const k = da ?? await kasten('Game', name); if (!k) return check(false, was + ' ist zu sehen'); const w = await ware(); check(!w.some((r) => trifft(k, r, 4)), was + ' liegt über keiner Ware', k); return k; };
await frei('ruf', '„Bereit?“');
// „Los!“ steht keine Sekunde. Deshalb misst die Seite selbst, sobald es ganz aufgesprungen ist: Auf langsamen Rechnern war es sonst schon wieder weg.
const losDa = await p.waitForFunction((t) => { const o = window.__game.scene.getScene('Game').children.list.find((x) => x.name === 'ruf' && x.active && x.visible && x.list[0]?.text === t && x.scaleX > 0.97); if (!o) return null; const r = o.getBounds(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, a: o.alpha }; }, await fe('Los!'), { timeout: 5000, polling: 'raf' }).then((h) => h.jsonValue(), () => null);
await frei('ruf', '„Los!“', losDa); await shot('1_los');
check(JSON.stringify(await rufe()) === JSON.stringify([await fe('Bereit?'), await fe('Los!')]), 'erst „Bereit?“, dann „Los!“', await rufe());
await p.waitForTimeout(900);
check(!(await kasten('Game', 'ruf')), 'der Ruf ist nach kurzer Zeit weg');
check((await uhr()) < u0, 'die Uhr läuft dabei');

// ---------- 2. Kombos und neue Stufe ----------
await wait(() => window.__game.scene.getScene('Game').items.length >= 2, null, 20000);
const wurf = (k) => G((k) => { const g = window.__game.scene.getScene('Game'); const sh = g.shelves[0]; sh.items.length = 0; g.combo = k - 1; g.comboLeft = 2; const it = g.items.find((i) => i.product.id === sh.product.id) ?? g.items[0]; const war = it.product; it.origin = null; it.setPosition(sh.x + 40, sh.y + 70); it.product = sh.product; g.drop(it); it.product = war; return g.combo; }, k);
await G(() => { window.__feier.jubelLog.length = 0; });
for (const k of [4, 5, 10, 25, 45]) {
  const war = (await rufe()).length;
  const ist = await wurf(k); await p.waitForTimeout(380);
  const jetzt = await rufe();
  if (k === 4) { check(ist === 4 && jetzt.length === war, 'Kombo 4: kein Ruf', { ist, jetzt }); continue; }
  check(jetzt.length === war + 1 && jetzt.at(-1) === RUFE[Math.min(RUFE.length, k / 5) - 1], `Kombo ${k}: Ruf`, jetzt.at(-1) ?? '');
  const r = await frei('ruf', `Ruf bei Kombo ${k}`);
  const anzeige = await G(() => { const r = window.__game.scene.getScene('Game').comboText.getBounds(); return { x: r.x, y: r.y, r: r.right, b: r.bottom }; });
  // Der Rand der Schrift und die Schräglage zählen mit, darum ein wenig Spiel.
  if (r) check(!trifft(r, anzeige, 14), `Ruf bei Kombo ${k} liegt neben der Anzeige`, { r, anzeige });
  if (k === 25) await shot('2_kombo');
  await p.waitForTimeout(800);
}
const xp0 = await G(() => window.__save().xp);
await G(() => window.__game.scene.getScene('Game').gainXp(300)); await p.waitForTimeout(700);
await G(() => { window.__game.scene.getScene('Game').time.paused = true; });
await frei('stufe', 'Band der neuen Stufe'); await shot('3_stufe');
const log = (await rufe()).at(-1);
check(/^stufe:\d+$/.test(log) && (await G(() => window.__save().xp)) > xp0, 'neue Stufe gefeiert', log);
await wurf(15); await p.waitForTimeout(200);
check(!!(await kasten('Game', 'stufe')) && !(await kasten('Game', 'ruf')), 'ein Kombo-Ruf verdrängt die neue Stufe nicht');
await G(() => { window.__game.scene.getScene('Game').time.paused = false; });
const band = await kasten('Game', 'stufe');
if (band) await tap((band.x + band.r) / 2, (band.y + band.b) / 2);
check(await wait(() => !window.__game.scene.getScene('Game').children.list.some((o) => o.name === 'stufe'), null, 1200), 'ein Tipp schickt das Band weg');

// ---------- 3. „Feierabend!“ ----------
// Schreibt im Spiel selbst mit, was die Feier Bild für Bild zeigt (von außen gefragt wäre zu selten).
await G(() => {
  window.__mit = [];
  const s = window.__game.scene.getScene('Shop');
  s.events.on('create', () => { window.__mit = []; window.__frueh = s.feier?.decke?.listenerCount('pointerdown'); });
  window.__game.events.on('poststep', () => {
    const f = s.feier;
    if (!f || !window.__game.scene.isActive('Shop')) return;
    window.__mit.push({ laeuft: f.laeuft, n: f.sterne.filter((x) => x.bild.visible).length, kasse: f.kasse.shown, verdienst: f.verdienst.shown, schild: s.children.list.some((o) => /^(meldung|fest-meldung|meister_band)$/.test(o.name)), konfetti: s.children.list.some((o) => o.type === 'ParticleEmitter' && /schnipsel/.test(o.texture?.key ?? '')) });
  });
});
const mit = () => G(() => window.__mit);
const morgens = await G(() => window.__game.scene.getScene('Game').dayStart.taler);
await G(() => { const g = window.__game.scene.getScene('Game'); Object.assign(g.stats, { sorted: 42, served: 14, bonusSales: 9, bestCombo: 22, missed: 0, soured: 1 }); g.earn(180); g.endDay(); });
await wait(() => window.__game.scene.getScene('Game').children.list.some((o) => o.name === 'feierabend'), null, 3000);
const s1 = await stand();
// Tipps vom Einräumen treffen das Schild noch nicht. Danach hält der Test die Uhr an: Weiter geht es nur mit dem Tipp.
await G(() => { const g = window.__game.scene.getScene('Game'); g.children.list.find((o) => o.name === 'feierabend').emit('pointerdown'); });
check(await wait(() => { const g = window.__game.scene.getScene('Game'); const d = g.children.list.find((o) => o.name === 'feierabend'); if (!d?.listenerCount('pointerdown')) return false; g.time.paused = true; return true; }, null, 5000), 'ein Tipp im ersten Moment schickt das Schild nicht weg');
await p.waitForTimeout(400); await shot('4_feierabend');
await p.mouse.move(200, 400); await p.mouse.down(); await p.mouse.move(300, 500, { steps: 4 });
check((await stand()) === s1, 'solange das Schild hängt, ändert sich der Spielstand nicht');
check(await wait(() => window.__game.scene.isActive('Shop'), null, 1500), 'der Tipp ging sofort weiter');
await G(() => { window.__game.scene.getScene('Game').time.paused = false; });
await p.mouse.up();

// ---------- 4. Tagesabschluss ----------
const S = "window.__game.scene.getScene('Shop')";
const st = () => G(`(() => { const s = ${S}; const f = s.feier; return { laeuft: f.laeuft, sterne: f.sterne.map((x) => x.bild.visible), kasse: f.kasse.shown, verdienst: f.verdienst.shown, taler: window.__save().taler, netto: window.__feier.nettoVon(s.stats), jacki: f.jacki.mood, konfetti: s.children.list.filter((o) => o.type === 'ParticleEmitter' && /schnipsel/.test(o.texture?.key ?? '')).length, x: { w: s.scale.width, h: s.scale.height } }; })()`);
// Bei Softwaregrafik können zwölf Sekunden Echtzeit weniger als vier Sekunden Spielzeit sein.
// Die echten Zwischenstände jedes Schritts bleiben im Film. Erst am Ende auswerten.
const beginn = Date.now();
check(await wait(`!${S}.feier.laeuft`, null, 60000), 'die Tagesfeier endet selbstständig', Date.now() - beginn);
const film = await mit();
const a = film[0];
const e = await st();
check(a.laeuft && a.n === 0 && a.kasse === morgens && a.verdienst === 0, 'die Feier beginnt mit dem Stand vom Morgen', a);
check(e.taler - morgens === e.netto, 'verdient ist genau, was sich in der Kasse geändert hat', { morgens, ...e });
const steigt = (k) => film.every((x, i) => !i || x[k] >= film[i - 1][k]);
check([0, 1, 2, 3].every((n) => film.some((x) => x.n === n)) && steigt('n'), 'die Sterne kommen einzeln nacheinander', [...new Set(film.map((x) => x.n))]);
check(steigt('kasse') && steigt('verdienst') && new Set(film.map((x) => x.verdienst)).size > 3, 'Verdienst und Ladenkasse rollen nur nach oben', film.length + ' Bilder');
check(!e.laeuft && e.sterne.every(Boolean) && e.jacki === 'jubelt', 'drei Sterne, Jacki jubelt', e);
check(film.some((x) => x.konfetti), 'Konfetti bei drei Sternen');
check(!film.some((x) => x.laeuft && x.schild), 'während der Feier kommt kein Schild');
await wait(`${S}.feier.kasse.shown === window.__save().taler`, null, 15000);
const z = await st();
check(z.kasse === z.taler && z.verdienst === z.netto, 'Ladenkasse und Verdienst stehen auf dem Endstand', z);
check((await texte('Shop')).some((t) => t.t === '×22') && (await texte('Shop')).some((t) => t.t === '0 · 1') && (await texte('Shop')).some((t) => t.t === '14'), 'bedient, verpasst und sauer, beste Kombo stehen auf dem Bon');
check((await texte('Shop')).some((t) => t.t.startsWith('×22')) && !!(await G(`${S}.children.list.find((o) => o.name === 'rekord')`)), 'Rekord trägt eine Medaille');
check((await texte('Shop')).some((t) => t.t === '×22') && (await G(`${S}.feier.spruch.list.some((o) => o.text === window.__feier.fe('Neuer Rekord: Kombo ×{0}!', 22))`)), 'Jacki sagt den Rekord an');

// Schilder für die Erfolge des Tages
// Sobald es steht, hält der Test die Uhr des Ladens an: Sonst ist es auf einem langsamen Rechner beim Messen schon wieder weg.
const uhrAn = (sc, an) => G(([sc, an]) => { window.__game.scene.getScene(sc).time.paused = !an; }, [sc, an]);
check(await wait(() => { const s = window.__game.scene.getScene('Shop'); if (!s.children.list.some((o) => o.name === 'meldung' && o.alpha === 1)) return false; s.time.paused = true; return true; }, null, 6000), 'nach der Feier kommt das Schild');
await p.waitForTimeout(350); await shot('5_abend');
const schild = await kasten('Shop', 'meldung');
/** Was das Schild nicht zudecken darf: Knöpfe und Texte darunter (Jackis Satz macht ihm Platz). */
const verdeckt = async (sc, k, texteAuch = true) => {
  const kn = await G((sc) => window.__game.scene.getScene(sc).children.list.filter((o) => o.type === 'Container' && o.visible && o.input?.enabled && o.name !== 'meldung' && o.alpha > 0.1 && (sc !== 'Map' || o.scrollFactorX === 0 || o.depth >= 100)).map((o) => { const r = o.getBounds(); return { t: o.list.find((x) => x.type === 'Text')?.text ?? o.name ?? '?', x: r.x, y: r.y, r: r.right, b: r.bottom }; }), sc);
  const tx = texteAuch ? (await texte(sc, -1, 989)) : [];
  return [...kn, ...tx].filter((o) => trifft(k, o, 5)).map((o) => o.t);
};
if (schild) check((await verdeckt('Shop', schild)).length === 0, 'das Schild verdeckt nichts', { schild, v: await verdeckt('Shop', schild) });
// Seit 0.99.54 wird ein Schild so breit und hoch, wie sein Satz es braucht: Auch das größte lässt Sterne, Zahlen und Kasse frei.
const saetze = await schilder(L);
const grosse = async (sc, name, liste, texteAuch = true) => {
  const { gekuerzt, klein, flaechen } = await G(messe, [sc, liste]);
  check(!gekuerzt.length && !klein.length, `${name}: jeder Satz steht ganz auf seinem Schild`, { gekuerzt, klein });
  const { W, H } = await G((sc) => { const { width: W, height: H } = window.__game.scene.getScene(sc).scale; return { W, H }; }, sc);
  // Was das Schild ablöst (Jackis Satz, beim Besuch der Name des Markts), ist weg, solange es steht.
  const statt = (an) => G(([sc, an]) => { window.__feier.platz(window.__game.scene.getScene(sc)).statt?.setVisible(an); }, [sc, an]);
  await statt(false);
  for (const f of flaechen) {
    const v = await verdeckt(sc, f, texteAuch);
    check(v.length === 0 && f.x >= 0 && f.y >= 0 && f.r <= W && f.b <= H, `${name}: auch das Schild „${f.text}“ (${f.breit} × ${f.hoch}) verdeckt nichts`, { f, v });
  }
  await statt(true);
};
await grosse('Shop', 'Tagesabschluss', saetze.abend);
await uhrAn('Shop', true);

// ---------- 5. „Alles zeigen“ ----------
const knopf = await G(`(() => ({ ...${S}.feier.knopf }))()`);
await tap(knopf.x, knopf.y); await p.waitForTimeout(500); await shot('6_alles');
const SUMME = await fe('Zusammen heute');
const zeilen = (await texte('Shop', 5000)).map((t) => t.t);
const erwartet = [await tr('Einsortiert'), '42', await tr('Beste Kombo'), '×22', await tr('Bestellungen erfüllt'), '14', await tr('davon mit Ordnungsbonus'), '9', await tr('Kundschaft verpasst'), '0', await tr('Sauer geworden'), '1', await tr('Verdient'), await tr('Sterne-Bonus')];
check(erwartet.every((t) => zeilen.includes(t)), 'jede Zeile des Kassenbons steht auf der Tafel', erwartet.filter((t) => !zeilen.includes(t)));
check(zeilen.some((t) => t.startsWith(SUMME) && t.includes(`+${e.netto}`)), 'unten steht die Summe des Tages', zeilen.at(-2));
const raus = await G(() => { const s = window.__game.scene.getScene('Shop'); const W = s.scale.width, H = s.scale.height; const out = []; s.children.list.filter((o) => o.depth >= 5000 && o.type === 'Text').forEach((o) => { const r = o.getBounds(); if (r.x < 6 || r.right > W - 6 || r.y < 0 || r.bottom > H) out.push(o.text); }); return out; });
check(raus.length === 0, 'kein Text ragt hinaus', raus);
await tap(8, 8); await p.waitForTimeout(300);
check((await texte('Shop', 5000)).length === 0 && !(await G(`${S}.feier.offen`)), 'ein Tipp daneben schließt die Tafel');

// ---------- 6. Überspringen, Drehen, Kaufen ----------
const statsNeu = (o = {}) => G(([o]) => { const s = window.__game.scene.getScene('Shop'); window.__game.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor').scene.start('Shop', { ...s.stats, fest: null, ...o }); }, [o]);
const kaufOrt = await G(() => ({ ...window.__game.scene.getScene('Shop').spots.kauf }));
await statsNeu(); await wait(`${S}.scene.isActive() && ${S}.feier?.laeuft`);
await wait(`${S}.feier.decke?.listenerCount('pointerdown') > 0`, null, 5000);
check(await G(() => window.__frueh === 0), 'ein Tipp im ersten Moment überspringt die Feier nicht');
// Ein Stand von vor 0.99.25 hat seine Küchengeräte schon als Ausbau (Gutschrift beim Laden): Verglichen wird mit dem Stand vor dem Tipp.
const ausbauten = () => G(() => ({ ...window.__save().upgrades }));
const talerVor = await G(() => window.__save().taler);
const ausbauVor = await ausbauten();
await tap(kaufOrt.x, kaufOrt.y); await p.waitForTimeout(120);
const nach = await st();
check(!nach.laeuft && nach.sterne.every(Boolean) && nach.kasse === nach.taler && nach.verdienst === nach.netto, 'ein Tipp springt ans Ende', nach);
check(nach.taler === talerVor && JSON.stringify(await ausbauten()) === JSON.stringify(ausbauVor), 'der Tipp hat nichts gekauft', { taler: [talerVor, nach.taler], vor: ausbauVor, nach: await ausbauten() });
check(await G(`${S}.feier.sterne.every((x) => Math.abs(x.bild.scale - x.k) < 0.001 && Math.abs(x.bild.angle - x.winkel) < 0.1 && x.bild.alpha === 1)`), 'die Sterne sitzen richtig');
await tap(kaufOrt.x, kaufOrt.y); await p.waitForTimeout(700);
const ausbauNach = await ausbauten();
const neuDa = [...new Set([...Object.keys(ausbauVor), ...Object.keys(ausbauNach)])].map((id) => [id, (ausbauNach[id] ?? 0) - (ausbauVor[id] ?? 0)]).filter(([, n]) => n);
check(neuDa.length === 1 && neuDa[0][1] === 1 && (await G(() => window.__save().taler)) < talerVor, 'danach kauft der Tipp genau eine Stufe', { neuDa, vor: ausbauVor, nach: ausbauNach });
check(!(await st()).laeuft && (await st()).kasse === (await st()).taler, 'nach dem Kauf keine zweite Feier');
if (fmt !== 'lang') {
  await statsNeu(); await wait(`${S}.scene.isActive() && ${S}.feier?.laeuft`); await p.waitForTimeout(400);
  await p.setViewportSize({ width: VP.height, height: VP.width }); await p.waitForTimeout(700);
  const gedreht = await st();
  check(gedreht.laeuft && (gedreht.x.w > gedreht.x.h) === (fmt === 'port'), 'Drehen mitten in der Feier: Sie läuft im neuen Format noch einmal', gedreht);
  await p.setViewportSize(VP); await p.waitForTimeout(700);
  await wait(`!${S}.feier.laeuft`, null, 60000); await p.waitForTimeout(100);
}

// ---------- 7. Weniger Sterne, geschlossen, „Weniger Bewegung“ ----------
for (const [name, o, sterne, laune] of [['2', { stars: 2, missed: 1 }, 2, 'freut'], ['1', { stars: 1, missed: 5 }, 1, 'troestet'], ['leer', { stars: 0, served: 0, bonus: 0 }, 0, 'troestet'], ['0', { stars: 0, closed: true }, 0, 'traurig'], ['pleite', { stars: 1, bankrupt: true }, 0, 'traurig']]) {
  await statsNeu(o); await p.waitForTimeout(500);
  check(await wait(`!${S}.feier.laeuft`, null, 60000), `Feier für „${name}“ beendet`); const x = await st();
  check(x.sterne.length === sterne && x.jacki === laune && x.konfetti === 0, `Tag „${name}“: ${sterne} Sterne, Jacki ${laune}`, x);
  if (name === '1' || name === 'leer' || name === 'pleite') await shot(`7_${name}`);
}
// Jacki sagt dazu, woran es lag (Idee 1 aus der Durchsicht nach 0.99.5): gut lesbar, im Bild und neben allem anderen.
for (const [name, o, soll] of [
  ['drei mit einer sauren', { stars: 3, soured: 1 }, ['Drei Sterne!', 'Eine saure Packung ist noch okay.']],
  ['zwei, verpasst', { stars: 2, missed: 1 }, ['Fast drei!', 'Nächstes Mal bedienen wir alle.']],
  ['zwei, sauer', { stars: 2, soured: 2 }, ['Fast drei!', 'Eine saure Packung ist noch okay.']],
  ['keiner, niemand bedient', { stars: 0, served: 0, bonus: 0, rekordKombo: true }, ['Ohne Verkauf kein Stern.', 'Tipp grüne Bestellungen an.']],
  ['einer, verpasst', { stars: 1, missed: 4 }, ['Kopf hoch!', 'Bedien zuerst, wer schon lange wartet.']],
  ['einer, sauer', { stars: 1, soured: 8 }, ['Kopf hoch!', 'Räum rote Ware immer zuerst ein.']],
]) {
  await statsNeu({ closed: false, bankrupt: false, rekordKombo: false, rekordTag: false, served: 9, missed: 0, soured: 0, ...o });
  await wait(`${S}.scene.isActive() && ${S}.stats?.stars === ${o.stars} && ${S}.stats.soured === ${o.soured ?? 0} && ${S}.stats.missed === ${o.missed ?? 0} && !!${S}.feier`);
  await G(`${S}.feier.ueberspringen()`);
  const satz = await G(`(() => { const t = ${S}.feier.spruch.list.find((o) => o.type === 'Text'); return { t: t.text.replace(/\\n/g, ' '), k: t.scaleX }; })()`);
  check(satz.t === `${await fe(soll[0])} ${await fe(soll[1])}`, `Jackis Satz (${name})`, satz.t);
  // Ein Erfolgsschild nimmt den Platz des Satzes ein und gibt ihn nach dem Ausblenden zurück.
  const sichtbar = await wait(() => {
    const s = window.__game.scene.getScene('Shop');
    if (!s.feier.spruch.visible) {
      // Wie beim Weiterspielen die fertige Medaille antippen.
      s.children.list.find(o => o.name === 'meldung' && o.alpha === 1)?.emit('pointerdown');
      return false;
    }
    s.time.paused = true;
    return true;
  }, null, 30000);
  check(sichtbar, `Jackis Satz (${name}) ist nach den Schildern sichtbar`);
  if (!sichtbar) continue;
  const blase = await kasten('Shop', 'jacki-satz');
  const rest = (await texte('Shop')).filter((t) => t.t.replace(/\n/g, ' ') !== satz.t);
  check(blase && satz.k >= 0.79 && blase.x >= 0 && !rest.some((t) => trifft(blase, t, 3)), `Jackis Satz (${name}) ist gut lesbar und deckt nichts zu`, { k: satz.k, blase, v: blase && rest.filter((t) => trifft(blase, t, 3)) });
  if (name === 'einer, verpasst') await shot('7_satz');
  await uhrAn('Shop', true);
}
await G(() => { window.__save().calm = true; });
await statsNeu({ stars: 3, missed: 0, soured: 0, served: 9, bankrupt: false, closed: false }); await p.waitForTimeout(300);
await wait(`!${S}.feier.laeuft`, null, 60000);
const k = (await mit()).filter((x) => x.konfetti).length;
await wait(`${S}.feier.kasse.shown === window.__save().taler`, null, 15000);
const ruhig = await st();
check(!ruhig.laeuft && k === 0 && ruhig.kasse === ruhig.taler && ruhig.sterne.every(Boolean), '„Weniger Bewegung“: ohne Konfetti, gleiches Ergebnis', ruhig);
await G(() => { window.__save().calm = false; });

// ---------- 8. Schilder in jeder Szene ----------
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const erf = await G(() => window.__schmuck.erfolgeIds);
await seed({ ...base, mode: 'markt', shops: { hof: shop({ taler: 3000 }), dorf: shop({ taler: 4000 }) }, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], sahne: 3, sahneSpent: 0, perks: {}, hubSeen: true, wishSeen: true, ...shop({ taler: 9000 }), erfolge: erf,
  city: { goals: [true, true], built: { kuhweide: 2, bauernhaus: 1, wachhaus: 1 }, lots: ['kuhweide', 'bauernhaus', 'wachhaus', 'kuhweide'], kampf: { seen: true } }, story: { ...base.story, cards: ['k1', 'k2', 'k3'], moments: [...MOMENTS, 'boss', 'rezept'] } });
for (const sc of ['Map', 'Bauhof', 'Battle', 'Sahne', 'Menu']) {
  await go(sc, sc === 'Map' ? {} : { back: 'Map' }); await p.waitForTimeout(1500);
  // Jacki ausreden lassen und offene Fenster zählen nicht: Hier geht es nur um den Platz.
  const ort = await G((sc) => { const s = window.__game.scene.getScene(sc); const q = window.__feier.platz(s); const k = q.k ?? 1; const b = (window.__feier.breit * k) / 2, h = (window.__feier.hoch(s) * k) / 2; return { x: q.x - b, y: q.y - h, r: q.x + b, b: q.y + h, W: s.scale.width, H: s.scale.height }; }, sc);
  check(ort.x >= 0 && ort.y >= 0 && ort.r <= ort.W && ort.b <= ort.H, `${sc}: das Schild passt ins Bild`, ort);
  const v = await verdeckt(sc, ort, sc !== 'Bauhof' && sc !== 'Map');
  check(v.length === 0, `${sc}: das Schild verdeckt keinen Knopf und keinen Text`, v);
  await grosse(sc, sc, sc === 'Map' ? saetze.karte : saetze.ueberall, sc !== 'Bauhof' && sc !== 'Map');
}
// Der Laden beim Besuch über die Karte. Das Schild der Sahne-Punkte wartet selbst auf Ruhe und zählt hier nicht.
await G(() => { window.__save().extra.tupfer = window.__save().sahne; });
await go('Shop', { visit: true, rank: 3, total: 30, stars: 0, sorted: 0, served: 0, missed: 0, soured: 0, earned: 0, bestCombo: 0, bonus: 0, penalty: 0, lost: 0, rent: 0, untidy: 0, goalBonus: 0, seal: 0, closed: false, bankrupt: false, newSorts: [] }); await p.waitForTimeout(1500);
await grosse('Shop', 'Besuch im Laden', saetze.ueberall);
await go('Menu', {}); await p.waitForTimeout(1200);
await G(() => { const s = window.__game.scene.getScene('Menu'); const r = s.add.rectangle(s.scale.width / 2, s.scale.height / 2, s.scale.width, s.scale.height, 0, 0.5).setDepth(5000).setInteractive().setName('probe-fenster'); void r; window.__feier.melde(s, { head: 'A', text: 'B', name: 'probe' }); window.__feier.melde(s, { head: 'C', text: 'D', name: 'probe' }); });
await p.waitForTimeout(1500);
check(!(await kasten('Menu', 'probe')) && (await G(() => window.__feier.laeuft(window.__game.scene.getScene('Menu')))), 'ein offenes Fenster: Das Schild wartet');
await G(() => window.__game.scene.getScene('Menu').children.list.find((o) => o.name === 'probe-fenster').destroy());
check(await wait(() => window.__game.scene.getScene('Menu').children.list.some((o) => o.name === 'probe' && o.alpha === 1), null, 3000), 'Fenster zu: Das Schild kommt');
check((await G(() => window.__game.scene.getScene('Menu').children.list.filter((o) => o.name === 'probe').length)) === 1, 'immer nur ein Schild auf einmal');
const pr = await kasten('Menu', 'probe'); await tap((pr.x + pr.r) / 2, (pr.y + pr.b) / 2); await p.waitForTimeout(260);
check(await wait(() => { const l = window.__game.scene.getScene('Menu').children.list.filter((o) => o.name === 'probe'); return l.length === 1 && l[0].list.some((t) => t.text === 'D'); }, null, 1500), 'ein Tipp schickt es weg, das nächste kommt');

// ---------- 9. `?titel`: wie bis 0.92 ----------
const missing = await G(() => [...window.__i18n.missing]);
await seed({ ...base, story: undefined }, URL0 + '?titel');
await go('Game'); await p.waitForTimeout(1200);
await G(() => { const g = window.__game.scene.getScene('Game'); g.children.list.filter((o) => o.type === 'Container' && o.depth === 4002 && o.input).forEach((o) => o.emit('pointerdown')); }); await p.waitForTimeout(700);
// Gezählt werden Bilder statt Millisekunden: Ohne das Schild „Feierabend!“ ist die Schicht gleich im nächsten Bild vorbei, auch auf langsamen Rechnern.
const bilder = await G(() => new Promise((fertig) => {
  const g = window.__game.scene.getScene('Game'); let ab = 0;
  g.events.once('shutdown', () => fertig(g.game.loop.frame - ab));
  setTimeout(() => fertig(-1), 10000);
  g.running = true; g.stats.served = 5; ab = g.game.loop.frame; g.endDay();
}));
check(bilder >= 0 && bilder <= 2 && await wait(() => window.__game.scene.isActive('Shop'), null, 10000), '`?titel`: der Tag endet sofort', { bilder });
await p.waitForTimeout(500);
check(!(await G(`${S}.feier`)) && (await rufe()).length === 0 && (await texte('Shop')).some((t) => t.t === '14' || t.t === '5'), '`?titel`: alter Kassenbon, keine Rufe', await rufe());

missing.push(...(await G(() => [...window.__i18n.missing])));
console.log('missing', JSON.stringify(missing), 'errors', JSON.stringify(errs));
console.log(fails.length || errs.length || missing.length ? `FEHLER: ${fails.length}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length || missing.length ? 1 : 0);
