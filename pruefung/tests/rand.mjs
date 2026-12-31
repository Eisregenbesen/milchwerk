// Rand der Stadtkarte (seit 0.99.54): genau acht Flächen, jede reagiert, und jeder weggefallene Knopf hat einen anderen Weg.
// 1. Acht Flächen, nichts übereinander, alles im Bild, hochkant jede mindestens 74 hoch. 2. Ein Tipp auf jede.
// 3. Ersatz für Bauhof, Wache, Picknick und „eigener Markt“. 4. Ziele aus anderen Szenen (`tour/<nr>`, `platz:<id>`) und das Ereignis
// `tour-zeigen`. 5. Rote Zahlen und Punkte nur nach Regel. 6. Jacki zeigt in der Übergabe auf die Stadtkasse.
// URL=http://127.0.0.1:5173/ [BILDER=...] node tests/rand.mjs [land|port|lang] [de|en|es|ru]   Ohne URL läuft das fertige Spiel aus dist-single (ohne „?titel“, damit das Menü oben links steht).
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [format = 'land', lang = 'de'] = process.argv.slice(2);
const [width, height] = { land: [1280, 720], port: [720, 1280], lang: [390, 812] }[format];
const ordner = process.env.BILDER;
if (ordner) mkdirSync(ordner, { recursive: true });
const FLAECHEN = ['heute', 'stadt:bauen', 'stadt:brett', 'stadt:kasse', 'stadt:menue', 'stadt:name', 'stadt:uebersicht', 'stadt:weg'];
/** Hochkant ist jede Tippfläche mindestens so hoch: 40 Bildpunkte auf dem Handy, dieselbe Zahl wie in freiraum.mjs. */
const GREIF = 74;
const WEG = ['stadt:bauhof', 'stadt:wache', 'stadt:picknick'];
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
// Auch quer mit Fingern: Nur mit der Maus stehen über der Übersicht noch „+“ und „−“ (das prüft menue.mjs).
const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
const p = await context.newPage();
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
try {
  await p.routeWebSocket('**', () => {});
  await p.goto(process.env.URL || new URL('../dist-single/index.html', import.meta.url).href, { timeout: 180000 });
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, { timeout: 180000 });
  await p.evaluate(lang => {
    const g = window.__game, sv = window.__save();
    g.loop.sleep();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    window.bild = (n = 1) => {
      for (let i = 1; i < n; i++) { jetzt += 32; g.headlessStep(t += 32, 32); }
      jetzt += 32;
      g.step(t += 32, 32);
    };
    Object.assign(sv, { started: true, day: 18, stars: 12, level: 6, xp: 2000, taler: 5000, stadt: 1550, news: 15, know: 15, seen: 15,
      newSorts: [], wishSeen: true, tutDone: true, sound: 0, music: 0, umgebung: 0, calm: true, lang, hubSeen: true, schoenSeen: true, heuteSeen: true, miles: ['hof-sterne'] });
    sv.erfolge = [...window.__schmuck.erfolgeIds];
    sv.funde.waren = window.__funde.ALBUM_WAREN.map(w => w.id);
    sv.funde.warenSeen = [...sv.funde.waren];
    sv.story.moments = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'kh-uhr', 'kh-hanne', 'kh-regen', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
    sv.lern.da = [...sv.story.moments];
    sv.story.handover = 99;
    sv.zahl.startgeld = 1; // Oma Hannes Startgeld ist schon ausgegeben
    window.__town.storyOffer = null;
    Object.assign(sv.city.built, { bauernhaus: 1, kuhweide: 1, wachhaus: 1 });
    Object.assign(sv.city.kampf, { schutz: 2, seen: true });
    Object.assign(sv.city.picknick, { korb: 6, ware: ['kakao', 'joghurt', 'vollmilch', 'joghurt', 'kakao', 'vollmilch'] });
    sv.city.lots.splice(0, 3, 'kuhweide', 'bauernhaus', 'wachhaus');
    sv.city.shipped = ['hof'];
    sv.city.ramp.holz = 6;
    sv.city.plans = ['bauernhaus'];
    sv.city.name = 'Milchhausen';
    window.stadt = g.scene.getScene('Map'); window.hof = g.scene.getScene('Bauhof');
    // Den Weg zum Picknick gibt die Karte dem Zettel „Heute“ mit. Der Test merkt sich, was ankommt.
    const auf = window.__town.heute.open;
    window.__town.heute.open = (szene, opts) => { window.mitgegeben = opts; return auf(szene, opts); };
    g.scene.getScene('Menu').scene.start('Map', { quiet: true });
    bild(4);
  }, lang);
  const bild = n => p.evaluate(n => window.bild(n), n);
  const lies = koerper => p.evaluate(`(() => { ${koerper} })()`);
  const bereit = () => p.waitForFunction(() => { bild(6); return stadt.sys.isActive() && stadt.boden && stadt.bereit() && !document.getElementById('start')?.getClientRects().length; }, null, { timeout: 180000, polling: 150 });
  const foto = async name => { if (ordner) await p.screenshot({ path: `${ordner}/${format}-${lang}-${name}.png`, timeout: 90000 }); };
  const tap = async pos => {
    const { x, y } = await p.evaluate(pos => {
      const g = window.__game;
      const punkt = typeof pos === 'string' ? g.scene.getScenes(true).map(s => s.children.getByName(pos)).find(Boolean) : pos;
      if (!punkt) throw Error('Nichts zum Antippen: ' + pos);
      const c = g.canvas.getBoundingClientRect();
      return { x: c.left + punkt.x * c.width / g.scale.width, y: c.top + punkt.y * c.height / g.scale.height };
    }, pos);
    await p.touchscreen.tap(x, y);
    await bild(20);
  };
  /** Zurück bis zur freien Karte, mit derselben Taste wie am Handy. */
  const frei = async () => {
    await lies(`for (let i = 0; i < 6 && (stadt.card || stadt.building || __heute.state.open); i++) { __zurueck(); bild(14); }`);
    assert.deepEqual(await lies('return [stadt.card?.id ?? null, stadt.building, __heute.state.open]'), [null, false, false], 'Karte nicht frei');
  };
  /** Die Karte neu aufbauen, etwa nach einer Änderung am Stand oder aus einer anderen Szene. */
  const neu = async () => { await lies(`__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start('Map', { quiet: true }); bild(4);`); await bereit(); await bild(60); };
  await bereit();
  await bild(120);
  assert.equal(await lies('return stadt.card?.id ?? null'), null);
  await foto('karte');

  // ---------- 1. Acht Flächen ----------
  // Gemessen wird, was der Finger trifft, nicht das Bild des Knopfs.
  const flaechen = () => lies(`return stadt.children.list.filter(o => o.input?.enabled && o.visible && o.depth >= 99 && o.depth < 200)
    .map(o => { const a = o.input.hitArea; return { n: o.name || o.type + '?', x: o.x - o.width * o.originX + a.x, y: o.y - o.height * o.originY + a.y, w: a.width, h: a.height }; })`);
  const pruefeFlaechen = async (was, soll = FLAECHEN) => {
    const f = await flaechen();
    assert.deepEqual(f.map(o => o.n).sort(), soll, was);
    const [W, H] = await lies('return [stadt.scale.width, stadt.scale.height]');
    for (const a of f) {
      // Quer mindestens 56 Spielpunkte, die Höhe von Leiste und Wegschild („Zurück“ ist dort von jeher 46).
      const min = format !== 'land' ? GREIF : a.n === 'stadt:zurueck' ? 46 : 56;
      assert.ok(a.w >= min && a.h >= min, `${was}: ${a.n} zu klein, ${a.w} mal ${a.h}, nötig ${min}`);
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= W && a.y + a.h <= H, `${was}: ${a.n} ragt aus dem Bild`);
      for (const b of f) if (a !== b) assert.ok(a.x + a.w <= b.x + .5 || b.x + b.w <= a.x + .5 || a.y + a.h <= b.y + .5 || b.y + b.h <= a.y + .5, `${was}: ${a.n} liegt auf ${b.n}`);
    }
    // Das Wegschild steht auf einer Höhe mit dem Hammer, die Übersicht gegenüber. Mit drei Zeilen ist das Schild höher als der Hammer,
    // dann stehen beide unten gleich (seit 0.99.54).
    const flaeche = n => f.find(o => o.n === n), y = n => { const o = flaeche(n); return Math.round(o.y + o.h / 2); };
    const drei = Math.max(0, flaeche('stadt:weg').h - 74) && (flaeche('stadt:weg').h - flaeche('stadt:bauen').h) / 2;
    assert.deepEqual([y('stadt:weg') + Math.round(drei), y('stadt:uebersicht')], [y('stadt:bauen'), y('stadt:bauen')], was);
    assert.deepEqual(await lies(`return ${JSON.stringify(WEG)}.filter(n => stadt.children.getByName(n))`), [], was);
  };
  await pruefeFlaechen('Dorf mit Wachhaus, Kisten und vollem Picknick');

  // ---------- 2. Jede reagiert ----------
  const offen = () => lies(`return stadt.building ? 'bauen' : stadt.children.getByName('vorhaben-zu') ? 'ziel' : __heute.state.open ? 'heute' : stadt.card?.id ?? null`);
  for (const [name, soll] of [['stadt:menue', 'menu'], ['stadt:name', 'stadt'], ['stadt:kasse', 'ziel'], ['stadt:bauen', 'bauen'], ['stadt:brett', 'brett'], ['heute', 'heute'], ['stadt:weg', 'ziel'], ['stadt:uebersicht', 'uebersicht']]) {
    await tap(name);
    assert.equal(await offen(), soll, name);
    if (name === 'stadt:kasse') await foto('kasse');
    await frei();
  }
  console.log('acht Flächen, acht Antworten');

  // ---------- 3. Ersatzwege ----------
  const szene = () => lies(`return __game.scene.getScenes(true).map(s => s.scene.key).filter(k => k !== 'Cursor').join()`);
  const zurKarte = async () => { await neu(); await frei(); };
  // Bauhof: Übersicht, Haus und Bauleiste.
  await tap('stadt:uebersicht');
  await foto('uebersicht');
  assert.equal(await lies(`return stadt.card.parts.some(o => o.list?.some(k => k.name === 'karte:tour'))`), false);
  // Die drei Knöpfe unten: hochkant hoch genug für den Finger, und keiner reicht in die Zeile darüber.
  const unten = await lies(`
    const alle = stadt.card.parts.flatMap(o => o.list ?? []).filter(k => k.input?.enabled && k.type === 'Container')
      .map(k => { const a = k.input.hitArea; return { n: k.name, x: k.x - k.width / 2 + a.x, y: k.y - k.height / 2 + a.y, w: a.width, h: a.height }; });
    return alle.filter(a => a.n.startsWith('karte:')).map(a => ({ ...a, auf: alle.filter(b => b !== a && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).length }))`);
  assert.deepEqual(unten.map(a => a.n), ['karte:ruhe', 'karte:bauhof', 'karte:alle']);
  for (const a of unten) {
    assert.ok(a.h >= (format === 'land' ? 46 : GREIF), `Übersicht: ${a.n} ist nur ${a.h} hoch`);
    assert.equal(a.auf, 0, `Übersicht: ${a.n} liegt auf einem anderen Knopf`);
  }
  // Hochkant zählt auch ein Tipp knapp über dem Bild des Knopfs.
  await tap(await lies(`const b = stadt.overviewBtns.find(b => b.kind === 'bauhof'); return { x: b.x, y: b.y - ${format === 'land' ? 0 : 34} }`));
  assert.equal(await szene(), 'Bauhof', 'Übersicht');
  await zurKarte();
  await lies(`stadt.openHouse(__town.layout.placed.find(q => q.id === 'bauhof')); bild(20);`);
  await tap(await lies(`return stadt.btnAt('haus', 'oeffnen')`));
  assert.equal(await szene(), 'Bauhof', 'Haus auf der Karte');
  await zurKarte();
  await tap('stadt:bauen');
  await tap(await lies(`const k = stadt.barParts.find(o => o.visible && o.name === 'leiste:bauhof'); return { x: k.x, y: k.y }`));
  assert.equal(await szene(), 'Bauhof', 'Bauleiste');
  await zurKarte();
  // Wache: Haus, Menü und die Zeile vom Tagesboss auf dem Zettel.
  await lies(`stadt.openHouse(__town.layout.placed.find(q => q.id === 'wachhaus')); bild(20);`);
  await tap(await lies(`return stadt.btnAt('haus', 'tor')`));
  assert.equal(await szene(), 'Battle', 'Wachhaus');
  await zurKarte();
  await tap('stadt:menue');
  await tap(await lies(`return stadt.hubBtns.find(b => b.kind === 'tor' && b.id === 'wachhaus')`));
  assert.equal(await szene(), 'Battle', 'Menü');
  await zurKarte();
  await tap('heute');
  await foto('heute');
  await tap(await lies(`return __heute.state.hits.find(h => /^los:.*boss/.test(h.id))`));
  assert.equal(await szene(), 'Battle', 'Zettel');
  await zurKarte();
  // Picknick: Der Zettel bekommt den Weg mit und ruft ihn selbst auf, wenn er zu ist.
  await tap('heute');
  assert.equal(await lies('return typeof mitgegeben.picknick'), 'function');
  await frei();
  await lies('mitgegeben.picknick(); bild(20);');
  assert.equal(await lies('return stadt.card?.id'), 'picknick');
  await tap(await lies(`for (const o of stadt.card.parts) { const k = o.list?.find(k => k.name === 'auftischen'); if (k) return { x: o.x + k.x, y: o.y + k.y }; }`));
  assert.deepEqual(await lies('const k = __save().city.picknick; return [k.feste, k.korb]'), [1, 0]);
  await frei();
  // Der eigene Markt: „Hinfliegen“ in der Übersicht.
  await lies('stadt.setView(2600, 1500, 1); bild(4);');
  await tap('stadt:uebersicht');
  await tap(await lies(`return stadt.overviewBtns.find(b => b.kind === 'fly' && b.id === 'hof')`));
  await bild(80);
  assert.ok(await lies(`const m = stadt.t.quarters[0].mid, v = stadt.probe().view; return !stadt.card && Math.hypot(v.x - m.x, v.y - m.y) < 300`), 'Hinfliegen zum Hofladen');
  console.log('Ersatzwege: Bauhof 3, Wache 3, Picknick, eigener Markt');

  // ---------- 4. Tourblatt und Ziele aus anderen Szenen ----------
  assert.equal(await lies(`return stadt.events.listenerCount('tour-zeigen')`), 1, 'nach mehreren Kartenbauten hört genau einer zu');
  const titel = () => lies(`const t = []; const geh = o => { if (o.type === 'Text') t.push(o.text); o.list?.forEach(geh); }; stadt.card?.parts.forEach(geh); return [stadt.card?.id ?? null, t.join('|')]`);
  const touren = [];
  for (const nr of [0, 1, 2]) {
    await lies(`stadt.events.emit('tour-zeigen', ${nr}); bild(20);`);
    const [id, text] = await titel();
    assert.equal(id, 'tour');
    touren.push(text);
    await frei();
  }
  assert.equal(new Set(touren).size, 3, 'jede Nummer zeigt ihre eigene Tour');
  await lies(`stadt.events.emit('tour-zeigen', 9); bild(20);`);
  assert.equal((await titel())[0], null, 'eine unbekannte Nummer öffnet nichts');
  // Über die Bauhof-Szene hin und her, wie bei jedem anderen Ziel aus `wunschStadt.ts`.
  const mitZiel = async ziel => {
    await lies(`stadt.scene.start('Bauhof', { back: 'Map' }); bild(30);`);
    await lies(`hof.zumWunsch(${JSON.stringify(ziel)}); bild(4);`);
    await bereit();
    await bild(40);
  };
  await mitZiel('tour/1');
  assert.deepEqual(await titel(), ['tour', touren[1]], 'das Ziel tour/1 öffnet dasselbe Blatt');
  await frei();
  for (const ziel of ['platz:kuhweide', 'tour/9', 'gibtsnicht', 'gibtsnicht:hof']) {
    await mitZiel(ziel);
    assert.equal((await titel())[0], null, ziel + ' öffnet nichts');
    assert.equal(await szene(), 'Map', ziel);
    await tap('stadt:brett');
    assert.equal(await offen(), 'brett', ziel + ': Die Karte geht weiter');
    await frei();
  }
  await mitZiel('quelle:hof');
  assert.equal((await titel())[0], 'hof', 'bekannte Ziele gehen weiter');
  await frei();
  console.log('Ziele: tour/1, platz:<id> und Unbekanntes');

  // ---------- 5. Rot heißt: Ein Tipp gibt gleich etwas ----------
  const zahl = name => lies(`return stadt.children.getByName('${name}').list.find(o => o.type === 'Text')?.text ?? null`);
  await lies(`__town.layout.stock.length = 0; stadt.drawBar(); bild(2);`);
  assert.equal(await zahl('stadt:bauen'), null, 'leere Leiste: keine Zahl am Hammer');
  await lies(`__town.layout.stock.push({ id: 'bauernhaus', level: 1 }, { id: 'bauernhaus', level: 1 }); stadt.drawBar(); bild(2);`);
  assert.equal(await zahl('stadt:bauen'), '2', 'zwei Häuser haben Platz');
  await foto('hammer');
  // Alles zugestellt: Die Häuser warten noch, aber ein Tipp bringt nichts.
  assert.equal(await lies(`
    const l = __town.layout, da = l.placed.length;
    for (let r = 0; r < 46; r++) for (let c = 0; c < 46; c++) l.placed.push({ uid: 90000 + r * 46 + c, id: 'baum', level: 1, c, r });
    stadt.drawBar(); bild(1);
    const text = stadt.children.getByName('stadt:bauen').list.find(o => o.type === 'Text')?.text ?? null;
    l.placed.length = da; l.stock.length = 0; stadt.drawBar(); bild(1);
    return text`), null, 'kein Platz: keine Zahl am Hammer');
  // Das Brett zählt, was sich jetzt erfüllen lässt.
  const brett = await lies(`const r = stadt.hubReady(); return r.orders + r.baskets`);
  assert.equal(await zahl('stadt:brett'), brett ? String(brett) : null, 'Zahl am Brett');
  // Bauhof: ein Punkt ohne Zahl, nur wenn an der Rampe etwas liegt, das ein offener Plan noch braucht.
  const bauhof = async (ramp, plans, progress = {}) => {
    await lies(`const c = __save().city; c.ramp = ${JSON.stringify(ramp)}; c.plans = ${JSON.stringify(plans)}; c.progress = ${JSON.stringify(progress)}; c.rampAt = Date.now();`);
    await neu();
    return lies(`
      const teile = stadt.tags.find(t => t.kind === 'bauhof').box.list, alle = [];
      const geh = o => { alle.push(o); o.list?.forEach(geh); };
      teile.forEach(geh);
      return [alle.some(o => o.name === 'bauhof-punkt'), alle.some(o => o.type === 'Text' && /^\\d+$/.test(o.text))]`);
  };
  assert.deepEqual(await bauhof({ holz: 6 }, ['bauernhaus']), [true, false], 'Holz an der Rampe, der Plan braucht Holz');
  await foto('bauhof-punkt');
  assert.deepEqual(await bauhof({ holz: 6 }, []), [false, false], 'Kisten ohne offenen Plan');
  assert.deepEqual(await bauhof({}, ['bauernhaus']), [false, false], 'Plan ohne Kisten');
  assert.deepEqual(await bauhof({ ziegel: 6 }, ['bauernhaus']), [false, false], 'Kisten, die der Plan nicht braucht');
  assert.deepEqual(await bauhof({ holz: 6 }, ['bauernhaus'], { bauernhaus: [9, 9] }), [false, false], 'alle Teile sind schon da');
  console.log('Zahlen und Punkte nach Regel');

  // ---------- 6. Übergabe: Jacki zeigt auf die Stadtkasse ----------
  const uebergabe = async () => {
    await lies(`const s = __save(); s.story.handover = 3; s.zahl.startgeldNeu = 1; delete s.upgrades.h_leitung;`);
    await neu();
    await p.waitForFunction(() => { bild(8); return stadt.handKey === 'kasse:startgeld' && stadt.hand?.open; }, null, { timeout: 30000, polling: 60 });
    await bild(30);
  };
  await uebergabe();
  await foto('uebergabe');
  // Ein Tipp dorthin, wo ihr Finger hinzeigt. Ist ihr Satz noch nicht fertig geschrieben, braucht es wie überall einen zweiten.
  await tap(await lies('return stadt.kasseAt'));
  if (await lies(`return stadt.handKey === 'kasse:startgeld'`)) await tap(await lies('return stadt.kasseAt'));
  assert.deepEqual(await lies('return [__save().story.handover, stadt.card?.id ?? null, __save().zahl.startgeldNeu ?? 0]'), [4, null, 0], 'der Tipp auf die Kasse führt weiter');
  // Sonst zeigt die Kasse auch in der Übergabe die Tafel mit dem Ziel. Danach geht Jackis Weg weiter.
  await lies(`stadt.handOff(); stadt.kasseTipp(); bild(20);`);
  assert.equal(await offen(), 'ziel');
  await frei();
  assert.equal(await lies('return __save().story.handover >= 4'), true);

  // Vor dem geschafften Hofladen gibt es noch keine Ziel-Tafel: Die Kasse geht dorthin, wohin der Wegweiser zeigt.
  await lies(`const s = __save(); s.story.handover = 99; s.miles = []; s.stars = 4; s.city.shipped = [];`);
  await neu();
  // Oben links steht in dieser Zeit „Zurück“ statt „Menü“ (seit 0.41), die Zahl der Flächen bleibt.
  await pruefeFlaechen('vor dem geschafften Hofladen', FLAECHEN.map(n => n === 'stadt:menue' ? 'stadt:zurueck' : n).sort());
  await tap('stadt:kasse');
  assert.notEqual(await offen(), null, 'auch hier reagiert die Kasse');
  await frei();

  assert.deepEqual(fehler, []);
  console.log('ALLES OK', format, lang);
} finally {
  await browser.close();
}
