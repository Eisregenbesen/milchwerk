// Eigene Griffe für den dritten Stern (seit 0.99.54, `src/config/handgriffe.ts`).
// URL=file:///…/dist-single/index.html [BILDER=…] node tests/handgriffe.mjs [port|land] [a|b]
// a: volle Automatik ohne Eingabe und langsamer Testspieler in allen Märkten. b: Sonderfälle (Zettel, Umsortieren, Drehen, Prüfungen, Challenge).
import { rolldown } from 'rolldown';
import { MAERKTE, VOLL, OHNE_DRITTEN, oeffne, pruefer } from './strafenprobe.mjs';

const lade = async (datei) => {
  const paket = await rolldown({ input: datei });
  const { output } = await paket.generate({ format: 'esm' });
  await paket.close();
  return import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
};
const { GRIFFE } = await lade('src/config/handgriffe.ts');
const { sterneGrund } = await lade('src/config/sterne.ts');
const fmt = process.argv[2] || 'port', teil = process.argv[3] || 'a';
const { check, ende } = pruefer();
const { browser, p, fehler, foto } = await oeffne(fmt);
const grund = (r) => sterneGrund({ served: r.served, missed: r.missed, soured: r.soured, wrong: r.wrong, griffe: r.griffe, griffZiel: r.ziel ?? undefined }, r.fines);
try {
  if (teil === 'a') {
    // ---------- 1. Volle Automatik, niemand fasst etwas an: höchstens zwei Sterne ----------
    let fast = 0;
    for (const mode of MAERKTE) {
      const r = await p.evaluate((c) => window.tag(c), { mode, up: VOLL, drag: 0, seed: 7919 });
      if (grund(r) === 'griffe') fast++;
      check(r.ziel === GRIFFE[mode] && r.griffe === 0 && r.sterne <= 2 && r.served > 0 && r.netto === r.bon, `${mode}: volle Automatik ohne Eingabe gibt höchstens zwei Sterne`, r);
      console.log('   ', mode, 'Automatik', r.sterne, 'Sterne', grund(r), 'bedient', r.served, 'verpasst', r.missed);
    }
    check(fast >= 3, 'In mehreren Märkten fehlen nur die eigenen Griffe zum dritten Stern', fast);
    // ---------- 2. Langsamer Testspieler bei dreifacher Zugdauer: Das Ziel ist in jedem Markt zu schaffen ----------
    for (const mode of MAERKTE) {
      const r = await p.evaluate((c) => window.tag(c), { mode, up: VOLL, drag: 4.5, serve: 2.7, seed: 7919 });
      check(r.ziel === GRIFFE[mode] && r.griffe >= r.ziel && grund(r) !== 'griffe', `${mode}: Wer langsam mitmacht, schafft das Ziel`, r);
      console.log('   ', mode, 'langsam ×3', r.griffe, 'von', r.ziel, 'Griffen,', r.sterne, 'Sterne', grund(r));
    }
  } else {
    // ---------- 3. Was zählt und was nicht ----------
    const zettel = await p.evaluate((up) => {
      window.auf({ mode: 'markt', up });
      const start = window.los();
      // Bis ein Zettel hängt, dem noch Ware fehlt.
      let o;
      for (let i = 0; i < 600 && !o; i++) { window.schritt(); o = s.orders.find((x) => x && !x.ready); }
      if (!o) return { fehler: 'kein offener Zettel' };
      for (let i = 0; i < 50; i++) s.tryServe(o);
      const nachZettel = s.stats.griffe ?? 0;
      // Umsortieren im selben Fach: Ware vorn herausnehmen und hinten wieder ablegen.
      let fach;
      for (let i = 0; i < 900 && !fach; i++) { window.schritt(); fach = s.shelves.find((q) => q.items.length >= 2 && q.items.every((it) => it.st === 'shelf')); }
      if (!fach) return { fehler: 'kein Fach mit zwei Waren' };
      const ware = fach.items[0];
      fach.items.splice(0, 1);
      ware.origin = { shelf: fach, index: 0 };
      ware.st = 'drag';
      s.place(ware, fach, fach.items.length, true);
      const nachUmsortieren = s.stats.griffe ?? 0;
      // Ein echter Griff: Ware aus der Lieferzone ins Regal.
      let neu;
      for (let i = 0; i < 1500 && !neu; i++) {
        window.schritt();
        neu = s.items.find((it) => it.st === 'pile' && !it.sour && s.shelves.some((q) => q.product === it.product && q.items.length < q.cap));
      }
      if (!neu) return { fehler: 'keine Ware in der Lieferzone', nachZettel, nachUmsortieren };
      const ziel = s.shelves.find((q) => q.product === neu.product && q.items.length < q.cap);
      neu.st = 'drag';
      s.place(neu, ziel, ziel.items.length, true);
      window.bild(2);
      return { start, nachZettel, nachUmsortieren, nachGriff: s.stats.griffe ?? 0, pille: s.children.list.find((x) => x.name === 'griffe')?.list.find((x) => x.type === 'Text')?.text };
    }, VOLL);
    check(zettel.start?.ziel === GRIFFE.markt && zettel.nachZettel === 0, 'Fünfzigmal auf einen unfertigen Zettel tippen zählt nicht', zettel);
    check(zettel.nachUmsortieren === 0, 'Umsortieren im Regal zählt nicht', zettel);
    check(zettel.nachGriff === 1 && zettel.pille === `Selbst gemacht 1/${GRIFFE.markt}`, 'Ware selbst ins Regal legen zählt, die Pille zählt mit', zettel);
    await foto('pille');

    // ---------- 4. Drehen behält den Zähler ----------
    const drehen = await p.evaluate(() => {
      const vor = { griffe: s.stats.griffe, ziel: s.stats.griffZiel };
      s.scene.restart({ resume: s.snapshot() });
      window.schritt(8); window.bild(2);
      const pille = s.children.list.find((x) => x.name === 'griffe' && x.active);
      return { vor, nach: { griffe: s.stats.griffe, ziel: s.stats.griffZiel }, laeuft: s.running, text: pille?.list.find((x) => x.type === 'Text')?.text, pillen: s.children.list.filter((x) => x.name === 'griffe').length };
    });
    check(drehen.laeuft && drehen.nach.griffe === drehen.vor.griffe && drehen.nach.ziel === drehen.vor.ziel && drehen.text === `Selbst gemacht 1/${GRIFFE.markt}` && drehen.pillen === 1, 'Drehen behält Zähler, Ziel und Pille', drehen);
    // Am Ziel wird die Pille grün und bleibt es.
    const voll = await p.evaluate((n) => {
      for (let i = s.stats.griffe; i < n; i++) s.griff();
      window.bild(2);
      const text = s.children.list.find((x) => x.name === 'griffe')?.list.find((x) => x.type === 'Text')?.text;
      s.griff(); window.bild(2);
      return { text, danach: s.children.list.find((x) => x.name === 'griffe')?.list.find((x) => x.type === 'Text')?.text, griffe: s.stats.griffe };
    }, GRIFFE.markt);
    check(voll.text === '★ Selbst mitgemacht' && voll.danach === voll.text && voll.griffe === GRIFFE.markt + 1, 'Am Ziel steht „Selbst mitgemacht“', voll);
    await foto('pille-voll');

    // ---------- 4b. Die Pille lässt das Schild der Lieferzone frei, in jeder Sprache und mit Kühlmatte ----------
    const schild = await p.evaluate(([up, ziel]) => {
      const out = {};
      for (const lang of ['de', 'en', 'es', 'ru']) {
        for (const [name, extra] of [['matte', {}], ['ohne', { kuehl: 0 }]]) {
          window.auf({ mode: 'markt', up: { ...up, ...extra }, lang });
          window.los();
          const mass = () => {
            window.bild(2);
            const t = s.children.getByName('lieferhinweis'), pille = s.children.list.find((x) => x.name === 'griffe' && x.active);
            const b = pille.getBounds(), text = pille.list.find((x) => x.type === 'Text');
            // Das Schild reicht 17 Punkte über seinen Text hinaus (Niete und Rand) und ist höchstens 24 hoch.
            return { schild: t ? Math.round(t.getBounds().right + 17) : null, unten: t ? Math.round(t.y + 12) : null, name: t?.text, links: Math.round(b.left), rechts: Math.round(b.right), oben: Math.round(b.top), tief: Math.round(b.bottom), text: text.text, schrift: parseFloat(text.style.fontSize) * text.scaleX };
          };
          const a = mass();
          for (let i = 0; i < ziel; i++) s.griff();
          out[lang + ' ' + name] = [a, mass()];
        }
      }
      return { out, breit: window.__game.scale.width, hoch: window.__game.scale.height, klein: window.__zugang?.minSchrift?.() };
    }, [VOLL, GRIFFE.markt]);
    for (const [name, paar] of Object.entries(schild.out)) {
      check(paar.every((m) => m.text && (m.schild === null || m.links >= m.schild + 4 || m.oben >= m.unten + 4) && m.rechts <= schild.breit && m.tief <= schild.hoch && m.schrift >= 15.9),
        `${name}: Die Pille liegt neben oder unter dem Schild der Lieferzone, nicht darauf`, paar);
    }

    // ---------- 5. Wann es kein Ziel gibt ----------
    const ohne = await p.evaluate(([halb, voll]) => {
      const fall = (c) => { window.auf(c); const r = window.los(); return { ziel: r.ziel ?? null, pille: s.children.list.some((x) => x.name === 'griffe' && x.active) }; };
      const out = {};
      out.zweiSortierer = fall({ mode: 'markt', up: halb });
      out.ohneKasse = fall({ mode: 'markt', up: { ...voll, h_kasse: 0 } });
      out.nichtAngesagt = fall({ mode: 'markt', up: voll, ohne: ['hand'] });
      out.handarbeit = fall({ mode: 'markt', up: voll, pruefung: 'hand' });
      out.frisch = fall({ mode: 'markt', up: voll, pruefung: 'frisch' });
      window.__meister.sondertag.endSondertag();
      return out;
    }, [OHNE_DRITTEN, VOLL]);
    check(ohne.zweiSortierer.ziel === null && !ohne.zweiSortierer.pille, 'Ohne dritten Sortierer gibt es kein Ziel', ohne.zweiSortierer);
    check(ohne.ohneKasse.ziel === null, 'Ohne Kassenkraft gibt es kein Ziel', ohne.ohneKasse);
    check(ohne.nichtAngesagt.ziel === GRIFFE.markt, 'Am ersten Tag sagt Jacki die Regel an, und sie gilt gleich', ohne.nichtAngesagt);
    check(ohne.handarbeit.ziel === null && !ohne.handarbeit.pille, 'Prüfung „Handarbeit“ hat kein Ziel', ohne.handarbeit);
    check(ohne.frisch.ziel === GRIFFE.markt && ohne.frisch.pille, 'Prüfung „Frische“ hat das Ziel', ohne.frisch);

    // ---------- 6. Prüfung „Frische“ ohne eigene Griffe ist nicht bestanden ----------
    const frisch = await p.evaluate((up) => {
      const lauf = (griffe) => {
        window.auf({ mode: 'markt', up, pruefung: 'frisch' });
        window.los();
        window.schritt(20);
        // Ein sauberer Tag: Bedient, nichts verpasst, nichts sauer. Offen ist nur, ob selbst mitgemacht wurde.
        for (const o of [...s.orders]) if (o) s.closeOrder(o, 0);
        Object.assign(s.stats, { served: 30, missed: 0, soured: 0, wrong: 0 });
        for (let i = 0; i < griffe; i++) s.griff();
        s.endDay();
        return { sterne: s.stats.stars, exam: s.stats.exam, griffe: s.stats.griffe ?? 0 };
      };
      const a = lauf(0), b = lauf(15);
      window.__meister.sondertag.endSondertag();
      return { a, b };
    }, VOLL);
    check(frisch.a.sterne === 2 && frisch.a.exam?.id === 'frisch' && frisch.a.exam.ok === false, 'Frische-Prüfung ohne eigene Griffe: zwei Sterne, nicht bestanden', frisch.a);
    check(frisch.b.sterne === 3 && frisch.b.exam?.ok === true, 'Frische-Prüfung mit genug Griffen: bestanden', frisch.b);

    // ---------- 7. Tages-Challenge ohne Ziel ----------
    const chal = await p.evaluate((up) => {
      window.auf({ mode: 'markt', up });
      const T = window.__meister.tages;
      let plan;
      for (let i = 0; i < 90 && !plan; i++) { const q = T.tagesPlan(T.dateKey(new Date(2027, 2, 1 + i, 10))); if (q.sorters.length === 3) plan = q; }
      plan ??= T.tagesPlan(T.dateKey(new Date(2027, 2, 1, 10)));
      window.__meister.sondertag.startTages(plan);
      window.__save().upgrades.h_kasse = 3;
      for (const g of ['milch', 'drinks', 'kuehl']) window.__save().upgrades['s_' + g] = 1;
      s.scene.restart({});
      window.schritt(6);
      const r = window.los();
      const out = { ziel: r.ziel ?? null, chal: !!s.chalDate, sortierer: s.sorters.length, pille: s.children.list.some((x) => x.name === 'griffe' && x.active) };
      window.__meister.sondertag.endSondertag();
      return out;
    }, VOLL);
    check(chal.chal && chal.sortierer === 3 && chal.ziel === null && !chal.pille, 'Tages-Challenge hat kein Ziel, auch mit allen Sortierern', chal);
  }
  check(fehler.length === 0, 'keine Fehler im Browser', fehler);
  const miss = await p.evaluate(() => [...(window.__i18n.missing || [])]);
  console.log('missing', JSON.stringify(miss));
} finally { await browser.close(); }
ende();
