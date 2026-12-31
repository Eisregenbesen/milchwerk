// Im Laden endet kein Text mit „…“, weil er nicht hinpasst (seit 0.99.54). `fitLesbar` schneidet erst ab, wenn auch der kurze Name zu
// lang ist. Dann fehlt oft genau das Wichtige: der Wunsch auf dem Zettel, der Betrag am Verkauf, die Prozentzahl der Kontrolle.
//   zettel    Titel aller Bestellungen, Wünsche der Stammkundschaft, Rosas Bestellserie bis Tag 1000. Gekürzt fällt der Name weg, nie der Wunsch.
//   karten    Jede Tageskarte und jede Doppelkarte in jedem Markt.
//   schilder  Schaufenster: Kreidetafel, Sondertag, Kontrollschild und Tipp in allen Mischungen. Kontrolle und Sondertag sind immer da.
//   verkauf   Jeder Zuschlag mit vierstelligem Betrag, dazu ein echter Verkauf mit Ordnungsbonus.
//   tag       Starttafel und ein laufender Tag in jedem Markt, auf jedem Schritt gelesen.
//   finger    Jackis Finger bei „Selbst gemacht“ liegt ganz im Bild.
// Was am Ende ein Leerzeichen vor den Punkten hat („Wird Butter …“), ist so gemeint und zählt nicht.
//   node tests/abgeschnitten.mjs <port|gross|kurz|land> <de|en|es|ru|alle> [teile mit Komma]     Endet mit „ALLES OK“.
import { MAERKTE, SPRACHEN, FORMEN, oeffne, schicht } from './_orte.mjs';

const [form = 'port', sprache = 'de', teile = 'zettel,karten,schilder,verkauf,tag,finger'] = process.argv.slice(2);
const TEILE = ['zettel', 'karten', 'schilder', 'verkauf', 'tag', 'finger'];
const was = teile.split(',');
if (!FORMEN[form]) throw Error(`Form „${form}“ gibt es nicht`);
for (const t of was) if (!TEILE.includes(t)) throw Error(`„${t}“ gibt es nicht: ${TEILE.join(', ')}`);
const sprachen = sprache === 'alle' ? SPRACHEN : sprache.split(',');
for (const l of sprachen) if (!SPRACHEN.includes(l)) throw Error(`Sprache „${l}“ gibt es nicht`);

const h = await oeffne(form);
const funde = new Set();
let geprueft = 0;
const fund = (wo, text) => funde.add(`${wo}: ${text}`);
/** Hilfen in der Seite: alle sichtbaren Schriften unter einem Ding, und ob eine davon abgeschnitten ist. */
const hilfen = () => {
  const ab = (t) => /[^\s…]…/.test(t);
  const schrift = (o, da = []) => {
    if (o.type === 'Text' && o.text) {
      let zu = !o.visible, a = o.alpha;
      for (let p = o.parentContainer; p; p = p.parentContainer) { zu ||= !p.visible; a *= p.alpha; }
      if (!zu && a > 0.05) da.push(o.text);
    }
    for (const k of o.list ?? []) schrift(k, da);
    return da;
  };
  const weiter = () => __mess.szene().children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input)?.emit('pointerdown', __game.input.activePointer);
  window.__ab = { ab, schrift, weiter, alle: () => __mess.szene().children.list.flatMap((o) => schrift(o)).filter(ab) };
};

async function zettel(lang) {
  const r = await h.g(() => {
    const s = __mess.szene(), { tr } = __funde, { mt } = __meister, { ut } = __ueberraschung;
    const leer = () => { for (const o of s.orders) if (o) o.box.destroy(); s.orders = [null, null, null]; };
    const titel = (o) => o.box.list.filter((x) => x.type === 'Text').map((x) => x.text)[0];
    const lege = (kind, title) => { leer(); return [title, titel(s.addOrder({ slot: 0, max: 99, patience: 99, face: 'face_1', pay: 1234, kind, counts: [[s.products[0], 3]], title }))]; };
    const out = { fest: [], wunsch: [], serie: [] };
    for (const [kind, ...t] of [['normal', 'Bestellung'], ['eil', 'EILIG! ×2'], ['gross', 'Großkunde'], ['noergler', 'Nörgler: nur grün'], ['schnapper', 'Schnäppchen: nur rot'], ['stamm', 'Stammkundin Rosa'],
      ['schnell', 'Schnellkasse ×2,5'], ['test', 'Testkäufer'], ['vor', 'Vorbestellung ×2'], ['bio', 'Nur Bio ×2'], ['kenner', 'Feinschmecker ×2'], ['pendler', 'Pendler', 'Express ×2'],
      ['cafe', 'Café Rosa', 'Café am Markt', 'Eisdiele Bella', 'Bäckerei Korn']]) for (const x of t) out.fest.push(lege(kind, tr(x)));
    out.fest.push(lege('normal', mt('Nur hausgemacht')), lege('normal', ut('Geburtstagsgast')));
    for (const w of ['hanne', 'ilse', 'freddzer', 'flora', 'rindolf', 'camembert', 'pfiff']) out.fest.push(lege('besuch', s.figName(w)));
    // Die vier Wünsche auf dem Weg, den das Spiel nimmt.
    for (const who of ['hanne', 'erna', 'mia', 'jan']) { leer(); s.spawnWish({ who, p: s.products[0], n: 3, at: 5, state: 0 }); const o = s.orders.find(Boolean); out.wunsch.push([o.title, titel(o)]); }
    for (const n of [2, 12, 99, 128, 1000]) out.serie.push([...lege('stamm', tr('Rosa · Tag {0}', n)), n]);
    leer();
    return out;
  });
  const klein = (t) => t.toLowerCase();
  for (const [ganz, da] of [...r.fest, ...r.wunsch, ...r.serie]) { geprueft++; if (/…/.test(da)) fund(`${lang} Zettel „${ganz}“`, `abgeschnitten „${da}“`); }
  for (const [ganz, da] of r.wunsch) if (!klein(da).endsWith(klein(ganz.split(': ')[1]))) fund(`${lang} Zettel „${ganz}“`, `der Wunsch fehlt, da steht „${da}“`);
  for (const [ganz, da, n] of r.serie) if (!da.endsWith(String(n))) fund(`${lang} Zettel „${ganz}“`, `der Tag fehlt, da steht „${da}“`);
}

async function karten(lang, markt) {
  await h.g(() => { const sv = __save(); sv.eventDay = 0; sv.eventId = ''; __mess.nach('Game'); });
  await h.bis(() => { const s = __mess.szene(); return s.scene.key === 'Game' && s.startOpen; }, null, 'die Karten liegen aus');
  await h.bis(() => { if (__mess.szene().tisch) return true; __ab.weiter(); return false; }, null, 'der Kartentisch');
  const r = await h.g(() => {
    const s = __mess.szene(), Tisch = s.tisch.constructor;
    s.tisch.karten.forEach((k) => k.box.destroy());
    const einzeln = ['hitze', 'markt', 'strom', 'verzug', 'schule'];
    return ['', ...einzeln, ...einzeln.flatMap((a, i) => einzeln.slice(i + 1).map((b) => `${a}+${b}`)), 'grossandrang'].map((id) => {
      const t = new Tisch(s, 200, [__karten.sicht(id)], '', () => {});
      const box = t.karten[0].box.setPosition(t.karten[0].x, t.karten[0].y).setAngle(0);
      const texte = __ab.schrift(box).concat(__ab.schrift(t.titel));
      // Nichts ragt unten aus der Karte, auch nicht mit zweizeiligen Namen.
      const tief = Math.max(...box.list.filter((o) => o.type === 'Text').map((o) => { const m = __mess.mass(o); return m.y + m.h; })) - (box.y + box.height / 2 - 10);
      box.destroy();
      t.titel.destroy();
      return [id, texte, tief];
    });
  });
  for (const [id, texte, tief] of r) {
    geprueft++;
    if (texte.length < (id ? 4 : 3)) fund(`${lang} ${markt} Karte ${id || 'ruhig'}`, `nur ${texte.length} Texte`);
    for (const t of texte) if (/[^\s…]…/.test(t)) fund(`${lang} ${markt} Karte ${id || 'ruhig'}`, `abgeschnitten „${t}“`);
    if (tief > 0) fund(`${lang} ${markt} Karte ${id || 'ruhig'}`, `ragt ${Math.round(tief)} Punkte unten heraus`);
  }
}

async function schilder(lang, markt) {
  const r = await h.g(() => {
    const s = __mess.szene(), sd = __meister.sondertag, out = [];
    const NAME = { hitze: 'Hitzewelle', markt: 'Markttag', strom: 'Stromausfall', verzug: 'Lieferverzug', schule: 'Schulausflug' };
    const ev = (id) => (id ? { id, name: NAME[id], geld: 0.1, desc: '' } : null);
    const ids = Object.keys(NAME);
    const tage = [['', ''], ...ids.map((a) => [a, '']), ...ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b]))];
    const plan = __meister.tages.tagesPlan('2026-12-28');
    const sonder = ['', 'tages', ...['frisch', 'hand', 'ordnung', 'frischekrone', 'handwerk', 'express', 'solo', 'bau0', 'bau1', 'bau2'].flatMap((x) => [x, x + '!'])];
    // Besondere Schichten der Bauzeit (seit 0.99.54): Ihr Schild zeigt den Stand, hier am längsten.
    const sv = __save(), c = sv.city, bauzeit = { goals: c.goals, werkBau: c.werkBau, werkTag: c.werkTag, milchwerk: c.built.milchwerk, shops: { ...sv.shops } };
    for (const m of ['markt', 'gross', 'bahnhof']) if (m !== sv.mode) sv.shops[m] ??= { ...Object.values(sv.shops)[0] };
    const bautag = (n) => { Object.assign(c, { goals: Array(7).fill(true), werkBau: n, werkTag: false }); delete c.built.milchwerk; const b = sd.startBautag(); s.bauTag = b.art; Object.assign(s.stats, { bauOk: 3, amtZahl: 2, amtOk: 2 }); };
    const text = (b) => (b ? __ab.schrift(b).join(' ') : null);
    const male = (wo, so = '', brief = 0, amt = 0) => {
      s.schild.forEach((o) => o.destroy()); s.schild = [];
      s.baueSchild();
      sd.endSondertag();
      s.examFailed = so.endsWith('!');
      if (so === 'tages') sd.startTages(plan); else if (so.startsWith('bau')) bautag(+so[3]); else if (so) sd.startPruefung(so.replace('!', ''));
      s.drawSpecialChip();
      if (so) sd.endSondertag();
      s.bauTag = '';
      s.briefChip?.destroy(); s.briefChip = null; s.briefGezeigt = -1;
      s.stats.marktbrief = brief ? { markt: 'bio', teil: 0, art: 'umsatz', stand: 0, ziel: 3 } : null;
      Object.assign(s.stats, { inspect: amt ? -1 : 0, inspectRate: amt ? 60 : 0 });
      s.drawInspectChip();
      if (brief) s.drawBrief();
      s.drawTrainChip();
      s.prognoseNeu = true;
      s.prognose();
      const o = { wo: [wo, so, brief && 'Brief', amt && 'Kontrolle'].filter(Boolean).join(', '), tafel: s.eventText?.text ?? '', sonder: text(s.specialChip), amt: text(s.kontrollschild), tipp: text(s.zugvorrat), brief: text(s.briefChip) };
      out.push([o, !!so, amt]);
    };
    const alt = { event: s.event, event2: s.event2, bunt: s.bunt };
    for (const [a, b] of tage) {
      Object.assign(s, { event: ev(a), event2: ev(b), bunt: '' });
      const wo = [a, b].filter(Boolean).join('+') || 'ruhig';
      for (const so of sonder) for (const brief of so ? [0] : [0, 1]) for (const amt of [0, 1]) male(wo, so, brief, amt);
      for (const bunt of ['regen', 'konzert', 'ernte', 'geburtstag', 'sonne']) { s.bunt = bunt; male(`${wo}+${bunt}`); }
    }
    Object.assign(s, { event: null, event2: null });
    s.stats.karte = 'grossandrang';
    for (const bunt of ['', 'regen', 'konzert', 'ernte', 'geburtstag', 'sonne']) { s.bunt = bunt; male(`Großandrang+${bunt}`, '', 0, 1); }
    Object.assign(s, alt);
    s.stats.karte = '';
    Object.assign(c, { goals: bauzeit.goals, werkBau: bauzeit.werkBau, werkTag: bauzeit.werkTag });
    if (bauzeit.milchwerk) c.built.milchwerk = bauzeit.milchwerk;
    sv.shops = bauzeit.shops;
    return out;
  });
  for (const [o, so, amt] of r) {
    geprueft++;
    for (const k of ['tafel', 'sonder', 'amt', 'tipp', 'brief']) if (/…/.test(o[k] ?? '')) fund(`${lang} ${markt} Schild ${o.wo}`, `${k} abgeschnitten „${o[k]}“`);
    if (so && !o.sonder) fund(`${lang} ${markt} Schild ${o.wo}`, 'der Sondertag fehlt');
    if (amt && !/60\s?%/.test(o.amt ?? '')) fund(`${lang} ${markt} Schild ${o.wo}`, `die Kontrolle zeigt keine Prozent: „${o.amt}“`);
  }
}

async function verkauf(lang) {
  const r = await h.g(() => {
    const s = __mess.szene(), out = [];
    const lies = (was) => { const b = s.children.list.filter((o) => o.name === 'verkauf').at(-1); out.push([was, b ? __ab.schrift(b) : []]); b?.destroy(); };
    const zeige = (w, ware) => __schrift.verkaufsAnzeige(s, 300, 400, 12345, s.zuschlaege(w, ware));
    for (const k of ['craft', 'leaf', 'ripe', 'ordnung']) { zeige({ [k]: 4321 }); lies(k); }
    for (const f of __fest.FESTE) { zeige({ fest: 4321 }, f.ware); lies(f.ware); }
    // Drei Zuschläge werden zu zwei Zeilen.
    zeige({ craft: 4321, leaf: 2000, ripe: 2321 }); lies('Weitere Extras');
    // Ein echter Verkauf aus einem ordentlichen Fach.
    for (const o of s.orders) if (o) o.box.destroy();
    s.orders = [null, null, null];
    const fach = s.shelves.find((x) => x.items.length && x.items.every((i) => !i.sour));
    fach.items.sort((a, b) => a.life - b.life);
    const o = s.addOrder({ slot: 0, max: 99, patience: 99, face: 'face_1', pay: 17284, kind: 'normal', counts: [[fach.product, 1]], title: 'x' });
    s.running = true;
    s.pruefeZettel(o, true);
    s.tryServe(o);
    s.running = false;
    lies('Echter Verkauf');
    return out;
  });
  for (const [name, texte] of r) {
    geprueft++;
    if (texte.length < 2) fund(`${lang} Verkauf ${name}`, `nur ${texte.length} Texte`);
    for (const t of texte) if (!/4321$|12345$/.test(t) && !/^\+\d+$/.test(t)) fund(`${lang} Verkauf ${name}`, `der Betrag fehlt: „${t}“`);
  }
}

async function tag(lang, markt) {
  await schicht(h, markt, { start: true });
  const lies = async (wo) => { for (const t of await h.g(() => __ab.alle())) fund(`${lang} ${markt} ${wo}`, `abgeschnitten „${t.replace(/\d+/g, '0')}“`); };
  await h.bis(() => { const s = __mess.szene(); if (s.running) return true; (window.__morgen ??= []).push(...__ab.alle()); __ab.weiter(); return false; }, null, 'die Schicht läuft');
  for (const t of await h.g(() => (window.__morgen ?? []).splice(0))) fund(`${lang} ${markt} Starttafel`, `abgeschnitten „${t}“`);
  const r = await h.g(() => {
    const s = __mess.szene(), da = new Set();
    s.inspectAt = 20;
    for (let i = 0; i < 100 && s.running; i++) {
      s.hearts = 3;
      for (const o of s.orders) if (o) { o.patience = Math.max(o.patience, 5); if (o.ready && i % 3 === 0) s.tryServe(o); }
      __mess.schritt(12);
      for (const t of __ab.alle()) da.add(t.replace(/\d+/g, '0'));
    }
    return { da: [...da], served: s.stats.served, inspect: s.stats.inspect };
  });
  geprueft++;
  if (!(r.served > 3) || !r.inspect) fund(`${lang} ${markt} Tag`, `der Tag lief nicht richtig (${r.served} Verkäufe, Kontrolle ${r.inspect})`);
  for (const t of r.da) fund(`${lang} ${markt} Tag`, `abgeschnitten „${t}“`);
  await lies('Tag');
}

async function finger(lang) {
  const r = await h.g(() => {
    const s = __mess.szene(), out = [];
    s.stats.griffZiel = 18;
    s.baueGriffe();
    s.openTalk('hand');
    for (let i = 0; i < 20; i++) { __mess.schritt(1); const m = s.talkBubble?.hand && __mess.mass(s.talkBubble.hand); if (m) out.push(m); }
    const pille = __mess.mass(s.griffPille);
    s.endTalk();
    s.running = false;
    return { out, pille, W: s.scale.width, H: s.scale.height };
  });
  geprueft++;
  if (!r.out.length) return fund(`${lang} Finger`, 'kein Finger zu sehen');
  const [oben, unten, links, rechts] = [Math.min(...r.out.map((m) => m.y)), Math.max(...r.out.map((m) => m.y + m.h)), Math.min(...r.out.map((m) => m.x)), Math.max(...r.out.map((m) => m.x + m.w))];
  if (oben < 0 || links < 0 || unten > r.H || rechts > r.W) fund(`${lang} Finger`, `ragt aus dem Bild: y ${Math.round(oben)} bis ${Math.round(unten)} von ${r.H}`);
  if (unten < r.pille.y - 40 || oben > r.pille.y + r.pille.h + 40) fund(`${lang} Finger`, `zeigt nicht auf die Pille: y ${Math.round(oben)} bis ${Math.round(unten)}, Pille bei ${Math.round(r.pille.y)}`);
}

for (const lang of sprachen) {
  await h.starte('bahnhof', lang);
  await h.g(hilfen);
  const tu = async (name, fn) => { h.ort(`${name} ${lang}`); try { await fn(); } catch (e) { fund(`${lang} ${name}`, e.message.split('\n')[0]); } };
  if (was.includes('zettel')) await tu('Zettel', async () => { await schicht(h, 'dorf', { ruhig: true, sekunden: 1 }); await zettel(lang); });
  if (was.includes('verkauf')) await tu('Verkauf', async () => { await schicht(h, 'hof', { ruhig: true, sekunden: 3 }); await verkauf(lang); });
  if (was.includes('finger')) await tu('Finger', async () => { await schicht(h, 'bahnhof', { ruhig: true, sekunden: 1 }); await finger(lang); });
  // Vier Märkte haben im Fenster etwas anderes hängen: Fahrplan, Café-Plan, Wunschzettel, nichts.
  if (was.includes('schilder')) for (const markt of ['bahnhof', 'gross', 'dorf', 'feinkost']) await tu(`Schilder ${markt}`, async () => { await schicht(h, markt, { ruhig: true, sekunden: 2 }); await schilder(lang, markt); });
  for (const markt of MAERKTE) {
    if (was.includes('karten')) await tu(`Karten ${markt}`, async () => { await schicht(h, markt, { start: true }); await karten(lang, markt); });
    if (was.includes('tag')) await tu(`Tag ${markt}`, () => tag(lang, markt));
  }
}
await h.zu();
for (const f of funde) console.log('FEHLER ' + f);
console.log(`\n${form} ${sprachen.join(',')}, ${was.join(', ')}: ${geprueft} Stellen gelesen`);
console.log('errors ' + JSON.stringify([...new Set(h.fehler)]));
const gut = !funde.size && geprueft > 0 && !h.fehler.length;
console.log(gut ? 'ALLES OK' : `${funde.size} Stellen abgeschnitten`);
process.exit(gut ? 0 : 1);
