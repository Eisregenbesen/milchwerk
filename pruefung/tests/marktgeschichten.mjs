// URL=http://127.0.0.1:5173/ node tests/marktgeschichten.mjs
// Frischer Browser, normale Startseite. Vorbereitete Ware in den Regalen, echte Bestellungen und Tagesabschlüsse.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const codes = [...readFileSync(new URL('../src/config.ts', import.meta.url), 'utf8').matchAll(/\{ id: '(\w+)'[^\n]*market: '\w+'/g)].map((m) => m[1]);
const vp = process.env.HOCH ? { width: 390, height: 812 } : { width: 1280, height: 720 };
try {
  const page = await browser.newPage({ viewport: vp, locale: 'de-DE' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Vite darf die laufende Schicht während einer Prüfung nicht neu laden.
  await page.routeWebSocket('**', () => {});
  await page.goto(process.env.URL || new URL('../dist-single/index.html', import.meta.url).href);
  await page.waitForFunction(() => window.__game?.scene?.isActive('Menu') && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });
  await page.evaluate((codes) => {
    const g = window.__game, sv = window.__save();
    const s = g.scene.getScene('Game');
    g.loop.sleep();
    let now = performance.now();
    const step = () => g.headlessStep(now += 34, 34);
    const check = (v, msg) => {
      if (!v) throw Error(s.m.id + ' ' + msg + ' ' + JSON.stringify({
        day: sv.day, brief: s.stats.marktbrief, chip: chip(), erkannt: s.briefHeute(), bunt: s.bunt,
        bonus: s.stats.bonusSales, neu: s.lektion, tut: s.tut, exam: s.exam, talk: s.talkNow,
      }));
    };
    const reset = (mode, teil = 0) => {
      const gelernt = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'kh-uhr', 'kh-hanne', 'kh-regen', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
      const code = mode === 'hof' && teil ? 108 : mode === 'bio' ? 208 : mode === 'feinkost' ? 4008 : 8;
      const stock = Object.fromEntries(codes.map((id) => [id, Array(6).fill(code)]));
      Object.assign(sv, { mode, stock, started: true, day: 20 + teil, stars: 12, level: 6, xp: 2000, taler: 5000,
        news: 15, know: 15, seen: 15, newSorts: [], wishSeen: true, tutDone: true, sound: 0, music: 0 });
      sv.album.n.fill(6);
      sv.story.moments = gelernt.slice();
      sv.lern.da = gelernt;
    };
    const start = () => {
      if (g.scene.isActive('Game')) s.scene.restart({});
      else g.scene.getScene('Menu').scene.start('Game', {});
      step(); step();
    };
    const begin = () => {
      for (let i = 0; i < 4; i++) {
        const c = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input);
        if (!c) break;
        c.emit('pointerdown', g.input.activePointer);
      }
      check(s.running, 'Schicht läuft nicht ' + s.talkNow);
      s.drawHud();
    };
    const verkauf = (kind = 'normal', p = s.products[0], n = 1, who) => {
      const o = s.addOrder({ slot: 0, kind, counts: [[p, n]], pay: 10, title: kind, patience: 10, max: 10, face: 'face_1', who });
      serve(o);
    };
    const serve = (o) => {
      const before = s.stats.served;
      s.updateOrders(0);
      check(o.ready, 'Ware fehlt ' + o.kind);
      s.tryServe(o);
      check(s.stats.served === before + 1, 'Verkauf fehlt ' + o.kind);
    };
    const chip = () => s.children.getByName('marktbrief')?.list.find((o) => o.type === 'Text')?.text;
    const schild = () => s.children.getByName('marktbrief-morgen');
    const aufgabe = (mode, teil) => {
      switch (mode) {
        case 'hof':
          if (teil) verkauf('normal', s.stations[0].product);
          else for (let i = 0; i < 3; i++) verkauf();
          break;
        case 'dorf':
          check(s.spawnWish(s.wishes[0]), 'Wunsch fehlt');
          serve(s.orders[0]);
          break;
        case 'markt':
          if (teil) s.earn(s.stats.goal);
          else {
            s.bringEmpties(140, 180, 2);
            s.collectEmpty(s.empties[0]);
            s.collectEmpty(s.empties[0]);
          }
          break;
        case 'bio':
          verkauf(teil ? 'bio' : 'normal', s.products[0], teil ? 1 : 3);
          break;
        case 'gross':
          if (teil) {
            check(s.spawnCafe(s.cafes[0]), 'Café fehlt');
            serve(s.orders[0]);
          } else for (let i = 0; i < 2; i++) {
            s.spawn(s.products[0], 5, 120, 120, 120, 120, 0, false, false, 4);
            s.unpack(s.items.at(-1), null);
          }
          break;
        case 'feinkost':
          verkauf(teil ? 'kenner' : 'normal', s.products.find((p) => p.ripens));
          break;
        case 'bahnhof':
          for (let i = 0; i < (teil ? s.trains[0].n : 2); i++) verkauf('pendler', s.products[i % 3], 1, 'zug0');
      }
    };
    const album = (face, n) => {
      window.__album.notebook(s, { tab: 2, detail: 'kunde:' + face }, false);
      const h = window.__story.notebookHits.find((h) => h.id === 'briefe');
      check(h, 'Briefknopf fehlt');
      const b = s.children.list.find((o) => o.input && o.x === h.x && o.y === h.y);
      b.emit('pointerdown', g.input.activePointer);
      const texte = s.children.list.filter((o) => o.type === 'Text' && o.depth === 5602);
      check(texte.filter((t) => t.text.includes('✓')).length === n, 'Album ' + n);
      for (const t of texte) {
        const r = t.getBounds();
        check(r.x >= 0 && r.y >= 0 && r.right <= g.scale.width && r.bottom <= g.scale.height, 'Textrand ' + t.text);
      }
    };
    window.briefTest = { reset, step, start, begin, check, schild, chip, aufgabe, album, verkauf };
  }, codes);
  await page.evaluate(() => {
    const { reset, step, start, begin, check, schild, chip, verkauf } = window.briefTest;
    const s = window.__game.scene.getScene('Game'), sv = window.__save();
    reset('hof'); sv.day = 1; sv.tutDone = false; start();
    check(s.tut && !s.stats.marktbrief && !schild(), 'Tutorial');
    reset('hof'); sv.album.n[9] = 0; start();
    check(!schild() && !s.stats.marktbrief, 'Unbekannte Figur');
    reset('hof'); start(); begin(); verkauf(); s.drawHud();
    check(chip() === '1/3', 'Zwischenstand');
    s.turn(); step(); step(); s.drawHud();
    check(chip() === '1/3', 'Drehen');
    s.hold(); start();
    check(s.stats.marktbrief?.stand === 0 && !sv.zahl['marktbrief-hof'], 'Abbruch');
    begin(); verkauf(); s.endDay();
    check(sv.zahl['marktbrief-hof'] === 1, 'Teilfortschritt am Abend');
    reset('hof'); start();
    check(s.stats.marktbrief?.stand === 1 && schild().list.some((o) => o.text?.includes('1/3')), 'Teilfortschritt am Morgen');
    const { sondertag, tages } = window.__meister;
    sondertag.startPruefung('ordnung'); start();
    check(!s.stats.marktbrief && !schild() && s.exam, 'Prüfung');
    sondertag.startTages(tages.tagesPlan('2025-11-17')); start();
    check(!s.stats.marktbrief && !schild() && s.chalDate, 'Challenge');
    sondertag.endSondertag();
    check(window.__save().zahl['marktbrief-hof'] === 1, 'Schutz des Spielstands');
  });
  for (const [id, face, n] of [['hof', 9, 3], ['dorf', 3, 1], ['markt', 8, 2], ['bio', 10, 3], ['gross', 0, 2], ['feinkost', 7, 1], ['bahnhof', 4, 2]]) {
    await page.evaluate(([id, face, n]) => {
      const { reset, start, begin, check, schild, chip, aufgabe, album } = window.briefTest;
      const s = window.__game.scene.getScene('Game'), sv = window.__save(), key = 'marktbrief-' + id;
      for (const t of [0, 1]) {
        reset(id, t);
        if (id === 'hof' && t) {
          start();
          check(!s.stations.length && !s.briefHeute() && !s.stats.marktbrief && !schild(), 'Keine Bitte um Hausgemachtes ohne Gerät');
          // Auch mit nur einem Gerät, etwa dem Butterfass, ist die Bitte lösbar.
          sv.upgrades.m_butter = 1;
        }
        sv.lang = t ? 'ru' : 'de';
        start();
        // An einem vollen Morgen (z. B. Bauernmarkt und drei Stammgäste) bleibt der Brief liegen.
        if (s.bunt && !schild()) {
          check(s.briefHeute() && !s.stats.marktbrief, 'Kein heimlicher Fortschritt');
          sv.day++;
          start();
        }
        check(s.stats.marktbrief?.teil === t && schild(), 'Bitte ' + t);
        begin();
        check(chip() && !schild(), 'Anzeige');
        const vorher = sv.zahl[key] || 0;
        aufgabe(id, t);
        s.drawHud();
        check(chip() === '✓' && (sv.zahl[key] || 0) === vorher, 'Häkchen ' + t);
        s.endDay(false);
        check(sv.zahl[key] === n + t, 'Feierabend ' + t);
        sv.lang = t ? 'es' : 'en';
        album(face, t + 1);
      }
    }, [id, face, n]);
    console.log(id, 'beide Bitten und Album OK');
  }
  await page.evaluate(() => {
    const { reset, step, start, begin, check, schild, chip, aufgabe } = window.briefTest;
    const g = window.__game, sv = window.__save(), s = g.scene.getScene('Game');
    // Die letzte Antwort steht am Tagesende. Bei Rekorden haben die Medaillen und Jackis Rekordsatz Vorrang.
    sv.lang = 'de';
    s.scene.start('Shop', { ...s.stats, rekordTag: false, rekordKombo: false });
    step(); step();
    const shop = g.scene.getScene('Shop');
    const blase = shop.children.getByName('jacki-satz');
    check(blase?.list.some((o) => o.text?.replace(/\s+/g, ' ').includes('Platz frei')), 'Jans Antwort fehlt');
    reset('bahnhof');
    shop.scene.start('Game', {});
    step(); step();
    check(!schild() && !s.stats.marktbrief, 'Kein dritter Brief');
    // Eine Pleite darf nicht schon vor dem Ausgleich gutschreiben. Schließt der Laden, bleibt die Bitte offen.
    for (const geschlossen of [false, true]) {
      reset('markt');
      sv.zahl['marktbrief-markt'] = 0;
      start(); begin();
      aufgabe('markt', 0);
      s.drawHud();
      check(chip() === '✓', 'Pfand');
      if (!geschlossen) sv.taler = -10000;
      s.endDay(geschlossen);
      check((geschlossen ? s.stats.closed : s.stats.bankrupt) && sv.zahl['marktbrief-markt'] === 0, 'Kein Brief für abgebrochene Tage');
    }
  });
  assert.deepEqual(errors, []);
  console.log('Tutorial, unbekannte Kundschaft, Drehen, Abbruch, Teilfortschritt, Meisterprüfung, Tages-Challenge, Antwort, Pleite und Schließung OK');
} finally { await browser.close(); }
