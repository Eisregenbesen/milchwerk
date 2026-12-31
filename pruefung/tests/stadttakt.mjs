// Vergleichbare Arbeit pro Bild und pro Kauf, ohne FPS-Schwellen oder echten Spielstand.
// node tests/stadttakt.mjs [port]   bzw. zum Vergleich ALT=1 URL=... node tests/stadttakt.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const viewport = process.argv[2] === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const p = await browser.newPage({ viewport, locale: 'de-DE' });
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
try {
  await p.routeWebSocket('**', () => {});
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/', {timeout: 180000});
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, {timeout: 180000});
  await p.evaluate(() => {
    const g = window.__game, sv = window.__save();
    g.loop.sleep();
    let t = performance.now();
    window.bilder = (n = 1) => { while (n--) g.headlessStep(t += 32, 32); };
    Object.assign(sv, { started: true, day: 18, stars: 64, tutDone: true, music: 0, sound: 0,
      stadt: 1550, hubSeen: true, schoenSeen: true, heuteSeen: true, miles: ['hof-sterne'] });
    sv.story.handover = 99;
    sv.zahl.startgeld = 1; // Oma Hannes Startgeld ist schon ausgegeben
    window.__town.storyOffer = null;
    sv.city.shipped = ['hof'];
    sv.city.plans = ['bauernhaus', 'kuhweide'];
    sv.city.board[13] = { chain: 'holz', tier: 2 };
    g.scene.getScene('Menu').scene.start('Map', {quiet: true});
    bilder(5);
  });
  await p.waitForFunction(() => {
    bilder(4);
    const s = __game.scene.getScene('Map');
    return s.boden?.aufgebaut && s.bilder.aufgebaut;
  }, null, {timeout: 180000, polling: 120});
  const k = await p.evaluate(() => {
    const s = __game.scene.getScene('Map');
    s.closeCard(false);
    s.setView(1800, 2000, 1);
    bilder(6);
    const alle = [...s.bilder.dinge];
    const proto = Object.getPrototypeOf(alle[0]);
    const setze = proto.setze, pruefe = proto.pruefe, zeige = proto.zeige;
    let gezeigt = 0;
    proto.zeige = function() { gezeigt++; return zeige.call(this); };
    let wolken = 0, geprueft = 0;
    proto.setze = function(...args) { if (this.key.startsWith('wolke_')) wolken++; return setze.apply(this, args); };
    proto.pruefe = function(...args) { geprueft++; return pruefe.apply(this, args); };
    bilder(20);
    proto.setze = setze;
    proto.pruefe = pruefe;
    proto.zeige = zeige;
    const falsch = [];
    let rand = 0;
    // Kamerasprünge, scharfer Zoom und Rückkehr. Den schnellen Stand mit einer vollständigen Prüfung vergleichen.
    const motiv = alle.find(d => d.imBlick && d.visible);
    for (const [x, y, z] of [[1800, 2000, 1], [60, 60, .1], [3600, 60, .3], [60, 4300, .35], [1800, 2000, 1.65]]) {
      s.setView(x, y, z);
      for (let i = 0; i < 4; i++) {
        if (i === 1) motiv.sichtbar(false);
        if (i === 2) motiv.sichtbar(true);
        bilder(2);
        const zoom = s.view.z;
        const v = { x: -s.world.x / zoom, y: -s.world.y / zoom, w: s.scale.width / zoom, h: s.scale.height / zoom };
        for (const d of s.bilder.dinge) {
          const alt = d.imBlick;
          const vor = [d.visible, d.koerper?.visible, d.koerper?.texture?.key, d.koerper?.frame?.name];
          d.pruefe(v);
          d.zeige();
          const nach = [d.visible, d.koerper?.visible, d.koerper?.texture?.key, d.koerper?.frame?.name];
          if (vor.some((v, i) => v !== nach[i])) falsch.push('Anzeige ' + d.key);
          if (alt !== d.imBlick) falsch.push(d.key);
          if (d.visible && d.key.startsWith('wolke_')) rand++;
        }
      }
    }
    return { bilder: alle.length, gezeigt: gezeigt / 20, wolken: wolken / 20, geprueft: geprueft / 20, rand, falsch };
  });
  console.log('Karte', k);
  assert.deepEqual(k.falsch, []);
  assert.ok(k.rand > 0);
  // Auch bei reduziertem Canvas-Pixelfaktor volle Bögen anfordern.
  await p.evaluate(() => {
    const s = __game.scene.getScene('Map');
    bilder(10);
    // Die ganze Stadt in hoher Schärfe anfordern. Auch ein leerer Kartenausschnitt prüft so das Freigeben.
    s.bilder.sortiert = -Infinity;
    s.bilder.schritt({ x: -10000, y: -10000, w: 20000, h: 20000 }, s.bilder.paket.kb);
    const boegen = [...s.bilder.boegen.values()];
    if (!boegen.some(b => b.voll.stopp || b.voll.textur)) throw Error('Kein voller Bogen angefordert');
  });
  await p.waitForFunction(() => [...__game.scene.getScene('Map').bilder.boegen.values()].some(b => b.voll.textur),
    null, {timeout: 30000, polling: 120});
  const h = await p.evaluate(() => {
    const tm = __game.textures;
    const vorher = Object.keys(tm.list).filter(k => k.startsWith('karte3d-')).map(k => [k, tm.get(k).source[0].image]);
    __game.scene.getScene('Map').scene.start('Bauhof', { back: 'Map' });
    bilder(10);
    const s = __game.scene.getScene('Bauhof');
    const r = s.src.city.ramp;
    r.holz = 6;
    s.refreshRamps();
    const rampen = [...s.rampObjs];
    r.holz = 5;
    s.refreshRamps();
    const umgebaut = rampen.filter(o => !o.scene).length;
    const zaehler = s.rampObjs.some(o => o.text === '5') && !s.rampObjs.some(o => o.text === '6');
    s.openTrade();
    const t = [...s.listObjs], b = [...s.planObjs], kiste = s.crates[13];
    const kauf = () => s.trade({chain: 'holz', tier: 3}, 290, 330);
    kauf();
    const stand = { tafel: t.length, weg: t.filter(o => !o.scene).length,
      plaene: b.length, ersetzt: b.filter(o => !o.scene).length, kiste: kiste === s.crates[13] };
    kauf(); kauf();
    const holz = () => s.tradeBtns.filter(b => b.chain === 'holz').map(b => b.on);
    const bezahlbar = holz();
    const geld = s.src.taler();
    kauf();
    const abgelehnt = s.src.taler() === geld;
    const brett = s.src.city.board;
    brett.fill({chain:'holz', tier:1});
    s.openTrade(true);
    const voll = holz();
    brett[0] = null;
    s.openTrade(true);
    const weg = vorher.filter(([k]) => !tm.exists(k));
    const da = vorher.filter(([k]) => tm.exists(k));
    return { ...stand, wegBilder: weg.length, geschlossen: weg.filter(([,bm]) => bm.width === 0).length,
      lager: da.length, offen: da.filter(([,bm]) => bm.width > 0).length, umgebaut, zaehler, bezahlbar, geld, abgelehnt, voll, frei: holz() };
  });
  console.log('Bauhof', h);
  assert.equal(h.geld, 350);
  assert.ok(h.zaehler);
  assert.equal(h.abgelehnt, true);
  assert.deepEqual(h.bezahlbar, [true, true, false, false]);
  assert.ok(h.voll.every(on => !on));
  assert.deepEqual(h.frei, h.bezahlbar);
  if (!process.env.ALT) {
    assert.ok(k.gezeigt < k.bilder / 2);
    assert.ok(h.wegBilder > 0 && h.lager > 0);
    if (!process.env.WEBGL) {
      assert.equal(h.geschlossen, h.wegBilder);
      assert.equal(h.offen, h.lager);
    }
    assert.ok(k.geprueft < k.bilder / 2 && k.wolken < 10);
    assert.ok(h.weg === 0 && h.ersetzt === 0 && h.umgebaut === 0 && h.kiste);
  }
  assert.deepEqual(fehler, []);
} finally { await browser.close(); }
