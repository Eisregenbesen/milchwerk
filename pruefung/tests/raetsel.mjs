// Aufräum-Rätsel ohne Uhr (Idee 10 nach 0.91), im Browser:
// 1. Ein alter Stand (ohne Rätsel) lädt. Der Knopf steht im Titelbild und, wenn die Karte das Hauptmenü ist, im Menü der Karte.
// 2. Übersicht: zehn Kisten, nur die erste ist offen. Eine geschlossene Kiste öffnet sich nicht.
// 3. Rätsel 1: Jacki erklärt, antippen und hinstellen, ziehen, auf ein volles Fach ziehen (springt zurück), „Zug zurück“, „Tipp“ (zählt einmal,
//    zeigt einen gültigen Zug), Drehen mittendrin (steht genauso da), „Neu mischen“. Eine Uhr gibt es nicht.
// 4. Geschafft: Taler sind sofort in der Stadtkasse, das Schlussbild zeigt sie, ein Tipp überspringt die Feier. Drehen auf dem Schlussbild
//    zahlt nichts doppelt.
//    Zwei Rätsel zahlen je Kalendertag. Danach geht alles weiter, nur Taler gibt es erst morgen wieder.
// 5. Rätsel 10 bringt das erste Geschenk, Rätsel 11 die Ablage, Rätsel 21 die zweite Reihe (Verkauf und Vorrücken). Neu laden mitten im Rätsel.
// 6. Alles liegt im Bild, Schrift mindestens 20 Spielpunkte (hochkant), auch bei 360 × 780. „Weniger Bewegung“ geht. Mit `?titel` kein Knopf.
//    Keine fehlenden Übersetzungen, keine Seitenfehler.
//   node tests/raetsel.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Rae<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 360, height: 780 } : { width: 1280, height: 720 };
const VR = { width: VP.height, height: VP.width };
const tag = `Rae${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'), args: process.env.CANVAS === '1' ? ['--disable-webgl'] : ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP, deviceScaleFactor: fmt === 'port' ? 2 : 1 });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : (typeof info === 'string' ? info : JSON.stringify(info))); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const waitFor = async (fn, ms = 6000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(60); } return v; };
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const pruef = () => p.evaluate(() => window.__raetsel.szene().pruef());
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 60) => { const q = await page(o); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.waitForTimeout(25); await p.mouse.up(); await p.waitForTimeout(ms); };
const drag = async (a, c) => { const q = await page(a), r = await page(c); await p.mouse.move(q.x, q.y); await p.mouse.down(); for (let i = 1; i <= 5; i++) { await p.mouse.move(q.x + (r.x - q.x) * i / 5, q.y + (r.y - q.y) * i / 5); await p.waitForTimeout(16); } await p.mouse.up(); await p.waitForTimeout(60); };
const hit = async (id) => { const s = await pruef(); return s.hits.find((h) => h.id === id); };
const press = async (id, ms = 100) => { const h = await hit(id); check(!!h, `Knopf „${id}“ ist da`); if (h) await tap(h, ms); };
const ort = (s, o) => s.plaetze.find((x) => x.c === o.c && x.s === o.s);
const start = async (data, stand) => {
  await p.evaluate(([data, stand]) => {
    const s = window.__save();
    if (stand) s.raetsel = { st: '', lauf: null, deko: 0, tut: 7, ...stand };
    window.__game.scene.getScenes(true)[0].scene.start('Raetsel', data);
  }, [data, stand]);
  await waitFor(() => p.evaluate((nr) => window.__game.scene.isActive('Raetsel') && (window.__raetsel.szene().pruef().nr === (nr ?? 0)), data.nr));
  await p.waitForTimeout(260);
};
/** Der nächste Zug des Lösers, mit den Punkten im Bild. */
const plan = () => p.evaluate(() => { const R = window.__raetsel, b = window.__raetsel.szene().pruef().brett; const w = R.loese(b, 60); return w?.length ? { n: w.length, z: R.alsZug(b, w[0]) } : null; });
const zug = async (z, wie = 'tipp') => { const s = await pruef(); const a = ort(s, z.von), c = ort(s, z.nach); if (wie === 'zieh') await drag(a, c); else { await tap(a, 30); await tap(c, 40); } };
/** Löst das offene Rätsel mit echten Tipps auf dem Bild. */
const loesen = async () => { let n = 0; for (; n < 60; n++) { const w = await plan(); if (!w || !w.n) break; await zug(w.z, n % 3 === 2 ? 'zieh' : 'tipp'); if ((await pruef()).ende) return n + 1; } return n; };
/** Liegt alles im Bild, und ist hochkant jede Schrift groß genug? */
const layout = async (what) => {
  const r = await p.evaluate(() => {
    const s = window.__raetsel.szene().pruef(); const g = window.__game.scale; const W = g.width, H = g.height;
    const aus = [...s.texte.filter((t) => t.x < -1 || t.y < -1 || t.x + t.w > W + 1 || t.y + t.h > H + 1).map((t) => t.t), ...s.hits.filter((h) => h.x < 0 || h.y < 0 || h.x > W || h.y > H).map((h) => h.id), ...s.kaesten.filter((k) => k.x < 0 || k.y < 0 || k.x + k.w > W || k.y + k.h > H).map(() => 'Fach')];
    // Beim Einblenden wächst manches noch: nur wirklich Kleines zählt.
    const klein = s.texte.filter((t) => t.px < (H > W ? 19.4 : 13)).map((t) => `${t.t} ${t.px.toFixed(1)}`);
    const uebereinander = s.kaesten.some((k, i) => s.kaesten.some((q, j) => j < i && k.x < q.x + q.w && q.x < k.x + k.w && k.y < q.y + q.h && q.y < k.y + k.h));
    return { aus, klein, uebereinander };
  });
  check(!r.aus.length && !r.uebereinander, `${what}: alles im Bild, nichts übereinander`, r);
  check(!r.klein.length, `${what}: Schrift groß genug`, r.klein);
  // Der Satz zum Lohn hält die Grenzen für neue Schrift ein: hochkant 20,4, quer 16.
  const lohn = await p.evaluate((ks) => {
    const s = window.__raetsel.szene().pruef(); const g = window.__game.scale; const saetze = ks.map((k) => window.__raetsel.rt(k));
    return s.texte.filter((t) => saetze.includes(t.t.replace(/\s+/g, ' ')) && t.px < (g.height > g.width ? 20.4 : 16)).map((t) => `${t.t} ${t.px.toFixed(1)}`);
  }, LOHN);
  check(!lohn.length, `${what}: Satz zum Lohn groß genug`, lohn);
};
const LOHN = ['Zwei Rätsel bringen heute Stadttaler.', 'Ein Rätsel bringt heute noch Stadttaler.', 'Stadttaler gibt es morgen wieder. Sterne zählen immer.'];
const drehen = async (v) => { await p.setViewportSize(v); await p.waitForTimeout(700); };

// ---------- 1. Alter Stand, Knopf im Titelbild ----------
await p.goto(URL0, {timeout: 150000});
await waitFor(() => p.evaluate(() => !!window.__raetsel && !!window.__save));
await p.evaluate(([k, l]) => { const s = JSON.parse(JSON.stringify(window.__save())); delete s.raetsel; Object.assign(s, { started: true, tutDone: true, day: 4, money: 200, stadt: 500, lang: l, music: 0, sound: 0 }); s.story = { ...s.story, asked: true, prolog: true }; localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, L]);
await p.goto(URL0, {timeout: 150000});
await p.waitForFunction(() => __game.scene.isActive('Menu') && !document.querySelector('#start')?.getClientRects().length, null, {timeout: 150000});
await p.waitForTimeout(900);
check(await p.evaluate(() => window.__save().raetsel?.st === ''), 'Alter Stand lädt, die Rätsel beginnen leer');
check((await p.evaluate(() => window.__i18n.checkTable())).length === 0, 'Tabellen der Texte vollständig');
const knopf = () => p.evaluate(() => { const o = window.__game.scene.getScene('Menu').children.getByName('raetsel'); return o ? { x: o.x, y: o.y } : null; });
await shot('0menu');
check(!!await knopf(), 'Knopf „Aufräum-Rätsel“ im Titelbild');
await tap(await knopf(), 900);
check((await active()).includes('Raetsel'), 'Der Knopf öffnet die Übersicht');

// ---------- 2. Übersicht ----------
let s = await pruef();
check(s.hits.filter((h) => /^nr/.test(h.id)).length === 10 && s.hits.filter((h) => /^nr/.test(h.id) && h.on).map((h) => h.id).join() === 'nr1', 'Zehn Kisten, nur die erste ist offen');
await layout('Übersicht');
await shot('1uebersicht');
await press('nr5', 200);
check((await pruef()).nr === 0 && (await active()).includes('Raetsel'), 'Eine geschlossene Kiste bleibt zu');
await press('rechts', 400);
check((await pruef()).seite === 1, 'Pfeil blättert zum nächsten Regal');
await press('links', 400);
await press('los', 700);
s = await pruef();
check(s.nr === 1 && s.blase, 'Los: Rätsel 1, und Jacki erklärt');
await layout('Rätsel 1');
await shot('2raetsel1');

// ---------- 3. Bedienung ----------
await start({ nr: 6 }, { st: '33333' });
s = await pruef();
check(!s.blase && s.zuege === 0, 'Wer die Erklärung kennt, bekommt keine mehr');
const uhr = await p.evaluate(() => JSON.stringify(window.__raetsel.szene().pruef().brett));
await p.waitForTimeout(500);
check(uhr === await p.evaluate(() => JSON.stringify(window.__raetsel.szene().pruef().brett)), 'Es läuft keine Uhr, nichts ändert sich von selbst');
let w = await plan();
const w0 = w.n;
await tap(ort(s, w.z.von), 60);
check(JSON.stringify((await pruef()).gewaehlt) === JSON.stringify(w.z.von), 'Antippen hebt die Ware an');
await tap(ort(s, w.z.von), 60);
check((await pruef()).gewaehlt === null, 'Noch einmal antippen stellt sie wieder hin');
await zug(w.z);
s = await pruef();
check(s.zuege === 1 && s.brett.f[w.z.nach.c][w.z.nach.s] !== -1 && s.brett.f[w.z.von.c][w.z.von.s] === -1, 'Zwei Tipps: Die Ware steht am neuen Platz, ein Zug', s.brett);
check((await stored()).raetsel.lauf.z.length === 1, 'Der Zug ist sofort gespeichert');
w = await plan();
check(w.n === w0 - 1, 'Der Weg ist einen Zug kürzer', w.n);
await zug(w.z, 'zieh');
check((await pruef()).zuege === 2, 'Ziehen geht genauso');
await p.waitForTimeout(350);
s = await pruef();
// Auf ein volles Fach oder daneben gezogen: Die Ware springt zurück.
const eine = s.plaetze.find((q) => (s.brett.f[q.c] ?? s.brett.a)[q.s] !== -1);
const vorher = JSON.stringify(s.brett);
await drag(eine, { x: eine.x, y: s.kaesten[0].y - 24 });
await p.waitForTimeout(250);
const vollesFach = s.brett.f.findIndex((r, c) => c !== eine.c && r.every((x) => x !== -1));
if (vollesFach >= 0) await drag(eine, ort(s, { c: vollesFach, s: 1 }));
await p.waitForTimeout(250);
s = await pruef();
check(JSON.stringify(s.brett) === vorher && s.zuege === 2 && s.gewaehlt === null, 'Daneben oder auf ein volles Fach gezogen: nichts passiert');
const bild = s.bild.find((q) => q.k === `${eine.c}.${eine.s}`);
check(Math.hypot(bild.x - eine.x, bild.y - eine.y) < 3, 'und die Ware steht wieder an ihrem Platz', bild);
await press('undo', 260);
s = await pruef();
check(s.zuege === 1, '„Zug zurück“ nimmt einen Zug zurück');
await press('tipp', 200);
s = await pruef();
const gut = await p.evaluate(() => { const R = window.__raetsel, q = R.szene().pruef(); return !!q.tipp && R.darf(q.brett, q.tipp); });
check(gut, 'Der Tipp zeigt einen Zug, der geht', s.tipp);
await shot('3tipp');
await press('tipp', 80);
check((await stored()).raetsel.lauf.t === 1, 'Zweimal gedrückt, ein Tipp gezählt');
// Drehen mittendrin
const brettVor = JSON.stringify((await pruef()).brett);
await drehen(VR);
s = await pruef();
check(s.nr === 6 && s.zuege === 1 && JSON.stringify(s.brett) === brettVor, 'Nach dem Drehen steht das Regal genauso da', s.zuege);
await layout('Gedreht');
await shot('4gedreht');
await drehen(VP);
check(JSON.stringify((await pruef()).brett) === brettVor, 'und zurückgedreht auch');
// Neu laden mittendrin
await p.goto(URL0, {timeout: 150000});
await p.waitForFunction(() => __game.scene.isActive('Menu') && !document.querySelector('#start')?.getClientRects().length, null, {timeout: 150000});
await p.waitForTimeout(300);
await start({ nr: 6 });
check(JSON.stringify((await pruef()).brett) === brettVor && (await pruef()).zuege === 1, 'Nach dem Neuladen auch');
await press('mix', 100);
await waitFor(async () => (await stored()).raetsel.lauf.mix === 1 && !(await pruef()).ende);
s = await pruef();
check(s.nr === 6 && s.zuege === 0 && JSON.stringify(s.brett) !== brettVor && (await stored()).raetsel.lauf.mix === 1, '„Neu mischen“: dasselbe Rätsel in anderer Ordnung');

// ---------- 4. Geschafft ----------
const vorKasse = (await stored()).stadt;
const n6 = await loesen();
await p.waitForTimeout(60);
s = await pruef();
let st = await stored();
check(s.ende && st.raetsel.st === '333333' && st.raetsel.lauf === null, `Rätsel 6 in ${n6} Zügen gelöst, drei Sterne`, { st: st.raetsel.st, par: s.par, n6 });
check(st.stadt === vorKasse + 15, 'Fünfzehn Taler liegen sofort in der Stadtkasse', [vorKasse, st.stadt]);
await waitFor(async () => !!(await hit('weiter')), 6000);
await waitFor(async () => (await pruef()).feier === 0, 6000);
// Die Feier endet, wenn die Münzen abheben. Das Zählwerk startet erst bei ihrer Ankunft.
const kassenstand = () => pruef().then(q => q.texte.some(t => t.t.replace(/\D/g, '') === String(st.stadt)));
await waitFor(kassenstand, 15000);
await layout('Schlussbild');
check(await kassenstand(), 'Die Stadtkasse im Bild hat hochgezählt');
await shot('5schluss');
await drehen(VR);
check((await stored()).stadt === st.stadt && !!(await hit('weiter')), 'Drehen auf dem Schlussbild zahlt nichts doppelt');
await layout('Schlussbild gedreht');
await drehen(VP);
await press('nochmal', 700);
s = await pruef();
check(s.nr === 6 && s.zuege === 0 && !s.ende, '„Nochmal“ stellt dasselbe Regal wieder hin');
await loesen();
await waitFor(async () => !!(await hit('uebersicht')), 6000);
check((await stored()).stadt === st.stadt, 'Noch einmal gelöst: keine Taler doppelt');
// Lohn: zwei Rätsel am Tag. Die Wiederholung eben hat nichts verbraucht.
const satz = (k) => p.evaluate((k) => window.__raetsel.rt(k), k);
const zeigt = async (k) => { const t = await satz(k); return (await pruef()).texte.some((x) => x.t.replace(/\s+/g, ' ') === t); };
const fertig = async () => { await waitFor(async () => !!(await hit('weiter')), 8000); await waitFor(async () => (await pruef()).feier === 0, 8000); };
await fertig();
check((await stored()).raetsel.bezahlt === 1 && !!(await hit('nochmal')), 'Wiederholen verbraucht nichts');
check(await zeigt('Ein Rätsel bringt heute noch Stadttaler.') && await zeigt('Deine Sterne hattest du schon.'), 'Schlussbild: ein Rätsel zahlt noch', (await pruef()).texte.map((t) => t.t));
await press('weiter', 700);
await loesen();
await fertig();
const nachZwei = (await stored()).stadt;
check(nachZwei === st.stadt + 15 && (await stored()).raetsel.bezahlt === 2, 'Das zweite Rätsel zahlt', [st.stadt, nachZwei]);
check(!!(await hit('nochmal')) && !!(await hit('uebersicht')), 'Nach zwei Zahlungen sind „Weiter“ und „Nochmal“ da');
await press('weiter', 700);
await loesen();
await fertig();
check((await stored()).stadt === nachZwei && (await stored()).raetsel.st.length === 8, 'Das dritte zählt für die Sterne und zahlt nichts', await stored().then((x) => [x.stadt, x.raetsel]));
check(await zeigt('Deine neuen Sterne zählen.') && await zeigt('Stadttaler gibt es morgen wieder. Sterne zählen immer.') && !!(await hit('weiter')) && !!(await hit('nochmal')), 'Schlussbild sagt: neue Sterne zählen, Taler morgen', (await pruef()).texte.map((t) => t.t));
await layout('Schlussbild ohne Taler');
await shot('5ohnetaler');
await drehen(VR);
await layout('Schlussbild ohne Taler gedreht');
await shot('5ohnetalerg');
await drehen(VP);
await press('uebersicht', 800);
check((await hit('los')).on && (await hit('nr6')).on && await zeigt('Stadttaler gibt es morgen wieder. Sterne zählen immer.'), 'Start und Kisten bleiben offen', (await pruef()).texte.map((t) => t.t));
await layout('Übersicht ohne Taler');
await shot('5uebersicht');
await drehen(VR);
await layout('Übersicht ohne Taler gedreht');
await shot('5uebersichtg');
await drehen(VP);
await tap(await hit('nr6'), 700);
check((await pruef()).nr === 6, 'Auch die Einzelkiste startet');
await press('zurueck', 700);
// Über Mitternacht liegen gelassen: Beim Zurückkommen in die App stimmt der Satz wieder.
await p.evaluate(() => { __town.clock = () => new Date(Date.now() + 86400000); document.dispatchEvent(new Event('visibilitychange')); });
await waitFor(() => zeigt('Zwei Rätsel bringen heute Stadttaler.'));
check(await zeigt('Zwei Rätsel bringen heute Stadttaler.'), 'Neuer Tag, zurück in der App: Der Satz ist neu', (await pruef()).texte.map((t) => t.t));
await tap(await hit('nr6'), 700);
await press('zurueck', 700);
check(await zeigt('Zwei Rätsel bringen heute Stadttaler.'), 'Am nächsten Tag zahlen wieder zwei', (await pruef()).texte.map((t) => t.t));
await press('los', 700);
check((await pruef()).nr === 9, '„Los“ geht zum nächsten Rätsel');
await loesen();
await fertig();
check((await stored()).stadt === nachZwei + 15 && (await stored()).raetsel.bezahlt === 1, 'Morgen zahlt es wieder', await stored().then((x) => [x.stadt, x.raetsel]));
await p.evaluate(() => { __town.clock = () => new Date(); });

// ---------- 5. Geschenk, Ablage, zweite Reihe ----------
await start({ nr: 10 }, { st: '333333333' });
await loesen();
await waitFor(async () => (await pruef()).feier > 0, 6000);
const q = await page({ x: 6, y: 400 });
await p.mouse.click(q.x, q.y);
await p.waitForTimeout(80);
check((await pruef()).feier === 0, 'Ein Tipp überspringt die Feier');
await p.waitForTimeout(500);
st = await stored();
check(st.raetsel.deko === 1 && st.city.built.milchkisten === 1, 'Zehn gelöst: Die Milchkisten liegen in der Bau-Leiste');
await layout('Schlussbild mit Geschenk');
await shot('6geschenk');
await press('uebersicht', 800);
s = await pruef();
check(s.nr === 0 && s.seite === 0 && s.hits.filter((h) => /^nr/.test(h.id) && h.on).length === 10, 'Zurück in der Übersicht: Alle zehn sind offen');
await start({ nr: 11 }, { st: '3333333333', deko: 1, tut: 1 });
s = await pruef();
check(s.brett.a.length > 0 && s.blase, 'Rätsel 11: Die Ablage ist neu, Jacki sagt es');
await shot('7ablage');
await start({ nr: 11 }, { st: '3333333333', deko: 1 });
await loesen();
check((await stored()).raetsel.st.length === 11, 'Rätsel mit Ablage gelöst');
await start({ nr: 28 }, { st: '3'.repeat(27), deko: 2, tut: 3 });
s = await pruef();
check(s.brett.h.some(Boolean) && s.blase, 'Zweite Reihe: Jacki erklärt sie');
await layout('Zweite Reihe');
await shot('8reihe');
await start({ nr: 28 }, { st: '3'.repeat(27), deko: 2 });
const hinten = s.brett.h.filter(Boolean).length;
let verkauft = false;
for (let i = 0; i < 40 && !verkauft; i++) { const x = await plan(); if (!x?.n) break; await zug(x.z); const t = await pruef(); verkauft = t.brett.h.filter(Boolean).length < hinten; if (t.ende) break; }
// Erst nach Ende der Fluganimation alle Positionen prüfen, auch bei gedrosseltem Browser.
const gleich = (b) => b.bild.every((x) => { const [c, i] = x.k.split('.').map(Number); const o = ort(b, { c, s: i }); return x.sorte === (b.brett.f[c] ?? b.brett.a)[i] && Math.hypot(o.x - x.x, o.y - x.y) < 3; });
await waitFor(async () => gleich(await pruef()), 20000);
s = await pruef();
check(verkauft && s.bild.length === s.brett.f.flat().concat(s.brett.a).filter((x) => x !== -1).length, 'Drei Gleiche vorn: verkauft, die hintere Reihe steht vorn', s.bild.length);
check(gleich(s), 'Bild und Brett sind gleich');
await loesen();
check((await stored()).raetsel.st.length === 28, 'Rätsel mit zweiter Reihe gelöst');

// ---------- 6. Großes Regal, endlos, weniger Bewegung ----------
await start({ nr: 80 }, { st: '3'.repeat(79), deko: 7 });
await layout('Größtes Regal');
await shot('9gross');
await start({ nr: 137 }, { st: '3'.repeat(136), deko: 13 });
s = await pruef();
check(s.nr === 137 && s.par > 10, 'Endlos weiter: Rätsel 137', s.par);
await start({ seite: 13 });
await layout('Endlose Übersicht');
await p.evaluate(() => { window.__save().calm = true; });
await start({ nr: 2 }, { st: '3' });
await loesen();
await waitFor(async () => !!(await hit('weiter')), 6000);
await waitFor(async () => (await pruef()).feier === 0, 6000);
check((await stored()).raetsel.st === '33', '„Weniger Bewegung“: gelöst und abgerechnet');
await p.evaluate(() => { window.__save().calm = false; window.__save().bigText = true; });
await start({}, { st: '3'.repeat(12), deko: 1 });
await layout('Große Schrift');
await press('zurueck', 800);
check((await active()).includes('Menu'), 'Zurück aus der Übersicht führt ins Hauptmenü');

// Karte als Hauptmenü: Der Eintrag steht im Menü der Karte.
await p.evaluate((k) => { const s = window.__save(); s.bigText = false; s.done = [...new Set([...(s.done ?? []), 'hof'])]; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
const eintrag = await p.evaluate(() => (window.__town.menu?.()?.items ?? []).map((i) => i.id));
const heim = await p.evaluate(() => window.__town.menu?.() !== null);
if (heim) check(eintrag.includes('raetsel'), 'Eintrag im Menü der Karte', eintrag);
const missing = await p.evaluate(() => [...window.__i18n.missing]);
check(missing.length === 0, 'Keine fehlenden Übersetzungen', missing);
await p.goto(`${URL0}?titel`, {timeout: 150000});
await waitFor(async () => (await active()).some((x) => x === 'Menu' || x === 'Map'), 20000);
await p.waitForTimeout(400);
check(!(await p.evaluate(() => window.__raetsel.offen())), 'Mit `?titel` gibt es keinen Knopf');
check(errs.length === 0, 'Keine Seitenfehler', errs.slice(0, 3));

console.log(fails.length ? `ROT: ${fails.length} Fehler: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
