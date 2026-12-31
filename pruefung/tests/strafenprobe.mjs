// Gemeinsamer Aufbau für tests/handgriffe.mjs und tests/grossandrang.mjs: echtes Spiel, fester Zeitschritt, Testspieler.
// Im Browser stehen danach bereit: tag(c) spielt eine Schicht, auf(c) öffnet nur den Morgen, los(karte) startet, bild(n) malt.
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const MAERKTE = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const sortierer = { s_milch: 1, s_drinks: 1, s_kuehl: 1 };
export const OHNE_DRITTEN = { s_milch: 1, s_drinks: 1, h_kasse: 3, h_molkerei: 1, h_strom: 1, h_pfand: 1, h_korb: 2, h_dispo: 1 };
export const VOLL = { ...sortierer, h_kasse: 3, h_molkerei: 1, h_strom: 1, h_pfand: 1, h_korb: 2, h_dispo: 1, s_kuehl_kuehl: 1,
  glocke: 5, regal: 1, kombo: 3, kuehl: 4, laster: 4 };
/** Die Geräte der Molkerei je Markt, für Tage mit Hausgemachtem. */
export const GERAETE = { hof: ['joghurt', 'butter', 'kaese'], markt: ['kaffee', 'pudding', 'milchreis'], bio: ['kefir', 'skyr', 'lassi'] };
export const mitGeraeten = (up, mode) => ({ ...up, ...Object.fromEntries(GERAETE[mode].map((m) => ['m_' + m, 1])) });
for (const g of Object.keys(sortierer)) for (const [k, v] of Object.entries({ tempo: 4, arm: 2, mhd: 3, puffer: 3 })) VOLL[g + '_' + k] = v;

export async function oeffne(fmt = 'port') {
  const [width, height] = ({ land: [1280, 720], port: [720, 1280], handy: [390, 812] })[fmt];
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
    args: ['--disable-webgl'],
  });
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: height > width, locale: 'de-DE' });
  const fehler = [];
  p.on('pageerror', (e) => { fehler.push(e.message); console.error(e.stack?.slice(0, 500)); });
  await p.routeWebSocket('**', () => {});
  await p.addInitScript({ path: fileURLToPath(new URL('testspieler.js', import.meta.url)) });
  // Ohne URL läuft das fertige Spiel, wie in den anderen Tests. Einen Server auf 5173 gibt es in der Testreihe nicht.
  await p.goto(process.env.URL || new URL('../dist-single/index.html', import.meta.url).href, { timeout: 180000 });
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('start')?.getClientRects().length
    && Object.getPrototypeOf(window.__game.scene.getScene('Game')).__botHooked, null, { timeout: 180000 });
  await p.evaluate(() => {
    const g = window.__game, sv = window.__save(), s = g.scene.getScene('Game');
    g.loop.stop();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    const init = JSON.stringify(sv);
    const schritt = () => { jetzt += 40; g.headlessStep(t += 40, 40); };
    window.s = s;
    window.schritt = (n = 1) => { for (let i = 0; i < n; i++) schritt(); };
    window.bild = (n = 1) => { for (let i = 1; i < n; i++) schritt(); jetzt += 40; g.step(t += 40, 40); };
    // Nur Einführungstexte und der Wechsel in den Laden entfallen. `wechsel(true)` lässt den Laden wieder zu.
    // Mit `jacki` bei auf() spricht Jacki wirklich (die Uhr steht dann), `gesagt` merkt sich Moment und Satz.
    let jacki = false;
    const P = Object.getPrototypeOf(s);
    s.talk = function (id) { if (jacki) return P.talk.call(this, id); };
    s.talkText = function (id) { const text = P.talkText.call(this, id); window.gesagt.push({ id, text }); return text; };
    window.gesagt = [];
    /** Tippt Jackis Sätze weg, bis die Schicht weiterläuft. */
    window.weiter = () => { for (let k = 0; k < 8 && s.talkNow; k++) { s.endTalk(); window.schritt(2); } };
    const start = s.scene.start.bind(s.scene);
    let wechseln = false;
    s.scene.start = (...a) => (wechseln ? start(...a) : undefined);
    window.wechsel = (an) => { wechseln = an; };
    // Der Testspieler wirft Pfand direkt ein (`collectEmpty`). Ein Mensch zieht die Flasche in die Kiste (`dropEmpty`), dort zählt das Spiel den Griff.
    let hilft = false;
    const helfer = s.updateHelpers.bind(s);
    s.updateHelpers = function (dt) { hilft = true; try { return helfer(dt); } finally { hilft = false; } };
    const pfand = s.collectEmpty.bind(s);
    s.collectEmpty = function (...a) { if (!hilft && window.__botCfg?.on && this.running) this.griff(); return pfand(...a); };
    const zufall = Math.random;
    /** Legt den Stand hin und öffnet den Morgen. c: mode, up, lang, hard, karten (Tisch mit Tageskarten), reihe (Drei-Sterne-Tage am Stück),
     *  jacki (echte Ansagen), neu (Momente, die der Stand noch nicht gehört hat), stars (Sterne des Markts, sonst 32). */
    window.auf = (c) => {
      window.__meister.sondertag.endSondertag();
      for (const k of Object.keys(sv)) delete sv[k];
      Object.assign(sv, JSON.parse(init), { started: true, tutDone: true, sound: 0, music: 0, calm: true, hubSeen: true, umgebung: 0,
        day: 26, stars: c.stars ?? 32, level: 6, xp: 2200, taler: c.taler ?? 20000, stadt: 8000, know: 15, news: 15, seen: 15, newSorts: [], wishSeen: true,
        stock: {}, hard: !!c.hard, lang: c.lang ?? 'de', mode: c.mode, upgrades: { ...(c.up ?? {}) }, eventDay: c.karten ? 0 : 26, eventId: '' });
      sv.miles = [c.mode + '-sterne'];
      sv.story.prolog = 'gesehen'; sv.story.handover = 99;
      sv.lern.da = window.__lernen.LEKTIONEN.map((l) => l.id).filter((id) => !(c.ohne ?? []).includes(id));
      sv.story.moments = [...sv.lern.da, 'tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'wache', 'kontrolle', 'kontrolle-streng', 'letztes-herz']
        .filter((id) => !(c.neu ?? []).includes(id));
      jacki = !!c.jacki;
      window.gesagt = [];
      if (c.reihe !== undefined) sv.zahl['ga_' + c.mode] = c.reihe;
      if (c.zahl) Object.assign(sv.zahl, c.zahl);
      if (c.pruefung) window.__meister.sondertag.startPruefung(c.pruefung);
      window.__botCfg = { on: false };
      let z = c.seed ?? 210021;
      Math.random = () => ((z = (Math.imul(z, 1664525) + 1013904223) >>> 0) / 4294967296);
      const aktiv = g.scene.getScenes(true).map((x) => x.scene.key).filter((k) => k !== 'Cursor' && k !== 'Game');
      for (const k of aktiv) g.scene.stop(k);
      if (!g.scene.isActive('Game')) g.scene.start('Game', {}); else s.scene.restart({});
      window.schritt(6);
      return window.tisch();
    };
    /** Die Karten auf dem Tisch (leer: kein Tisch). */
    window.tisch = () => (s.tisch ? s.tisch.karten.map((k) => k.sicht.id) : null);
    /** Tippt „Schicht starten“, vorher die genannte Karte ('' = ruhiger Tag). */
    window.los = (karte) => {
      for (let i = 0; i < 10 && s.startOpen; i++) {
        const knopf = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input);
        if (!knopf) break;
        if (s.tisch && karte !== undefined) s.tisch.karten.find((k) => k.sicht.id === karte)?.box.emit('pointerdown', g.input.activePointer);
        knopf.emit('pointerdown', g.input.activePointer);
        window.schritt(3);
      }
      if (!s.running) throw Error('nicht gestartet ' + s.startOpen + ' ' + s.talkNow);
      return { karte: s.stats.karte, ziel: s.stats.griffZiel };
    };
    /** Spielt bis zum Abend (oder `bis` Sekunden weit). */
    window.lauf = (bis) => {
      const von = s.timeLeft;
      for (let i = 0; i < 2800 && !s.ended; i++) { schritt(); if (bis && von - s.timeLeft >= bis) break; }
      if (window.__botErr) throw Error('Testspieler: ' + window.__botErr);
    };
    window.abend = (vor) => {
      const a = s.stats;
      return { mode: sv.mode, sterne: a.stars, fines: !!s.m.fines, griffe: a.griffe ?? 0, ziel: a.griffZiel ?? null,
        served: a.served, missed: a.missed, soured: a.soured, wrong: a.wrong, closed: !!a.closed, karte: a.karte ?? '', netto: sv.taler - vor,
        bon: window.__feier.nettoVon(a), lohn: a.andrangLohn ?? null, amt: a.inspectCut, ausfall: a.ausfall ?? 0, satz: a.ausfallProzent ?? 0,
        stadt: a.stadt, earned: a.earned, bonus: a.bonus, seal: Math.max(0, a.seal ?? 0), rekord: !!a.rekordTag, kontrolle: [a.inspect, a.inspectRate ?? 0], herzen: s.hearts, reihe: sv.zahl['ga_' + sv.mode] ?? 0 };
    };
    /** Eine ganze Schicht. c wie bei auf(), dazu drag/serve (Testspieler, 0 = schaut nur zu) und karte. */
    window.tag = (c) => {
      window.auf(c);
      const vor = sv.taler;
      window.los(c.karte);
      window.__botStats.acts = {};
      window.__botCfg = { on: !!c.drag, drag: c.drag, zug: c.drag, serve: c.serve, kasse: c.serve, takt: (c.seed ?? 1) ^ 0x65ce7a, griffSeed: (c.seed ?? 1) ^ 0x9e3779b9 };
      s.__cd = 0.5;
      window.lauf();
      Math.random = zufall;
      if (!s.ended) throw Error('Schicht endet nicht ' + s.timeLeft + ' ' + s.talkNow);
      return window.abend(vor);
    };
  });
  const foto = async (name) => {
    if (!process.env.BILDER) return;
    mkdirSync(process.env.BILDER, { recursive: true });
    await p.evaluate(() => window.bild(2));
    await p.screenshot({ path: process.env.BILDER + '/' + fmt + '-' + name + '.png', timeout: 90000 });
  };
  return { browser, p, fehler, foto, fmt, width, height };
}

/** Sammelt Prüfungen und beendet den Lauf wie die übrigen Tests: „ALLES OK“ oder „FEHLER n“. */
export function pruefer() {
  let rot = 0;
  const check = (ok, name, info) => { if (ok) console.log('  ok', name); else { rot++; console.log('FEHLER', name, info === undefined ? '' : JSON.stringify(info)); } };
  const ende = () => { console.log(rot ? 'FEHLER ' + rot : 'ALLES OK'); process.exitCode = rot ? 1 : 0; };
  return { check, ende };
}
