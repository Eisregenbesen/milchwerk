// Voll ausgebaute Stadt. Uhrzeit und Bestände gezielt ändern, mit dem echten Kartenupdate prüfen.
// URL=http://127.0.0.1:5175/ [BILDER=...] [WEBGL=1] node tests/stadtAlltag.mjs
import assert from 'node:assert/strict';
import { messe, blick } from './stadtprobe.mjs';
import { mkdirSync } from 'node:fs';
const url = process.env.URL || 'http://127.0.0.1:5175/';
await messe(url, async p => {
  const shot = async (id, name = id) => {
    const pos = await p.evaluate(id => {
      const o = [...__town.layout.placed, ...m.t.sites].find(h => h.id === id);
      return o ? [(o.c + (o.size ?? 1) / 2) * 96, (o.r + (o.size ?? 1) / 2) * 96] : Object.values(m.stopAt(id));
    }, id);
    await blick(p, pos[0], pos[1], 1.75);
    if (process.env.BILDER) {
      mkdirSync(process.env.BILDER, {recursive: true});
      await p.screenshot({path: process.env.BILDER + '/' + name + '.png', clip: {x: 340, y: 120, width: 600, height: 480}});
    }
  };
  const vorher = await p.evaluate(() => {
    const s = __save(), c = s.city;
    window.stunde = 8;
    __town.clock = () => new Date(2026, 6, 15, stunde);
    s.plus.leben.regen = 0;
    s.zahl.andrang_hof = 1;
    Object.assign(c, {crew: {}, made: {}, stock: {}, nightOff: false});
    Object.assign(c.kampf, {best: 0, schutz: 0});
    window.leben = m.viertelLeben;
    window.namen = () => leben.alltag.figuren.map(f => f.bild.name);
    leben.neu();
    return {namen: namen(), streife: leben.leute.has('patrouille'), tour: leben.alltag.tour};
  });
  assert.equal(vorher.streife, false);
  assert.equal(vorher.tour, undefined);
  assert.equal(vorher.namen.filter(s => s.startsWith('alltag-eis-')).length, 0);
  assert.equal(vorher.namen.filter(s => s.startsWith('alltag-andrang-hof-')).length, 3);
  assert.ok(vorher.namen.some(s => s.startsWith('alltag-brot-')));
  assert.ok(vorher.namen.some(s => s.startsWith('alltag-bank-')));
  assert.ok(vorher.namen.includes('alltag-park'));
  const einkauf = await p.evaluate(() => {
    const s = __save();
    Object.assign(s.erzaehlt.mia, {phase:2, wahl:1, anfang:0});
    s.city.tally.made.eis = 1;
    s.city.stock.rohmilch = 1;
    step(140);
    return {namen: namen(), tour: leben.alltag.tour};
  });
  assert.equal(einkauf.namen.filter(s => s === 'alltag-mia').length, 1);
  assert.ok(einkauf.namen.some(s => s.startsWith('alltag-eis-')));
  assert.equal(einkauf.tour?.ziel, 'eisdiele');
  assert.equal(einkauf.tour?.zutat, 'rohmilch');
  await shot('eisdiele');
  const aktion = await p.evaluate(() => {
    const mia = leben.alltag.figuren.find(f => f.bild.name === 'alltag-mia').bild;
    const k = [];
    const angesprochen = m.tapKunde({x:mia.x,y:mia.y-17});
    for (let i=0;i<60;i++) { leben.schritt(.1); k.push(mia.key); }
    return {angesprochen, sicht:mia.visible, bilder:[...new Set(k)], bestand: __save().city.stock.rohmilch};
  });
  assert.equal(aktion.sicht, true);
  assert.equal(aktion.angesprochen, true);
  assert.equal(aktion.bilder.length, 2);
  assert.equal(aktion.bestand, 1);
  if (process.env.BILDER) for (const id of ['sitzbank','baeckerei','stadtpark','hof']) await shot(id);
  const nacht = await p.evaluate(() => {
    const s = __save();
    stunde = 22;
    s.city.kampf.best = 1;
    m.buildLights();
    m.nightLook();
    step(146);
    const streife = leben.leute.get('patrouille');
    const start = streife?.x;
    step(60);
    return {nacht:m.night, namen:namen(), bewegung:streife?.x !== start, art:streife?.bild.key,
      licht:m.glows.some(g => g.o.tintTopLeft === 0x7fdaff && g.o.alpha > .5)};
  });
  assert.equal(nacht.nacht, 1);
  assert.ok(nacht.licht && nacht.bewegung);
  assert.match(nacht.art, /^alltag_streife_/);
  assert.equal(nacht.namen.filter(s => /^alltag-(brot|eis|park|bank)/.test(s)).length, 0);
  if (process.env.BILDER) await shot('wachhaus');
  const wiederholung = await p.evaluate(() => {
    const vorher = m.bilder.dinge.size;
    for (let i=0;i<20;i++) leben.neu();
    const nachher = m.bilder.dinge.size;
    m.enterBuild();
    return {vorher,nachher,sichtbar: leben.alltag.figuren.some(f => f.bild.alpha > 0)};
  });
  assert.equal(wiederholung.vorher, wiederholung.nachher);
  assert.equal(wiederholung.sichtbar, false);
  console.log('Stadtalltag im Vollausbau OK', {tour:einkauf.tour, aktion, nacht, wiederholung});
}, {viewport: {width:1280, height:720}});
