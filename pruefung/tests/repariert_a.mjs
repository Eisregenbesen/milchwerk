// Reparaturen nach 0.99.5, Teil a: Spielstand, Pausen, Tafeln, Gerüst, alte Browser. Jede Prüfung war vorher rot.
//  zeiger    Der eigene Zeiger (Controller, eigenes Maustempo) ist auch in den Aufräum-Rätseln und bei der Tages-Challenge zu sehen.
//  doppelt   Ein schneller Doppeltipp auf „Einstellungen“ öffnet nur eine Tafel. Auf „Löschen“ löscht er noch nichts, erst der zweite Tipp nach der Frage.
//  vollbild  Loslassen über dem Vollbildknopf schaltet nicht um. Nach Esc stimmt die Aufschrift wieder.
//  speicher  Kann der Browser nicht speichern, wirft ein Wechsel des Spielstands nichts weg, und das Spiel sagt es einmal.
//  tages     In der Tages-Challenge bleibt eine geänderte Lautstärke auch beim Neuladen, und die Rückmeldung zeigt den eigenen Stand.
//  code      Ein Browser, der nicht packen kann, zeigt trotzdem einen Sicherungscode, und der lässt sich lesen.
//  holen     Zurückholen: Ein neuer Code verwirft den alten Fund. Escape danach zeigt den neuen Stand. Eine neue Größe stört nicht.
//  weg       Die Wache rechnet nur die Pause ab, nicht das Weiterspielen danach. Der Bericht gilt nur für seinen Spielstand.
//  sehen     Große Schrift umschalten, drehen, wieder öffnen: Die Tafel geht gleich auf.
//  ohnegl    Ohne Grafikbeschleunigung sind Knöpfe und Tafeln zu sehen.
//  rund      Ein Browser ohne `roundRect` kommt bis auf die Karte. Die Postkarte bleibt beim Ändern der Fenstergröße in der Mitte.
//   node tests/repariert_a.mjs <port|land> <de|en|es|ru> [nur diese Prüfungen, mit Komma]   Bilder nach /tmp/t (RA<p|l>_<sprache>_*.png)
// Endet mit „ALLES OK“, sonst mit einer Zeile je FEHLER. Die Regeln dazu prüft repariert_a.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [fmt = 'land', L = 'de', only = ''] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
mkdirSync('/tmp/t', { recursive: true });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel';
const KARTE = URL0.replace('?titel', '');
const KEY = 'milchwerk-save-v2';
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };

const shop = (o) => ({ day: 1, stars: 0, seen: 15, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 1, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, heuteSeen: true, music: 0, sound: 0, umgebung: 0, lang: L, ...shop({}), ...o });
const hof = (o) => v3({ day: 9, stars: 14, know: 8, taler: 300, stock: { vollmilch: [5, 6, 8] }, ...o });
const dorf = (o) => v3({ mode: 'dorf', day: 12, stars: 9, know: 15, taler: 900, miles: ['hof-sterne'], shops: { hof: shop({ stars: 30 }) }, ...o });
const GESEHEN = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'], notes: [], cards: [], handover: 99 };
const MIN = 60000;
/** Eine Stadt mit Milchwache, gerade eben zuletzt gespielt. */
const stadt = (o) => dorf({
  story: GESEHEN, stadt: 500, stars: 30, lastAt: Date.now(), miles: ['hof-sterne', 'dorf-sterne'],
  city: { goals: [true, true, false, false, false, false, false], rampAt: Date.now(), built: { bauernhaus: 4, wachhaus: 1 }, kampf: { best: 12, stage: 13 } }, ...o,
});

const alle = [];
/** Ein eigener Browser mit einem Spielstand. Der Speicher ist echt: Was das Spiel sichert, bleibt beim Neuladen da. */
async function auf(saves, { url = URL0, init = null, args = [] } = {}) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', ...args] });
  alle.push(b);
  const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
  p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript((s) => { if (sessionStorage.getItem('gelegt')) return; sessionStorage.setItem('gelegt', '1'); localStorage.clear(); for (const k in s) localStorage.setItem(k, JSON.stringify(s[k])); }, saves);
  if (init) await p.addInitScript(init);
  /** Wartet auf einen Zustand. Gezählt werden die Nachfragen, nicht die Sekunden (siehe logik.mjs). */
  const until = async (code, what, ms = 20000) => {
    for (let left = ms; left > 0; left -= 80) { if (await p.evaluate(`(() => { ${code} })()`)) return true; await p.waitForTimeout(80); }
    if (what) check(false, `Wartezeit vorbei: ${what}`);
    return false;
  };
  const bereit = () => until(`const g = window.__game; return !!g && g.isRunning && g.scene.getScenes(true).some((s) => ['Menu', 'Map'].includes(s.scene.key));`, 'erste Szene', 60000);
  await p.goto(url); await bereit(); await p.waitForTimeout(500);
  const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
  /** Der Knopf mit genau diesem Text (oder Namen) in der obersten Tafel der Szene. */
  const knopf = (key, text) => p.evaluate(([key, text]) => {
    let f = null;
    const walk = (o, ox, oy, d) => { if (o.type !== 'Container' || !o.visible) return; const dd = Math.max(d, o.depth ?? 0); if (o.input?.enabled && (o.name === text || o.list.some((c) => c.type === 'Text' && c.text === text)) && (!f || dd >= f.d)) f = { x: ox + o.x, y: oy + o.y, d: dd, w: o.width, h: o.height }; o.list.forEach((c) => walk(c, ox + o.x, oy + o.y, dd)); };
    window.__game.scene.getScene(key).children.list.forEach((o) => walk(o, 0, 0, 0));
    return f;
  }, [key, text]);
  const tr = (de, ...a) => p.evaluate(([de, a]) => window.__sichern.tr(de, ...a), [de, a]);
  const klick = async (key, text) => {
    let at = null;
    for (let k = 0; k < 40 && !at; k++) { at = await knopf(key, text); if (!at) await p.waitForTimeout(100); }
    if (!at) { check(false, `Knopf fehlt: ${text}`); return false; }
    const q = await page(at); await p.mouse.click(q.x, q.y); await p.waitForTimeout(350); return true;
  };
  const start = async (key, data = {}) => {
    await p.evaluate(([k, d]) => { window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]);
    await until(`return window.__game.scene.isActive('${key}');`, `Szene ${key}`, 60000); await p.waitForTimeout(400);
  };
  const aktiv = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
  const texte = (key) => p.evaluate((key) => { const out = []; const walk = (o) => { if (!o.visible) return; if (o.type === 'Text') out.push(o.text); o.list?.forEach(walk); }; window.__game.scene.getScene(key).children.list.forEach(walk); return out; }, key);
  const live = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
  const lager = (n = 1) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), n > 1 ? `${KEY}-${n}` : KEY);
  const shot = (n) => p.screenshot({ path: `/tmp/t/RA${fmt[0]}_${L}_${n}.png` });
  /** Liegt diese Tafel in der Mitte des Fensters? */
  const mittig = (wo) => p.evaluate((wo) => { const q = document.querySelector(wo)?.getBoundingClientRect(); return !!q && Math.abs((q.left + q.right) / 2 - innerWidth / 2) < 3 && Math.abs((q.top + q.bottom) / 2 - innerHeight / 2) < 3; }, wo);
  const ende = async () => { const m = await p.evaluate(() => [...window.__i18n.missing]); check(m.length === 0, 'keine fehlenden Übersetzungen', m); await b.close(); };
  return { b, p, until, bereit, page, knopf, tr, klick, start, aktiv, texte, live, lager, shot, mittig, ende };
}
/** Die Uhr des Spiels vorstellen und so tun, als läge es im Hintergrund. */
const uhr = () => {
  const D = Date.now.bind(Date); window.__off = 0; Date.now = () => D() + window.__off;
  window.__sicht = (v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); };
  window.__pause = (min) => { window.__sicht('hidden'); window.__off += min * 60000; window.__sicht('visible'); };
};
const run = async (id, f) => {
  if (only && !only.split(',').includes(id)) return;
  console.log(`-- ${id}`);
  try { await f(); } catch (e) { check(false, `${id} bricht ab`, String(e).slice(0, 300)); }
  for (const b of alle.splice(0)) await b.close().catch(() => {});
};

await run('zeiger', async () => {
  const s = await auf({ [KEY]: dorf({}) }, { init: () => {
    window.__pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), connected: true, id: 'Mock', index: 0, mapping: 'standard', timestamp: 0 };
    navigator.getGamepads = () => [window.__pad];
    window.addEventListener('load', () => window.dispatchEvent(new Event('gamepadconnected')));
  } });
  const { p } = s;
  for (const key of ['Raetsel', 'Tages']) {
    await s.start(key);
    // Der Zeiger liegt immer in der oberen linken Ecke des Bilds: Dort liegt nichts, was sich bewegt.
    const ecke = async (wohin) => {
      await p.evaluate((a) => { window.__pad.axes[0] = a; window.__pad.axes[1] = a; }, wohin);
      await s.until(`const c = window.__game.scene.getScene('Cursor').img; return c.visible && ${wohin < 0 ? 'c.x < 4 && c.y < 4' : 'c.x > 200 && c.y > 200'};`, 'Zeiger bewegt sich');
      await p.evaluate(() => { window.__pad.axes[0] = 0; window.__pad.axes[1] = 0; });
      await p.waitForTimeout(300);
      return (await p.screenshot({ clip: { x: 0, y: 0, width: 26, height: 32 } })).toString('base64');
    };
    const mit = await ecke(-1);
    if (key === 'Raetsel') await s.shot('zeiger');
    const ohne = await ecke(1);
    check(mit !== ohne, `Der Zeiger ist zu sehen (${key})`, await s.aktiv());
  }
  await s.ende();
});

await run('doppelt', async () => {
  const s = await auf({ [KEY]: hof({}) });
  const at = await s.knopf('Menu', await s.tr('Einstellungen'));
  const q = await s.page(at);
  // Beide Tipps kommen, bevor das nächste Bild gezeichnet ist: So ist es auf einem langsamen Handy.
  const n = await s.p.evaluate(({ x, y }) => {
    const c = window.__game.canvas;
    const maus = (t, buttons) => c.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window, button: 0, buttons, clientX: x, clientY: y }));
    maus('mousemove', 0);
    for (let k = 0; k < 2; k++) { maus('mousedown', 1); maus('mouseup', 0); }
    return window.__game.scene.getScene('Menu').children.list.filter((o) => o.name === 'sehen').length;
  }, q);
  check(n === 1, 'Doppeltipp auf „Einstellungen“ öffnet eine Tafel', { tafeln: n });
  await s.p.waitForTimeout(400);
  await s.klick('Menu', await s.tr('Fertig'));
  check(!(await s.knopf('Menu', 'sehen')), 'Ein Tipp auf „Fertig“ schließt sie');
  // „Löschen“ in der Tafel Spielstände: Der Doppeltipp fragt nur nach
  await s.klick('Menu', await s.tr('Spielstand {0}', 1));
  const weg = await s.page(await s.knopf('Menu', await s.tr('Löschen')));
  await s.p.mouse.click(weg.x, weg.y); await s.p.mouse.click(weg.x, weg.y);
  await s.p.waitForTimeout(300);
  check(!!(await s.lager()) && !!(await s.knopf('Menu', await s.tr('Sicher?'))), 'Ein Doppeltipp auf „Löschen“ fragt nur nach');
  await s.p.waitForTimeout(400);
  await s.p.mouse.click(weg.x, weg.y);
  await s.p.waitForTimeout(300);
  check(!(await s.knopf('Menu', await s.tr('Sicher?'))), 'Der zweite Tipp nach der Frage löscht');
  await s.ende();
});

await run('vollbild', async () => {
  const s = await auf({ [KEY]: hof({}) });
  const { p } = s;
  const [an, aus] = [await s.tr('Vollbild'), await s.tr('Vollbild beenden')];
  await s.klick('Menu', await s.tr('Einstellungen'));
  await p.evaluate(() => { const c = window.__game.scale; const alt = c.toggleFullscreen; window.__um = 0; c.toggleFullscreen = function (...a) { window.__um++; return alt.apply(this, a); }; });
  const at = await s.knopf('Menu', an);
  const q = await s.page(at), neben = await s.page({ x: at.x - at.w / 2 - 14, y: at.y });
  await p.mouse.move(neben.x, neben.y); await p.mouse.down(); await p.mouse.move(q.x, q.y, { steps: 5 }); await p.waitForTimeout(200); await p.mouse.up(); await p.waitForTimeout(300);
  check(await p.evaluate(() => window.__um) === 0, 'Loslassen allein schaltet nicht ins Vollbild', await p.evaluate(() => window.__um));
  if (await p.evaluate(() => window.__game.scale.isFullscreen)) { await p.evaluate(() => document.exitFullscreen()); await p.waitForTimeout(500); }
  const vorher = await p.evaluate(() => window.__um);
  await p.mouse.move(neben.x, neben.y); await p.mouse.click(q.x, q.y);
  await s.until(`return window.__um > ${vorher};`, 'Ein Klick schaltet um');
  // Ohne echten Bildschirm geht das Vollbild nicht überall: Dann bleibt es bei der ersten Prüfung.
  if (await s.until('return window.__game.scale.isFullscreen;', '', 3000)) {
    await p.waitForTimeout(300);
    check(!!(await s.knopf('Menu', aus)), 'Im Vollbild steht „Vollbild beenden“');
    await p.evaluate(() => document.exitFullscreen());
    await s.until('return !window.__game.scale.isFullscreen;', 'Vollbild ist aus');
    await p.waitForTimeout(400);
    check(!!(await s.knopf('Menu', an)) && !(await s.knopf('Menu', aus)), 'Nach Esc steht wieder „Vollbild“');
  }
  await s.ende();
});

await run('speicher', async () => {
  const s = await auf({ [KEY]: hof({ taler: 500 }), [`${KEY}-2`]: dorf({ taler: 77 }) });
  const { p } = s;
  await p.evaluate(() => { window.__alt = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('voll', 'QuotaExceededError'); }; window.__save().taler = 123; });
  await s.klick('Menu', await s.tr('Spielstand {0}', 1));
  await s.klick('Menu', await s.tr('Laden'));
  const satz = await s.tr('Speichern geht gerade nicht, also auch kein Wechsel. „Sichern“ rettet deinen Fortschritt.');
  check((await s.live()).taler === 123, 'Der Wechsel wirft den ungespeicherten Fortschritt nicht weg', (await s.live()).taler);
  check((await s.texte('Menu')).includes(satz), 'Die Tafel sagt, warum');
  await s.shot('speicher');
  // Auch wer gesichert hat, wechselt nicht: Der Satz darf das nicht versprechen.
  await s.klick('Menu', await s.tr('Sichern'));
  await s.until(`return document.querySelector('.mw-sichern textarea')?.value.length > 20;`, 'Code ist da', 8000);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  await s.klick('Menu', await s.tr('Laden'));
  check((await s.live()).taler === 123 && (await s.texte('Menu')).includes(satz) && !/erst|first|primero|Сначала/.test(satz), 'Nach dem Sichern gilt derselbe Satz, nichts geht weg', (await s.live()).taler);
  await s.klick('Menu', await s.tr('Fertig'));
  // Beim nächsten Bild sagt es das Spiel auch von selbst. Reißt ein Wechsel das Schild ab, kommt es wieder, sonst nur einmal.
  const schild = () => s.until(`return window.__game.scene.getScene('Menu').children.list.some((o) => o.name === 'speichern');`, '', 6000);
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.restart({ quiet: true }));
  check(await schild(), 'Ein Schild sagt, dass gerade nicht gespeichert wird');
  await p.waitForTimeout(500);
  await s.shot('schild');
  await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.restart({ quiet: true }); });
  await p.waitForTimeout(300);
  check(await schild(), 'Vom Wechsel abgerissen kommt das Schild wieder');
  await p.waitForTimeout(500);
  await s.klick('Menu', 'speichern');
  await s.until(`return !window.__game.scene.getScene('Menu').children.list.some((o) => o.name === 'speichern');`, 'Das Schild ist weggetippt');
  await p.evaluate(() => { window.__game.scene.getScene('Menu').scene.restart({ quiet: true }); });
  await p.waitForTimeout(300);
  check(!(await s.until(`return window.__game.scene.getScene('Menu').children.list.some((o) => o.name === 'speichern');`, '', 2500)), 'Das Schild kommt nur einmal');
  // Geht das Speichern wieder, geht auch der Wechsel, und Spielstand 1 hat alles.
  await p.evaluate(() => { Storage.prototype.setItem = window.__alt; });
  await s.klick('Menu', await s.tr('Spielstand {0}', 1));
  await s.klick('Menu', await s.tr('Laden'));
  await s.until('return window.__save().taler === 77;', 'Spielstand 2 ist geladen');
  check((await s.lager(1)).taler === 123, 'Danach geht der Wechsel wieder, nichts fehlt', (await s.lager(1)).taler);
  await s.ende();
});

await run('tages', async () => {
  const s = await auf({ [KEY]: stadt({ stars: 40, taler: 900, music: 0, sound: 0 }) });
  const { p } = s;
  await s.start('Tages');
  await p.evaluate(() => window.__meister.sondertag.startTages(window.__meister.tages.tagesPlan(window.__meister.today())));
  await s.start('Game');
  for (let k = 0; k < 10 && !(await p.evaluate(`window.__game.scene.getScene('Game').running`)); k++) {
    const at = await p.evaluate(() => { const c = window.__game.scene.getScene('Game').children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; });
    if (at) { const q = await s.page(at); await p.mouse.click(q.x, q.y); }
    await p.waitForTimeout(400);
  }
  check((await s.live()).taler !== 900, 'Die Tages-Challenge spielt auf einer Kopie');
  await p.keyboard.press('Escape');
  await s.until(`return window.__game.scene.getScene('Game').children.list.some((o) => o.name === 'sehen');`, 'Pause ist offen');
  await p.waitForTimeout(300);
  // Musik auf Stufe 3: die oberste Reihe mit elf schmalen Tippflächen (seit 0.99.54 hochkant 38 × 74, quer 34 × 48).
  const feld = await p.evaluate(() => { const z = window.__game.scene.getScene('Game').children.list.filter((o) => o.type === 'Zone' && o.width >= 30 && o.width <= 40 && o.height >= 48); const oben = Math.min(...z.map((o) => o.y)); const reihe = z.filter((o) => Math.abs(o.y - oben) < 2).sort((a, b) => a.x - b.x); return reihe.length === 11 ? { x: reihe[3].x, y: reihe[3].y, h: reihe[3].height } : null; });
  check(feld && feld.h >= (fmt === 'port' ? 74 : 48), 'Elf Stufen für die Musik, hoch genug zum Tippen', feld);
  const q = await s.page(feld); await p.mouse.click(q.x, q.y); await p.waitForTimeout(300);
  check((await s.live()).music === 0.3 && (await s.lager()).music === 0.3, 'Die neue Lautstärke ist gleich gespeichert', [(await s.live()).music, (await s.lager()).music]);
  check((await s.lager()).taler === 900 && (await s.lager()).mode === 'dorf', 'Gespeichert bleibt der eigene Stand', (await s.lager()).taler);
  await p.evaluate(() => window.__rueckmeldung.open(window.__game.scene.getScene('Game')));
  await s.until(`return /\\d{3}/.test([...document.querySelectorAll('.mw-rueckmeldung pre')].map((e) => e.innerText.split('\\n').pop()).join(''));`, 'Code ist angehängt');
  const info = await p.evaluate(() => document.querySelector('.mw-rueckmeldung pre').innerText);
  const dorfName = await s.tr('Dorfladen');
  check(info.includes(await p.evaluate(() => window.__meister.mt('Tages-Challenge'))), '„Wo“ nennt die Tages-Challenge', info);
  check(info.includes(`${dorfName} ★ 40/`), '„Stand“ nennt den eigenen Laden', info);
  await s.shot('rueckmeldung');
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__kopie = t; } } }); });
  await p.locator('.mw-rueckmeldung button', { hasText: await s.tr('Kopieren') }).last().click();
  await s.until('return !!window.__kopie;', 'kopiert');
  const r = await p.evaluate(async () => { const c = /MW[01]-[A-Za-z0-9_-]+/.exec(window.__kopie)[0]; const x = await window.__sichern.readBackup(c); return x.ok ? { taler: x.save.taler, mode: x.save.mode, stars: x.save.stars } : x; });
  check(r.taler === 900 && r.mode === 'dorf' && r.stars === 40, 'Der angehängte Code ist der eigene Spielstand', r);
  await p.setViewportSize({ width: VW - 80, height: VH - 20 });
  await p.waitForTimeout(700);
  check(await s.mittig('.mw-rueckmeldung > div'), 'Die Rückmeldung liegt nach einer neuen Fenstergröße wieder in der Mitte');
  await s.ende();
});

await run('code', async () => {
  // So verhalten sich Chrome und Android-WebView 80 bis 102: Den Baustein gibt es, das Format nicht.
  const s = await auf({ [KEY]: hof({ taler: 345 }) }, { init: () => {
    for (const n of ['CompressionStream', 'DecompressionStream']) { const O = window[n]; window[n] = class extends O { constructor(f) { if (f !== 'gzip' && f !== 'deflate') throw new TypeError(`Unsupported compression format: '${f}'`); super(f); } }; }
  } });
  await s.klick('Menu', await s.tr('Spielstand {0}', 1));
  await s.klick('Menu', await s.tr('Sichern'));
  await s.until(`return document.querySelector('.mw-sichern textarea')?.value.length > 20;`, 'Code ist da', 8000);
  const code = await s.p.evaluate(() => document.querySelector('.mw-sichern textarea').value);
  check(/^MW0-/.test(code), 'Ohne Packen kommt der ungepackte Code', code.slice(0, 20));
  check(await s.p.evaluate(() => [...document.querySelectorAll('.mw-sichern button')].every((x) => !x.disabled)), '„Code kopieren“ ist frei');
  const r = await s.p.evaluate((c) => window.__sichern.readBackup(c), code);
  check(r.ok && r.save.taler === 345, 'Der Code lässt sich wieder lesen');
  await s.ende();
});

await run('holen', async () => {
  const s = await auf({ [KEY]: hof({ taler: 500 }) });
  const { p } = s;
  const code = (o) => p.evaluate((o) => window.__sichern.toCode(window.__sichern.makeBackup(o, 1, '0.99')), o);
  const [a, b] = [await code(hof({ taler: 11 })), await code(dorf({ taler: 22 }))];
  const pruef = await s.tr('Code prüfen');
  const platz = () => p.locator('.mw-sichern button[data-slot="1"]');
  await s.klick('Menu', await s.tr('Spielstand {0}', 1));
  await s.klick('Menu', await s.tr('Zurückholen'));
  await p.fill('.mw-sichern textarea', a);
  await p.locator('.mw-sichern button', { hasText: pruef }).click();
  await platz().waitFor();
  await p.fill('.mw-sichern textarea', b);
  await p.waitForTimeout(200);
  check(await platz().count() === 0, 'Ein neuer Code verwirft den alten Fund');
  await p.locator('.mw-sichern button', { hasText: pruef }).click();
  await platz().waitFor();
  // Der Platz ist belegt: Er fragt erst nach. Ein schneller Doppeltipp ist noch keine Antwort, erst ein ruhiger zweiter Tipp.
  await platz().evaluate((k) => { k.click(); k.click(); });
  await p.waitForTimeout(400);
  check((await s.live()).taler === 500 && await platz().innerText() === await s.tr('Sicher? Spielstand {0} wird ersetzt', 1), 'Ein schneller Doppeltipp ersetzt noch nichts', { taler: (await s.live()).taler, knopf: await platz().innerText() });
  await platz().click(); await p.waitForTimeout(300);
  check((await s.live()).taler === 22, 'Eingespielt wird der neue Code', (await s.live()).taler);
  // Das Fenster ändert seine Größe (wie beim Drehen setzt die Tafel alle Stile neu), das Titelbild baut sich dabei nicht neu auf.
  await p.setViewportSize({ width: VW - 80, height: VH - 20 });
  await p.waitForTimeout(700);
  const zu = await p.evaluate(() => { const v = document.querySelector('.mw-sichern'); return { knoepfe: [...v.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.innerText), felder: [...v.querySelectorAll('textarea')].filter((x) => x.offsetParent).length, farbe: getComputedStyle(v.querySelector('[aria-live]')).color, knopf: getComputedStyle([...v.querySelectorAll('button')].pop()).backgroundColor }; });
  check(zu.knoepfe.length === 1 && zu.knoepfe[0] === await s.tr('Fertig') && zu.felder === 0, 'Nach einer neuen Größe steht nur „Fertig“ da', zu);
  check(zu.farbe === 'rgb(46, 125, 50)' && zu.knopf === 'rgb(67, 160, 71)', 'Die Meldung bleibt grün', zu);
  check(await s.mittig('.mw-sichern > div'), 'Die Tafel liegt wieder in der Mitte');
  await s.shot('holen');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  await s.bereit();
  const dorfName = await s.tr('Dorfladen');
  const da = await s.until(`const s = window.__game.scene.getScene('Menu'); return s.scene.isActive() && s.children.list.some((o) => o.type === 'Container' && o.list.some((c) => c.type === 'Text' && c.text.includes(${JSON.stringify(dorfName)})));`, '', 6000);
  check(da, 'Nach Escape zeigt das Titelbild den zurückgeholten Stand', (await s.texte('Menu')).slice(0, 12));
  await s.ende();
});

await run('weg', async () => {
  const s = await auf({ [KEY]: stadt({}), [`${KEY}-2`]: stadt({ stadt: 7, lastAt: Date.now() + 57 * MIN }) }, { url: KARTE, init: uhr });
  const { p } = s;
  const siege = () => p.evaluate(() => window.__save().city.kampf.dienst?.wins ?? 0);
  const vorher = await siege();
  await s.start('Shop', {});
  await p.evaluate(() => { window.__pause(15); window.__off += 30 * 60000; });
  await s.start('Map');
  await s.until(`return window.__save().city.kampf.dienst.wins > ${vorher};`, 'Wachdienst abgerechnet');
  check(await siege() - vorher === 1, '15 Minuten weg und 30 gespielt: ein Sieg, nicht drei', await siege() - vorher);
  await s.until(`return window.__game.scene.getScene('Map').card?.id === 'weg';`, 'Tafel „Während du weg warst“');
  await p.waitForTimeout(500);
  await s.shot('weg');
  // Zwei Pausen im Laden, dann die Karte: Beide zählen.
  await s.start('Shop', {});
  const mitte = await siege();
  await p.evaluate(() => { window.__pause(15); window.__off += 5 * 60000; window.__pause(15); });
  await s.start('Map');
  await s.until(`return window.__save().city.kampf.dienst.wins > ${mitte};`, 'Wachdienst abgerechnet');
  check(await siege() - mitte === 2, 'Zwei Pausen hintereinander zählen beide', await siege() - mitte);
  // Mit offenem Menü zurückkommen und gleich den Spielstand wechseln: Dort steht kein fremder Bericht.
  await s.start('Shop', {}); await s.start('Map');
  await s.until(`return !window.__game.scene.getScene('Map').card;`, 'keine Tafel offen');
  await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); m.openMenu(false); });
  await p.waitForTimeout(300);
  await p.evaluate(() => window.__pause(20));
  check(await p.evaluate(() => !!window.__away.report()), 'Der Bericht wartet, solange das Menü offen ist');
  await p.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.lastAt = Date.now(); localStorage.setItem(k, JSON.stringify(s)); }, `${KEY}-2`);
  await s.klick('Map', await s.tr('Spielstand {0}', 1));
  await s.klick('Map', await s.tr('Laden'));
  await s.until('return window.__save().stadt === 7;', 'Spielstand 2 ist geladen');
  check(await p.evaluate(() => window.__away.report()) === null, 'Im anderen Spielstand gilt er nicht', await p.evaluate(() => window.__away.report()));
  await s.ende();
});

await run('sehen', async () => {
  const s = await auf({ [KEY]: hof({}) });
  const { p } = s;
  const einst = await s.tr('Einstellungen');
  await s.klick('Menu', einst); await s.klick('Menu', 'sehen'); await s.klick('Menu', 'bigText-an');
  check((await s.live()).bigText === true, 'Große Schrift ist an');
  await p.setViewportSize({ width: VH, height: VW });
  await s.until(`return window.__game.scale.width === ${VH} && window.__game.scene.isActive('Menu') && !window.__game.scene.getScene('Menu').children.list.some((o) => o.name === 'sehen-fertig');`, 'Das Titelbild ist gedreht');
  await p.waitForTimeout(600);
  await p.evaluate(() => { window.__boot = 0; window.__game.scene.getScene('Boot').events.on('start', () => { window.__boot++; }); });
  await s.klick('Menu', einst); await s.klick('Menu', 'sehen');
  await p.waitForTimeout(600);
  check(await p.evaluate(() => window.__boot) === 0 && !!(await s.knopf('Menu', 'sehen-fertig')), 'Die Tafel geht beim ersten Mal auf, das Spiel baut sich nicht neu auf', await s.aktiv());
  await s.shot('sehen');
  await s.ende();
});

await run('ohnegl', async () => {
  const s = await auf({ [KEY]: hof({}) }, { args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] });
  const { p } = s;
  check(await p.evaluate(() => window.__game.renderer.type) === 1, 'Das Spiel läuft ohne WebGL');
  /** Farbe des Spielbilds an dieser Stelle. */
  const farbe = (o) => p.evaluate(({ x, y }) => [...window.__game.canvas.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3)], o);
  const gruen = ([r, g, b]) => g > r + 40 && g > b + 40;
  const weiter = await p.evaluate(() => { let f = null; for (const o of window.__game.scene.getScene('Menu').children.list) if (o.type === 'Container' && o.input && o.list.some((c) => c.type === 'Text' && c.text.includes('★'))) f = { x: o.x, y: o.y, w: o.width, h: o.height }; return f; });
  const tafel = await farbe({ x: weiter.x - weiter.w / 2 - 14, y: weiter.y });
  check(tafel.every((v) => v > 225) && gruen(await farbe({ x: weiter.x - weiter.w / 2 + 40, y: weiter.y + weiter.h * 0.3 })), 'Tafel und Knopf im Titelbild haben ihre Flächen', tafel);
  // Bilder im 3D-Look sind ohne WebGL genau so groß wie ihr Rahmen: Sonst wäre nur ihre linke obere Ecke zu sehen.
  const schief = await p.evaluate(() => Object.values(window.__game.textures.list).filter((t) => !/^_|^[0-9a-f-]{36}$/.test(t.key) && t.frames.__BASE && t.source[0]?.isCanvas && Math.abs(t.frames.__BASE.cutWidth - t.source[0].width) > 1).map((t) => t.key));
  check(!schief.length, 'Kein Bild ist abgeschnitten', schief.slice(0, 12));
  await s.shot('ohnegl_titel');
  await s.klick('Menu', await s.tr('Einstellungen'));
  await p.waitForTimeout(500);
  const fertig = await s.knopf('Menu', await s.tr('Fertig'));
  const blatt = await farbe({ x: fertig.x - fertig.w / 2 - 60, y: fertig.y });
  check(blatt.every((v) => v > 225), 'Die Einstellungen liegen auf einem Blatt', blatt);
  check(gruen(await farbe({ x: fertig.x - fertig.w / 2 + 40, y: fertig.y + fertig.h * 0.3 })), '„Fertig“ hat seine Fläche');
  await s.shot('ohnegl_einstellungen');
  await s.ende();
});

await run('rund', async () => {
  const s = await auf({ [KEY]: stadt({}) }, { url: KARTE, init: () => { delete CanvasRenderingContext2D.prototype.roundRect; } });
  check((await s.aktiv()).includes('Map'), 'Das Spiel kommt bis auf die Karte', await s.aktiv());
  await s.p.waitForTimeout(1500);
  await s.shot('rund');
  // Auf der Karte gleich mit: Auch die Postkarte liegt nach einer neuen Fenstergröße wieder in der Mitte.
  // Rund fünf Sekunden nach dem Start legt die Karte von selbst eine Tafel hin. Auf einem langsamen Rechner liegt sie hier schon, und dann geht der Fotomodus nicht auf.
  await s.p.evaluate(() => { const m = window.__game.scene.getScene('Map'); if (m.card) m.closeCard(false); m.enterPhoto(); });
  await s.p.waitForTimeout(600);
  await s.p.evaluate(() => window.__game.scene.getScene('Map').shoot());
  await s.until('return window.__foto.isOpen();', 'Postkarte ist offen');
  await s.p.setViewportSize({ width: VW - 80, height: VH - 20 });
  await s.p.waitForTimeout(700);
  check(await s.mittig('.mw-postkarte > div'), 'Die Postkarte liegt nach einer neuen Fenstergröße wieder in der Mitte');
  await s.shot('postkarte');
  await s.ende();
});

console.log('errors', errs);
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
