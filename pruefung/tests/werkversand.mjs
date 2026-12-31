// Der Versand der Werkschicht (seit 0.99.54) im fertigen Spiel: die Szene „Werk“ mit der Liste der sieben Städte und dem Ergebnis in allen
// Ausgängen, dazu die Kachel im Menü und das Ziel „Handelsnetz“ hinter dem Schalter.
//   node tests/werkversand.mjs <port|gross|kurz|land> <de|en|es|ru>
//   BILDER=<ordner> legt von jeder Ansicht ein Bild ab. Regeln und Geld prüft tests/werkversand.ts. Endet mit „ALLES OK“.
import { FORMEN, K, oeffne, werte } from './_orte.mjs';

const { form, sprachen: [lang] } = werte();
const hoch = FORMEN[form].hoch;
/** Neue Bildschirme halten die neue Regel: hochkant 20,4 Spielpunkte, quer 16, Tippflächen 74. */
const SCHRIFT = hoch ? 11 / K : 16;
const TIPP = 74;
let bad = 0;
const check = (ok, was, mehr = '') => { console.log(`${ok ? 'ok    ' : 'FEHLER'} ${was}${ok ? '' : ' ' + JSON.stringify(mehr)}`); if (!ok) bad++; };

const h = await oeffne(form);
await h.starte('bahnhof', lang);

/** Stellt den Stand der Werkschicht her und öffnet den Versand. */
const versand = async (name, werk = {}, stadt = 500000) => {
  h.ort(name);
  await h.zurueck();
  await h.g(({ werk, stadt }) => {
    __werk.schalteWerk(true);
    const s = __save();
    Object.assign(s.werk, __werk.freshWerk(), { gesehen: true }, werk);
    if (s.werk.tag === 'heute') s.werk.tag = __werk.werkHeute();
    s.stadt = stadt;
    __mess.nach('Werk', {});
  }, { werk, stadt });
  if (!(await h.ruhe())) check(false, `${name}: wird ruhig`);
};
/**
 * Schriften zu klein, abgeschnitten, übereinander oder aus dem Bild, Knöpfe zu klein. In der Liste zählt nur, was gerade zu sehen ist.
 */
const messen = async (name, mindestens = 6) => {
  const texte = await h.schriften();
  const klein = texte.filter((t) => t.punkte < SCHRIFT - 0.05);
  check(texte.length >= mindestens && !klein.length, `${name}: ${texte.length} Schriften, keine zu klein`, klein.map((t) => [t.text, t.punkte]));
  check(!texte.some((t) => t.text.includes('…')), `${name}: nichts abgeschnitten`, texte.filter((t) => t.text.includes('…')).map((t) => t.text));
  const lage = await h.g(() => {
    const s = __mess.szene(), { w: W, h: H } = __mess.groesse();
    const l = s.liste;
    const oben = __mess.obenauf();
    const kette = (o) => { const k = []; for (let p = o; p; p = p.parentContainer) k.push(p); return k; };
    const da = (o) => {
      const k = kette(o);
      if (k.some((p) => p.visible === false || p.alpha < 0.05)) return null;
      const r = __mess.mass(o);
      if (!r) return null;
      if (l && k.some((p) => p.mask) && (r.y < l.oben - 1 || r.y + r.h > l.oben + l.hoehe + 1)) return null;
      return r;
    };
    const texte = oben.filter((o) => o.type === 'Text' && /[\p{L}\p{N}]/u.test(o.text)).map((o) => ({ o, t: o.text.replace(/\n/g, ' '), r: da(o) })).filter((x) => x.r);
    const knoepfe = oben.filter((o) => o.type === 'Container' && /^werk_/.test(o.name)).map((o) => ({ o, t: o.name, r: da(o.list[0]) })).filter((x) => x.r);
    const schnitt = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 3 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 5;
    const drueber = [];
    texte.forEach((a, i) => {
      for (const b of texte.slice(i + 1)) if (schnitt(a.r, b.r)) drueber.push(`${a.t} / ${b.t}`);
      for (const b of knoepfe) if (!kette(a.o).includes(b.o) && schnitt(a.r, b.r)) drueber.push(`${a.t} / ${b.t}`);
    });
    return {
      drueber,
      raus: texte.filter(({ r }) => r.x < 4 || r.y < 0 || r.x + r.w > W - 4 || r.y + r.h > H).map((x) => x.t),
      knoepfe: knoepfe.length,
    };
  });
  check(!lage.drueber.length, `${name}: keine Schrift liegt auf einer anderen oder unter einem Knopf`, lage.drueber);
  check(!lage.raus.length, `${name}: alle Schriften im Bild`, lage.raus);
  const tipp = (await h.g(() => __mess.tippen())).filter((t) => t.was !== 'werk_liste' && !t.was.startsWith('werk_liefern'));
  const liste = await h.g(() => (__mess.szene().liste?.tipps ?? []).map((t) => ({ was: t.id, w: t.w, h: t.h })));
  const kurz = [...tipp, ...liste].filter((t) => t.h < TIPP - 0.5 || t.w < TIPP - 0.5);
  check(tipp.length > 0 && !kurz.length, `${name}: Tippflächen mindestens ${TIPP} hoch`, kurz.map((t) => [t.was, Math.round(t.w), Math.round(t.h)]));
  await h.foto(`${form}_${lang}_${name}`);
  return texte.map((t) => t.text);
};
const wk = (key, ...a) => h.g(({ key, a }) => __werk.wk(key, ...a).replace(/\s+/g, ' '), { key, a });
const hat = async (texte, key, ...a) => { const s = await wk(key, ...a); check(texte.some((t) => t.replace(/\s+/g, ' ').includes(s)), `da steht „${s}“`, texte); };
/** Zahlen wie `num()` im Spiel: auch spanisch mit Punkt ab vier Stellen. */
const geld = async (n) => n.toLocaleString({ de: 'de-DE', en: 'en-GB', es: 'es-ES', ru: 'ru-RU' }[lang], { useGrouping: 'always' });
/** Genau ein Siegel steht in der Einzahl da. Fest aufgeschrieben: Mit `wk()` verglichen fiele „+1 seals“ nicht auf. */
const einSiegel = (texte) => { const s = { de: '+1 Siegel', en: '+1 seal', es: '+1 sello', ru: '+1 печать' }[lang]; check(texte.includes(s), `ein einzelnes Siegel heißt „${s}“`, texte); };
const szene = () => h.g(() => __mess.szene().scene.key);
/** Dreht das Handy und wartet, bis die Szene im neuen Format steht. */
const drehen = async (f) => {
  await h.p.setViewportSize({ width: f.w, height: f.h });
  await h.p.waitForTimeout(400);
  await h.bis((hoch) => (__mess.groesse().h > __mess.groesse().w) === hoch, f.hoch, 'das Bild hat sich gedreht');
  await h.ruhe();
};
const andere = hoch ? FORMEN.land : FORMEN.port;
const druck = async (name) => { await h.g((n) => { const b = __mess.szene().children.getByName(n); b.emit('pointerdown'); b.emit('pointerup'); __mess.schritt(8); }, name); };
/** Weiter schieben bis zum Ende, jede Ansicht messen. */
const schieben = async (name) => {
  const alle = [];
  await h.g(() => { __mess.szene().liste.stelle(0); __mess.schritt(1); });
  for (let i = 1; i < 6; i++) {
    alle.push(...await messen(name + (i > 1 ? '_' + i : '')));
    if (!(await h.g(() => { const l = __mess.szene().liste, war = l.offset(); l.stelle(war + l.hoehe * 0.6); __mess.schritt(1); return l.offset() > war; }))) break;
  }
  return alle;
};

// ---------- 1. Schalter, Kachel und Ziel ----------
h.ort('Schalter');
await h.zurueck();
const von = await h.g(() => ({ schalter: __werk.WERK_AN, menu: __town.menu().items.some((i) => i.id === 'werk'), an: __werk.werkDa(), werk: __save().city.built.milchwerk ?? 0 }));
check(von.schalter === true && von.menu === von.werk > 0 && von.an === von.werk > 0, 'Der Schalter ist an: Die Kachel gibt es, sobald das Milchwerk steht', von);
const aus = await h.g(() => { __werk.schalteWerk(false); return { menu: __town.menu().items.some((i) => i.id === 'werk'), an: __werk.werkDa() }; });
check(!aus.menu && !aus.an, 'Ohne Schalter gibt es keine Kachel', aus);
await h.g(() => { __werk.schalteWerk(true); __save().werk.gesehen = false; __mess.nach('Map', { quiet: true }); });
await h.bis(() => __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht');
const an = await h.g(() => {
  const k = __town.menu().items.find((i) => i.id === 'werk');
  __mess.szene().openMenu(false);
  __mess.schritt(4);
  return k && { gruppe: k.gruppe, label: k.label, marke: k.marke, bild: k.bild(__mess.szene()) };
});
check(an?.gruppe === 'spielen' && an.label === await wk('Werkschicht') && an.bild === 'menue_zug' && an.marke?.gold, 'Mit Schalter: Kachel in der Gruppe Spielen, golden bis zum ersten Besuch', an);
await h.foto(`${form}_${lang}_menue`);
await h.g(() => { __town.menu().items.find((i) => i.id === 'werk').go(__mess.szene()); __mess.schritt(6); });
check(await szene() === 'Werk', 'Die Kachel öffnet den Versand');
check(await h.g(() => __save().werk.gesehen === true && !__town.menu().items.find((i) => i.id === 'werk').marke.gold), 'Danach ist die goldene Marke weg');
// Die Ziel-Tafel: das Handelsnetz mit allen sieben Städten, und der Knopf führt hierher.
await h.g(() => { const s = __save(); s.werk.siegel = { wiesenau: 12, muehlbach: 6 }; s.werk.n = 9; s.plus.key = 'handel'; __mess.nach('Map', { quiet: true }); });
await h.bis(() => __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht wieder');
await h.g(() => { __mess.szene().openVorhaben(); __mess.schritt(4); });
const ziel = (await h.schriften()).map((x) => x.text);
await h.foto(`${form}_${lang}_ziel`);
check(ziel.includes(await wk('Handelsnetz')), 'Die Ziel-Tafel zeigt das Handelsnetz', ziel);
for (const st of ['Wiesenau', 'Kronstadt']) await hat(ziel, '{0}: Stufe 5', await wk(st));
check(!ziel.some((x) => x.includes('…')), 'Auf der Ziel-Tafel ist nichts abgeschnitten', ziel.filter((x) => x.includes('…')));
const los = await wk('Zur Werkschicht');
await h.g((los) => {
  const b = __mess.obenauf().find((o) => o.type === 'Container' && o.input?.enabled && o.list.some((k) => k.type === 'Text' && k.text === los));
  b.emit('pointerdown'); b.emit('pointerup');
  __mess.schritt(8);
}, los);
check(await szene() === 'Werk', `„${los}“ öffnet den Versand`, await szene());
// Ohne fertiges Milchwerk
await h.g(() => { __save().city.built.milchwerk = 0; __mess.nach('Map', { quiet: true }); });
check(await h.g(() => !__town.menu().items.some((i) => i.id === 'werk')), 'Ohne fertiges Milchwerk keine Kachel');
await h.g(() => { __mess.nach('Werk', {}); __mess.schritt(4); });
check(await szene() === 'Map', 'Ohne fertiges Milchwerk geht der Versand gar nicht auf');

// ---------- 2. Die Liste ----------
await versand('neu');
let t = await schieben('neu');
await hat(t, 'Probelieferung: ohne Kaution');
await hat(t, 'Handelsnetz {0}/{1}', 0, 35);
await hat(t, 'Heute voll bezahlt: {0} von {1}', 0, 3);
await hat(t, 'Öffnet, wenn {0} Stufe 2 hat.', await wk('Wiesenau'));
check((await h.g(() => __mess.szene().liste.tipps.map((x) => x.id))).join() === 'wiesenau', 'Am Anfang liefert nur Wiesenau');
for (const st of await h.g(() => __werk.STAEDTE.map((x) => x.name))) await hat(t, st);

await versand('mitte', { siegel: { wiesenau: 25, muehlbach: 12, neumarkt: 7, sonnental: 3 }, n: 30, erfuellt: 25, lauf: 30, tag: 'heute', bezahlt: 2 }, 9000);
t = await schieben('mitte');
await hat(t, 'Heute voll bezahlt: {0} von {1}', 2, 3);
await hat(t, 'Handelsnetz {0}/{1}', 8, 35);
const angebot = await h.g(() => __werk.STAEDTE.map((s) => __werk.werkAnsehen(__save().werk, s.id, __werk.werkHeute(), __save().stadt)));
const arm = angebot.filter((a) => a.offen && a.fehlt > 0);
check(arm.length > 0, 'Für mindestens eine Stadt fehlt die Kaution', angebot.map((a) => [a.stadt, a.kaution, a.fehlt]));
await hat(t, 'Dir fehlen {0} Stadttaler für die Kaution.', await geld(arm[0].fehlt));
check(await h.g((ids) => __mess.szene().liste.tipps.every((x) => !ids.includes(x.id)), arm.map((a) => a.stadt)), 'Ihr Knopf lässt sich nicht tippen');
check(await h.g(() => {
  const s = __mess.szene();
  s.scene.restart({});
  __mess.schritt(3);
  const l = s.liste, k = l.tipps.find((x) => x.id === 'sonnental');
  return k.y >= l.offset() && k.y + k.h <= l.offset() + l.hoehe;
}), 'Beim Öffnen ist die neueste Stadt im Bild');

await versand('frei', { siegel: { wiesenau: 14, muehlbach: 6 }, n: 12, erfuellt: 10, lauf: 12, tag: 'heute', bezahlt: 3 });
t = await schieben('frei');
await hat(t, hoch ? 'Freie Fahrt: keine Kaution, ein Zehntel Lohn' : 'Freie Fahrt: keine Kaution');
await hat(t, 'Danach zahlt die Stadt ein Zehntel. Siegel gibt es weiter.');

await versand('voll', { siegel: Object.fromEntries(['wiesenau', 'muehlbach', 'neumarkt', 'sonnental', 'hafenbrueck', 'bergried', 'kronstadt'].map((x) => [x, 25])), n: 90, erfuellt: 90, lauf: 90 });
t = await schieben('voll');
await hat(t, 'Milchwerk des Landes');

// Mit dem Finger: ziehen verschiebt nur, tippen liefert.
const zug = await h.g(() => {
  const s = __mess.szene(), l = s.liste, z = s.children.getByName('werk_liste');
  l.stelle(0);
  const k = l.tipps[0], x = k.x + k.w / 2, y = l.oben + k.y + k.h / 2;
  const f = (yy) => ({ x, y: yy, isDown: true });
  z.emit('pointerdown', f(y)); z.emit('pointermove', f(y - 60)); z.emit('pointerup', f(y - 60));
  __mess.schritt(6);
  const nachZug = { offset: l.offset(), max: l.max, szene: __mess.szene().scene.key, art: __meister.sondertag.sondertag()?.kind ?? null };
  l.stelle(0);
  // Über und unter der Liste liegt kein Knopf, auch wenn einer dorthin geschoben ist.
  z.emit('pointerdown', f(y)); z.emit('pointerup', f(y));
  __mess.schritt(8);
  return { nachZug, art: __werk.sondertag()?.kind ?? null, stadt: __werk.sondertag()?.angebot?.stadt };
});
check(zug.nachZug.szene === 'Werk' && zug.nachZug.art === null && zug.nachZug.offset === Math.min(60, zug.nachZug.max), 'Ziehen verschiebt die Liste und liefert nicht', zug);
check(zug.art === 'werk' && zug.stadt === 'wiesenau', 'Ein Tipp auf „Liefern“ bereitet die Schicht vor', zug);
check(await h.g(() => __werk.sondertag().lauf === null && __save().werk.offen === null), 'Bezahlt ist dabei noch nichts');
await h.g(() => { __werk.werkZurueck(); __mess.nach('Werk', {}); });
check(await h.g(() => __werk.sondertag() === null && __save().stadt === 500000), 'Zurück: der echte Stand gilt wieder, nichts hat gekostet');

// Die Sätze der Starttafel: Ist eine Zeile zu lang, verkleinert der Laden den ganzen Block (`fit` in `showStartPanel`). Gemessen wird jede
// Zeile jeder Stadt in der Schrift und mit dem Platz dieser Tafel, einmal vor der allerersten Lieferung und einmal danach.
h.ort('Starttafel');
const saetze = await h.g(() => {
  const w = __save().werk, aus = [];
  const hole = (id) => { if (!__werk.werkVorbereiten(id)) return; aus.push(...__werk.werkTafelText().split('\n')); __werk.werkZurueck(); };
  Object.assign(w, __werk.freshWerk(), { gesehen: true });
  hole('wiesenau');
  Object.assign(w, { siegel: Object.fromEntries(__werk.STAEDTE.map((s) => [s.id, 20])), n: 80, erfuellt: 80, lauf: 80 });
  for (const s of __werk.STAEDTE) hole(s.id);
  __werk.werkVorbereiten('wiesenau');
  __mess.nach('Game', {});
  return [...new Set(aus)];
});
await h.bis(() => __mess.szene().startOpen > 0, null, 'die Starttafel steht');
const zeilen = await h.g((saetze) => {
  const S = __mess.szene();
  const muster = __mess.alles().find((o) => o.type === 'Text' && o.depth === 4002 && /^(21|24\.4)px$/.test(o.style.fontSize));
  if (!muster) return null;
  const platz = Math.min(800, __mess.groesse().w - 24) - 50, px = parseFloat(muster.style.fontSize);
  const { fontFamily, fontSize, fontStyle } = muster.style;
  return saetze.map((text) => {
    const t = S.add.text(0, 0, text, { fontFamily, fontSize, fontStyle });
    const punkte = Math.round(px * Math.min(1, platz / t.width) * 10) / 10;
    t.destroy();
    return { text, punkte };
  });
}, saetze);
check(zeilen?.length >= 14 && zeilen.every((z) => z.punkte >= SCHRIFT - 0.05), `Starttafel: ${zeilen?.length} Zeilen, keine drückt die Schrift unter ${SCHRIFT.toFixed(1)}`, zeilen?.filter((z) => z.punkte < SCHRIFT - 0.05));
await h.g(() => { __werk.werkZurueck(); __mess.nach('Werk', {}); });

// Geschoben und dann gedreht: Die Liste bleibt, wo sie war, und springt nicht zur neuesten Stadt.
await versand('drehen', { siegel: Object.fromEntries(['wiesenau', 'muehlbach', 'neumarkt', 'sonnental', 'hafenbrueck', 'bergried', 'kronstadt'].map((x) => [x, 8])), n: 60, erfuellt: 60, lauf: 60 });
const stand = () => h.g(() => {
  const l = __mess.szene().liste, o = l.offset();
  return { offset: Math.round(o), max: Math.round(l.max), da: l.tipps.filter((t) => t.y + t.h > o && t.y < o + l.hoehe).map((t) => t.id) };
});
const schiebe = (teil) => h.g((teil) => { const l = __mess.szene().liste; l.stelle(l.max * teil); __mess.schritt(1); }, teil);
await schiebe(0.4);
const vorher = await stand();
const mitte = vorher.da[Math.floor(vorher.da.length / 2)];
await drehen(andere);
let nun = await stand();
check(nun.max > 0 && nun.da.includes(mitte), 'Gedreht: Die Stadt aus der Mitte ist noch zu sehen', { vorher, nun, mitte });
await drehen(FORMEN[form]);
nun = await stand();
check(nun.offset === vorher.offset, 'Zurückgedreht: Die Liste steht genau wie vorher', { vorher, nun });
await schiebe(0);
await drehen(andere);
nun = await stand();
check(nun.offset === 0 && nun.da.includes('wiesenau'), 'Ganz oben bleibt ganz oben', nun);
await drehen(FORMEN[form]);
nun = await stand();
check(nun.offset === 0 && nun.max > 0, 'Auch zurückgedreht', nun);

// ---------- 3. Verlorene Kaution ----------
await versand('verloren', { siegel: { wiesenau: 6 }, n: 3, erfuellt: 3, lauf: 4, verloren: 4000 });
t = await messen('verloren', 2);
await hat(t, 'Die App war mitten in der Schicht zu. Die Kaution von {0} Stadttalern ist weg.', await geld(4000));
await h.g(() => { __mess.szene().scene.restart({ ...__mess.szene().d, quiet: true }); __mess.schritt(3); });
check(await h.g(() => !!__mess.szene().children.getByName('werk_verloren')), 'Beim Drehen bleibt die Tafel stehen');
check(await h.g(() => { const r = __zurueck(); __mess.schritt(2); return r && __mess.szene().scene.key === 'Werk' && !__mess.szene().children.getByName('werk_verloren'); }), 'Die Zurück-Taste schließt zuerst die Tafel');
await h.g(() => { __mess.nach('Map', { quiet: true }); __mess.nach('Werk', {}); });
check(await h.g(() => !__mess.szene().children.getByName('werk_verloren') && __save().werk.verloren === 0), 'Die Kaution wird nur einmal gemeldet');

// ---------- 4. Das Ergebnis in allen Ausgängen ----------
/** Was sich auf dem Ergebnis bewegt: die Siegel (Deckkraft und Breite), der Zug und der Titel. */
const buehne = () => h.g(() => {
  const da = __mess.szene().children.list, r = (n) => Math.round(n * 10) / 10;
  const zug = da.find((o) => /^zug(_werk)?$/.test(o.texture?.key));
  const titel = da.find((o) => o.name === 'werk_titel');
  return { siegel: da.filter((o) => o.texture?.key === 'siegel').map((o) => [r(o.alpha), r(o.displayWidth)]), zug: zug && [r(zug.x), r(zug.angle)], titel: titel && Math.round(titel.scale * 1000) };
});
/** Spielt die Rechnung einer Lieferung durch (vorbereiten, starten, abrechnen) und zeigt das Ergebnis. */
const ergebnis = async (name, werk, stadt, r, kasse = 500000) => {
  h.ort(name);
  await h.zurueck();
  const e = await h.g(({ werk, stadt, r, kasse }) => {
    __werk.schalteWerk(true);
    const s = __save();
    Object.assign(s.werk, __werk.freshWerk(), { gesehen: true }, werk);
    if (s.werk.tag === 'heute') s.werk.tag = __werk.werkHeute();
    s.stadt = kasse;
    s.calm = !r.bewegt;
    const a = __werk.werkVorbereiten(stadt);
    if (!a || !__werk.werkStarten()) return null;
    const lohn = Math.round(a.lohn * 1.2);
    const result = r.abbruch ? __werk.werkAbbruch(1) : __werk.werkAbrechnung({ beladen: a.zuege.length - (r.leer ?? 0), soured: r.sauer ?? 0, wrong: 0, lohn });
    __mess.nach('Werk', { result });
    return result;
  }, { werk, stadt, r, kasse });
  check(!!e, `${name}: die Lieferung ging durch`);
  const anfang = await buehne();
  if (!(await h.ruhe())) check(false, `${name}: wird ruhig`);
  return { e, anfang, t: await messen(name), ende: await buehne() };
};

let x = await ergebnis('ergebnis_glanz', { siegel: { wiesenau: 3 }, n: 2, erfuellt: 2, lauf: 2 }, 'wiesenau', {});
await hat(x.t, 'Glanzlieferung!');
await hat(x.t, '+{0} Siegel', 2);
await hat(x.t, 'Lohn: {0} Stadttaler', await geld(x.e.abrechnung.lohn));
await hat(x.t, 'Kaution zurück: {0} Stadttaler', await geld(x.e.abrechnung.kautionZurueck));
await hat(x.t, '{0} ist jetzt auf Stufe {1}!', await wk('Wiesenau'), 2);
await hat(x.t, 'Neue Stadt: {0} bestellt jetzt bei dir.', await wk('Mühlbach'));
await druck('werk_noch');
check(await h.g(() => __mess.szene().scene.key === 'Werk' && !!__mess.szene().liste), '„Noch eine Lieferung“ zeigt wieder die Liste');
// Alle anderen Ansichten laufen mit „Weniger Bewegung“. Hier rollt der Zug herein, und die neuen Siegel stempeln sich auf.
const still = x.ende;
x = await ergebnis('ergebnis_glanz_bewegt', { siegel: { wiesenau: 3 }, n: 2, erfuellt: 2, lauf: 2 }, 'wiesenau', { bewegt: true });
await hat(x.t, 'Glanzlieferung!');
check(still.siegel.length === 5 && x.anfang.siegel.filter(([a]) => a === 0).length === 2 && x.anfang.zug[0] > still.zug[0] + 20, 'Am Anfang fehlen die zwei neuen Siegel noch, und der Zug rollt', x.anfang);
check(JSON.stringify(x.ende) === JSON.stringify(still), 'Danach steht alles da wie ohne Bewegung: fünf Siegel, der Zug und der Titel', { still, ende: x.ende });

x = await ergebnis('ergebnis_erfuellt', { siegel: { wiesenau: 6 }, n: 4, erfuellt: 4, lauf: 4 }, 'wiesenau', { sauer: 9 });
await hat(x.t, 'Lieferung erfüllt!');
einSiegel(x.t);
await druck('werk_karte');
check(await szene() === 'Map', '„Zur Karte“ führt zur Karte');

x = await ergebnis('ergebnis_teil', { siegel: { wiesenau: 7 }, n: 5, erfuellt: 5, lauf: 5 }, 'wiesenau', { leer: 1 });
await hat(x.t, 'Ein Zug fuhr leer. Dafür gibt es kein Siegel.');
await hat(x.t, 'Kaution zurück: {0} Stadttaler', await geld(x.e.abrechnung.kautionZurueck));

x = await ergebnis('ergebnis_geplatzt', { siegel: { wiesenau: 8 }, n: 6, erfuellt: 6, lauf: 6 }, 'wiesenau', { leer: 2 });
await hat(x.t, 'Die Bestellung ist geplatzt.');
await hat(x.t, 'Die Kaution von {0} Stadttalern ist weg. Ein Siegel auch.', await geld(x.e.abrechnung.kautionWeg));

x = await ergebnis('ergebnis_abbruch_boden', { siegel: { wiesenau: 5 }, n: 6, erfuellt: 6, lauf: 6 }, 'wiesenau', { abbruch: true });
await hat(x.t, 'Die Kaution von {0} Stadttalern ist weg.', await geld(x.e.abrechnung.kautionWeg));
check(x.e.abrechnung.siegel === 0 && x.e.beladen === 1, 'Am Stufenboden bleibt das Siegel', x.e);

x = await ergebnis('ergebnis_frei_geplatzt', { siegel: { wiesenau: 8 }, n: 9, erfuellt: 8, lauf: 9, tag: 'heute', bezahlt: 3 }, 'wiesenau', { abbruch: true });
await hat(x.t, 'Ein Siegel ist weg.');

x = await ergebnis('ergebnis_frei', { siegel: { wiesenau: 8 }, n: 9, erfuellt: 9, lauf: 9, tag: 'heute', bezahlt: 4 }, 'wiesenau', {});
await hat(x.t, 'Freie Fahrt: keine Kaution, ein Zehntel Lohn');

x = await ergebnis('ergebnis_stamm', { siegel: { wiesenau: 25, muehlbach: 25, neumarkt: 24 }, n: 60, erfuellt: 55, lauf: 60 }, 'neumarkt', {});
await hat(x.t, '{0} ist jetzt Stammkundschaft. +{1} Sahne-Punkte', await wk('Neumarkt'), await h.g(() => __werk.WERK.sahne));
einSiegel(x.t);

const fast = Object.fromEntries(['wiesenau', 'muehlbach', 'neumarkt', 'sonnental', 'hafenbrueck', 'bergried'].map((k) => [k, 25]));
x = await ergebnis('ergebnis_netz', { siegel: { ...fast, kronstadt: 23 }, n: 99, erfuellt: 95, lauf: 99 }, 'kronstadt', {});
await hat(x.t, 'Das ganze Land trinkt deine Milch!');
await hat(x.t, 'Milchwerk des Landes');
check(x.e.abrechnung.netzVoll, 'Das Handelsnetz ist voll');

// ---------- 5. Drehen und Zurück ----------
await drehen(andere);
t = (await h.schriften()).map((s) => s.text);
await hat(t, 'Das ganze Land trinkt deine Milch!');
await drehen(FORMEN[form]);
check(await h.g(() => { const r = __zurueck(); __mess.schritt(6); return r; }) && await szene() === 'Map', 'Die Zurück-Taste führt vom Ergebnis zur Karte');

const leer = await h.g(() => __werk.checkTable());
check(!leer.length, 'Texttabelle vollständig', leer);
const bon = await h.g(() => { const s = __mess.szene(); return typeof s; });
check(bon === 'object' && !h.fehler.length, 'keine Fehler auf der Seite', h.fehler);
await h.zu();
console.log(bad ? `${bad} FEHLER` : 'ALLES OK');
process.exit(bad ? 1 : 0);
