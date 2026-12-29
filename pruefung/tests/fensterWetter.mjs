// Ohne Spielschalter. URL=http://127.0.0.1:5173/ BILDER=… node tests/fensterWetter.mjs [land|lang|port]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const fmt = process.argv[2] || 'land';
const [width, height] = ({ land: [1280,720], lang: [390,812], port: [720,1280] })[fmt];
const pfad = process.env.BILDER;
if (pfad) mkdirSync(pfad, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < height, locale: 'de-DE' });
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
const foto = async name => {
  if (pfad) await p.screenshot({timeout: 120000, path: pfad + '/' + fmt + '-' + name + '.png'});
};
try {
  await p.routeWebSocket('**', () => {});
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/', {timeout: 180000});
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, {timeout: 240000});
  await p.evaluate(() => {
    const g = window.__game, sv = window.__save();
    g.loop.sleep();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    window.schritt = () => { jetzt += 16; g.headlessStep(t += 16, 16); };
    window.bild = (n = 1) => {
      for (let i = 1; i < n; i++) schritt();
      jetzt += 16;
      g.step(t += 16, 16);
    };
    Object.assign(sv, { started: true, day: 2, stars: 0, taler: 5000, stadt: 1550, news: 15, know: 1,
      seen: 15, newSorts: [], wishSeen: true, tutDone: true, sound: 0, music: 0, calm: false });
    sv.erfolge = [...window.__schmuck.erfolgeIds];
    sv.funde.waren = window.__funde.ALBUM_WAREN.map(w => w.id);
    sv.funde.warenSeen = [...sv.funde.waren];
    sv.story.moments = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'kh-uhr', 'kh-hanne', 'kh-regen', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
    sv.lern.da = [...sv.story.moments];
    Object.assign(sv.city.built, { bauernhaus: 4, wachhaus: 1, schmiede: 1, uebungsplatz: 1 });
    Object.assign(sv.city.kampf, { seen: true, stage: 1, best: 0, auto: false });
    window.__kampf.config.rand = () => 0.5;
    window.__kampf.config.onFoe = () => false;
    g.scene.getScene('Menu').scene.start('Battle', {quiet: true});
    bild(400);
  });
  const motive = new Set();
  for (const stage of [10, 20, 30, 40, 50, 60]) {
    const result = await p.evaluate(stage => {
      const b = window.__battle, sv = window.__save(), k = sv.city.kampf, info = window.__kampf.stageInfo(stage);
      k.stage = stage;
      k.best = stage - 1;
      k.gear = { w: [{p: info.power, q: 4, s: stage}], r: [], g: [] };
      k.fast = stage === 60;
      b.clearBanner();
      b.showStage();
      b.refresh();
      bild(k.fast ? 9 : 18);
      const gruppe = b.auftritt.gruppe;
      if (gruppe.input || !gruppe.visible || gruppe.name !== 'boss_auftritt_' + info.enemy) throw Error('Auftritt ' + stage);
      return gruppe.list[0].texture.key;
    }, stage);
    motive.add(result);
    await foto('auftritt-' + stage);
    await p.evaluate(() => {
      const b = window.__battle, k = window.__save().city.kampf;
      const vorher = k.fights;
      b.startFight();
      bild(k.fast ? 17 : 32);
      const gruppe = b.auftritt.gruppe;
      if (!gruppe.visible || !gruppe.name.startsWith('boss_angriff_') || !gruppe.list.some(o => o.visible)) throw Error('Angriff fehlt ' + gruppe.name);
      if (k.fights !== vorher + 1 || k.best !== k.stage) throw Error('Der echte Kampf zählt sofort und einmal');
      window.ergebnis = { fights: k.fights, wins: k.wins, taler: k.taler };
    });
    await foto('angriff-' + stage);
    await p.evaluate(() => {
      const b = window.__battle, k = window.__save().city.kampf;
      for (let i = 0; i < 250 && !b.auftritt?.gruppe.name.startsWith('boss_besiegt_'); i++) schritt();
      bild(k.fast ? 9 : 16);
      if (!b.auftritt?.gruppe.visible || !b.banner.length) throw Error('Sieg fehlt');
      const stand = window.ergebnis;
      if (k.wins !== stand.wins || k.taler !== stand.taler || k.fights !== stand.fights) throw Error('Wertung geändert');
    });
    await foto('sieg-' + stage);
    assert.ok(await p.evaluate(() => {
      const b = window.__battle;
      bild(100);
      return !b.busy && !b.auftritt && !b.children.list.some(o => o.name?.startsWith('boss_'));
    }), 'Freigabe beim Stufenwechsel');
    console.log('ok   Auftritt, Angriff und Sieg', stage);
  }
  assert.equal(motive.size, 5);
  await p.evaluate(() => {
    const b = window.__battle, sv = window.__save();
    sv.city.kampf.stage = 10;
    b.showStage();
    if (!b.banner.length || b.auftritt) throw Error('Auftritt hinter der vorigen Siegtafel');
    b.startFight();
    bild(4);
    if (!b.auftritt?.gruppe.visible) throw Error('Auftritt muss bei Kampfbeginn nachgeholt werden');
    bild(190);
    b.clearBanner();
    b.showStage();
    bild(3);
    sv.calm = true;
    b.showStage();
    bild(6);
    if (b.auftritt || b.children.list.some(o => o.name?.startsWith('boss_'))) throw Error('Effekt bei weniger Bewegung');
    sv.calm = false;
    b.startDaily();
    bild(4);
    if (!b.dailyOn || b.auftritt) throw Error('Tagesboss');
  });
  console.log('ok   Schneller Wechsel, weniger Bewegung, Tagesboss');

  for (const [markt, art, saison, bunt, ruhig] of [
    ['hof', 'sonne', 'sommer'], ['dorf', 'regen', 'fruehling'], ['feinkost', 'gewitter', 'sommer'],
    ['bio', 'schnee', 'winter'], ['markt', 'regen', 'winter', 'regen'], ['gross', 'sonne', 'winter', 'sonne'],
    ['bahnhof', 'schnee', 'advent'], ['feinkost', 'gewitter', 'sommer', '', true],
  ]) {
    const name = [markt, art, ruhig ? 'ruhig' : ''].filter(Boolean).join('-');
    const ergebnis = await p.evaluate(({ markt, saison, bunt, ruhig }) => {
      const g = window.__game, sv = window.__save(), s = g.scene.getScene('Game');
      const stadt = window.__city;
      window.__fest.festClock.born = null;
      const datum = Array.from({length: 12}, (_, d) => new Date(2026, 6, 4 + d, 12)).find(d => stadt.seasonAt(d).season === saison);
      stadt.cityClock.now = window.__fest.festClock.now = () => datum ?? new Date(2026, 11, 12, 12);
      Object.assign(sv, { mode: markt, day: 2, calm: !!ruhig, stock: markt === 'hof' ? { vollmilch: [8, 8, 8, 8] } : {} });
      sv.extra.bunt = bunt ? { [markt]: { id: bunt, day: 2 } } : {};
      if (g.scene.isActive('Game')) s.scene.restart({});
      else window.__battle.scene.start('Game', {});
      bild(8);
      for (let i = 0; i < 6; i++) {
        const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input);
        if (!c) break;
        c.emit('pointerdown', g.input.activePointer);
      }
      if (!s.running) throw Error('Schicht läuft nicht ' + markt);
      s.orderIn = 99;
      const fenster = s.schaufenster, w = fenster.wetter;
      const p = fenster.weg;
      if (p.parentContainer.mask !== s.winMask || p.input) throw Error('Fenstermaske oder Eingabe');
      const ort = p.x;
      bild(214);
      if (ruhig ? (p.visible || p.x !== ort || w.lichtbogen || w.uhr) : (p.x === ort || !p.visible)) throw Error('Bewegung');
      if (w.nass !== !!fenster.schirm) throw Error('Regenschirm');
      const vorher = [w.uhr, p.x];
      s.running = false;
      bild(11);
      if (w.uhr !== vorher[0] || p.x !== vorher[1]) throw Error('Pause');
      s.running = true;
      if (markt === 'hof') {
        const milch = s.products.find(z => z.id === 'vollmilch');
        const o = s.addOrder({slot: 0, kind: 'normal', counts: [[milch, 1]], pay: 10, max: 30, patience: 30, title: 'Jan', face: 'face_4'});
        s.updateOrders(0);
        s.tryServe(o);
        bild(63);
        if (!fenster.herz.visible || !fenster.person.texture.key.includes('winkt') || s.stats.served !== 1 || s.heim.leute.length !== 1) throw Error('Verkaufsgruß');
      }
      if (w.lichtbogen) {
        bild(Math.max(1, Math.round((7.46 - w.uhr) / 0.016)));
        if (w.lichtbogen.alpha < 0.72) throw Error('Wetterleuchten');
      }
      return [w.art, s.bunt, s.running];
    }, {markt, saison, bunt, ruhig});
    assert.deepEqual(ergebnis, [art, bunt ?? '', true], name);
    console.log('ok   Fenster', name);
    await foto(name);
  }
  assert.deepEqual(fehler, []);
  console.log('ALLES OK', fmt);
} finally { await browser.close(); }
