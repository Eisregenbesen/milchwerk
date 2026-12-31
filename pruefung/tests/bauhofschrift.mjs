// Im Bauhof wird keine Schrift abgeschnitten (seit 0.99.54). Zu lange Texte enden sonst mit „…“, und das sieht lesbar.mjs nicht.
// 1. Jedes Haus als Bauplan, zu dritt und zu viert, jedes Teil als Ziel in allen sechs Schritten der Zeile darunter
//    (liefern, verbinden, holen, Handel, Markt, volles Brett). Dazu der nächste Schritt oben für jedes Viertel.
// 2. Die Zeile, wenn dem Milchwerk nur noch Taler fehlen (mit und ohne Kassen, jede Etappe), wenn die Feier wartet und während der Übergabe.
// 3. Der Wunschzettel links neben dem Stand der Stadt mit allem, was man sich merken kann.
// 4. Alle Orte des Bauhofs aus _orte.mjs: Listen, Handel, Helfer, Feier.
// Dazu: Schrift groß genug, kein Text der Zeile liegt unter ihren Knöpfen oder ragt aus ihr heraus, und der Stand der Stadt liegt nicht
// auf dem Hinweis darunter.
//   node tests/bauhofschrift.mjs <port|gross|kurz|land> <de|en|es|ru|alle>   Endet mit „ALLES OK“.
import { FORMEN, ORTE, gewaehlt, oeffne, werte } from './_orte.mjs';

const { form, sprachen } = werte();
const NOETIG = FORMEN[form].hoch ? 20.3 : 16;
const h = await oeffne(form);
const kaputt = [];
const pruefe = (gut, was, mehr = '') => { console.log(gut ? 'ok    ' : 'FEHLER', was, gut ? '' : JSON.stringify(mehr)); if (!gut) kaputt.push(was); };

for (const lang of sprachen) {
  await h.starte('feinkost', lang);
  h.ort(`Bauhof ${lang}`);
  await h.g(() => { __save().stadt = 900000; __mess.nach('Bauhof', { quiet: true, back: 'Map' }); });
  await h.bis(() => __mess.szene()?.scene.key === 'Bauhof', null, 'der Bauhof');
  await h.g((noetig) => {
    window.__gefunden = new Map();
    /** Misst, was gerade zu sehen ist. `wo` nennt den Zustand, derselbe Text zählt einmal. */
    window.__pruef = (wo) => {
      const s = __mess.szene();
      const fund = (art, text) => { const k = art + ': ' + text; if (!__gefunden.has(k)) __gefunden.set(k, wo); };
      for (const t of __mess.texte()) {
        if (t.text.includes('…')) fund('abgeschnitten', t.text);
        if (t.punkte < noetig) fund('zu klein ' + t.punkte, t.text);
      }
      const L = s.L.schritt;
      const teile = s.weg.filter((o) => o.scene && o.visible).map((o) => ({ o, r: __mess.mass(o) })).filter((x) => x.r);
      const zeile = teile.filter((x) => x.o.type === 'Text' && Math.abs(x.r.y + x.r.h / 2 - L.y - L.h / 2) < L.h / 2 && x.r.x + x.r.w / 2 > L.x);
      const knoepfe = teile.filter((x) => x.o.type === 'Container' && x.o.name);
      for (const { o, r } of zeile) {
        if (r.y < L.y - 1 || r.y + r.h > L.y + L.h + 1) fund('ragt aus der Zeile', o.text);
        for (const k of knoepfe) if (r.x < k.r.x + k.r.w - 1 && r.x + r.w > k.r.x + 1) fund('unter dem Knopf ' + k.o.name, o.text);
      }
      const stand = [s.status1, s.status2, s.hint].filter((o) => o.visible).map((o) => ({ o, r: __mess.mass(o) })).filter((x) => x.r).sort((a, b) => a.r.y - b.r.y);
      for (let i = 1; i < stand.length; i++) if (stand[i].r.y < stand[i - 1].r.y + stand[i - 1].r.h - 3) fund('liegt auf der Zeile darüber', stand[i].o.text);
      return zeile.length;
    };
  }, NOETIG);

  const n = await h.g(() => {
    const s = __mess.szene(), sv = __save(), c = sv.city, src = s.src;
    const leer = c.board.map(() => null);
    const haeuser = ['markt', 'wohnen', 'betrieb', 'versorgung', 'wahrzeichen'].flatMap((t) => s.plansOf(t)).filter((d, i, a) => a.indexOf(d) === i && d.parts?.length);
    const zeige = (wo) => { s.wegSig = ''; s.refresh(); return __pruef(wo); };
    const done = src.done;
    const ct0 = __funde.ct;
    let zahl = 0;
    for (const zu of [3, 4]) for (let i = 0; i < haeuser.length; i += zu) {
      c.plans = haeuser.slice(i, i + zu).map((d) => d.id);
      // Mit und ohne Taler, leer und fertig: So kommt jeder Knopf der Karte einmal vor.
      for (const [taler, fertig] of [[900000, 0], [0, 0], [900000, 1]]) {
        sv.stadt = taler;
        for (const id of c.plans) c.progress[id] = haeuser.find((d) => d.id === id).parts.map((q) => q.n * fertig);
        c.board = leer.slice();
        zeige(`Karten ${c.plans} ${taler} ${fertig}`);
        zahl++;
      }
    }
    sv.stadt = 900000;
    for (const d of haeuser) {
      c.plans = [d.id];
      c.progress[d.id] = d.parts.map(() => 0);
      d.parts.forEach((p, teil) => {
        for (const art of ['liefern', 'verbinden', 'holen', 'handel', 'markt', 'voll']) {
          c.board = leer.slice();
          if (art === 'liefern') c.board[7] = { chain: p.chain, tier: p.tier };
          if (art === 'verbinden') { if (p.tier < 2) continue; for (const k of [7, 8, 24, 35]) c.board[k] = { chain: p.chain, tier: p.tier - 1 }; } // vier, falls ein anderes Teil auch welche braucht
          if (art === 'voll') c.board = leer.map((_, k) => ({ chain: p.chain === 'holz' ? 'ziegel' : 'holz', tier: 1 + (k % 2) * 3 }));
          c.ramp[p.chain] = art === 'holen' ? 5 : 0;
          src.done = () => art !== 'markt';
          s.ziel = { id: d.id, teil };
          const zeilen = zeige(`${d.id} Teil ${teil} ${art}`);
          if (zeilen !== 2 || !s.weg.some((o) => o.name === 'hof:' + art)) __gefunden.set(`Schritt ${art} fehlt: ${d.id} ${teil}`, String(zeilen));
          zahl++;
        }
      });
    }
    src.done = done;
    // Der nächste Schritt für jedes Viertel, solange noch alles fehlt, auch neben dem Zettel „Merken“.
    for (const zettel of ['', 'plan:hochhaus']) {
      sv.extra.wunschStadt = zettel;
      for (let q = 0; q < c.goals.length; q++) {
        const ziele = c.goals, gebaut = c.built;
        c.goals = ziele.map((_, i) => i < q); c.built = {}; c.plans = []; c.board = leer.slice();
        zeige(`Ziel ${q} ${zettel}`);
        s.zeigeHinweis(ct0('Zieh zwei gleiche Kisten aufeinander. Liegt eine dritte gleiche direkt daneben, entstehen zwei statt einer.'));
        __pruef('langer Hinweis');
        zahl++;
        c.goals = ziele; c.built = gebaut;
      }
    }
    sv.extra.wunschStadt = '';
    s.refresh();
    return zahl;
  });
  let funde = await h.g(() => [...__gefunden].map(([k, wo]) => `${k} (${wo})`));
  pruefe(!funde.length && n > 200, `Baupläne und Schritte ${lang}: ${n} Zustände, nichts abgeschnitten`, funde.slice(0, 12));
  await h.foto(`${form}_${lang}_schritt`);

  // Dem Milchwerk fehlen nur noch Taler.
  const werk = await h.g(() => {
    __gefunden.clear();
    const s = __mess.szene(), sv = __save(), c = sv.city;
    const d = ['markt', 'wohnen', 'betrieb', 'versorgung', 'wahrzeichen'].flatMap((t) => s.plansOf(t)).find((x) => x.id === 'milchwerk');
    c.goals = c.goals.map(() => true);
    c.board = c.board.map(() => null);
    c.plans = ['milchwerk'];
    c.progress.milchwerk = d.parts.map((q) => q.n);
    sv.stadt = 113;
    const da = [];
    // Der Markt, in dem man zuletzt war, liegt nicht bei den anderen, sondern oben im Stand.
    const tills = [sv, ...Object.values(sv.shops)];
    for (const voll of [true, false]) for (const bau of [0, 1, 2]) {
      c.werkBau = bau;
      for (const l of tills) l.tillAt = Date.now() - (voll ? 3600000 : 0);
      s.wegSig = ''; s.refresh();
      __pruef(`Milchwerk Etappe ${bau}, Kassen ${voll}`);
      da.push(!!s.children.getByName('werk:rest') && !!s.children.getByName('werk:kassen') === voll);
    }
    return da;
  });
  funde = await h.g(() => [...__gefunden].map(([k, wo]) => `${k} (${wo})`));
  pruefe(werk.every(Boolean) && !funde.length, `Milchwerk, nur Taler fehlen ${lang}: nichts abgeschnitten`, { werk, funde });
  await h.g(() => { const s = __mess.szene(), sv = __save(); sv.city.werkBau = 1; for (const l of Object.values(sv.shops)) l.tillAt = Date.now() - 3600000; s.wegSig = ''; s.refresh(); __mess.schritt(2); });
  await h.foto(`${form}_${lang}_werk`);

  // Das Fest am Milchwerk wartet, und Jackis Holzreihe während der Übergabe.
  const rest = await h.g(() => {
    __gefunden.clear();
    const s = __mess.szene(), sv = __save(), c = sv.city;
    c.plans = []; c.built.milchwerk = 1; const fest = c.fest; c.fest = false;
    s.wegSig = ''; s.refresh(); __pruef('Fest wartet');
    const da = [!!s.children.getByName('werk:feier')];
    c.built.milchwerk = 0; c.fest = fest;
    sv.story.handover = 4;
    s.wegSig = ''; s.refresh(); __pruef('Übergabe');
    da.push(s.lernStreifen === true);
    __mess.schritt(1);
    return da;
  });
  funde = await h.g(() => [...__gefunden].map(([k, wo]) => `${k} (${wo})`));
  pruefe(rest.every(Boolean) && !funde.length, `Fest und Übergabe ${lang}: nichts abgeschnitten`, { rest, funde });
  await h.foto(`${form}_${lang}_holzreihe`);
  await h.g(() => { __save().story.handover = 99; });

  // Der Wunschzettel: Alles, was man sich für die Stadt merken kann, steht ganz und groß genug darauf (seit 0.99.54).
  const zettel = await h.g((noetig) => {
    const s = __mess.szene(), sv = __save(), c = sv.city, b = s.wunsch.balken, haus = c.town.placed[0], war = { ...haus }, bad = [];
    let n = 0;
    c.built.milchwerk = 1; c.werkLevel = 7; sv.stadt = 1;
    const probe = (key, wie = '') => {
      sv.extra.wunschStadt = key;
      s.wunsch.zeige(sv.stadt);
      if (!b.visible) return;
      n++;
      const t = b.text, z = b.zahl, q = __mess.mass(t), r = __mess.mass(z), k = __mess.mass(b);
      const gross = (o) => parseFloat(o.style.fontSize) * o.scaleY;
      if (/…/.test(t.text) || t.scaleX < 0.8 || gross(t) < noetig || gross(z) < noetig || q.x + q.w > k.x + k.w - 4 || r.y + r.h > k.y + k.h + 2 || r.x < q.x) bad.push([key + wie, t.text, Math.round(t.scaleX * 100), gross(t), gross(z)]);
    };
    for (const d of __city.BUILDINGS) { const da = c.built[d.id]; delete c.built[d.id]; if (d.id !== 'milchwerk') probe('plan:' + d.id); if (da !== undefined) c.built[d.id] = da; }
    for (const d of __city.BUILDINGS) { Object.assign(haus, { id: d.id, level: 3 }); probe('haus:' + haus.uid, ' ' + d.id); }
    Object.assign(haus, war);
    for (let q = 0; q < 7; q++) for (const art of ['grund', 'glanz', 'seil']) probe(`${art}:${q}`);
    for (const x of __city.WORKS) probe('work:' + x.id);
    for (const x of __city.CREW) probe('crew:' + x.id);
    for (const x of __city.YARD) probe('yard:' + x.id);
    for (const k of ['werk', 'fest', 'anbau']) probe(k);
    delete c.built.milchwerk;
    probe('fest');
    for (const e of [0, 1, 2]) { c.werkBau = e; c.goals = c.goals.map(() => true); probe('plan:milchwerk', ' ' + e); }
    sv.extra.wunschStadt = '';
    s.wunsch.zeige(sv.stadt);
    return { n, bad };
  }, NOETIG);
  pruefe(zettel.n > 60 && !zettel.bad.length, `Wunschzettel ${lang}: ${zettel.n} Wünsche, jeder Name steht ganz da, keine Schrift unter ${NOETIG}`, zettel.bad.slice(0, 12));

  // Alle Tafeln.
  const ab = [];
  for (const o of gewaehlt(ORTE, ['bauhof'])) {
    h.ort(`${o.id} ${lang}`);
    await o.auf(h);
    await h.ruhe();
    for await (const k of h.ansichten(o)) for (const t of await h.schriften()) if (t.text.includes('…')) ab.push(`${o.id} ${k}: ${t.text}`);
  }
  pruefe(!ab.length, `Listen, Handel, Helfer und Feier ${lang}: nichts abgeschnitten`, [...new Set(ab)]);
}
await h.zu();
pruefe(!h.fehler.length, 'Keine Fehler im Spiel', h.fehler);
console.log('errors ' + JSON.stringify([...new Set(h.fehler)]));
console.log(kaputt.length ? `${kaputt.length} Fehler` : 'ALLES OK');
process.exit(kaputt.length ? 1 : 0);
