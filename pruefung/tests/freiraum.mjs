// Nichts liegt aufeinander, und jede Tippfläche ist groß genug für einen Finger (seit 0.99.53).
// Abends bleiben neben den Sternen auch die Ladenkasse und „Alles zeigen“ frei (seit 0.99.54).
//   rechtecke  Im Schaufenster schneiden sich nicht: Kombo mit Balken, Tipp, Fahrplan, Café, Wunschzettel, Kontrollschild, Kontroll-Tafel,
//              Jacki, Vorspulen, Kreidetafel, Lobwort, Sondertag und Marktbrief. Mit und ohne Ereignis, mit und ohne Filialleitung, bei Kombo 2, 15
//              und 99. Die Kontroll-Tafel liegt nicht in der Lieferzone, und solange sie steht, kommt kein Lobwort. Abends spricht niemand auf
//              den Sternen, in der Milchwache liegt kein Schild auf der Siegtafel.
//              An der Kante der Lieferzone verdecken sich Pille, Namensschild, Sortierer und „Frei“ nicht (seit 0.99.54).
//   tippen     Hochkant ist jede Tippfläche mindestens 74 Spielpunkte hoch (40 CSS-Pixel bei 390 × 844), in allen Orten von `_orte.mjs`.
//              Gemessen wird die unsichtbare Fläche, nicht das Bild des Knopfs. Ware, die man zieht, zählt nicht. Listen und Leisten werden
//              bis zum Ende geschoben.
//   node tests/freiraum.mjs <port|gross|kurz|land> <de|en|es|ru|alle> [bereiche] [rechtecke|tippen]
//   Bereiche wie bei lesbar.mjs, auch als BEREICH=…, die Art der Prüfung auch als WAS=…. BILDER=<ordner> legt Bilder ab. Endet mit „ALLES OK“.
import { FORMEN, K, LAGEN, ORTE, gewaehlt, gibtEs, oeffne, stelle, werte } from './_orte.mjs';

const { form, sprachen, bereiche } = werte();
const WAS = process.argv[5] || process.env.WAS || 'alles';
if (!['alles', 'rechtecke', 'tippen'].includes(WAS)) throw Error(`„${WAS}“ gibt es nicht: rechtecke, tippen`);
if (WAS === 'tippen' && !FORMEN[form].hoch) throw Error('Tippflächen misst die Prüfung nur hochkant');
const GREIF = 74;
const zahl = (n) => n.toFixed(1).replace('.', ',');
const funde = new Map();
const kaputt = [];
const h = await oeffne(form);
/** Derselbe Fehler an mehreren Orten ist eine Zeile. `mass` entscheidet, welcher der schlimmste ist (größer ist schlimmer). */
const fund = (gruppe, key, wo, mass, zeile) => {
  const da = funde.get(gruppe + key);
  if (!da) funde.set(gruppe + key, { gruppe, wo, orte: [wo], mass, zeile });
  else { da.orte.push(wo); if (mass > da.mass + 0.5) Object.assign(da, { wo, mass, zeile }); }
};

// ---------- Rechtecke ----------

/**
 * Alle Teile, die im Schaufenster gerade zu sehen sind, jedes als Liste seiner Rechtecke: Zwischen dem Wort der Kombo und ihrem schmalen
 * Balken ist Luft, dort liegt nichts. Unbekannt darf nichts bleiben: `soll` nennt, was da sein muss.
 */
const imFenster = () => {
  const s = __mess.szene();
  const M = __mess;
  const teile = {};
  const rein = (name, ...r) => { const v = r.filter(Boolean); if (v.length) teile[name] = v; };
  const nach = (name) => s.children.list.find((o) => o.name === name && o.visible);
  if (s.comboText.text) rein('Kombo', ...M.felder(s.comboText), M.mass(s.balken[3].g));
  // Der Tipp liegt heute im selben Bild wie der Fahrplan. Mit eigenem Schild zählt das Schild.
  const tipp = [...s.children.list, ...(s.trainChip?.list ?? []), ...s.children.list.flatMap((o) => (o.type === 'Container' ? o.list : []))].find((o) => o.name === 'zugvorrat' && o.text);
  if (tipp) {
    const schrift = M.mass(tipp);
    if (tipp.parentContainer && tipp.parentContainer !== s.trainChip) rein('Tipp', M.mass(tipp.parentContainer));
    else {
      const w = s.zugPrognose?.w ?? schrift.w + 20, hoch = tipp.parentContainer ? 30 : 36;
      rein('Tipp', { x: schrift.x + schrift.w / 2 - w / 2, y: schrift.y + schrift.h / 2 - hoch / 2, w, h: hoch });
    }
  }
  if (s.trainChip) {
    const t = teile.Tipp?.[0];
    const drin = (r) => t && r.x + r.w / 2 > t.x && r.x + r.w / 2 < t.x + t.w;
    rein('Fahrplan', ...s.trainChip.list.flatMap((o) => (o.type === 'Graphics' ? M.formen(o) : [M.mass(o)])).filter((r) => r && !drin(r)));
  }
  if (s.cafeChip) rein('Café', M.mass(s.cafeChip));
  if (s.wishChip) rein('Wunschzettel', M.mass(s.wishChip));
  if (s.inspectBox) rein('Kontroll-Tafel', M.mass(s.inspectBox));
  // Das Kontrollschild: am Namen, sonst an seiner weißen Schrift über dem roten Grund.
  const schild = nach('kontrollschild') ?? s.children.list.find((o) => o.type === 'Text' && o.depth === 6 && o.visible && /−\d+\s?%/.test(o.text));
  if (schild) { const r = M.mass(schild); rein('Kontrollschild', schild.type === 'Text' ? { x: r.x - 12, y: r.y + r.h / 2 - 13, w: r.w + 24, h: 26 } : r); }
  // Jacki schaut nur bis zur Fensterbank heraus, der Rest liegt hinter der Maske.
  const jacki = s.head && M.mass(s.head), bank = s.skyTint.getBounds().bottom;
  if (jacki) rein('Jacki', { ...jacki, h: Math.min(jacki.h, bank - jacki.y) });
  if (s.ffBtn) rein('Vorspulen', M.mass(s.ffBtn.box));
  if (nach('kreidetafel')) rein('Kreidetafel', M.mass(nach('kreidetafel')), M.mass(nach('bunt_icon')), M.mass(s.eventText));
  if (nach('ruf')) rein('Lobwort', ...M.felder(nach('ruf')));
  if (nach('sondertag')) rein('Sondertag', M.mass(nach('sondertag')));
  if (nach('marktbrief')) rein('Marktbrief', M.mass(nach('marktbrief')));
  // Auf der Kante der Lieferzone (seit 0.99.54): die Pille „Selbst gemacht“, das Namensschild mit seinen Nieten, die Köpfe der Sortierer.
  if (nach('griffe')) rein('Pille', M.mass(nach('griffe')));
  const name = nach('lieferhinweis'), n = name && M.mass(name);
  if (n) { const hoch = s.scale.height > s.scale.width ? 24 : 22; rein('Zonenschild', { x: n.x - 17, y: n.y + n.h / 2 - hoch / 2, w: n.w + 34, h: hoch }); }
  rein('Sortierer', ...s.sorters.map((so) => so.head && M.mass(so.head)));
  rein('Frei', ...s.children.list.filter((o) => o.name === 'sortierer_frei' && o.visible).map((o) => M.mass(o)));
  const z = s.kh?.host?.zone;
  return { teile, zone: z ? { x: z.x, y: z.y, w: z.width, h: z.height } : null };
};
/** Wo zwei Teile ineinander ragen, oder null. */
const schnitt = (a, b) => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of a) for (const q of b) {
    const [l, o, n, u] = [Math.max(r.x, q.x), Math.max(r.y, q.y), Math.min(r.x + r.w, q.x + q.w), Math.min(r.y + r.h, q.y + q.h)];
    if (n > l + 1 && u > o + 1) [x0, y0, x1, y1] = [Math.min(x0, l), Math.min(y0, o), Math.max(x1, n), Math.max(y1, u)];
  }
  return x1 > x0 ? { mass: (x1 - x0) * (y1 - y0), text: `${Math.round(x1 - x0)} × ${Math.round(y1 - y0)} Punkte bei ${Math.round(x0)},${Math.round(y0)}` } : null;
};
const kombo = (n) => h.g((n) => { const s = __mess.szene(); s.combo = n; s.comboLeft = s.comboWindow; s.drawHud(); __mess.bild(); }, n);
/** Ware landet mit der 15. guten Ablage im Fach: Das Lobwort kommt auf demselben Weg wie im Spiel. */
const ablage = () => h.g(() => {
  const s = __mess.szene();
  s.running = true;
  const fach = s.shelves[0];
  fach.items.splice(0).forEach((it) => it.destroy());
  s.combo = 14;
  s.comboLeft = s.comboWindow;
  if (!s.items.length) s.spawn(fach.product, 5, fach.x + 40, 1000, fach.x + 40, 1000, 0);
  const it = s.items.find((i) => i.product.id === fach.product.id) ?? s.items[0];
  it.product = fach.product;
  it.origin = null;
  it.setPosition(fach.x + 40, fach.y + 70);
  s.drop(it);
});
const lobwort = async () => {
  await ablage();
  // Auch die Kombo wippt dabei kurz. Gezählt wird, wenn beide stehen.
  await h.bis(() => { const s = __mess.szene(), o = s.children.list.find((x) => x.name === 'ruf'); return !!o && o.scaleX > 0.98 && o.alpha === 1 && !s.tweens.isTweening(s.comboText); }, null, 'das Lobwort steht');
  await h.g(() => { const s = __mess.szene(); s.running = false; s.drawHud(); __mess.bild(); });
};
/** Dieselbe Ablage, während die Kontroll-Tafel steht. Eine halbe Sekunde lang darf kein Lobwort aufspringen. */
const keinLobwort = async (wo) => {
  await ablage();
  const { kombo, tafel, da } = await h.g(() => {
    const s = __mess.szene();
    const kombo = s.combo;
    let da = null;
    for (let i = 0; i < 10; i++) {
      __mess.schritt(1);
      const o = s.children.list.find((x) => x.name === 'ruf');
      const r = o && __mess.mass(o);
      if (r) da = r;
    }
    s.running = false;
    __mess.bild();
    return { kombo, tafel: !!s.inspectBox?.visible, da };
  });
  if (kombo !== 15) kaputt.push(`${wo}: die 15. gute Ablage zählt nicht (Kombo ${kombo})`);
  if (!tafel) kaputt.push(`${wo}: die Kontroll-Tafel ist zu früh weg`);
  if (da) fund('laden', 'lob|kontrolle', wo, da.w * da.h, `Lobwort springt auf, obwohl die Kontroll-Tafel steht, ${Math.round(da.w)} × ${Math.round(da.h)} Punkte bei ${Math.round(da.x)},${Math.round(da.y)}`);
};
let bilder = 0;
const pruefe = async (wo, soll) => {
  bilder++;
  const { teile, zone } = await h.g(imFenster);
  for (const name of soll) if (!teile[name]) kaputt.push(`${wo}: ${name} fehlt`);
  const namen = Object.keys(teile);
  namen.forEach((a, i) => namen.slice(i + 1).forEach((b) => {
    const da = schnitt(teile[a], teile[b]);
    if (da) fund('laden', `${a}|${b}|${wo.split(' ').pop()}`, wo, da.mass, `${a} liegt auf ${b}, ${da.text}`);
  }));
  const tafel = teile['Kontroll-Tafel']?.[0];
  if (tafel) {
    if (!zone) kaputt.push(`${wo}: die Lieferzone fehlt`);
    else if (tafel.y + tafel.h > zone.y + 1) fund('laden', `zone|${wo.split(' ').pop()}`, wo, tafel.y + tafel.h - zone.y, `Kontroll-Tafel liegt ${Math.round(Math.min(tafel.h, tafel.y + tafel.h - zone.y))} Punkte tief in der Lieferzone, y ${Math.round(tafel.y)} bis ${Math.round(tafel.y + tafel.h)}, die Zone beginnt bei ${Math.round(zone.y)}`);
  }
};
/** Ein Ereignis, zwei Ereignisse (die breiteste Kreidetafel) oder keins. */
const EREIGNISSE = [['', 'ruhig'], ['schule', 'mit Ereignis'], ['schule+markt', 'mit zwei Ereignissen']];

async function rechtecke(lang) {
  const lagen = gewaehlt(LAGEN, bereiche);
  if (lagen.length) await h.starte('bahnhof', lang);
  for (const l of lagen) for (const [ereignis, tag] of EREIGNISSE) for (const leitung of [true, false]) {
    if (l.andrang && ereignis) continue; // Am Großandrang ist nie noch etwas anderes los.
    const wo = `${l.id} ${lang}, ${tag}, ${leitung ? 'mit' : 'ohne'} Leitung`;
    h.ort(wo);
    // Quer darf Jacki der Kontroll-Tafel Platz machen.
    const jacki = l.id === 'laden/kontrolle' && !h.hoch ? [] : ['Jacki'];
    const soll = [...l.soll, ...jacki, ...(leitung ? ['Vorspulen'] : []), ...(ereignis ? ['Kreidetafel'] : [])];
    try {
      await stelle(h, l, { ereignis, leitung, ruhig: !ereignis, sekunden: 3 });
      // Erst wenn das letzte Schwebende weg ist, zählt das Bild.
      await h.g(() => __mess.schritt(20));
      await h.luft();
      for (const n of [2, 15, 99]) {
        await kombo(n);
        await pruefe(`${wo}, Kombo ${n}`, [...soll, 'Kombo']);
        if (n === 15) await h.foto(`${form}_frei_${wo}`);
      }
      if (l.id === 'laden/kontrolle') await keinLobwort(`${wo}, Lobwort`); else { await lobwort(); await pruefe(`${wo}, Lobwort`, soll); }
      await h.foto(`${form}_frei_${wo}_lob`);
    } catch (e) { kaputt.push(`${wo}: ${e.message.split('\n')[0]}`); }
  }

  // Abends spricht Jacki oder Frau Ilse, und Sterne, Ladenkasse und „Alles zeigen“ bleiben frei. Hofstempel und Brief liegen nicht auf der Überschrift.
  const abende = gewaehlt(ORTE.filter((o) => ['abend/tag1', 'abend/ilse', 'abend/schild', 'abend/stempel', 'abend/baustelle-schild'].includes(o.id)), bereiche);
  // Milchwache: Kommt gleich nach dem Sieg ein Schild, steht es neben der Siegtafel.
  const siege = gewaehlt(ORTE.filter((o) => o.id === 'wache/sieg'), bereiche);
  let da = '';
  for (const o of [...abende, ...siege].sort((a, b) => a.stand.localeCompare(b.stand))) {
    const wo = `${o.id} ${lang}`;
    h.ort(wo);
    try {
      if (da !== o.stand) await h.starte(da = o.stand, lang);
      await o.auf(h);
      if (o.id === 'wache/sieg') {
        await h.g(() => { __mess.schildZaehlt = true; __feier.melde(__mess.szene(), { head: 'Probe', text: 'Ein Schild', bild: 'medal', name: 'meldung' }); });
        await h.bis(() => __mess.szene().children.list.some((x) => x.name === 'meldung' && x.alpha === 1), null, 'das Schild steht');
      } else await h.ruhe();
      const { unten, oben, marken } = await h.g(() => {
        const s = __mess.szene(), M = __mess;
        const schilder = s.children.list.filter((x) => x.depth === 990 && x.type === 'Container').map((x) => ['Schild', [M.mass(x)]]);
        const blasen = __story.bubbles().filter((b) => b.scene === s && b.open).map((b) => ['Blase', [M.mass(b.g), M.mass(b.tagBg)]]);
        const marken = s.scene.key === 'Shop' ? s.children.list.filter((x) => ['hofstempel', 'ladengeschichten'].includes(x.name)).map((x) => [x.name === 'hofstempel' ? 'Hofstempel' : 'Brief', [M.mass(x)]]) : [];
        const unten = s.scene.key === 'Shop'
          ? [['Überschrift', [M.mass(s.children.getByName('abend-titel'))]], ...s.feier.sterne.map((x, i) => [`Stern ${i + 1}`, [M.mass(x.bild)]]), ['Ladenkasse', [M.mass(s.feier.kasseText)]], ['Alles zeigen', [M.mass(s.children.getByName('alles-zeigen'))]]]
          : [['Siegtafel', s.banner.map((x) => M.mass(x))]];
        const da = (teile) => teile.map(([name, r]) => [name, r.filter(Boolean)]).filter(([, r]) => r.length);
        return { oben: da([...schilder, ...blasen]), marken: da(marken), unten: da(unten) };
      });
      bilder++;
      if (o.id === 'abend/stempel') { if (!marken.some(([name]) => name === 'Hofstempel') || !unten.some(([name]) => name === 'Überschrift')) kaputt.push(`${wo}: Hofstempel oder Überschrift fehlt`); }
      else if (!oben.length) kaputt.push(`${wo}: weder Blase noch Schild zu sehen`);
      if (!unten.length) kaputt.push(`${wo}: weder Sterne noch Siegtafel zu sehen`);
      for (const [a, r] of [...oben, ...marken]) for (const [b, q] of unten) {
        const da = schnitt(r, q);
        if (da) fund(o.id.split('/')[0], `${a}|${b}|${o.id}`, wo, da.mass, `${a} liegt auf ${b}, ${da.text}`);
      }
      await h.foto(`${form}_frei_${wo}`);
    } catch (e) { kaputt.push(`${wo}: ${e.message.split('\n')[0]}`); }
  }
}

// ---------- Tippflächen ----------

let flaechen = 0;
async function tippen(lang) {
  const orte = gewaehlt(ORTE, bereiche);
  for (const stand of [...new Set(orte.map((o) => o.stand))]) {
    await h.starte(stand, lang);
    for (const o of orte.filter((x) => x.stand === stand)) {
      h.ort(`${o.id} ${lang}`);
      try {
        await o.auf(h);
        await h.ruhe();
        if (o.da && !(await h.g(o.da))) kaputt.push(`${o.id} ${lang}: die Tafel ist nicht da`);
        // Was beim Schieben und Blättern stehen bleibt, zählt nur einmal.
        const alle = [], schon = new Set();
        for await (const n of h.ansichten(o)) {
          for (const t of await h.g(() => __mess.tippen())) {
            const namen = [t.id && `#${t.id}`, `${t.was}|${[t.x, t.y, t.w, t.h].map(Math.round)}`].filter(Boolean);
            if (!namen.some((x) => schon.has(x))) alle.push(t);
            namen.forEach((x) => schon.add(x));
          }
          await h.foto(`${form}_tippen_${lang}_${o.id}${n > 1 ? '_' + n : ''}`);
        }
        if (!alle.length) kaputt.push(`${o.id} ${lang}: keine Tippfläche gefunden`);
        flaechen += alle.length;
        for (const t of alle) {
          if (t.h >= GREIF - 0.5) continue;
          fund(o.id.split('/')[0] + ' tippen', `${t.was.replace(/\d+/g, '0')}|${Math.round(t.h)}`, `${o.id} ${lang}`, GREIF - t.h,
            `${t.was} ist ${Math.round(t.h)} hoch (${zahl(t.h * K)} px, nötig ${GREIF} Punkte), ${Math.round(t.w)} breit, bei ${Math.round(t.x + t.w / 2)},${Math.round(t.y + t.h / 2)}`);
        }
      } catch (e) { kaputt.push(`${o.id} ${lang}: ${e.message.split('\n')[0]}`); }
    }
  }
}

gibtEs([...ORTE, ...LAGEN], bereiche);
for (const lang of sprachen) {
  if (WAS !== 'tippen') await rechtecke(lang);
  if (WAS !== 'rechtecke' && FORMEN[form].hoch) await tippen(lang);
}
await h.zu();
if (!bilder && !flaechen) kaputt.push('nichts gemessen: In diesem Bereich gibt es diese Prüfung nicht');
const bilanz = {};
/** „laden/zug de, ruhig, mit Leitung, Kombo 2“ wird „zug“, bei mehreren Sprachen „zug de“. */
const kurz = (wo) => wo.split(',')[0].split('/')[1].split(' ').slice(0, sprachen.length > 1 ? 2 : 1).join(' ');
for (const f of funde.values()) {
  const auch = [...new Set(f.orte.map(kurz))].filter((o) => o !== kurz(f.wo));
  console.log(`FEHLER ${f.wo}: ${f.zeile}${auch.length ? '. Auch in ' + auch.join(', ') : ''}${f.orte.length > auch.length + 1 ? ` (${f.orte.length} Fälle)` : ''}`);
  bilanz[f.gruppe] = (bilanz[f.gruppe] ?? 0) + 1;
}
console.log(`\n${form}, ${bilder} Bilder auf Überschneidung geprüft, ${flaechen} Tippflächen gemessen`);
for (const [g, n] of Object.entries(bilanz)) console.log(`${g}: ${n}`);
for (const k of kaputt) console.log('NOT FOUND ' + k);
console.log('errors ' + JSON.stringify([...new Set(h.fehler)]));
const gut = !funde.size && !kaputt.length && !h.fehler.length;
console.log(gut ? 'ALLES OK' : `${funde.size} Stellen zu eng oder zu klein`);
process.exit(gut ? 0 : 1);
