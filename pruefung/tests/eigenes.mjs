// Eigene Ausbauten im Spieltag (seit 0.99.54): jede Wirkung aus `src/config/eigenes.ts` einmal ohne und einmal mit jeder Stufe, an der laufenden Schicht.
// Regeln und Preise prüft tests/eigenes.ts, das Regal im Laden tests/regal.mjs.
// URL=file:///…/dist-single/index.html node tests/eigenes.mjs [port|land]
import { rolldown } from 'rolldown';
import { mitGeraeten, oeffne, pruefer } from './strafenprobe.mjs';

const lade = async (input) => {
  const paket = await rolldown({ input });
  const { output } = await paket.generate({ format: 'esm' });
  await paket.close();
  return import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
};
const { EIGENES, EIGENES_AN, EIGEN_WERT: W, TEST_ZWEITER } = await lade('src/config/eigenes.ts');
const { BAHN, BIO, GROSS, KAESE, OFFER, WISH, HOMEMADE_LIFE, DAY_SECONDS } = await lade('src/config.ts');
const fmt = process.argv[2] || 'port';
const { check, ende } = pruefer();
const { browser, p, fehler } = await oeffne(fmt);
const gezeigt = new Set();
/** Prüft einen Ausbau und merkt sich, dass er dran war. Am Ende darf keiner fehlen. */
const pruef = (id, ok, name, info) => { gezeigt.add(id); check(ok, `${id}: ${name}`, info); };
/** Gerundet derselbe Betrag. Ein halber Taler darf wegen der Rechenreihenfolge auf beide Seiten fallen. */
const taler = (a, b) => Math.abs(a - b) < 0.5 + 1e-6;
const gleich = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
/** Eine Schicht je Stufe, von 0 (ohne den Ausbau) bis zur letzten. `was` läuft im Browser in der gerade gestarteten Schicht. */
const stufen = async (id, was, c = {}) => {
  const e = EIGENES.find((x) => x.id === id), aus = [];
  for (let n = 0; n <= e.max; n++) {
    aus.push(await p.evaluate(([c, id, n, was]) => {
      window.auf({ ...c, up: { ...(c.up ?? {}), ...(n ? { [id]: n } : {}) } });
      window.los();
      return (0, eval)('(' + was + ')')();
    }, [{ mode: e.markt, ...c }, id, n, was.toString()]));
  }
  return aus;
};

try {
  await p.evaluate(() => {
    const roh = { spawn: s.spawn, addOrder: s.addOrder, zuschlaege: s.zuschlaege, bringEmpties: s.bringEmpties, earn: s.earn };
    window.mit = null;
    // Nur mitschreiben: Was geliefert wird, wer an die Pinnwand kommt und was am Verkauf dazukommt.
    s.spawn = function (...a) { window.mit?.ware?.push({ id: a[0].id, kaese: !!a[0].ripens, haelt: a[1], haus: !!a[7], bio: !!a[8] }); if (!window.mit?.stumm) return roh.spawn.apply(this, a); };
    s.addOrder = function (d) {
      window.mit?.zettel?.push({ kind: d.kind, pay: d.pay, zeit: 90 - this.timeLeft, who: d.who, summe: d.counts.reduce((n, [q, k]) => n + k * q.price * (q === this.offer ? window.OFFER : 1), 0) });
      return window.mit?.stumm ? { slot: d.slot, kind: d.kind, box: { x: 200, y: 200 }, needs: [] } : roh.addOrder.call(this, d);
    };
    s.bringEmpties = function (...a) { if (!window.mit?.stumm) return roh.bringEmpties.apply(this, a); };
    s.zuschlaege = function (...a) { if (window.mit) window.mit.zuschlag = a[0]; return roh.zuschlaege.apply(this, a); };
    s.earn = function (n, ...a) { if (window.mit) window.mit.geld = n; return roh.earn.call(this, n, ...a); };
    /** Legt eine Packung fertig ins Fach. */
    window.lege = (q, haelt = 8) => {
      roh.spawn.call(s, q, haelt, 300, 600, 300, 600, 0);
      const it = s.items.at(-1), fach = s.stockOf(q);
      s.tweens.killTweensOf(it);
      s.place(it, fach, fach.items.length, true);
      return it;
    };
    window.leere = (q) => { const fach = s.stockOf(q); for (const it of fach.items) it.destroy(); fach.items = []; s.fachGeaendert(fach); return fach; };
    /** Ein Zettel über n Packungen einer Sorte, gleich bedient. Gibt die Zuschläge am Verkauf zurück. */
    window.verkaufe = (q, n, kind = 'normal') => {
      if (!s.orders.includes(null)) s.closeOrder(s.orders[0], -40);
      const o = roh.addOrder.call(s, { slot: s.orders.indexOf(null), kind, counts: [[q, n]], pay: 100, max: 60, patience: 60, title: 'Probe', face: 'face_1' });
      s.orders[o.slot] = o;
      s.pruefeZettel(o, true);
      window.mit = { ...window.mit, zuschlag: null };
      s.tryServe(o);
      return window.mit.zuschlag;
    };
    /** Spielt mit dem Testspieler, höchstens `bis` Sekunden. */
    window.spiele = (bis) => { window.__botCfg = { on: true, drag: 0.45, zug: 0.45, serve: 0.3, kasse: 0.3, takt: 7, griffSeed: 11 }; s.__cd = 0.5; window.lauf(bis); window.__botCfg = { on: false }; };
    /** Der Anteil einer Kundschaft an allen, die sonst gewöhnlich gekommen wären, über viele Zettel. */
    window.anteil = (kind, n = 4000) => {
      window.mit = { zettel: [], stumm: true };
      for (let i = 0; i < n; i++) { s.orders = s.orders.map(() => null); s.spawnOrder(); }
      const z = window.mit.zettel, da = z.filter((o) => o.kind === kind).length;
      window.mit = null;
      s.orders = s.orders.map(() => null);
      return da / (da + z.filter((o) => o.kind === 'normal').length);
    };
  });
  await p.evaluate((n) => { window.OFFER = n; }, OFFER.pay);
  check(EIGENES_AN === true, 'Eigene Ausbauten sind eingeschaltet');

  // ---------- Hofladen ----------
  let r = await stufen('e_kreide', () => {
    const alle = [], roh = s.tryServe;
    s.tryServe = function (o, ...a) { window.mit = {}; const ja = o.ready, pay = o.pay; roh.call(this, o, ...a); if (ja && window.mit.zuschlag?.ordnung != null) alle.push([pay, window.mit.zuschlag.ordnung]); };
    window.spiele(60);
    delete s.tryServe;
    window.mit = null;
    return alle;
  });
  pruef('e_kreide', r.every((x, n) => x.length >= 4 && x.every(([pay, plus]) => taler(plus, pay * W.e_kreide[n]))), 'Ordentliche Fächer bringen 25, 35 und 45 % dazu', r.map((x) => x.slice(0, 4)));

  r = await stufen('e_hofkueche', () => {
    const st = s.stations[0], q = st.product;
    window.leere(q);
    for (let i = 0; i < 2; i++) { st.vonHand = true; s.cookDone(st); }
    const haelt = s.stockOf(q).items.map((it) => it.life), wert = 2 * q.price * s.pay();
    window.mit = {};
    const z = window.verkaufe(q, 2);
    st.vonHand = true; s.cookDone(st);
    window.mit = {};
    s.bargain(s.stockOf(q).items[0]);
    const korb = window.mit.geld, fk = q.price * s.pay();
    window.mit = null;
    return { wert, plus: z.craft, haelt, korb, fk };
  }, { up: { ...mitGeraeten({}, 'hof'), h_korb: 2 } });
  pruef('e_hofkueche', r.every((x, n) => taler(x.plus, x.wert * (W.e_hofkueche[n] - 1)) && x.haelt.every((h) => h === HOMEMADE_LIFE)), 'Hausgemachtes bringt das Doppelte, dann das 2,5-Fache', r);
  pruef('e_hofkueche', r[1].korb > r[0].korb && Math.abs(r[1].korb / r[0].korb - 2.5 / 2) < 0.12, 'Auch im Schnäppchen-Korb', r.map((x) => x.korb));

  // ---------- Dorfladen ----------
  for (const [stars, ohne] of [[32, 3], [6, 2]]) {
    r = await stufen('e_stammtisch', () => {
      const plan = s.wishes.length;
      window.mit = { zettel: [] };
      window.spiele();
      const da = window.mit.zettel.filter((z) => z.kind === 'wunsch').map((z) => Math.round(z.zeit));
      window.mit = null;
      return { plan, da, offen: s.wishes.filter((w) => w.state === 0).length, zu: !!s.stats.closed };
    }, { stars, up: { h_kasse: 1 } });
    pruef('e_stammtisch', r.every((x, n) => x.plan === ohne + n && x.da.length === ohne + n && !x.offen && !x.zu), `${ohne} Stammgäste, mit dem Stammtisch ${ohne + 1}, und alle kommen vor Feierabend`, r);
  }
  const vier = await p.evaluate(() => {
    window.auf({ mode: 'dorf', up: { e_stammtisch: 1 } }); window.los(); window.bild(3);
    const b = s.wishChip?.getBounds(), w = window.__game.scale.width;
    return { bilder: s.wishChip?.list.filter((o) => o.type === 'Image' && /^face_/.test(o.texture.key)).length, plan: s.wishes.length, drin: !!b && b.x >= 0 && b.right <= w };
  });
  pruef('e_stammtisch', vier.plan === 4 && vier.drin && (vier.bilder === 4 || (fmt === 'land' && vier.bilder === 2)), 'Der Merkzettel im Fenster fasst den vierten Gast', vier);

  r = await stufen('e_treue', () => {
    const sv = window.__save(), out = {};
    for (const herzen of [0, 5]) {
      for (const x of s.wishes) sv.friends[x.who] = herzen;
      out[herzen] = s.wishes.map((x) => {
        window.mit = { zettel: [], stumm: true };
        s.orders = s.orders.map(() => null);
        s.spawnWish(x);
        const z = window.mit.zettel[0];
        return [z.pay, z.summe * s.pay() * s.ereignisGeld()];
      });
    }
    window.mit = null;
    return out;
  });
  // Der Grundfaktor je Gast (eilig oder nicht) steht im Preis ohne Herzen.
  const faktor = ([pay, basis]) => [WISH.pay, WISH.quickPay].find((f) => taler(pay, basis * f));
  pruef('e_treue', r.every((x, n) => x[0].every((z) => faktor(z)) && x[5].every(([pay, basis], i) => taler(pay, basis * faktor(x[0][i]) * (1 + 5 * W.e_treue[n])))), 'Fünf Herzen bringen 50, 75 und 100 % dazu', r);

  // ---------- Supermarkt ----------
  const nahe = (r, id, breite = 0.03) => r.every((x, n) => Math.abs(x - W[id][n]) < breite);
  r = await stufen('e_schnell', () => { for (const q of s.products) window.lege(q); return window.anteil('schnell'); });
  pruef('e_schnell', nahe(r, 'e_schnell'), 'Der Anteil der Schnellkasse steigt von 18 auf 26 und 34 %', r);

  r = await stufen('e_miete', () => { s.timeLeft = 0.05; window.schritt(5); return s.stats.rent; });
  pruef('e_miete', r[0] > 0 && r.every((x, n) => Math.abs(x - r[0] * (1 - W.e_miete[n])) <= 5), 'Die Miete am Abend sinkt um 15 und 30 %', r);

  for (const seed of [210021, 77, 4242]) {
    r = await stufen('e_test', () => {
      window.mit = { zettel: [] };
      window.spiele();
      const da = window.mit.zettel.filter((z) => z.kind === 'test').map((z) => z.zeit);
      window.mit = null;
      return da;
    }, { seed, up: { h_kasse: 1 } });
    const platz = DAY_SECONDS - r[1][0] >= TEST_ZWEITER.rest;
    pruef('e_test', r[0].length === 1 && r[1].length === (platz ? 2 : 1) && (!platz || (r[1][1] - r[1][0] > TEST_ZWEITER.nach - 0.1 && r[1][1] - r[1][0] < TEST_ZWEITER.nach + 8)), 'Zwei Testkäufer statt einem, der zweite 20 Sekunden später', r);
  }

  // ---------- Biomarkt ----------
  const lieferung = () => {
    window.auf(window.letzte); // dieselbe Schicht noch einmal, diesmal von der ersten Lieferung an mitgeschrieben
    window.mit = { ware: [] };
    window.los();
    window.lauf(window.letzte.sek ?? 12);
    const w = window.mit.ware;
    window.mit = null;
    return w;
  };
  await p.evaluate(() => { const roh = window.auf; window.auf = (c) => { window.letzte = c; return roh(c); }; });
  const mehr = (r, n) => r[n].map((x, i) => x.haelt - r[0][i].haelt);
  const gleicheWare = (r) => r.every((x) => x.length >= 4 && x.map((y) => y.id + y.bio).join() === r[0].map((y) => y.id + y.bio).join());
  r = await stufen('e_frisch', lieferung);
  pruef('e_frisch', gleicheWare(r) && r[0].some((x) => x.bio) && r[0].some((x) => !x.bio) && [1, 2].every((n) => mehr(r, n).every((d, i) => d === (r[0][i].bio ? W.e_frisch[n] : 0))), 'Bio-Ware hält 1 und 2 Stunden länger, andere Ware nicht', r.map((x) => x.slice(0, 5)));

  r = await stufen('e_biohof', () => {
    let bio = 0, alle = 0;
    for (let i = 0; i < 400; i++) {
      s.orders = s.orders.map(() => null);
      for (const q of s.products) window.leere(q);
      window.mit = { ware: [], stumm: true };
      s.deliver();
      alle += window.mit.ware.length;
      bio += window.mit.ware.filter((x) => x.bio).length;
    }
    window.mit = null;
    return bio / alle;
  });
  pruef('e_biohof', nahe(r, 'e_biohof'), 'Der Anteil der Bio-Ware an der Lieferung steigt von 35 auf 45 und 55 %', r);

  r = await stufen('e_siegel', () => { s.stats.bioSour = 0; s.timeLeft = 0.05; window.schritt(5); return { an: s.sealOn, praemie: s.stats.seal, miete: s.stats.rent }; });
  pruef('e_siegel', r.every((x, n) => x.an && x.miete === r[0].miete && Math.abs(x.praemie - x.miete * W.e_siegel[n]) <= 1), 'Das Bio-Siegel bringt 40 und dann 80 % der Miete', r);

  // ---------- Großmarkt ----------
  r = await stufen('e_folie', () => {
    window.schritt(40);
    const it = s.items.find((x) => x.pack && x.st === 'pile' && !x.sour), lose = s.items.find((x) => !x.pack && x.st === 'pile' && !x.sour && s.cold(x.product) === s.cold(it.product));
    const vor = it.warm, l = lose?.warm ?? 0;
    window.schritt(10);
    return { palette: it.warm - vor, lose: lose ? lose.warm - l : null, kalt: s.cold(it.product) };
  });
  pruef('e_folie', r.every((x, n) => Math.abs(x.palette / (r[0].palette / GROSS.slow) - W.e_folie[n]) < 1e-6), 'Eingeschweißt altert Ware halb so schnell, dann ein Viertel so schnell', r);

  r = await stufen('e_cafe', () => s.cafes.map((c) => {
    window.mit = { zettel: [], stumm: true };
    s.orders = s.orders.map(() => null);
    s.spawnCafe(c);
    const z = window.mit.zettel[0];
    window.mit = null;
    return [z.pay, z.summe * s.pay() * s.ereignisGeld()];
  }));
  pruef('e_cafe', r.every((x, n) => x.length === 2 && x.every(([pay, basis]) => taler(pay, basis * W.e_cafe[n]))), 'Cafés zahlen das Doppelte, das 2,5-Fache und das Dreifache', r);

  r = await stufen('e_grosskunde', () => {
    window.mit = { zettel: [], stumm: true };
    for (let i = 0; i < 200; i++) { s.orders = s.orders.map(() => null); s.spawnOrder(); }
    const z = window.mit.zettel, f = s.pay() * s.ereignisGeld();
    window.mit = null;
    return { gross: z.filter((o) => o.kind === 'gross').map((o) => [o.pay, o.summe * f]), normal: z.filter((o) => o.kind === 'normal').map((o) => [o.pay, o.summe * f]) };
  });
  pruef('e_grosskunde', r.every((x, n) => x.gross.length > 20 && x.gross.every(([pay, b]) => taler(pay, b * [1.5, 1.75][n])) && x.normal.every(([pay, b]) => taler(pay, b))), 'Großkunden zahlen das 1,5-Fache, dann das 1,75-Fache, alle anderen wie vorher', r.map((x) => [x.gross.slice(0, 3), x.normal.slice(0, 2)]));

  // ---------- Feinkost ----------
  r = await stufen('e_kaeseglocke', lieferung);
  pruef('e_kaeseglocke', gleicheWare(r) && r[0].some((x) => x.kaese) && mehr(r, 1).every((d, i) => d === (r[0][i].kaese ? 2 : 0)), 'Gelieferter Käse hält 2 Stunden länger, andere Ware nicht', r.map((x) => x.slice(0, 5)));
  const kueche = { m_reifekeller: 1, m_brieform: 1, m_ruehrer: 1 };
  r = await stufen('e_kaeseglocke', () => s.stations.map((st) => {
    window.leere(st.product);
    st.vonHand = true; s.cookDone(st);
    const imFach = s.stockOf(st.product).items[0].life;
    window.mit = { ware: [] };
    st.vonHand = false; s.cookDone(st);
    const zone = window.mit.ware[0].haelt;
    window.mit = null;
    return [!!st.product.ripens, imFach, zone];
  }), { up: kueche });
  pruef('e_kaeseglocke', r.every((x, n) => x.length === 3 && x.some(([k]) => k) && x.some(([k]) => !k) && x.every(([k, a, b]) => a === HOMEMADE_LIFE + (k && n ? 2 : 0) && a === b)), 'Käse aus der eigenen Küche auch', r);

  r = await stufen('e_reife', () => {
    const q = s.products.find((x) => x.ripens), plus = [], nimmt = [];
    for (let std = 0; std <= 5; std++) {
      window.leere(q);
      const it = window.lege(q, 20);
      for (let i = 0; i < std; i++) s.ageShelves();
      nimmt.push(s.passend({ kind: 'kenner' }, [it]));
      plus.push(Math.round(100 * window.verkaufe(q, 1).ripe / (q.price * s.pay())));
    }
    window.mit = null;
    return { plus, nimmt };
  });
  pruef('e_reife', gleich(r[0].nimmt, [0, 0, 0, 0, 1, 1]) && gleich(r[1].nimmt, [0, 0, 1, 1, 1, 1]), 'Feinschmecker nehmen Käse nach 2 statt nach 4 Stunden', r);
  pruef('e_reife', [0, 0, 1, 1, 2, 2].every((x, i) => Math.abs(r[0].plus[i] - 10 * x) <= 2) && [0, 1, 2, 3, 4, 5].every((x, i) => Math.abs(r[1].plus[i] - 10 * x) <= 2), 'Der Aufschlag steigt jede Stunde statt alle zwei, bis 50 %', r);

  r = await stufen('e_kenner', () => {
    for (const q of s.products.filter((x) => x.ripens)) { window.leere(q); for (let i = 0; i < 2; i++) window.lege(q, 20).ripe = 6; }
    return window.anteil('kenner');
  });
  pruef('e_kenner', nahe(r, 'e_kenner'), 'Der Anteil der Feinschmecker steigt von 30 auf 45 und 60 %', r);

  // ---------- Bahnhof ----------
  // Nur die erste Lieferung: Schon in der zweiten Stunde liegt mit der Thermobox anderes im Laden, und der Wagen bringt anderes.
  r = await stufen('e_thermo', lieferung, { sek: 4 });
  pruef('e_thermo', gleicheWare(r) && [1, 2].every((n) => mehr(r, n).every((d) => d === n)), 'Alles Gelieferte hält 1 und 2 Stunden länger', r.map((x) => x.map((y) => y.id + y.haelt).join(' ')));
  r = await stufen('e_thermo', () => { const st = s.stations[0]; window.leere(st.product); st.vonHand = true; s.cookDone(st); return s.stockOf(st.product).items[0].life; }, { up: { m_siebtraeger: 1 } });
  pruef('e_thermo', r.every((x) => x === HOMEMADE_LIFE), 'Hausgemachtes nicht', r);

  r = await stufen('e_stehtisch', () => {
    const out = { normal: [], ice: [] };
    for (const t of s.trains) for (let i = 0; i < 12; i++) {
      window.mit = { zettel: [], stumm: true };
      s.orders = s.orders.map(() => null);
      s.spawnPendler(t);
      out[t.ice ? 'ice' : 'normal'].push([window.mit.zettel[0].pay, window.mit.zettel[0].summe * s.pay() * s.ereignisGeld()]);
    }
    window.mit = null;
    return out;
  });
  pruef('e_stehtisch', r.every((x, n) => x.normal.length && x.ice.length && x.normal.every(([a, b]) => taler(a, b * W.e_stehtisch[n])) && x.ice.every(([a, b]) => taler(a, b * BAHN.icePay))), 'Pendler zahlen das 1,5-, 1,65- und 1,8-Fache, der Express bleibt beim Doppelten', r.map((x) => [x.normal[0], x.ice[0]]));

  r = await stufen('e_stempel', () => {
    const t = s.trains[0];
    Object.assign(t, { n: 3, served: 2, missed: 0, pay: 700 });
    s.waveOver({ who: 'zug0', pay: 100, box: { x: 200, y: 200 } }, true);
    return s.stats.trainBonus;
  });
  pruef('e_stempel', gleich(r, W.e_stempel.map((x) => Math.round(800 * x))), 'Alle erwischt: die Hälfte, dann das Ganze obendrauf', r);

  // ---------- Drehen ----------
  const dreh = await p.evaluate(() => {
    const wende = () => { s.scene.restart({ resume: s.snapshot() }); window.schritt(4); };
    const out = {};
    window.auf({ mode: 'markt', up: { e_test: 1 } }); window.los();
    out.vorher = s.testNoch;
    s.testIn = 0.01; window.schritt(2);
    out.nachErstem = [s.testNoch, s.testIn > 15 && s.testIn < 21];
    wende();
    out.gedreht = [s.testNoch, s.testIn > 15 && s.testIn < 21];
    window.auf({ mode: 'gross', up: { e_folie: 1 } }); window.los(); window.schritt(20);
    wende();
    out.folie = s.folie;
    window.auf({ mode: 'gross' }); window.los();
    out.ohne = s.folie;
    return out;
  });
  check(dreh.vorher === 1 && dreh.nachErstem.join() === '0,true' && dreh.gedreht.join() === '0,true' && dreh.folie === W.e_folie[1] && dreh.ohne === GROSS.slow, 'Nach dem Drehen kommt kein dritter Testkäufer, die Folie bleibt', dreh);

  const fehlt = EIGENES.map((e) => e.id).filter((id) => !gezeigt.has(id));
  check(!fehlt.length && gezeigt.size === 19, 'Alle 19 Wirkungen sind geprüft', fehlt);
  check(!fehler.length, 'Keine Fehler auf der Seite', fehler);
} catch (e) {
  check(false, 'Ablauf: ' + e.message, e.stack?.slice(0, 600));
}
await browser.close();
ende();
