// Großandrang (seit 0.99.54, `src/config/karten.ts`): freiwillige harte Tageskarte nach drei Drei-Sterne-Tagen am Stück.
// URL=file:///…/dist-single/index.html [BILDER=…] node tests/grossandrang.mjs [port|land|handy] [de|en|es|ru]
import { rolldown } from 'rolldown';
import { VOLL, mitGeraeten, oeffne, pruefer } from './strafenprobe.mjs';

const paket = await rolldown({ input: 'src/config/karten.ts' });
const { output } = await paket.generate({ format: 'esm' });
await paket.close();
const { ANDRANG, ANDRANG_HART, GROSSANDRANG: GA } = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
const fmt = process.argv[2] || 'port', lang = process.argv[3] || 'de';
const { check, ende } = pruefer();
const { browser, p, fehler, foto } = await oeffne(fmt);
const nah = (a, b) => Math.abs(a - b) < 1e-6;
const T = { de: ['Großandrang', 'Großandrang geschafft', 'Großandrang verfehlt'], en: ['Big rush', 'Big rush beaten', 'Big rush missed'],
  es: ['Gran afluencia', 'Gran afluencia superada', 'Gran afluencia fallida'], ru: ['Большой наплыв', 'Наплыв выдержан', 'Наплыв не выдержан'] }[lang];
try {
  // ---------- 1. Das Angebot: erst nach drei Drei-Sterne-Tagen, immer als dritte Karte ----------
  const angebot = await p.evaluate(([up, lang]) => {
    const out = {};
    for (const n of [0, 2, 3, 7]) out['reihe' + n] = window.auf({ mode: 'markt', up, karten: true, reihe: n, lang });
    out.ersterTag = window.auf({ mode: 'markt', up, karten: true, reihe: 3, ohne: ['grossandrang'], lang });
    out.ohneKarten = window.auf({ mode: 'markt', up, karten: true, reihe: 3, ohne: ['ereignis', 'grossandrang'], lang });
    out.pruefung = window.auf({ mode: 'markt', up, karten: true, reihe: 3, pruefung: 'frisch', lang });
    window.__meister.sondertag.endSondertag();
    return out;
  }, [VOLL, lang]);
  check(angebot.reihe0?.length === 3 && !angebot.reihe0.includes(GA) && !angebot.reihe2.includes(GA), 'Ohne drei Drei-Sterne-Tage am Stück liegt der Großandrang nicht da', angebot);
  check(angebot.reihe3?.[2] === GA && angebot.reihe7?.[2] === GA && angebot.reihe3[0] === '', 'Nach drei Tagen liegt er als dritte Karte da, die ruhige bleibt', angebot);
  check(angebot.ersterTag?.[2] === GA, 'Am ersten Tag sagt Jacki ihn an, und er liegt gleich da', angebot.ersterTag);
  check(!angebot.ohneKarten?.includes(GA) && !angebot.pruefung?.includes(GA), 'Ohne Tageskarten und in der Prüfung gibt es keinen Großandrang', [angebot.ohneKarten, angebot.pruefung]);

  // ---------- 2. Die Karte: Texte passen, in jeder Sprache ----------
  const karte = await p.evaluate(([up, lang]) => {
    window.auf({ mode: 'markt', up, karten: true, reihe: 3, lang });
    window.bild(40);
    const W = window.__game.scale.width, H = window.__game.scale.height, bad = [];
    const box = (o) => { const q = o.getBounds(); return [q.x, q.y, q.right, q.bottom].map(Math.round); };
    const k = s.tisch.stand.find((x) => x.id === 'grossandrang');
    const [x0, y0, x1, y1] = [k.x - k.w / 2, k.y - k.h / 2, k.x + k.w / 2, k.y + k.h / 2];
    if (x0 < 4 || y0 < 4 || x1 > W - 4 || y1 > H - 4) bad.push('Karte ragt hinaus ' + [x0, y0, x1, y1].map(Math.round));
    const c = s.children.list.find((o) => o.name === 'karte_grossandrang'), t = [], bilder = [];
    const walk = (o) => { if (o.type === 'Text') t.push(o); if (o.type === 'Image') bilder.push(o.texture.key); (o.list ?? []).forEach(walk); };
    walk(c);
    for (const o of t) {
      const [a, u, z, v] = box(o);
      if (a < x0 + 4 || z > x1 - 4 || u < y0 + 4 || v > y1 - 6) bad.push(`„${o.text}“ ragt hinaus: ${[a, u, z, v]} in ${[x0, y0, x1, y1].map(Math.round)}`);
      if (o.style.fontSize && parseFloat(o.style.fontSize) * o.scale < 13) bad.push(`„${o.text}“ zu klein`);
    }
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const A = box(t[i]), B = box(t[j]); if (Math.min(A[2], B[2]) - Math.max(A[0], B[0]) > 2 && Math.min(A[3], B[3]) - Math.max(A[1], B[1]) > 9) bad.push(`„${t[i].text}“ liegt auf „${t[j].text}“`); }
    return { bad, texte: t.map((o) => o.text), bilder };
  }, [VOLL, lang]);
  check(!karte.bad.length && karte.texte.length >= 4, `${lang}: Die Karte Großandrang passt`, karte);
  check(!karte.bilder.includes('__MISSING'), 'Das Motiv der Karte ist da', karte.bilder);
  if (lang === 'de') check(['Großandrang', `Drei Sterne: ${ANDRANG.lohn}\u00a0% mehr Gewinn`, 'Sonst nur der halbe Gewinn', 'Deine Sortierer haben frei'].every((x) => karte.texte.some((y) => y.replace(/\n/g, ' ').includes(x))), 'Name, Lohn und beide Haken stehen auf der Karte', karte.texte);
  await foto(lang + '-karte');

  // ---------- 3. „Schicht starten“ verbraucht die Einladung. Die Sortierer haben frei, das Tempo steigt ----------
  const start = await p.evaluate(([up, lang]) => {
    const takt = () => ({ andrang: s.ladenTakt.andrang, geduld: s.m.patience, schilder: s.children.list.filter((x) => x.name === 'sortierer_frei' && x.active).length,
      blass: s.sorters.filter((q) => q.head && q.head.alpha < 0.6).length, sortierer: s.sorters.length });
    // Vergleichstag ohne Sortierer und ohne Kassenkraft: Dieselben Hilfen, nur ohne Andrang.
    const leer = { glocke: 5, regal: 1, kombo: 3, kuehl: 4, laster: 4 };
    window.auf({ mode: 'markt', up: leer, karten: true, reihe: 3, lang });
    window.los('');
    const ruhig = takt();
    window.auf({ mode: 'markt', up: leer, karten: true, reihe: 3, lang });
    window.los('grossandrang');
    const hand = takt();
    window.auf({ mode: 'markt', up: leer, karten: true, reihe: 3, lang, hard: true });
    window.los('');
    const hartRuhig = takt();
    window.auf({ mode: 'markt', up: leer, karten: true, reihe: 3, lang, hard: true });
    window.los('grossandrang');
    const hart = takt();
    // Dorfladen: am Großandrang dieselbe Hilfe für Handarbeit wie in den späteren Märkten, sonst keine. Der Hofladen bekommt sie nie.
    const paar = (mode) => [false, true].map((voll) => { window.auf({ mode, up: leer, karten: true, reihe: 3, lang }); window.los(voll ? 'grossandrang' : ''); return { ...takt(), hilfe: s.ladenTakt.hand }; });
    const dorf = paar('dorf'), hof = paar('hof');
    // Alter Stand mit voller Automatik.
    window.auf({ mode: 'markt', up, karten: true, reihe: 3, lang });
    const sv = window.__save(), morgen = sv.taler;
    const r = window.los('grossandrang');
    window.bild(3);
    const voll = takt();
    const platte = JSON.parse(localStorage.getItem('milchwerk-save-v2'));
    const schild = s.children.list.filter((o) => o.type === 'Text' && o.active && o.visible).map((o) => o.text).concat(s.schild?.flatMap((o) => (o.list ?? [o]).filter((x) => x.type === 'Text').map((x) => x.text)) ?? []);
    return { ruhig, hand, hartRuhig, hart, dorf, hof, voll, r, reihe: sv.zahl.ga_markt, platte: { reihe: platte.zahl.ga_markt, taler: platte.taler, karte: platte.eventId, tag: platte.eventDay }, morgen, tagNr: sv.day, schild };
  }, [VOLL, lang]);
  check(start.r.karte === GA && start.r.ziel === undefined, 'Der Großandrang läuft, ohne Ziel für eigene Griffe', start.r);
  check(start.reihe === 0 && start.platte.reihe === 0 && start.platte.karte === GA && start.platte.tag === start.tagNr && start.platte.taler === start.morgen, 'Die Einladung ist mit dem Start verbraucht und so gespeichert, die Kasse steht auf dem Morgen', start);
  check(nah((1 + start.hand.andrang) / (1 + start.ruhig.andrang), ANDRANG.tempo) && nah(start.hand.geduld / start.ruhig.geduld, ANDRANG.geduld), `Kundschaft kommt ${ANDRANG.tempo}-mal so schnell und wartet ${ANDRANG.geduld}-mal so lang`, [start.ruhig, start.hand]);
  check(nah((1 + start.hart.andrang) / (1 + start.hartRuhig.andrang), ANDRANG_HART.tempo) && nah(start.hart.geduld / start.hartRuhig.geduld, ANDRANG_HART.geduld), `Kniffelig: Tempo ${ANDRANG_HART.tempo}, volle Geduld`, [start.hartRuhig, start.hart]);
  check(start.dorf[0].hilfe === 0 && start.dorf[1].hilfe === 1 && nah(start.dorf[1].geduld / start.dorf[0].geduld, ANDRANG.geduld * 1.25) && nah((1 + start.dorf[1].andrang) / (1 + start.dorf[0].andrang), ANDRANG.tempo), 'Dorfladen: am Großandrang ein Viertel mehr Zeit, wie in den späteren Märkten', start.dorf);
  check(start.hof.every((x) => x.hilfe === 0) && nah(start.hof[1].geduld / start.hof[0].geduld, ANDRANG.geduld), 'Hofladen: bleibt, wie er war', start.hof);
  check(start.voll.sortierer === 3 && start.voll.schilder === 3 && start.voll.blass === 3 && nah(start.voll.andrang, start.hand.andrang) && nah(start.voll.geduld, start.hand.geduld), 'Volle Automatik: Die Sortierer haben frei, es gilt der Takt wie ohne Sortierer', [start.voll, start.hand]);
  check(start.schild.some((x) => x.includes(T[0])), 'Das Schild im Fenster nennt den Großandrang', start.schild.slice(0, 30));
  await foto(lang + '-frei');

  // ---------- 4. Drehen mitten im Großandrang ----------
  const drehen = await p.evaluate(() => {
    window.lauf(12);
    const vor = { auto: s.stats.auto, andrang: s.ladenTakt.andrang, geduld: s.m.patience, karte: s.stats.karte };
    s.scene.restart({ resume: s.snapshot() });
    window.schritt(8);
    const gleich = { andrang: s.ladenTakt.andrang, geduld: s.m.patience, karte: s.stats.karte, laeuft: s.running,
      schilder: s.children.list.filter((x) => x.name === 'sortierer_frei' && x.active).length, blass: s.sorters.filter((q) => q.head && q.head.alpha < 0.6).length };
    window.lauf(12);
    return { vor, gleich, auto: s.stats.auto, reihe: window.__save().zahl.ga_markt };
  });
  check(drehen.vor.auto === 0 && drehen.auto === 0, 'Die Sortierer räumen am Großandrang nichts ein, auch nach dem Drehen nicht', drehen);
  check(drehen.gleich.laeuft && drehen.gleich.karte === GA && nah(drehen.gleich.andrang, drehen.vor.andrang) && nah(drehen.gleich.geduld, drehen.vor.geduld) && drehen.gleich.schilder === 3 && drehen.gleich.blass === 3 && drehen.reihe === 0,
    'Drehen behält Karte, Tempo, Geduld und die freien Sortierer', drehen);

  // ---------- 5. Abbruch und Neuladen: Der Morgen danach hat keinen Großandrang mehr ----------
  const abbruch = await p.evaluate(() => {
    const sv = window.__save(), morgen = s.dayStart.taler;
    s.earn(500);
    s.hold();
    const kasse = sv.taler;
    s.scene.restart({});
    window.schritt(6);
    const tisch = window.tisch();
    const r = window.los(tisch?.[2]);
    return { morgen, kasse, tisch, r, reihe: sv.zahl.ga_markt, andrang: s.ladenTakt.andrang, schilder: s.children.list.filter((x) => x.name === 'sortierer_frei' && x.active).length };
  });
  check(abbruch.kasse === abbruch.morgen && abbruch.tisch?.length === 3 && !abbruch.tisch.includes(GA) && abbruch.r.karte !== GA && abbruch.schilder === 0 && abbruch.reihe === 0,
    'Nach Abbruch oder Neuladen: Kasse wie am Morgen, drei gewöhnliche Karten, kein Großandrang', abbruch);

  // ---------- 5b. Neuladen mitten im Großandrang: Die Morgentafel kündigt ihn nicht mehr an ----------
  const tafel = await p.evaluate(([up, lang]) => {
    const neu = () => ({ neu: s.startNew.slice(), lektion: s.lektion, tisch: window.tisch() });
    window.auf({ mode: 'dorf', up, karten: true, reihe: 3, ohne: ['grossandrang'], lang });
    const erst = neu();
    window.los('grossandrang');
    const sv = window.__save(), gelernt = sv.lern.da.includes('grossandrang'), tag = sv.lern.tag;
    window.lauf(6);
    s.scene.restart({});
    window.schritt(6);
    return { erst, gelernt, tag, danach: neu(), reihe: sv.zahl.ga_dorf, nochGelernt: sv.lern.da.includes('grossandrang') };
  }, [VOLL, lang]);
  check(tafel.erst.neu.length === 1 && tafel.erst.neu[0].includes(T[0]) && tafel.erst.tisch?.[2] === GA, 'Am ersten Morgen kündigt die Tafel den Großandrang an, und die Karte liegt da', tafel.erst);
  check(tafel.gelernt && tafel.tag.endsWith(':grossandrang') && tafel.reihe === 0 && !tafel.danach.tisch?.includes(GA) && tafel.danach.neu.length === 0 && tafel.danach.lektion === '' && tafel.nochGelernt,
    'Nach dem Neuladen liegt die Karte nicht mehr da: Die Tafel kündigt sie auch nicht mehr an', tafel);

  // ---------- 5c. Sortierer haben frei: Der Gehilfe räumt Hausgemachtes trotzdem ein ----------
  const haus = await p.evaluate(([laeden, lang]) => {
    const out = {};
    for (const [mode, up] of laeden) {
      for (const karte of ['grossandrang', '']) {
        window.auf({ mode, up, karten: true, reihe: 3, seed: 7919, lang });
        window.los(karte);
        let liegt = 0;
        for (let k = 0; k < 6 && !s.ended; k++) {
          window.lauf(10);
          s.hearts = 3;
          liegt = Math.max(liegt, s.items.filter((i) => i.homemade && i.st === 'pile' && s.used(s.stockOf(i.product)) < s.stockOf(i.product).cap).length);
        }
        const offen = s.items.filter((i) => i.homemade && i.st === 'pile');
        out[mode + (karte ? ' Großandrang' : ' ruhig')] = { gemacht: s.stats.made, sauer: offen.filter((i) => i.sour).length, liegt, auto: s.stats.auto,
          regal: s.shelves.reduce((n, q) => n + q.items.filter((i) => i.homemade).length, 0) };
      }
    }
    // Fest nachgestellt: Eine lose Packung in der Lieferzone gilt als hausgemacht, ihr Regal hat einen Sortierer und Platz.
    out.gehilfe = {};
    for (const [mode, up] of laeden) {
      for (const karte of ['grossandrang', '']) {
        window.auf({ mode, up, karten: true, reihe: 3, seed: 7919, lang });
        window.los(karte);
        const lose = () => s.items.find((i) => i.st === 'pile' && !i.pack && !i.sour && s.sorters.some((q) => q.group === i.product.group) && s.used(s.stockOf(i.product)) < s.stockOf(i.product).cap);
        for (let i = 0; i < 1500 && !lose(); i++) { for (const o of s.orders) if (o) o.patience = o.max; window.schritt(); }
        const it = lose();
        if (!it) { out.gehilfe[mode + (karte ? ' Großandrang' : ' ruhig')] = { fehler: 'keine lose Ware' }; continue; }
        it.homemade = true;
        const auto = s.stats.auto;
        for (let i = 0; i < 100; i++) { for (const o of s.orders) if (o) o.patience = o.max; s.bestand++; window.schritt(); }
        out.gehilfe[mode + (karte ? ' Großandrang' : ' ruhig')] = { imRegal: s.stockOf(it.product).items.includes(it), platz: it.st, geraete: s.stations.length, auto: s.stats.auto - auto };
      }
    }
    return out;
  }, [[['hof', mitGeraeten(VOLL, 'hof')], ['bio', mitGeraeten(VOLL, 'bio')]], lang]);
  const gehilfe = haus.gehilfe;
  delete haus.gehilfe;
  // `liegt` zählt nur Hausgemachtes, für das im Regal Platz wäre. Mehr als eine Packung wartet nie auf den Gehilfen.
  for (const [name, h] of Object.entries(haus)) check(h.sauer === 0 && h.liegt <= 1, `${name}, Sortierer und Geräte: Hausgemachtes bleibt nicht liegen und wird nicht sauer`, h);
  for (const [name, h] of Object.entries(gehilfe)) {
    // An einem gewöhnlichen Tag greift der Sortierer zu, am Großandrang muss es der Gehilfe selbst ins Regal legen.
    if (name.endsWith('Großandrang')) check(h.imRegal && h.geraete > 0, `${name}: Der Gehilfe räumt Hausgemachtes ins Regal, obwohl die Sortierer frei haben`, h);
    else check(h.platz !== 'pile' && h.geraete > 0, `${name}: Hausgemachtes holt wie bisher der Sortierer`, h);
  }

  // ---------- 5d. Ruf-Griff: Der Hinweis kommt am Großandrang auch für ein Regal mit Sortierer ----------
  const ruf = await p.evaluate(([up, lang]) => {
    const sv = window.__save();
    const fall = (karte) => {
      window.auf({ mode: 'markt', up, karten: true, reihe: 3, seed: 7919, lang });
      sv.story.moments = sv.story.moments.filter((m) => m !== 'rufgriff');
      s.scene.restart({});
      window.schritt(6);
      window.los(karte);
      s.hearts = 1; s.refreshHearts();
      // Hier geht es nur um die Frage „räumt das heute ein Sortierer ein?“: Als letzter Griff gilt jede lose Packung in der Lieferzone.
      s.letzterGriff = () => s.items.find((it) => it.st === 'pile' && !it.pack && !it.sour);
      let gezeigt = false, gruppe = '';
      for (let i = 0; i < 2200 && !s.ended && !gezeigt; i++) {
        // Alle warten ruhig, nur ein Zettel ist knapp.
        const offen = s.orders.filter((o) => o && !o.ready && o.max >= 16 && !['schnapper', 'besuch', 'schnell', 'pendler'].includes(o.kind));
        for (const o of s.orders) if (o) o.patience = o.max;
        if (offen[0]) offen[0].patience = offen[0].max * 0.2;
        window.schritt();
        if (s.zeig?.ruf) { gezeigt = true; gruppe = s.zeig.ruf.product.group; }
      }
      delete s.letzterGriff;
      return { gezeigt, gruppe, sortierer: s.sorters.map((q) => q.group), auto: s.stats.auto };
    };
    return { andrang: fall('grossandrang'), ruhig: fall('') };
  }, [VOLL, lang]);
  check(ruf.andrang.gezeigt && ruf.andrang.sortierer.includes(ruf.andrang.gruppe), 'Am Großandrang zeigt der Ruf-Griff auch Ware, die sonst ein Sortierer einräumt', ruf);
  check(!ruf.ruhig.gezeigt, 'An einem gewöhnlichen Tag bleibt der Hinweis für Regale mit Sortierer aus', ruf.ruhig);

  // ---------- 5e. Feinkost: Am Großandrang bleiben die Feinschmecker weg, dafür kommt gewöhnliche Kundschaft ----------
  const kenner = await p.evaluate((lang) => {
    const roh = s.addOrder, zahl = {}, sv = window.__save();
    const zaehle = function (d) { zahl[d.kind] = (zahl[d.kind] ?? 0) + 1; return roh.call(this, d); };
    s.addOrder = zaehle;
    const out = {};
    for (const karte of ['', 'grossandrang']) {
      for (const k of Object.keys(zahl)) delete zahl[k];
      for (const seed of [7919, 15838, 23757]) window.tag({ mode: 'feinkost', karten: true, reihe: 3, seed, lang, karte, drag: 0.45, serve: 0.3 });
      out[karte || 'ruhig'] = { ...zahl };
      // Dasselbe mit reifem Käse im Fach und 400 Zetteln hintereinander: So hängt es nicht am Zufall von drei Tagen.
      window.auf({ mode: 'feinkost', karten: true, reihe: 3, lang });
      window.los(karte);
      let da = 0;
      s.addOrder = (d) => { if (d.kind === 'kenner') da++; return { box: { x: 200, y: 200 } }; };
      const leergut = s.bringEmpties; s.bringEmpties = () => {};
      const q = s.products.find((x) => x.ripens);
      s.spawn(q, 9, 300, 600, 300, 600, 0);
      const kaese = s.items.at(-1);
      s.tweens.killTweensOf(kaese);
      s.place(kaese, s.stockOf(q), 0, true);
      kaese.ripe = 6;
      for (let i = 0; i < 400; i++) {
        s.orders = s.orders.map(() => null);
        s.spawnOrder();
      }
      s.bringEmpties = leergut;
      out[(karte || 'ruhig') + '400'] = da;
      s.addOrder = zaehle;
    }
    delete s.addOrder; delete s.bringEmpties;
    // Der Marktbrief mit der Bitte um Feinschmecker wartet auf einen Tag ohne diese Karte.
    const brief = (reihe) => {
      window.auf({ mode: 'feinkost', karten: true, reihe, lang });
      sv.album.n[7] = 3; sv.zahl['marktbrief-feinkost'] = 1; // Opa Gustav kennt man schon, sein erster Brief ist erfüllt
      s.scene.restart({});
      window.schritt(6);
      return { tisch: window.tisch(), brief: s.stats.marktbrief ?? null };
    };
    out.briefRuhig = brief(0);
    out.briefAndrang = brief(3);
    return out;
  }, lang);
  check(kenner.ruhig.kenner >= 1 && kenner.ruhig400 > 30 && !kenner.grossandrang.kenner && kenner.grossandrang400 === 0 && kenner.grossandrang.normal > kenner.ruhig.normal, 'Feinkost: Am Großandrang kommt kein Feinschmecker, an ruhigen Tagen schon', kenner);
  check(kenner.briefRuhig.brief && !kenner.briefAndrang.brief && kenner.briefAndrang.tisch?.[2] === GA, 'Feinkost: Die Bitte um Feinschmecker liegt nicht neben der Karte Großandrang', [kenner.briefRuhig, kenner.briefAndrang]);

  // ---------- 6. Der Abend: doppelt, halb, und nie zwei Abzüge ----------
  const abend = await p.evaluate(([up, lang]) => {
    const sv = window.__save();
    const fall = (mode, c) => {
      window.auf({ mode, up, karten: true, reihe: 3, lang, zahl: c.zahl });
      const vor = sv.taler;
      window.los(c.ruhig ? '' : 'grossandrang');
      window.schritt(10);
      for (const o of [...s.orders]) if (o) s.closeOrder(o, 0);
      s.earn(c.umsatz ?? 2000);
      Object.assign(s.stats, { served: 30, missed: c.verpasst ?? 0, soured: 0, wrong: 0 });
      if (c.amt) Object.assign(s.stats, { inspect: -1, inspectIssues: c.amt / 20, inspectRate: c.amt });
      // Der Gewinn vor Lohn und Abzug: alles, was `endDay` vor den Prozenten bucht.
      const a = s.stats;
      s.endDay(!!c.zu);
      const r = window.abend(vor);
      r.gewinn = r.netto + r.amt + r.ausfall - (r.lohn ?? 0);
      r.besterTag = sv.zahl.besterTag;
      return r;
    };
    return {
      geschafft: fall('markt', {}),
      verfehlt: fall('markt', { verpasst: 1 }),
      amtKlein: fall('markt', { verpasst: 1, amt: 40 }),
      amtGross: fall('markt', { verpasst: 1, amt: 60 }),
      amtGeschafft: fall('markt', { amt: 40 }),
      zu: fall('markt', { zu: true }),
      zuBahnhof: fall('bahnhof', { zu: true }),
      gross: fall('gross', { umsatz: 30000 }),
      grossVerfehlt: fall('gross', { verpasst: 1, umsatz: 30000 }),
      miese: fall('gross', { verpasst: 1, umsatz: 100 }),
      rekord: fall('markt', { zahl: { besterTag: 2500 } }),
      ruhigDrei: fall('markt', { ruhig: true }),
      ruhigZwei: fall('markt', { ruhig: true, verpasst: 1 }),
    };
  }, [VOLL, lang]);
  const A = abend;
  const halb = (r) => Math.floor(Math.max(0, r.gewinn) * ANDRANG.verlust / 100);
  const lohn = (gewinn) => Math.floor(gewinn * ANDRANG.lohn / 100);
  check(A.geschafft.sterne === 3 && A.geschafft.gewinn > 0 && A.geschafft.lohn === lohn(A.geschafft.gewinn) && A.geschafft.netto === A.geschafft.gewinn + A.geschafft.lohn && A.geschafft.bon === A.geschafft.netto, `Drei Sterne: ${ANDRANG.lohn} % mehr Gewinn, der Bon stimmt`, A.geschafft);
  check(A.verfehlt.sterne === 2 && A.verfehlt.lohn === -halb(A.verfehlt) && A.verfehlt.netto === A.verfehlt.gewinn - halb(A.verfehlt) && A.verfehlt.bon === A.verfehlt.netto && A.verfehlt.lohn < 0, 'Verfehlt: Der halbe Gewinn ist weg', A.verfehlt);
  check(A.amtKlein.amt === 0 && A.amtKlein.lohn === -halb(A.amtKlein) && A.amtKlein.netto === A.amtKlein.gewinn - halb(A.amtKlein), 'Mit Kontrolle 40 %: Nur der höhere Abzug zählt, einmal', A.amtKlein);
  check(A.amtGross.amt === Math.floor(A.amtGross.gewinn * 0.6) && A.amtGross.lohn === 0 && A.amtGross.netto === A.amtGross.gewinn - A.amtGross.amt && A.amtGross.netto >= 0 && A.amtGross.bon === A.amtGross.netto, 'Mit Kontrolle 60 %: Die Kontrolle zählt allein, nie über 60 %', A.amtGross);
  check(A.amtGeschafft.sterne === 3 && A.amtGeschafft.amt === Math.floor(A.amtGeschafft.gewinn * 0.4) && A.amtGeschafft.lohn === lohn(A.amtGeschafft.gewinn - A.amtGeschafft.amt) && A.amtGeschafft.bon === A.amtGeschafft.netto, 'Geschafft trotz Kontrolle: Den Lohn gibt es auf das, was nach der Kontrolle bleibt', A.amtGeschafft);
  check(A.zu.closed && A.zu.satz === 50 && A.zu.ausfall === halb(A.zu) && A.zu.lohn === 0 && A.zu.netto === A.zu.gewinn - A.zu.ausfall && A.zu.bon === A.zu.netto, 'Schließung am Großandrang im Supermarkt: 50 % statt 30 %, einmal', A.zu);
  check(A.zuBahnhof.closed && A.zuBahnhof.satz === 60 && A.zuBahnhof.ausfall === Math.floor(Math.max(0, A.zuBahnhof.gewinn) * 0.6) && A.zuBahnhof.stadt === 0, 'Schließung am Großandrang im Bahnhof: 60 %, kein Stadtanteil', A.zuBahnhof);
  check(A.geschafft.stadt === Math.round(Math.max(0, A.geschafft.netto) / 10) && A.verfehlt.stadt === Math.round(Math.max(0, A.verfehlt.netto) / 10) && A.geschafft.stadt > A.verfehlt.stadt, 'Supermarkt: Lohn und Verlust zählen zum Stadtanteil', [A.geschafft.stadt, A.verfehlt.stadt]);
  const stadtGross = (r) => Math.round(Math.max(0, r.earned - r.amt - r.ausfall + (r.lohn ?? 0) + r.bonus + r.seal) / 10);
  check(A.gross.lohn > 0 && A.gross.stadt === stadtGross(A.gross) && A.grossVerfehlt.lohn < 0 && A.grossVerfehlt.stadt === stadtGross(A.grossVerfehlt) && A.gross.stadt > A.grossVerfehlt.stadt, 'Großmarkt: Lohn und Verlust zählen zum Stadtanteil', [A.gross, A.grossVerfehlt]);
  check(A.miese.gewinn < 0 && A.miese.lohn === 0 && A.miese.netto === A.miese.gewinn && A.miese.stadt >= 0, 'Ohne Gewinn kostet ein verfehlter Großandrang nichts: nie in die Miesen', A.miese);
  check(A.rekord.rekord && A.rekord.besterTag === A.rekord.earned + A.rekord.lohn + A.rekord.bonus + A.rekord.seal - A.rekord.amt, 'Tagesrekord: Der Lohn des Großandrangs zählt mit', A.rekord);
  check(A.geschafft.reihe === 0 && A.verfehlt.reihe === 0 && A.zu.reihe === 0, 'Ein Großandrang zählt nicht für den nächsten', [A.geschafft.reihe, A.verfehlt.reihe, A.zu.reihe]);
  check(A.ruhigDrei.sterne === 2 && A.ruhigDrei.reihe === 0 && A.ruhigZwei.reihe === 0 && A.ruhigDrei.lohn === null, 'Ein Tag ohne drei Sterne beendet die Reihe und lässt die Einladung verfallen', [A.ruhigDrei, A.ruhigZwei]);

  // ---------- 7. Die Reihe: Drei Drei-Sterne-Tage zählen hoch, eine Schließung setzt zurück ----------
  const reihe = await p.evaluate(([up, lang]) => {
    const sv = window.__save();
    const fall = (n, c) => {
      window.auf({ mode: 'markt', up, karten: true, reihe: n, lang });
      window.los('');
      window.schritt(10);
      for (const o of [...s.orders]) if (o) s.closeOrder(o, 0);
      s.earn(800);
      Object.assign(s.stats, { served: 30, missed: c.verpasst ?? 0, soured: 0, wrong: 0, griffe: 99 });
      s.endDay(!!c.zu);
      return { sterne: s.stats.stars, reihe: sv.zahl.ga_markt ?? 0 };
    };
    return { eins: fall(0, {}), drei: fall(2, {}), vier: fall(3, {}), zwei: fall(2, { verpasst: 1 }), zu: fall(2, { zu: true }) };
  }, [VOLL, lang]);
  check(reihe.eins.sterne === 3 && reihe.eins.reihe === 1 && reihe.drei.reihe === 3 && reihe.vier.reihe === 4, 'Drei-Sterne-Tage zählen die Reihe hoch', reihe);
  check(reihe.zwei.reihe === 0 && reihe.zu.reihe === 0, 'Zwei Sterne oder eine Schließung setzen sie zurück', reihe);

  // ---------- 8. Eine ganze Schicht mit flinkem Testspieler und der Bon im Laden ----------
  const ganz = await p.evaluate(([up, lang]) => window.tag({ mode: 'markt', up, karten: true, reihe: 3, lang, karte: 'grossandrang', drag: 0.45, serve: 0.3, seed: 31676 }), [VOLL, lang]);
  check(ganz.karte === GA && ganz.netto === ganz.bon && ganz.served > 0 && (ganz.sterne === 3 ? ganz.lohn > 0 : ganz.lohn <= 0) && ganz.netto >= 0, 'Ganze Schicht: Bon und Kasse stimmen überein, nie in die Miesen', ganz);
  console.log('    Schicht', lang, ganz.sterne, 'Sterne, Lohn', ganz.lohn, 'netto', ganz.netto, 'bedient', ganz.served, 'verpasst', ganz.missed);
  const bon = await p.evaluate(() => {
    window.wechsel(true);
    window.__game.scene.stop('Game');
    window.__game.scene.start('Shop', s.stats);
    window.bild(130);
    const shop = window.__game.scene.getScene('Shop');
    shop.feier?.zeigeAlles();
    window.bild(12);
    const t = shop.children.list.filter((o) => o.type === 'Text' && o.depth >= 5000).map((o) => o.text);
    const sprueche = (shop.feier?.spruch.list ?? []).filter((o) => o.type === 'Text').map((o) => o.text);
    window.wechsel(false);
    return { t, sprueche };
  });
  check(bon.t.some((x) => x.includes(ganz.sterne === 3 && !ganz.closed ? T[1] : T[2])) || (ganz.lohn === 0 && ganz.sterne < 3), 'Der Bon nennt den Großandrang', bon.t.slice(0, 40));
  const satz = bon.sprueche.join(' ').replace(/\s+/g, ' ');
  check(ganz.sterne < 3 || ganz.closed || satz.includes(`${ANDRANG.lohn} %`) || satz.includes(`${ANDRANG.lohn}%`), 'Jacki nennt den Lohn', satz);
  await foto(lang + '-bon');

  check(fehler.length === 0, 'keine Fehler im Browser', fehler);
  const miss = await p.evaluate(() => [...(window.__i18n.missing || [])]);
  console.log('missing', JSON.stringify(miss));
} finally { await browser.close(); }
ende();
