// Zurück-Taste (Android), Escape (PC) und Taste B (Controller) seit 0.99.54, `src/zurueck.ts`:
// 1. Jede Tafel meldet sich an. Escape schließt genau die oberste, die Szene bleibt dieselbe.
// 2. Tafel über Tafel, Tafel in der Pause, „Tag abbrechen?“, Drehen bei offener Tafel (keine toten Einträge).
// 3. Jede Szene geht einen Schritt zurück: Laden, Bauhof, Wache, Sahne-Laden, Tages-Challenge, Rätsel, Titelbild, Karte.
// 4. Auf der leeren Karte meldet `__zurueck()` false (die App legt sich dann in den Hintergrund).
// 5. Türfahrt: Zweimal schnell drücken löst nur eine Fahrt aus. Feier des Tages: Die Taste gilt nicht.
// 6. Nichts lässt sich überspringen: Jackis Frage, Übergabe, Prolog beim ersten Mal, Einstieg. Vor der Schicht geht es hinaus, eine
//    Meisterprüfung oder Tages-Challenge zählt dann nicht, und der echte Spielstand ist wieder da.
// node tests/zurueck.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Bau)   Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { if (/Permissions check failed|NotAllowedError/.test(String(e))) return; errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
// Zählt, wie oft die Karte aufgebaut wird: für die Probe „nur eine Fahrt“.
await p.addInitScript(() => {
  window.__karten = 0;
  const t = setInterval(() => {
    const m = window.__game?.scene?.getScene?.('Map');
    if (!m) return;
    clearInterval(t);
    m.events.on('create', () => { window.__karten = (window.__karten || 0) + 1; });
  }, 5);
});
await p.goto(URL0);
await p.waitForTimeout(600);

// ---------- Spielstände ----------
const KEY = 'milchwerk-save-v2';
const shop = (o) => ({ day: 3, stars: 30, seen: 15, taler: 900, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 5000, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const MOMENTE = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'kueche'];
const STORY = { prolog: 'gesehen', later: 0, moments: MOMENTE, notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, lang: L, story: STORY, ...shop({}), ...o });
const city = {
  goals: [true, false, false, false, false, false, false], shipped: ['hof', 'dorf'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus'],
  made: {}, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {},
  kampf: { best: 3, stage: 4, seen: true, chests: [1, 0, 0] },
};
// Hofladen geschafft, Dorfladen läuft: Das Spiel beginnt auf der Karte.
// Mit Flaschenorgel und Milchmurmelbahn, damit sich beide Tafeln öffnen lassen.
// `hubSeen`: Ohne ihn öffnet sich beim ersten Blick auf die Karte die Begrüßung, und Jackis Frage kommt nicht.
const STADT = v3({ hubSeen: true, mode: 'dorf', day: 5, stars: 12, seen: 6, stadt: 40000, sahne: 4, miles: ['hof-sterne'], shops: { hof: shop({ taler: 300 }) }, city, perks: { orgel: 1 }, extra: { murmel: { dorf: 1 } } });

const G = 'window.__game';
const aktiv = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor').join(','));
const offen = () => p.evaluate(() => window.__tafel.offen());
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const warte = (ms) => p.waitForTimeout(ms);
const bis = (fn, arg = null, ms = 30000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const da = async (key) => {
  const ok = await bis((key) => { const g = window.__game; return g.scene.isActive(key) && g.scene.getScene(key).sys.settings.status === 5; }, key);
  if (!ok) console.log('BILD NOT FOUND', key, await aktiv());
  // Eine Tür, die noch aufgeht, schluckt die Taste.
  await bis(() => !window.__tafel.faehrt(), null, 8000);
  await warte(350);
  return ok;
};
const load = async (s, url = URL0) => {
  await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(url);
  await bis(() => !!window.__game && !!window.__tafel && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, 60000);
};
/** Zwei gezeichnete Bilder: Nach einem Druck zählt der nächste erst ab dem folgenden Bild, und ein voller Rechner braucht dafür länger als jede feste Wartezeit. */
const bilder = () => p.evaluate(() => new Promise((fertig) => { let k = 0; const e = window.__game.events, f = () => { if (++k >= 2) { e.off('poststep', f); fertig(); } }; e.on('poststep', f); setTimeout(fertig, 4000); }));
const esc = async (ms = 450) => { await bilder(); await p.keyboard.press('Escape'); await warte(ms); await bilder(); };
/** Der Haken der App. true: Es ist etwas passiert. */
const haken = async (ms = 450) => { await bilder(); const r = await p.evaluate(() => window.__zurueck()); await warte(ms); await bilder(); return r; };
const los = async (key, data) => { await p.evaluate(([key, data]) => { window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(key, data); }, [key, data]); await da(key); };
/** Liegt in der Szene noch etwas Tippbares über dem ganzen Bild (ab Tiefe 1000)? */
const verdeckt = (key) => p.evaluate((key) => {
  const s = window.__game.scene.getScene(key);
  const { width: W, height: H } = s.scale;
  return s.children.list.some((o) => !!o.input?.enabled && o.visible && o.depth >= 1000 && o.displayWidth >= W * 0.9 && o.displayHeight >= H * 0.9);
}, key);
/** Warten, bis keine Türfahrt mehr läuft: Währenddessen gilt die Taste nicht. */
const ruhe = async () => { await bis(() => !window.__tafel.faehrt(), null, 8000); };

// Öffnet eine Tafel, prüft die Anmeldung, drückt Escape, prüft: genau diese Tafel ist zu, die Szene ist dieselbe.
const tafel = async (key, name, auf, o = {}) => {
  const vor = await offen();
  const fehler = await p.evaluate(`(() => { const S = ${G}.scene.getScene('${key}'); try { ${auf}; return ''; } catch (e) { return String(e && e.stack || e).slice(0, 400); } })()`);
  await warte(o.warte ?? 350);
  const mit = await offen();
  check(!fehler && mit === vor + 1, `${key}: ${name} meldet sich an`, { fehler, vor, mit });
  if (o.dabei) await o.dabei();
  if (o.haken) check((await haken(o.zu ?? 450)) === true, `${key}: ${name}: der Haken der App meldet true`);
  else await esc(o.zu ?? 450);
  const nach = await offen();
  const szene = await aktiv();
  check(nach === vor && szene === key && !(await verdeckt(key)), `${key}: ${name} geht mit ${o.haken ? 'der Zurück-Taste' : 'Escape'} zu, die Szene bleibt`, { vor, nach, szene });
  if (o.danach) await o.danach();
};

// Zum Suchen eines Fehlers: NUR=4 (oder NUR=2,5) spielt nur diese Abschnitte, jeder beginnt dann mit einem frischen Stand auf der Karte.
const NUR = (process.env.NUR || '').split(',').filter(Boolean);
const teil = async (n) => {
  if (NUR.length && !NUR.includes(String(n))) return false;
  if (NUR.length) { await load(STADT); await da('Map'); }
  return true;
};

// ================= 1. Tafeln über der Karte =================
if (await teil(1)) {
await load(STADT);
await da('Map');
check((await aktiv()) === 'Map', 'Der Stand beginnt auf der Karte', await aktiv());
check((await offen()) === 0, 'Am Anfang ist keine Tafel angemeldet', await offen());
check((await haken()) === false && (await aktiv()) === 'Map', 'Leere Karte: __zurueck() meldet false, nichts passiert');
await esc();
check((await aktiv()) === 'Map' && (await offen()) === 0, 'Leere Karte: Escape tut nichts');

const KARTE = [
  ['Einstellungen', `window.__sehen.settings(S, {})`],
  ['Spielstände', `window.__tafel.slots(S, () => {})`],
  ['Erfolge', `window.__schmuck.openErfolge(S)`],
  ['Sehen und Bewegung', `window.__sehen.open(S, false)`],
  ['Erinnerungen', `window.__tafel.erinnerung(S)`],
  ['Flaschenorgel', `window.__orgel.open(S, {})`],
  ['Heute-Zettel', `window.__heute.open(S, {})`],
  ['Wochenkarte', `window.__heute.woche(S)`],
  ['Bitten der Kundschaft', `window.__bitten.open(S)`],
  ['Namen des Ladentiers', `window.__leben.openNamePicker(S, 'hof')`],
  ['Meisterprüfungen', `window.__meister.open(S, () => {})`],
  ['Notizbuch', `window.__album.notebook(S)`],
  ['Sammelheft', `window.__sammeln.open(S)`],
  ['Jackis Puzzle', `window.__sammeln.openPuzzle(S)`],
  ['Jackis Schmuck', `window.__schmuck.open(S)`],
  ['Statistik', `window.__tafel.stats(S)`],
  ['Team einteilen', `window.__tafel.team(S, () => {})`],
  ['Vorhaben', `window.__tafel.vorhaben(S, () => {}, () => {})`],
  ['Wachplan', `window.__tafel.wache(S, () => {})`],
];
for (const [name, auf] of KARTE) await tafel('Map', name, auf);
// Dieselben Tafeln über den Haken der App (Zurück-Taste am Handy), als Stichprobe.
for (const [name, auf] of KARTE.slice(0, 4)) await tafel('Map', name, auf, { haken: true });

// Tafeln mit eigenem Inhalt
await tafel('Map', 'Fest im Kalender', `window.__fest.open(S)`).catch((e) => check(false, 'Fest im Kalender', String(e)));
await tafel('Map', 'Volle Blätter', `const bl = window.__sammeln.BLAETTER || window.__sammeln.blaetterListe; window.__sammeln.openBlaetter(S, [(bl || [])[0]].filter(Boolean))`).catch((e) => check(false, 'Volle Blätter', String(e)));
await tafel('Map', 'Brief mit Geschenk', `const g = (window.__post.GESCHENKE || window.__post.geschenke || [])[0]; window.__post.openLetter(S, g)`).catch((e) => check(false, 'Brief', String(e)));

// Urkunde: Die Taste schließt erst, wenn der Knopf da ist.
{
  const vor = await offen();
  await p.evaluate(() => { window.__u = window.__tafel.urkunde(window.__game.scene.getScene('Map'), 1, { film: true }); });
  await warte(150);
  check((await offen()) === vor + 1, 'Map: Urkunde meldet sich an');
  await esc(200);
  check((await offen()) === vor + 1 && !(await p.evaluate(() => window.__u.fertig())), 'Map: Urkunde: Vor dem Stempel schließt die Taste sie nicht');
  await bis(() => window.__u.fertig(), null, 8000);
  await warte(300);
  await esc();
  check((await offen()) === vor && !(await verdeckt('Map')), 'Map: Urkunde geht zu, sobald ihr Knopf da ist');
}
// Postkarte von Oma Hanne: erst mit ihrem Knopf.
{
  const vor = await offen();
  await p.evaluate(() => { window.__pk = 0; window.__tafel.postkarte(window.__game.scene.getScene('Map'), window.__tafel.POSTCARDS[0], () => { window.__pk++; }); });
  await warte(200);
  check((await offen()) === vor, 'Map: Postkarte: Solange der Wagen fährt, ist sie nicht angemeldet');
  await esc(200);
  check((await p.evaluate(() => window.__pk)) === 0 && (await aktiv()) === 'Map', 'Map: Postkarte bleibt, solange der Wagen fährt');
  check(await bis((n) => window.__tafel.offen() === n, vor + 1, 5000), 'Map: Postkarte meldet sich an, sobald ihr Knopf da ist');
  await warte(450);
  await esc(700);
  check((await offen()) === vor && (await p.evaluate(() => window.__pk)) === 1, 'Map: Postkarte geht mit Escape ins Notizbuch', await p.evaluate(() => window.__pk));
}
// Tafeln aus HTML: Escape verbraucht die Tafel selbst, die Zurück-Taste kommt über den Haken.
{
  await p.evaluate(() => window.__rueckmeldung.open(window.__game.scene.getScene('Map')));
  await warte(300);
  check((await offen()) === 1 && (await p.evaluate(() => window.__rueckmeldung.isOpen())), 'Map: Rückmeldung (HTML) meldet sich an');
  await esc();
  check((await offen()) === 0 && !(await p.evaluate(() => window.__rueckmeldung.isOpen())), 'Map: Rückmeldung geht mit Escape zu und meldet sich ab');
  await p.evaluate(() => window.__rueckmeldung.open(window.__game.scene.getScene('Map')));
  await warte(300);
  check((await haken()) === true && (await offen()) === 0 && !(await p.evaluate(() => window.__rueckmeldung.isOpen())), 'Map: Rückmeldung geht mit der Zurück-Taste zu');
  await p.evaluate(() => { window.__sb = 0; window.__sichern.open(window.__game.scene.getScene('Map'), 1, () => { window.__sb++; }); });
  await warte(300);
  check((await offen()) === 1 && (await p.evaluate(() => window.__sichern.isOpen())), 'Map: Sicherung (HTML) meldet sich an');
  check((await haken()) === true && (await offen()) === 0 && (await p.evaluate(() => window.__sb)) === 1, 'Map: Sicherung geht mit der Zurück-Taste zu, der Aufrufer erfährt es einmal');
  await p.evaluate(() => window.__sichern.open(window.__game.scene.getScene('Map'), 1, () => { window.__sb++; }));
  await warte(300);
  await esc();
  check((await offen()) === 0 && (await p.evaluate(() => window.__sb)) === 2, 'Map: Sicherung geht mit Escape genau einmal zu', await p.evaluate(() => window.__sb));
}
}

// ================= 2. Tafel über Tafel, Drehen =================
if (await teil(2)) {
  await p.evaluate(() => { const S = window.__game.scene.getScene('Map'); window.__zu = 0; window.__sehen.settings(S, { onClose: () => { window.__zu++; } }); window.__album.notebook(S); window.__leben.openNamePicker(S, 'hof', undefined, 6200); });
  await warte(350);
  check((await offen()) === 3, 'Drei Tafeln übereinander sind angemeldet', await offen());
  await esc();
  check((await offen()) === 2 && !(await p.evaluate(() => window.__leben.pickerOpen?.() ?? false)), 'Escape schließt nur die oberste (Namensliste)');
  await esc();
  check((await offen()) === 1 && (await p.evaluate(() => window.__zu)) === 0, 'Dann das Notizbuch, die Einstellungen bleiben');
  await esc();
  check((await offen()) === 0 && (await p.evaluate(() => window.__zu)) === 1 && (await aktiv()) === 'Map', 'Dann die Einstellungen');
  check((await haken()) === false, 'Danach ist nichts mehr offen');
  // Zweimal im selben Bild: Es zählt nur einmal.
  await p.evaluate(() => { const S = window.__game.scene.getScene('Map'); window.__album.notebook(S); window.__tafel.stats(S); });
  await warte(350);
  const beide = await p.evaluate(() => [window.__zurueck(), window.__zurueck(), window.__tafel.offen()]);
  check(beide[0] === true && beide[1] === true && beide[2] === 1, 'Zwei Drücke im selben Bild schließen nur eine Tafel', beide);
  await esc();
  check((await offen()) === 0, 'Der nächste Druck schließt die zweite');

  // Blättern baut die Tafel neu auf: Es bleibt bei einer Anmeldung.
  await p.evaluate(() => window.__schmuck.openErfolge(window.__game.scene.getScene('Map'), 0));
  await warte(300);
  await p.evaluate(() => { const S = window.__game.scene.getScene('Map'); const alt = S.children.list.filter((o) => o.depth >= 5000); alt.forEach((o) => o.destroy()); window.__schmuck.openErfolge(S, 1, false); });
  await warte(200);
  check((await offen()) === 1, 'Nach dem Blättern ist die Tafel genau einmal angemeldet', await offen());
  await esc();
  check((await offen()) === 0 && !(await verdeckt('Map')), 'und geht mit einem Druck zu');

  // Drehen: Die Karte baut sich neu auf, die Tafeln sind weg, im Stapel bleibt nichts liegen.
  await p.evaluate(() => { const S = window.__game.scene.getScene('Map'); window.__sehen.settings(S, {}); window.__album.notebook(S); });
  await warte(300);
  check((await offen()) === 2, 'Vor dem Drehen: zwei Tafeln');
  await p.setViewportSize({ width: VH, height: VW });
  await warte(1600);
  await da('Map');
  const rest = await offen();
  const schleier = await verdeckt('Map');
  check(rest === (schleier ? rest : 0) && (!schleier || rest > 0), 'Nach dem Drehen liegt kein toter Eintrag im Stapel', { rest, schleier });
  for (let i = 0; i < 3 && (await offen()) > 0; i++) await esc();
  check((await offen()) === 0 && (await haken()) === false && (await aktiv()) === 'Map', 'Nach dem Drehen: alles zu, dann ist nichts mehr offen');
  // HTML-Tafel beim Drehen
  await p.evaluate(() => window.__rueckmeldung.open(window.__game.scene.getScene('Map')));
  await warte(300);
  await p.setViewportSize({ width: VW, height: VH });
  await warte(1600);
  await da('Map');
  const html = await p.evaluate(() => window.__rueckmeldung.isOpen());
  check((await offen()) === (html ? 1 : 0), 'HTML-Tafel beim Drehen: Anmeldung und Tafel stimmen überein', { html, offen: await offen() });
  if (html) await esc();
  check((await offen()) === 0 && !(await p.evaluate(() => window.__rueckmeldung.isOpen())), 'danach ist sie zu');
}

// ================= 3. Die Karte selbst =================
const M = `${G}.scene.getScene('Map')`;
if (await teil(3)) {
  await p.evaluate(`${M}.openCard('werk', false)`);
  await warte(400);
  check((await p.evaluate(`${M}.card && ${M}.card.id`)) === 'werk', 'Karte: Blatt des Milchwerks offen');
  check((await haken()) === true && (await p.evaluate(`${M}.card`)) === null && (await aktiv()) === 'Map', 'Karte: Zurück schließt das Blatt');
  await p.evaluate(`${M}.openMenu()`);
  await warte(400);
  const id = await p.evaluate(`${M}.card && ${M}.card.id`);
  await esc();
  check(id === 'menu' && (await p.evaluate(`${M}.card`)) === null, 'Karte: Escape schließt das Menü (früher blieb es offen)', id);
  // Tafel über dem Menü: erst die Tafel, dann das Menü.
  await p.evaluate(`${M}.openMenu(); window.__tafel.stats(${M})`);
  await warte(400);
  await esc();
  check((await offen()) === 0 && (await p.evaluate(`${M}.card && ${M}.card.id`)) === 'menu', 'Karte: Über dem Menü geht zuerst die Tafel zu');
  await esc();
  check((await p.evaluate(`${M}.card`)) === null, 'Karte: dann das Menü');
  // Bau-Modus
  await p.evaluate(`${M}.enterBuild()`);
  await warte(500);
  check((await p.evaluate(`${M}.building`)) === true, 'Karte: Bau-Modus an');
  await esc();
  check((await p.evaluate(`${M}.building`)) === false && (await aktiv()) === 'Map', 'Karte: Escape beendet den Bau-Modus');
  // Fotomodus
  await p.evaluate(`${M}.enterPhoto()`);
  await warte(500);
  check((await p.evaluate(`!!${M}.photo`)) === true, 'Karte: Fotomodus an');
  await esc();
  check((await p.evaluate(`!!${M}.photo`)) === false, 'Karte: Escape beendet den Fotomodus');
  // Namensfeld: Die Zurück-Taste verwirft die Eingabe, das Blatt bleibt.
  const name = (await sv()).city?.name ?? '';
  await p.evaluate(`${M}.openTown()`);
  await warte(400);
  await p.evaluate(`${M}.editName({ x: 100, y: 200, w: 300, h: 60 })`);
  await warte(200);
  await p.evaluate(() => { const el = document.querySelector('input[type=text]'); el.value = 'Anders'; });
  check((await p.evaluate(() => document.querySelectorAll('input[type=text]').length)) === 1, 'Karte: Namensfeld offen');
  check((await haken()) === true && (await p.evaluate(() => document.querySelectorAll('input[type=text]').length)) === 0, 'Karte: Zurück schließt das Namensfeld');
  check(((await sv()).city?.name ?? '') === name && (await p.evaluate(`${M}.card && ${M}.card.id`)) === 'stadt', 'Karte: Der Name bleibt wie vorher, das Blatt bleibt offen', (await sv()).city?.name);
  await p.evaluate(`${M}.editName({ x: 100, y: 200, w: 300, h: 60 })`);
  await warte(200);
  await p.evaluate(() => { const el = document.querySelector('input[type=text]'); el.value = 'Anders'; el.focus(); });
  await esc();
  check((await p.evaluate(() => document.querySelectorAll('input[type=text]').length)) === 0 && ((await sv()).city?.name ?? '') === name && (await p.evaluate(`${M}.card && ${M}.card.id`)) === 'stadt', 'Karte: Escape im Namensfeld verwirft nur die Eingabe (wie bisher)');
  await esc();
  check((await p.evaluate(`${M}.card`)) === null, 'Karte: der nächste Druck schließt das Blatt');
  check((await haken()) === false, 'Karte: danach ist nichts mehr offen');
}

// ================= 4. Szenen: ein Schritt zurück =================
if (await teil(4)) {
  // Laden (Besuch über die Karte): durch die Tür zurück, zweimal schnell löst nur eine Fahrt aus.
  await los('Shop', { visit: true });
  await ruhe();
  const vor = await p.evaluate(() => window.__karten);
  const r = await p.evaluate(() => [window.__zurueck(), window.__zurueck()]);
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  await warte(300);
  await p.keyboard.press('Escape');
  check(r[0] === true && r[1] === true, 'Laden: Zurück meldet true, auch der zweite Druck', r);
  await da('Map');
  await ruhe();
  await warte(900);
  check((await aktiv()) === 'Map' && (await p.evaluate(() => window.__karten)) === vor + 1, 'Laden: Fünfmal schnell gedrückt, eine Fahrt zur Karte', { karten: await p.evaluate(() => window.__karten), vor });
  check((await p.evaluate(`${M}.card`)) === null && (await offen()) === 0, 'Laden: Auf der Karte ist danach nichts aufgegangen');

  // Tafeln im Laden
  await los('Shop', { visit: true });
  await ruhe();
  await tafel('Shop', 'Vorschau eines Looks', `S.tafel.preview(null)`);
  await tafel('Shop', 'Ausstattung', `S.ausstattung()`);
  await tafel('Shop', 'Atelier', `S.einrichten()`);
  await tafel('Shop', 'Markt geschafft', `S.showDone()`);
  await tafel('Shop', 'Milchmurmelbahn', `S.bahn = true; S.scene.restart(S.stats)`, { warte: 1200 });
  check((await aktiv()) === 'Shop', 'Laden: nach allen Tafeln noch im Laden', await aktiv());
  // Ein Abend mit Feier: Solange sie läuft, gilt die Taste nicht.
  const stats = await p.evaluate(() => ({ ...window.__game.scene.getScene('Shop').stats, visit: false, served: 12, earned: 300, stars: 2, sorted: 20, tidy: 20 }));
  // Ohne Rückgabe: Sonst schriebe der Browser die ganze Szene als Antwort auf, und die Feier wäre vorbei.
  await p.evaluate((stats) => { window.__game.scene.getScene('Shop').scene.start('Shop', stats); }, stats);
  await bis(() => !!window.__game.scene.getScene('Shop').feier?.laeuft, null, 6000);
  const lief = await p.evaluate(() => !!window.__game.scene.getScene('Shop').feier?.laeuft);
  const rf = await p.evaluate(() => window.__zurueck());
  await warte(300);
  check(lief && rf === true && (await aktiv()) === 'Shop' && (await p.evaluate(() => !!window.__game.scene.getScene('Shop').feier?.laeuft)), 'Laden: Während der Feier des Tages gilt die Taste nicht (true, nichts passiert)', { lief, rf });
  await p.evaluate(() => { const f = window.__game.scene.getScene('Shop').feier; if (f?.laeuft) f.ueberspringen(); });
  await warte(600);
  await tafel('Shop', 'Der ganze Tag', `S.feier.zeigeAlles()`);
  await ruhe();
  await esc(200);
  await da('Map');
  check((await aktiv()) === 'Map', 'Laden: Nach der Feier führt Escape zur Karte', await aktiv());
  await ruhe(); await warte(700);

  // Bauhof: erst die Liste, dann hinaus.
  await los('Bauhof', { back: 'Map', quiet: true });
  await p.evaluate(() => { const s = window.__game.scene.getScene('Bauhof'); s.openList(s.guideTab ? s.guideTab() : undefined); });
  await warte(400);
  const liste = await p.evaluate(() => window.__game.scene.getScene('Bauhof').listObjs.length);
  await esc();
  check(liste > 0 && (await p.evaluate(() => window.__game.scene.getScene('Bauhof').listObjs.length)) === 0 && (await aktiv()) === 'Bauhof', 'Bauhof: Escape schließt zuerst die Liste', liste);
  await esc(200);
  await da('Map');
  check((await aktiv()) === 'Map', 'Bauhof: dann geht es zur Karte', await aktiv());
  await ruhe(); await warte(700);

  // Milchwache: erst die Tafel, dann hinaus.
  await los('Battle', { quiet: true });
  await p.evaluate(() => { const s = window.__game.scene.getScene('Battle'); s.closeSheet(); s.openSheet('Probe', 400); });
  await warte(300);
  await esc();
  check((await p.evaluate(() => window.__game.scene.getScene('Battle').sheetObjs.length)) === 0 && (await aktiv()) === 'Battle', 'Wache: Escape schließt zuerst die Tafel');
  await esc(200);
  await da('Map');
  check((await aktiv()) === 'Map', 'Wache: dann geht es zur Karte', await aktiv());
  await ruhe(); await warte(700);

  // Sahne-Laden, Tages-Challenge, Rätsel
  await los('Sahne');
  await esc(200); await da('Map');
  check((await aktiv()) === 'Map', 'Sahne-Laden: Escape führt zur Karte', await aktiv());
  await los('Tages');
  check((await haken(200)) === true, 'Tages-Challenge: Zurück meldet true');
  await da('Map');
  check((await aktiv()) === 'Map', 'Tages-Challenge: zurück zur Karte', await aktiv());
  await los('Raetsel', {});
  await esc(200); await da('Map');
  check((await aktiv()) === 'Map', 'Rätsel: aus der Übersicht zur Karte', await aktiv());
  await los('Raetsel', { nr: 1, quiet: true });
  const imRaetsel = await p.evaluate(() => window.__game.scene.getScene('Raetsel').d?.nr ?? 0);
  await esc(200); await da('Raetsel');
  const uebersicht = await p.evaluate(() => window.__game.scene.getScene('Raetsel').d?.nr ?? 0);
  check((await aktiv()) === 'Raetsel' && (!imRaetsel || !uebersicht), 'Rätsel: aus dem Rätsel erst in die Übersicht', { imRaetsel, uebersicht });
  await esc(200); await da('Map');
  check((await aktiv()) === 'Map', 'Rätsel: dann zur Karte', await aktiv());

  // Titelbild mit Karte: zur Karte.
  await los('Menu');
  await esc(200); await da('Map');
  check((await aktiv()) === 'Map', 'Titelbild mit Karte: Escape führt zur Karte', await aktiv());

  // Vor dem geschafften Hofladen ist das Titelbild das Hauptmenü. Ab 10 Sternen führt es zur Karte: Die Taste macht überall dasselbe wie der
  // Knopf unten oder oben links, also Laden, Karte, Titelbild, und dort ist nichts mehr offen.
  await load(v3({ hubSeen: true, day: 6, stars: 14, seen: 14 }));
  await da('Menu');
  check((await haken()) === false && (await aktiv()) === 'Menu', 'Vor dem Hofladen-Ziel: Im Titelbild ist nichts offen (false)', await aktiv());
  await los('Map'); await warte(900);
  await los('Shop', { visit: true }); await ruhe();
  const knopf = await p.evaluate(() => { const g = []; const lauf = (o) => { if (o.text) g.push(o.text); o.list?.forEach(lauf); }; window.__game.scene.getScene('Shop').children.list.forEach(lauf); return g.some((t) => /^(Zur Karte|To the map|Al mapa|На карту)$/.test(t)); });
  const l1 = await haken(); await da('Map'); await ruhe(); await warte(900);
  check(knopf && l1 === true && (await aktiv()) === 'Map', 'Vor dem Hofladen-Ziel: Aus dem Laden geht es zur Karte wie mit dem Knopf', { knopf, l1, aktiv: await aktiv() });
  await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); if (m.card) m.closeCard(false); });
  const l2 = await haken(); await da('Menu');
  check(l2 === true && (await aktiv()) === 'Menu', 'Vor dem Hofladen-Ziel: Auf der Karte führt die Taste ins Titelbild wie „Zurück“', { l2, aktiv: await aktiv() });
  await load(STADT); await da('Map');
}

// ================= 5. Spieltag =================
const beginDay = async () => {
  for (let k = 0; k < 8; k++) {
    const st = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); if (s.running) return null; const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; });
    if (!st) break;
    const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, st);
    await p.mouse.click(q.x, q.y); await warte(450);
  }
  return bis(() => window.__game.scene.getScene('Game').running === true, null, 15000);
};
const S = `${G}.scene.getScene('Game')`;
if (await teil(5)) {
  // Vor der Schicht: hinaus, der Tag hat noch nicht begonnen.
  const vorher = await sv();
  await los('Game');
  check((await p.evaluate(`${S}.startOpen`)) > 0, 'Spieltag: Die Tafel vor der Schicht ist offen');
  await esc(200); await da('Map');
  const nachher = await sv();
  check((await aktiv()) === 'Map' && nachher.day === vorher.day && nachher.taler === vorher.taler && nachher.stars === vorher.stars, 'Spieltag: Escape vor der Schicht führt zur Karte, Tag und Kasse bleiben', [nachher.day, nachher.taler]);

  // Meisterprüfung vor Schichtbeginn: Sie zählt nicht.
  await p.evaluate(() => { const s = window.__save(); s.shops = s.shops || {}; });
  const tries = (await sv()).meister?.tries ?? 0;
  const pid = await p.evaluate(() => { const m = window.__meister; const id = (m.PRUEFUNGEN || [])[0]?.id; if (id) m.sondertag.startPruefung(id); return id || ''; });
  await los('Game');
  const exam = await p.evaluate(`${S}.exam`);
  check(!!pid && exam === pid, 'Meisterprüfung: Der Spieltag beginnt als Prüfung', { pid, exam });
  check((await haken(200)) === true, 'Meisterprüfung: Zurück vor der Schicht meldet true');
  await da('Map');
  check((await p.evaluate(() => window.__meister.sondertag.sondertag())) === null && ((await sv()).meister?.tries ?? 0) === tries, 'Meisterprüfung: Sie ist abgesagt und kostet keinen Versuch', (await sv()).meister);
  await los('Game');
  check((await p.evaluate(`${S}.exam`)) === '', 'Meisterprüfung: Der nächste Spieltag ist wieder ein gewöhnlicher');
  await esc(200); await da('Map');

  // Tages-Challenge vor Schichtbeginn: Der echte Spielstand ist wieder da.
  const echt = await sv();
  await p.evaluate(() => { const m = window.__meister; m.sondertag.startTages(m.tages.tagesPlan(m.today())); });
  const kopie = await sv();
  await los('Game');
  check(kopie.taler === 0 && (await p.evaluate(`${S}.chalDate`)) !== '', 'Tages-Challenge: gespielt wird auf der Kopie', [kopie.taler, kopie.mode]);
  await esc(200); await da('Map');
  const wieder = await sv();
  check((await p.evaluate(() => window.__meister.sondertag.sondertag())) === null && wieder.taler === echt.taler && wieder.mode === echt.mode && wieder.day === echt.day && wieder.stars === echt.stars && wieder.stadt === echt.stadt,
    'Tages-Challenge: Escape vor der Schicht gibt den echten Spielstand zurück', [wieder.taler, wieder.mode, wieder.day, wieder.stars]);
  check(JSON.stringify(wieder.tages ?? null) === JSON.stringify(echt.tages ?? null), 'Tages-Challenge: Es ist kein Ergebnis eingetragen');

  // In der Schicht: Pause an und aus, Tafel in der Pause, „Tag abbrechen?“.
  await los('Game');
  check(await beginDay(), 'Spieltag: Die Schicht läuft');
  await esc();
  check((await p.evaluate(`${S}.paused`)) === true && (await offen()) === 1, 'Schicht: Escape pausiert, die Pause-Tafel ist angemeldet', await offen());
  await esc();
  check((await p.evaluate(`${S}.paused`)) === false && (await p.evaluate(`${S}.running`)) === true && (await offen()) === 0, 'Schicht: Escape schließt die Pause, es geht weiter');
  check((await haken()) === true && (await p.evaluate(`${S}.paused`)) === true, 'Schicht: Die Zurück-Taste pausiert');
  await p.evaluate(`window.__album.notebook(${S})`);
  await warte(300);
  check((await offen()) === 2, 'Pause: Notizbuch über der Pause-Tafel');
  check((await haken()) === true && (await offen()) === 1 && (await p.evaluate(`${S}.paused`)) === true, 'Pause: Zurück schließt nur das Notizbuch, die Pause bleibt');
  await p.evaluate(`window.__rueckmeldung.open(${S})`);
  await warte(300);
  check((await haken()) === true && (await offen()) === 1 && (await p.evaluate(`${S}.paused`)) === true, 'Pause: Zurück schließt nur die Rückmeldung, die Pause bleibt');
  // Tag abbrechen? Die Frage geht weg, die Pause bleibt.
  await p.evaluate(`${S}.children.getByName('tag-abbrechen').emit('pointerup', { id: 1 }) `).catch(() => {});
  const frage = async () => p.evaluate(`!!${S}.children.getByName('abbruch-ja')`);
  if (!(await frage())) {
    const at = await p.evaluate(`(() => { const o = ${S}.children.getByName('tag-abbrechen'); const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; })()`);
    await p.mouse.click(at.x, at.y); await warte(400);
  }
  check(await frage(), 'Pause: Die Frage „Tag wirklich abbrechen?“ steht da');
  await esc();
  check(!(await frage()) && (await offen()) === 1 && (await p.evaluate(`${S}.paused`)) === true && (await aktiv()) === 'Game', 'Pause: Escape nimmt nur die Frage weg, der Tag läuft nicht ab');
  await esc();
  check((await offen()) === 0 && (await p.evaluate(`${S}.paused`)) === false && (await aktiv()) === 'Game', 'Pause: der nächste Druck schließt die Pause');
  // Namensliste des Ladentiers hält die Schicht an: Zurück schließt sie, die Schicht läuft weiter.
  await p.evaluate(`(() => { const s = ${S}; const weiter = s.hold(); window.__leben.openNamePicker(s, 'hof', weiter); })()`);
  await warte(300);
  check((await p.evaluate(`${S}.paused`)) === true && (await offen()) === 1, 'Schicht: Namensliste hält die Schicht an');
  await esc();
  check((await p.evaluate(`${S}.paused`)) === false && (await p.evaluate(`${S}.running`)) === true && (await offen()) === 0, 'Schicht: Escape schließt die Namensliste, es geht weiter');
  // Drehen in der Pause: kein toter Eintrag.
  await esc();
  check((await p.evaluate(`${S}.paused`)) === true && (await offen()) === 1, 'Schicht: wieder Pause');
  await p.setViewportSize({ width: VH, height: VW });
  await warte(2200);
  const gedreht = { offen: await offen(), paused: await p.evaluate(`${S}.paused`), running: await p.evaluate(`${S}.running`), schleier: await verdeckt('Game') };
  check(gedreht.offen === (gedreht.schleier ? 1 : 0), 'Drehen in der Pause: Stapel und Bild stimmen überein', gedreht);
  await esc(600);
  const danach = { offen: await offen(), paused: await p.evaluate(`${S}.paused`), running: await p.evaluate(`${S}.running`), aktiv: await aktiv() };
  check(danach.aktiv === 'Game' && danach.offen <= 1 && (danach.paused ? danach.offen === 1 : danach.running), 'Drehen in der Pause: Escape wirkt danach wie immer', danach);
  await p.setViewportSize({ width: VW, height: VH });
  await warte(2200);
  for (let i = 0; i < 2 && (await offen()) > 0; i++) await esc();
  // Feierabend: Die Taste gilt nicht.
  await p.evaluate(`${S}.ended = true`);
  check((await haken()) === true && (await p.evaluate(`${S}.paused`)) === false && (await offen()) === 0, 'Feierabend: Die Taste gilt nicht');
  await p.evaluate(`${S}.ended = false`);
}

// ================= 6. Nichts überspringen =================
if (await teil(6)) {
  // Jackis Frage (alter Stand ohne Prolog): Die Taste tut nichts, auch wenn darunter eine Tafel läge.
  await load({ ...STADT, story: { ...STORY, prolog: 'angeboten' } });
  await da('Map');
  // Die Karte fragt nur, wenn sonst nichts ansteht: hier direkt. Auf einem schnellen Rechner liegt der Gruß „hallo“ schon da, der geht vorher zu.
  await warte(1200);
  await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); if (!window.__story.bubbles().some((b) => b.open && b.sperrt)) { if (m.card) m.closeCard(false); m.storyOffer(); } });
  await warte(500);
  const fragt = await p.evaluate(() => window.__story.bubbles().filter((b) => b.open && b.sperrt).length);
  check(fragt === 1, 'Jackis Frage steht auf der Karte', fragt);
  await p.evaluate(() => window.__tafel.stats(window.__game.scene.getScene('Map')));
  await warte(300);
  check((await haken()) === false && (await offen()) === 1 && (await p.evaluate(() => window.__story.bubbles().filter((b) => b.open && b.sperrt).length)) === 1, 'Jackis Frage: Zurück meldet false, Frage und Tafel bleiben');
  await esc();
  check((await offen()) === 1 && (await p.evaluate(() => window.__story.bubbles().filter((b) => b.open).length)) === 1 && (await sv()).story.prolog === 'angeboten', 'Jackis Frage: Escape beantwortet sie nicht');
  // Eine Tafel der Seite liegt über allem, auch über Jackis Frage: sie geht zuerst zu.
  await p.evaluate(() => window.__rueckmeldung.open(window.__game.scene.getScene('Map')));
  await warte(300);
  check((await offen()) === 2 && (await haken()) === true && (await offen()) === 1 && !(await p.evaluate(() => window.__rueckmeldung.isOpen())) && (await p.evaluate(() => window.__story.bubbles().filter((b) => b.open && b.sperrt).length)) === 1, 'Jackis Frage: die Rückmeldung darüber geht zu, die Frage bleibt');

  // Übergabe an die Stadt: Schritt 1, Jacki zeigt die Straße hinauf.
  await load({ ...STADT, story: { ...STORY, handover: 1 } });
  await da('Map');
  await warte(1500);
  const h0 = (await sv()).story.handover;
  const r1 = await haken();
  await esc(); await esc();
  check(r1 === false && (await sv()).story.handover === h0 && (await aktiv()) === 'Map', 'Übergabe: Die Taste überspringt keinen Schritt', { r1, h0, h: (await sv()).story.handover });
  await load({ ...STADT, story: { ...STORY, handover: 2 } });
  await da('Map');
  await bis(() => window.__game.scene.getScene('Map').card?.id === 'stadt', null, 6000);
  await warte(600);
  await esc();
  const h2 = (await sv()).story.handover;
  check((await aktiv()) === 'Map' && h2 !== 99, 'Übergabe (Name): Escape schließt das Blatt wie sein Knopf, die Übergabe ist nicht übersprungen', h2);

  // Neues Spiel: Titelbild ohne Karte, Prolog beim ersten Mal, Einstieg.
  await load(null);
  await da('Menu');
  check((await haken()) === false && (await aktiv()) === 'Menu', 'Neues Spiel: Im Titelbild ist nichts offen (false)');
  await esc();
  check((await aktiv()) === 'Menu', 'Neues Spiel: Escape im Titelbild tut nichts');
  await p.evaluate(() => window.__sehen.settings(window.__game.scene.getScene('Menu'), { menu: true }));
  await warte(300);
  await esc();
  check((await offen()) === 0 && (await aktiv()) === 'Menu', 'Titelbild: Escape schließt die Einstellungen');
  await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.start('Prolog', { next: 'Game' }); });
  await da('Prolog');
  const seite = await p.evaluate(() => window.__game.scene.getScene('Prolog').page);
  check((await haken()) === false, 'Prolog beim ersten Mal: Zurück meldet false');
  await esc();
  check((await aktiv()) === 'Prolog' && (await p.evaluate(() => window.__game.scene.getScene('Prolog').page)) === seite && !(await p.evaluate(() => window.__game.scene.getScene('Prolog').over)), 'Prolog beim ersten Mal: Er läuft weiter, auf derselben Seite');
  await p.evaluate(() => window.__game.scene.getScene('Prolog').finish());
  await da('Game');
  await warte(800);
  const tut0 = await p.evaluate(`({ tut: !!${S}.tut, done: window.__save().tutDone })`);
  check(tut0.done === false, 'Einstieg: Der geführte Einstieg läuft', tut0);
  await esc();
  const tut1 = await p.evaluate(`({ paused: ${S}.paused, done: window.__save().tutDone, aktiv: ${G}.scene.isActive('Game') })`);
  check(tut1.done === false && tut1.aktiv, 'Einstieg: Escape überspringt ihn nicht', tut1);
  if (tut1.paused) { await esc(); check((await p.evaluate(`${S}.paused`)) === false && (await offen()) === 0, 'Einstieg: Die Pause geht wieder zu, wie bisher'); }

  // Prolog noch einmal ansehen (über einer Szene): Zurück beendet ihn, die Szene darunter geht weiter.
  await load(STADT);
  await da('Map');
  await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.scene.pause(); m.scene.launch('Prolog', { back: 'Map' }); });
  await da('Prolog');
  check((await haken()) === true, 'Prolog noch einmal: Zurück meldet true');
  await da('Map');
  check((await aktiv()) === 'Map', 'Prolog noch einmal: zurück auf der Karte', await aktiv());
}

// ================= 7. Eröffnung des Milchwerks, Mitfahrt, Wache gedreht =================
if (await teil(7)) {
  // Das Band am Milchwerk: Vor dem Schnitt lässt sich das Fest nicht wegdrücken (es kommt nur einmal).
  await load(STADT); await da('Map'); await warte(1200);
  const fest = () => p.evaluate(() => { const m = window.__game.scene.getScene('Map'); const n = (x) => !!m.children.getByName(x); return { box: !!m.festBox, schnitt: n('fest:schnitt'), weiter: n('fest:weiter'), go: m.festGo }; });
  await p.evaluate(`${M}.fest()`);
  await warte(400);
  const f0 = await fest();
  check(f0.box && f0.schnitt && !f0.weiter, 'Eröffnung: Das Band hängt, „Weiterspielen“ gibt es noch nicht', f0);
  const h1 = await haken(), f1 = await fest();
  check(h1 === true && f1.box && f1.schnitt && !f1.weiter, 'Eröffnung: Zurück vor dem Schnitt lässt das Fest stehen', { h1, f1 });
  await esc();
  await p.evaluate(() => window.__zurueck()); await p.evaluate(() => window.__zurueck()); await warte(300);
  const f2 = await fest();
  check(f2.box && f2.schnitt && !f2.weiter, 'Eröffnung: auch Escape und mehrere Drücke nicht', f2);
  // Das Band durchschneiden. Gleich danach blendet der Knopf noch ein: Die Taste gilt weiter nicht.
  const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + (o?.x ?? 0) * k, y: r.top + (o?.y ?? 0) * k }; }, f2.go);
  await p.mouse.click(q.x, q.y);
  await warte(120);
  const h3 = await p.evaluate(() => window.__zurueck()); await warte(60); const f3 = await fest();
  check(h3 === true && f3.box, 'Eröffnung: Solange „Weiterspielen“ einblendet, bleibt das Fest', { h3, f3 });
  await bis(() => { const w = window.__game.scene.getScene('Map').children.getByName('fest:weiter'); return !!w && !!w.input?.enabled; }, null, 8000);
  await warte(200);
  const f4 = await fest();
  check(f4.box && f4.weiter, 'Eröffnung: Nach dem Schnitt steht „Weiterspielen“ da', f4);
  const h5 = await haken(), f5 = await fest();
  check(h5 === true && !f5.box, 'Eröffnung: Jetzt beendet Zurück das Fest wie der Knopf', { h5, f5 });

  // Mitfahrt in der Seilbahn: Zurück steigt aus wie ein Tipp, erst danach ist nichts mehr offen.
  const BAHN = JSON.parse(JSON.stringify(STADT));
  BAHN.city.extra = { anbau: 0, glanz: [0, 0, 0, 0, 0, 0, 0], seil: [2, 2, 2, 1, 0, 0, 0] };
  BAHN.city.goals = [true, true, true, true, false, false, false]; BAHN.won = true; BAHN.city.fest = true;
  // Alle Urkunden sind gelesen: Sonst legt sich eine auf die ruhige Karte, sobald die Mitfahrt vorbei ist.
  BAHN.extra = { ...BAHN.extra, urkunde: 99 };
  await load(BAHN); await da('Map'); await warte(1500);
  // Was die Karte von selbst zeigt, erst weg.
  for (let i = 0; i < 12; i++) { await warte(500); await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); if (m.festBox) m.endFest(); if (m.card) m.closeCard(false); }); }
  const bahn = () => p.evaluate(() => { const m = window.__game.scene.getScene('Map'); return { faehrt: !!m.seilbahn.probe().faehrt, flaeche: !!m.children.getByName('fahrtflaeche'), fly: !!m.fly, card: m.card?.id ?? null, busy: m.busy }; });
  for (const weg of ['Zurück', 'Escape']) {
    await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); if (m.card) m.closeCard(false); m.seilbahn.starte([{ q: 0, vor: true }], false); });
    await warte(900);
    const v = await bahn();
    check(v.faehrt && v.flaeche && !v.card, `Seilbahn: Die Mitfahrt läuft (${weg})`, v);
    const r = weg === 'Zurück' ? await haken(700) : (await esc(700), true);
    const n = await bahn();
    check(r === true && !n.faehrt && !n.flaeche && !n.fly && (await aktiv()) === 'Map', `Seilbahn: ${weg} steigt aus`, { r, n });
    check((await haken()) === false, `Seilbahn: danach ist nichts mehr offen (${weg})`);
  }
  // Die Rundfahrt beim Stadtfest geht denselben Weg (`buehne().fahrt`).
  await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); window.__ende = 0; m.buehne().fahrt(() => { window.__ende++; }); });
  await warte(300);
  const r1 = await haken();
  check(r1 === true && (await p.evaluate(() => window.__ende)) === 1 && !(await bahn()).fly, 'Rundfahrt: Zurück beendet sie genau einmal', { r1, ende: await p.evaluate(() => window.__ende) });
  // Ein gewöhnlicher Kameraflug ist nichts Offenes: Die Taste lässt ihn laufen.
  await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.flyTo(m.view.x + 200, m.view.y + 100, m.view.z, 4000); });
  await warte(300);
  const flug = (await bahn()).fly;
  const r2 = await haken(100);
  check(flug && r2 === false && (await bahn()).fly, 'Kameraflug: Zurück meldet „nichts offen“ und bricht ihn nicht ab', { flug, r2 });
  await p.evaluate(() => window.__game.scene.getScene('Map').stopFly());

  // Milchwache gedreht mit echter Tafel: kein toter Schließer, ein Druck führt zur Karte.
  for (const auto of [false, true]) {
    await load(STADT); await da('Map');
    await p.setViewportSize({ width: VW, height: VH });
    await warte(400);
    await los('Battle', { quiet: true });
    await p.evaluate(() => { const s = window.__game.scene.getScene('Battle'); s.k().auto = false; s.powerSheet(); });
    await warte(400);
    const wache = () => p.evaluate(() => { const s = window.__game.scene.getScene('Battle'); return { teile: s.sheetObjs.length, zu: !!s.sheetZu, busy: s.busy }; });
    const w0 = await wache();
    check(w0.teile > 0 && w0.zu, `Wache: Tafel offen vor dem Drehen${auto ? ' (Auto: an)' : ''}`, w0);
    await p.setViewportSize({ width: VH, height: VW });
    await warte(1800);
    await da('Battle');
    if (auto) await p.evaluate(() => { window.__game.scene.getScene('Battle').k().auto = true; });
    const w1 = await wache();
    check(!!w1.teile === w1.zu, `Wache: Nach dem Drehen passen Tafel und Schließer zusammen${auto ? ' (Auto: an)' : ''}`, w1);
    // Hat das Drehen die Tafel neu gebaut, geht sie zuerst zu.
    if (w1.teile) await esc();
    const w2 = await wache();
    const r = await haken(200);
    const w3 = await wache();
    check(r === true && !w3.busy, `Wache: Der Druck nach dem Drehen startet keinen Kampf${auto ? ' (Auto: an)' : ''}`, { w2, w3 });
    await da('Map');
    check((await aktiv()) === 'Map', `Wache: Ein Druck nach dem Drehen führt zur Karte${auto ? ' (Auto: an)' : ''}`, await aktiv());
    await p.setViewportSize({ width: VW, height: VH });
    await warte(1600);
    await da('Map');
  }
}

await b.close();
console.log('errors', JSON.stringify(errs.slice(0, 5)));
console.log(fails.length || errs.length ? `FEHLER (${fails.length + errs.length}): ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length || errs.length ? 1 : 0);
