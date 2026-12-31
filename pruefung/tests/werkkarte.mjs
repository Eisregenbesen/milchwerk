// Das Milchwerk auf der Karte (seit 0.99.54): `src/werkTafel.ts`, `src/werkPost.ts` und das Blatt in TownScene.
//  1. Fertiges Werk: Schild, Knopf „Zur Werkschicht“, goldener Punkt bis zum ersten Öffnen, Weg in den Versand und zurück.
//  2. Post 1 und Post 2: wann sie kommen, wie oft, und dass nur ein sichtbares Schild als gesagt zählt.
//  3. Fest, neue Stadt, Erfolge, neue Tiere und Post am selben Tag: nie zwei Ansagen auf einmal, höchstens eine Neuheit je Tag.
//  4. Das letzte Viertelziel fällt auf der Karte: „Jetzt baut die ganze Stadt mit!“, danach geht die Tafel mit der Baukasse auf.
//  5. Meldungen liegen nie auf einem offenen Blatt, auch nicht auf kurzen Handys (720 × 1280) und nicht quer. Jedes Blatt nennt genau seine
//     Fläche, ohne Meldung ist die Karte nicht beschäftigt (Dank nach dem Ausbau), und was verdeckt wird, kommt in der nächsten Szene.
//  6. Ein echter Stand aus 0.99.52 mit angefangener Generalprobe lädt ohne Verlust.
//  7. Auf jedem Blatt des Milchwerks ist alles zu lesen: nichts unter einem Knopf, nichts aufeinander, nichts gekürzt. Vor dem Bezahlen
//     steht da, dass die besondere Schicht danach weg ist.
//   node tests/werkkarte.mjs <port|gross|kurz|land|landgross> <de|en|es|ru|alle>   BILDER=<ordner> legt Bilder ab. Endet mit „ALLES OK“.
import { oeffne, ORTE, stand, werte } from './_orte.mjs';

const { form, sprachen } = werte();
const h = await oeffne(form);
const kaputt = [];
const check = (gut, was, mehr = '') => { console.log(gut ? 'ok    ' : 'FEHLER', was, gut ? '' : JSON.stringify(mehr).slice(0, 900)); if (!gut) kaputt.push(was); };
/** Ohne Umbrüche. Zweizeilig fällt am Schild der Punkt zwischen den Teilen weg. */
const glatt = (x) => (x ?? '').replace(/( ·)?\s+/g, ' ').trim();

/** Legt in der Seite bereit, womit der Test Feste, Postkarten, Blasen und Blätter weiterdrückt, sobald ihr Knopf da ist. */
const bereit = () => h.g(() => {
  window.__weiter = () => {
    const s = __mess.szene(), f = __game.input.activePointer;
    const knopf = s.children.list.filter((o) => o.type === 'Container' && o.depth >= 6100 && o.visible && o.alpha > 0.9 && o.input?.enabled && o.listenerCount('pointerdown') && o.list.some((t) => t.type === 'Text')).at(-1);
    if (knopf) knopf.emit('pointerdown', f, 0, 0, { stopPropagation() {} });
    else if (s.festBox) { if (s.festFertig) s.endFest(); }
    else if (s.card && !s.busy) s.closeCard(false);
    for (const b of __story.bubbles()) if (b.scene === s && b.open) b.close();
  };
});
/** Einmal still laufen lassen: Was der Stand ohnehin noch anzusagen hat (Erfolge, Tiere), ist danach weg. */
const vorlauf = async () => { await h.g(() => { __mess.nach('Map', { quiet: true }); }); await hoerZu(14); };

/** Richtet das Milchwerk her und öffnet die Karte wie im Spiel, mit allen Ansagen. `o` geht über den Stand. */
async function karte(o, daten = {}) {
  await h.zurueck();
  await h.g(([o, daten]) => {
    const sv = __save(), c = sv.city;
    Object.assign(c, { goals: c.goals.map(() => true), feste: [], fest: true, werkBau: 0, werkKasse: 0, plans: [], ...o.stadt });
    c.built.milchwerk = 1;
    Object.assign(sv.werk, __werk.freshWerk(), { gesehen: !!o.gesehen, siegel: { ...o.siegel } });
    delete sv.zahl.werkPost; delete sv.zahl.werkPostTag;
    Object.assign(sv.zahl, o.zahl);
    __mess.wuerfel('karte');
  }, [o, daten]);
  if (o.ruhig) {
    await vorlauf();
    await h.g((o) => { const z = __save().zahl; delete z.werkPost; delete z.werkPostTag; Object.assign(z, o.zahl); __save().werk.gesehen = !!o.gesehen; Object.assign(__save().city, o.stadt); }, o);
  }
  await h.g(([o, daten]) => {
    const sv = __save();
    if (o.erfolge) sv.erfolge = [];
    if (o.tiere) sv.leben.news = o.tiere;
    __mess.nach('Map', daten);
  }, [o, daten]);
  await h.bis(() => __mess.szene().scene.key === 'Map' && __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht');
}
/** Läuft `sek` Sekunden und schreibt mit, welche Ansagen gerade zu sehen sind. Feste und Tafeln drückt der Test weiter, sobald sie fertig sind. */
async function hoerZu(sek, weiter = true) {
  const film = [];
  for (let i = 0; i < sek * 2; i++) {
    film.push(...await h.g((weiter) => {
      const out = [];
      for (let k = 0; k < 5; k++) {
        __mess.schritt(2);
        const s = __mess.szene();
        if (s.scene.key !== 'Map') { out.push([s.scene.key]); continue; }
        const da = [];
        if (s.festBox) da.push('fest');
        if (s.workBox) da.push('projekt');
        if (s.card) da.push('blatt:' + s.card.id);
        if (s.jackiSay) da.push('jacki');
        if (__story.chapter.postcard || __story.chapter.scene || __story.chapter.finale) da.push('postkarte');
        for (const b of __story.bubbles()) if (b.scene === s && b.open) da.push('blase');
        for (const o of s.children.list) if (o.active && o.visible && (o.depth === 990 && o.type === 'Container' || o.name === 'lebenNews')) da.push(o.name === 'werkpost' ? 'post:' + o.list.filter((t) => t.type === 'Text').at(-1).text : o.name === 'lebenNews' ? 'tiere' : 'schild');
        out.push(da);
        if (weiter) __weiter();
      }
      return out;
    }, weiter));
    await h.luft();
  }
  return { zugleich: [...new Set(film.filter((x) => x.length > 1).map((x) => x.join(' + ')))], folge: film.map((x) => x.join(' + ')).filter((x, i, a) => x && x !== a[i - 1]) };
}
const post = (f) => f.folge.filter((x) => x.startsWith('post:')).map((x) => glatt(x.slice(5)));
/** Das Schild am Werk, wie es auf der Karte steht. */
const schild = () => h.g(() => {
  const s = __mess.szene(), p = s.stopAt('werk');
  s.closeCard(false); s.setView(p.x, p.y, 0.62); s.apply();
  const t = s.tags.find((t) => t.kind === 'stand' && t.id === 'werk'), alle = [];
  const geh = (o) => { alle.push(o); o.list?.forEach(geh); };
  geh(t.box);
  return { text: alle.filter((o) => o.type === 'Text').map((o) => o.text).join(' '), punkt: alle.some((o) => o.name === 'werkPunkt'), sichtbar: t.box.visible && t.box.alpha > 0.5, x: t.box.x, y: t.box.y };
});
/** Ein Ding auf dem offenen Blatt, auch in einem Kasten darin. */
const teil = (name) => h.g((name) => {
  const such = (l) => { for (const o of l ?? []) { if (o.name === name) return o; const k = such(o.list); if (k) return k; } return null; };
  const o = such(__mess.szene().card?.parts);
  if (!o) return null;
  const r = __mess.mass(o);
  return { ...r, text: o.type === 'Text' ? o.text : o.list?.find((t) => t.type === 'Text')?.text };
}, name);
/** Ein Tipp mit dem Finger, in Spielpunkten. */
const tipp = async (x, y) => {
  const k = await h.g(() => { const r = __game.canvas.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / __game.scale.width }; });
  await h.p.touchscreen.tap(k.x + x * k.k, k.y + y * k.k);
  await h.g(() => __mess.schritt(6));
};

for (const lang of sprachen) {
  h.ort('werkkarte ' + lang);
  await h.starte('feinkost', lang);
  await bereit();
  const wk = (de, ...a) => h.g(([de, a]) => __werk.wk(de, ...a), [de, a]);

  // ---------- 1. Das fertige Werk: Schild, Tafel, Weg in den Versand und zurück ----------
  await karte({}, { quiet: true });
  await h.g(() => { __save().zahl.werkPost = 1; });
  let s = await schild();
  check(glatt(s.text) === glatt(await wk('Werkschicht · Netz {0}/{1}', 0, 35)) && s.punkt && s.sichtbar, `${lang}: Am Werk steht „Werkschicht · Netz 0/35“ mit goldenem Punkt`, s);
  await h.foto(`${form}_${lang}_schild`);
  await tipp(s.x, s.y);
  await h.bis(() => !!__mess.szene().card, null, 'das Blatt nach dem Tipp auf das Schild');
  await h.g(() => __mess.schritt(12));
  let k = await teil('werk:schicht');
  const mindest = h.hoch ? 74 : 48;
  check(k && glatt(k.text) === glatt(await wk('Zur Werkschicht')) && k.h >= mindest && k.w > (h.hoch ? 560 : 480), `${lang}: Auf der Tafel steht der breite Knopf „Zur Werkschicht“`, k);
  check(!!(await teil('werkPunkt')) && !!(await teil('werk:was')) && glatt((await teil('werk:netz')).text) === glatt(await wk('Handelsnetz {0}/{1}', 0, 35)), `${lang}: Dazu goldener Punkt, ein Satz und das Handelsnetz`);
  await h.foto(`${form}_${lang}_tafel`);
  await tipp(k.x + k.w / 2, k.y + k.h / 2);
  await h.bis(() => __mess.szene()?.scene.key === 'Werk', null, 'der Versand nach dem Tipp auf den Knopf');
  check(await h.g(() => __save().werk.gesehen), `${lang}: Der Tipp führt in den Versand`);
  await h.g(() => __mess.szene().zurueck());
  await h.bis(() => __mess.szene()?.scene.key === 'Map' && __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'zurück auf der Karte');
  await h.g(() => { Object.assign(__save().werk.siegel, { wiesenau: 14, muehlbach: 6 }); __mess.nach('Map', { quiet: true }); });
  await h.bis(() => __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht');
  s = await schild();
  check(!s.punkt && glatt(s.text) === glatt(await wk('Werkschicht · Netz {0}/{1}', 3, 35)), `${lang}: Danach ist der Punkt am Schild weg, das Netz zählt mit`, s);
  await h.g(() => { __mess.szene().openCard('werk', false); __mess.schritt(2); });
  check(!(await teil('werkPunkt')) && !(await teil('werk:was')) && glatt((await teil('werk:netz')).text) === glatt(await wk('Handelsnetz {0}/{1}', 3, 35)), `${lang}: Auf der Tafel fehlt der Punkt jetzt auch`);
  // Fertig ausgebautes Netz
  await h.g(() => { for (const x of __werk.STAEDTE) __save().werk.siegel[x.id] = 25; __mess.nach('Map', { quiet: true }); });
  await h.bis(() => __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht');
  check(glatt((await schild()).text) === glatt(await wk('Milchwerk des Landes')), `${lang}: Mit vollem Handelsnetz steht dort „Milchwerk des Landes“`);

  // ---------- 2. Post 1 und Post 2 ----------
  const EINS = glatt(await wk('Neu: Im Milchwerk gibt es jetzt Arbeit für dich.')), zwei = async (n) => glatt(await wk('Post aus {0}! Die brauchen dringend Nachschub.', await wk(n)));
  await karte({ ruhig: true });
  let f = await hoerZu(12);
  check(post(f).join() === EINS && !f.zugleich.length && (await h.g(() => __save().zahl.werkPost)) === 1, `${lang}: Post 1 kommt einmal, solange niemand im Versand war`, f);
  await h.g(() => __mess.nach('Map', {}));
  f = await hoerZu(10);
  check(!post(f).length, `${lang}: Beim nächsten Besuch kommt sie nicht wieder`, f);
  if (lang === sprachen[0]) {
    await karte({ ruhig: true,  gesehen: true });
    f = await hoerZu(10);
    check(!post(f).length, 'Wer den Versand schon kennt, bekommt keine Post 1', f);
    await karte({ ruhig: true,  gesehen: true, siegel: { wiesenau: 5 }, zahl: { werkPost: 1 } });
    f = await hoerZu(10);
    check(post(f).join() === (await zwei('Mühlbach')), 'Post 2 kommt, sobald eine neue Stadt bestellt', f);
    await h.g(() => { Object.assign(__save().werk.siegel, { muehlbach: 5 }); __mess.nach('Map', {}); });
    f = await hoerZu(10);
    check(!post(f).length, 'Die nächste Stadt wartet bis morgen', f);
    await h.g(() => { __save().zahl.werkPostTag -= 1; __mess.nach('Map', {}); });
    f = await hoerZu(10);
    check(post(f).join() === (await zwei('Neumarkt')), 'Am nächsten Tag kommt ihre Post', f);
    await karte({ ruhig: true,  gesehen: true, siegel: { wiesenau: 5, muehlbach: 1 }, zahl: { werkPost: 1 } });
    f = await hoerZu(10);
    check(!post(f).length, 'Wer die Stadt schon beliefert, bekommt keine Post von ihr', f);
    // Ein Blatt liegt von Anfang an offen: Das Schild wartet und gilt nicht als gesagt.
    await karte({ ruhig: true }, { focus: 'werk' });
    f = await hoerZu(8, false);
    check(!post(f).length && !(await h.g(() => __save().zahl.werkPost)), 'Solange ein Blatt offen ist, wartet die Post, und sie gilt nicht als gesagt', f);
    await h.g(() => __mess.szene().closeCard(false));
    f = await hoerZu(8);
    check(post(f).join() === EINS, 'Danach kommt sie', f);
  }

  // ---------- 3. Alles auf einmal ----------
  if (lang === sprachen[0]) {
    const tiere = await h.g(() => (__leben.TIERE ?? []).slice(0, 2).map((t) => t.id));
    check(tiere.length === 2, 'Für die Probe gibt es zwei Tiere', tiere);
    for (const [was, o, erwartet] of [
      ['Milchwerkfest, Erfolge, Tiere und Post 1', { stadt: { fest: false }, siegel: { wiesenau: 5 }, erfolge: true, tiere }, [EINS]],
      ['Milchwerkfest, Erfolge, Tiere und eine neue Stadt', { stadt: { fest: false }, gesehen: true, siegel: { wiesenau: 5 }, zahl: { werkPost: 1 }, erfolge: true, tiere }, []],
      ['Viertelfest, Erfolge und eine neue Stadt', { stadt: { feste: [6] }, gesehen: true, siegel: { wiesenau: 5 }, zahl: { werkPost: 1 }, erfolge: true, tiere }, []],
      ['Erfolge, Tiere und eine neue Stadt', { gesehen: true, siegel: { wiesenau: 5 }, zahl: { werkPost: 1 }, erfolge: true, tiere }, []],
    ]) {
      await karte(o);
      f = await hoerZu(75);
      check(!f.zugleich.length, `${was}: nie zwei Ansagen auf einmal`, f);
      if (o.stadt) check(f.folge.some((x) => x.startsWith('fest')), `${was}: Das Fest ist gefeiert`, f.folge);
      if (o.tiere) check(f.folge.includes('tiere'), `${was}: Die Tiere sind angesagt`, f.folge);
      check(f.folge.includes('schild'), `${was}: Die Erfolge sind angesagt`, f.folge);
      const p = post(f);
      check(p.join() === erwartet.join(), `${was}: ${p.length ? 'Danach kommt die Post, einmal' : 'Heute gab es schon etwas Neues, die Stadt wartet bis morgen'}`, f.folge);
      console.log('      ', was, '→', f.folge.map((x) => x.slice(0, 40)).join(' | '));
      if (p.length) continue;
      await h.g(() => { __save().zahl.werkPostTag -= 1; __mess.nach('Map', {}); });
      f = await hoerZu(20);
      check(post(f).join() === (await zwei('Mühlbach')) && !f.zugleich.length, `${was}: Am nächsten Tag kommt die Post aus der neuen Stadt`, f);
    }
  }

  // ---------- 4. Das letzte Viertelziel fällt auf der Karte ----------
  await h.zurueck();
  await h.g(() => {
    const sv = __save(), c = sv.city, bahn = JSON.parse(JSON.stringify(Object.values(sv.shops)[0]));
    // Alle Märkte sind geschafft, dem letzten Ziel fehlt nur noch die dritte Aufgabe.
    for (const m of ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof']) { if (m !== sv.mode) sv.shops[m] ??= { ...bahn, stars: 40, taler: 500 }; if (!sv.miles.includes(m + '-sterne')) sv.miles.push(m + '-sterne'); }
    delete c.built.milchwerk;
    c.tally.feste = 0;
    Object.assign(c, { goals: c.goals.map((_, i) => i < 6), feste: [], plans: [], werkBau: 0, werkKasse: 0 });
    for (const b of __city.GOALS[6].build) c.built[b] = Math.max(1, c.built[b] ?? 0);
    for (const p of c.town.placed) if (['bauernhaus', 'reihenhaus', 'wohnblock', 'hochhaus'].includes(p.id)) p.level = 3;
    __mess.nach('Map', { quiet: true });
  });
  await h.bis(() => __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht');
  const vorher = await h.g(() => ({ goals: __save().city.goals.filter(Boolean).length, tafel: !!__mess.szene().festBox }));
  // Dem letzten Ziel fehlt das Stadtfest. „Feiern“ am Auftragsbrett erfüllt es, ohne dass jemand in den Bauhof geht.
  await h.g(() => { const sv = __save(), c = sv.city; sv.stadt = 500000; delete c.party; for (const [g, n] of Object.entries(__city.FEST.goods)) c.stock[g] = n; __mess.szene().openHub('wuensche', false); __mess.szene().partyHub(); });
  await h.bis(() => !!__mess.szene().festBox, null, 'das Viertelfest');
  const satz = await h.g(() => __baukasse.bkt('Jetzt baut die ganze Stadt mit!'));
  await h.g(() => __mess.schritt(60));
  const fest = await h.g(() => { const out = [], s = __mess.szene(); const geh = (o) => { if (o.type === 'Text' && __mess.mass(o)) out.push([o.text, __mess.mass(o), parseFloat(o.style.fontSize) * o.getWorldTransformMatrix().scaleY]); o.list?.forEach(geh); }; s.festBox.forEach(geh); return { out, W: s.scale.width, H: s.scale.height }; });
  const zeile = fest.out.find((x) => glatt(x[0]) === glatt(satz));
  check(vorher.goals === 6 && !vorher.tafel && zeile && zeile[1].x >= 0 && zeile[1].x + zeile[1].w <= fest.W && zeile[2] >= (h.hoch ? 20.3 : 16), `${lang}: Mit dem letzten Viertelziel auf der Karte sagt das Fest „${satz}“`, [vorher, fest.out.map((x) => x[0])]);
  await h.foto(`${form}_${lang}_letztesziel`);
  await h.bis(() => { const s = __mess.szene(); if (s.card?.id === 'werk') return true; __weiter(); return false; }, null, 'die Tafel des Milchwerks nach dem Fest');
  await h.g(() => __mess.schritt(12));
  check(!!(await teil('bau:zahl')) && !!(await teil('bau:start')), `${lang}: Danach liegt die Tafel mit Baukasse und besonderer Schicht offen`);
  await h.foto(`${form}_${lang}_nachdemfest`);

  // Sind alle Teile und das Geld da, nennt der Hinweis unten auf der Karte den nächsten Schritt mit den Worten vom Knopf im Bauhof.
  const hinweis = [];
  for (const etappe of [0, 1, 2]) {
    await h.g((etappe) => { const c = __save().city; c.progress.milchwerk = __city.building('milchwerk').parts.map((q) => q.n); c.werkBau = etappe; c.werkKasse = 9e5; __mess.nach('Map', { quiet: true }); }, etappe);
    await h.bis(() => __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht');
    hinweis.push(await h.g((n) => { __mess.schritt(30); const soll = __baukasse.bkt(n === 3 ? 'Etappe {0} · Eröffnen' : 'Etappe {0} · Weiterbauen', n), alle = __mess.texte().map((t) => t.text.replace(/\s+/g, ' ')); return { soll, da: alle.includes(soll), alle }; }, etappe + 1));
  }
  check(hinweis.every((x) => x.da), `${lang}: Ist alles bezahlt und geliefert, steht auf der Karte „${hinweis[0].soll}“`, hinweis.filter((x) => !x.da));

  // ---------- 5. Meldungen und Blätter ----------
  if (lang === sprachen[0]) for (const [name, oeffneBlatt] of [['Auftragsbrett', () => __mess.szene().openHub('auftraege', false)], ['Milchwerk', () => __mess.szene().openCard('werk', false)], ['Notizbuch', () => __mess.szene().openAlbum(0)]]) {
    await karte({ gesehen: true, zahl: { werkPost: 9 } }, { quiet: true });
    await h.g(oeffneBlatt);
    await h.g(() => { __mess.schritt(12); __feier.melde(__mess.szene(), { name: 'probe', head: 'Probe', text: 'Dieses Schild darf nie auf dem Blatt liegen.' }); });
    const sieh = (sek) => h.g((sek) => {
      let da = 0, drauf = null;
      for (let i = 0; i < sek * 20; i++) {
        __mess.schritt(1);
        const s = __mess.szene(), o = s.children.getByName('probe');
        if (!o || o.alpha < 0.3) continue;
        da++;
        const a = __mess.mass(o), b = s.card?.feld;
        if (b && a.x < b.right - 2 && a.x + a.w > b.left + 2 && a.y < b.bottom - 2 && a.y + a.h > b.top + 2) drauf ??= [a, { x: b.left, y: b.top, r: b.right, b: b.bottom }];
      }
      return { da, drauf };
    }, sek);
    const offen = await sieh(6);
    await h.g(() => __mess.szene().closeCard(false));
    const zu = await sieh(5);
    check(!offen.drauf && !zu.drauf, `${name}: Die Meldung liegt nie auf dem offenen Blatt`, [offen, zu]);
    check(offen.da + zu.da > 20, `${name}: Sie kommt ${offen.da ? 'daneben' : 'danach'}`, [offen, zu]);
  }

  if (lang === sprachen[0]) {
    // Jedes Blatt nennt genau die Fläche, die man von ihm sieht. Gemessen wird an der Fläche, die Tipper schluckt (60 höher als das Blatt).
    const haus = (id) => `openHouse(__town.layout.placed.find((p) => p.id === '${id}'))`;
    await karte({ gesehen: true, zahl: { werkPost: 9 } }, { quiet: true });
    const flaechen = await h.g((wege) => wege.map((weg) => {
      const s = __mess.szene();
      s.closeCard(false);
      (0, eval)(`(s) => s.${weg}`)(s);
      __mess.schritt(12);
      const blatt = s.card?.parts.find((o) => o.type === 'Container'), zone = blatt?.list.find((o) => o.type === 'Zone' && !o.x && !o.y && o.width > 500), d = s.decke();
      const soll = zone && [blatt.x, blatt.y, blatt.x + zone.width, blatt.y + zone.height - 60].map(Math.round), ist = d && [d.left, d.top, d.right, d.bottom].map(Math.round);
      return { weg, soll, ist, gut: !!soll && JSON.stringify(soll) === JSON.stringify(ist) };
    }), [haus('kuhweide'), haus('bauhof'), haus('kaeserei'), haus('bauernhaus'), "zumWunsch('grund:4')", "openHub('auftraege', false)", 'openOverview(false)', "openCard('feinkost', false)", "openCard('werk', false)", 'openTown(false)', 'openMenu(false)', 'openAlbum(0)']);
    check(flaechen.every((x) => x.gut), 'Jedes Blatt nennt genau seine Fläche', flaechen.filter((x) => !x.gut));

    // Ausbauen mit offenem Hausblatt: Gibt es nichts zu melden, ist die Karte gleich wieder frei, und die Bewohner bedanken sich über dem Blatt.
    await karte({ gesehen: true, zahl: { werkPost: 9 } }, { quiet: true });
    await h.g(() => { const s = __mess.szene(), p = __town.layout.placed.find((p) => p.id === 'kuhweide'); __save().stadt = 9e6; s.freude.test.dank.vergiss(); s.openHouse(p); __mess.schritt(20); s.upgradeHouse(p); });
    const dank = await h.g(() => { const s = __mess.szene(), stufe = s.card?.id; let frei = 0, da = 0; for (let i = 1; i <= 100 && !da; i++) { __mess.schritt(1); if (!frei && i > 12 && !__feier.laeuft(s)) frei = i * 50; if (s.freude.dank) da = i * 50; } return { blatt: s.card?.id, stufe, frei, da, text: s.freude.dank?.text }; });
    check(dank.blatt === 'haus' && dank.frei > 0 && dank.frei <= 1000 && dank.da > 0 && dank.da <= 4000, 'Nach dem Ausbauen bedanken sich die Bewohner über dem offenen Blatt', dank);
    // Auch wenn ein Blatt genau über dem Platz der Schilder liegt: Ohne Meldung ist die Karte nicht beschäftigt.
    await h.g(() => { const s = __mess.szene(); s.closeCard(false); s.openHub('auftraege', false); s.card.feld.setTo(0, 0, s.scale.width, s.scale.height); __feier.zeigen(s); __mess.schritt(20); });
    check(!(await h.g(() => __feier.laeuft(__mess.szene()))), 'Ohne Meldung wartet auch unter einem hohen Blatt nichts');
    // Kommt ein Erfolg dazu, während ein neues Stück für den Schmuck wartet, geht keins von beiden verloren.
    const beide = await h.g(() => {
      const s = __mess.szene(), sv = __save(), da = [];
      sv.look.told = __schmuck.rewardsAt(sv.erfolge.length) - 1;
      __feier.zeigen(s); __mess.schritt(20); __feier.schlange.push('kombo20'); s.closeCard(false);
      for (let i = 0; i < 200; i++) { __mess.schritt(1); const t = s.children.getByName('meldung')?.list.findLast((o) => o.type === 'Text').text; if (t && !da.includes(t)) da.push(t); }
      return { da, rest: [...__feier.schlange] };
    });
    check(beide.da.length === 2 && !beide.rest.length, 'Ein neuer Erfolg verdrängt kein wartendes Stück für den Schmuck', beide);

    // Der gelbe Streifen „… wartet auf einen Bauplatz“ bleibt liegen, bis jemand baut: Ein Schild wartet nicht auf ihn, und nichts liegt aufeinander.
    await karte({ gesehen: true, zahl: { werkPost: 9 } }, { quiet: true });
    const streifen = await h.g(() => {
      const s = __mess.szene();
      __town.layout.stock.push({ id: 'bauernhaus', stage: 1 }); __town.arrived = ['bauernhaus']; s.placeBanner();
      __mess.schritt(30);
      const stand = s.banner?.visible;
      __feier.melde(s, { name: 'probe', head: 'Probe', text: 'Kommt, ohne auf den Streifen zu warten.' });
      let da = 0, beide = 0, trifft = false;
      for (let i = 1; i <= 120; i++) {
        __mess.schritt(1);
        const o = s.children.getByName('probe');
        if (!o) continue;
        da ||= i * 50;
        const a = __mess.mass(o), b = s.banner.getBounds();
        if (a && a.x < b.right && a.x + a.w > b.left && a.y < b.bottom && a.y + a.h > b.top) { trifft = true; if (s.banner.visible) beide++; }
      }
      return { stand, da, beide, trifft, danach: s.banner?.visible };
    });
    check(streifen.stand && streifen.da > 0 && streifen.da <= 1500 && !streifen.beide && streifen.danach, 'Ein Schild wartet nicht auf den Streifen „… wartet auf einen Bauplatz“, der macht ihm so lange Platz', streifen);

    // Ein Erfolg, sein Helfer und ein Stück für den Schmuck: Verdeckt ein Blatt das Schild, bevor es zu lesen war, kommt alles in der nächsten Szene.
    const schilder = () => h.g(() => __mess.szene().children.list.filter((o) => ['meldung', 'belohnung'].includes(o.name) && o.alpha > 0.3).map((o) => o.list.filter((t) => t.type === 'Text').map((t) => t.text).join(' / ')).join());
    await karte({ gesehen: true, zahl: { werkPost: 9 } }, { quiet: true });
    await h.g(() => { __mess.nach('Map', { quiet: true }); __mess.schritt(40); const sv = __save(); sv.look.told = __schmuck.rewardsAt(sv.erfolge.length) - 1; sv.lern.da = sv.lern.da.filter((x) => x !== 'kh-hanne'); __feier.schlange.push('ordnung'); __feier.zeigen(__mess.szene()); });
    let erstes = '';
    for (let i = 0; i < 80 && !erstes; i++) { await h.g(() => __mess.schritt(1)); erstes = await schilder(); }
    await h.g(() => __mess.schritt(4));
    // Hochkant liegt das Hausblatt tief genug, dort bleibt das Schild stehen. Quer und auf dem kurzen Handy reicht das Auftragsbrett bis unter die Leiste.
    const deckt = form !== 'port' && form !== 'gross';
    await h.g((deckt) => { const s = __mess.szene(); if (deckt) s.openHub('auftraege', false); else s.openHouse(__town.layout.placed.find((p) => p.id === 'bauhof')); __mess.schritt(2); }, deckt);
    if (!deckt) {
      await h.g(() => __mess.schritt(5));
      check(!!erstes && (await schilder()) === erstes, 'Über dem Hausblatt bleibt das Schild stehen', erstes);
      // Weiter mit einem Blatt, das den Platz bedeckt.
      await h.g(() => { const s = __mess.szene(); s.card.feld.setTo(0, 0, s.scale.width, s.scale.height); __mess.schritt(2); });
    }
    // Mitten im Ausblenden geht es in den Bauhof.
    await h.g(() => __mess.szene().goYard());
    await h.bis(() => __mess.szene()?.scene.key === 'Bauhof', null, 'der Bauhof');
    const folge = [];
    for (let i = 0; i < 220; i++) { await h.g(() => __mess.schritt(1)); const x = await schilder(); if (x && x !== folge.at(-1)) folge.push(x); }
    check(!!erstes && folge[0] === erstes && folge.length === new Set(folge).size, 'Ein verdecktes Schild kommt in der nächsten Szene noch einmal, jedes genau einmal', [erstes, folge]);
    check(folge.length === 3, 'Seine Belohnung und das neue Stück im Schmuck kommen danach', folge);
    console.log('       ', folge.join(' | '));
  }

  // ---------- 6. Ein echter Stand aus 0.99.52 mit angefangener Generalprobe (24 Waren, 2 Aufträge, 8 Gäste) ----------
  const alt = stand('generalprobe');
  await h.starte('generalprobe', lang);
  const neu = await h.g(() => JSON.parse(JSON.stringify(__save())));
  if (lang === sprachen[0]) {
    check(alt.city.werkBau === 2 && alt.city.werkProbe.ware === 24 && !('werkKasse' in alt.city), 'Der alte Stand hat eine Generalprobe und noch keine Baukasse', alt.city.werkProbe);
    check(neu.city.werkBau === 2 && neu.city.werkKasse === 33000 && !('werkProbe' in neu.city) && !neu.city.werkTag, 'Was in der Generalprobe geschafft war, liegt als 33.000 Stadttaler in der Baukasse', [neu.city.werkBau, neu.city.werkKasse]);
    const gleich = (o) => JSON.stringify([o.stadt, o.taler, o.day, o.stars, o.xp, o.level, o.mode, o.upgrades, o.sahne, o.perks, o.miles, Object.entries(o.shops).map(([m, x]) => [m, x.stars, x.taler, x.day, x.level, x.xp, x.upgrades]).sort(), o.city.plans, o.city.progress.milchwerk, o.city.goals, o.city.built, o.city.board, o.city.stock, o.city.tally.orders, o.city.town.placed.length, o.album.n]);
    check(gleich(alt) === gleich(neu), 'Geld, Märkte, Stadt, Teile und Album sind unverändert', [gleich(alt).slice(0, 300), gleich(neu).slice(0, 300)]);
  }
  await h.g(() => { __mess.szene().openCard('werk', false); __mess.schritt(3); });
  const zahl = await teil('bau:zahl');
  check(zahl?.text.replace(/\D/g, '') === '33000700000' && !!(await teil('bau:start')), `${lang}: Auf der Tafel steht 33.000 von 700.000, und die besondere Schicht ist offen`, zahl);
  await h.foto(`${form}_${lang}_alterstand`);
}

// ---------- 7. Jedes Blatt des Milchwerks, in jeder Sprache ----------
for (const lang of sprachen) {
  h.ort('werkkarte Blätter ' + lang);
  await h.starte('feinkost', lang);
  const wege = ORTE.filter((o) => /^karte\/(werk|milchwerk)/.test(o.id));
  const faul = [];
  const lage = {};
  for (const o of wege) {
    await h.zurueck();
    await o.auf(h);
    await h.ruhe();
    const r = await h.g(() => {
      const s = __mess.szene(), f = s.card?.feld;
      if (!f) return { bad: ['kein Blatt'] };
      const texte = [], knoepfe = [], bad = [];
      const geh = (o, kn) => {
        if (o.visible === false) return;
        if (o.type === 'Container' && o.input?.enabled) knoepfe.push([kn = o, __mess.greif(o)]);
        if (o.type === 'Text' && o.text.trim()) texte.push([o, __mess.mass(o), kn]);
        o.list?.forEach((x) => geh(x, kn));
      };
      s.card.parts.forEach((p) => geh(p, null));
      const schnitt = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 3 && h > 4 ? `${Math.round(w)}x${Math.round(h)}` : ''; };
      texte.forEach(([t, a, k], i) => {
        if (!a) return;
        if (a.x < f.x - 1 || a.x + a.w > f.right + 1 || a.y < f.y - 1 || a.y + a.h > Math.min(f.bottom, s.scale.height) + 1) bad.push(['außerhalb', t.text]);
        if (t.text.includes('…')) bad.push(['gekürzt', t.text]);
        for (const [u, b] of texte.slice(i + 1)) { const q = b && schnitt(a, b); if (q) bad.push(['aufeinander', t.text, u.text, q]); }
        for (const [kn, b] of knoepfe) { const q = kn !== k && b && schnitt(a, b); if (q) bad.push(['unter einem Knopf', t.text, kn.list.find((x) => x.type === 'Text')?.text ?? 'x', q]); }
      });
      const gruen = (name) => knoepfe.find(([k]) => k.name === name)?.[0].list[0].texture.key.includes('43a047') ?? null;
      return { bad, satz: texte.find(([t]) => t.name === 'bau:naechstes')?.[0].text, bringt: texte.find(([t]) => t.name === 'bau:bringt')?.[0].text, stern: texte.some(([t]) => t.name === 'bau:stern'), voll: texte.some(([t]) => t.name === 'bau:voll'), start: gruen('bau:start'), hof: gruen('werk:hof') };
    });
    if (r.bad.length) faul.push([o.id, r.bad]);
    lage[o.id.slice(6)] = r;
  }
  check(wege.length >= 14 && !faul.length, `${lang}: Auf allen ${wege.length} Blättern des Milchwerks ist alles zu lesen`, faul);
  const soll = await h.g(() => __baukasse.bkt('Alle Teile da! Du kannst im Bauhof bezahlen. Danach ist diese Schicht weg.'));
  check(glatt(lage['werk-mehr'].satz) === glatt(soll), `${lang}: Vor dem Bezahlen steht da: „${soll}“`, lage['werk-mehr']);
  check(lage['werk-voll'].bringt && !/\d/.test(lage['werk-voll'].bringt) && /200.?000/.test(lage['werk-generalprobe'].bringt) && lage['werk-voll'].voll && !lage['werk-voll'].stern && lage['werk-generalprobe'].stern && !lage['werk-generalprobe'].voll, `${lang}: Ist die letzte Rate beisammen, verspricht das Blatt kein Geld mehr`, [lage['werk-voll'], lage['werk-generalprobe']]);
  if (lang !== sprachen[0]) continue;
  check(lage['werk-mehr'].start === true && lage['werk-mehr'].hof === false, 'Solange sie offen ist, leuchtet nur „Starten“', lage['werk-mehr']);
  check(lage['werk-bereit'].start === null && lage['werk-bereit'].hof === true && glatt(lage['werk-bereit'].satz) !== glatt(soll), 'Ist sie geschafft, leuchtet „Zum Bauhof“, ohne den Satz', lage['werk-bereit']);
  await h.zurueck();
  await ORTE.find((o) => o.id === 'bauhof/schicht-offen').auf(h);
  await h.g(() => __mess.schritt(12));
  const leiste = await h.g(() => ({ satz: __mess.szene().children.getByName('werk:vorher')?.text, knopf: !!__mess.szene().children.getByName('werk:probe'), soll: __baukasse.bkt('Nach dem Bezahlen ist diese Schicht weg.') }));
  check(leiste.knopf && glatt(leiste.satz) === glatt(leiste.soll), 'Auch im Bauhof steht es, bevor man bezahlt', leiste);
  await h.foto(`${form}_${lang}_bauhof_schicht`);
}

const fehlt = await h.g(() => [...(window.__i18n?.missing ?? [])]);
check(!fehlt.length, 'Alle Texte sind übersetzt', fehlt);
await h.zu();
check(!h.fehler.length, 'Keine Fehler im Spiel', h.fehler);
console.log('errors ' + JSON.stringify([...new Set(h.fehler)]));
console.log(kaputt.length ? `FEHLER ${kaputt.length}: ${kaputt.join(' | ')}` : 'ALLES OK');
process.exit(kaputt.length ? 1 : 0);
