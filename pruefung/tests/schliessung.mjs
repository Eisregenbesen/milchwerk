// Schließung kostet in jedem Markt mit Herzen (seit 0.99.54, `src/config/strafen.ts`).
// URL=file:///…/dist-single/index.html node tests/schliessung.mjs [port|land]
import { rolldown } from 'rolldown';
import { MAERKTE, VOLL, oeffne, pruefer } from './strafenprobe.mjs';

const paket = await rolldown({ input: 'src/config/strafen.ts' });
const { output } = await paket.generate({ format: 'esm' });
await paket.close();
const { AUSFALL, KONTROLLE } = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
const fmt = process.argv[2] || 'port';
const { check, ende } = pruefer();
const { browser, p, fehler } = await oeffne(fmt);
try {
  const r = await p.evaluate(([up, maerkte]) => {
    const sv = window.__save(), out = {};
    const zu = (mode, c = {}) => {
      window.auf({ mode, up, karten: !!c.karte, zahl: c.zahl, taler: c.taler });
      const vor = sv.taler;
      const tisch = window.tisch();
      window.los(c.karte ? tisch?.find((id) => id) : undefined);
      window.schritt(10);
      for (const o of [...s.orders]) if (o) s.closeOrder(o, 0);
      s.earn(c.umsatz ?? 40000);
      Object.assign(s.stats, { served: 20, missed: 5 });
      if (c.amt) Object.assign(s.stats, { inspect: -1, inspectIssues: 3, inspectRate: c.amt });
      s.endDay(true);
      const a = window.abend(vor);
      a.gewinn = a.netto + a.amt + a.ausfall;
      a.zuTag = sv.zahl['zu_' + mode] ?? 0;
      a.tagNr = sv.day;
      a.ruhig = !!s.stats.marktRuhig;
      a.vorwahl = [sv.eventDay, sv.eventId];
      return a;
    };
    window.zu = zu;
    for (const mode of maerkte) {
      out[mode] = { erst: zu(mode), wieder: zu(mode, { zahl: { ['zu_' + mode]: 26 } }), gestern: zu(mode, { zahl: { ['zu_' + mode]: 25 } }), verlust: zu(mode, { umsatz: 10 }) };
    }
    out.amtHoch = zu('markt', { amt: 60 });
    out.amtTief = zu('gross', { amt: 20 });
    out.karte = zu('bio', { karte: true });
    return out;
  }, [VOLL, MAERKTE]);
  const teil = (g, s) => Math.floor(Math.max(0, g) * s / 100);
  for (const mode of MAERKTE) {
    const { erst, wieder, gestern, verlust } = r[mode], satz = AUSFALL[mode];
    check(erst.closed && erst.sterne === 0 && erst.satz === satz && erst.ausfall === teil(erst.gewinn, satz) && erst.netto === erst.gewinn - erst.ausfall && erst.bon === erst.netto && (satz ? erst.ausfall > 0 && erst.zuTag === erst.tagNr : erst.ausfall === 0),
      `${mode}: Schließung kostet ${satz} % vom Gewinn`, erst);
    check(wieder.satz === satz / 2 && wieder.ausfall === teil(wieder.gewinn, satz / 2) && wieder.bon === wieder.netto, `${mode}: Die zweite Schließung am selben Tag kostet den halben Satz`, wieder);
    check(gestern.satz === satz && gestern.ausfall === teil(gestern.gewinn, satz), `${mode}: Am nächsten Tag gilt wieder der volle Satz`, gestern);
    check(verlust.gewinn <= 0 ? verlust.ausfall === 0 && verlust.netto === verlust.gewinn : verlust.ausfall <= verlust.gewinn, `${mode}: Ohne Gewinn kostet die Schließung nichts`, verlust);
    const rest = mode === 'markt' ? Math.max(0, erst.netto) : Math.max(0, erst.earned - erst.amt - erst.ausfall + erst.bonus + erst.seal);
    check(erst.stadt === (mode === 'bahnhof' ? 0 : Math.round(rest / 10)) && (mode === 'bahnhof' || erst.stadt > 0), `${mode}: Stadtanteil ${mode === 'bahnhof' ? '0' : '10 % vom Rest'}`, [erst.stadt, rest]);
    check(erst.ausfall <= erst.gewinn * 0.6 && erst.netto >= 0, `${mode}: nie über 60 %, nie in die Miesen`, erst);
  }
  check(KONTROLLE.markt.max === 60 && r.amtHoch.amt === teil(r.amtHoch.gewinn, 60) && r.amtHoch.ausfall === 0 && r.amtHoch.satz === 30 && r.amtHoch.netto === r.amtHoch.gewinn - r.amtHoch.amt,
    'Kontrolle 60 % und Schließung 30 %: Nur die Kontrolle zählt', r.amtHoch);
  check(r.amtTief.amt === 0 && r.amtTief.ausfall === teil(r.amtTief.gewinn, 50), 'Kontrolle 20 % und Schließung 50 %: Nur die Schließung zählt', r.amtTief);
  check(r.karte.karte && r.karte.ruhig && r.karte.vorwahl[0] === r.karte.tagNr && r.karte.vorwahl[1] === '', 'Nach einer Schließung mit Karte liegt in jedem Markt der ruhige Tag bereit', r.karte);

  // ---------- Bon und Jacki nennen den Satz, der wirklich abgezogen ist ----------
  const abend = await p.evaluate(([up]) => {
    const zeig = (mode, c) => {
      const a = window.zu(mode, c);
      window.wechsel(true);
      window.__game.scene.stop('Game');
      window.__game.scene.start('Shop', s.stats);
      window.bild(130);
      const shop = window.__game.scene.getScene('Shop');
      shop.feier?.zeigeAlles();
      window.bild(12);
      const t = [];
      const walk = (o) => { if (o.type === 'Text' && o.text) t.push(o.text.replace(/\n/g, ' ')); (o.list ?? []).forEach(walk); };
      shop.children.list.forEach(walk);
      window.wechsel(false);
      return { a, t };
    };
    return { hoch: zeig('markt', { amt: 60 }), tief: zeig('gross', { amt: 20 }) };
  }, [VOLL]);
  const hat = (r, x) => r.t.some((y) => y.includes(x));
  check(abend.hoch.a.amt > 0 && abend.hoch.a.ausfall === 0 && hat(abend.hoch, '60 %') && !hat(abend.hoch, '30 %') && !hat(abend.hoch, 'Schließung ·') && hat(abend.hoch, 'Das kostet 60 % vom Gewinn'),
    'Kontrolle 60 % schlägt Schließung 30 %: Bon und Jacki nennen 60 %, keine Zeile der Schließung', abend.hoch.t);
  check(abend.tief.a.ausfall > 0 && hat(abend.tief, 'Schließung · 50 %') && hat(abend.tief, 'Das kostet 50 % vom Gewinn') && !hat(abend.tief, '20 %'),
    'Schließung 50 % schlägt Kontrolle 20 %: Bon und Jacki nennen 50 %', abend.tief.t);

  // ---------- Das letzte Ruf-Herz: Jackis echte Ansage ----------
  const herz = await p.evaluate(() => {
    const sv = window.__save();
    const fall = (mode, karte, n, c = {}) => {
      window.auf({ mode, up: {}, karten: true, reihe: 3, seed: 7919, jacki: true, neu: ['letztes-herz'], zahl: c.zahl });
      window.los(karte);
      window.weiter();
      window.schritt(30);
      window.weiter();
      s.hearts = 2; s.refreshHearts();
      // So viele Zettel laufen im selben Schritt ab.
      const zaehlt = () => s.orders.filter((o) => o && !['besuch', 'schnell', 'pendler', 'schnapper'].includes(o.kind));
      const warte = (n) => { for (let i = 0; zaehlt().length < n && i < 2000 && !s.ended; i++) { for (const o of s.orders) if (o) o.patience = o.max; window.schritt(); window.weiter(); } };
      warte(n);
      const weg = zaehlt().slice(0, n);
      for (const o of weg) o.patience = 0.01;
      window.gesagt = [];
      const vor = sv.taler;
      s.earn(1000);
      window.schritt();
      const a = { zettel: weg.length, herzen: s.hearts, jetzt: s.talkNow, gesagt: window.gesagt.slice(), ended: s.ended, laeuft: s.running, closed: !!s.stats.closed, satz: s.stats.ausfallProzent ?? 0 };
      window.weiter();
      window.schritt(50);
      a.danach = { herzen: s.hearts, ended: s.ended, laeuft: s.running, gehoert: sv.story.moments.includes('letztes-herz') };
      // Das letzte Herz geht auch noch: Der Abend bucht den angesagten Satz.
      if (!s.ended) {
        warte(1);
        a.rest = [zaehlt().length, s.timeLeft, s.orders.filter(Boolean).map((o) => o.kind)];
        if (zaehlt()[0]) zaehlt()[0].patience = 0.01;
        window.schritt();
        a.zu = { ended: s.ended, closed: !!s.stats.closed, satz: s.stats.ausfallProzent ?? 0 };
      }
      return a;
    };
    return { eins: fall('dorf', '', 1), zwei: fall('dorf', '', 2), andrang: fall('dorf', 'grossandrang', 1), andrangZwei: fall('markt', 'grossandrang', 2),
      wieder: fall('markt', '', 1, { zahl: { zu_markt: 26 } }) };
  });
  const H = herz;
  check(H.eins.zettel === 1 && H.eins.herzen === 1 && H.eins.jetzt === 'letztes-herz' && !H.eins.laeuft && H.eins.gesagt[0]?.text.includes('20 %') && H.eins.danach.laeuft && H.eins.danach.gehoert && !H.eins.danach.ended,
    'Dorf, letztes Herz: Jacki nennt 20 %, die Uhr steht, danach geht es weiter', H.eins);
  check(H.eins.zu?.closed && H.eins.zu.satz === 20, 'Dorf: Die Schließung danach bucht die angesagten 20 %', H.eins.zu);
  check(H.zwei.zettel === 2 && H.zwei.herzen === 0 && H.zwei.ended && H.zwei.closed && H.zwei.satz === 20 && !H.zwei.gesagt.length && !H.zwei.jetzt,
    'Zwei Zettel laufen zugleich ab: Der Laden schließt sofort, keine Ansage hält ihn auf', H.zwei);
  check(H.andrang.jetzt === 'letztes-herz' && H.andrang.gesagt[0]?.text.includes('50 %') && !H.andrang.gesagt[0].text.includes('20 %') && H.andrang.zu?.closed && H.andrang.zu.satz === 50,
    'Dorf am Großandrang: Jacki nennt 50 %, und so viel bucht die Schließung', H.andrang);
  check(H.andrangZwei.zettel === 2 && H.andrangZwei.ended && H.andrangZwei.closed && H.andrangZwei.satz === 50, 'Großandrang, zwei Zettel zugleich: geschlossen mit 50 %', H.andrangZwei);
  check(H.wieder.gesagt[0]?.text.includes('15 %') && H.wieder.zu?.satz === 15, 'Zweite Schließung am selben Spieltag: Jacki nennt den halben Satz', H.wieder);

  // ---------- Bauzeit: Was ein geschlossener oder pleite gegangener Tag in die Baukasse zahlt (seit 0.99.54) ----------
  const bau = await p.evaluate(() => {
    const sv = window.__save();
    const kasse = () => [sv.city.werkKasse, !!sv.city.werkTag, !!s.stats.baustelle];
    // Geschlossen gibt es null Sterne. Damit ein Fehler trotzdem auffällt, gilt die besondere Schicht (Hofladen, Rate 1) hier als geschafft.
    const tag = (mode, zu, taler = 20000) => {
      window.auf({ mode, up: {}, karten: false, taler });
      Object.assign(sv.city, { goals: Array(7).fill(true), werkBau: 0, werkKasse: 5000 });
      delete sv.city.werkTag;
      window.los();
      window.schritt(10);
      Object.assign(s.stats, { served: 20, missed: 0, griffe: 40, bautag: { art: 'brot', etappe: 0, ok: true } });
      const tagNr = sv.day;
      s.endDay(zu);
      return { kasse: kasse(), sterne: s.stats.stars, closed: !!s.stats.closed, pleite: !!s.stats.bankrupt, tage: sv.day - tagNr };
    };
    const knopf = () => window.__game.scene.getScene('Shop').children.list
      .find((o) => o.type === 'Container' && o.input && o.list.some((x) => x.type === 'Text' && x.text.startsWith('Stadtkasse gleicht aus')));
    // Im echten Laden tippen: „Stadtkasse gleicht aus“.
    const ausgleich = () => {
      sv.stadt = 900000;
      window.wechsel(true);
      window.__game.scene.stop('Game');
      window.__game.scene.start('Shop', s.stats);
      window.bild(130);
      const k = knopf();
      k?.emit('pointerdown', window.__game.input.activePointer);
      window.bild(30);
      const r = { da: !!k, taler: sv.taler, kasse: kasse(), weg: !knopf() };
      window.wechsel(false);
      return r;
    };
    const out = { offen: tag('hof', false), zu: tag('hof', true) };
    out.pleite = tag('markt', false, -90000);
    out.danach = ausgleich();
    out.zuPleite = tag('markt', true, -90000);
    out.zuDanach = ausgleich();
    return out;
  });
  const B = bau;
  check(B.offen.sterne > 0 && B.offen.tage === 1 && B.offen.kasse[0] === 5000 + B.offen.sterne * 10000 + 100000 && B.offen.kasse[1] && B.offen.kasse[2], 'Bauzeit, geschaffter Tag: Sterne und besondere Schicht liegen in der Baukasse', B.offen);
  check(B.zu.closed && B.zu.tage === 0 && B.zu.kasse.join() === '5000,false,false', 'Bauzeit, geschlossen: Die Baukasse bleibt gleich, die besondere Schicht bleibt offen', B.zu);
  check(B.pleite.pleite && B.pleite.sterne > 0 && B.pleite.tage === 0 && B.pleite.kasse.join() === '5000,false,false', 'Bauzeit, Pleite: Am Abend kommt nichts in die Baukasse', B.pleite);
  check(B.danach.da && B.danach.weg && B.danach.taler === 0 && B.danach.kasse[0] === 5000 + B.pleite.sterne * 15000 && B.danach.kasse[2], 'Gleicht die Stadtkasse aus, zahlt der Tag seine Sterne genau einmal ein', B.danach);
  check(B.zuPleite.closed && B.zuPleite.pleite && B.zuPleite.kasse.join() === '5000,false,false' && B.zuDanach.da && B.zuDanach.taler === 0 && B.zuDanach.kasse.join() === '5000,false,false', 'Geschlossen und pleite: Auch nach dem Ausgleich nichts', [B.zuPleite, B.zuDanach]);

  check(fehler.length === 0, 'keine Fehler im Browser', fehler);
  const miss = await p.evaluate(() => [...(window.__i18n.missing || [])]);
  console.log('missing', JSON.stringify(miss));
} finally { await browser.close(); }
ende();
