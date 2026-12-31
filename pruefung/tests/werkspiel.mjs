// Die Werkschicht im Laden (seit 0.99.54): eine ganze Lieferung im fertigen Spiel, in festen Schritten von 0,05 Sekunden.
// Starttafel, Kaution, Milch nur als Palette, drei Geräte, Fahrplan, Zug mit Ladezettel, beladen, verpasst, geplatzt, Zug rufen, Drehen,
// Pause, Abbrechen, App-Wechsel, letzte Sekunde, saure Ware, leere Lieferzone, Kniffelig, volle Hand, die Besonderheiten der Städte
// und was Jacki in der ersten Schicht zeigt. Am Ende ist der echte Spielstand bis auf Werk, Stadtkasse und Sahne-Punkte derselbe.
//   node tests/werkspiel.mjs <port|land|handy> <de|en|es|ru>
//   BILDER=<ordner> legt Bilder ab. Regeln und Geld prüft tests/werkschicht.ts, den Versand tests/werkversand.mjs. Endet mit „ALLES OK“.
import { FORMEN, K, oeffne, werte } from './_orte.mjs';

// „handy“ ist das schmale Handy mit 360 × 780, wie in den anderen Tests des Ladens.
FORMEN.handy ??= { w: 360, h: 780, hoch: true };
const { form, sprachen: [lang] } = werte();
const hoch = FORMEN[form].hoch;
/** Hochkant 20,4 Spielpunkte, quer 16. Tippflächen hochkant 74. */
const SCHRIFT = hoch ? 11 / K : 16;
const TIPP = 74;
let bad = 0;
const check = (ok, was, mehr = '') => { console.log(`${ok ? 'ok    ' : 'FEHLER'} ${was}${ok ? '' : ' ' + JSON.stringify(mehr)}`); if (!ok) bad++; };

const h = await oeffne(form);
await h.starte('bahnhof', lang);

// Werkzeug in der Seite.
await h.g(() => {
  const T = window.T = {};
  T.s = () => __mess.szene();
  T.sek = (x) => __mess.schritt(Math.round(x * 20));
  /** Der echte Stand ohne das, was eine Lieferung ändern darf, und ohne Uhrzeiten. */
  T.rest = () => {
    const c = JSON.parse(JSON.stringify(__werk.sondertag() ? null : __save()));
    for (const k of ['werk', 'stadt', 'sahne', 'miles', 'lastAt', 'savedAt']) delete c[k];
    return JSON.stringify(c);
  };
  T.druck = (name) => { const b = T.s().children.getByName(name); if (!b) return false; b.emit('pointerdown'); b.emit('pointerup'); __mess.schritt(2); return true; };
  /** Legt Ware ins Fach, wie von Hand eingeräumt. */
  T.lege = (id, n, life, ripe = 0) => {
    const s = T.s(), p = s.products.find((x) => x.id === id), fach = s.stockOf(p);
    for (let i = 0; i < n && fach.items.length < fach.cap; i++) {
      s.spawn(p, life, 300, 600, 300, 600, 0, id !== s.products[0].id, false, 0);
      const it = s.items.at(-1);
      s.tweens.killTweensOf(it);
      it.ripe = ripe;
      if (ripe) it.drawBadge();
      s.place(it, fach, fach.items.length, true);
    }
  };
  /** Alles, was dieser Zettel braucht, steht danach im Regal. */
  T.fuelle = (o, life = 9) => { const s = T.s(); for (const n of o.needs) { const f = s.stockOf(n.product); for (const it of [...f.items]) { f.items.splice(f.items.indexOf(it), 1); it.destroy(); } T.lege(n.product.id, n.n, life, n.product.ripens ? 4 : 0); } s.updateOrders(0); };
  T.fracht = () => T.s().orders.filter((o) => o && o.who?.startsWith('fracht'));
  T.lage = () => {
    const s = T.s();
    return {
      key: s.scene.key, zeit: +(90 - s.timeLeft).toFixed(2), herz: s.hearts, laeuft: s.running, pause: s.paused, ende: s.ended, start: s.startOpen,
      zuege: s.trains?.map((t) => [+t.at.toFixed(2), t.state, t.served, t.missed]),
      zettel: s.orders?.map((o) => o && [o.who, o.kind, +o.patience.toFixed(2), o.max, o.pay, o.needs.map((n) => `${n.product.id}×${n.n}`).join(' '), o.ready]),
      zone: s.items?.map((i) => [i.product.id, i.pack, i.life, i.sour]),
      beladen: s.stats?.fracht, kasse: s.stats?.earned, sauer: s.stats?.soured, bild: !!s.trainImg, plan: s.trainChip?.active ? T.texte(s.trainChip) : null, tipp: s.werkTipp,
    };
  };
  T.texte = (o) => { const out = []; const geh = (x) => { if (x.type === 'Text') out.push(x.text); (x.list ?? []).forEach(geh); }; geh(o); return out; };
  T.ergebnis = () => { const s = T.s(); return s.scene.key === 'Werk' ? s.d.result ?? null : null; };
  /** Rechteck im Bild. */
  T.recht = (o) => __mess.mass(o);
});
const lage = () => h.g(() => T.lage());
const szene = () => h.g(() => T.s().scene.key);
const sek = (x) => h.g((x) => T.sek(x), x);
const wk = (key, ...a) => h.g(({ key, a }) => __werk.wk(key, ...a).replace(/\s+/g, ' '), { key, a });

let restVorher = '';
/** Stellt den Stand her und öffnet die Starttafel der Stadt. Davor gilt wieder der Stand vom Anfang. */
const tafel = async (name, o = {}) => {
  h.ort(name);
  await h.zurueck();
  const r = await h.g(({ stadt = 'wiesenau', stufe = 1, n = 3, lauf = 3, bezahlt = 0, kasse = 500000, hard = false }) => {
    __werk.schalteWerk(true);
    const s = __save();
    s.city.built.milchwerk ||= 1;
    s.hard = hard;
    Object.assign(s.werk, __werk.freshWerk(), { gesehen: true, n, lauf, tag: __werk.werkHeute(), bezahlt });
    for (const st of __werk.STAEDTE) s.werk.siegel[st.id] = 5;
    s.werk.siegel[stadt] = (stufe - 1) * 5;
    s.stadt = kasse;
    const rest = T.rest();
    __mess.nach('Werk', {});
    T.s().liefern(stadt);
    __mess.schritt(6);
    const sd = __werk.sondertag();
    return { rest, key: T.s().scene.key, art: sd?.kind, angebot: sd?.angebot, start: T.s().startOpen, kasse: __werk.echterStand().stadt, offen: __werk.echterStand().werk.offen };
  }, o);
  restVorher = r.rest;
  if (r.key !== 'Game' || r.art !== 'werk' || !r.start) check(false, `${name}: die Starttafel der Werkschicht steht`, [r.key, r.art, r.start]);
  return r;
};
/** „Schicht starten“ und so viele Sekunden weiter. */
const los = async (sekunden = 0) => { await h.g((x) => { T.druck('schicht-starten'); T.sek(x); }, sekunden); };
/** Bis der Versand das Ergebnis zeigt. */
const zumErgebnis = async () => {
  for (let i = 0; i < 40; i++) {
    const r = await h.g(() => { for (let k = 0; k < 10 && T.s().scene.key !== 'Werk'; k++) __mess.schritt(5); return T.s().scene.key === 'Werk' ? { r: T.ergebnis(), kasse: __save().stadt, werk: JSON.parse(JSON.stringify(__save().werk)), sand: __werk.sondertag(), rest: T.rest() } : null; });
    if (r) return r;
  }
  check(false, 'die Schicht endet im Versand', await lage());
  return null;
};
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Was sich am Rest des Stands geändert hat (nur die Namen der Felder). */
const anders = (a, b) => { const x = JSON.parse(a), y = JSON.parse(b); return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])); };
const restGleich = (name, rest) => check(rest === restVorher, `${name}: Der echte Spielstand ist bis auf Werk, Stadtkasse und Sahne-Punkte derselbe`, anders(restVorher, rest ?? '{}'));
const andere = hoch ? FORMEN.land : FORMEN.port;
const drehen = async (f) => {
  await h.p.setViewportSize({ width: f.w, height: f.h });
  await h.p.waitForTimeout(400);
  await h.bis((quer) => (__mess.groesse().w > __mess.groesse().h) === quer, !f.hoch, 'das Bild hat sich gedreht');
  await h.luft();
};
/** Schriften im Fenster und an der Pinnwand, ohne dass Zeit vergeht. */
const messen = async (name, mindestens) => {
  const m = await h.g(() => {
    const s = T.s();
    __mess.bild();
    const texte = __mess.texte();
    const oben = __mess.obenauf();
    const tafel = oben.length < __mess.alles().length;
    const plan = s.trainChip?.active ? s.trainChip : null;
    const greif = (o) => o && __mess.greif(o);
    const feld = (o) => o?.active ? T.recht(o) : null;
    return {
      texte: tafel ? texte : texte.filter((t) => t.y < s.shelves[0].y - 10 && t.y > 100),
      plan: plan && { ...T.recht(plan), greif: greif(plan) },
      zettel: s.orders.filter(Boolean).map((o) => greif(o.box)),
      karte: feld(s.werkKarte), herzen: feld(s.heartText), kasse: feld(s.talerText), pause: greif(s.children.getByName('pause')),
      geraete: s.stations.map((st) => ({ x: st.rect.x, y: st.rect.y, w: st.rect.width, h: st.rect.height })),
      knoepfe: ['schicht-starten', 'werk-zurueck'].map((n) => s.children.getByName(n)).filter(Boolean).map((b) => greif(b)),
      bild: __mess.groesse(),
    };
  });
  // Nach dem Drehen gilt das Maß des anderen Formats.
  const jetztHoch = m.bild.h > m.bild.w, schrift = jetztHoch ? 11 / K : 16;
  const klein = m.texte.filter((t) => t.punkte < schrift - 0.05);
  check(m.texte.length >= mindestens && !klein.length, `${name}: ${m.texte.length} Schriften, keine unter ${schrift.toFixed(1)} Punkten`, klein.map((t) => [t.text, t.punkte]));
  check(!m.texte.some((t) => t.text.includes('…')), `${name}: nichts abgeschnitten`, m.texte.filter((t) => t.text.includes('…')).map((t) => t.text));
  const schnitt = (a, b) => a && b && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;
  if (m.plan) {
    const im = (r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= m.bild.w + 0.5 && r.y + r.h <= m.bild.h + 0.5;
    check(im(m.plan), `${name}: der Fahrplan ist ganz im Bild`, m.plan);
    const drauf = [['Herzen', m.herzen], ['Kasse', m.kasse], ['Pause', m.pause], ...m.zettel.map((z, i) => [`Zettel ${i + 1}`, z]), ...m.geraete.map((g, i) => [`Gerät ${i + 1}`, g])]
      .filter(([, r]) => schnitt(m.plan, r) || schnitt(m.plan.greif, r)).map(([n]) => n);
    check(!drauf.length, `${name}: Fahrplan und seine Tippfläche verdecken weder Zettel, Herzen, Kasse, Pause noch Geräte`, drauf);
    if (jetztHoch) check(m.plan.greif.h >= TIPP - 0.5 && m.plan.greif.w >= TIPP, `${name}: Tippfläche des Fahrplans mindestens ${TIPP} hoch`, m.plan.greif);
  }
  if (m.karte) {
    const drauf = [['Herzen', m.herzen], ['Kasse', m.kasse], ...m.zettel.map((z, i) => [`Zettel ${i + 1}`, z]), ...m.geraete.map((g, i) => [`Gerät ${i + 1}`, g]), ['Fahrplan', m.plan]].filter(([, r]) => schnitt(m.karte, r)).map(([n]) => n);
    check(!drauf.length, `${name}: Jackis Karte verdeckt nichts`, drauf);
  }
  if (m.knoepfe.length && jetztHoch) check(m.knoepfe.every((k) => k.h >= TIPP - 0.5), `${name}: Knöpfe mit Tippfläche ab ${TIPP}`, m.knoepfe.map((k) => Math.round(k.h)));
  await h.foto(`${form}_${lang}_${name}`);
  return m.texte.map((t) => t.text);
};

/** Was im Fenster und im rechten Drittel der Pinnwand steht: Der Zug ist ganz zu sehen, nichts liegt auf ihm, das Schild ist ganz lesbar. */
const fenster = async (name, { zug = true, schild = false } = {}) => {
  const m = await h.g(() => {
    const s = T.s(), feld = (o) => (o?.active && o.visible !== false && o.alpha > 0.05 ? T.recht(o) : null);
    __mess.bild();
    const steht = s.children.getByName('fahrplan');
    const drauf = [['Fahrplan', feld(steht)], ['Jacki', feld(s.head)], ['Laster', feld(s.truck)], ['Schild', feld(s.zugSchild)], ['Lob', feld(s.children.getByName('ruf'))], ['Verkauf', feld(s.children.getByName('verkauf'))],
      ...s.children.list.filter((o) => o.type === 'Text' && o.text && o.depth > 1).map((o) => [o.text, feld(o)])].filter(([, r]) => r);
    const text = s.zugSchild?.active ? s.zugSchild.list.find((o) => o.type === 'Text') : null;
    const bild = __mess.groesse(), hoch = bild.h > bild.w;
    // Zettel hängen wie im Laden zufällig bis 1,2 Grad schief. Gemessen wird ihr Platz, sonst hinge das Ergebnis am Zufall.
    const gerade = (o) => { const w = o.angle; o.setAngle(0); const r = T.recht(o); o.setAngle(w); return r; };
    // Das Fenster ist überall 152 hoch, die Zettel hängen darunter oder rechts daneben. Das Drittel ist der dritte Platz.
    const land = s.children.getByName('blick_werk');
    return { zug: feld(s.trainImg), land: feld(land), drauf, hoch, schild: feld(s.zugSchild), text: text && { ...T.recht(text), satz: text.text.replace(/\s+/g, ' ') },
      kombo: s.combo >= 2 ? feld(s.comboText) : null, drittel: s.kartenX(2), zettel: s.orders.filter(Boolean).map((o) => gerade(o.box)) };
  });
  const schnitt = (a, b) => a && b && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 3 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 3;
  if (zug) {
    check(m.zug && m.land && m.zug.x >= m.land.x && m.zug.x + m.zug.w <= m.land.x + m.land.w && m.zug.y >= m.land.y && m.zug.y + m.zug.h <= m.land.y + m.land.h && m.zug.w >= (m.hoch ? 380 : 330), `${name}: Der Milchzug steht groß und ganz im Fenster`, [m.zug, m.land]);
    const auf = m.drauf.filter(([, r]) => schnitt(r, m.zug)).map(([n]) => n);
    check(!auf.length, `${name}: Weder Schild, Lob, Kombo, Fahrplan, Laster noch Jacki liegen auf dem Zug`, auf);
  }
  if (schild) check(m.schild && m.text && !m.text.satz.includes('…') && m.text.x >= m.schild.x && m.text.x + m.text.w <= m.schild.x + m.schild.w && m.text.y >= m.schild.y && m.text.y + m.text.h <= m.schild.y + m.schild.h + 1, `${name}: Das Schild zum Zug zeigt seinen ganzen Satz`, [m.schild, m.text]);
  const teile = [['Schild', m.schild], ['Kombo', m.kombo], ...m.zettel.map((z, i) => [`Zettel ${i + 1}`, z])].filter(([, r]) => r);
  const quer = teile.flatMap(([a, x], i) => teile.slice(i + 1).filter(([, y]) => schnitt(x, y)).map(([b]) => `${a} auf ${b}`));
  check(!quer.length, `${name}: Schild, Kombo und Zettel haben jeder ihren Platz`, quer);
  return m;
};
/** Ein echter Tipp ins Bild, so wie ihn der Finger macht: Erst Phaser entscheidet, wen er trifft. Alle Werte in Spielpunkten. */
const tippe = async (x, y) => {
  const r = await h.g(() => { const c = __game.canvas.getBoundingClientRect(); return { x: c.x, y: c.y, k: c.width / __mess.groesse().w }; });
  await h.p.mouse.move(r.x + x * r.k, r.y + y * r.k);
  await h.g(() => __mess.schritt(1));
  await h.p.mouse.down();
  await h.g(() => __mess.schritt(1));
  await h.p.mouse.up();
  await h.g(() => __mess.schritt(1));
};
/** Wo der Milchzug steht und wann die wartenden Züge kommen. */
const gleisplan = () => h.g(() => { __mess.bild(); const s = T.s(); return { zug: T.recht(s.children.getByName('milchzug')), plan: __mess.greif(s.trainChip), pille: T.recht(s.trainChip), an: s.trains.filter((t) => t.state === 0).map((t) => t.at), satz: s.offeneSchilder().map((z) => z.text) }; });
/** Die drei Regalspalten: keine ist leer, jede trägt den Kopf des Werks, alle Sorten der Stadt stehen genau einmal da. */
const spalten = async (name) => {
  const m = await h.g(() => {
    const s = T.s(), bild = __mess.groesse();
    const xs = [...new Set(s.shelves.map((f) => Math.round(f.x)))].sort((a, b) => a - b);
    const oben = Math.min(...s.shelves.map((f) => f.y));
    const kopf = __mess.alles().filter((o) => o.type === 'Text' && o.y < oben && o.y > oben - 40 && s.shelves.some((f) => o.x > f.x && o.x < f.x + f.w)).map((o) => o.text);
    return { bild, kopf, soll: __werk.werkRegale(s.werkStadt).map((r) => r.sorten), sorten: s.products.map((p) => p.id), spalten: xs.map((x) => s.shelves.filter((f) => Math.round(f.x) === x).map((f) => f.product.id)),
      cap: s.shelves.map((f) => f.cap), unten: xs.map((x) => Math.max(...s.shelves.filter((f) => Math.round(f.x) === x).map((f) => f.y + f.h))),
      eng: s.shelves.filter((f) => { const a = s.slotPos(f, 0), b = s.slotPos(f, f.cap - 1); return a.x - f.mass.cw / 2 < f.x || b.y + f.mass.ch / 2 > f.y + f.h + 1 || s.slotAt(f, b.x, b.y) > f.cap; }).map((f) => f.product.id) };
  });
  check(m.spalten.length === 3 && m.spalten.every((x) => x.length) && gleich(m.spalten, m.soll) && gleich(m.spalten.flat().sort(), [...m.sorten].sort()), `${name}: drei Regalspalten, keine leer, jede Sorte genau einmal`, [m.spalten, m.soll]);
  check(m.kopf.length === 3 && m.kopf[0] === (await wk('Milchtank')) && !m.kopf.some((k) => k.includes('…')), `${name}: Die Köpfe heißen wie im Werk`, m.kopf);
  check(m.cap.every((c) => c === 8) && !m.eng.length && Math.max(...m.unten) - Math.min(...m.unten) <= 2, `${name}: Jedes Fach fasst acht Stück wie im Laden und nutzt seine ganze Spalte`, [m.cap, m.eng, m.unten]);
};
/** Der Ladezettel: Postkarte statt Gesicht. Bezahlt wird mit der Stadtmünze. */
const geldUndZettel = async (name, stadt) => {
  const m = await h.g(() => {
    const s = T.s(), o = T.fracht()[0];
    const keys = []; const geh = (x) => { if (x.texture) keys.push(x.texture.key); (x.list ?? []).forEach(geh); };
    if (o) geh(o.box);
    return { muenze: s.coin.texture.key, feld: !!s.geldFeld?.active, cust: o?.cust, papier: o?.bg.texture?.key, keys: keys.filter((k) => /^(cust|fig|kunde)/.test(k)) };
  });
  check(m.muenze === 'stadt_muenze' && m.feld, `${name}: In der Leiste liegt die Stadtmünze im blauen Feld`, m.muenze);
  check(m.cust === null && !m.keys.length && m.papier?.startsWith(`lade_${stadt}_`), `${name}: Auf dem Ladezettel klebt die Postkarte der Stadt, kein Gesicht`, [m.cust === null, m.papier, m.keys]);
};

// ---------- 1. Die Starttafel beim allerersten Liefern ----------
let a = await tafel('starttafel', { n: 0, lauf: 0, kasse: 1234 });
{
  const texte = await messen('starttafel', 5);
  const t = await h.g(() => __werk.werkTafelText());
  const saetze = t.split(/[.!?](?:\s|$)/).filter((x) => x.trim()).length;
  check(saetze <= 4 && t.split('\n').length <= 4, 'beim ersten Liefern stehen höchstens vier kurze Sätze auf der Tafel', [saetze, t]);
  check(t.includes(await wk('Zwei Züge verpasst? Dann platzt die Bestellung.')) && !t.includes(await wk('Tipp auf den Fahrplan. Dann kommt der nächste Zug sofort.')), 'die erste Tafel sagt, wodurch man verliert, und nichts vom Zugrufen', t);
  check(texte.includes(await wk('Werkschicht')) && texte.includes(await wk('Milchwerk · {0}', await wk('Wiesenau'))), 'Titel „Werkschicht“ und die Stadt stehen da', texte);
  check(a.angebot.probe && a.angebot.kaution === 0 && !a.offen && a.kasse === 1234, 'Probelieferung: ohne Kaution, noch nichts gebucht', [a.angebot.kaution, a.kasse]);
  // Drehen auf der Starttafel: Sie steht wieder da, gebucht ist nichts.
  await drehen(andere);
  let l = await lage();
  check(l.key === 'Game' && l.start > 0 && !l.laeuft, 'nach dem Drehen steht die Starttafel wieder da', l);
  await drehen(FORMEN[form]);
  l = await lage();
  const nach = await h.g(() => ({ kasse: __werk.echterStand().stadt, werk: __werk.echterStand().werk, zuege: __werk.sondertag().angebot.zuege }));
  check(l.start > 0 && nach.kasse === 1234 && !nach.werk.offen && nach.werk.lauf === 0 && gleich(nach.zuege, a.angebot.zuege), 'zweimal gedreht: nichts gebucht, derselbe Plan', nach.werk);
  // Zurück kostet nichts und führt in den Versand, zu derselben Stadt.
  const z = await h.g(() => { T.druck('werk-zurueck'); __mess.schritt(4); return { key: T.s().scene.key, stadt: T.s().d.stadt, sand: __werk.sondertag(), werk: __save().werk, kasse: __save().stadt, rest: T.rest() }; });
  check(z.key === 'Werk' && z.stadt === 'wiesenau' && !z.sand, '„Zurück“ auf der Starttafel führt in den Versand zu derselben Stadt', [z.key, z.stadt]);
  check(z.kasse === 1234 && z.werk.lauf === 0 && !z.werk.offen && z.werk.n === 0 && z.werk.bezahlt === 0, '„Zurück“ kostet nichts', z.werk);
  restGleich('Zurück', z.rest);
  const noch = await h.g(() => { T.s().liefern('wiesenau'); __mess.schritt(6); return __werk.sondertag()?.angebot.zuege; });
  check(gleich(noch, a.angebot.zuege), 'nach „Zurück“ ist es derselbe Plan');
  // Die Zurück-Taste des Handys tut dasselbe.
  const taste = await h.g(() => { const ok = __zurueck(); __mess.schritt(4); return { ok, key: T.s().scene.key, sand: __werk.sondertag(), lauf: __save().werk.lauf }; });
  check(taste.key === 'Werk' && !taste.sand && taste.lauf === 0, 'die Zurück-Taste auf der Starttafel führt in den Versand und kostet nichts', taste);
}

// ---------- 2. Jacki zeigt in der ersten Schicht, was zu tun ist ----------
a = await tafel('erste-schicht', { n: 0, lauf: 0 });
{
  await los(1.5);
  let l = await lage();
  const milch = await h.g(() => T.s().products[0].id);
  check(l.zone.length === 2 && l.zone.every(([id, pack, life]) => id === milch && pack === 4 && life === 9), 'der Wagen bringt nur Milch: zwei Paletten zu vier, neun Stunden haltbar', l.zone);
  const geraete = await h.g(() => ({ n: T.s().stations.length, macht: T.s().stations.map((st) => st.product.id), sorten: T.s().products.map((p) => p.id), offen: T.s().shelves.length }));
  check(geraete.n === 3 && geraete.sorten.length === 4 && gleich(geraete.sorten.slice(1), geraete.macht) && geraete.offen === 4, 'drei Geräte und vier Fächer: Milch und was die Geräte daraus machen', geraete);
  check(l.tipp === 1, 'erste Schicht: Jacki fängt mit der Milch an', l.tipp);
  let karte = await h.g(() => ({ da: !!T.s().werkKarte?.active, text: T.s().werkKarte ? T.texte(T.s().werkKarte) : [], licht: T.s().werkLicht.length, laeuft: T.s().running }));
  check(karte.da && karte.text[0]?.replace(/\s+/g, ' ') === await wk('Tipp die Palette an.') && karte.licht >= 1 && karte.laeuft, 'Karte „Tipp die Palette an.“ mit Leuchtkranz, die Uhr läuft weiter', karte);
  await messen('jacki-palette', 3);
  // Palette antippen: Jetzt liegt lose Milch da, Jacki zeigt aufs Gerät.
  await h.g(() => { const s = T.s(); s.unpack(s.items.find((i) => i.pack), null); T.sek(0.5); });
  karte = await h.g(() => ({ text: T.s().werkKarte ? T.texte(T.s().werkKarte) : [], licht: T.s().werkLicht.length, rahmen: !!T.s().children.getByName('werk_rahmen') }));
  check(karte.text[0]?.replace(/\s+/g, ' ') === await wk('Zieh Milch auf ein Gerät.') && karte.rahmen, 'danach „Zieh Milch auf ein Gerät.“, das Gerät leuchtet', karte);
  await messen('jacki-geraet', 3);
  // Milch ins Gerät: Jacki zeigt auf den Fahrplan.
  await h.g(() => { const s = T.s(); s.cook(s.items.find((i) => !i.pack), s.stations[0]); T.sek(0.3); });
  l = await lage();
  karte = await h.g(() => ({ text: T.s().werkKarte ? T.texte(T.s().werkKarte) : [], rahmen: !!T.s().children.getByName('werk_rahmen') }));
  check(l.tipp === 2 && karte.text[0]?.replace(/\s+/g, ' ') === await wk('Hier steht, was der Zug lädt.') && karte.rahmen, 'danach der Fahrplan: „Hier steht, was der Zug lädt.“', [l.tipp, karte]);
  await messen('jacki-fahrplan', 3);
  // Drehen mit Karte: Sie steht im anderen Format wieder da.
  await drehen(andere);
  karte = await h.g(() => ({ da: !!T.s().werkKarte?.active, tipp: T.s().werkTipp }));
  check(karte.da && karte.tipp === 2, 'nach dem Drehen zeigt Jacki denselben Schritt', karte);
  await drehen(FORMEN[form]);
  await sek(8);
  l = await lage();
  check(l.tipp === 3 && !(await h.g(() => !!T.s().werkKarte?.active)), 'nach ein paar Sekunden ist der Hinweis auf den Fahrplan weg', l.tipp);
  // Zug kommt, alles steht im Regal: Jacki zeigt auf den Zettel.
  await h.g(() => { const s = T.s(); T.sek(Math.max(0, s.trains[0].at - (90 - s.timeLeft)) + 0.3); T.fuelle(T.fracht()[0]); T.sek(0.2); });
  karte = await h.g(() => ({ text: T.s().werkKarte ? T.texte(T.s().werkKarte) : [], fertig: T.fracht()[0]?.ready }));
  check(karte.fertig && karte.text[0]?.replace(/\s+/g, ' ') === await wk('Tipp den grünen Zettel an.'), 'steht alles im Regal: „Tipp den grünen Zettel an.“', karte);
  await messen('jacki-zettel', 4);
  // Der Fahrplan ruft in der ersten Schicht noch nichts: Das Rufen hat dem neuen Spieler niemand erklärt.
  const still = await h.g(() => { const s = T.s(), vor = s.trains.map((t) => t.at); s.trainChip?.emit('pointerdown'); __mess.schritt(1); return { da: !!s.trainChip?.active, vor, nach: s.trains.map((t) => t.at) }; });
  check(still.da && gleich(still.vor, still.nach), 'erste Schicht, vor dem ersten beladenen Zug: Ein Tipp auf den Fahrplan ruft keinen Zug', still);
  // „Zug nach … ist beladen“ steht als Schild im rechten Drittel der Pinnwand, nicht auf dem Zug und nicht am Zettel unter der Verkaufsanzeige.
  await sek(1.6);
  const satz = await wk('Zug nach {0} ist beladen', await wk('Wiesenau'));
  const ort = await h.g((satz) => {
    const s = T.s(), o = T.fracht()[0], zettel = T.recht(o.box);
    s.tryServe(o);
    __mess.schritt(4);
    const t = s.zugSchild?.list.find((x) => x.type === 'Text' && x.text.replace(/\s+/g, ' ') === satz);
    const bon = s.children.getByName('verkauf');
    return { zettel, text: t?.active ? T.recht(t) : null, zug: T.recht(s.children.getByName('milchzug')), verkauf: bon && T.recht(bon), muenze: bon?.list.some((x) => x.texture?.key === 'stadt_muenze') };
  }, satz);
  await h.foto(`${form}_${lang}_zug-beladen`);
  await sek(0.3);
  const frei = (a, b) => a.x + a.w <= b.x + 1 || b.x + b.w <= a.x + 1 || a.y + a.h <= b.y + 1 || b.y + b.h <= a.y + 1;
  check(ort.text && ['zettel', 'zug', 'verkauf'].every((k) => ort[k] && frei(ort.text, ort[k])), '„Zug nach Wiesenau ist beladen“ steht frei neben Zettel, Verkauf und Zug', ort);
  check(ort.muenze, 'das Verkaufsschild zeigt die Stadtmünze', ort);
  l = await lage();
  check(l.tipp === 4 && l.beladen === 1 && !(await h.g(() => !!T.s().werkKarte?.active)), 'nach dem ersten beladenen Zug ist Jacki fertig', [l.tipp, l.beladen]);
  // Danach ruft der Fahrplan auch in der ersten Schicht.
  const ruft = await h.g(() => { const s = T.s(), vor = s.trains.filter((t) => t.state === 0).map((t) => t.at); s.trainChip?.emit('pointerdown'); __mess.schritt(1); return { vor, nach: s.trains.filter((t) => t.state === 0).map((t) => t.at) }; });
  check(ruft.vor.length > 0 && ruft.nach.every((at, i) => at < ruft.vor[i] - 1), 'nach dem ersten beladenen Zug ruft ein Tipp auf den Fahrplan den nächsten Zug', ruft);
}

// ---------- 2b. Erste Schicht: Ein Tipp auf den leuchtenden Fahrplan heißt „gesehen“ ----------
a = await tafel('erste-schicht-tipp', { n: 0, lauf: 0 });
{
  await los(1.5);
  await h.g(() => { const s = T.s(); s.unpack(s.items.find((i) => i.pack), null); T.sek(0.5); s.cook(s.items.find((i) => !i.pack), s.stations[0]); T.sek(0.3); });
  let l = await lage();
  const vor = l.zuege.map((z) => z[0]);
  check(l.tipp === 2 && await h.g(() => !!T.s().children.getByName('werk_rahmen')), 'der Fahrplan leuchtet', l.tipp);
  await h.g(() => { T.s().trainChip.emit('pointerdown'); __mess.schritt(2); });
  l = await lage();
  check(gleich(l.zuege.map((z) => z[0]), vor) && l.zuege.every((z) => z[1] === 0), 'Tipp auf den leuchtenden Fahrplan: Kein Zug rückt vor, die Vorbereitungszeit bleibt', [vor, l.zuege]);
  check(l.tipp === 3 && !(await h.g(() => !!T.s().werkKarte?.active || !!T.s().children.getByName('werk_rahmen'))), 'der Tipp zählt als gesehen: Karte und Leuchten sind weg', l.tipp);
  await h.g(() => { T.s().trainChip.emit('pointerdown'); T.sek(3); });
  l = await lage();
  check(gleich(l.zuege.map((z) => z[0]), vor) && l.zettel.every((z) => !z), 'auch weitere Tipps rufen nichts, kein Zug steht vor der Zeit da', l.zuege);
}

// ---------- 2c. Probelieferung abgebrochen (App zu): erste Tafel mit Kaution ----------
a = await tafel('tafel-erste-kaution', { n: 0, lauf: 1, bezahlt: 1, kasse: 100000 });
{
  await messen('tafel-erste-kaution', 5);
  const t = await h.g(() => __werk.werkTafelText());
  const saetze = t.split(/[.!?](?:\s|$)/).filter((x) => x.trim()).length;
  check(a.angebot.kaution > 0 && !a.angebot.probe && t.includes(await h.g(() => __werk.wk('Kaution: {0} Stadttaler', '').split(':')[0])), 'ohne abgerechnete Lieferung, aber Probe verbraucht: Die Tafel nennt die Kaution', [a.angebot.kaution, t]);
  check(t.includes(await wk('Zwei Züge verpasst? Dann platzt die Bestellung.')) && t.split('\n').length <= 4 && saetze <= 5, 'sie sagt, wodurch man verliert, in höchstens vier Zeilen und fünf Sätzen', [saetze, t]);
  check(!t.includes(await wk('Tipp auf den Fahrplan. Dann kommt der nächste Zug sofort.')), 'vom Zugrufen steht dort nichts, es geht in dieser Schicht auch noch nicht', t);
}

// ---------- 3. Eine ganze Lieferung: Kaution, Fahrplan, drei Züge, Glanz ----------
a = await tafel('lieferung', { kasse: 100000 });
{
  const kaution = a.angebot.kaution, lohn = a.angebot.lohn, zuege = a.angebot.zuege;
  check(kaution > 0 && a.kasse === 100000 && !a.offen, 'vor „Schicht starten“ ist die Kaution noch nicht bezahlt', [kaution, a.kasse]);
  const spaeter = await h.g(() => __werk.werkTafelText());
  check(spaeter.includes(await h.g(() => __werk.wk('Kaution: {0} Stadttaler', '').split('{')[0].split(':')[0])), 'ab der zweiten Lieferung nennt die Tafel die Kaution', spaeter);
  await messen('tafel-kaution', 5);
  await los(0);
  const gebucht = await h.g(() => { const e = __werk.echterStand(); const roh = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /^milchwerk-save-v2/.test(k) && !/vorher|slot/.test(k)))); return { kasse: e.stadt, offen: e.werk.offen, lauf: e.werk.lauf, bezahlt: e.werk.bezahlt, roh: { kasse: roh.stadt, offen: roh.werk?.offen, mode: roh.mode }, sand: __save() !== e, fix: __werk.fixWerk(roh.werk) }; });
  check(gebucht.kasse === 100000 - kaution && gebucht.offen?.kaution === kaution && gebucht.lauf === 4 && gebucht.bezahlt === 1, '„Schicht starten“: Kaution abgebucht, Lieferung offen, Lauf und Tag gezählt', gebucht);
  check(gebucht.roh.kasse === 100000 - kaution && gebucht.roh.offen?.lauf === 3 && gebucht.sand, 'gespeichert ist der echte Stand mit der offenen Lieferung, gespielt wird auf der Kopie', gebucht.roh);
  check(gebucht.fix.offen === null && gebucht.fix.verloren === kaution && gebucht.fix.geplatzt === 0 && gebucht.fix.siegel.wiesenau === undefined, 'würde die App jetzt neu geladen: Kaution weg, Siegel bleiben, geplatzt zählt nicht', gebucht.fix);
  await sek(1);
  let l = await lage();
  const milch = await h.g(() => T.s().products[0].id);
  check(l.zone.length === 2 && l.zone.every(([id, pack]) => id === milch && pack === 4), 'nur Milchpaletten in der Lieferzone', l.zone);
  // Der Fahrplan zeigt die nächsten zwei Züge mit Uhrzeit und Ladung.
  const uhr = (ab) => { const min = Math.round((480 + ab * 6) / 5) * 5; return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`; };
  const soll = (zz) => zz.flatMap((z) => [uhr(z.ab), ...z.zeilen.filter(([, n]) => n > 0).map(([, n]) => `×${n}`)]);
  check(gleich(l.plan, soll(zuege.slice(0, 2))), 'Fahrplan: die nächsten zwei Züge mit Uhrzeit und Anzahl je Ware', [l.plan, soll(zuege.slice(0, 2))]);
  const bilder = await h.g(() => T.s().trainChip.list.filter((o) => o.type === 'Image').map((o) => o.texture.key));
  check(gleich(bilder, zuege.slice(0, 2).flatMap((z) => z.zeilen.filter(([, n]) => n > 0).map(([id]) => `item_${id}`))), 'Fahrplan: je Zeile das Bild der Ware', bilder);
  await messen('fahrplan', 4);
  await spalten('Wiesenau');
  // Der Laster lädt ab, fährt weg und steht wieder da, wenn die nächste Milch kommen kann. Dann ist der Balken voll.
  const laster = () => h.g(() => { const s = T.s(); __mess.bild(); const w = T.recht(s.truck), b = T.recht(s.children.getByName('blick_werk')); return { da: w.x >= b.x && w.x + w.w < b.x + b.w / 3, weg: w.x + w.w <= b.x + 1, noch: +s.deliveryIn.toFixed(2), balken: s.balken[2].breit }; });
  await sek(3);
  let wagen = await laster();
  check(wagen.weg && wagen.noch > 2 && wagen.balken > 6 && wagen.balken < 130, 'drei Sekunden nach dem Abladen ist der Laster weg, der Balken füllt sich', wagen);
  // Nach 20 Sekunden: keine Laufkundschaft, nur weiter Milch.
  await sek(17);
  wagen = await laster();
  check(wagen.da && wagen.noch <= 1.5 && wagen.balken === 144, 'vor der nächsten Milch steht der Laster links im Fenster, der Balken ist voll', wagen);
  l = await lage();
  check(l.zettel.every((z) => !z) && l.zone.every(([id]) => id === milch), 'nach 20 Sekunden hängt kein Zettel da: Im Werk kauft niemand ein', l.zettel);
  check(l.zone.reduce((n, z) => n + (z[1] || 1), 0) === 8, 'liegt genug Milch da, bringt der Wagen keine neue', l.zone);
  // Der erste Zug fährt ein.
  await h.g(() => { const s = T.s(); T.sek(s.trains[0].at - (90 - s.timeLeft) + 0.1); });
  l = await lage();
  const z0 = zuege[0];
  const zettel = l.zettel.find(Boolean);
  check(zettel?.[0] === 'fracht0' && zettel[3] === z0.halt && Math.abs(zettel[2] - z0.halt) < 0.2, 'der Zug ist da: Der Balken des Ladezettels ist seine Haltezeit', zettel);
  check(zettel?.[5] === z0.zeilen.filter(([, n]) => n > 0).map(([id, n]) => `${id}×${n}`).join(' ') && zettel[4] === Math.round(lohn / zuege.length), 'auf dem Zettel steht die Ladung, er zahlt seinen Teil vom Lohn', zettel);
  check(l.bild && l.zuege[0][1] === 1 && gleich(l.plan, soll(zuege.slice(1, 3))), 'Zug am Gleis, der Fahrplan zeigt die nächsten zwei', [l.bild, l.plan]);
  // Das Schild steht mindestens anderthalb Sekunden voll da, der Zug rollt so lange ein.
  const steht = await h.g(() => { const s = T.s(), box = s.zugSchild; let n = 0; while (n < 100 && box?.active && box.alpha > 0.98 && n < 30) { __mess.schritt(1); n++; } return { n, da: !!box?.active && box.alpha > 0.98 }; });
  check(steht.n === 30 && steht.da, '„Zug nach … ist da!“ steht anderthalb Sekunden voll lesbar da', steht);
  await fenster('Zug am Gleis', { schild: true });
  await geldUndZettel('Zug am Gleis', 'wiesenau');
  // Der Zug hat hier sein eigenes feines Bild, auch wenn der Versand seines schon angelegt hat.
  const bild = await h.g(() => { const s = T.s(), t = s.trainImg.texture, v = s.textures.get('zug_werk'); return { key: t.key, breit: t.getSourceImage().width, versand: v.key === 'zug_werk' && v.get().width }; });
  check(bild.key === 'zug_werk_gross' && bild.breit >= 520 && bild.versand === 260, 'der Milchzug am Gleis ist fein gemalt, das Bild im Versand behält sein Maß', bild);
  await messen('zug-am-gleis', 6);
  // Antippen, solange etwas fehlt: nichts gebucht.
  await h.g(() => { T.s().tryServe(T.fracht()[0]); T.sek(0.2); });
  l = await lage();
  check(l.beladen === 0 && l.kasse === 0 && l.zettel.some(Boolean), 'fehlt noch etwas, belädt ein Tipp den Zug nicht', [l.beladen, l.kasse]);
  // Lob und Kombo stehen im rechten Drittel. Beim nächsten runden Zehner ruft jemand „Klasse!“.
  const lob = await h.g(() => {
    const s = T.s();
    T.sek(1);
    s.combo = 9; s.comboLeft = s.comboWindow;
    const p = s.products[0], fach = s.stockOf(p);
    s.spawn(p, 9, 300, 600, 300, 600, 0);
    const it = s.items.at(-1);
    s.tweens.killTweensOf(it);
    s.place(it, fach, fach.items.length, true);
    __mess.schritt(8);
    return { combo: s.combo, ruf: !!s.children.getByName('ruf'), x: s.comboText.x, soll: s.kartenX(2) };
  });
  check(lob.combo === 10 && lob.ruf && Math.abs(lob.x - lob.soll) < 2, 'zehnte Kombo: Lob und Kombo stehen im rechten Drittel der Pinnwand', lob);
  await fenster('Lob und Kombo');
  await h.foto(`${form}_${lang}_lob`);
  // Beladen. Zwei Tipps im selben Bild buchen nur einmal.
  const vor = await h.g(() => { T.fuelle(T.fracht()[0]); const s = T.s(), o = T.fracht()[0], v = s.stats.earned; s.tryServe(o); s.tryServe(o); T.sek(0.5); return { ein: s.stats.earned - v, pay: o.pay }; });
  l = await lage();
  check(l.beladen === 1 && l.zuege[0][1] === 2 && l.zuege[0][2] === 1 && vor.ein >= vor.pay && vor.ein <= Math.ceil(vor.pay * 1.56), 'beladen: ein Zug gezählt, einmal bezahlt (Lohn, Trinkgeld, Ordnungsbonus)', [l.beladen, vor]);
  check(l.herz === 2, 'beide Herzen sind noch da', l.herz);
  // Die anderen Züge: warten, füllen, antippen.
  for (let k = 1; k < zuege.length; k++) {
    await h.g((k) => { const s = T.s(); T.sek(Math.max(0, s.trains[k].at - (90 - s.timeLeft)) + 0.1); T.fuelle(T.fracht()[0]); s.tryServe(T.fracht()[0]); }, k);
  }
  l = await lage();
  check(l.beladen === zuege.length && l.laeuft && !l.ende, 'alle Züge beladen: Die Schicht läuft noch einen Augenblick', [l.beladen, l.laeuft]);
  const kasseSchicht = l.kasse;
  const e = await zumErgebnis();
  if (e) {
    const ab = e.r.abrechnung;
    const zahlt = Math.min(kasseSchicht, Math.ceil(lohn * 1.55));
    check(ab.gebucht && ab.sterne === 3 && e.r.beladen === zuege.length && e.r.zuege === zuege.length, 'Ergebnis im Versand: Glanzlieferung, alle Züge beladen', ab);
    check(ab.lohn === zahlt && ab.kautionZurueck === kaution && e.kasse === 100000 - kaution + zahlt + kaution, 'Stadtkasse: Lohn dazu, Kaution zurück, nichts doppelt', [e.kasse, ab.lohn, zahlt, kaution]);
    check(ab.siegel === 2 && e.werk.siegel.wiesenau === 2 && !e.werk.offen && e.werk.n === 4 && e.werk.glanz === 1, 'zwei Siegel, Lieferung geschlossen', e.werk);
    check(!e.sand, 'nach der Schicht gilt wieder der echte Spielstand');
    restGleich('Glanzlieferung', e.rest);
    // Das Ergebnis zweimal abholen bucht nicht noch einmal.
    const noch = await h.g(() => { const r = __werk.werkAbrechnung({ beladen: 3, soured: 0, wrong: 0, lohn: 99999 }); return { kasse: __save().stadt, siegel: __save().werk.siegel.wiesenau, gleich: !!r }; });
    check(noch.kasse === e.kasse && noch.siegel === 2, 'eine zweite Abrechnung bucht nichts mehr', noch);
  }
}

// ---------- 4. Verpasst, zwei Herzen, geplatzt ----------
a = await tafel('geplatzt', { kasse: 100000 });
{
  const kaution = a.angebot.kaution;
  await los(0);
  await h.g(() => { const s = T.s(); T.sek(s.trains[0].at + s.trains[0].halt - 0.3); });
  let l = await lage();
  check(l.herz === 2 && l.zettel.some(Boolean), 'kurz vor der Abfahrt steht der Zug noch da', l.zettel);
  await sek(0.6);
  l = await lage();
  check(l.herz === 1 && l.zuege[0][1] === 2 && l.zuege[0][3] === 1 && l.beladen === 0 && l.zettel.every((z) => !z) && l.laeuft, 'Zug leer abgefahren: ein Herz weg, die Schicht läuft weiter', l);
  const satz = await h.g(() => __mess.alles().filter((o) => o.type === 'Text').map((o) => o.text));
  check(satz.includes(await wk('Zug abgefahren!')) && !satz.some((t) => /Kundschaft weg|Customer|cliente|Покупател/i.test(t)), 'dazu der Satz „Zug abgefahren!“, nichts von Kundschaft', satz.slice(-6));
  // Der zweite verpasste Zug lässt die Bestellung platzen.
  await h.g(() => { const s = T.s(); T.sek(s.trains[1].at + s.trains[1].halt - (90 - s.timeLeft) + 0.3); });
  const e = await zumErgebnis();
  if (e) {
    const ab = e.r.abrechnung;
    check(ab.sterne === 0 && ab.lohn === 0 && ab.kautionWeg === kaution && e.kasse === 100000 - kaution, 'zwei Züge verpasst: geplatzt, kein Lohn, Kaution weg', [ab, e.kasse]);
    check(e.werk.geplatzt === 1 && e.werk.siegel.wiesenau === undefined || e.werk.siegel.wiesenau === 0, 'am Stufenboden bleibt es bei null Siegeln', e.werk.siegel);
    restGleich('geplatzt', e.rest);
  }
}

// ---------- 5. Drehen mitten in der Schicht, bei stehendem Zug ----------
a = await tafel('drehen', { stufe: 3 });
{
  await los(0);
  await h.g(() => { const s = T.s(); T.sek(s.trains[0].at + 2); T.lege(s.products[1].id, 2, 6); T.s().unpack(s.items.find((i) => i.pack), null); T.sek(0.4); });
  const vor = await lage();
  const faecher = () => h.g(() => T.s().shelves.map((sh) => [sh.product.id, sh.items.map((i) => i.life)]));
  const f1 = await faecher();
  check(vor.zettel.some(Boolean) && vor.bild, 'vor dem Drehen steht ein Zug am Gleis', vor.zettel);
  await drehen(andere);
  let l = await lage();
  check(l.key === 'Game' && l.laeuft && Math.abs(l.zeit - vor.zeit) < 0.6 && l.herz === vor.herz, 'gedreht: Die Schicht läuft an derselben Stelle weiter', [l.zeit, vor.zeit]);
  check(gleich(l.zuege.map((z) => z.slice(1)), vor.zuege.map((z) => z.slice(1))) && l.zettel.filter(Boolean).length === 1 && l.zettel.find(Boolean)[0] === 'fracht0' && Math.abs(l.zettel.find(Boolean)[2] - vor.zettel.find(Boolean)[2]) < 0.6,
    'der Zug steht noch da, sein Zettel hat dieselbe Haltezeit', [l.zettel, vor.zettel]);
  check(l.bild && l.plan?.length > 0 && gleich(await faecher(), f1) && gleich(l.zone.map((z) => z.slice(0, 2)).sort(), vor.zone.map((z) => z.slice(0, 2)).sort()), 'Zug im Fenster, Fahrplan, Regale und Lieferzone sind wieder da', [l.bild, l.plan]);
  await messen('gedreht', 4);
  await fenster('gedreht');
  await spalten('gedreht');
  await geldUndZettel('gedreht', 'wiesenau');
  const imAnderen = await h.g(() => ({ quer: __mess.groesse().w > __mess.groesse().h }));
  check(imAnderen.quer === hoch, 'das Bild steht im anderen Format');
  // Im anderen Format beladen, zurückdrehen, weiter.
  await h.g(() => { T.fuelle(T.fracht()[0]); T.s().tryServe(T.fracht()[0]); T.sek(0.3); });
  await drehen(FORMEN[form]);
  l = await lage();
  check(l.beladen === 1 && l.zuege[0][1] === 2 && l.herz === 2 && !l.bild, 'zurückgedreht: ein Zug beladen, nichts doppelt', [l.beladen, l.zuege]);
  // Drehen im Augenblick nach dem letzten Zug: Die Schicht endet trotzdem.
  await h.g(() => { const s = T.s(); for (let k = 1; k < s.trains.length; k++) { T.sek(Math.max(0, s.trains[k].at - (90 - s.timeLeft)) + 0.1); T.fuelle(T.fracht()[0]); s.tryServe(T.fracht()[0]); } T.sek(0.2); });
  await drehen(andere);
  const e = await zumErgebnis();
  if (e) {
    check(e.r.abrechnung.sterne === 3 && e.r.beladen === e.r.zuege, 'nach dem letzten Zug gedreht: Die Lieferung wird trotzdem abgerechnet, einmal', e.r.abrechnung);
    restGleich('Drehen', e.rest);
  }
  await drehen(FORMEN[form]);
}

// ---------- 6. Pause, Zurück-Taste, App-Wechsel, Tag abbrechen ----------
a = await tafel('pause', { kasse: 100000 });
{
  const kaution = a.angebot.kaution;
  await los(5);
  const t0 = (await lage()).zeit;
  const p = await h.g(() => { const ok = __zurueck(); __mess.schritt(4); return { ok, pause: T.s().paused }; });
  check(p.pause, 'die Zurück-Taste in der Schicht öffnet die Pause', p);
  await sek(3);
  let l = await lage();
  check(Math.abs(l.zeit - t0) < 0.3 && l.pause, 'in der Pause steht die Uhr', [l.zeit, t0]);
  // App-Wechsel mit offener Pause und zurück: nichts gebucht, nichts verloren.
  const app = await h.g(() => {
    const zeig = (v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); Object.defineProperty(document, 'hidden', { value: v === 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
    zeig('hidden'); __mess.schritt(4); zeig('visible'); __mess.schritt(4);
    const e = __werk.echterStand();
    return { offen: !!e.werk.offen, kasse: e.stadt, key: T.s().scene.key, sand: __werk.sondertag()?.kind };
  });
  check(app.offen && app.kasse === 100000 - kaution && app.key === 'Game' && app.sand === 'werk', 'App-Wechsel und zurück: Die Lieferung ist noch offen, nichts gebucht', app);
  // Drehen in der Pause: danach geht es weiter.
  await drehen(andere);
  await drehen(FORMEN[form]);
  await h.g(() => { T.druck('einstellungen-fertig'); __mess.schritt(6); });
  await sek(2);
  l = await lage();
  check(l.laeuft && !l.pause && l.zeit > t0 + 1 && l.zeit < t0 + 4, '„Weiterspielen“: Die Schicht läuft weiter', [l.zeit, t0, l.laeuft]);
  // App-Wechsel mitten in der Schicht.
  await h.g(() => { const zeig = (v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); Object.defineProperty(document, 'hidden', { value: v === 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }; zeig('hidden'); zeig('visible'); __mess.schritt(10); });
  l = await lage();
  check(l.key === 'Game' && l.laeuft && l.herz === 2, 'App-Wechsel mitten in der Schicht: Sie läuft einfach weiter', l);
  // Tag abbrechen: Es wird gefragt, mit dem Satz der Werkschicht.
  const frage = await h.g(() => { T.s().pause(); __mess.schritt(4); const knopf = T.texte(T.s().children.getByName('tag-abbrechen'))[0]; T.druck('tag-abbrechen'); __mess.schritt(8); return { knopf, tag: __sichern.tr('Tag abbrechen'), texte: __mess.texte().map((t) => t.text), kasse: __werk.echterStand().stadt, offen: !!__werk.echterStand().werk.offen, key: T.s().scene.key }; });
  check(frage.texte.includes(await wk('Lieferung abbrechen?')) && frage.texte.includes(await wk('Dann platzt die Bestellung.')) && frage.offen && frage.key === 'Game', '„Schicht abbrechen“ fragt nach: „Lieferung abbrechen?“ „Dann platzt die Bestellung.“', frage.texte);
  check(frage.knopf === await wk('Schicht abbrechen') && !frage.texte.some((t) => t.includes(frage.tag)), 'im Pausenmenü heißt der Knopf „Schicht abbrechen“, von einem Tag ist nicht die Rede', [frage.knopf, frage.tag]);
  const klein = (await h.g(() => __mess.texte())).filter((t) => t.punkte < SCHRIFT - 0.05);
  check(!klein.length, 'die Nachfrage ist lesbar', klein.map((t) => [t.text, t.punkte]));
  await h.foto(`${form}_${lang}_abbrechen`);
  // „Zurück“ in der Nachfrage: nichts passiert.
  const doch = await h.g(() => { T.druck('abbruch-zurueck'); __mess.schritt(6); return { key: T.s().scene.key, offen: !!__werk.echterStand().werk.offen, pause: T.s().paused }; });
  check(doch.key === 'Game' && doch.offen && doch.pause, '„Zurück“ in der Nachfrage: Die Schicht ist noch da', doch);
  await h.g(() => { T.druck('tag-abbrechen'); __mess.schritt(8); T.druck('abbruch-ja'); __mess.schritt(6); });
  const e = await zumErgebnis();
  if (e) {
    const ab = e.r.abrechnung;
    check(ab.sterne === 0 && ab.kautionWeg === kaution && e.kasse === 100000 - kaution && !e.werk.offen && e.werk.geplatzt === 1, 'abgebrochen: geplatzt, Kaution weg, Lieferung geschlossen', [ab, e.kasse]);
    restGleich('Abbruch', e.rest);
  }
}

// ---------- 7. Zug rufen, zwei Züge zur gleichen Zeit ----------
a = await tafel('zug-rufen', { stufe: 3 });
{
  await los(3);
  const vor = await lage();
  const ruf = () => h.g(() => { const c = T.s().trainChip; c.emit('pointerdown'); __mess.schritt(1); });
  await ruf();
  let l = await lage();
  const delta = vor.zuege[0][0] - l.zuege[0][0];
  check(delta > 1 && Math.abs(l.zuege[0][0] - (l.zeit + 0.95)) < 0.2 && l.zuege.every((z, i) => Math.abs(vor.zuege[i][0] - z[0] - delta) < 0.01), 'Tipp auf den Fahrplan: Der nächste Zug kommt in einer Sekunde, alle rücken gleich weit vor', [vor.zuege, l.zuege]);
  // Noch ein Tipp, bevor er da ist: nichts ändert sich.
  await ruf();
  check(gleich((await lage()).zuege, l.zuege), 'ein zweiter Tipp gleich danach ändert nichts');
  await sek(1.2);
  l = await lage();
  check(l.zuege[0][1] === 1 && l.zettel.filter(Boolean).length === 1, 'der gerufene Zug steht da', l.zuege);
  // Ein Tipp auf den Zug selbst ruft nichts: nicht am Dach, wo hochkant die Tippfläche des Fahrplans liegt, und nicht in der Mitte.
  await sek(0.6);
  const g0 = await gleisplan();
  if (hoch) check(g0.plan.y + g0.plan.h > g0.zug.y + g0.zug.h * 0.33, 'hochkant reicht die Tippfläche des Fahrplans über das Dach des Zugs', [g0.plan, g0.zug]);
  for (const [x, y] of [[0.5, 0.33], [0.12, 0.2], [0.9, 0.4], [0.5, 0.6]]) await tippe(g0.zug.x + g0.zug.w * x, g0.zug.y + g0.zug.h * y);
  const g1 = await gleisplan();
  check(gleich(g1.an, g0.an), 'ein Tipp auf den Zug am Gleis ruft keinen weiteren Zug', [g0.an, g1.an]);
  // Steht einer da, darf man den nächsten dazurufen: zwei Züge zur gleichen Zeit. Die Pille selbst liegt frei, ihr unterer Rand auch.
  await tippe(g0.pille.x + g0.pille.w / 2, g0.pille.y + g0.pille.h - 3);
  check((await gleisplan()).an[0] < g0.an[0] - 1, 'ein Tipp auf den Fahrplan ruft ihn auch bei stehendem Zug', g0.pille);
  await sek(1.2);
  l = await lage();
  check(l.zuege[0][1] === 1 && l.zuege[1][1] === 1 && l.zettel.filter(Boolean).length === 2 && l.bild, 'noch einmal gerufen: Zwei Züge stehen zugleich da, jeder mit seinem Zettel', [l.zuege, l.zettel]);
  await messen('zwei-zuege', 8);
  await sek(0.6);
  await fenster('zwei Züge', { schild: true });
  // Gedreht, während ein Schild steht: Sein Satz kommt wieder, sonst erklärt nichts den zweiten Zettel.
  const s0 = await gleisplan();
  check(s0.satz.includes(await wk('Noch ein Zug wartet!')), 'zwei Züge: „Noch ein Zug wartet!“ steht oder kommt noch', s0.satz);
  await drehen(andere);
  const s1 = await gleisplan();
  check(gleich(s1.satz, s0.satz), 'nach dem Drehen stehen dieselben Schilder an', [s0.satz, s1.satz]);
  await sek(0.3);
  await fenster('zwei Züge gedreht', { schild: true });
  await drehen(FORMEN[form]);
  check(gleich((await gleisplan()).satz, s0.satz), 'zurückgedreht auch', s0.satz);
  await sek(4);
  check(!(await gleisplan()).satz.length, 'danach sind sie gelesen und weg');
  // Ein dritter kommt nicht dazu.
  const zwei = l.zuege;
  await ruf();
  check(gleich((await lage()).zuege, zwei), 'solange zwei Züge stehen, ruft ein Tipp keinen dritten');
  // Beide beladen: jeder zählt einmal, der Zug im Fenster fährt erst nach dem zweiten.
  await h.g(() => { const [x] = T.fracht(); T.fuelle(x); T.s().tryServe(x); T.sek(0.3); });
  l = await lage();
  check(l.beladen === 1 && l.bild && l.zettel.filter(Boolean).length === 1, 'der erste ist beladen, der zweite steht noch am Gleis', [l.beladen, l.bild]);
  // Der erste rollt weg, erst dahinter kommt der zweite. Nie liegen zwei Züge übereinander.
  const gleis = await h.g(() => {
    const s = T.s(); let eng = 0, zwei = 0;
    for (let i = 0; i < 64; i++) {
      __mess.schritt(1);
      const z = s.children.list.filter((o) => o.name === 'milchzug').map((o) => T.recht(o)).sort((a, b) => a.x - b.x);
      if (z.length > 1) { zwei++; if (z[0].x + z[0].w > z[1].x + 1) eng++; }
    }
    return { eng, zwei };
  });
  check(gleis.zwei > 5 && !gleis.eng, 'der zweite Zug rollt ein, während der erste wegfährt, ohne ihn zu berühren', gleis);
  await fenster('zweiter Zug am Gleis');
  await h.g(() => { const [x] = T.fracht(); T.fuelle(x); T.s().tryServe(x); T.s().tryServe(x); T.sek(0.3); });
  l = await lage();
  check(l.beladen === 2 && !l.bild && l.herz === 2, 'beide beladen, zwei Züge gezählt', [l.beladen, l.bild]);
  // Der beladene Zug steht noch einen Augenblick im Fenster. Auch auf ihm ruft ein Tipp nichts.
  const g2 = await gleisplan();
  await tippe(g2.zug.x + g2.zug.w / 2, g2.zug.y + g2.zug.h * 0.33);
  check(g2.an.length > 0 && gleich((await gleisplan()).an, g2.an), 'ein Tipp auf den Zug, der gleich abfährt, ruft auch keinen', g2);
  // Rest rufen und beladen: Wer schnell ist, ist früher fertig.
  for (let k = 2; k < l.zuege.length; k++) { await ruf(); await h.g(() => { T.sek(1.2); const [x] = T.fracht(); T.fuelle(x); T.s().tryServe(x); T.sek(0.2); }); }
  l = await lage();
  check(l.beladen === l.zuege.length && l.zeit < 40 && l.plan === null, 'alle Züge gerufen und beladen: fertig lange vor 17 Uhr, der Fahrplan ist leer', [l.beladen, l.zeit, l.plan]);
  const e = await zumErgebnis();
  if (e) { check(e.r.abrechnung.sterne === 3 && e.r.beladen === e.r.zuege, 'Ergebnis: Glanzlieferung', e.r.abrechnung); restGleich('Zug rufen', e.rest); }
}

// ---------- 8. Letzte Sekunde, saure Ware, volle Hand, leere Lieferzone, Kniffelig ----------
a = await tafel('letzte-sekunde', { hard: true, kasse: 100000 });
{
  await los(1.5);
  // Leere Lieferzone: Nachschub nach anderthalb Sekunden, solange Züge ausstehen.
  let l = await h.g(() => { const s = T.s(); for (const it of [...s.items]) s.trash(it); T.sek(0.3); const leer = s.items.length; const warte = s.deliveryIn; T.sek(1.6); return { leer, warte, zone: s.items.map((i) => [i.product.id, i.pack]), hard: __werk.echterStand().hard, geduld: s.m.patience, fines: s.m.fines }; });
  check(l.leer === 0 && l.warte <= 1.5 && l.zone.length === 2 && l.zone.every((z) => z[1] === 4), 'leere Lieferzone: Nach anderthalb Sekunden bringt der Wagen zwei Paletten', l);
  check(l.hard === true && l.fines === false, '„Kniffelig“ im echten Spiel ändert die Werkschicht nicht: keine Strafen', l);
  // Saure Ware zählt nicht für den Zettel. Mehr als eine saure kostet den Glanz.
  const sauer = await h.g(() => {
    const s = T.s();
    T.sek(s.trains[0].at - (90 - s.timeLeft) + 0.2);
    const o = T.fracht()[0];
    T.fuelle(o, 1);
    const fertigVor = o.ready;
    T.sek(Math.ceil((90 - s.timeLeft) / 10) * 10 - (90 - s.timeLeft) + 0.1);
    return { fertigVor, fertig: o.ready, sauer: s.stats.soured, max: o.max, halt: s.trains[0].halt };
  });
  check(sauer.fertigVor && !sauer.fertig && sauer.sauer >= 2, 'zur vollen Stunde wird alte Ware sauer: Der Zettel ist nicht mehr fertig', sauer);
  check(sauer.max === sauer.halt, 'Kniffelig kürzt die Haltezeit nicht', sauer);
  // Volle Hand am Ende: Ware in der Hand, ein Zug steht, die Uhr läuft ab.
  l = await h.g(() => {
    const s = T.s();
    T.fuelle(T.fracht()[0]); s.tryServe(T.fracht()[0]);
    const fach = s.shelves.find((sh) => sh.items.length) ?? s.stockOf(s.products[0]);
    if (!fach.items.length) T.lege(fach.product.id, 2, 9);
    // Zwei Finger halten je ein Stück aus dem Fach.
    for (let k = 0; k < 2 && fach.items.length; k++) { const it = fach.items.pop(); it.origin = { shelf: fach, index: fach.items.length }; it.shelf = null; it.st = 'drag'; s.hand.push(it); }
    s.timeLeft = 0.4;
    const stehend = s.trains.filter((t) => t.state === 1).length, offen = s.trains.filter((t) => t.state === 0).length;
    T.sek(0.3);
    return { hand: s.hand.length, beladen: s.stats.fracht, stehend, offen, zuege: s.trains.length };
  });
  check(l.hand === 2 && l.beladen === 1 && l.offen > 0, 'letzte Sekunde: ein Zug beladen, Ware in der Hand, Züge stehen noch aus', l);
  const e = await zumErgebnis();
  if (e) {
    const ab = e.r.abrechnung;
    check(e.r.beladen === 1 && ab.gebucht && ab.sterne === (e.r.zuege - 1 >= 2 ? 0 : 1), 'die Uhr läuft ab: Züge, die nicht beladen sind, zählen als verpasst', [e.r.beladen, e.r.zuege, ab.sterne]);
    check(!e.werk.offen && e.werk.n === 4, 'abgerechnet wird genau einmal', e.werk);
    const hard = await h.g(() => __save().hard);
    check(hard === true, '„Kniffelig“ ist nach der Schicht noch an');
    restGleich('letzte Sekunde', e.rest);
  }
}

// ---------- 9. Die Besonderheiten der Städte ----------
for (const [stadt, regel] of [['muehlbach', ''], ['neumarkt', ''], ['sonnental', 'frisch'], ['hafenbrueck', 'menge'], ['bergried', 'reif'], ['kronstadt', 'takt']]) {
  a = await tafel(stadt, { stadt, stufe: 2 });
  const info = await h.g((stadt) => {
    const st = __werk.stadtVon(stadt), s = T.s();
    return { art: __werk.zettelArt(st), basis: st.basis, sorten: s.products.map((p) => p.id), soll: __werk.werkSorten(__werk.RANGES?.[st.basis] ?? { main: s.products[0].id, machines: s.stations.map((x) => ({ makes: x.product.id })) }), modus: { id: s.m.id, fein: !!s.m.fein, bahn: !!s.m.bahn, bio: !!s.m.bio, gross: !!s.m.gross, regulars: !!s.m.regulars, hearts: !!s.m.hearts, rent: !!s.m.rent }, halt: s.trains.map((t) => t.halt), stufe: __werk.stufeFuer(st, 2).halt, satz: __werk.wk(st.satz), tafel: __werk.werkTafelText(), wand: s.raum, zug: null };
  }, stadt);
  check(info.modus.id === info.basis && gleich(info.sorten, info.soll) && info.modus.hearts && !info.modus.bio && !info.modus.gross && !info.modus.regulars && !info.modus.rent && info.modus.fein === (regel === 'reif'),
    `${stadt}: Werkhalle mit den Sorten des Markts, ohne dessen Kundschaft`, info.modus);
  check(info.tafel.startsWith(info.satz), `${stadt}: Die Tafel beginnt mit dem Satz der Stadt`, info.tafel);
  await messen(`tafel-${stadt}`, 5);
  await los(1.5);
  await spalten(stadt);
  if (regel === 'takt') check(info.halt.every((x) => x <= info.stufe + 1e-9) && info.stufe === 14 * 0.75, 'Kronstadt: Die Züge halten nur drei Viertel so lang', [info.halt, info.stufe]);
  if (regel === 'menge') {
    const z = a.angebot.zuege.map((x) => x.zeilen.filter(([, n]) => n > 0));
    check(z.every((x) => x.length === 2 && x[0][1] <= 8), 'Hafenbrück: jeder Zug lädt eine Werksorte in Menge und Milch', z);
    const plan = (await lage()).plan;
    check(plan.length === 6, 'Hafenbrück: Der Fahrplan zeigt je Zug eine Sorte und die Milch', plan);
  }
  // Ein Stück aus dem Gerät: Haltbarkeit der Stadt, direkt ins Fach.
  const stueck = await h.g(() => { const s = T.s(); s.unpack(s.items.find((i) => i.pack), null); T.sek(0.5); const st = s.stations[0]; s.cook(s.items.find((i) => !i.pack), st); T.sek(st.def.seconds + 0.3); const f = s.stockOf(st.product); return { n: f.items.length, life: f.items[0]?.life, ripe: f.items[0]?.ripe, sorte: st.product.id, sek: st.def.seconds }; });
  check(stueck.n === 1 && stueck.life === (regel === 'reif' ? 8 : 6), `${stadt}: Ein Stück aus dem Gerät steht im Fach und hält ${regel === 'reif' ? 8 : 6} Stunden`, stueck);
  await h.g(() => { const s = T.s(); T.sek(s.trains[0].at - (90 - s.timeLeft) + 0.2); });
  let l = await lage();
  const zettel = l.zettel.find(Boolean);
  check(zettel?.[1] === info.art, `${stadt}: Ladezettel der Art „${info.art}“`, zettel);
  await fenster(stadt, { zug: false, schild: true });
  await geldUndZettel(stadt, stadt);
  if (regel === 'frisch') {
    const f = await h.g(() => {
      const s = T.s(), o = T.fracht()[0];
      T.fuelle(o, 4); const alt = o.ready;
      T.fuelle(o, 5); const frisch = o.ready;
      // Das Älteste, das noch taugt, fährt mit: Ein frischeres Stück bleibt für den nächsten Zug.
      const n0 = o.needs[0], fach = s.stockOf(n0.product);
      T.lege(n0.product.id, 1, 6);
      s.updateOrders(0);
      s.tryServe(o); T.sek(0.5);
      // Für den Wagen zählt nur Milch, die länger als fünf Stunden hält.
      for (const it of s.items) if (!it.sour) it.life = 5;
      const milch = s.items.reduce((n, it) => n + (it.pack || 1), 0);
      s.deliveryIn = 0.05; T.sek(0.6);
      return { alt, frisch, rest: fach.items.map((i) => i.life), beladen: s.stats.fracht, milch, danach: s.items.reduce((n, it) => n + (it.pack || 1), 0) };
    });
    check(!f.alt && f.frisch, 'Sonnental: Ware mit gelbem Kreis (4 Stunden) zählt nicht, mit grünem (5 Stunden) schon', f);
    check(f.beladen === 1 && gleich(f.rest, [6]), 'Sonnental: Der Zug lädt das Älteste, das noch taugt, das Frischeste bleibt', f.rest);
    check(f.danach > f.milch, 'Sonnental: Liegt nur noch Milch mit fünf Stunden da, bringt der Wagen frische', [f.milch, f.danach]);
  } else if (regel === 'reif') {
    const r = await h.g(() => {
      const s = T.s(), o = T.fracht()[0];
      const kaese = o.needs.filter((n) => n.product.ripens);
      for (const n of o.needs) { const fa = s.stockOf(n.product); for (const it of [...fa.items]) { fa.items.splice(fa.items.indexOf(it), 1); it.destroy(); } T.lege(n.product.id, n.n, 8, 0); }
      s.updateOrders(0);
      const jung = o.ready;
      const t0 = 90 - s.timeLeft;
      let nach = 0;
      for (let k = 0; k < 500 && !o.ready && s.orders.includes(o); k++) { o.patience = 9; __mess.schritt(1); nach = 90 - s.timeLeft - t0; s.updateOrders(0); }
      const reife = kaese.map((n) => s.stockOf(n.product).items.map((i) => i.ripe));
      const punkte = kaese.flatMap((n) => s.stockOf(n.product).items.map((i) => [i.reifPunkt?.getData('farbe') === 0xe7ad21, !!i.ripeTag]));
      const vor = s.stats.earned;
      s.tryServe(o); T.sek(0.3);
      return { punkte, kaese: kaese.map((n) => n.product.id), jung, nach: +nach.toFixed(2), reife, fertig: s.stats.fracht, takt: s.effekt.reife, ein: s.stats.earned - vor, pay: o.pay };
    });
    check(r.kaese.length > 0 && !r.jung && r.takt === 2, 'Bergried: Junger Käse zählt nicht, er reift doppelt so schnell', r);
    check(r.nach > 15 && r.nach <= 20.5 && r.fertig === 1, 'Bergried: Nach höchstens 20 Sekunden im Regal ist der Käse reif, der Zug wird beladen', r);
    check(r.punkte.length > 0 && r.punkte.every(([gold, mehr]) => gold && !mehr), 'Bergried: Am reifen Käse sitzt der goldene Punkt vom Ladezettel, kein Aufschlag', r.punkte);
    check(r.ein <= Math.ceil(r.pay * 1.56), 'Bergried: Gereifter Käse bringt im Werk keinen Aufschlag', [r.ein, r.pay]);
    await h.g(() => { const s = T.s(); T.sek(Math.max(0, s.trains[1].at - (90 - s.timeLeft)) + 0.3); T.fuelle(T.fracht()[0]); for (const it of [...s.items]) if (it.sour || (!it.pack && it.life < 4)) s.trash(it); T.sek(0.6); });
    await messen('bergried-reifer-kaese', 6);
  } else {
    const n = await h.g(() => { const s = T.s(), o = T.fracht()[0]; T.fuelle(o, 1); const ok = o.ready; s.tryServe(o); T.sek(0.3); return { ok, beladen: s.stats.fracht }; });
    check(n.ok && n.beladen === 1, `${stadt}: Ware mit einer Stunde Rest wird noch geladen`, n);
  }
  // Abbrechen, damit der nächste Fall frisch beginnt: Die Lieferung ist geschlossen.
  const zu = await h.g(() => { T.s().pause(); __mess.schritt(4); T.druck('tag-abbrechen'); __mess.schritt(8); T.druck('abbruch-ja'); __mess.schritt(8); return { key: T.s().scene.key, offen: !!__save().werk.offen, sand: __werk.sondertag(), rest: T.rest() }; });
  check(zu.key === 'Werk' && !zu.offen && !zu.sand, `${stadt}: abgebrochen und zurück im Versand`, zu);
  restGleich(stadt, zu.rest);
}

// ---------- 10. Die vierte Lieferung am Tag und ein normaler Tag danach ----------
a = await tafel('freie-fahrt', { bezahlt: 3, kasse: 100 });
{
  check(a.angebot.frei && a.angebot.kaution === 0 && a.angebot.lohn === Math.round(20000 * 0.1), 'vierte Lieferung am Tag: Freie Fahrt, ein Zehntel Lohn, keine Kaution', a.angebot);
  await los(0);
  const z = await h.g(() => { const s = T.s(); T.sek(s.trains[0].at + 0.2); return { pay: T.fracht()[0].pay, kasse: __werk.echterStand().stadt, n: s.trains.length }; });
  check(z.pay === Math.round(a.angebot.lohn / z.n) && z.kasse === 100, 'jeder Zug zahlt seinen Teil vom Zehntel, die Stadtkasse bleibt unberührt', z);
  await h.g(() => { T.s().pause(); __mess.schritt(4); T.druck('tag-abbrechen'); __mess.schritt(8); T.druck('abbruch-ja'); __mess.schritt(8); });
  // Danach ein normaler Tag im Bahnhofsmarkt: eigene Züge, Pendler, nichts vom Werk.
  await h.zurueck();
  const tag = await h.g(() => {
    __mess.nach('Game', {});
    __mess.schritt(6);
    const s = T.s();
    s.spawnOrder();
    const o = s.orders.find(Boolean);
    return { muenze: s.coin.texture.key, gesicht: !!o?.cust, papier: o?.bg.texture?.key, breit: s.shelves.map((f) => f.mass.cols).join(), truck: [s.truck.scaleX, !!s.truck.mask], key: s.scene.key, werk: s.imWerk, sand: __werk.sondertag(), zuege: s.trains.map((t) => [t.hour, !!t.fracht]), herz: s.hearts, bahn: !!s.m.bahn, name: s.m.name, raum: s.raum, stats: 'fracht' in s.stats, sorten: s.products.length };
  });
  check(tag.key === 'Game' && !tag.werk && !tag.sand && tag.bahn && tag.zuege.length >= 3 && tag.zuege.every((z) => !z[1]) && !tag.stats && tag.raum === null && tag.sorten > 4,
    'ein normaler Tag am Bahnhof danach: eigene Züge mit Pendlern, nichts von der Werkschicht', tag);
  check(tag.muenze === 'coin' && tag.gesicht && tag.papier?.startsWith('bestellung_') && /^4(,4)*$/.test(tag.breit) && tag.truck[0] === 1 && !tag.truck[1], 'im Laden bleibt alles, wie es war: Münze, Gesicht auf dem Zettel, vier Plätze je Reihe, der große Laster', tag);
}

check(!h.fehler.length, 'kein Fehler in der Seite', h.fehler.slice(0, 5));
await h.zu();
console.log(bad ? `${bad} FEHLER` : 'ALLES OK');
process.exit(bad ? 1 : 0);
