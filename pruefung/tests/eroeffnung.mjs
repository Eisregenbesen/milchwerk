// Ein neuer Markt an der Straße (seit 0.99.54), `eroeffne` und `celebrate` in TownScene.ts:
// 1. Kaufen auf der Karte: Zuerst die Feier mit dem echten Laden groß im Bild, Konfetti und „Laden ansehen“. Sein Blatt ist noch zu.
//    Bezahlt wird genau einmal. Bis die Feier steht, zählt kein Tipp und keine Zurück-Taste.
// 2. „Laden ansehen“ öffnet das Blatt des Markts, die Zurück-Taste und Escape auch. Danach kommt die Feier nicht wieder.
// 3. „Weniger Bewegung“: kein Konfetti, der Laden steht sofort.
// 4. Drehen mitten in der Feier: Sie steht gleich wieder da, danach kommt das Blatt. Bezahlt ist trotzdem nur einmal.
//    Auch wer vor der Feier dreht, sieht sie danach.
// 5. Beim ersten Besuch im Dorfladen übergibt Frau Ilse wie immer den Schlüssel.
// Die Uhr des Spiels steht und wird von Hand weitergerückt (siehe _orte.mjs).
//   node tests/eroeffnung.mjs <port|gross|kurz|land> <de|en|es|ru|alle>   Endet mit „ALLES OK“.
import { FORMEN, oeffne, werte } from './_orte.mjs';

const { form, sprachen } = werte();
const h = await oeffne(form);
const kaputt = [];
const pruefe = (gut, was, mehr = '') => { console.log(gut ? 'ok    ' : 'FEHLER', was, gut ? '' : JSON.stringify(mehr)); if (!gut) kaputt.push(was); };
const weiter = (n) => h.g((n) => __mess.schritt(n), n);
const TEXT = {
  de: { titel: '{0} eröffnet!', knopf: 'Laden ansehen', satz: 'Dein neuer Laden ist fertig. Hereinspaziert!', ilse: 'Hier ist der Schlüssel' },
  en: { titel: '{0} opened!', knopf: 'See the shop', satz: '', ilse: 'Here is the key' },
  es: { titel: '¡{0} abierto!', knopf: '', satz: '', ilse: 'la llave de la tienda' },
  ru: { titel: 'Открыто: {0}!', knopf: '', satz: '', ilse: 'ключ от деревенской лавки' },
};

/** Stellt die Karte mit der fertigen Baustelle von `id` hin und öffnet ihr Blatt. */
async function baustelle(id, { calm = false } = {}) {
  await h.zurueck();
  await h.g(([id, calm]) => {
    const sv = __save(), i = __city.MARKET_IDS?.indexOf(id) ?? ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'].indexOf(id);
    sv.calm = calm;
    sv.stadt = 900000;
    for (const m of ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'].slice(i)) delete sv.shops[m];
    if (id === 'dorf' && sv.mode !== 'hof') { Object.assign(sv, sv.shops.hof); delete sv.shops.hof; }
    if (id === 'dorf') { sv.mode = 'hof'; sv.story.moments = sv.story.moments.filter((m) => m !== 'open-dorf'); sv.plus.leben.kapitel = 3; }
    sv.city.goals = sv.city.goals.map((_, k) => k < i);
    sv.city.feste = [];
    sv.city.progress['markt_' + id] = __city.projectOf(id).parts.map((q) => q.n);
    __mess.nach('Map', { quiet: true });
  }, [id, calm]);
  await h.bis(() => __mess.szene()?.scene.key === 'Map' && __mess.szene().tags?.length > 0, null, 'die Karte');
  await h.g((id) => __mess.szene().openCard(id, false), id);
  await h.luft();
  // So heißt der Markt in dieser Sprache: die größte Schrift auf seinem Blatt.
  return h.g(() => __mess.szene().card.parts.flatMap((o) => [o, ...(o.list ?? [])]).filter((o) => o.type === 'Text').sort((a, b) => parseFloat(b.style.fontSize) - parseFloat(a.style.fontSize))[0].text);
}
/** Tippt im Blatt auf „Eröffnen für … Taler“, den goldenen Knopf mit dem Preis. */
const kaufe = (id) => h.g((id) => {
  const s = __mess.szene(), vor = __save().stadt;
  const preis = s.src.project(id).taler, wort = preis.toLocaleString(({ de: 'de-DE', en: 'en-US', es: 'es-ES', ru: 'ru-RU' })[__save().lang]).replace(/\D/g, '');
  const knopf = s.card.parts.flatMap((o) => [o, ...(o.list ?? [])]).filter((o) => o.type === 'Container' && o.input && o.list?.some((t) => t.type === 'Text' && t.text.replace(/\D/g, '').includes(wort))).at(-1);
  knopf?.emit('pointerdown', __game.input.activePointer);
  knopf?.emit('pointerdown', __game.input.activePointer);
  return { preis, da: !!knopf, gezahlt: vor - __save().stadt, stand: s.src.market(id).state };
}, id);
/** Was gerade zu sehen ist. */
const lage = () => h.g(() => {
  const s = __mess.szene(), fest = s.festBox;
  const tief = (o) => [o, ...(o.list ?? []).flatMap(tief)];
  const alle = fest ? fest.flatMap(tief) : [];
  const laden = alle.filter((o) => o.type === 'Image').sort((a, b) => b.displayWidth * b.displayHeight - a.displayWidth * a.displayHeight);
  return {
    szene: s.scene.key, fest: !!fest, los: s.festGo, fertig: s.festFertig, blatt: s.card?.id ?? null, busy: s.busy, offen: __tafel.offen(),
    texte: alle.filter((o) => o.type === 'Text').map((o) => o.text.replace(/\n/g, ' ')),
    schnipsel: alle.filter((o) => o.type === 'Rectangle' && o.width < 40 || o.type === 'ParticleEmitter').length,
    bilder: laden.map((o) => ({ b: Math.round(o.displayWidth), h: Math.round(o.displayHeight), art: o.texture.key + '/' + o.frame.name })),
    B: __game.scale.width, H: __game.scale.height, taler: __save().stadt, shops: Object.keys(__save().shops),
  };
});
const steht = () => h.bis(() => __mess.szene().scene.key === 'Map' && !!__mess.szene().festBox && __mess.szene().festFertig, null, 'die Feier').then(() => true, () => false);
/** Dreht das Gerät auf der Karte. */
async function drehe(b, hoch) {
  await h.p.setViewportSize({ width: b, height: hoch });
  await h.bis(([b, hoch]) => { const r = __game.canvas.getBoundingClientRect(), s = __mess.szene(); return (r.width < r.height) === (b < hoch) && Math.max(r.width / b, r.height / hoch) > 0.95 && s?.scene.key === 'Map' && s.tags?.length > 0 && Math.abs(s.zFitNow() - s.zFit) < 1e-6; }, [b, hoch], 'gedreht');
}

for (const lang of sprachen) {
  const T = TEXT[lang], f = FORMEN[form];
  await h.starte('feinkost', lang);

  h.ort(`Kaufen ${lang}`);
  const name = await baustelle('bahnhof');
  const k = await kaufe('bahnhof');
  pruefe(k.da && k.gezahlt === k.preis && k.preis > 0, 'Der Markt wird genau einmal bezahlt', k);
  await h.bis(() => __mess.szene()?.scene.key === 'Map' && __mess.szene().tags?.length > 0 && !!__mess.szene().neuerMarkt, null, 'die Karte nach dem Kauf');
  let l = await lage();
  pruefe(!l.fest && l.blatt === null && l.busy, 'Zuerst ist nur die Karte zu sehen, kein Blatt', l);
  const frueh = await h.g(() => { 
    const s = __mess.szene(), a = __zurueck(), m = s.tags.find((t) => t.kind === 'name' && t.box.visible).box;
    const p = { id: 1, x: m.x, y: m.y, downTime: 0, upTime: 20, moveTime: 0, isDown: true, wasCanceled: false };
    s.input.emit('pointerdown', p, []);
    s.input.emit('pointerup', { ...p, isDown: false }, []);
    __mess.alles().find((o) => o.name === 'stadt:brett')?.emit('pointerdown', p);
    return [a, s.card?.id ?? null, s.scene.key];
  });
  pruefe(frueh[0] === true && frueh[1] === null && frueh[2] === 'Map', 'Bis die Feier steht, zählen Tipp und Zurück-Taste nicht', frueh);
  pruefe(await steht(), 'Dann kommt die Feier');
  await h.luft();
  await weiter(20);
  l = await lage();
  pruefe(l.blatt === null && l.fest, 'Während der Feier ist das Blatt noch zu', l);
  pruefe(l.texte.includes(T.titel.replace('{0}', name)), 'Der Titel nennt den Laden', { name, texte: l.texte });
  pruefe(!T.knopf || l.texte.includes(T.knopf), 'Der Knopf heißt „Laden ansehen“', l.texte);
  pruefe(!T.satz || l.texte.includes(T.satz), 'Der Satz dazu steht da', l.texte);
  pruefe(l.schnipsel > 20, 'Konfetti fliegt', l.schnipsel);
  const laden = l.bilder.find((b) => /bahnhof/.test(b.art));
  pruefe(!!laden && Math.max(laden.b, laden.h) >= (f.hoch ? 300 : 190), 'Der echte Laden steht groß im Bild', l.bilder);
  pruefe(!!l.los && l.los.y > 0 && l.los.y < l.H - (f.hoch ? 40 : 30), 'Der Knopf liegt im Bild', { los: l.los, H: l.H });
  await h.foto(`${form}_${lang}_eroeffnung`);
  await h.g(() => { const tief = (o) => [o, ...(o.list ?? []).flatMap(tief)]; __mess.szene().festBox.flatMap(tief).filter((o) => o.type === 'Container' && o.input).at(-1).emit('pointerdown', __game.input.activePointer); });
  await weiter(12);
  l = await lage();
  pruefe(!l.fest && l.blatt === 'bahnhof' && !l.busy, '„Laden ansehen“ öffnet das Blatt des Markts', l);
  await h.foto(`${form}_${lang}_danach`);
  await h.g(() => __zurueck());
  await h.g(() => __mess.nach('Map', { quiet: true }));
  await h.bis(() => __mess.szene()?.scene.key === 'Map' && __mess.szene().tags?.length > 0, null, 'die Karte');
  await weiter(30);
  l = await lage();
  pruefe(!l.fest && l.blatt === null, 'Beim nächsten Besuch kommt die Feier nicht wieder', l);

  h.ort(`Zurück-Taste ${lang}`);
  await baustelle('bahnhof');
  await kaufe('bahnhof');
  await steht();
  await weiter(10);
  pruefe(await h.g(() => __zurueck()) === true, 'Die Zurück-Taste gehört der Feier');
  await weiter(12);
  l = await lage();
  pruefe(l.szene === 'Map' && !l.fest && l.blatt === 'bahnhof', 'Auch danach öffnet sich das Blatt', l);
  await h.g(() => __zurueck());
  await weiter(4);
  l = await lage();
  pruefe(l.szene === 'Map' && !l.fest && l.blatt === null, 'Der zweite Druck schließt das Blatt', l);

  h.ort(`Weniger Bewegung ${lang}`);
  await baustelle('bahnhof', { calm: true });
  await kaufe('bahnhof');
  await steht();
  await h.luft();
  l = await lage();
  pruefe(l.schnipsel === 0, 'Weniger Bewegung: kein Konfetti', l.schnipsel);
  const ruhig = await h.g(() => {
    const stand = () => __mess.szene().festBox.flatMap((o) => o.list ?? []).filter((o) => o.type === 'Image' || o.type === 'Container').map((o) => [o.scaleX, o.y, o.alpha]);
    __mess.schritt(10);
    const a = stand();
    __mess.schritt(14);
    return [a, stand()];
  });
  pruefe(ruhig[0].length > 0 && JSON.stringify(ruhig[0]) === JSON.stringify(ruhig[1]), 'Weniger Bewegung: Der Laden steht still', ruhig);
  await h.g(() => __mess.szene().endFest());

  if (form !== 'gross') {
    h.ort(`Drehen ${lang}`);
    await baustelle('bahnhof');
    const geld = await kaufe('bahnhof');
    await h.bis(() => __mess.szene()?.scene.key === 'Map' && !!__mess.szene().neuerMarkt, null, 'die Karte nach dem Kauf');
    // Noch vor der Feier, dann mitten darin.
    await drehe(f.h, f.w);
    pruefe(await steht(), 'Gedreht, bevor sie kam: Die Feier kommt trotzdem');
    await h.luft();
    await weiter(20);
    await h.foto(`${form}_${lang}_gedreht`);
    await drehe(f.w, f.h);
    pruefe(await steht(), 'Mitten in der Feier gedreht: Sie steht wieder da');
    l = await lage();
    pruefe(l.taler === 900000 - geld.preis && l.shops.includes('bahnhof') && l.blatt === null, 'Das Drehen kostet nichts und öffnet nichts', l);
    await weiter(20);
    await h.g(() => __mess.szene().endFest());
    await weiter(12);
    l = await lage();
    pruefe(!l.fest && l.blatt === 'bahnhof', 'Danach kommt das Blatt', l);
    await drehe(f.h, f.w);
    await weiter(10);
    l = await lage();
    pruefe(!l.fest && l.blatt === 'bahnhof', 'Mit offenem Blatt gedreht: nur das Blatt, keine zweite Feier', l);
    await drehe(f.w, f.h);
  }

  h.ort(`Frau Ilse ${lang}`);
  await baustelle('dorf');
  const d = await kaufe('dorf');
  pruefe(d.da && d.gezahlt === d.preis, 'Der Dorfladen ist gekauft', d);
  pruefe(await steht(), 'Auch der Dorfladen wird gefeiert');
  await h.luft();
  await weiter(20);
  await h.foto(`${form}_${lang}_dorfladen`);
  await h.g(() => __mess.szene().endFest());
  await weiter(12);
  l = await lage();
  pruefe(l.blatt === 'dorf', 'Danach das Blatt des Dorfladens', l);
  await h.g(() => __mess.szene().enter('dorf'));
  await h.bis(() => __mess.szene()?.scene.key === 'Shop', null, 'der Dorfladen');
  const ilse = await h.bis((wort) => __story.bubbles().some((b) => b.text.text.replace(/\s+/g, ' ').includes(wort)), T.ilse, 'Frau Ilses Schlüssel').then(() => true, () => false);
  pruefe(ilse, 'Frau Ilse übergibt im Laden den Schlüssel', await h.g(() => __story.bubbles().map((b) => b.text.text)));
}
await h.zu();
console.log('errors ' + JSON.stringify([...new Set(h.fehler)]));
console.log(!kaputt.length && !h.fehler.length ? 'ALLES OK' : `${kaputt.length} FEHLER: ${kaputt.join(' | ')}`);
process.exit(!kaputt.length && !h.fehler.length ? 0 : 1);
