// Die Feier nach dem Bauen im Bauhof (seit 0.99.54), `fertigFeier` in BauhofScene.ts:
// 1. Bauen: Titel, echtes Haus, beide Knöpfe. Bezahlt und gezählt wird genau einmal. In der ersten halben Sekunde zählt kein Tipp.
// 2. „Im Bauhof bleiben“ und die Zurück-Taste schließen nur. „Jetzt aufstellen“ geht auf die Karte: Dort liegt das Haus in der Hand,
//    und ein freies Feld ist im Bild. Auch nach dem Drehen. Ein Tipp stellt es auf. Passt es nirgends, steht der Hinweis da.
//    Die Karte öffnet dabei kein fremdes Blatt und sagt neue Tiere danach an wie bei jedem Besuch. War es die letzte Aufgabe des
//    Viertels, feiert die Karte zuerst das Viertelfest, dann liegt das Haus in der Hand. Ein offenes Blatt geht ebenso vor.
// 3. Ein Markt führt ohne Ziel zur Karte. Während der Übergabe gibt es nur „Weiter“. Das Milchwerk behält seine eigenen Schilder.
// 4. „Weniger Bewegung“: kein Konfetti, das Haus steht sofort groß da.
// 5. Drehen mitten in der Feier: Sie steht gleich wieder da, einmal angemeldet, ohne zweites Bezahlen.
// 6. Fehlt das Kartenpaket, steht das Zeichen der Art da, und in der Liste auch.
// 7. Das Handy verliert die Grafik (App im Hintergrund, wenig Speicher), während die Liste oder die Feier offen ist: Das Spiel zeichnet
//    weiter, und die Häuser kommen zurück. Dieser Teil läuft mit WebGL, Canvas kann keine Grafik verlieren.
// Die Uhr des Spiels steht und wird von Hand weitergerückt (siehe _orte.mjs).
//   node tests/fertigfeier.mjs <port|gross|kurz|land> <de|en|es|ru|alle>   Endet mit „ALLES OK“.
import { FORMEN, oeffne, werte } from './_orte.mjs';

const { form, sprachen } = werte();
let h = await oeffne(form);
const kaputt = [];
const pruefe = (gut, was, mehr = '') => { console.log(gut ? 'ok    ' : 'FEHLER', was, gut ? '' : JSON.stringify(mehr)); if (!gut) kaputt.push(was); };

/** Stellt den Bauhof hin, legt `id` mit allen Teilen aus und baut. `ziel` ist das Viertel, dem genau dieses Haus noch fehlt. */
async function baue(id, { calm = false, hand = 99, back = 'Map', ziel = -1 } = {}) {
  await h.g(([calm, back]) => { __save().calm = calm; __save().story.handover = 99; __mess.nach('Bauhof', { quiet: true, back }); }, [calm, back]);
  await h.bis(() => __mess.szene()?.scene.key === 'Bauhof', null, 'der Bauhof');
  return h.g(([id, hand, ziel]) => {
    const s = __mess.szene(), sv = __save(), c = sv.city;
    const d = ['markt', 'wohnen', 'betrieb', 'versorgung', 'wahrzeichen'].flatMap((t) => s.plansOf(t)).find((x) => x.id === id);
    sv.stadt = 900000;
    c.goals = c.goals.map((_, i) => i !== ziel);
    if ((c.built[id] ?? 0) >= d.max) c.built[id] = d.max - 1;
    c.plans = [id];
    c.progress[id] = d.parts.map((q) => q.n);
    sv.story.handover = hand;
    s.refresh();
    const vor = c.built[id] ?? 0;
    __mess.finde('hof:bauen:' + id).emit('pointerdown', __game.input.activePointer);
    return { vor, nach: c.built[id] ?? 0, gezahlt: 900000 - sv.stadt, preis: d.taler };
  }, [id, hand, ziel]);
}
/** Was gerade zu sehen ist. */
const lage = () => h.g(() => {
  const s = __mess.szene();
  const alle = __mess.alles();
  const haus = alle.filter((o) => o.type === 'Image' && /^haus_.*_v$/.test(o.texture.key));
  return {
    szene: s.scene.key,
    knoepfe: ['feier:los', 'feier:bleiben', 'feier:weiter'].filter((n) => alle.some((o) => o.name === n)),
    schrift: __mess.texte().map((t) => t.text),
    haus: haus.map((o) => ({ b: o.displayWidth, h: o.displayHeight })),
    zeichen: alle.some((o) => o.type === 'Image' && /^bh_kind_/.test(o.texture.key) && o.parentContainer?.depth >= 6000),
    schnipsel: alle.filter((o) => o.type === 'ParticleEmitter').length,
    liste: s.listObjs?.length ?? 0,
    offen: __tafel.offen(),
    blatt: s.card?.id ?? null,
  };
});
const tipp = (name) => h.g((name) => { const o = __mess.finde(name); o?.emit('pointerdown', __game.input.activePointer); return !!o; }, name);
/** Dreht das Gerät und wartet, bis das Spiel im neuen Format das Bild füllt. */
async function drehe(b, hoch) {
  await h.p.setViewportSize({ width: b, height: hoch });
  await h.bis(([b, hoch]) => {
    const r = __game.canvas.getBoundingClientRect(), s = __mess.szene();
    return (r.width < r.height) === (b < hoch) && Math.max(r.width / b, r.height / hoch) > 0.95 && s?.scene.key === 'Bauhof' && s.sys.isActive() && s.L.list.w < r.width / __mess.groesse().k;
  }, [b, hoch], 'gedreht');
  await h.g(() => __mess.schritt(3));
}
const weiter = (n) => h.g((n) => __mess.schritt(n), n);
/** Was auf der Karte in der Hand liegt, und ob das erste freie Feld dafür im Bild ist. */
const hand = () => h.g(() => {
  const s = __mess.szene(), b = s.probeBuild();
  const at = b.free && s.toScreen((b.free.c + 0.5) * 96, (b.free.r + 0.5) * 96);
  return { bauen: b.building, art: b.pick?.kind ?? null, id: b.id, frei: b.free, at, blatt: s.card?.id ?? null, fest: !!s.festBox, warten: s.platz, stock: b.stock, placed: b.placed, B: __game.scale.width, H: __game.scale.height,
    schrift: __mess.texte().map((t) => t.text.replace(/\n/g, ' ')) };
});
/** Wartet, bis das Haus in der Hand liegt und die Karte steht. */
async function inDerHand(id, was) {
  const da = await h.bis(() => __mess.szene().building && !__mess.szene().fly, null, was).then(() => true, () => false);
  const x = await hand();
  pruefe(da && x.art === 'stock' && x.id === id && x.blatt === null && x.warten === null, was, x);
  pruefe(!!x.frei && x.at.x > 0 && x.at.x < x.B && x.at.y > 0 && x.at.y < x.H, `${was}: Ein freies Feld ist im Bild`, x);
  return x;
}
/** Dreht das Gerät auf der Karte. */
async function dreheKarte(b, hoch) {
  await h.p.setViewportSize({ width: b, height: hoch });
  await h.bis(([b, hoch]) => { const r = __game.canvas.getBoundingClientRect(), s = __mess.szene(); return (r.width < r.height) === (b < hoch) && Math.max(r.width / b, r.height / hoch) > 0.95 && s?.scene.key === 'Map' && s.tags?.length > 0 && Math.abs(s.zFitNow() - s.zFit) < 1e-6; }, [b, hoch], 'Karte gedreht');
}
const helfer = () => h.g(() => { __mess.finde = (name) => __mess.alles().find((o) => o.name === name); });

for (const lang of sprachen) {
  await h.starte('feinkost', lang);
  await helfer();
  h.ort(`Bauen ${lang}`);
  await h.g(() => { __save().funde.waren = [...__funde.ALLE_IDS]; });
  const b1 = await baue('hochhaus');
  pruefe(b1.nach === b1.vor + 1 && b1.gezahlt === b1.preis, 'Bauen zählt und kostet genau einmal', b1);
  let l = await lage();
  pruefe(l.knoepfe.join() === 'feier:los,feier:bleiben' && l.offen === 1 && l.liste > 3, 'Die Feier steht da, mit beiden Knöpfen und angemeldet', l);
  pruefe(l.schnipsel > 0, 'Konfetti fliegt');
  await weiter(2);
  await tipp('feier:bleiben');
  await tipp('feier:los');
  await weiter(2);
  l = await lage();
  pruefe(l.szene === 'Bauhof' && l.knoepfe.length === 2, 'In der ersten halben Sekunde zählt kein Tipp', l);
  await h.luft();
  await weiter(20);
  l = await lage();
  pruefe(l.haus.length === 1 && Math.max(l.haus[0].b, l.haus[0].h) >= (FORMEN[form].hoch ? 200 : 180) && !l.zeichen, 'Das echte Haus steht groß da', l.haus);
  await h.foto(`${form}_${lang}_feier_haus`);

  // Drehen mitten in der Feier
  h.ort(`Drehen ${lang}`);
  if (form !== 'gross') {
    const f = FORMEN[form];
    const geld = await h.g(() => [__save().stadt, __save().city.built.hochhaus]);
    await drehe(f.h, f.w);
    await h.luft();
    await weiter(3);
    l = await lage();
    pruefe(l.knoepfe.join() === 'feier:los,feier:bleiben' && l.offen === 1 && l.haus.length === 1 && l.schnipsel === 0, 'Nach dem Drehen steht die Feier gleich wieder da, ohne Konfetti', l);
    pruefe(JSON.stringify(geld) === JSON.stringify(await h.g(() => [__save().stadt, __save().city.built.hochhaus])), 'Das Drehen kostet nichts und baut nichts');
    await h.foto(`${form}_${lang}_feier_gedreht`);
    await drehe(f.w, f.h);
    await weiter(15);
  }
  await tipp('feier:bleiben');
  await weiter(2);
  l = await lage();
  pruefe(l.szene === 'Bauhof' && !l.knoepfe.length && !l.liste && !l.offen, '„Im Bauhof bleiben“ schließt nur', l);

  h.ort(`Zurück-Taste ${lang}`);
  await baue('bauernhaus');
  await weiter(15);
  const taste = await h.g(() => __zurueck());
  await weiter(2);
  l = await lage();
  pruefe(taste === true && l.szene === 'Bauhof' && !l.knoepfe.length && !l.liste && !l.offen, 'Die Zurück-Taste schließt nur die Feier', l);
  await drehe(FORMEN[form].h, FORMEN[form].w);
  l = await lage();
  pruefe(!l.knoepfe.length && !l.offen, 'Nach dem Schließen bringt Drehen sie nicht zurück', l);
  await drehe(FORMEN[form].w, FORMEN[form].h);

  h.ort(`Weniger Bewegung ${lang}`);
  await baue('schule', { calm: true });
  l = await lage();
  pruefe(l.knoepfe.length === 2 && l.schnipsel === 0, 'Weniger Bewegung: kein Konfetti', l);
  const gross = await h.g(() => { const stand = () => __mess.alles().filter((o) => o.depth >= 6000 && !o.parentContainer).map((o) => [o.type, o.scaleX, o.alpha]), a = stand(); __mess.schritt(12); return [a, stand()]; });
  pruefe(gross[0].length > 0 && JSON.stringify(gross[0]) === JSON.stringify(gross[1]), 'Weniger Bewegung: Alles steht sofort', gross);

  h.ort(`Jetzt aufstellen ${lang}`);
  await h.g(() => { const l = __save().leben, id = __leben.TIERE[0].id; l.da[id] = 1; l.news = [id]; });
  await tipp('feier:los');
  await tipp('feier:los');
  await h.bis(() => __mess.szene()?.scene.key === 'Map' && __mess.szene().tags?.length > 0, null, 'die Karte');
  await inDerHand('schule', '„Jetzt aufstellen“: Das Haus liegt in der Hand');
  await weiter(60);
  l = await lage();
  pruefe(l.szene === 'Map' && l.blatt === null && !l.offen, '„Jetzt aufstellen“ führt auf die Karte, kein fremdes Blatt geht auf', l);
  await h.luft();
  await h.foto(`${form}_${lang}_in_der_hand`);
  await dreheKarte(FORMEN[form].h, FORMEN[form].w);
  await inDerHand('schule', 'Nach dem Drehen liegt es noch in der Hand');
  await dreheKarte(FORMEN[form].w, FORMEN[form].h);
  const vorher = await inDerHand('schule', 'Zurückgedreht ebenso');
  // Die Preisschilder der Grundstücke sind fingergroß. Wo das Haus hinpasst, geht trotzdem das Feld vor.
  const schilder = await h.g(() => {
    const s = __mess.szene(), blick = { x: s.view.x, y: s.view.y, z: s.view.z }, r = { punkte: 0, feld: 0, schild: 0, falsch: [] };
    const plan = s.tapBuild, blatt = s.openPlot;
    let was = '';
    s.tapBuild = () => { was = 'feld'; };
    s.openPlot = () => { was = 'schild'; };
    for (const z of [0.6, 0.9, 1.3]) for (const id of s.tags.filter((t) => t.kind === 'grund').map((t) => t.id)) {
      const t = s.tags.find((x) => x.kind === 'grund' && x.id === id);
      s.setView(t.wx, t.wy, z);
      __mess.schritt(2);
      if (!t.box.visible || t.box.alpha < 0.5) continue;
      for (const fx of [-0.45, 0, 0.45]) for (const fy of [-0.45, -0.2, 0, 0.2, 0.45]) {
        const x = t.box.x + fx * t.hit.w, y = t.box.y + fy * t.hit.h, w = s.toWorld(x, y);
        const c = Math.floor(w.x / 96), f = Math.floor(w.y / 96);
        const passt = s.kindUnder(x, y) === 'bauland' && s.t.quarters.some((q) => s.open[q.n] && q.fields.some((g) => g.c === c && g.r === f)) && !s.open.locked?.has(`${c},${f}`) && !s.houseAt(w);
        was = '';
        s.tap(x, y);
        r.punkte++;
        r[passt ? 'feld' : 'schild']++;
        if (was !== (passt ? 'feld' : 'schild')) r.falsch.push([id, z, fx, fy, passt, was]);
      }
    }
    s.tapBuild = plan; s.openPlot = blatt; s.view = blick; s.apply();
    __mess.schritt(2);
    return r;
  });
  pruefe(schilder.feld > 0 && schilder.schild > 0 && !schilder.falsch.length, 'Neben und unter einem Preisschild zählt das freie Feld, sonst das Grundstück', { ...schilder, falsch: schilder.falsch.slice(0, 6) });
  await h.g((at) => { const s = __mess.szene(); s.tap(at.x, at.y); }, vorher.at);
  await weiter(4);
  const nachher = await hand();
  pruefe(nachher.placed === vorher.placed + 1 && nachher.stock === vorher.stock - 1, 'Ein Tipp auf das freie Feld stellt es auf', { vorher, nachher });
  await h.g(() => { const s = __mess.szene(); if (s.building) s.exitBuild(); });
  const ansage = await h.bis(() => !!__mess.szene().children.getByName('lebenNews'), null, 'das neue Tier').then(() => true, () => false);
  pruefe(ansage, 'Die Karte sagt danach das neue Tier an');

  h.ort(`Viertelfest ${lang}`);
  await baue('kaeserei', { ziel: 5 });
  await weiter(15);
  await tipp('feier:los');
  await h.bis(() => __mess.szene()?.scene.key === 'Map' && __mess.szene().tags?.length > 0, null, 'die Karte mit dem Viertelfest');
  const fest = await h.bis(() => !!__mess.szene().festBox, null, 'das Viertelfest').then(() => true, () => false);
  pruefe(fest, 'War es die letzte Aufgabe des Viertels, feiert die Karte zuerst das Viertel');
  await weiter(40);
  let x = await hand();
  pruefe(!x.bauen && x.warten === 'kaeserei', 'Solange gefeiert wird, wartet das Haus', x);
  await dreheKarte(FORMEN[form].h, FORMEN[form].w);
  await h.bis(() => !!__mess.szene().festBox, null, 'das Viertelfest nach dem Drehen');
  await dreheKarte(FORMEN[form].w, FORMEN[form].h);
  await h.bis(() => !!__mess.szene().festBox, null, 'das Viertelfest zurückgedreht');
  await weiter(20);
  await h.g(() => __mess.szene().endFest());
  await inDerHand('kaeserei', 'Nach dem Viertelfest liegt das Haus in der Hand');
  await h.g(() => __zurueck());
  await weiter(20);
  x = await hand();
  pruefe(!x.bauen && x.blatt === null, 'Die Zurück-Taste legt es weg, danach kommt es nicht von selbst wieder', x);

  h.ort(`Blatt offen ${lang}`);
  await baue('bauernhaus');
  await weiter(15);
  await tipp('feier:los');
  await h.bis(() => __mess.szene()?.scene.key === 'Map' && __mess.szene().tags?.length > 0, null, 'die Karte');
  await h.g(() => __mess.szene().openOverview(false));
  await weiter(30);
  x = await hand();
  pruefe(!x.bauen && x.blatt === 'uebersicht' && x.warten === 'bauernhaus', 'Ein offenes Blatt geht vor', x);
  await h.g(() => __mess.szene().closeCard());
  await inDerHand('bauernhaus', 'Ist das Blatt zu, liegt das Haus in der Hand');

  h.ort(`Kein Platz ${lang}`);
  await baue('hochhaus');
  await weiter(15);
  // Ohne freies Feld: Alles Bauland ist mit Büschen zugestellt.
  await h.g(() => { const s = __town.layout; const t = __mess.szene().scene.manager.getScene('Map').t; let uid = 90000; s.placed = s.placed.filter((p) => p.id === 'bauhof'); s.stock = s.stock.filter((p) => p.id === 'hochhaus'); window.__voll = t.quarters.flatMap((q) => q.fields.map((f) => ({ uid: uid++, id: 'baum', level: 1, c: f.c, r: f.r }))); s.placed.push(...__voll); __save().city.built.baum = __voll.length; });
  await tipp('feier:los');
  await h.bis(() => __mess.szene()?.scene.key === 'Map' && __mess.szene().tags?.length > 0 && __mess.szene().building, null, 'der Bau-Modus ohne Platz');
  await weiter(10);
  x = await hand();
  pruefe(x.bauen && x.id === 'hochhaus' && !x.frei && x.blatt === null, 'Ohne freies Feld geht der Bau-Modus auf', { ...x, schrift: 0 });
  await h.luft();
  await h.foto(`${form}_${lang}_kein_platz`);

  h.ort(`Markt ${lang}`);
  await h.g(() => { delete __save().shops.bahnhof; });
  await baue('markt_bahnhof');
  await weiter(15);
  await h.luft();
  l = await lage();
  pruefe(l.knoepfe.join() === 'feier:los,feier:bleiben' && l.haus.length === 1, 'Ein neuer Markt wird gefeiert', l);
  await h.foto(`${form}_${lang}_feier_markt`);
  await tipp('feier:los');
  await h.bis(() => __mess.szene()?.scene.key === 'Map' && __mess.szene().tags?.length > 0, null, 'die Karte nach dem Markt');
  pruefe((await lage()).szene === 'Map', '„Zur Karte“ führt auf die Karte');

  h.ort(`Übergabe ${lang}`);
  await baue('kuhweide', { hand: 5 });
  l = await lage();
  pruefe(l.knoepfe.join() === 'feier:weiter', 'Während der Übergabe gibt es nur „Weiter“', l);
  await weiter(15);
  await tipp('feier:weiter');
  await weiter(20);
  const jacki = await h.g(() => [__save().story.handover, __mess.szene().guideNow?.key ?? null, __mess.szene().listObjs.length]);
  pruefe(jacki[0] === 6 && jacki[1] === 'platz:zurueck' && jacki[2] === 0, 'Danach macht Jacki weiter wie immer', jacki);

  h.ort(`Milchwerk ${lang}`);
  await h.g(() => { __save().city.built.milchwerk = 0; __save().city.werkBau = 0; });
  await baue('milchwerk');
  l = await lage();
  pruefe(!l.knoepfe.length, 'Das Milchwerk behält seinen eigenen Ablauf', l);

  h.ort(`Ohne Kartenpaket ${lang}`);
  await h.g(() => { __mess.nach('Map', { quiet: true }); });
  await h.bis(() => __mess.szene().tags?.length > 0 && !!__mess.szene().bilder?.paket, null, 'die Karte mit ihrem Paket');
  // Einmal kommt der Bogen kaputt an, danach kennt das Paket die Häuser nicht: beide Wege, auf denen ein Bild fehlen kann.
  await h.g(() => {
    const k = window.__paket = __mess.szene().bilder.paket;
    const bo = k.bild.schule_1.bo;
    k.boegen[bo] = [k.boegen[bo][0] + 7, 40, ...k.boegen[bo].slice(2)];
  });
  await baue('schule');
  await h.bis(() => __mess.alles().some((o) => o.type === 'Image' && /^bh_kind_/.test(o.texture.key) && o.parentContainer?.depth >= 6000), null, 'das Zeichen für ein kaputtes Bild');
  l = await lage();
  pruefe(l.zeichen && !l.haus.length && l.knoepfe.length === 2, 'Kommt das Bild nicht an, steht das Zeichen der Art da', l);
  await weiter(15);
  await tipp('feier:bleiben');
  await h.g(() => { for (const k of Object.keys(__paket.bild)) if (/^(hoch|bauern|reihen)haus|^wohnblock/.test(k)) delete __paket.bild[k]; });
  await baue('hochhaus');
  await weiter(15);
  l = await lage();
  pruefe(l.zeichen && !l.haus.length && l.knoepfe.length === 2, 'Ohne Kartenpaket steht das Zeichen der Art da', l);
  await h.foto(`${form}_${lang}_feier_ohne_paket`);
  await tipp('feier:bleiben');
  await weiter(2);
  const liste = await h.g(() => { const s = __mess.szene(); s.openList('wohnen', true); __mess.schritt(2); return __mess.alles().filter((o) => o.type === 'Image' && /^bh_kind_wohnen/.test(o.texture.key)).length; });
  pruefe(liste >= 4, 'Auch die Liste zeigt dann das alte Zeichen', liste);
}
await h.zu();

// Die Grafik geht verloren. Die Sprache spielt dabei keine Rolle.
const fehler = h.fehler;
h = await oeffne(form, { webgl: true });
await h.starte('feinkost', sprachen[0]);
await helfer();
pruefe(await h.g(() => !!__game.renderer.gl), 'Gezeichnet wird mit WebGL');
for (const [was, hin] of [
  ['Liste', async () => { await h.g(() => __mess.nach('Bauhof', { quiet: true, back: 'Map' })); await h.bis(() => __mess.szene()?.scene.key === 'Bauhof', null, 'der Bauhof'); await h.g(() => __mess.szene().openList('wohnen', true)); }],
  ['Feier', () => baue('hochhaus')],
]) {
  h.ort(`Grafik weg, ${was}`);
  await hin();
  await h.luft();
  await weiter(20);
  const haeuser = () => h.g(() => __mess.alles().filter((o) => o.type === 'Image' && /:b$/.test(o.frame.name)).map((o) => [o.frame.name, Math.round(o.displayWidth), Math.round(o.displayHeight), !!o.frame.source?.glTexture?.webGLTexture]));
  const vor = await haeuser();
  await h.g(() => { __mess.bild(); window.__grafik = __game.renderer.gl.getExtension('WEBGL_lose_context'); __grafik.loseContext(); });
  await h.p.waitForFunction(() => __game.renderer.contextLost, null, { polling: 50 });
  await h.g(() => { __mess.bild(); __grafik.restoreContext(); });
  await h.p.waitForFunction(() => !__game.renderer.contextLost, null, { polling: 50 });
  // Gleich danach fehlen die Häuser noch. Ein Fehler hier hielte im Spiel die Schleife für immer an.
  const halt = await h.g(() => { try { __mess.bild(); __mess.bild(); return ''; } catch (e) { return String(e); } });
  pruefe(vor.length > 0 && !halt, `${was} offen, Grafik verloren: Das Spiel zeichnet weiter`, { haeuser: vor.length, halt });
  if (halt) break;
  await h.bis((n) => __mess.alles().filter((o) => o.type === 'Image' && /:b$/.test(o.frame.name)).length === n, vor.length, 'die Häuser').catch(() => {});
  await h.g(() => __mess.bild());
  const nach = await haeuser();
  pruefe(JSON.stringify(nach) === JSON.stringify(vor) && nach.every((x) => x[3]), `${was}: Die Häuser stehen wieder da, gleich groß`, { vor, nach });
  await h.foto(`${form}_grafik_${was}`);
}
fehler.push(...h.fehler);
await h.zu();
console.log('errors ' + JSON.stringify([...new Set(fehler)]));
console.log(!kaputt.length && !fehler.length ? 'ALLES OK' : `${kaputt.length} FEHLER: ${kaputt.join(' | ')}`);
process.exit(!kaputt.length && !fehler.length ? 0 : 1);
