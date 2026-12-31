// Der Abend in der Bauzeit des Milchwerks (seit 0.99.54): Kasten „Baustelle“, Zeile „Besondere Schicht“, Jackis Satz, „Noch einmal versuchen“
// und der Bon. Dazu, dass jeder Taler genau einmal einzahlt: Feier, Überspringen, „Alles zeigen“, Drehen, Neuladen, Pleite mit Ausgleich.
// Die besonderen Schichten im Spieltag prüft bautag.mjs, die Beträge baukasse.ts.
// node tests/bauabend.mjs <port|land|kurz|gross> <de|en|es|ru>
import { FORMEN, abend, bauzeit, oeffne } from './_orte.mjs';
import { messe, schilder } from './_schilder.mjs';

const [form = 'port', lang = 'de'] = process.argv.slice(2);
const h = await oeffne(form);
const P = FORMEN[form].hoch;
let rot = 0;
const check = (ok, name, info) => { if (ok) console.log('  ok', name); else { rot++; console.log('FEHLER', name, info === undefined ? '' : JSON.stringify(info)); } };
const glatt = (x) => String(x).replace(/\s+/g, ' ').trim();
/** Text der Baukasse in der Sprache des Laufs. */
const T = async (de, ...a) => glatt(await h.g(([de, a]) => __baukasse.bkt(de, ...a), [de, a]));
const Z = async (n) => glatt(await h.g((n) => __mess.zahl(n), n));

/** Drei Schichten: Markt, was zum Erfolg fehlt oder da ist, und wie viele Gäste. */
const SCHICHT = [
  { art: 'brot', markt: 'hof', gut: { bauOk: 3, bauDa: 3 }, schlecht: { bauOk: 2, bauDa: 3 } },
  { art: 'amt', markt: 'gross', gut: { amtZahl: 2, amtOk: 2 }, schlecht: { amtZahl: 2, amtOk: 1 } },
  { art: 'probe', markt: 'bahnhof', gut: { served: 34 }, schlecht: { served: 14 } },
];

/** Alles, was am Abend zur Baukasse gehört. Die Schriften nur aus dem Bon, nicht von der Tafel mit den Ausbauten. */
const lies = () => h.g(() => {
  const s = __mess.szene(), sv = __save(), f = s.feier, da = __mess.alles();
  const finde = (n) => da.find((o) => o.name === n);
  const R = s.scale.height > s.scale.width ? { r: s.scale.width, b: finde('alles-zeigen')?.y ?? 0 } : { r: 480, b: finde('alles-zeigen')?.y ?? 0 };
  // Alles, was wirklich dasteht: Was die Feier noch versteckt, zählt nicht.
  const texte = da.filter((o) => o.type === 'Text' && o.text.trim() && o.visible && (!o.parentContainer || o.parentContainer.visible)).map((o) => ({ o, q: o.getBounds() }))
    .filter(({ q }) => q.centerX < R.r && q.centerY < R.b)
    .map(({ o, q }) => ({ text: o.text.replace(/\s+/g, ' ').trim(), hoch: parseFloat(o.style.fontSize) * o.scaleY * (o.parentContainer?.scaleY ?? 1), eng: o.scaleX / o.scaleY, x: q.x, y: q.y, r: q.right, b: q.bottom, spruch: !!o.parentContainer }));
  const st = finde('bau-stand'), neu = finde('bau-neu'), satz = f?.spruch.list[1].getBounds(), gross = da.filter((o) => o.name === 'meister').length;
  return {
    texte, stand: st?.text.replace(/\s+/g, ' ') ?? null, rollt: f?.bau?.shown ?? null, laeuft: !!f?.laeuft, werte: f?.werte.length ?? 0,
    satz: (f?.satz() ?? '').replace(/\s+/g, ' '), nochmal: !!finde('bau-nochmal'), meister: gross,
    // Der Balken von heute (1: ganz ausgefahren), und ob Jackis Sprechblase hochkant rechts neben ihr anfängt.
    neu: neu?.scaleX ?? null, neben: s.scale.height < s.scale.width || !f || satz.x >= f.R.x + 182,
    stars: s.stats.stars, bau: s.stats.baustelle ?? null, tag: s.stats.bautag ?? null, zu: !!s.stats.closed, pleite: !!s.stats.bankrupt,
    kasse: sv.city.werkKasse ?? 0, geschafft: !!sv.city.werkTag, tagNr: sv.day, taler: sv.taler, stadt: sv.stadt,
  };
});
/** Die Zeilen auf „Alles zeigen“. */
const bon = async () => {
  await h.g(() => __mess.szene().feier.zeigeAlles());
  await h.bis(() => __mess.szene().feier.offen, null, 'der Bon ist offen');
  const t = await h.g(() => { __mess.schritt(12); return __mess.szene().children.list.filter((o) => o.type === 'Text' && o.depth >= 5000 && o.active).map((o) => o.text.replace(/\s+/g, ' ').trim()); });
  await h.g(() => { const s = __mess.szene(); s.children.list.filter((o) => o.input?.enabled && o.depth >= 5000).sort((a, b) => a.depth - b.depth)[0]?.emit('pointerdown', { x: 4, y: 4 }); __mess.schritt(12); });
  return t;
};
/** Der Wert wird im Bon gleich vor dem Namen gemalt. */
const zeile = (t, name) => { const i = t.indexOf(name); return i < 1 ? null : t[i - 1]; };
const mindest = P ? 20.35 : 15.95;
/** Lesbar, ganz und nichts übereinander: der Kasten und die Reihe darüber. */
async function sauber(name, l) {
  const t = l.texte.filter((x) => !x.spruch), fehlt = [];
  for (const x of t) if (x.text.includes('…') || x.hoch < mindest || x.eng < 0.69) fehlt.push(['klein', x.text, x.hoch, x.eng]);
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
    const [a, b] = [t[i], t[j]];
    // Eine Schrift ist im Kasten höher als ihre Buchstaben: ein Viertel darf sich überschneiden.
    if (Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > Math.min(a.b - a.y, b.b - b.y) * 0.27) fehlt.push(['übereinander', a.text, b.text]);
  }
  check(!fehlt.length, `${name}: alles lesbar, ganz und nebeneinander`, fehlt);
}
const hat = (l, text) => l.texte.some((x) => x.text === text || x.text === text + ' ›');
const zeig = (l) => ({ texte: l.texte.map((x) => x.text), stand: l.stand, satz: l.satz, bau: l.bau, tag: l.tag, kasse: l.kasse, neben: l.neben, nochmal: l.nochmal, meister: l.meister });
const klick = (name) => h.g((name) => { const o = __mess.alles().find((x) => x.name === name); o?.emit('pointerdown', __game.input.activePointer); __mess.schritt(4); return !!o; }, name);
/** Ein Knopf nach dem Anfang seiner Schrift. */
const druecke = (anfang) => h.g((anfang) => {
  const o = __mess.szene().children.list.find((x) => x.type === 'Container' && x.input && x.list.some((t) => t.type === 'Text' && t.text.replace(/\s+/g, ' ').startsWith(anfang)));
  o?.emit('pointerdown', __game.input.activePointer);
  __mess.schritt(6);
  return !!o;
}, anfang);
async function drehe(quer) {
  const { w, h: hoch } = FORMEN[form], lang = Math.max(w, hoch), kurz = Math.min(w, hoch);
  const [b, u] = quer ? [lang, kurz] : [kurz, lang];
  await h.p.setViewportSize({ width: b, height: u });
  await h.bis(([b, u]) => {
    const r = __game.canvas.getBoundingClientRect(), s = __mess.szene();
    return (r.width < r.height) === (b < u) && Math.max(r.width / b, r.height / u) > 0.95 && s?.scene.key === 'Shop' && s.sys.isActive() && !!s.feier && (s.scale.width < s.scale.height) === (b < u);
  }, [b, u], 'gedreht');
}
const fertig = () => h.bis(() => !__mess.szene().feier.laeuft, null, 'die Feier ist vorbei');

try {
  await h.starte('bahnhof', lang);
  await h.g(() => { __mess.zahl = (n) => n.toLocaleString({ de: 'de-DE', en: 'en-US', es: 'es-ES', ru: 'ru-RU' }[__save().lang], { useGrouping: 'always' }); });
  const { RATEN, BAUKASSE, FAKTOR, GRIFFE } = await h.g(() => ({ RATEN: __baukasse.RATEN, BAUKASSE: __baukasse.BAUKASSE, FAKTOR: __baukasse.MARKT_FAKTOR, GRIFFE: 15 }));
  const ETAPPE = [];
  for (const x of ['Fundament', 'Werkhalle', 'Eröffnung']) ETAPPE.push(await T('Baustelle · {0}', await T(x)));
  const bauWort = (await T('Baustelle · {0}', '')).trim(), kassenWort = (await T('Baukasse · {0} Sterne', 7)).split('7')[0].trim();
  const weit = async (n, rate) => T('{0} von {1}', await Z(n), await Z(rate));
  const stern = (e, m) => Math.round(BAUKASSE[e].stern * FAKTOR[m]);
  const extra = await T('Besondere Schicht'), nicht = await T('Nicht geschafft'), naechste = await T('Für die nächste Rate');
  // Die Zeile der alten Generalprobe in der Sprache des Laufs, und der Verdienst in seiner langen und kurzen Fassung.
  const alteProbe = await T('Generalprobe · Gäste');
  const [verdient, kurzVerdient] = (await h.g(() => [__feier.fe('Heute verdient'), __schmuck.tr('Verdient')])).map(glatt);

  // ---------- 1. Die drei besonderen Schichten, geschafft und nicht geschafft ----------
  for (const [e, q] of SCHICHT.entries()) for (const gut of [true, false]) {
    const name = `${q.art}, ${gut ? 'geschafft' : 'nicht geschafft'}`, vor = 60000;
    h.ort(name);
    await abend(h, q.markt, {}, { vorher: bauzeit(e, vor, true), tag: { griffe: 40, soured: 0, ...(gut ? q.gut : q.schlecht) } });
    await h.ruhe();
    const l = await lies(), sterne = l.stars * stern(e, q.markt), bonus = gut ? BAUKASSE[e].sonder : 0, nach = vor + sterne + bonus;
    check(l.tag?.art === q.art && l.tag.ok === gut && l.bau?.nachher === nach && l.kasse === nach && l.geschafft === gut, `${name}: In der Baukasse liegen Sterne${gut ? ' und Extra' : ''}, einmal`, [nach, zeig(l)]);
    check(hat(l, ETAPPE[e]) && hat(l, '+' + await Z(sterne + bonus)) && l.stand === await weit(nach, RATEN[e]), `${name}: Der Kasten nennt Etappe, heute und wie weit es ist`, zeig(l));
    check(hat(l, extra) && hat(l, gut ? '+' + await Z(bonus) : nicht), `${name}: Die Zeile „Besondere Schicht“ steht da`, zeig(l));
    check(l.nochmal === !gut && (gut || !l.meister), `${name}: ${gut ? 'kein zweiter Versuch nötig' : '„Noch einmal versuchen“ steht am Platz der Prüfung'}`, zeig(l));
    if (gut) check(l.satz === await T('Geschafft! {0} Stadttaler extra fürs Milchwerk.', await Z(bonus)), `${name}: Jacki freut sich über das Extra`, l.satz);
    else check(l.satz === await T('Das Extra fehlt noch. Der Tag zählt trotzdem!'), `${name}: Jacki tröstet`, l.satz);
    await sauber(name, l);
    const b = await bon();
    const reihe = l.stars === 1 ? await T('Baukasse · 1 Stern') : await T('Baukasse · {0} Sterne', l.stars);
    check(zeile(b, reihe) === '+' + await Z(sterne) && zeile(b, extra) === (gut ? '+' + await Z(bonus) : nicht) && zeile(b, ETAPPE[e]) === `${await Z(nach)} / ${await Z(RATEN[e])}`, `${name}: Der Bon rechnet es vor`, [reihe, b]);
    check(b.some((x) => /^40\/\d+$/.test(x)) && !b.includes(alteProbe), `${name}: „Selbst gemacht“ steht auf dem Bon, die alte Zeile nicht mehr`, b);
    const danach = await lies();
    check(danach.kasse === nach && danach.bau.nachher === nach, `${name}: „Alles zeigen“ zahlt nichts ein`, danach.kasse);
    if (!gut) {
      check(await klick('bau-nochmal'), `${name}: Der Knopf nimmt den Tipp an`);
      await h.bis(() => { const s = __mess.szene(); return s?.scene.key === 'Game' && !!s.bauTag; }, null, 'die besondere Schicht beginnt');
      const n = await h.g(() => ({ art: __mess.szene().bauTag, sonder: __meister.sondertag.sondertag()?.kind, mode: __save().mode, kasse: __save().city.werkKasse }));
      check(n.art === q.art && n.sonder === 'bau' && n.mode === q.markt && n.kasse === nach, `${name}: Es geht gleich wieder in dieselbe besondere Schicht`, n);
    }
  }

  // Ein Rekord mit sechsstelligem Verdienst: Daneben hat „Heute verdient“ am wenigsten Platz. Kurz wird es erst, wenn beides
  // nicht hinpasst: neben „Nicht geschafft“ und mit großer Schrift.
  for (const gut of [true, false]) {
    const name = `Rekord, Probe ${gut ? 'geschafft' : 'nicht geschafft'}`;
    h.ort(name);
    await abend(h, 'bahnhof', { earned: 250000, rekordTag: true }, { vorher: bauzeit(2, 250000, true), tag: { griffe: 40, soured: 0, served: gut ? 34 : 14 } });
    await h.ruhe();
    const l = await lies();
    check((hat(l, verdient) || (P && (!gut || form === 'gross') && hat(l, kurzVerdient))) && l.texte.some((x) => /^\+2\d\d\D\d{3}$/.test(x.text)), `${name}: „Heute verdient“ steht ganz neben der Zahl`, zeig(l));
    await sauber(name, l);
  }

  // Jackis Sätze zur Baukasse stehen bei jedem Betrag neben ihr, nie über ihr (kurze Sprechblase, hochkant).
  h.ort('Sprechblase');
  if (P) {
    const summen = [...new Set([0, 1, 2].flatMap((e) => Object.keys(FAKTOR).flatMap((m) => [1, 2, 3].map((n) => n * stern(e, m)))))];
    const saetze = [await T('Mach selbst {0} Griffe am Tag. Dann zahlt die Stadt in die Baukasse.', GRIFFE), await T('Genug Geld da! Ab in den Bauhof.'), await T('Das Extra fehlt noch. Der Tag zählt trotzdem!')];
    for (const n of summen) saetze.push(await T('Die Stadt legt {0} Stadttaler in die Baukasse vom Milchwerk!', await Z(n)));
    for (const b of BAUKASSE) saetze.push(await T('Geschafft! {0} Stadttaler extra fürs Milchwerk.', await Z(b.sonder)));
    const drueber = await h.g((saetze) => {
      const f = __mess.szene().feier, x = f.R.x + 182;
      return saetze.filter((text) => { const c = f.sprich(text, x, 400, f.R.w - 198), q = c.list[1].getBounds(); c.destroy(); return q.x < x || q.right > f.R.x + f.R.w - 16; });
    }, saetze);
    check(summen.length > 8 && !drueber.length, `Alle ${saetze.length} Sätze zur Baukasse stehen neben Jacki`, drueber);
  }

  // ---------- 2. Normale Tage in der Bauzeit ----------
  h.ort('normaler Tag');
  await abend(h, 'markt', {}, { vorher: bauzeit(0, 0), tag: { griffe: 31, soured: 0 } });
  let l = await lies();
  const markt = stern(0, 'markt');
  check(l.stars === 3 && l.kasse === 3 * markt && hat(l, ETAPPE[0]) && hat(l, '+' + await Z(3 * markt)) && !hat(l, extra) && !l.nochmal, 'Normaler Tag mit genug Griffen: drei Sterne zahlen ein, keine besondere Schicht', zeig(l));
  check(l.neben && l.satz === await T('Die Stadt legt {0} Stadttaler in die Baukasse vom Milchwerk!', await Z(3 * markt)), 'Bei der ersten Einzahlung sagt Jacki, wohin das Geld geht, und ihre Sprechblase steht neben ihr', [l.satz, l.neben]);
  // Ein Schild liegt an seinem Platz weder auf den Sternen noch auf den Zahlen, auch das größte nicht.
  const schild = await h.g(messe, ['Shop', (await schilder(lang)).abend]);
  const frei = await h.g(() => ({ sterne: Math.max(...__mess.szene().feier.sterne.map((x) => x.bild.getBounds().bottom)) }));
  const zahlen = l.texte.filter((x) => !x.spruch && x.y > frei.sterne);
  const liegt = schild.flaechen.map((q) => ({ ...q, auf: zahlen.filter((x) => Math.min(q.r, x.r) - Math.max(q.x, x.x) > 1 && q.b > x.y + (x.b - x.y) * 0.2).map((x) => x.text), stern: q.y < frei.sterne - 5 }));
  check(!schild.gekuerzt.length && liegt.every((q) => !q.auf.length && !q.stern), 'Auch das größte Schild lässt Sterne und Zahlen frei', [liegt, frei, schild.gekuerzt]);
  const kaputt = await h.g(() => { const s = __mess.szene(); s.scene.restart(s.stats); __mess.schritt(6); return [__save().city.werkKasse, s.feier.laeuft, s.feier.bau.shown]; });
  check(kaputt[0] === 3 * markt && !kaputt[1] && kaputt[2] === 3 * markt, 'Baut sich der Laden neu auf (Kauf, Reiter), bleibt die Baukasse gleich', kaputt);
  await abend(h, 'markt', {}, { vorher: bauzeit(0, 90000), tag: { griffe: 3, soured: 0, missed: 1 } });
  l = await lies();
  check(l.kasse === 90000 && l.bau.genug === false && hat(l, '+0') && l.stand === await weit(90000, RATEN[0]), 'Zu wenig eigene Griffe: +0, der Stand bleibt', zeig(l));
  check(l.satz === await T('Mach selbst {0} Griffe am Tag. Dann zahlt die Stadt in die Baukasse.', GRIFFE), 'Jacki sagt, was fehlt', l.satz);
  await sauber('Zu wenig Griffe', l);
  let b = await bon();
  check(b.includes(`3/${GRIFFE}`), 'Auf dem Bon steht „Selbst gemacht 3 von 15“ auch ohne volle Automatik', b);
  // Der dritte Stern hängt nicht an der Baukasse: derselbe Tag mit und ohne Bauzeit. Mit voller Automatik zählen die Griffe für ihn wie sonst
  // auch, ohne sie nie.
  const sterne = {};
  for (const voll of [true, false]) for (const [wo, griffe] of [[null, 1], [[0, 90000], 1], [[2, 700000], 1], [null, 40], [[0, 90000], 40]]) {
    await abend(h, 'markt', {}, { vorher: [([wo, voll]) => {
      const sv = __save(), c = sv.city;
      if (wo) { Object.assign(c, { goals: Array(7).fill(true), werkBau: wo[0], werkKasse: wo[1] }); delete c.werkTag; delete c.built.milchwerk; }
      if (!voll) (sv.mode === 'markt' ? sv : sv.shops.markt).upgrades = {};
    }, [wo, voll]], tag: { griffe, soured: 0 } });
    (sterne[voll ? 'voll' : 'ohne'] ??= []).push((await lies()).stars);
  }
  check(sterne.voll.join() === '2,2,2,3,3' && sterne.ohne.join() === '3,3,3,3,3', 'Der dritte Stern hängt nie an der Baukasse', sterne);

  // ---------- 3. Volle Baukasse und letzte Rate ----------
  h.ort('volle Baukasse');
  await abend(h, 'feinkost', {}, { vorher: bauzeit(2, 700000), tag: { griffe: 31, soured: 0 } });
  l = await lies();
  check(l.kasse === 700000 && hat(l, '✓') && l.stand === await weit(700000, RATEN[2]), 'Letzte Rate schon voll: Es kommt nichts dazu, da steht ein Haken', zeig(l));
  // Mit zu wenig Griffen und einer verpassten Schicht: Kein Satz zur Baukasse, denn es ginge ja nichts mehr hinein.
  for (const sonder of [false, true]) {
    await abend(h, sonder ? 'bahnhof' : 'bio', {}, { vorher: bauzeit(2, 700000, sonder), tag: { griffe: sonder ? 40 : 3, soured: 0, missed: sonder ? 0 : 1 } });
    l = await lies();
    const falsch = [await T('Mach selbst {0} Griffe am Tag. Dann zahlt die Stadt in die Baukasse.', GRIFFE), await T('Das Extra fehlt noch. Der Tag zählt trotzdem!')];
    check(l.kasse === 700000 && hat(l, '✓') && l.satz && !falsch.includes(l.satz), `Letzte Rate schon voll, ${sonder ? 'Schicht verpasst' : 'zu wenig Griffe'}: Jacki verlangt nichts für die Baukasse`, zeig(l));
  }
  // Die laufende Rate war schon am Morgen voll: Im Balken steht, was für die nächste bereitliegt, und das wächst.
  for (const griffe of [31, 3]) {
    await abend(h, 'markt', {}, { vorher: bauzeit(0, 320000), tag: { griffe, soured: 0, missed: griffe > 9 ? 0 : 1 } });
    await h.ruhe();
    l = await lies();
    const dazu = griffe > 9 ? 3 * markt : 0;
    check(l.kasse === 320000 + dazu && l.stand === `${naechste}: ${await Z(20000 + dazu)}` && hat(l, '+' + await Z(dazu)), `Rate schon voll, ${dazu ? 'genug' : 'zu wenig'} Griffe: Da steht, was für die nächste bereitliegt`, zeig(l));
    await sauber('Rate schon voll', l);
  }
  await abend(h, 'feinkost', {}, { vorher: bauzeit(2, 650000), tag: { griffe: 31, soured: 0 } });
  l = await lies();
  check(l.kasse === 700000 && l.bau.nachher === 700000 && hat(l, '+' + await Z(50000)) && l.stand === await weit(700000, RATEN[2]), 'Letzte Rate: Mehr als der ganze Rest geht nicht hinein', zeig(l));
  await abend(h, 'feinkost', {}, { vorher: [() => {
    const sv = __save(), c = sv.city;
    Object.assign(c, { goals: Array(7).fill(true), werkBau: 0, werkKasse: 280000, plans: ['milchwerk'] });
    delete c.werkTag; delete c.built.milchwerk;
    c.progress.milchwerk = __city.building('milchwerk').parts.map((x) => x.n);
    sv.stadt = 0;
  }], tag: { griffe: 31, soured: 0 } });
  l = await lies();
  const rest = 280000 + 3 * stern(0, 'feinkost') - RATEN[0];
  check(rest > 0 && l.kasse === RATEN[0] + rest && l.stand === await weit(RATEN[0], RATEN[0]), 'Rate voll: Der Balken bleibt beim Ziel, der Rest wartet für die nächste', zeig(l));
  check(l.satz === await T('Genug Geld da! Ab in den Bauhof.'), 'Liegen auch Plan und Teile bereit, schickt Jacki in den Bauhof', l.satz);
  await sauber('Rate voll', l);
  b = await bon();
  check(zeile(b, await T('Für die nächste Rate')) === '+' + await Z(rest), 'Der Bon nennt, was für die nächste Rate übrig ist', [rest, b]);

  // ---------- 4. Schließung ----------
  h.ort('Schließung');
  for (const sonder of [false, true]) {
    await abend(h, 'hof', {}, { vorher: bauzeit(0, 105000, sonder), tag: { griffe: 40, missed: 4, closed: true, bauOk: 3 } });
    l = await lies();
    const name = sonder ? 'Besondere Schicht geschlossen' : 'Laden geschlossen';
    check(l.zu && !l.bau && l.stand === null && l.kasse === 105000 && !l.geschafft, `${name}: nichts kommt in die Baukasse, kein Kasten`, zeig(l));
    check(sonder ? hat(l, extra) && hat(l, nicht) && l.nochmal && !l.meister : !hat(l, extra) && !l.nochmal, `${name}: ${sonder ? 'nicht geschafft, gleich noch einmal' : 'sonst wie immer'}`, zeig(l));
    await sauber(name, l);
    b = await bon();
    check(!b.some((x) => x.startsWith(kassenWort) || x.startsWith(bauWort)) && (zeile(b, extra) === (sonder ? nicht : null)), `${name}: auch auf dem Bon`, b);
  }

  // ---------- 5. Pleite: erst der Ausgleich zählt, und nur einmal ----------
  h.ort('Pleite');
  for (const [stadt, zu] of [[0, false], [900000, false], [900000, true]]) {
    await abend(h, 'gross', {}, { vorher: [([stadt]) => {
      const sv = __save(), c = sv.city;
      Object.assign(c, { goals: Array(7).fill(true), werkBau: 1, werkKasse: 105000 });
      delete c.werkTag; delete c.built.milchwerk;
      sv.stadt = stadt;
      sv.shops.gross.taler = 500;
      if (!__meister.sondertag.startBautag()) throw Error('keine besondere Schicht');
    }, [stadt]], tag: { griffe: 40, amtZahl: 2, amtOk: 2, soured: 0, ...(zu ? { closed: true, missed: 4 } : {}) } });
    l = await lies();
    check(l.taler < 0, 'Die Miete ist höher als die Kasse', l.taler);
    check(l.pleite && !l.bau && l.stand === null && l.kasse === 105000 && !l.nochmal, `Pleite${stadt ? '' : ' ohne Geld in der Stadt'}${zu ? ' und geschlossen' : ''}: noch keine Einzahlung`, zeig(l));
    // „Geschafft“ stünde vor dem Ausgleich zu Unrecht da. „Nicht geschafft“ bleibt wahr.
    const reihe = zeile(await bon(), extra);
    check(zu ? hat(l, extra) && hat(l, nicht) && reihe === nicht : !hat(l, extra) && reihe === null, `Pleite${zu ? ' und geschlossen: „Nicht geschafft“ steht da' : ': kein „Geschafft“, solange nichts gutgeschrieben ist'}`, [reihe, zeig(l)]);
    if (!stadt) continue;
    const hilfe = glatt(await h.g(() => __schmuck.tr('Stadtkasse gleicht aus (−{0})', 7))).split('7')[0].trim();
    const vorher = l;
    check(await druecke(hilfe), 'Der Knopf zum Ausgleichen ist da', hilfe);
    await h.bis(() => !!__mess.szene().feier && !__mess.szene().feier.laeuft && !__mess.szene().stats.bankrupt, null, 'ausgeglichen');
    l = await lies();
    if (zu) {
      check(l.taler === 0 && !l.bau && l.kasse === 105000 && !l.geschafft && l.nochmal && !l.meister, 'Geschlossen und ausgeglichen: Die Baukasse bleibt gleich, die Schicht geht gleich noch einmal', zeig(l));
      continue;
    }
    const soll = 105000 + l.stars * stern(1, 'gross') + BAUKASSE[1].sonder;
    check(l.taler === 0 && l.stadt === vorher.stadt + vorher.taler && l.kasse === soll && l.bau?.nachher === soll && l.geschafft && l.stand === await weit(soll, RATEN[1]) && hat(l, extra) && hat(l, '+' + await Z(BAUKASSE[1].sonder)), 'Ausgeglichen: Sterne und Extra kommen genau einmal in die Baukasse, der Kasten und die besondere Schicht stehen da', [soll, l.taler, l.stadt, vorher.stadt, vorher.taler, zeig(l)]);
    const noch = await h.g(() => { const s = __mess.szene(); s.scene.restart({ ...s.stats }); __mess.schritt(6); return __save().city.werkKasse; });
    check(noch === soll, 'Ein neuer Aufbau danach zahlt nichts ein', noch);
  }

  // Auch eine sechsstellige Schuld steht ganz auf dem Knopf, quer in jeder Sprache.
  await abend(h, 'gross', { bankrupt: true, stars: 1 }, { vorher: () => { __save().stadt = 900000; } });
  const knopf = await h.g(() => {
    __save().taler = -129685;
    const s = __mess.szene();
    s.scene.restart(s.stats);
    __mess.schritt(6);
    const soll = __schmuck.tr('Stadtkasse gleicht aus (−{0})', __mess.zahl(129685)).replace(/\s+/g, ' ');
    const texte = s.children.list.filter((o) => o.type === 'Container' && o.input).flatMap((o) => o.list.filter((t) => t.type === 'Text').map((t) => ({ text: t.text.replace(/\s+/g, ' '), hoch: parseFloat(t.style.fontSize) * t.scaleY, eng: t.scaleX / t.scaleY, w: t.displayWidth, platz: o.input.hitArea.width })));
    return { soll, da: texte.find((t) => t.text === soll) ?? null, texte: texte.map((t) => t.text) };
  });
  check(knopf.da && knopf.da.hoch >= mindest && knopf.da.eng > 0.69 && knopf.da.w <= knopf.da.platz - 8, 'Der Betrag steht ganz auf dem Knopf zum Ausgleichen', knopf);

  // ---------- 6. Feier, Überspringen, Drehen ----------
  h.ort('Feier');
  const start = async (vor = 250000) => {
    await abend(h, 'bahnhof', {}, { vorher: bauzeit(2, vor, true, { calm: false }), tag: { griffe: 40, served: 34, soured: 0 }, fertig: false });
    const s = await lies();
    return { s, soll: vor + s.stars * stern(2, 'bahnhof') + BAUKASSE[2].sonder };
  };
  // Einmal mit Geld in der Baukasse und einmal leer: Am ersten Abend einer Rate fängt der ganze Balken bei null an.
  for (const vor of [250000, 0]) {
    const lauf = await start(vor), name = vor ? 'Feier' : 'Feier, erste Einzahlung';
    check(lauf.s.laeuft && lauf.s.rollt === vor && lauf.s.stand === await weit(vor, RATEN[2]) && lauf.s.kasse === lauf.soll && !hat(lauf.s, '+' + await Z(lauf.soll - vor)), `${name}: Sie fängt beim Stand von heute Morgen an, gebucht ist schon alles`, [lauf.soll, zeig(lauf.s), lauf.s.rollt]);
    const film = await h.g(() => { const s = __mess.szene(), neu = s.children.getByName('bau-neu'), bild = () => [s.feier.bau.shown, neu.scaleX], out = [bild()]; for (let i = 0; i < 400 && s.feier.laeuft; i++) { __mess.schritt(1); out.push(bild()); } return out; });
    check(film.every(([x], i) => !i || x >= film[i - 1][0]) && new Set(film.map(([x]) => x)).size > 4 && film.at(-1)[0] === lauf.soll, `${name}: Der Balken wächst nur nach rechts und endet auf dem richtigen Stand`, [film.length, film.at(-1)]);
    check(film.every(([x, breit]) => Math.abs(breit - x / lauf.soll) < 0.002), `${name}: Der Balken ist immer so weit wie die Zahl darin`, film.filter(([x, breit]) => Math.abs(breit - x / lauf.soll) >= 0.002).slice(0, 4));
  }
  const flink = await start();
  await h.bis(() => __mess.szene().feier.decke?.listenerCount('pointerdown') > 0, null, 'die Feier lässt sich überspringen');
  await h.g(() => { __mess.szene().feier.decke.emit('pointerdown', __game.input.activePointer); });
  l = await lies();
  check(!l.laeuft && l.rollt === flink.soll && l.kasse === flink.soll && hat(l, '+' + await Z(flink.soll - 250000)) && l.werte === (P ? 3 : 4), 'Ein Tipp springt ans Ende: gleiche Zahlen, nichts doppelt', [flink.soll, zeig(l), l.rollt]);
  await bon();
  check((await lies()).kasse === flink.soll, 'Auch „Alles zeigen“ danach zahlt nichts ein');
  h.ort('Drehen');
  const dreh = await start();
  await drehe(P);
  l = await lies();
  check(l.kasse === dreh.soll && l.bau.nachher === dreh.soll && l.tagNr === dreh.s.tagNr, 'Drehen mitten in der Feier: Sie beginnt neu, gebucht wird nichts', zeig(l));
  await fertig();
  await h.ruhe();
  l = await lies();
  check(l.rollt === dreh.soll && l.stand === await weit(dreh.soll, RATEN[2]) && hat(l, ETAPPE[2]) && hat(l, extra), 'Gedreht steht derselbe Abend da', zeig(l));
  await drehe(!P);
  await h.bis(() => !!__mess.szene().feier, null, 'zurückgedreht');
  l = await lies();
  check(!l.laeuft && l.rollt === dreh.soll && l.kasse === dreh.soll && l.tagNr === dreh.s.tagNr, 'Zurückgedreht: keine zweite Feier, gleicher Stand', zeig(l));
  await sauber('Zurückgedreht', l);

  // ---------- 7. Tage ohne Bauzeit und Tages-Challenge ----------
  h.ort('ohne Bauzeit');
  await abend(h, 'markt', {}, { tag: { griffe: 31, soured: 0 } });
  l = await lies();
  check(!l.bau && !l.tag && l.stand === null && l.werte === 4 && !l.nochmal && !l.kasse && !l.texte.some((x) => x.text.startsWith(bauWort)), 'Ohne Bauzeit steht der Abend da wie immer, mit vier Zahlen', zeig(l));
  b = await bon();
  check(!b.includes(extra) && !b.some((x) => x.startsWith(kassenWort) || x.startsWith(bauWort)), 'Auch der Bon hat dann keine Zeile dazu', b);
  await h.zurueck();
  const tages = await h.g(() => {
    const sv = __save(), c = sv.city;
    Object.assign(c, { goals: Array(7).fill(true), werkBau: 1, werkKasse: 105000 });
    delete c.werkTag; delete c.built.milchwerk;
    const tag = sv.day, S = __meister.sondertag;
    S.startTages(__meister.tages.tagesPlan('2026-12-28'));
    __mess.nach('Game');
    return { tag, kind: S.sondertag()?.kind };
  });
  await h.bis(() => { const s = __mess.szene(); return s.scene.key === 'Game' && (s.startOpen || s.running); }, null, 'die Challenge steht');
  await h.g(() => {
    const s = __mess.szene();
    if (!s.running) s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input)?.emit('pointerdown', __game.input.activePointer);
    __mess.schritt(10);
    Object.assign(s.stats, { served: 30, griffe: 60, soured: 0, missed: 0 });
    s.endDay();
  });
  await h.bis(() => __mess.szene().scene.key !== 'Game', null, 'die Challenge ist vorbei');
  const nachher = await h.g(() => { const s = __mess.szene(); __meister.sondertag.endSondertag(); return { szene: s.scene.key, bau: s.stats?.baustelle ?? null, kasse: __save().city.werkKasse, tag: __save().day }; });
  check(tages.kind === 'tages' && nachher.szene !== 'Shop' && !nachher.bau && nachher.kasse === 105000 && nachher.tag === tages.tag, 'Die Tages-Challenge zahlt nichts in die Baukasse', [tages, nachher]);

  // ---------- 8. Neu laden am Abend ----------
  h.ort('Neuladen');
  await abend(h, 'markt', {}, { vorher: bauzeit(0, 100000), tag: { griffe: 31, soured: 0 }, fertig: false });
  l = await lies();
  // Was das Spiel am Abend gespeichert hat, lädt ein frisches Fenster. `reload()` fände den Speicher ab und zu noch leer: So schnell
  // schreibt der Browser ihn nicht weg.
  const gespeichert = await h.p.evaluate(() => localStorage.getItem('milchwerk-save-v2'));
  const ctx = await h.browser.newContext({ viewport: { width: FORMEN[form].w, height: FORMEN[form].h }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
  p.setDefaultTimeout(180000);
  p.on('pageerror', (e) => h.fehler.push(`Neuladen: ${e.message}`));
  await p.routeWebSocket('**', () => {});
  await p.addInitScript((s) => { localStorage.setItem('milchwerk-save-v2', s); }, gespeichert);
  await p.goto(h.p.url());
  await p.waitForFunction(() => window.__game?.isRunning && window.__game.scene.getScenes(true).some((x) => !['Boot', 'Cursor'].includes(x.scene.key)), null, { polling: 50 });
  const neu = await p.evaluate(() => ({ kasse: window.__save().city.werkKasse, tag: window.__save().day, taler: window.__save().taler, sterne: window.__save().stars }));
  check(l.kasse === 100000 + 3 * markt && neu.kasse === l.kasse && neu.tag === l.tagNr && neu.taler === l.taler, 'Neu geladen: Die Einzahlung ist da, einmal', [l.kasse, neu]);
  check(!h.fehler.length, 'Keine Fehler auf der Seite', [...new Set(h.fehler)]);
} catch (e) { rot++; console.log('FEHLER', e.stack); }
await h.zu();
console.log(rot ? 'FEHLER ' + rot : 'ALLES OK');
process.exitCode = rot ? 1 : 0;
