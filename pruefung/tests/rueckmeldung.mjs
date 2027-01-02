// Rückmeldung für die Testrunde (0.65), im Browser:
// 1. Einstellungen im Titelbild: Knopf „Rückmeldung“ neben „Vollbild“, keine Schrift unter einem Knopf, alles in der Tafel.
// 2. Tafel „Rückmeldung geben“: Arten, Textfeld, Häkchen „Spielstand anhängen“, Vorschau mit Version, Ort, Stand, Gerät,
//    Bildrate und Länge des Codes. Alles in der Karte, die Karte im Spielbild, keine Schrift zu breit.
// 3. Kopieren: Text mit Art, eigenem Text, Ort, Stand und Sicherungscode liegt in der Zwischenablage, ohne Häkchen ohne Code.
// 4. Teilen (nachgebautes Teilen-Menü des Browsers): bekommt denselben Text.
// 5. Escape schließt, die Einstellungen sind noch da, kein Tipp geht ins Spiel darunter.
// 6. Mitten im Spieltag (Pause): drei Knöpfe nebeneinander (Vollbild, Notizbuch, Rückmeldung), Ort „Laden (Tag läuft)“.
// 7. Abschicken (0.99.56) mit nachgebauter Zwischenstelle: Ohne Ziel gibt es den Knopf nicht, ein Testlauf schickt nie etwas los. Mit Ziel
//    passt alles ohne Rollen, leer geht nichts raus, sonst kommen Art, Text, Angaben und Spielstand an, und zwar einmal. Ohne Netz, bei
//    Andrang und bei einem Fehler bleibt der Text stehen, und die Tafel sagt es. Schließen bricht ab.
// Keine fehlenden Übersetzungen, keine Fehler.
//   node tests/rueckmeldung.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Rm<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import fs from 'node:fs';
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Rm${fmt[0]}_${L}`;
fs.mkdirSync('/tmp/t', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = 'file:///home/user/milchwerk/dist-single/index.html';
const URLT = `${URL0}?titel`;
await p.goto(URL0);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const seed = (s, url = URLT) => laden(p, KEY, s, { url, ms: 1400 });
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const tr = (de, ...a) => p.evaluate(([de, a]) => window.__sichern.tr(de, ...a), [de, a]);
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  const s = window.__game.scene.getScene(sc);
  const hit = (o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re).test(t.text));
  let found = null;
  const walk = (o, ox, oy) => { if (hit(o) && (!found || (o.depth ?? 0) >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth ?? 0 }; if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const panelOpen = () => p.evaluate(() => !!document.querySelector('.mw-rueckmeldung'));
const panelText = () => p.evaluate(() => document.querySelector('.mw-rueckmeldung')?.innerText ?? '');
const domBtn = (text) => p.locator('.mw-rueckmeldung button', { hasText: text });
const domLayout = () => p.evaluate(() => {
  const veil = document.querySelector('.mw-rueckmeldung');
  const card = veil?.firstElementChild;
  if (!card) return ['keine Tafel'];
  const c = card.getBoundingClientRect();
  const g = window.__game.canvas.getBoundingClientRect();
  const out = [];
  if (c.left < g.left - 1 || c.right > g.right + 1 || c.top < g.top - 1 || c.bottom > g.bottom + 1) out.push(`Karte ragt aus dem Spielbild ${JSON.stringify([c.left, c.right, c.top, c.bottom].map(Math.round))}`);
  for (const el of card.querySelectorAll('*')) {
    if (el.offsetParent === null) continue;
    const r = el.getBoundingClientRect();
    if (r.left < c.left - 1 || r.right > c.right + 1) out.push(`ragt seitlich heraus: ${(el.innerText || el.tagName).slice(0, 30)}`);
    if (el.tagName === 'BUTTON' && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)) out.push(`Schrift zu breit im Knopf: ${el.innerText.slice(0, 30)}`);
  }
  // Alles passt ohne Rollen, und das Textfeld ist nicht gequetscht.
  if (card.scrollHeight > card.clientHeight + 2) out.push(`Karte muss rollen: ${card.scrollHeight} > ${card.clientHeight}`);
  const k = g.width / window.__game.scale.width;
  const ta = card.querySelector('textarea');
  if (ta && ta.getBoundingClientRect().height < 96 * k) out.push(`Textfeld zu flach: ${Math.round(ta.getBoundingClientRect().height / k)}`);
  return out;
});
/** Schriften der Einstellungen, die unter einem Knopf liegen, und Knöpfe, die sich überlappen. */
const settingsLayout = (scene) => p.evaluate((sc) => {
  const s = window.__game.scene.getScene(sc);
  const texts = s.children.list.filter((o) => o.type === 'Text' && o.visible && o.depth >= 5002 && o.text);
  const boxes = s.children.list.filter((o) => o.type === 'Container' && o.visible && o.depth >= 5002 && o.input).map((o) => o.getBounds());
  const out = [];
  for (const t of texts) {
    const a = t.getBounds();
    for (const bb of boxes) if (a.right > bb.x + 2 && a.x < bb.right - 2 && a.bottom > bb.y + 2 && a.y < bb.bottom - 2) out.push(`unter Knopf: ${t.text.slice(0, 30)}`);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], c = boxes[j];
    if (a.right > c.x + 2 && a.x < c.right - 2 && a.bottom > c.y + 2 && a.y < c.bottom - 2) out.push('Knöpfe überlappen');
  }
  const W = s.scale.width, H = s.scale.height;
  for (const bb of boxes) if (bb.x < 0 || bb.right > W || bb.y < 0 || bb.bottom > H) out.push('Knopf außerhalb des Bilds');
  return out;
}, scene);

// ---------- Spielstand mit Fortschritt im Hofladen ----------
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer'];
const game = {
  v: 3, mode: 'hof', day: 9, stars: 14, seen: 3, taler: 777, started: true, tutDone: true, sahne: 0, erfolge: ['erster'], lang: L, music: 0, sound: 0,
  upgrades: {}, stock: {}, shops: {}, story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: [], handover: 0 },
};
await seed(game);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Menu')), 8000);
await p.waitForTimeout(3000);
check((await p.evaluate(() => window.__rueckmeldung.fps().length)) >= 2, 'Bildrate wird gemerkt', await p.evaluate(() => window.__rueckmeldung.fps().length));

// ---------- 1. Einstellungen ----------
const settingsT = await tr('Einstellungen');
await tap(await btn('Menu', `^${esc(settingsT)}$`), 700);
const fbT = await tr('Rückmeldung');
const fbBtn = await btn('Menu', `^${esc(fbT)}$`);
check(!!fbBtn, 'Knopf „Rückmeldung“ in den Einstellungen');
check((await settingsLayout('Menu')).length === 0, 'Einstellungen: nichts verdeckt, nichts überlappt', await settingsLayout('Menu'));
await shot('1_einstellungen');

// ---------- 2. Tafel ----------
await tap(fbBtn, 600);
check(await panelOpen(), 'Tafel „Rückmeldung geben“ ist offen');
const preview = await waitFor(async () => { const t = await panelText(); return /\d+ /.test(t.split(await tr('Sicherungscode'))[1] ?? '') ? t : null; }, 5000) || await panelText();
check(preview.includes(await tr('Rückmeldung geben')), 'Überschrift', preview.slice(0, 40));
check(new RegExp(`${esc(await tr('Version {0}', '§')).replace('§', '0\\.\\d\\d')}`).test(preview), 'Version in der Vorschau');
check(preview.includes(`${await tr('Wo')}: ${await tr('Titelbild')}`), 'Ort: Titelbild', preview.split('\n').find((l) => l.includes(': ') && l.includes('Titel')) ?? '');
check(preview.includes('★ 14/20'), 'Stand: Hofladen ★ 14/20');
check(preview.includes(`${await tr('Gerät')}: Browser`), 'Gerät: Browser');
check(new RegExp(`${esc(await tr('Bildrate'))}: [^\\n]*\\d+`).test(preview), 'Bildrate mit Zahl');
check((await domLayout()).length === 0, 'Tafel: alles drin, nichts zu breit', await domLayout());
check(await domBtn(await tr('Abschicken')).count() === 0 && await p.evaluate(() => window.__rueckmeldung.sendeZiel()) === '', 'ohne Ziel kein „Abschicken“, ein Testlauf schickt nie etwas los');
await shot('2_tafel');

// ---------- 3. Kopieren ----------
await domBtn(await tr('Fehler')).click();
check((await p.locator('.mw-rueckmeldung button[data-kind="Fehler"]').getAttribute('aria-pressed')) === 'true', 'Art „Fehler“ gewählt');
await p.locator('.mw-rueckmeldung textarea').first().fill('Die Kuh hat zu wenig Hüte.');
await domBtn(await tr('Kopieren')).click();
await p.waitForTimeout(500);
let clip = await p.evaluate(() => navigator.clipboard.readText());
check(clip.includes('Die Kuh hat zu wenig Hüte.'), 'eigener Text in der Zwischenablage');
check(clip.includes(`${await tr('Art')}: ${await tr('Fehler')}`), 'Art im Text');
check(/MW1-[A-Za-z0-9_-]{40,}/.test(clip), 'Sicherungscode angehängt');
check((await panelText()).includes(await tr('Kopiert! Füg es in WhatsApp oder eine E-Mail ein und schick es ab.')), 'Meldung „Kopiert!“');
check(await p.evaluate(() => window.__rueckmeldung.last.how) === 'kopiert', 'als kopiert gemerkt');
const colors = await p.evaluate(() => {
  const bg = (el) => getComputedStyle(el).backgroundColor;
  const all = [...document.querySelectorAll('.mw-rueckmeldung button')];
  return { kind: bg(document.querySelector('.mw-rueckmeldung button[data-kind="Fehler"]')), end: bg(all[all.length - 1]) };
});
check(colors.kind === 'rgb(59, 127, 196)' && colors.end === 'rgb(67, 160, 71)', 'gewählte Art bleibt blau, „Fertig“ ist grün', colors);
await p.locator('.mw-rueckmeldung input[type=checkbox]').uncheck();
await domBtn(await tr('Kopieren')).click();
await p.waitForTimeout(400);
clip = await p.evaluate(() => navigator.clipboard.readText());
check(!/MW1-/.test(clip) && clip.includes('Die Kuh hat zu wenig Hüte.'), 'ohne Häkchen kein Code');
await shot('3_kopiert');

// ---------- 5. Escape ----------
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
check(!(await panelOpen()), 'Escape schließt die Tafel');
check(!!(await btn('Menu', `^${esc(fbT)}$`)), 'Einstellungen sind noch offen');
check(await p.evaluate(() => window.__game.scene.isActive('Menu') && !window.__game.scene.isActive('Game')), 'kein Tipp ging ins Spiel');

// ---------- 4. Teilen (nachgebaut) ----------
await p.evaluate(() => { navigator.share = async (d) => { window.__geteilt = d; }; });
await tap(await btn('Menu', `^${esc(fbT)}$`), 600);
check(await domBtn(await tr('Teilen')).count() === 1, 'Knopf „Teilen“, wenn der Browser teilen kann');
await p.locator('.mw-rueckmeldung textarea').first().fill('Geteilt!');
await p.waitForTimeout(600);
await domBtn(await tr('Teilen')).click();
await p.waitForTimeout(500);
const shared = await p.evaluate(() => window.__geteilt);
check(!!shared && shared.text.includes('Geteilt!') && /MW1-/.test(shared.text), 'Teilen bekommt Text und Code');
check((await panelText()).includes(await tr('Danke! Schick es an die Person, die dich zum Testen eingeladen hat.')), 'Dank nach dem Teilen');
await shot('4_geteilt');
await domBtn(await tr('Fertig')).click();
await p.waitForTimeout(300);
check(!(await panelOpen()), '„Fertig“ schließt');

// ---------- 7. Abschicken ----------
const ZIEL = 'https://zwischenstelle.example/';
const an = [];
/** Was die nachgebaute Zwischenstelle antwortet: Status, 'weg' (kein Netz) oder 'haengt' (antwortet nicht). */
let antwort = 200;
await p.route(`${ZIEL}**`, async (r) => {
  an.push(r.request().postDataJSON());
  if (antwort === 'weg') return r.abort('internetdisconnected');
  if (antwort === 'haengt') return undefined;
  return r.fulfill({ status: antwort, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ ok: antwort === 200 }) });
});
await p.evaluate((z) => window.__rueckmeldung.setzeZiel(z), ZIEL);
await tap(await btn('Menu', `^${esc(fbT)}$`), 600);
const abBtn = domBtn(new RegExp(`^${esc(await tr('Abschicken'))}$`));
check(await abBtn.count() === 1 && await domBtn(await tr('Teilen')).count() === 1 && await domBtn(await tr('Kopieren')).count() === 1, '„Abschicken“ steht neben Teilen und Kopieren');
check((await panelText()).includes(await tr('„Abschicken“ geht direkt an die Entwicklung (über Discord). Für eine Antwort schreib dazu, wie man dich erreicht.')), 'es steht dabei, wohin es geht');
await waitFor(async () => /MW1|\d{3}/.test((await p.locator('.mw-rueckmeldung pre').innerText()).split('\n').pop()), 5000);
check((await domLayout()).length === 0, 'Tafel mit „Abschicken“: alles drin', await domLayout());
await shot('7_abschicken');
await abBtn.click();
check((await panelText()).includes(await tr('Schreib erst ein paar Worte oder wähl oben eine Art.')) && an.length === 0, 'leer geht nichts raus', an.length);
check((await domLayout()).length === 0, 'auch mit Hinweis alles drin', await domLayout());
await p.locator('.mw-rueckmeldung button[data-kind="Idee"]').click();
await p.locator('.mw-rueckmeldung textarea').first().fill('  Mehr Hüte für die Kuh!  ');
for (const [wie, satz] of [['weg', 'Es kam keine Antwort. Prüf dein Internet und versuch es noch einmal.'], [429, 'Gerade kommt zu viel auf einmal an. Versuch es in einer Minute noch einmal.'],
  [502, 'Das hat nicht geklappt. Versuch es später noch einmal oder nimm „Kopieren“.']]) {
  antwort = wie;
  await abBtn.click();
  const t = await tr(satz);
  check(!!(await waitFor(async () => (await panelText()).includes(t))), `Antwort ${wie}: die Tafel sagt es`);
  check(await p.locator('.mw-rueckmeldung textarea').first().inputValue() === '  Mehr Hüte für die Kuh!  ' && await abBtn.isEnabled(), `Antwort ${wie}: Text bleibt, neuer Versuch geht`);
  check((await domLayout()).length === 0, `Antwort ${wie}: alles drin`, await domLayout());
}
await shot('7_fehler');
antwort = 200;
an.length = 0;
// Doppeltipp: kommt trotzdem nur einmal an.
await abBtn.evaluate((b) => { b.click(); b.click(); });
const danke = await tr('Danke! Deine Rückmeldung ist angekommen.');
check(!!(await waitFor(async () => (await panelText()).includes(danke))), 'Dank nach dem Abschicken');
await p.waitForTimeout(300);
const m = an[0] ?? {};
check(an.length === 1, 'auch beim Doppeltipp nur einmal', an.length);
check(m.v === 1 && m.art === 'Idee' && m.text === 'Mehr Hüte für die Kuh!' && /^0\.\d/.test(m.version), 'Art (auf Deutsch), Text und Version kommen an', { ...m, code: '', angaben: '' });
check(/^MW1-[A-Za-z0-9_-]{40,}$/.test(m.code ?? ''), 'Spielstand kommt an');
check((m.angaben ?? '').split('\n').length >= 6 && m.angaben.startsWith(`${await tr('Wo')}: ${await tr('Titelbild')}`) && !m.angaben.includes('MW1-'), 'Angaben kommen an', m.angaben);
check((await p.evaluate(() => window.__rueckmeldung.last.how)) === 'abgeschickt' && !(await abBtn.isEnabled()), 'dieselbe Meldung geht nicht noch einmal');
check((await domLayout()).length === 0, 'mit Dank alles drin', await domLayout());
await shot('7_abgeschickt');
await p.locator('.mw-rueckmeldung input[type=checkbox]').uncheck();
await p.locator('.mw-rueckmeldung textarea').first().fill('Noch etwas.');
check(await abBtn.isEnabled(), 'nach einer Änderung geht es wieder');
check(!(await panelText()).includes(danke) && await domBtn(await tr('Abbrechen')).count() === 1, 'der Dank von vorher gilt dann nicht mehr');
await abBtn.click();
await waitFor(() => an.length === 2);
check(an[1]?.text === 'Noch etwas.' && an[1]?.code === '', 'ohne Häkchen ohne Spielstand', { ...an[1], angaben: '' });
await waitFor(async () => (await panelText()).includes(danke));
check(!(await abBtn.isEnabled()), 'danach ist es wieder einmal genug');
await p.locator('.mw-rueckmeldung input[type=checkbox]').check();
check(await abBtn.isEnabled(), 'auch wer nur den Spielstand anhängt, kann noch einmal abschicken');
// Lange Angaben (viele Orte im Tempo) auf einem niedrigen Handy: Die Karte rollt, die Meldung ist trotzdem zu sehen.
await p.setViewportSize(fmt === 'port' ? { width: 360, height: 560 } : { width: 640, height: 320 });
await p.waitForTimeout(500);
await p.evaluate(() => { document.querySelector('.mw-rueckmeldung pre').textContent += '\nTempo'.repeat(30); });
antwort = 502;
await abBtn.click();
const nichtGeklappt = await tr('Das hat nicht geklappt. Versuch es später noch einmal oder nimm „Kopieren“.');
await waitFor(async () => (await panelText()).includes(nichtGeklappt));
const sicht = await p.evaluate((t) => {
  const karte = document.querySelector('.mw-rueckmeldung').firstElementChild;
  const m = [...karte.children].find((e) => e.textContent === t).getBoundingClientRect(), c = karte.getBoundingClientRect();
  return { rollt: karte.scrollHeight > karte.clientHeight + 2, oben: Math.round(m.top - c.top), unten: Math.round(c.bottom - m.bottom) };
}, nichtGeklappt);
check(sicht.rollt && sicht.oben >= 0 && sicht.unten >= 0, 'rollt die Karte, ist die Meldung trotzdem ganz zu sehen', sicht);
await p.setViewportSize(VP);
await p.waitForTimeout(500);
an.length = 2;
// Solange es unterwegs ist, lässt sich nichts ändern: Der Dank gilt genau für das, was mitging.
antwort = 'haengt';
await abBtn.click();
await waitFor(() => an.length === 3);
await p.locator('.mw-rueckmeldung button[data-kind="Fehler"]').click();
check(await p.locator('.mw-rueckmeldung textarea').first().evaluate((e) => e.readOnly) && (await p.locator('.mw-rueckmeldung button[data-kind="Fehler"]').getAttribute('aria-pressed')) === 'false', 'unterwegs bleibt alles, wie es ist');
await p.keyboard.press('Escape');
await p.waitForTimeout(200);
// Wer gleich wieder schließt, noch bevor die Angaben gesammelt sind, hat nichts abgeschickt.
antwort = 200;
await p.evaluate(() => {
  window.__rueckmeldung.open(window.__game.scene.getScene('Menu'));
  const t = document.querySelector('.mw-rueckmeldung');
  t.querySelector('button[data-kind="Idee"]').click();
  [...t.querySelectorAll('button')].find((b) => b.textContent === window.__sichern.tr('Abschicken')).click();
  [...t.querySelectorAll('button')].pop().click();
});
await p.waitForTimeout(1200);
check(an.length === 3 && !(await panelOpen()), 'sofort wieder geschlossen: nichts geht raus', an.length);
await tap(await btn('Menu', `^${esc(fbT)}$`), 600);
an.length = 2;
// Schließen, während es noch unterwegs ist: bricht ab, nichts bleibt hängen.
antwort = 'haengt';
await p.locator('.mw-rueckmeldung textarea').first().fill('Abbrechen.');
const weg = p.waitForEvent('requestfailed', { predicate: (r) => r.url().startsWith(ZIEL), timeout: 5000 }).then(() => true, () => false);
await abBtn.click();
await waitFor(() => an.length === 3);
await p.keyboard.press('Escape');
check(await weg && !(await panelOpen()), 'Schließen bricht ab, was noch unterwegs ist');
await p.evaluate(() => window.__rueckmeldung.setzeZiel(null));
// Die absichtlich gescheiterten Versuche stehen in der Konsole des Browsers.
for (let i = errs.length - 1; i >= 0; i--) if (/Failed to load resource/.test(errs[i])) errs.splice(i, 1);

// ---------- 6. Mitten im Spieltag ----------
await p.goto(URLT);
await p.waitForTimeout(1400);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Menu')), 8000);
await p.waitForTimeout(500);
await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.start('Game'); });
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game')), 8000);
await p.waitForTimeout(1500);
const goRe = `^(${esc(await tr('Weiter'))}|${esc(await tr('Schicht starten'))})$`;
for (let i = 0; i < 20 && !(await p.evaluate(() => window.__game.scene.getScene('Game').running)); i++) {
  const g = await btn('Game', goRe);
  if (g) await tap(g, 700); else await p.waitForTimeout(500);
}
check(await p.evaluate(() => window.__game.scene.getScene('Game').running), 'Spieltag läuft');
await p.keyboard.press('Escape');
await p.waitForTimeout(800);
const fbGame = await btn('Game', `^${esc(fbT)}$`);
check(!!fbGame, 'Rückmeldung in der Pause');
check(!!(await btn('Game', `^${esc(await p.evaluate(() => window.__album.st('Notizbuch')))}$`)), 'Notizbuch daneben');
check((await settingsLayout('Game')).length === 0, 'Pause: drei Knöpfe ohne Überlappung', await settingsLayout('Game'));
await shot('5_pause');
await tap(fbGame, 600);
const t6 = await panelText();
check(t6.includes(`${await tr('Wo')}: ${await tr('Laden (Tag läuft)')}`), 'Ort: Laden (Tag läuft)', t6.split('\n').find((l) => l.startsWith(`${'Wo'}`)) ?? '');
check((await domLayout()).length === 0, 'Tafel in der Pause: alles drin', await domLayout());
await shot('6_tafel_tag');
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
check(await p.evaluate(() => window.__game.scene.isActive('Game')), 'zurück in der Pause, Tag läuft weiter');

const miss = await p.evaluate(() => [...window.__i18n.missing]);
check(miss.length === 0, 'keine fehlenden Übersetzungen', miss);
const bad = await p.evaluate(() => window.__i18n.checkTable());
check(bad.length === 0, 'Übersetzungstabelle in Ordnung', bad.slice(0, 5));
check(errs.length === 0, 'keine Fehler', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}` : 'ALLES OK');
