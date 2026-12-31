// Besondere Schichten für das Milchwerk im echten Spieltag und der Knopf dazu im Bauhof (seit 0.99.54, `src/config/baukasse.ts`).
// Alle drei je geschafft und nicht geschafft, auch der ganze Weg von der Tafel des Milchwerks auf der Karte und zurück, Bauabnahme ohne Prozent und ohne Abzug, Drehen, Schließung, Pleite, Abbruch, dazu die Pille
// „Selbst gemacht“ in der Bauzeit und die Tage, an denen sich nichts ändern darf. Beträge und alte Stände prüft tests/baukasse.ts.
// URL=file:///…/dist-single/index.html [BILDER=…] node tests/bautag.mjs [port|land|handy] [de|en|es|ru]
import { rolldown } from 'rolldown';
import { VOLL, oeffne, pruefer } from './strafenprobe.mjs';

const lade = async (input) => {
  const paket = await rolldown({ input });
  const { output } = await paket.generate({ format: 'esm' });
  await paket.close();
  return import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
};
const { AMT, BAUKASSE, BAUTAGE, BROT, PROBE, RATEN, sternBetrag } = await lade('src/config/baukasse.ts');
const { GRIFFE } = await lade('src/config/handgriffe.ts');
const { WERK_BAU } = await lade('src/config/city.ts');
/** Ohne Umbrüche und schmale Leerzeichen. */
const glatt = (x) => x.replace(/\s+/g, ' ').trim();
const fmt = process.argv[2] || 'port', lang = process.argv[3] || 'de';
const { check, ende } = pruefer();
const { browser, p, fehler, foto } = await oeffne(fmt);
/** Text in der Sprache des Laufs. */
const T = (de, ...a) => p.evaluate(([lang, de, a]) => { const sv = window.__save(), alt = sv.lang; sv.lang = lang; const t = window.__baukasse.bkt(de, ...a); sv.lang = alt; return t; }, [lang, de, a]);
/** Nach einem geschafften Tag muss genau das in der Baukasse liegen. */
const soll = (e, sterne, sonder) => sternBetrag(e, BAUTAGE[e].mode) * sterne + (sonder ? BAUKASSE[e].sonder : 0);

try {
  await p.evaluate(([lang, karten]) => {
    const sv = window.__save(), S = window.__meister.sondertag;
    window.S = S;
    /** In der Bauzeit gehören alle Märkte schon dem Spieler. */
    window.alleLaeden = () => { for (const m of karten) if (m !== sv.mode) sv.shops[m] ??= { day: 26, stars: 32, seen: 15, taler: 9000, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 2200, level: 6, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, stockFest: '' }; };
    /** Alle Viertelziele sind erfüllt, das Milchwerk ist bei dieser Etappe. */
    window.bauzeit = (etappe = 0, kasse = 0) => { Object.assign(sv.city, { goals: Array(7).fill(true), werkBau: etappe, werkKasse: kasse }); delete sv.city.werkTag; delete sv.city.built.milchwerk; };
    /** Der Morgen einer besonderen Schicht. */
    window.morgen = (etappe, c = {}) => {
      window.auf({ mode: karten[etappe], lang, ...c });
      window.bauzeit(etappe);
      window.alleLaeden();
      if (!S.startBautag()) throw Error('keine besondere Schicht offen');
      window.gesagt.length = 0;
      s.scene.restart({});
      window.schritt(6);
    };
    window.texte = (o = s) => { const out = []; const geh = (x) => { if (!x?.active || x.visible === false) return; if (x.type === 'Text') out.push(x.text); (x.list ?? []).forEach(geh); }; (o === s ? s.children.list : [o]).forEach(geh); return out; };
    window.chip = () => window.texte(s.specialChip ?? null)[0] ?? null;
    window.pille = () => window.texte(s.children.list.find((o) => o.name === 'griffe' && o.active) ?? null)[0] ?? null;
    window.farbe = () => s.talerText.style.color;
    const lege = (q, haelt) => {
      s.spawn(q, haelt, 300, 600, 300, 600, 0, false, false, 0);
      const it = s.items.at(-1), fach = s.stockOf(q);
      s.tweens.killTweensOf(it);
      s.place(it, fach, 0, true);
      return it;
    };
    /** Bedient einen Zettel von Hand: Was fehlt, liegt danach im Fach, dann wird kassiert. */
    window.bediene = (o) => {
      for (const n of o.needs) {
        const fach = s.stockOf(n.product);
        for (let i = 0; i < 12 && s.passend(o, fach.items) < n.n; i++) {
          if (fach.items.length >= fach.cap) fach.items.pop().destroy();
          const it = lege(n.product, o.kind === 'schnapper' ? 1 : 9);
          if (o.kind === 'bio') it.bio = true;
        }
      }
      s.pruefeZettel(o, true);
      s.tryServe(o);
    };
    /** Hält Regale und Lieferzone für das Amt in Ordnung. */
    window.sauber = () => {
      for (const it of s.items.filter((x) => x.sour)) { s.items.splice(s.items.indexOf(it), 1); it.destroy(); }
      for (const f of s.shelves) { for (const it of f.items) it.life = Math.max(it.life, 6); f.items.sort((a, b) => a.life - b.life); }
    };
    window.krumm = () => { const f = s.shelves[0]; for (const it of f.items) it.destroy(); f.items = []; lege(f.product, 1); lege(f.product, 9); };
    /** Läuft bis `bis` Sekunden nach Schichtbeginn. `je` läuft vor jedem Schritt. */
    window.bis = (bis, je) => { for (let i = 0; i < 3000 && !s.ended && 90 - s.timeLeft < bis; i++) { je?.(); window.schritt(); } };
    window.halt = () => { for (const o of s.orders) if (o) o.patience = o.max; };
    /** Der Tresen ist leer bis auf den Bautrupp, der braucht einen freien Platz. */
    window.nurBau = () => { window.halt(); for (const o of s.orders) if (o && o.who !== 'bau' && o.kind !== 'besuch') window.bediene(o); };
    window.griffe = (n) => { for (let i = 0; i < n; i++) s.griff(); };
    window.dreh = () => { s.scene.restart({ resume: s.snapshot() }); window.schritt(4); };
    window.abends = () => { const a = s.stats, c = sv.city; return { stats: { stars: a.stars, served: a.served, missed: a.missed, griffe: a.griffe ?? 0, griffZiel: a.griffZiel ?? null, bautag: a.bautag ?? null, amt: [a.amtZahl ?? 0, a.amtOk ?? 0],
      inspect: a.inspect, rate: a.inspectRate ?? null, cut: a.inspectCut ?? 0, closed: !!a.closed, pleite: !!a.bankrupt, baustelle: a.baustelle ?? null }, kasse: c.werkKasse, tag: !!c.werkTag, sonder: S.sondertag()?.kind ?? null, tagNr: sv.day }; };
  }, [lang, BAUTAGE.map((b) => b.mode)]);

  // ---------- 1. Die Starttafel nennt Aufgabe und Folgen, ohne Tageskarten ----------
  for (const [e, b] of BAUTAGE.entries()) {
    for (const hard of e === 2 ? [false, true] : [false]) {
      const m = await p.evaluate(([e, hard]) => {
        window.morgen(e, { hard, karten: true, reihe: 3 }); window.bild(3);
        const W = window.__game.scale.width, H = window.__game.scale.height, bad = [];
        const t = s.children.list.filter((o) => o.type === 'Text' && o.depth >= 4001 && o.visible);
        for (const o of t) { const q = o.getBounds(); if (q.x < 8 || q.right > W - 8 || q.y < 4 || q.bottom > H - 4) bad.push(o.text); }
        for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const a = t[i].getBounds(), b = t[j].getBounds(); if (Math.min(a.right, b.right) - Math.max(a.x, b.x) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 6) bad.push([t[i].text, t[j].text]); }
        return { text: t.map((o) => o.text).join('\n').replace(/\s+/g, ' '), tisch: window.tisch(), bad, bunt: s.bunt, lektion: s.lektion, ereignis: s.event?.id ?? '', art: s.bauTag };
      }, [e, hard]);
      const name = await T(b.name), aufgabe = await T(b.aufgabe, hard ? PROBE.hartGaeste : PROBE.gaeste, hard ? PROBE.hartVerpasst : PROBE.verpasst);
      check(m.art === b.art && [name, aufgabe, await T('Klappt es nicht, zählt der Tag trotzdem.')].every((x) => m.text.includes(x)), `${b.name}${hard ? ', kniffelig' : ''}: Die Tafel nennt Name, Aufgabe und dass der Tag trotzdem zählt`, m);
      check(!m.bad.length && m.tisch === null && !m.bunt && !m.lektion && m.ereignis === (e === 2 ? 'markt' : ''), `${b.name}${hard ? ', kniffelig' : ''}: Alles passt auf die Tafel, keine Tageskarten, keine Lektion, ${e === 2 ? 'Markttag' : 'ruhiger Tag'}`, m);
      if (!hard) await foto(`${lang}-${b.art}-1-tafel`);
    }
  }

  // ---------- 2. Brotzeit: drei große Zettel ----------
  for (const hard of [false, true]) {
    const r = await p.evaluate((hard) => {
      window.morgen(0, { hard });
      window.los();
      const vor = window.__save().day, start = window.chip(), da = [], chips = [];
      let gesehen = new Set();
      window.bis(89.9, () => {
        window.nurBau();
        const o = s.orders.find((x) => x?.who === 'bau');
        if (!o || gesehen.has(o)) return;
        gesehen.add(o);
        da.push({ zeit: 90 - s.timeLeft, sorten: o.needs.length, je: o.needs.map((n) => n.n), max: o.max, kind: o.kind, titel: o.title });
        window.bediene(o);
        chips.push(window.chip());
      });
      window.griffe(20);
      window.schritt(10);
      return { vor, start, da, chips, nach: window.abends() };
    }, hard);
    const name = hard ? 'Brotzeit, kniffelig' : 'Brotzeit', titel = await T('Bautrupp');
    check(r.da.length === 3 && r.da.every((o, i) => o.zeit >= BROT.zeiten[i] && o.zeit < BROT.zeiten[i] + 6 && o.sorten === 3 && o.je.every((n) => n === 3) && o.kind === 'gross' && o.titel === titel && o.max === (hard ? BROT.hart : BROT.geduld)), `${name}: Der Bautrupp kommt dreimal zu festen Zeiten mit drei mal drei Teilen`, r.da);
    check(r.start.endsWith('0/3') && r.chips.map((x) => x.slice(-3)).join() === '1/3,2/3,3/3', `${name}: Das Schild zählt mit`, [r.start, r.chips]);
    const n = r.nach;
    check(n.stats.bautag?.ok && n.stats.bautag.art === 'brot' && n.stats.bautag.etappe === 0 && n.tag && n.sonder === null && n.tagNr === r.vor + 1 && n.kasse === soll(0, n.stats.stars, true), `${name}: geschafft, ${BAUKASSE[0].sonder} Stadttaler extra liegen in der Baukasse`, n);
  }
  const brotFalsch = await p.evaluate(() => {
    window.morgen(0);
    window.los();
    const vor = window.__save().day;
    let erster = null, rot = '', satz = '';
    window.bis(80, () => {
      const o = s.orders.find((x) => x?.who === 'bau');
      window.nurBau();
      if (o && !erster) { erster = o; o.patience = 0.03; }
      if (s.examFailed && !rot) { rot = window.chip(); satz = window.texte().join('|'); }
    });
    window.griffe(20);
    // Nach dem Drehen bleibt das Schild rot.
    window.dreh();
    const gedreht = window.chip();
    window.bis(90.2, window.halt);
    return { vor, rot, satz, gedreht, nach: window.abends() };
  });
  {
    const n = brotFalsch.nach, zeile = await T('Das hat nicht geklappt. Spiel ruhig weiter!');
    check(!/\d\/\d/.test(brotFalsch.rot) && brotFalsch.rot && brotFalsch.gedreht === brotFalsch.rot && brotFalsch.satz.includes(zeile), 'Brotzeit: Geht der Bautrupp leer aus, sagt es ein Satz, das Schild wird rot und bleibt es nach dem Drehen', brotFalsch);
    check(n.stats.bautag?.ok === false && !n.tag && n.tagNr === brotFalsch.vor + 1 && n.kasse === soll(0, n.stats.stars, false) && n.sonder === null, 'Brotzeit nicht geschafft: Der Tag zählt, nur das Extra fehlt', n);
  }
  // Drehen mitten in der Brotzeit: Stand und nächster Zettel bleiben.
  const brotDreh = await p.evaluate(() => {
    window.morgen(0); window.los();
    const zeiten = [];
    let n = 0;
    window.bis(75, () => {
      window.nurBau();
      const o = s.orders.find((x) => x?.who === 'bau');
      if (o) { zeiten.push(90 - s.timeLeft); window.dreh(); const neu = s.orders.find((x) => x?.who === 'bau'); n += neu && neu.needs.length === 3 ? 1 : 0; window.bediene(neu); }
    });
    return { zeiten, n, chip: window.chip(), art: s.bauTag, ok: s.stats.bauOk, da: s.stats.bauDa };
  });
  check(brotDreh.zeiten.length === 3 && brotDreh.n === 3 && brotDreh.ok === 3 && brotDreh.da === 3 && brotDreh.art === 'brot' && brotDreh.chip.endsWith('3/3'), 'Drehen, während der Bautrupp wartet: Es bleiben drei Zettel, und der Stand stimmt', brotDreh);

  // ---------- 3. Bauabnahme: zwei Besuche, kein Prozent, kein Abzug ----------
  const abnahme = (gut) => p.evaluate(([gut, lang]) => {
    window.morgen(1, { jacki: true, neu: ['kontrolle', 'kontrolle-streng'] });
    window.los();
    const vor = window.__save().day, tafel = [], urteile = [], chips = [window.chip()], farben = [];
    let zahl = 0, konto = window.__save().taler;
    const geld = [];
    const je = () => {
      window.halt();
      if (s.talkNow) window.weiter();
      if (gut[zahl] ?? true) window.sauber(); else window.krumm();
      if (s.inspectBox) tafel.push(window.texte(s.inspectBox).join(' | '));
      if ((s.stats.amtZahl ?? 0) > zahl) { zahl++; geld.push(window.__save().taler - konto); urteile.push([90 - s.timeLeft, window.texte(s.tafelSichtbar).join(' | ')]); chips.push(s.examFailed ? 'rot' : null); farben.push(window.farbe()); if (zahl === 1) window.schritt(3); }
      konto = window.__save().taler;
    };
    window.bis(60, je);
    chips.push(window.chip());
    window.griffe(20);
    window.dreh();
    const gedreht = window.texte().filter((x) => /%./.test(x)), farbe = window.farbe();
    // Noch einmal drehen, während das Amt sich zum zweiten Mal anmeldet: Die Tafel läuft weiter, kein Besuch fällt aus oder kommt doppelt.
    let warnung = 0;
    window.bis(88, () => { if (!warnung && s.inspectBox && 90 - s.timeLeft > 70) { warnung = 1; window.dreh(); warnung = s.inspectBox ? 2 : 1; } je(); });
    chips.push(window.chip());
    window.bis(90.2, () => { window.halt(); });
    return { vor, tafel: [...new Set(tafel)], urteile, chips, farben: [...farben, farbe], gedreht, geld, warnung, gesagt: window.gesagt.map((x) => x.id), nach: window.abends(), taler: window.__save().taler };
  }, [gut, lang]);
  const gut = await abnahme([true, true]), schlecht = await abnahme([false, true]), beide = await abnahme([false, false]);
  for (const [r, was] of [[gut, 'bestanden'], [schlecht, 'erst Mängel'], [beide, 'zweimal Mängel']]) {
    check(r.warnung === 2 && r.urteile.length === 2 && Math.abs(r.urteile[0][0] - AMT.zeiten[0]) < 0.3 && Math.abs(r.urteile[1][0] - AMT.zeiten[1]) < 0.3, `Bauabnahme, ${was}: Das Amt kommt zweimal, nach ${AMT.zeiten.join(' und ')} Sekunden, auch wenn man dabei dreht`, [r.warnung, r.urteile]);
    check(![...r.tafel, ...r.urteile.map((x) => x[1]), ...r.gedreht].some((x) => /%/.test(x)), `Bauabnahme, ${was}: Nirgends steht ein Prozentsatz, auch nicht nach dem Drehen`, [r.tafel.slice(0, 6), r.gedreht]);
    check(!r.gesagt.some((x) => x.startsWith('kontrolle')), `Bauabnahme, ${was}: Jacki und Pingel reden nicht vom Abzug`, r.gesagt);
    check(r.farben.every((x) => x === r.farben[0]) && r.nach.stats.rate === null && r.nach.stats.cut === 0, `Bauabnahme, ${was}: Das Geld bleibt gelb, am Abend geht nichts ab`, [r.farben, r.nach.stats]);
  }
  check(gut.chips.filter(Boolean).map((x) => x.slice(-3)).join() === '0/2,1/2,2/2' && gut.nach.stats.amt.join() === '2,2' && gut.nach.stats.inspect === 1, 'Bauabnahme: Das Schild zählt beide Besuche', gut.chips);
  check(gut.urteile[0][1].includes('+') && gut.urteile[1][1].includes(await T('Kontrolle {0}/{1}', 2, 2)) && !gut.urteile[1][1].includes('+'), 'Bauabnahme: Den Bonus gibt es beim ersten Mal, beim zweiten steht dort der Stand', gut.urteile);
  check(gut.nach.stats.bautag?.ok && gut.nach.tag && gut.nach.kasse === soll(1, gut.nach.stats.stars, true), 'Bauabnahme geschafft', gut.nach);
  for (const r of [schlecht, beide]) {
    check(r.nach.stats.bautag?.ok === false && !r.nach.tag && r.nach.tagNr === r.vor + 1 && r.nach.kasse === soll(1, r.nach.stats.stars, false) && r.chips.includes('rot'), 'Bauabnahme mit Mängeln: Der Tag zählt, nur das Extra fehlt', r.nach);
    check(r.urteile[0][1].endsWith(await T('Mängel {0}', r.urteile[0][1].match(/\d+$/)?.[0])), 'Bauabnahme mit Mängeln: Auf der Tafel steht nur die Zahl', r.urteile[0]);
  }
  check([...beide.geld, schlecht.geld[0]].every((x) => x >= 0 && x < 20) && gut.geld[0] > 100 && gut.geld[1] < 20 && gut.geld[1] >= 0, 'Bauabnahme: Mängel kosten kein Geld, es fehlt nur der Bonus fürs Bestehen, und den gibt es höchstens einmal', [gut.geld, schlecht.geld, beide.geld]);
  // Drehen gleich nach dem Urteil: Der Satz wartet, bis die Tafel weg wäre, und kommt dann genau einmal.
  const nachUrteil = await p.evaluate((satz) => {
    const lauf = (drehen) => {
      const zeiten = [];
      let urteil = 0, vorher = false;
      window.morgen(1); window.los();
      window.bis(60, () => {
        window.halt();
        if (!s.examFailed) return void window.krumm();
        urteil ||= 90 - s.timeLeft;
        if (drehen) { drehen--; window.schritt(8); window.dreh(); }
        const da = window.texte().includes(satz);
        if (da && !vorher) zeiten.push(90 - s.timeLeft - urteil);
        vorher = da;
      });
      return zeiten;
    };
    return { ohne: lauf(0), einmal: lauf(1), zweimal: lauf(2) };
  }, await T('Das hat nicht geklappt. Spiel ruhig weiter!'));
  check(Object.values(nachUrteil).every((z) => z.length === 1 && Math.abs(z[0] - 3.6) < 0.4), 'Bauabnahme mit Mängeln: Der Satz kommt einmal, nach 3,6 Sekunden, auch wenn man vorher ein- oder zweimal dreht', nachUrteil);
  // Der Abend im Laden: Auch auf dem Bon steht kein Prozentsatz der Kontrolle.
  const laden = await p.evaluate(() => {
    window.wechsel(true);
    window.__game.scene.stop('Game'); window.__game.scene.start('Shop', s.stats);
    window.bild(140);
    const shop = window.__game.scene.getScene('Shop'), t = window.texte({ active: true, list: shop.children.list });
    window.__game.scene.stop('Shop');
    window.wechsel(false);
    return { zahl: t.length, prozent: t.filter((x) => /%/.test(x)), amt: t.filter((x) => /Kontrolle|Inspecti|Inspecci|Проверк/.test(x)) };
  });
  check(laden.zahl > 20 && !laden.prozent.some((x) => /Kontrolle|Gewinn|Inspecti|profit|Inspecci|gananc|Проверк|прибыл/i.test(x)), 'Bauabnahme mit Mängeln: Der Laden am Abend nennt keinen Prozentsatz der Kontrolle', laden);

  // ---------- 4. Generalprobe: Markttag mit vielen Gästen ----------
  const probe = (c) => p.evaluate((c) => {
    window.morgen(2, { hard: !!c.hard });
    window.los();
    const vor = window.__save().day, start = window.chip(), chips = new Set();
    let weg = 0;
    window.bis(90.2, () => {
      window.halt();
      const o = s.orders.find((x) => x && x.kind !== 'besuch');
      if (o && weg < (c.weg ?? 0) && o.kind !== 'schnapper' && o.kind !== 'schnell') { weg++; o.patience = 0.03; s.hearts = 3; return void window.schritt(2); }
      if (o && s.stats.served < (c.halt ?? 999)) window.bediene(o);
      if (c.griffe !== undefined) s.stats.griffe = c.griffe;
      chips.add(window.chip());
    });
    return { vor, start, chips: [...chips].filter((_, i, a) => i < 3 || i > a.length - 3), rot: s.examFailed, nach: window.abends() };
  }, c);
  const g1 = await probe({}), g2 = await probe({ weg: PROBE.verpasst }), g3 = await probe({ weg: PROBE.verpasst + 1 }), g4 = await probe({ griffe: 2 }), g5 = await probe({ halt: PROBE.gaeste - 1 }), g6 = await probe({ hard: true, weg: PROBE.hartVerpasst + 1 });
  check(g1.start.endsWith(`0/${PROBE.gaeste}`) && g1.chips.at(-1).endsWith(`${PROBE.gaeste}/${PROBE.gaeste}`) && g1.nach.stats.bautag?.ok && g1.nach.tag && g1.nach.kasse === soll(2, g1.nach.stats.stars, true), 'Generalprobe: Mit 30 Gästen geschafft, das Schild zählt bis 30', g1);
  check(g2.nach.stats.missed === PROBE.verpasst && !g2.rot && g2.nach.stats.bautag?.ok, 'Generalprobe: Drei Verpasste sind erlaubt', g2.nach.stats);
  check(g3.rot && g3.nach.stats.bautag?.ok === false && !g3.nach.tag && g3.nach.kasse === soll(2, g3.nach.stats.stars, false), 'Generalprobe: Beim vierten Verpassten ist sie verpatzt, der Tag zählt', g3.nach);
  check(!g4.rot && g4.nach.stats.bautag?.ok === false && g4.nach.stats.baustelle?.genug === false && g4.nach.kasse === 0, 'Generalprobe ohne genug eigene Griffe: nicht geschafft, die Baukasse bleibt leer', g4.nach);
  check(g5.nach.stats.bautag?.ok === false && g5.nach.stats.served === PROBE.gaeste - 1, 'Generalprobe: 29 Gäste reichen nicht', g5.nach.stats);
  check(g6.start.endsWith(`0/${PROBE.hartGaeste}`) && g6.rot && g6.nach.stats.bautag?.ok === false, 'Generalprobe, kniffelig: 40 Gäste, beim dritten Verpassten verpatzt', g6);

  // ---------- 5. Schließung, Pleite, Zurück, Abbruch ----------
  const rand = await p.evaluate(() => {
    const out = {}, sv = window.__save();
    for (const e of [0, 1, 2]) {
      window.morgen(e); window.los(); window.bis(5, window.halt); window.griffe(30);
      Object.assign(s.stats, { bauOk: 3, amtZahl: 2, amtOk: 2, served: 45 });
      const tag = sv.day;
      s.endDay(true);
      out['zu' + e] = { ...window.abends(), wieder: window.S.bautagOffen()?.art ?? null, gleicherTag: sv.day === tag };
    }
    window.morgen(1, { taler: -90000 }); window.los(); window.bis(5, window.halt); window.griffe(30);
    Object.assign(s.stats, { amtZahl: 2, amtOk: 2, served: 20 });
    s.endDay();
    out.pleite = window.abends();
    sv.stadt = 900000;
    window.wechsel(true);
    window.__game.scene.stop('Game'); window.__game.scene.start('Shop', s.stats);
    window.bild(130);
    const shop = window.__game.scene.getScene('Shop'), hilfe = window.__baukasse.bkt('Stadtkasse gleicht aus (−{0})', 1).split(' (')[0];
    const k = shop.children.list.filter((o) => o.type === 'Container' && o.input && o.list.some((x) => x.type === 'Text'));
    const knopf = k.find((o) => o.list.some((x) => x.type === 'Text' && x.text.replace(/\s+/g, ' ').startsWith(hilfe)));
    knopf?.emit('pointerdown', window.__game.input.activePointer);
    window.bild(30);
    out.danach = { da: !!knopf, alle: knopf ? 0 : k.map((o) => o.list.find((x) => x.type === 'Text')?.text), ...window.abends() };
    window.__game.scene.stop('Shop');
    window.wechsel(false);
    // „Zurück“ auf der Tafel, und Abbruch mitten in der Schicht.
    window.morgen(0);
    s.zurueck();
    out.zurueck = [window.S.sondertag(), window.S.bautagOffen()?.art];
    window.morgen(0); window.los(); window.bis(12, window.halt);
    s.pause();
    window.schritt(3);
    window.S.endSondertag();
    s.scene.restart({}); window.schritt(6);
    out.abbruch = { art: s.bauTag, chip: window.chip(), offen: window.S.bautagOffen()?.art, kasse: sv.city.werkKasse };
    return out;
  });
  for (const e of [0, 1, 2]) {
    const z = rand['zu' + e];
    check(z.stats.closed && z.stats.bautag?.ok === false && z.kasse === 0 && !z.tag && z.wieder === BAUTAGE[e].art && z.gleicherTag && z.sonder === null, `${BAUTAGE[e].name}, Laden geschlossen: nicht geschafft, die Baukasse bleibt gleich, morgen noch einmal`, z);
  }
  check(rand.pleite.stats.pleite && rand.pleite.stats.bautag?.ok === true && rand.pleite.kasse === 0 && !rand.pleite.tag, 'Pleite nach geschaffter Bauabnahme: Am Abend kommt noch nichts in die Baukasse', rand.pleite);
  check(rand.danach.da && rand.danach.tag && rand.danach.kasse === soll(1, rand.pleite.stats.stars, true), 'Gleicht die Stadtkasse aus, kommen Sterne und Extra genau einmal', rand.danach);
  check(rand.zurueck[0] === null && rand.zurueck[1] === 'brot', '„Zurück“ auf der Tafel lässt die besondere Schicht offen', rand.zurueck);
  check(rand.abbruch.art === '' && rand.abbruch.chip === null && rand.abbruch.offen === 'brot' && rand.abbruch.kasse === 0, 'Nach einem Abbruch beginnt ein normaler Tag, die besondere Schicht bleibt offen', rand.abbruch);

  // ---------- 6. Die Pille „Selbst gemacht“ in der Bauzeit ----------
  const pille = await p.evaluate((voll) => {
    const out = {}, tag = (up, bau, c = {}) => {
      window.auf({ mode: 'markt', up, lang: 'de', ...c });
      if (bau) window.bauzeit(0);
      s.scene.restart({}); window.schritt(6);
      window.los(); window.schritt(2);
    };
    tag({}, false); out.ohne = [window.pille(), s.stats.griffZiel ?? null];
    tag(voll, false); out.voll = [window.pille(), s.stats.griffZiel ?? null];
    tag(voll, true); out.vollBau = [window.pille(), s.stats.griffZiel ?? null];
    tag({}, true); out.bau = [window.pille(), s.stats.griffZiel ?? null];
    window.griffe(3); window.dreh(); out.gedreht = [window.pille(), s.stats.griffZiel ?? null, s.children.list.filter((o) => o.name === 'griffe').length];
    window.griffe(12); out.amZiel = window.pille();
    tag({}, true);
    window.bis(90.2, () => { window.halt(); window.sauber(); const o = s.orders.find(Boolean); if (o && s.stats.served < 40) window.bediene(o); Object.assign(s.stats, { griffe: 1, soured: 0 }); });
    out.abend = window.abends();
    return out;
  }, VOLL);
  const ziel = GRIFFE.markt;
  check(pille.ohne[0] === null && pille.ohne[1] === null, 'Vor der Bauzeit ohne volle Automatik: keine Pille', pille.ohne);
  check(pille.voll[0] === `Selbst gemacht 0/${ziel}` && pille.voll[1] === ziel && pille.vollBau.join() === pille.voll.join(), 'Mit voller Automatik wie bisher, auch in der Bauzeit', [pille.voll, pille.vollBau]);
  check(pille.bau[0] === `Selbst gemacht 0/${ziel}` && pille.bau[1] === null, 'In der Bauzeit steht die Pille auch ohne volle Automatik da, der dritte Stern hängt nicht daran', pille.bau);
  check(pille.gedreht[0] === `Selbst gemacht 3/${ziel}` && pille.gedreht[1] === null && pille.gedreht[2] === 1 && pille.amZiel === 'Selbst mitgemacht', 'Sie übersteht das Drehen, am Ziel steht kein Stern', [pille.gedreht, pille.amZiel]);
  check(pille.abend.stats.stars === 3 && pille.abend.stats.griffe === 1 && pille.abend.kasse === 0 && pille.abend.stats.baustelle?.genug === false, 'Ein Tag mit einem Griff behält drei Sterne, nur die Baukasse bekommt nichts', pille.abend);

  // ---------- 7. Andere Tage bleiben, wie sie sind ----------
  const sonst = await p.evaluate((voll) => {
    // Phaser holt die Kennungen seiner Texte aus demselben Zufall wie die Kundschaft. Hier zählen sie einfach hoch.
    const ersetze = String.prototype.replace;
    let nr = 0;
    String.prototype.replace = function (a, b) { return this.length === 36 && this.startsWith('xxxxxxxx-') ? 'pruef-' + nr++ : ersetze.call(this, a, b); };
    const spur = (c, bau) => {
      const log = [], roh = s.addOrder;
      window.auf({ lang: 'de', ...c });
      if (bau) window.bauzeit(1);
      if (c.pruefung) window.S.startPruefung(c.pruefung);
      const saat = () => { let z = 4711; Math.random = () => ((z = (Math.imul(z, 1664525) + 1013904223) >>> 0) / 4294967296); };
      saat();
      s.scene.restart({}); window.schritt(6);
      s.addOrder = function (d) { log.push([d.kind, Math.round(90 - this.timeLeft), d.counts.map(([q, n]) => q.id + n).join('+'), Math.round(d.max * 10)].join(':')); return roh.call(this, d); };
      window.los();
      const plan = [s.inspectAt, s.vorIn, s.testIn].map((x) => (x === Infinity ? null : Math.round(x)));
      window.bis(60, window.halt);
      s.addOrder = roh; delete s.addOrder;
      return { log: log.join(' '), plan, art: s.bauTag, chip: window.chip(), griffZiel: s.stats.griffZiel ?? null };
    };
    const out = { ruhig: [spur({ mode: 'gross' }, false), spur({ mode: 'gross' }, true)], pruefung: [spur({ mode: 'gross', pruefung: 'ordnung' }, false), spur({ mode: 'gross', pruefung: 'ordnung' }, true)] };
    window.auf({ mode: 'gross', lang: 'de', up: voll }); window.bauzeit(1);
    window.S.startTages(window.__meister.tages.tagesPlan('2026-12-28'));
    s.scene.restart({}); window.schritt(6); window.los(); window.schritt(2);
    out.tages = { art: s.bauTag, pille: window.pille(), chip: window.chip() };
    window.S.endSondertag();
    String.prototype.replace = ersetze;
    return out;
  }, VOLL);
  check(sonst.ruhig[0].log === sonst.ruhig[1].log && sonst.ruhig[0].log.length > 60 && sonst.ruhig[0].plan.join() === sonst.ruhig[1].plan.join() && !sonst.ruhig[1].art && sonst.ruhig[1].chip === null, 'Ein gewöhnlicher Tag in der Bauzeit hat dieselbe Kundschaft und dieselbe Kontrolle wie sonst', sonst.ruhig);
  check(sonst.pruefung[0].log === sonst.pruefung[1].log && sonst.pruefung[0].plan.join() === sonst.pruefung[1].plan.join() && !sonst.pruefung[1].art && sonst.pruefung[1].chip === sonst.pruefung[0].chip, 'Die Meisterprüfung in der Bauzeit läuft wie sonst', sonst.pruefung);
  check(!sonst.tages.art && sonst.tages.pille === null && /28/.test(sonst.tages.chip), 'Tages-Challenge: keine besondere Schicht, keine Pille', sonst.tages);

  // ---------- 8. Bauhof: der Weg zur besonderen Schicht in jeder Rate ----------
  await p.evaluate((lang) => {
    window.bauhof = (e, geld, kasse, tag, dazu) => {
      const sv = window.__save(), game = window.__game;
      window.auf({ mode: 'hof', lang });
      window.bauzeit(e, kasse);
      if (tag) sv.city.werkTag = true;
      sv.city.progress.milchwerk = window.__city.building('milchwerk').parts.map((x) => x.n);
      sv.city.plans = ['milchwerk'];
      sv.stadt = geld;
      window.alleLaeden();
      dazu?.(sv.city);
      game.scene.stop('Bauhof');
      game.scene.stop('Game');
      game.scene.start('Bauhof', { back: 'Map', quiet: true });
      window.bild(12);
      return game.scene.getScene('Bauhof');
    };
    window.hofTexte = (b) => window.texte({ active: true, list: b.children.list });
  }, lang);
  for (const e of [0, 1, 2]) {
    const r = await p.evaluate(([e, rate]) => {
      const sv = window.__save(), game = window.__game, oeffne = (...a) => window.bauhof(e, ...a);
      const lies = (b, name) => { const o = b.children.getByName(name); if (!o) return null; const q = o.getBounds(), t = o.type === 'Text' ? o : o.list?.find((x) => x.type === 'Text'); return { text: t?.text, x: Math.round(q.x), r: Math.round(q.right), y: Math.round(q.y), u: Math.round(q.bottom), h: o.input?.hitArea?.height ?? 0 }; };
      const out = {};
      let b = oeffne(1000, 0, false);
      out.offen = { knopf: lies(b, 'werk:probe'), rest: lies(b, 'werk:rest'), bereit: lies(b, 'werk:bereit') };
      b = oeffne(1000, 0, true);
      out.fertig = { knopf: lies(b, 'werk:probe'), rest: lies(b, 'werk:rest'), bereit: lies(b, 'werk:bereit') };
      b = oeffne(0, rate, true);
      out.voll = lies(b, 'hof:bauen:milchwerk');
      b.openList('markt', false, 'milchwerk');
      window.bild(20);
      out.liste = window.hofTexte(b);
      b = oeffne(0, rate, true);
      b.children.getByName('hof:bauen:milchwerk').emit('pointerdown', game.input.activePointer);
      window.bild(20);
      out.banner = window.hofTexte(b);
      out.stand = [sv.city.werkBau, sv.stadt, sv.city.built.milchwerk ?? 0, !!sv.city.werkTag];
      game.scene.stop('Bauhof');
      return out;
    }, [e, RATEN[e]]);
    const wort = await T('Besondere Schicht'), knopf = await T(e === 2 ? 'Etappe {0} · Eröffnen' : 'Etappe {0} · Weiterbauen', e + 1), weiter = knopf.split(' · ')[1];
    check(r.offen.knopf?.text === wort && r.offen.rest && r.offen.knopf.r <= r.offen.rest.x + 2, `Bauhof, Rate ${e + 1}: Der Knopf „Besondere Schicht“ steht neben dem Rest`, r.offen);
    check(!r.fertig.knopf && r.fertig.rest && r.fertig.bereit, `Bauhof, Rate ${e + 1}: Ist sie geschafft, steht dort wieder der Rest mit den Kassen`, r.fertig);
    check(r.voll?.text.replace(/\s+/g, ' ') === knopf || (r.voll && knopf.endsWith(r.voll.text)), `Bauhof, Rate ${e + 1}: Ist alles in der Baukasse, steht auf dem Knopf „${weiter}“`, r.voll);
    check(e < 2 ? r.stand[0] === e + 1 && r.stand[1] === 0 && !r.stand[3] : r.stand[2] === 1 && r.stand[1] === 0, `Bauhof, Rate ${e + 1}: Gebaut, ohne einen Stadttaler aus der Kasse`, r.stand);
    const etappe = await T(WERK_BAU[e]);
    const bezahlt = await T('{0} fertig · Alles aus der Baukasse bezahlt', etappe);
    if (e === 0) check(r.banner.some((x) => glatt(x) === glatt(bezahlt)), 'Bauhof: Die Meldung sagt, dass die Baukasse alles bezahlt hat', [bezahlt, r.banner]);
    check(r.liste.some((x) => x === '✓' || glatt(x) === weiter), `Bauhof, Rate ${e + 1}: Auch in der Liste der Pläne steht „${weiter}“ statt einer Null`, [weiter, r.liste]);
  }

  // Daneben liegt ein Haus mit offenen Teilen: Wer dort ein Teil antippt, bekommt den nächsten Schritt, bis das Haus fertig ist.
  for (const e of [0, 1, 2]) {
    const r = await p.evaluate((e) => {
      const teile = window.__city.building('bauernhaus').parts, game = window.__game, out = {};
      const oeffne = (plaene) => {
        const b = window.bauhof(e, 1000, 0, false, (c) => {
          c.plans = plaene; delete c.progress.bauernhaus; delete c.built.bauernhaus;
          c.board.fill(null);
          // Bis auf das erste Teil liegt alles bereit. Vom ersten liegen zwei Kisten der Stufe darunter da.
          c.progress.bauernhaus = teile.map((x, i) => (i ? x.n : x.n - 1));
          c.board[0] = { chain: teile[0].chain, tier: teile[0].tier - 1 }; c.board[1] = { ...c.board[0] };
        });
        b.scene.restart({ back: 'Map' });
        window.bild(12);
        return b;
      };
      const druck = (b, name) => { const o = b.children.getByName(name); o?.emit('pointerdown', game.input.activePointer); window.bild(12); return !!o; };
      const leiste = (b) => ['werk:probe', 'werk:rest', 'hof:verbinden', 'hof:liefern', 'hof:alle'].filter((n) => b.children.getByName(n)).join();
      let b = oeffne(['milchwerk', 'bauernhaus']);
      out.vor = leiste(b);
      out.teil = druck(b, 'hof:teil:bauernhaus:0');
      out.nach = leiste(b);
      b.scene.restart({ quiet: true }); window.bild(12);
      out.gedreht = leiste(b);
      druck(b, 'hof:verbinden'); out.dann = leiste(b);
      druck(b, 'hof:liefern'); out.fertig = leiste(b);
      // Auslegen in der Liste ist genauso eine Wahl.
      b = oeffne(['milchwerk']);
      b.openList('wohnen', false, 'bauernhaus'); window.bild(12);
      const tipp = b.listScroll.taps.find((x) => x.id === 'bauernhaus'), feld = b.listObjs.find((o) => o.type === 'Zone' && o.depth === 5003);
      const finger = { x: tipp.x, y: tipp.y - b.listScroll.at(), isDown: true };
      feld.emit('pointerdown', finger); feld.emit('pointerup', finger); window.bild(12);
      out.ausgelegt = [window.__save().city.plans.join(), leiste(b)];
      game.scene.stop('Bauhof');
      return out;
    }, e);
    check(r.vor.startsWith('werk:probe,werk:rest'), `Bauhof, Rate ${e + 1}, zweiter Plan offen: Zuerst steht dort „Besondere Schicht“`, r);
    check(r.teil && r.nach === 'hof:verbinden' && r.gedreht === r.nach, `Bauhof, Rate ${e + 1}: Ein Tipp auf ein Teil bringt den nächsten Schritt, auch nach dem Drehen`, r);
    check(r.dann === 'hof:liefern' && r.fertig === r.vor, `Bauhof, Rate ${e + 1}: Verbinden und Liefern gehen, danach kommt „Besondere Schicht“ wieder`, r);
    check(r.ausgelegt[0] === 'milchwerk,bauernhaus' && r.ausgelegt[1] === r.nach, `Bauhof, Rate ${e + 1}: Auch ein frisch ausgelegter Plan bekommt gleich den nächsten Schritt`, r.ausgelegt);
  }
  // Die Baukasse deckt die ganze Rate, ein Teil fehlt noch: keine Null auf der Karte.
  const ohneNull = await p.evaluate((rate) => {
    const b = window.bauhof(0, 1000, rate, false, (c) => { c.progress.milchwerk[0]--; });
    return b.planObjs.filter((o) => o.type === 'Text').map((o) => o.text);
  }, RATEN[0]);
  check(!ohneNull.includes('0') && ohneNull.some((x) => x.startsWith('✓')), 'Bauhof: Zahlt die Baukasse alles, steht auf der Karte keine Null, auch wenn noch ein Teil fehlt', ohneNull);
  await foto(`${lang}-9-bauhof-baukasse`);

  const ziel7 = await p.evaluate(() => {
    const b = window.bauhof(0, 90000, 0, false, (c) => {
      c.goals[0] = false;
      c.tally.orders = 9;
      Object.assign(c.built, { kuhweide: 1 });
      for (const id of ['bauernhaus', 'reihenhaus', 'wohnblock']) c.built[id] = window.__city.building(id).max;
      delete c.built.schreinerei;
      c.plans = ['schreinerei'];
      c.progress.schreinerei = window.__city.building('schreinerei').parts.map((x) => x.n);
    });
    const vor = window.__save().city.goals.filter(Boolean).length, k = b.children.getByName('hof:bauen:schreinerei');
    k?.emit('pointerdown', window.__game.input.activePointer);
    window.bild(60);
    return { da: !!k, vor, nach: window.__save().city.goals.filter(Boolean).length, zeilen: b.feier?.zeilen.map((x) => x[0]), texte: window.hofTexte(b), bewohner: window.__city.cityBonus(window.__save().city).residents };
  });
  const allesBaut = await T('Jetzt baut die ganze Stadt mit!');
  check(ziel7.vor === 6 && ziel7.nach === 7 && ziel7.zeilen?.includes(allesBaut) && ziel7.texte.some((x) => glatt(x) === glatt(allesBaut)), 'Bauhof: Mit dem letzten Viertelziel sagt die Feier, dass jetzt die ganze Stadt mitbaut', ziel7);

  // ---------- 9. Von der Karte in die besondere Schicht und zurück ----------
  // Die Tafel des Milchwerks zeigt Stand und Aufgabe, „Starten“ fährt ohne Umweg in die Schicht, danach steht der neue Stand auf der Tafel.
  await p.evaluate(() => {
    const sv = window.__save(), game = window.__game;
    window.stadt = () => game.scene.getScene('Map');
    /** Ein Ding auf dem offenen Blatt, auch in einem Kasten darin. */
    window.teil = (name) => { const such = (l) => { for (const o of l ?? []) { if (o.name === name) return o; const k = such(o.list); if (k) return k; } return null; }; return such(window.stadt().card?.parts); };
    window.steht = (name) => { const o = window.teil(name); return o?.text ?? (o ? window.texte(o)[0] ?? '' : null); };
    window.tafelTexte = () => window.texte({ active: true, list: window.stadt().card?.parts ?? [] });
    /** Die Karte geht auf. Bis sie steht, ruft der Test `karteDa()`. */
    window.zurStadt = (e, kasse, tag, c = {}, dazu) => {
      if (e !== null) { window.auf({ mode: 'dorf', lang: sv.lang, ...c }); window.alleLaeden(); window.bauzeit(e, kasse); if (tag) sv.city.werkTag = true; sv.city.progress.milchwerk = window.__city.building('milchwerk').parts.map((x) => x.n); sv.city.plans = ['milchwerk']; }
      dazu?.(sv);
      window.wechsel(true);
      for (const x of game.scene.getScenes(true)) if (x.scene.key !== 'Cursor') game.scene.stop(x.scene.key);
      game.scene.start('Map', { quiet: true });
    };
    window.karteDa = () => { window.bild(2); const m = window.stadt(); return m.scene.isActive() && m.tags?.length > 0 && !m.leer && !m.busy; };
    window.wo = () => game.scene.getScenes(true).map((x) => x.scene.key).filter((k) => k !== 'Cursor').join();
  });
  const warte = (fn) => p.waitForFunction(fn, null, { timeout: 90000, polling: 60 });
  for (const [e, b] of BAUTAGE.entries()) {
    for (const gut of [true, false]) {
      const name = `Karte, Rate ${e + 1}, ${gut ? 'geschafft' : 'nicht geschafft'}`;
      await p.evaluate(([e, lang]) => window.zurStadt(e, 45000, false, { lang }), [e, lang]);
      await warte(() => window.karteDa());
      const vor = await p.evaluate(() => { window.stadt().openCard('werk', false); window.bild(3); return { zahl: window.steht('bau:zahl'), stern: window.steht('bau:stern'), schicht: window.steht('bau:schicht'), bringt: window.steht('bau:bringt'), aufgabe: window.steht('bau:aufgabe'), knopf: window.steht('bau:start'), alles: window.tafelTexte() }; });
      if (gut) {
        const soll9 = { zahl: await T('Baukasse {0} von {1}', '45.000', RATEN[e].toLocaleString('de-DE')), schicht: await T(b.name), aufgabe: await T(b.aufgabe, PROBE.gaeste, PROBE.verpasst), knopf: await T('Starten') };
        const ziffern = (x) => x.replace(/\D/g, '');
        check(ziffern(vor.zahl) === ziffern(soll9.zahl) && glatt(vor.schicht) === glatt(soll9.schicht) && glatt(vor.aufgabe) === glatt(soll9.aufgabe) && glatt(vor.knopf) === glatt(soll9.knopf), `${name}: Auf der Tafel stehen Baukasse, Name, Aufgabe und „Starten“`, vor);
        check(ziffern(vor.bringt) === String(BAUKASSE[e].sonder) && ziffern(vor.stern) === String(BAUKASSE[e].stern) && RATEN.every((r) => vor.alles.some((x) => ziffern(x) === String(r))), `${name}: Extra, Betrag je Stern und alle drei Raten stimmen`, vor);
        await foto(`${lang}-10-karte-${b.art}`);
      }
      await p.evaluate(() => { window.gesagt.length = 0; window.teil('bau:start').emit('pointerdown', window.__game.input.activePointer); });
      await warte(() => { window.schritt(4); return window.wo() !== 'Map' && window.wo() !== ''; });
      const da = await p.evaluate(() => { window.schritt(8); return { wo: window.wo(), art: s.bauTag, tafel: s.startOpen, mode: window.__save().mode, sonder: window.S.sondertag()?.art ?? null }; });
      check(da.wo === 'Game' && da.art === b.art && da.sonder === b.art && da.tafel && da.mode === b.mode, `${name}: „Starten“ führt ohne Umweg in den richtigen Laden, dort liegt die Tafel der besonderen Schicht aus`, da);
      await p.evaluate((gut) => {
        window.los();
        window.bis(5, window.halt);
        window.griffe(30);
        Object.assign(s.stats, { bauOk: gut ? 3 : 1, bauDa: 3, amtZahl: 2, amtOk: gut ? 2 : 1, served: gut ? 45 : 20, missed: gut ? 0 : 1 });
        s.endDay();
      }, gut);
      await warte(() => { window.schritt(4); return window.wo() === 'Shop'; });
      const sterne = await p.evaluate(() => { const m = s.stats.stars; window.__game.scene.getScene('Shop').zurKarte(); return m; });
      await warte(() => { window.schritt(2); return window.wo() === 'Map' && window.karteDa(); });
      const nach = await p.evaluate(() => { window.stadt().closeCard(false); window.stadt().openCard('werk', false); window.bild(3); return { zahl: window.steht('bau:zahl'), start: window.steht('bau:start'), ok: window.steht('bau:geschafft'), schicht: window.steht('bau:schicht'), kasse: window.__save().city.werkKasse, sonder: window.S.sondertag() }; });
      const kasse = 45000 + soll(e, sterne, gut);
      check(sterne > 0 && nach.kasse === kasse && nach.zahl.replace(/\D/g, '').startsWith(String(Math.min(kasse, RATEN[e]))), `${name}: Danach steht der neue Stand auf der Tafel`, [sterne, kasse, nach]);
      check(gut ? nach.ok === (await T('Geschafft')) && nach.start === null : nach.ok === null && nach.start !== null, `${name}: ${gut ? 'Statt des Knopfs steht dort „Geschafft“' : 'Der Knopf bleibt, man darf es noch einmal versuchen'}`, nach);
      check(nach.sonder === null, `${name}: Die besondere Schicht ist vorbei, der nächste Besuch ist ein gewöhnlicher`, nach.sonder);
      if (gut && e === 0) await foto(`${lang}-11-karte-geschafft`);
    }
  }
  // Wer selbst in den Markt fährt, landet wie immer im Laden. Mit Schulden dort geht es auch über „Starten“ zuerst in den Laden.
  for (const [starten, taler] of [[false, 500], [true, -50]]) {
    await p.evaluate(([lang, taler]) => window.zurStadt(1, 0, false, { lang }, (sv) => { sv.shops.gross.taler = taler; }), [lang, taler]);
    await warte(() => window.karteDa());
    await p.evaluate((starten) => {
      const m = window.stadt();
      if (!starten) return void m.enter('gross');
      m.openCard('werk', false); window.bild(2);
      window.teil('bau:start').emit('pointerdown', window.__game.input.activePointer);
    }, starten);
    await warte(() => { window.schritt(4); return !['Map', ''].includes(window.wo()); });
    const r = await p.evaluate(() => [window.wo(), window.__save().mode, window.S.sondertag()]);
    check(r[0] === 'Shop' && r[1] === 'gross' && r[2] === null, starten ? 'Karte: Mit Schulden im Markt geht es zuerst in den Laden, die besondere Schicht bleibt offen' : 'Karte: Ein gewöhnlicher Besuch in der Bauzeit führt in den Laden', r);
  }
  // Der Bauhof zeigt mit „Besondere Schicht“ auf dieselbe Tafel.
  await p.evaluate((lang) => { window.zurStadt(2, 0, false, { lang }); }, lang);
  await warte(() => window.karteDa());
  await p.evaluate(() => { const g = window.__game; g.scene.stop('Map'); g.scene.start('Bauhof', { back: 'Map', quiet: true }); window.bild(12); g.scene.getScene('Bauhof').children.getByName('werk:probe').emit('pointerdown', g.input.activePointer); });
  await warte(() => { window.bild(2); return window.wo() === 'Map' && !!window.teil('bau:start'); });
  check(await p.evaluate(() => window.stadt().card?.id === 'werk'), 'Bauhof: „Besondere Schicht“ öffnet die Tafel des Milchwerks mit dem Knopf „Starten“');
  await p.evaluate(() => { window.__game.scene.stop('Map'); window.wechsel(false); });

  check(!fehler.length, 'Keine Fehler auf der Seite', fehler);
  const miss = await p.evaluate(() => [...(window.__i18n.missing || [])]);
  check(!miss.length, 'Alle Texte sind übersetzt', miss);
} catch (e) {
  check(false, 'Ablauf: ' + e.message, e.stack?.slice(0, 700));
}
await browser.close();
ende();
