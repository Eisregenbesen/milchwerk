// Endspurt gemessen (seit 0.99.54): Wie viele Schichten dauert es vom letzten Viertelziel bis zur Eröffnung des Milchwerks, und wie oft
// gelingen die drei besonderen Schichten? Alles ist wirklich gespielt, nichts nachgezogen: Der Testspieler reist vom leeren Hof bis zum
// letzten Viertelziel (`kampagne36.mjs`), legt die Teile für das Milchwerk hin und spielt ab diesem Stand jede Reihenfolge bis zur Eröffnung.
// Niemand wartet: Geld kommt nur aus den Schichten (Stadtanteil und abgeführte Ladenkasse), dazu neu die Baukasse. Gebaut wird mit der
// echten Funktion, sobald die Rate bezahlbar ist.
//
//   node tests/endspurtprofil.mjs            neuer Bau aus dist-single
//   ALT=/pfad/zu/0.99.52/milchwerk node tests/endspurtprofil.mjs      dazu der alte Bau (nur gelesen)
// Umgebung: AUSGABE=/tmp/endspurt, TEMPO=flink,normal,langsam, SAATEN=6 (Reisen je Tempo), PARALLEL=2, MINUTEN=50, HOCHSTENS=260 (Schichten je Lauf),
// FOLGEN=gross,bahnhof,feinkost,misch, VOLL=1 (alle Ausbauten geschenkt), EINZELN=4 (statt des Endspurts jede besondere Schicht so oft einzeln, die
// Bauabnahme dazu mit einem Testspieler, der nach der Ansage des Amts die Fächer gerade rückt, was er sonst nie tut). Fertige Reisen werden nicht wiederholt: noch einmal starten setzt fort.
// Dauert viele Minuten, steht deshalb nicht in alle.sh.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const ALLE = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const EINZELN = Number(process.env.EINZELN || 0);
const FOLGEN = EINZELN ? [] : (process.env.FOLGEN || 'gross,bahnhof,feinkost,misch').split(',');
const HOCHSTENS = Number(process.env.HOCHSTENS || 260);
/** Höchstens so oft je Rate wird die besondere Schicht versucht, immer zu Beginn der Rate. */
const VERSUCHE = 2;

// ---------- Teil 1: läuft im Browser der Reise (aufgerufen von kampagne36.mjs mit ENDSPURT=1) ----------

/** Vor der Reise: Ist ein Laden im Minus, tippt der Testspieler im echten Laden auf „Stadtkasse gleicht aus“, wie ein Mensch. */
export async function vorbereiten(page) {
  await page.evaluate(() => {
    const g = window.__game, sv = window.__save(), shop = g.scene.getScene('Shop');
    window.ausgleichen = (stats) => {
      const schuld = -sv.taler;
      if (sv.stadt < schuld) return 0;
      const kasse = sv.stadt;
      g.scene.stop('Game');
      g.scene.start('Shop', stats);
      let knopf;
      for (let i = 0; i < 400 && !knopf; i++) {
        window.schritt();
        knopf = shop.children.list.find((o) => o.type === 'Container' && o.input && o.list.some((x) => x.type === 'Text' && x.text.startsWith('Stadtkasse gleicht aus')));
      }
      if (!knopf) throw Error('Kein Knopf zum Ausgleichen');
      knopf.emit('pointerdown', g.input.activePointer);
      for (let i = 0; i < 30; i++) window.schritt();
      if (sv.taler !== 0 || sv.stadt !== kasse - schuld) throw Error('Ausgleich ' + [sv.taler, sv.stadt, kasse, schuld]);
      return schuld;
    };
  });
}

/** Nach dem 30. Stern am Bahnhof: bis zum letzten Viertelziel bauen, dann alle Reihenfolgen ab demselben Stand spielen. */
export async function endspurt(page, out, { art, seed, version, reise }) {
  await page.evaluate(() => {
    const sv = window.__save(), c = window.__city, src = c.src, karte = window.__town.source, spiel = window.__game.scene.getScene('Game');
    const werk = c.building('milchwerk'), S = window.__meister.sondertag, echt = c.build;
    // Im Vorlauf wird noch keine Rate bezahlt, nur gebaut, was zum Viertelziel gehört, und das Milchwerk mit Teilen beliefert.
    c.build = (q, d) => (d.id === 'milchwerk' ? false : echt(q, d));
    const bereit = () => c.cityRank(sv.city) >= c.RANKS.length - 1 && c.partsDone(sv.city, werk);
    window.esBereit = bereit;
    window.esStart = () => {
      if (!bereit() || sv.city.werkBau || sv.city.werkKasse || sv.city.built.milchwerk) throw Error('Kein Beginn der Bauzeit');
      c.build = echt;
      window.__esStand = [JSON.stringify(sv), Date.now()];
      const auf = Object.fromEntries(c.MARKET_IDS.map((m) => { const up = (m === sv.mode ? sv : sv.shops[m]).upgrades; return [m, Object.values(up).reduce((a, b) => a + b, 0)]; }));
      return { stadt: sv.stadt, ausbauten: auf, laeden: Object.fromEntries(c.MARKET_IDS.map((m) => [m, m === sv.mode ? sv.taler : sv.shops[m].taler])) };
    };
    /** Zurück an den Beginn der Bauzeit, auch die Uhr. `tage` rückt den Kalender aller Läden weiter: Stammgäste und Wünsche hängen am Tag. */
    window.esZurueck = (tage) => {
      S?.endSondertag();
      const [text, uhr] = window.__esStand, alt = JSON.parse(text);
      for (const k of Object.keys(sv)) if (!(k in alt)) delete sv[k];
      Object.assign(sv, alt);
      window.stunden((uhr - Date.now()) / 3600000);
      sv.day += tage;
      for (const m of Object.keys(sv.shops)) if (m !== sv.mode) sv.shops[m].day += tage;
    };
    /** Raten bezahlen, solange es reicht. */
    window.esBauen = () => {
      const raten = [];
      while (!sv.city.built.milchwerk && src.taler() >= c.bauPreis(sv.city, werk)) {
        const vor = src.taler(), preis = c.bauPreis(sv.city, werk), etappe = sv.city.werkBau ?? 0;
        if (!c.build(src, werk) || src.taler() !== vor - preis) throw Error('Rate ' + etappe);
        raten.push([etappe, preis]);
      }
      return raten;
    };
    window.esLage = () => {
      const b = S?.bautagOffen?.() ?? null;
      return { fertig: !!sv.city.built.milchwerk, etappe: sv.city.werkBau ?? 0, sonder: b && { mode: b.mode, art: b.art } };
    };
    // Was das Amt bei jedem Besuch findet: Saures und schiefe Fächer, im selben Augenblick gezählt wie im Spiel (`config/kontrolle.ts`).
    let befunde = [];
    const zeigen = spiel.bauStandZeigen;
    if (zeigen) spiel.bauStandZeigen = function (...a) {
      if (this.bauTag === 'amt' && (this.stats.amtZahl ?? 0) > befunde.length) {
        const farbe = (it) => (it.life >= 5 ? 2 : it.life >= 3 ? 1 : 0);
        const frisch = this.shelves.map((sh) => sh.items.filter((it) => !it.sour).map(farbe));
        befunde.push([this.shelves.reduce((n, sh) => n + sh.items.filter((it) => it.sour).length, 0) + this.items.filter((it) => it.sour).length, frisch.filter((f) => f.some((x, i) => i && x < f[i - 1])).length]);
      }
      return zeigen.apply(this, a);
    };
    /** Eine besondere Schicht für sich, an einem eigenen Spieltag. Die Raten bleiben dabei unbezahlt. */
    window.esEinzeln = (etappe, tage, wert, ordnet) => {
      window.esZurueck(tage);
      Object.assign(sv.city, { werkBau: etappe, werkKasse: 0 });
      delete sv.city.werkTag;
      sv.stadt = 100000;
      window.ordnet = ordnet;
      try { return { etappe, ordnet, ...window.esTag(S.bautagOffen().mode, wert, true), geordnet: window.__botStats.acts.ordnen ?? 0 }; } finally { window.ordnet = false; }
    };
    window.esTag = (id, wert, besonders) => {
      befunde = [];
      if (sv.mode !== id) karte.enter(id);
      const b = besonders ? S.startBautag() : null;
      if (besonders && b?.mode !== id) throw Error('Besondere Schicht nicht in ' + id);
      const stadt = sv.stadt, kasse = sv.city.werkKasse ?? 0, tag = sv.day;
      const x = window.ladenTag(id, wert, true), a = spiel.stats;
      if (b && a.bautag?.art !== b.art) throw Error('Besondere Schicht nicht gespielt');
      if (S?.sondertag?.()) throw Error('Besondere Schicht noch offen');
      if (a.bankrupt) throw Error('Stadtkasse reicht nicht zum Ausgleichen ' + id);
      const topf = (sv.city.werkKasse ?? 0) - kasse, fluss = sv.stadt - stadt;
      const raten = window.esBauen();
      return { id, tag, sterne: a.stars, zu: !!a.closed, netto: x.netto, stadt: x.stadt, ab: x.anStadt, schuld: x.schuld ?? 0, sonst: fluss - x.stadt - x.anStadt + (x.schuld ?? 0), topf,
        bedient: a.served, verpasst: a.missed, sauer: a.soured, griffe: a.griffe ?? null, karte: a.karte || '', amt: a.inspect, gekauft: x.gekauft.map((k) => k[0]), raten,
        ...(b ? { art: b.art, ok: !!a.bautag.ok, da: a.bauDa ?? 0, brot: a.bauOk ?? 0, besuche: a.amtZahl ?? 0, sauber: a.amtOk ?? 0, maengel: a.inspectIssues ?? 0, befunde } : {}) };
    };
    /** Alle Ausbauten in allen Läden schenken (VOLL=1), über die echten Angebote der Ladentafel. */
    window.esVoll = () => {
      const g = window.__game, shop = g.scene.getScene('Shop');
      for (const m of c.MARKET_IDS) {
        if (sv.mode !== m) karte.enter(m);
        const taler = sv.taler;
        g.scene.stop('Game');
        g.scene.start('Shop', { visit: true });
        for (let j = 0; j < 10; j++) window.schritt();
        for (let k = 0; k < 400; k++) {
          sv.taler = 1e9;
          shop.tafel.sortiment();
          const o = Object.values(shop.tafel.angebote).flat().filter((q) => q.offen && !q.fertig && /^(u|g|t|p|h):|^leitung$/.test(q.key)).sort((p, q) => p.preis - q.preis)[0];
          if (!o || !o.kaufen()) break;
        }
        sv.taler = taler;
      }
    };
  });
  let h = 0;
  for (let i = 0; i < 180 && !(await page.evaluate(() => window.esBereit())); i++) {
    await page.evaluate((delta) => window.baue(6, delta), i ? 4 : 0);
    if (i) h += 4;
  }
  if (process.env.VOLL) await page.evaluate(() => window.esVoll());
  const start = { ...(await page.evaluate(() => window.esStart())), stunden: h, reise };
  const neu = await page.evaluate(() => !!window.__baukasse);
  console.log('Bauzeit beginnt', version, art, seed, JSON.stringify(start));
  const laeufe = [], einzeln = [];
  if (neu) for (let e = 0; e < 3; e++) for (let i = 0; i < EINZELN; i++) for (const ordnet of e === 1 ? [false, true] : [false]) {
    einzeln.push(await page.evaluate(([e, tage, wert, ordnet]) => window.esEinzeln(e, tage, wert, ordnet), [e, 2 * i, seed + 900007 + e * 30011 + i * 137, ordnet]));
  }
  if (EINZELN) console.log(einzeln.map((t) => `${t.art}${t.ordnet ? '+' : ''}:${t.ok ? '!' : '?'}${t.sterne}${t.zu ? 'z' : ''}`).join(' '));
  const datei = out + '/endspurt.json';
  for (const mit of neu ? [true, false] : [false]) for (const [f, folge] of FOLGEN.entries()) {
    const k = f + (mit ? 0 : FOLGEN.length);
    // Eigener Zufall für die gemischte Reihenfolge: in jeder Runde jeder der sieben Märkte einmal.
    let z = (seed + 77 * k) >>> 0, runde = [];
    const wurf = (n) => ((z = (Math.imul(z, 1664525) + 1013904223) >>> 0) >>> 8) % n;
    const naechster = () => {
      if (folge !== 'misch') return folge;
      if (!runde.length) { const r = [...ALLE]; while (r.length) runde.push(r.splice(wurf(r.length), 1)[0]); }
      return runde.shift();
    };
    await page.evaluate((tage) => window.esZurueck(tage), 3 * f);
    const sofort = await page.evaluate(() => window.esBauen());
    const tage = [], versuche = [0, 0, 0];
    let fertig = false;
    for (let i = 0; i < HOCHSTENS; i++) {
      const lage = await page.evaluate(() => window.esLage());
      if ((fertig = lage.fertig)) break;
      const besonders = mit && !!lage.sonder && versuche[lage.etappe] < VERSUCHE;
      if (besonders) versuche[lage.etappe]++;
      const id = besonders ? lage.sonder.mode : naechster();
      tage.push({ etappe: lage.etappe, ...(await page.evaluate(([id, wert, b]) => window.esTag(id, wert, b), [id, seed + 500009 + k * 20011 + i * 137, besonders])) });
    }
    fertig ||= (await page.evaluate(() => window.esLage())).fertig;
    const raten = [0, 1, 2].map((e) => tage.filter((t) => t.etappe === e).length);
    laeufe.push({ folge, mit, fertig, schichten: tage.length, raten, sofort, tage });
    writeFileSync(datei + '.teil', JSON.stringify({ version, art, seed, start, laeufe }));
    console.log(folge, mit ? 'mit besonderen Schichten' : neu ? 'ohne besondere Schichten' : 'alt', fertig ? '' : 'NICHT FERTIG', tage.length, raten.join('/'), tage.map((t) => (t.art ? (t.ok ? '!' : '?') : '') + t.sterne + (t.zu ? 'z' : '')).join(' '));
  }
  writeFileSync(datei, JSON.stringify({ version, art, seed, voll: !!process.env.VOLL, start, laeufe, einzeln }));
}

// ---------- Teil 2: startet die Reisen und rechnet zusammen ----------

const mittel = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);
const quantil = (l, q) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(q * l.length))];
const eins = (x) => (Number.isFinite(x) ? x.toFixed(1).replace('.', ',') : '-');
const pz = (a, b) => (b ? `${Math.round((100 * a) / b)} %` : '-');

export function auswerten(ergebnisse) {
  const zeilen = [];
  const sag = (...a) => { zeilen.push(a.join(' ')); console.log(...a); };
  const tempos = [...new Set(ergebnisse.map((e) => e.art))];
  for (const art of tempos) {
    sag(`\n== ${art} ==`);
    for (const seite of ['alt', 'neu']) {
      const es = ergebnisse.filter((e) => e.art === art && e.seite === seite);
      if (!es.length) continue;
      sag(`${seite} (${es[0].version ?? '?'}): ${es.length} Reisen, Stadtkasse zu Beginn im Mittel ${Math.round(mittel(es.map((e) => e.start.stadt)))} (${Math.min(...es.map((e) => e.start.stadt))} bis ${Math.max(...es.map((e) => e.start.stadt))}), Ausbauten ${Math.round(mittel(es.map((e) => mittel(Object.values(e.start.ausbauten)))))} je Laden`);
      for (const mit of [true, false]) {
        const alle = es.flatMap((e) => e.laeufe.filter((l) => l.mit === mit));
        if (!alle.length) continue;
        sag(seite === 'alt' ? '  nur Schichten' : mit ? '  mit besonderen Schichten' : '  ohne besondere Schichten');
        for (const folge of [...new Set(alle.map((l) => l.folge)), '']) {
          const ls = alle.filter((l) => !folge || l.folge === folge), n = ls.map((l) => l.schichten), t = ls.flatMap((l) => l.tage);
          sag(`    ${(folge || 'alle').padEnd(9)} ${eins(mittel(n)).padStart(5)} Schichten (${Math.min(...n)} bis ${Math.max(...n)}, Mitte ${quantil(n, 0.5)})  Raten ${[0, 1, 2].map((e) => eins(mittel(ls.map((l) => l.raten[e])))).join(' / ')}  Sterne ${eins(mittel(t.map((x) => x.sterne)))}  geschlossen ${pz(t.filter((x) => x.zu).length, t.length)}  Stadtkasse je Schicht ${Math.round(mittel(t.map((x) => x.stadt + x.ab - x.schuld)))}  Baukasse je Schicht ${Math.round(mittel(t.map((x) => x.topf)))}  Läufe ${ls.length}${ls.some((l) => !l.fertig) ? `, davon ${ls.filter((l) => !l.fertig).length} NICHT FERTIG` : ''}`);
        }
      }
      if (seite === 'neu') for (const [a, was, ordnet] of [['brot', 'brot'], ['amt', 'amt'], ['amt', 'amt, räumt nach der Ansage auf', true], ['probe', 'probe']]) {
        const v = es.flatMap((e) => [...(ordnet ? [] : e.laeufe).flatMap((l) => l.tage.filter((t) => t.art === a).map((t, i) => ({ ...t, nr: i }))), ...(e.einzeln ?? []).filter((t) => t.art === a && t.ordnet === !!ordnet).map((t) => ({ ...t, nr: 0 }))]), ok = v.filter((t) => t.ok).length;
        const erste = v.filter((t) => t.nr === 0), zweite = v.filter((t) => t.nr === 1), nicht = v.filter((t) => !t.ok);
        if (v.length) sag(`  ${was.padEnd(6)} geschafft ${ok} von ${v.length} (${pz(ok, v.length)}), erster Versuch ${erste.filter((t) => t.ok).length} von ${erste.length}, zweiter ${zweite.filter((t) => t.ok).length} von ${zweite.length}, geschlossen ${v.filter((t) => t.zu).length}, Sterne ${eins(mittel(v.map((t) => t.sterne)))}`,
          a === 'brot' ? `| Zettel bedient, wenn nicht geschafft: ${nicht.map((t) => t.brot).join(' ')}` : a === 'amt' ? `| bestandene Besuche und was das Amt fand (s sauer, u unsortiert), wenn nicht geschafft: ${nicht.map((t) => `${t.sauber}/${t.besuche}:${t.befunde ? t.befunde.map(([s, u]) => `${s}s${u}u`).join('+') : t.maengel}`).join(' ')}` : `| Gäste und verpasst: ${v.map((t) => `${t.bedient}/${t.verpasst}${t.zu ? 'z' : ''}`).join(' ')}`);
      }
    }
  }
  return zeilen;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.env.AUSGABE || '/tmp/endspurt';
  const TEMPO = (process.env.TEMPO || 'flink,normal,langsam').split(',');
  const SAATEN = Number(process.env.SAATEN || 6), PARALLEL = Number(process.env.PARALLEL || 2), ENDE = Date.now() + Number(process.env.MINUTEN || 50) * 60000;
  const seiten = [['neu', path.join(HIER, '..')], ...(process.env.ALT ? [['alt', path.resolve(process.env.ALT)]] : [])];
  for (const [, ort] of seiten) assert.ok(existsSync(path.join(ort, 'dist-single/index.html')), 'Kein Bau in ' + ort);
  const arbeit = [];
  for (let i = 0; i < SAATEN; i++) for (const art of TEMPO) for (const [seite, ort] of seiten) arbeit.push({ art, seite, ort, saat: 310021 + i * 1009, ziel: path.join(out, `${seite}-${art}-${i}`) });
  const offen = arbeit.filter((a) => !existsSync(a.ziel + '/endspurt.json')), rot = [];
  let laufend = 0;
  const einer = async () => {
    for (;;) {
      // Ist der Rechner schon voll, läuft nur ein Browser.
      if (laufend && os.loadavg()[0] > 8) { await new Promise((r) => setTimeout(r, 5000)); continue; }
      if (!offen.length || Date.now() > ENDE) return;
      const a = offen.shift();
      laufend++;
      mkdirSync(a.ziel, { recursive: true });
      const log = openSync(a.ziel + '/log.txt', 'w'), t0 = Date.now();
      // Der alte Bau bringt seine eigenen Quellen für die Stadtkarte mit: deshalb läuft die Reise in seinem Ordner.
      const code = await new Promise((r) => spawn(process.execPath, [path.join(HIER, 'schichtbilanz.mjs')], { cwd: a.ort, stdio: ['ignore', log, log],
        env: { ...process.env, ENDSPURT: '1', REISE: a.art, ALLTAG: '1', SAAT: String(a.saat), AUSGABE: a.ziel, URL: pathToFileURL(path.join(a.ort, 'dist-single/index.html')).href } }).on('close', r));
      laufend--;
      if (code) rot.push(a.ziel);
      console.log(code ? 'ABGEBROCHEN' : 'fertig', path.basename(a.ziel), Math.round((Date.now() - t0) / 1000) + ' s', code ? readFileSync(a.ziel + '/log.txt', 'utf8').split('\n').filter((l) => /Error|error/.test(l))[0]?.slice(0, 200) ?? '' : '');
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, einer));
  const da = arbeit.filter((a) => existsSync(a.ziel + '/endspurt.json')).map((a) => ({ seite: a.seite, ...JSON.parse(readFileSync(a.ziel + '/endspurt.json', 'utf8')) }));
  if (da.length) writeFileSync(out + '/tabelle.txt', auswerten(da).join('\n') + '\n');
  if (offen.length) console.log(`Noch offen: ${offen.length} Reisen, einfach noch einmal starten.`);
  console.log(rot.length ? `${rot.length} Reisen abgebrochen: ${rot.map((x) => path.basename(x)).join(', ')}` : 'ALLES OK');
  process.exit(rot.length || !da.length ? 1 : 0);
}
