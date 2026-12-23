// Abgeschnittene und lückenhafte Bilder aus der Durchsicht nach 0.99.5:
//  haeuser  Kein Stadt-Bild (jede Stufe und Spielart) stößt oben an den Bildrand an: Dächer, Hüte, Rauch und Fahne sind ganz.
//  gaerten  Die Baumkronen in allen Hausgärten sind ganz (alle Spielarten und Jahreszeiten), der Garten liegt wie vorher.
//  leute    Zu Fasching sind Hutspitze, Ohren und Krone ganz, die Leute stehen auf demselben Fußpunkt.
//  tafel    Auf der Tafel des Fests ist das Geschenk oben ganz (Schelle des Faschingswagens).
//  karte    Oma Hannes Waldpostkarte hat kein Loch zwischen Himmel und Wiese.
//   node tests/repariert_g.mjs <port|land> <de|en|es|ru> [nur diese Prüfungen, mit Komma]
// Endet mit „ALLES OK“, sonst mit einer Zeile je FEHLER.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const [fmt = 'land', L = 'de', only = ''] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
// Ohne `?titel`: Mit dem Schalter gibt es keine Feste.
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [], fails = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
const will = (n) => !only || only.split(',').includes(n);
const ready = () => p.waitForFunction(() => !!window.__game && window.__game.scene.scenes.length > 3 && window.__game.scene.getScenes(true).some((s) => ['Menu', 'Map'].includes(s.scene.key)), null, { timeout: 60000 });
const shop = { day: 9, stars: 0, seen: 15, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0 };
// Eine Stadt mit allen Vierteln, sonst gibt es kein Fest.
const city = { goals: Array(7).fill(true), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [], built: {}, lots: [], town: { placed: [], stock: [], uid: 1 }, made: {}, stock: {}, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [], rampAt: Date.now(), tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {}, name: 'Teststadt' };
const stern = { ...shop, stars: 30 };
const save = { city, v: 3, mode: 'markt', shops: { hof: stern, dorf: stern }, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: L, story: { prolog: 'nein', later: 0, moments: [], notes: [], cards: ['karte1', 'karte5'], handover: 99 }, ...stern };
await p.goto(URL0);
await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, save]);
await p.reload();
await ready();
// Die Karte an einem Faschingstag öffnen, damit die Leute verkleidet sind.
await p.evaluate(() => { window.__town.clock = () => new Date(2027, 1, 7, 12); window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Map'); });
// Warten, bis die Karte mit dem neuen Datum steht (sie kann beim Aufruf schon offen gewesen sein).
await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').walkers?.some((w) => w.key.endsWith('k')), null, { timeout: 90000, polling: 200 });

if (will('gaerten')) {
  const r = await p.evaluate(() => {
    const s = window.__game.scene.getScene('Map'), T = s.textures, voll = [], schief = [], arten = new Set();
    const liste = window.__town.layout.placed;
    const h = { uid: 9001, id: 'bauernhaus', level: 1, c: 6, r: 6 };
    liste.push(h);
    // Ein Haus und ein großes Gebäude über die ganze Karte schieben: So kommt jede Garten-Spielart einmal vor.
    for (const season of ['fruehling', 'sommer', 'herbst', 'winter']) {
      s.season = season;
      for (const id of ['bauernhaus', 'rathaus']) for (let c = 0; c < 40; c++) for (let rr = 0; rr < 60; rr += 5) {
        Object.assign(h, { id, c, r: rr });
        s.buildHouses();
        const haus = s.houses.find((x) => x.p === h);
        if (!haus?.base) continue;
        const deco = s.gardenTop.list.find((o) => o.x === haus.base.x && o.y === haus.base.y);
        const key = deco.texture.key;
        if (arten.has(key)) continue;
        arten.add(key);
        const img = T.get(key).getSourceImage(), cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
        const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, img.width, 1).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] >= 128) n++;
        if (n) voll.push(`${key} ${n}`);
        // Rasen und oberes Bild haben denselben Abstand vom Fußpunkt zur Unterkante.
        const u = (o) => (1 - o.originY) * o.height;
        if (Math.abs(u(deco) - u(haus.base)) > 1) schief.push(`${key} ${u(deco).toFixed(1)} ${u(haus.base).toFixed(1)}`);
      }
    }
    liste.splice(liste.indexOf(h), 1);
    s.buildHouses();
    return { n: arten.size, voll, schief };
  });
  check(r.n === 96, 'gaerten: 6 Spielarten, Stadt und Land, beide Größen, 4 Jahreszeiten', r.n);
  check(!r.voll.length, 'gaerten: keine Baumkrone ist abgeschnitten', r.voll);
  check(!r.schief.length, 'gaerten: der Garten liegt wie vorher', r.schief);
}

if (will('leute')) {
  const r = await p.evaluate(async () => {
    const s = window.__game.scene.getScene('Map'), T = s.textures, voll = [];
    const keys = T.getTextureKeys().filter((k) => /^town_(ped|gast)\d+k_\d$/.test(k));
    for (const k of keys) {
      const snap = await new Promise((res) => T.get(k).snapshot(res));
      const c = document.createElement('canvas'); c.width = snap.width; c.height = snap.height;
      const x = c.getContext('2d'); x.drawImage(snap, 0, 0);
      const d = x.getImageData(0, 0, c.width, 1).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] >= 128) n++;
      if (n) voll.push(`${k} ${n}`);
    }
    // Abstand vom Fußpunkt zur Unterkante: wie bei der unverkleideten Person 0,05 von 128 Punkten.
    const fuss = s.walkers.filter((w) => w.key.endsWith('k')).map((w) => +((1 - w.o.originY) * w.o.height).toFixed(2));
    return { n: keys.length, voll, fuss };
  });
  check(r.n > 0 && r.fuss.length > 0, 'leute: verkleidete Leute unterwegs', r);
  check(!r.voll.length, 'leute: Hut, Ohren und Krone sind ganz', r.voll);
  check(r.fuss.every((f) => Math.abs(f - 6.4) < 0.1), 'leute: Fußpunkt wie vorher', r.fuss);
}

if (will('tafel')) {
  const n = await p.evaluate(() => {
    const s = window.__game.scene.getScene('Map');
    window.__fest.open(s);
    const i = s.textures.get('fest_lohn_faschingswagen').getSourceImage(), c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const voll = (y) => { const d = x.getImageData(0, y, c.width, 1).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] >= 128) n++; return n; };
    let gemalt = 0; for (let y = 0; y < c.height; y++) gemalt += voll(y);
    return { oben: voll(0), gemalt };
  });
  check(n.oben === 0 && n.gemalt > 5000, 'tafel: der Faschingswagen auf der Festtafel ist oben ganz', n);
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !window.__fest.panel.open, null, { timeout: 10000, polling: 100 });
}

if (will('karte')) {
  await p.evaluate(() => window.__album.notebook(window.__game.scene.getScene('Map'), { tab: 1, detail: 'karte5' }));
  await p.waitForFunction(() => window.__game.textures.exists('pk_wald'), null, { timeout: 30000, polling: 100 });
  const n = await p.evaluate(() => {
    const i = window.__game.textures.get('pk_wald').getSourceImage(), c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    // Ohne den äußersten Rand: Dort wackelt die Kante mit Absicht.
    const d = x.getImageData(8, 8, c.width - 16, c.height - 16).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] < 250) n++;
    return n;
  });
  check(n === 0, 'karte: Waldpostkarte ohne durchsichtige Stellen', n);
}

// Zuletzt, weil dafür alle Gebäude-Bilder neu gebaut werden.
if (will('haeuser')) {
  const dir = new URL('../src/town-art/', import.meta.url).pathname;
  const ids = [...new Set(readdirSync(dir).flatMap((f) => [...readFileSync(dir + f, 'utf8').matchAll(/(?:\bid: |\b(?:one|prop|v)\()'(\w+)'/g)].map((m) => m[1])))];
  const r = await p.evaluate((ids) => {
    const s = window.__game.scene.getScene('Map'), T = s.textures, voll = [], fehler = [], seen = new Set();
    // Das flache Ausgangsbild wird gleich nach dem Bauen weggeworfen: vorher die oberste Zeile ansehen.
    const orig = T.remove.bind(T);
    T.remove = (k) => {
      const key = typeof k === 'string' ? k : k.key;
      // Brücke und Steg sind von oben gesehen und reichen mit Absicht bis an den Rand.
      if (key.startsWith('ta_') && !/^ta_(steinbruecke|steg)_/.test(key) && !seen.has(key)) {
        seen.add(key);
        const img = T.get(key).getSourceImage(), c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, img.width, 1).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] >= 128) n++;
        if (n) voll.push(`${key} ${n}`);
      }
      return orig(k);
    };
    for (const k of T.getTextureKeys()) if (/^t[ab]_/.test(k)) orig(k);
    for (const id of ids) for (const l of [1, 4, 7]) for (let v = 0; v < 3; v++) { try { s.houseSolid(id, l, v); } catch (e) { fehler.push(`${id} ${e.message}`); } }
    T.remove = orig;
    // Die Karte zeigt noch die weggeworfenen Bilder: anhalten, bevor sie wieder gezeichnet wird.
    s.scene.stop();
    return { n: seen.size, voll, fehler };
  }, ids);
  check(r.n > 150 && !r.fehler.length, 'haeuser: alle Stadt-Bilder gebaut', { n: r.n, fehler: r.fehler });
  check(!r.voll.length, 'haeuser: kein Bild ist oben abgeschnitten', r.voll);
}

check(!errs.length, 'keine Fehler im Spiel', errs.slice(0, 5));
const missing = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(!missing.length, 'alle Texte übersetzt', missing);
await b.close();
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
