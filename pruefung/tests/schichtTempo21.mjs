// URL=http://127.0.0.1:5173/ node tests/schichtTempo21.mjs
// Optional VERGLEICH=http://127.0.0.1:5181/ für einen Gegenlauf mit 0.99.20.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: ['--disable-webgl'],
});

async function messen(url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'de-DE' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.routeWebSocket('**', () => {});
  await page.goto(url, { timeout: 120000 });
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });
  const werte = await page.evaluate(() => {
    const g = window.__game, sv = window.__save();
    g.loop.sleep();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    function lauf(n) {
      for (let i = 0; i < n; i++) { jetzt += 16; g.headlessStep(t += 16, 16); }
    }
    Object.assign(sv, { mode: 'hof', started: true, day: 9, stars: 60, taler: 5000, news: 15, know: 15, level: 6,
      seen: 15, newSorts: [], wishSeen: true, tutDone: true, sound: 0, music: 0, calm: false,
      upgrades: { s_milch: 1, s_drinks: 1, s_kuehl: 1 }, stock: { vollmilch: [4, 5, 6, 8] } });
    sv.story.moments = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'kuehl', 'wache'];
    sv.lern.da = [...sv.story.moments];
    g.scene.getScene('Menu').scene.start('Game', {});
    lauf(10);
    const s = g.scene.getScene('Game');
    const ware = s.shelves.flatMap(sh => sh.items);
    const alt = ware.reduce((n, it) => n + it.list.filter(c => c.texture?.key.startsWith('wface_')).length, 0);
    if (!s.shelves.every(sh => s.stockOf(sh.product) === sh)) throw Error('Fach fehlt');
    for (const so of s.sorters) Object.assign(so, { slots: [null], wait: 0, takeIn: 0, trash: 0, mhd: 4 });
    for (const it of s.items) it.destroy();
    s.items = [];
    let listen = 0, uhr = 0;
    const filter = Array.prototype.filter, flatMap = Array.prototype.flatMap;
    try {
      Array.prototype.filter = function (...args) { listen++; return filter.apply(this, args); };
      Array.prototype.flatMap = function (...args) { listen++; return flatMap.apply(this, args); };
      for (let i = 0; i < 120; i++) s.updateSorters(0.016);
    } finally { Array.prototype.filter = filter; Array.prototype.flatMap = flatMap; }
    const setText = s.timeText.setText;
    s.timeText.setText = function (...args) { uhr++; return setText.apply(this, args); };
    for (let i = 0; i < 120; i++) s.drawHud();
    const start = s.timeText.text;
    s.timeLeft -= 5;
    s.drawHud();
    const ende = s.timeText.text;
    s.heim.froh({ face: 1, x: 400 });
    const person = s.heim.leute[0].img;
    let wechsel = 0;
    const setTexture = person.setTexture;
    person.setTexture = function (...args) { wechsel++; return setTexture.apply(this, args); };
    const posen = new Set();
    for (let i = 0; i < 120; i++) { s.heim.update(0.016); posen.add(person.texture.key); }
    const laden = { ware: ware.length, alt, sortierer: s.sorters.length, listen, uhr, start, ende, wechsel, posen: [...posen] };

    Object.assign(sv.city.built, { bauernhaus: 4, wachhaus: 1, schmiede: 1, uebungsplatz: 1 });
    const k = sv.city.kampf;
    Object.assign(k, { seen: true, stage: 10, best: 9, auto: false });
    k.gear = { w: [{ p: window.__kampf.stageInfo(10).power, q: 4, s: 10 }], r: [], g: [] };
    window.__kampf.config.rand = () => 0.5;
    window.__kampf.config.onFoe = () => false;
    s.scene.start('Battle', { quiet: true });
    lauf(4);
    const b = window.__battle;
    let groessen = 0;
    for (const o of b.auftritt.gruppe.list) {
      const org = o.setDisplaySize;
      o.setDisplaySize = function (...args) { groessen++; return org.apply(this, args); };
    }
    lauf(40);
    const add = b.tweens.add, play = b.play;
    let balken = 0, runden = 0;
    b.tweens.add = function (cfg) {
      if (cfg.targets === b.hpMine || cfg.targets === b.hpFoe) balken++;
      return add.call(this, cfg);
    };
    b.play = function (res, i) { runden = res.sim.rounds.length; return play.call(this, res, i); };
    b.startFight();
    for (let i = 0; i < 1300 && !b.banner.length; i++) lauf(1);
    return { ...laden, groessen, balken, runden, stand: [k.best, b.hpMine.scaleX, b.hpFoe.scaleX] };
  });
  assert.deepEqual(errors, []);
  console.log(url, werte);
  await page.close();
  return werte;
}
try {
  const alt = process.env.VERGLEICH && await messen(process.env.VERGLEICH);
  const neu = await messen(process.env.URL || 'http://127.0.0.1:5173/');
  if (alt) for (const k of ['ware', 'start', 'ende', 'posen', 'runden', 'stand']) assert.deepEqual(neu[k], alt[k], k);
  assert.ok(neu.ware >= 4 && neu.alt === 0);
  assert.equal(neu.sortierer, 3);
  assert.equal(neu.listen, 0);
  assert.notEqual(neu.start, neu.ende);
  assert.ok(neu.uhr <= 2 && neu.wechsel < 40 && neu.posen.length >= 2);
  assert.ok(neu.groessen <= 11 && neu.runden > 1);
  assert.equal(neu.balken, neu.runden);
  assert.equal(neu.stand[0], 10);
} finally { await browser.close(); }
