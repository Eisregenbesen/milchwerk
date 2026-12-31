// Zufallstipper (seit 0.99): tippt, zieht, dreht und lädt neu, kreuz und quer durch alle Bilder, und meldet jeden Absturz und jeden Unsinn.
// Das Spiel zeichnet dabei nicht, es rechnet nur Schritt für Schritt (headlessStep). So schafft er etwa 50 Tipps je Sekunde.
// Gemeldet werden: Seitenfehler, „NaN“, „undefined“ oder „{0}“ in Texten, fehlende Übersetzungen, zwei Bilder auf einmal, zu volle
// Fächer, Ware an zwei Stellen, Zahlen unter null, doppelte Baupläne oder Häuser und ein Spielstand, der nach dem Neuladen anders ist.
//   node tests/zufall.mjs <port|land> <de|en|es|ru> [Startzahl] [neu|hof|stadt|gross] [Sekunden] [Szene]   (URL= für einen anderen Bau)
// Mit Szene (Bauhof, Battle, Galerie, Tages, Sahne, Map, Game) kehrt er immer wieder dorthin zurück. LOG=1 zeigt die letzten Schritte.
// Endet mit „ALLES OK“, sonst mit einer Zeile je Fund und den Tipps davor.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de', start0 = '1', stand = 'stadt', secs = '30', szene = ''] = process.argv.slice(2);
let port = fmt === 'port';
const size = () => (port ? { width: 540, height: 960 } : { width: 960, height: 540 });
const KEY = 'milchwerk-save-v2';
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: size(), timezoneId: 'Europe/Berlin' })).newPage();
const funde = new Map();
let log = [];
const fund = (was, info = '') => { const f = funde.get(was); if (f) f.n++; else funde.set(was, { n: 1, info, log: log.slice(-12) }); };
// Vollbild und Teilen verlangen einen echten Fingertipp. Dass der Browser sie hier ablehnt, ist kein Fehler des Spiels.
p.on('pageerror', (e) => { if (!/Permissions check failed|NotAllowedError/.test(String(e))) fund(`Seitenfehler ${e}`, (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 700)); });
p.on('console', (m) => { if (m.type() === 'error') fund(`Konsole ${m.text().slice(0, 200)}`); });
p.on('dialog', (d) => { d.dismiss().catch(() => {}); });

// ---------- Spielstände ----------
const now = Date.now();
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 3000, upgrades: { h_leitung: 1, regal: 1, produkt: 4 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 9000, xp: 900, level: 5, newSorts: [], tillAt: now - 5e6, friends: {}, wishSeen: true, ...o });
const story = { prolog: 'gesehen', later: 0, moments: [], notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L, story, ...shop({}), ...o });
const MEILEN = ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne'];
const STAENDE = {
  neu: null,
  hof: v3({ day: 6, stars: 12, taler: 400, stock: { vollmilch: [5, 6, 8], kakao: [1, 3, 105], joghurt: [3, 104, 7] }, xp: 100, level: 2 }),
  stadt: v3({
    stadt: 250000, mode: 'bio', shops: { hof: shop({ day: 20 }), dorf: shop({ day: 15 }), markt: shop({ day: 20 }) }, stars: 14, day: 8, miles: MEILEN.slice(0, 3), sahne: 6,
    city: {
      goals: [true, true, true, false, false, false, false], rampAt: now - 6 * 3600e3, built: { bauernhaus: 6, wachhaus: 1, kuhweide: 2, baeckerei: 1 }, stock: { rohmilch: 20, brot: 20 },
      made: { kuhweide: 3, baeckerei: 2 }, firstOrders: 3, ramp: { holz: 9, stein: 6 }, ruf: { level: 6, xp: 40 }, kampf: { best: 12, stage: 13, seen: true, chests: [5, 3, 2] },
    },
  }),
  gross: v3({ mode: 'gross', stadt: 900000, shops: { hof: shop({}), dorf: shop({}), markt: shop({}), bio: shop({ day: 16 }) }, miles: MEILEN, level: 4, stars: 8, day: 5, sahne: 20, hard: true }),
};

const bereit = () => p.waitForFunction(() => !!window.__game && window.__game.scene.scenes.length > 3
  && window.__game.scene.getScenes(true).some((s) => ['Menu', 'Map', 'Game', 'Prolog', 'Shop'].includes(s.scene.key)), null, { timeout: 40000 });
let runde = 0;
/** Hält die Zeichenschleife an und legt den Tipper in die Seite. */
const einbauen = () => p.evaluate(({ KEY, zahl }) => {
  const g = window.__game;
  const A = window.__zufall = { t: performance.now(), log: [], funde: {}, bilder: {}, schritte: 0, z: zahl };
  g.loop.stop();
  const echt = Date.now.bind(Date);
  let plus = 0;
  Date.now = () => echt() + plus;
  const rnd = () => { A.z = (A.z * 1664525 + 1013904223) >>> 0; return A.z / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const fund = (was, info = '') => { const f = A.funde[was]; if (f) f.n++; else A.funde[was] = { n: 1, info: String(info).slice(0, 900), log: A.log.slice(-12) }; };
  // Phaser findet das oberste Bild unter dem Finger über die Liste des zuletzt Gezeichneten: Die entsteht hier ohne Zeichnen.
  const liste = (s) => {
    s.sys.displayList.depthSort();
    for (const c of s.cameras.cameras) {
      c.preRender();
      if (!c.visible) continue;
      const add = (o) => { if (!o.willRender?.(c)) return; c.renderList.push(o); if (o.type === 'Container') o.list.forEach(add); };
      s.sys.displayList.list.forEach(add);
    }
  };
  const lauf = (n, dt) => {
    for (let i = 0; i < n; i++) {
      A.t += dt; plus += dt;
      try { g.headlessStep(A.t, dt); g.scene.getScenes(true).forEach(liste); } catch (e) { fund(`Absturz ${e}`, (e.stack || '').split('\n').slice(0, 7).join(' | ')); }
    }
  };
  A.lauf = lauf;
  const maus = (type, x, y, buttons) => {
    try { g.canvas.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons, bubbles: true, cancelable: true })); } catch (e) { fund(`Absturz ${e}`, e.stack); }
  };
  // Fragt nach, bevor alles weg ist, und wirft den Stand trotzdem um: Damit käme der Tipper nie weit.
  const NIE = /neu aufbauen|Neues Spiel|Neu anfangen|löschen|Rebuild|Delete|New game|Reconstruir|Borrar|Отстроить|Удалить/i;
  // Pause, Zurück und Vorspulen nur selten, sonst landet er immer im Menü.
  const SELTEN = /^(II|.{0,3}▸▸.*)$|Zurück|Menü|Zur Karte|^Karte$|Beenden|Back|Menu|To the map|Atrás|Volver|Mapa|Назад|Меню|карт/i;
  const schau = () => {
    const rect = g.canvas.getBoundingClientRect(), k = rect.width / g.scale.width, keys = [], ziele = [];
    for (const s of g.scene.getScenes(true)) {
      const key = s.scene.key;
      if (key === 'Cursor') continue;
      keys.push(key);
      const cam = s.cameras.main;
      const walk = (o, vis) => {
        const v = vis && o.visible !== false && (o.alpha ?? 1) > 0.02;
        if (o.type === 'Text' && v && /NaN|undefined|Infinity|\[object|\{\d\}|\bnull\b/.test(o.text)) fund(`Text in ${key}: ${o.text.slice(0, 80)}`);
        if (Number.isNaN(o.x) || Number.isNaN(o.y) || Number.isNaN(o.scaleX)) fund(`Lage NaN in ${key}: ${o.type} ${o.text || o.texture?.key || ''}`);
        if (v && o.input?.enabled && o.getWorldTransformMatrix) {
          const m = o.getWorldTransformMatrix(), w = o.displayWidth || o.width, h = o.displayHeight || o.height;
          const x = m.tx - cam.scrollX + (0.5 - (o.originX ?? 0.5)) * w, y = m.ty - cam.scrollY + (0.5 - (o.originY ?? 0.5)) * h;
          const t = o.list ? o.list.filter((c) => c.type === 'Text').map((c) => c.text).join('/') : '';
          ziele.push({ x: rect.left + x * k, y: rect.top + y * k, w: w * k, h: h * k, t: (t || o.texture?.key || o.type).slice(0, 40) });
        }
        if (o.list) o.list.forEach((c) => walk(c, v));
      };
      s.children.list.forEach((o) => walk(o, true));
    }
    const im = (h) => h.x > 2 && h.y > 2 && h.x < innerWidth - 2 && h.y < innerHeight - 2;
    return { key: keys.join('+'), n: keys.length, ziele: ziele.filter((h) => im(h) && !NIE.test(h.t) && (keys[0] === 'Menu' || rnd() < 0.06 || !SELTEN.test(h.t))) };
  };
  const laden = () => {
    const s = g.scene.getScene('Game');
    if (!g.scene.isActive('Game') || !s.shelves) return;
    const da = new Set();
    s.shelves.forEach((sh) => {
      if (sh.items.length > sh.cap) fund('Fach zu voll', `${sh.items.length} von ${sh.cap}`);
      sh.items.forEach((it) => { if (da.has(it) || s.items.includes(it)) fund('Ware an zwei Stellen', it.st); if (!it.active) fund('Ware im Fach ist schon weg', it.st); da.add(it); });
    });
    if (new Set(s.items).size !== s.items.length) fund('Lose Ware doppelt');
    s.items.forEach((it) => { if (it.st === 'shelf' || !it.active) fund(`Lose Ware mit falschem Zustand: ${it.st}`); });
    if (!s.running) return;
    if (!(s.combo >= 0) || !(s.hearts >= 0)) fund('Kombo oder Herzen', `${s.combo} ${s.hearts}`);
    // `inspect` ist −1, wenn die Kontrolle durchgefallen ist.
    for (const [k, v] of Object.entries(s.stats)) if (typeof v === 'number' && (!Number.isFinite(v) || (v < 0 && k !== 'inspect'))) fund(`Tageszahl ${k}`, v);
    s.orders.filter(Boolean).forEach((o) => { if (!(o.patience > -1) || !(o.pay > 0)) fund('Bestellung ohne Lohn oder Geduld', `${o.patience} ${o.pay}`); });
  };
  const speicher = () => {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const J = JSON.parse(raw), c = J.city;
    // Unter null dürfen nur die Ladenkasse (Schulden), der Tag der letzten Post und die Tage der Sammel-Tafel (−1: noch keiner).
    // Seit 0.99.12 auch die Summe aller Ausgaben, aber nur genau −1: Ein alter Stand hat sie noch nicht geschätzt.
    const go = (o, path) => {
      if (typeof o === 'number') { if (o < 0 && !/post\.tag|sammeln\.(tag|heute|block)|taler$/.test(path) && !(o === -1 && path.endsWith('.extra.summe'))) fund(`Unter null ${path}`, o); if (!Number.isInteger(o) && /(taler|stadt)$/i.test(path)) fund(`Krumme Taler ${path}`, o); }
      else if (o && typeof o === 'object') for (const [a, v] of Object.entries(o)) go(v, `${path}.${/^\d+$/.test(a) ? '#' : a}`);
    };
    go(J, '');
    if (J.sahneSpent > J.sahne) fund('Mehr Sahne ausgegeben als da', `${J.sahneSpent} von ${J.sahne}`);
    if (new Set(J.erfolge).size !== J.erfolge.length) fund('Erfolg doppelt');
    if (!c) return;
    if (new Set(c.plans).size !== c.plans.length || c.plans.length > 3) fund('Baupläne doppelt oder zu viele', c.plans);
    if (!c.town) return;
    const feld = new Set();
    c.town.placed.forEach((q) => { for (const k of [`u${q.uid}`, `${q.c},${q.r}`]) { if (feld.has(k)) fund('Zwei Häuser auf einem Feld', k); feld.add(k); } });
  };
  const tippen = () => {
    A.schritte++;
    const s = schau();
    A.bilder[s.key] = (A.bilder[s.key] || 0) + 1;
    if (s.n > 1) fund(`Zwei Bilder auf einmal: ${s.key}`);
    const V = [innerWidth, innerHeight], r = rnd(), klein = s.ziele.filter((h) => h.w < V[0] * 0.9 || h.h < V[1] * 0.4), ziele = klein.length ? klein : s.ziele;
    const spiel = s.key === 'Game';
    // Damit auch Abende vorkommen, ist der Tag manchmal plötzlich um.
    if (spiel && rnd() < 0.02) { const q = g.scene.getScene('Game'); if (q.running) { q.timeLeft = Math.min(q.timeLeft, 0.5); A.log.push('Zeit um'); } }
    if (r < (spiel ? 0.45 : 0.74) && ziele.length) {
      const h = pick(ziele), x = h.x + (rnd() - 0.5) * h.w * 0.6, y = h.y + (rnd() - 0.5) * h.h * 0.6;
      A.log.push(`${s.key} ${h.t}`);
      maus('mousemove', x, y, 0); maus('mousedown', x, y, 1);
      if (rnd() < 0.5) lauf(1, 16);
      maus('mouseup', x, y, 0);
      if (rnd() < 0.15) { lauf(1, 30); maus('mousedown', x, y, 1); maus('mouseup', x, y, 0); A.log.push('doppelt'); }
    } else if (r < 0.9 && (spiel || s.key === 'Bauhof') && ziele.length > 1) {
      const a = pick(ziele), z = pick(ziele);
      A.log.push(`${s.key} ${a.t} nach ${z.t}`);
      maus('mousemove', a.x, a.y, 0); maus('mousedown', a.x, a.y, 1); lauf(1, 16);
      maus('mousemove', (a.x + z.x) / 2, (a.y + z.y) / 2, 1); lauf(1 + Math.floor(rnd() * (rnd() < 0.1 ? 60 : 3)), 16);
      maus('mousemove', z.x, z.y, 1); lauf(1, 16);
      if (rnd() < 0.97) maus('mouseup', z.x, z.y, 0);
    } else if (r < 0.95) {
      const x = rnd() * V[0], y = rnd() * V[1];
      A.log.push(`${s.key} bei ${x | 0},${y | 0}`);
      maus('mousedown', x, y, 1); maus('mouseup', x, y, 0);
    } else if (r < 0.985) {
      A.log.push(`${s.key} wischen`);
      maus('mousedown', rnd() * V[0], rnd() * V[1], 1); lauf(1, 16);
      const x = rnd() * V[0], y = rnd() * V[1];
      maus('mousemove', x, y, 1); lauf(1, 16); maus('mouseup', x, y, 0);
    } else if (r < 0.99) {
      const [key, keyCode] = pick([['Escape', 27], ['Enter', 13], [' ', 32], ['p', 80]]);
      A.log.push(`Taste ${key}`);
      for (const q of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(q, { key, code: key, keyCode, bubbles: true }));
    } else if (r < 0.995) { const h = pick([0.1, 1, 5, 14, 30]); plus += h * 3600e3; A.log.push(`${h} Stunden später`); }
    lauf(1 + Math.floor(rnd() * 14), rnd() < 0.1 ? 100 : 33);
    laden();
    if (A.schritte % 10 === 0) speicher();
  };
  A.los = async (n, ms) => {
    const t = performance.now();
    for (let i = 0; i < n && performance.now() - t < ms; i++) {
      try { tippen(); } catch (e) { fund(`Absturz ${e}`, e.stack); }
      if (i % 4 === 3) await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
    }
    return { funde: A.funde, bilder: A.bilder, schritte: A.schritte, log: A.log.slice(-12), miss: [...(window.__i18n?.missing ?? [])] };
  };
}, { KEY, zahl: (+start0 * 7919 + ++runde * 104729) >>> 0 });

/** Das Wichtigste aus dem Spielstand: Neuladen darf daran nichts ändern. */
// Mit einem Bauleiter zählen die Teile am Bauplan nicht: Er trägt auch beim Neuladen welche hin, das Brett steht aus demselben Grund nicht dabei.
const KERN = (k) => {
  const s = JSON.parse(localStorage.getItem(k) || '{}'), c = s.city ?? {};
  return { mode: s.mode, taler: s.taler, stadt: s.stadt, stars: s.stars, day: s.day, xp: s.xp, sahne: s.sahne, upgrades: s.upgrades, shops: s.shops, miles: s.miles, stock: s.stock, built: c.built, placed: c.town?.placed, gear: c.kampf?.gear, chests: c.kampf?.chests, plans: c.plans, progress: c.yard?.bauleiter ? undefined : c.progress, plots: c.plots, ruf: c.ruf };
};

await p.goto(URL0);
await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, STAENDE[stand]]);
await p.reload(); await bereit(); await p.waitForTimeout(500); await einbauen();
let z = +start0 * 31 + 7;
const rnd = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296; };
const bilder = {};
let schritte = 0, teil = { bilder: {}, schritte: 0 };
const zaehlen = () => { schritte += teil.schritte; for (const [k, n] of Object.entries(teil.bilder)) bilder[k] = (bilder[k] || 0) + n; teil = { bilder: {}, schritte: 0 }; };
const t0 = Date.now();
while (Date.now() - t0 < +secs * 1000) {
  const r = await p.evaluate(([n, ms]) => window.__zufall.los(n, ms), [40, 4000]).catch((e) => { fund(`Abbruch ${String(e).slice(0, 160)}`); return null; });
  if (r) {
    teil = r; log = r.log;
    for (const [k, v] of Object.entries(r.funde)) if (!funde.has(k)) funde.set(k, v);
    r.miss.forEach((m) => fund(`Übersetzung fehlt: ${m}`));
  }
  if (szene && r && rnd() < 0.7) {
    await p.evaluate((k) => {
      const g = window.__game, s = g.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor');
      if (!s || g.scene.isActive(k)) return;
      s.scene.start(k); window.__zufall.log.push(`-> ${k}`); window.__zufall.lauf(2, 16);
    }, szene);
  }
  const q = rnd();
  if (q < 0.35) {
    port = !port;
    await p.setViewportSize(size()); await p.waitForTimeout(60);
    await p.evaluate(() => { window.__zufall.log.push('gedreht'); window.__zufall.lauf(3, 16); });
  } else if (q < 0.47 || !r) {
    zaehlen();
    const vor = await p.evaluate(KERN, KEY).catch(() => null);
    await p.reload();
    await bereit().catch(() => fund('Das Spiel startet nach dem Neuladen nicht'));
    const nach = await p.evaluate(KERN, KEY);
    if (vor?.mode) for (const k of Object.keys(vor)) if (JSON.stringify(vor[k]) !== JSON.stringify(nach[k])) fund(`Neuladen ändert ${k}`, `${JSON.stringify(vor[k])?.slice(0, 300)} -> ${JSON.stringify(nach[k])?.slice(0, 300)}`);
    await einbauen();
  }
}
zaehlen();
if (process.env.LOG) console.log(log.join(' > '));
console.log(`${fmt} ${L} ${start0} ${stand} ${szene}: ${schritte} Tipps`, JSON.stringify(bilder));
for (const [k, v] of funde) console.log(`FEHLER ${v.n}x ${k} ${v.info}\n       davor: ${(v.log || []).join(' > ')}`);
console.log(funde.size ? `${funde.size} FEHLER` : 'ALLES OK');
await b.close();
process.exit(funde.size ? 1 : 0);
