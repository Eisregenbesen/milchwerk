// Spielstand sichern und zurückholen (0.62), im Browser:
// 1. Menü › Spielstände: „Sichern“ nur bei Spielständen mit Inhalt, unten „Zurückholen“ und „Fertig“. Keine Schrift liegt
//    unter einem Knopf.
// 2. Sichern: Tafel über dem Spiel mit Code (MW1-…), „Code kopieren“ legt ihn in die Zwischenablage, „Als Datei speichern“
//    lädt milchwerk-spielstand-1-<datum>.json herunter. Alles bleibt in der Tafel, die Tafel im Spielbild.
// 3. Zurückholen: Unsinn gibt eine Meldung, der Code findet den Spielstand, Spielstand 2 (leer) bekommt ihn mit einem Tipp.
//    Die Datei kommt über „Datei wählen“ in Spielstand 3. Ein alter Spielstand (0.2x) kommt in den aktiven Spielstand 1:
//    erst „Sicher?“, dann ersetzt, das Menü startet neu, der vorige Inhalt liegt unter …-vorher.
// 4. Escape schließt die Tafel, danach geht die Tastatur im Spiel wieder. Ein Tipp auf die Tafel löst nie den Spielknopf
//    darunter aus (Phaser hört aufs Loslassen am ganzen Fenster). Keine fehlenden Übersetzungen, keine Fehler.
//   node tests/sichern.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Si<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import fs from 'node:fs';
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Si${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP, acceptDownloads: true });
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
const btns = (scene, re) => p.evaluate(([sc, re]) => window.__game.scene.getScene(sc).children.list
  .filter((o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re).test(t.text)))
  .map((o) => ({ x: o.x, y: o.y })), [scene, re]);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const panelOpen = () => p.evaluate(() => !!document.querySelector('.mw-sichern'));
const panelText = () => p.evaluate(() => document.querySelector('.mw-sichern')?.innerText ?? '');
const domBtn = (text) => p.locator('.mw-sichern button', { hasText: text });
/** Alles in der Tafel: liegt jedes Teil in der Karte, die Karte im Spielbild, und passt jede Schrift in ihren Knopf? */
const domLayout = () => p.evaluate(() => {
  const veil = document.querySelector('.mw-sichern');
  const card = veil?.firstElementChild;
  if (!card) return ['keine Tafel'];
  const c = card.getBoundingClientRect();
  const g = window.__game.canvas.getBoundingClientRect();
  const out = [];
  if (c.left < g.left - 1 || c.right > g.right + 1 || c.top < g.top - 1 || c.bottom > g.bottom + 1) out.push(`Karte ragt aus dem Spielbild ${JSON.stringify([c.left, c.right, c.top, c.bottom].map(Math.round))}`);
  for (const el of card.querySelectorAll('*')) {
    if (el.offsetParent === null || el.type === 'file') continue;
    const r = el.getBoundingClientRect();
    if (r.left < c.left - 1 || r.right > c.right + 1) out.push(`ragt seitlich heraus: ${(el.innerText || el.tagName).slice(0, 30)}`);
    if (el.tagName === 'BUTTON' && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)) out.push(`Schrift zu breit im Knopf: ${el.innerText.slice(0, 30)}`);
  }
  if (card.scrollHeight > card.clientHeight + 2) out.push('Karte muss gerollt werden');
  return out;
});
/** Schriften der Tafel „Spielstände“, die unter einem Knopf liegen. */
const underButtons = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Menu');
  const texts = s.children.list.filter((o) => o.type === 'Text' && o.visible && o.depth === 5002 && o.text);
  const boxes = s.children.list.filter((o) => o.type === 'Container' && o.visible && o.depth === 5002 && o.input).map((o) => o.getBounds());
  const out = [];
  for (const t of texts) {
    const a = t.getBounds();
    for (const bb of boxes) if (a.right > bb.x + 2 && a.x < bb.right - 2 && a.bottom > bb.y + 2 && a.y < bb.bottom - 2) out.push(t.text.slice(0, 30));
  }
  return out;
});

// ---------- Spielstand mit Fortschritt ----------
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer'];
const game = {
  v: 3, mode: 'hof', day: 9, stars: 14, seen: 3, taler: 777, started: true, tutDone: true, sahne: 0, erfolge: ['erster'], lang: L, music: 0, sound: 0,
  upgrades: {}, stock: {}, shops: {}, story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: [], handover: 0 },
  album: { n: [3, 0, 0, 0, 0, 0, 0, 12, 0, 0, 0, 0], seen: [1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0] },
};
await seed(game);
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Menu')), 8000);
await p.waitForTimeout(600);
check(await p.evaluate(() => window.__save().stars) === 14, 'Spielstand geladen');

// ---------- 1. Tafel „Spielstände“ ----------
const slotsLabel = esc(await tr('Spielstand {0}', 1));
const sichernT = await tr('Sichern');
const zurueckT = await tr('Zurückholen');
await tap(await btn('Menu', `^${slotsLabel}$`), 700);
const sichernBtns = await btns('Menu', `^${esc(sichernT)}$`);
check(sichernBtns.length === 1, '„Sichern“ nur beim Spielstand mit Inhalt', sichernBtns.length);
check(!!(await btn('Menu', `^${esc(zurueckT)}$`)), '„Zurückholen“ unten in der Tafel');
check((await underButtons()).length === 0, 'keine Schrift unter einem Knopf', await underButtons());
await shot('1_spielstaende');

// ---------- 2. Sichern ----------
await tap(sichernBtns[0], 500);
check(await panelOpen(), 'Tafel „Sichern“ ist offen');
const area = p.locator('.mw-sichern textarea');
const code = await waitFor(async () => { const v = await area.inputValue(); return v.startsWith('MW1-') ? v : null; }, 4000);
check(!!code && /^MW1-[A-Za-z0-9_-]+$/.test(code), 'Code erscheint', (code || '').slice(0, 30));
const txt = await panelText();
check(txt.includes(await tr('Spielstand {0} sichern', 1)), 'Überschrift', txt.slice(0, 60));
check(txt.includes('★ 14'), 'Kurzfassung des Spielstands', txt.slice(0, 120));
check((await domLayout()).length === 0, 'Tafel: alles drin, nichts zu breit', await domLayout());
await shot('2_sichern');
await domBtn(await tr('Code kopieren')).click();
await p.waitForTimeout(400);
const clip = await p.evaluate(() => navigator.clipboard.readText());
check(clip === code, 'Code liegt in der Zwischenablage', clip.slice(0, 30));
check((await panelText()).includes(await tr('Kopiert! Heb den Code gut auf, etwa in einer Notiz.')), 'Meldung „Kopiert!“');
const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), domBtn(await tr('Als Datei speichern')).click()]);
const file = `/tmp/t/${tag}_sicherung.json`;
await dl.saveAs(file);
check(/^milchwerk-spielstand-1-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), 'Dateiname', dl.suggestedFilename());
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
check(data.app === 'milchwerk-spielstand' && data.slot === 1 && data.save.stars === 14 && data.save.album.n[7] === 12, 'Datei enthält den Spielstand', { app: data.app, slot: data.slot });
check(await p.evaluate(() => window.__game.scene.getScene('Menu').input.keyboard.enabled) === false, 'Tastatur des Spiels ruht, solange die Tafel offen ist');
await domBtn(await tr('Fertig')).click();
await p.waitForTimeout(500);
check(!(await panelOpen()), 'Fertig schließt die Tafel');
check(await p.evaluate(() => window.__game.scene.isActive('Menu') && !window.__game.scene.isActive('Game')), 'der Tipp auf die Tafel löst nichts im Spiel darunter aus');
check(!!(await btn('Menu', `^${esc(zurueckT)}$`)), 'danach wieder die Tafel „Spielstände“');

// ---------- 3. Zurückholen ----------
await tap(await btn('Menu', `^${esc(zurueckT)}$`), 500);
check(await panelOpen(), 'Tafel „Zurückholen“ ist offen');
check((await domLayout()).length === 0, 'Tafel: alles drin, nichts zu breit', await domLayout());
await area.fill('Hallo Jacki');
await domBtn(await tr('Code prüfen')).click();
await p.waitForTimeout(300);
check((await panelText()).includes(await tr('Das ist kein Milchwerk-Spielstand.')), 'Unsinn: Meldung');
await area.fill(code.slice(0, code.length - 30));
await domBtn(await tr('Code prüfen')).click();
await p.waitForTimeout(300);
check((await panelText()).includes(await tr('Der Code ist unvollständig oder beschädigt.')), 'abgeschnittener Code: Meldung');
await area.fill(`${code.slice(0, 50)}\n${code.slice(50)}`);
await domBtn(await tr('Code prüfen')).click();
await waitFor(() => p.evaluate(() => !!document.querySelector('.mw-gefunden')));
const found = await panelText();
check(found.includes(await tr('Wohin damit?')) && found.includes('★ 14'), 'Code: Spielstand gefunden', found.slice(0, 200));
check((await domLayout()).length === 0, 'Tafel mit Fund: alles drin', await domLayout());
await shot('3_gefunden');
await p.locator('.mw-sichern button[data-slot="2"]').click();
await p.waitForTimeout(400);
check((await panelText()).includes(await tr('Zurückgeholt in Spielstand {0}.', 2)), 'zurückgeholt in Spielstand 2');
await shot('4_zurueckgeholt');
await domBtn(await tr('Fertig')).click();
await p.waitForTimeout(600);
const s2 = await p.evaluate((k) => JSON.parse(localStorage.getItem(`${k}-2`)), KEY);
check(s2 && s2.stars === 14 && s2.album.n[7] === 12 && s2.lang === L, 'Spielstand 2 hat den Inhalt', s2 && s2.stars);
check(await p.evaluate(() => window.__save().stars) === 14, 'aktiver Spielstand unverändert');
check((await btns('Menu', `^${esc(sichernT)}$`)).length === 2, 'jetzt zwei Spielstände mit „Sichern“');
await shot('5_spielstaende_danach');

// Datei in Spielstand 3
await tap(await btn('Menu', `^${esc(zurueckT)}$`), 500);
await p.locator('.mw-sichern input[type=file]').setInputFiles(file);
await waitFor(() => p.evaluate(() => !!document.querySelector('.mw-gefunden')));
check((await panelText()).includes('★ 14'), 'Datei: Spielstand gefunden');
await p.locator('.mw-sichern button[data-slot="3"]').click();
await p.waitForTimeout(300);
await domBtn(await tr('Fertig')).click();
await p.waitForTimeout(600);
const s3 = await p.evaluate((k) => JSON.parse(localStorage.getItem(`${k}-3`)), KEY);
check(s3 && s3.stars === 14, 'Spielstand 3 aus der Datei', s3 && s3.stars);

// Alter Spielstand (0.2x, Tage statt Sterne) in den aktiven Spielstand 1
const old = JSON.stringify({ day: 12, taler: 300, started: true, mode: 'hof', upgrades: {}, stock: {}, sahne: 0, erfolge: [], muted: true });
await tap(await btn('Menu', `^${esc(zurueckT)}$`), 500);
await area.fill(old);
await domBtn(await tr('Code prüfen')).click();
await waitFor(() => p.evaluate(() => !!document.querySelector('.mw-gefunden')));
const b1 = p.locator('.mw-sichern button[data-slot="1"]');
// Ein schneller Doppeltipp ist noch keine Antwort (`SCHNELL` in tippen.ts, 280 ms). Beide Tipps in einem Zug, sonst hinge es am Rechner, ob er schnell war.
await b1.evaluate((el) => { el.click(); el.click(); });
await p.waitForTimeout(500);
check((await b1.innerText()).includes(await tr('Sicher? Spielstand {0} wird ersetzt', 1)), 'voller Spielstand: erst „Sicher?“', await b1.innerText());
check(await p.evaluate(() => window.__save().stars) === 14 && (await panelOpen()), 'noch nicht ersetzt, auch nicht mit einem schnellen Doppeltipp');
await b1.click();
await p.waitForTimeout(300);
await domBtn(await tr('Fertig')).click();
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Menu')), 6000);
await p.waitForTimeout(800);
const now = await p.evaluate(() => ({ stars: window.__save().stars, v: window.__save().v, lang: window.__save().lang, album: !!window.__save().album }));
check(now.v === 3 && now.stars !== 14 && now.lang === L && now.album, 'aktiver Spielstand ist der alte, umgebaut', now);
const vorher = await p.evaluate((k) => JSON.parse(localStorage.getItem(`${k}-vorher`) || 'null'), KEY);
check(vorher && vorher.stars === 14, 'voriger Inhalt liegt unter …-vorher');
check(!!(await btn('Menu', `^${slotsLabel}$`)), 'Menü ist wieder da');
await shot('6_menue');

// ---------- 4. Escape, Tastatur ----------
await tap(await btn('Menu', `^${slotsLabel}$`), 700);
await tap(await btn('Menu', `^${esc(zurueckT)}$`), 500);
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
check(!(await panelOpen()), 'Escape schließt die Tafel');
check(await p.evaluate(() => window.__game.scene.getScene('Menu').input.keyboard.enabled) === true, 'Tastatur des Spiels geht wieder');

const missing = await p.evaluate(() => [...window.__i18n.missing]);
console.log('missing', JSON.stringify(missing));
console.log('errors', JSON.stringify(errs));
check(missing.length === 0 && errs.length === 0, 'keine fehlenden Übersetzungen, keine Fehler');
await b.close();
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
