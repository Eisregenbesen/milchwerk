// Probelauf in einem frischen Chromium-Profil. URL=... ALT=1 node tests/tempo_menue.mjs [port|land]
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const hoch = process.argv[2] === 'port';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
try {
  const p = await browser.newPage({ viewport: hoch ? { width: 720, height: 1280 } : { width: 1280, height: 720 }, locale: 'de-DE' });
  await p.routeWebSocket('**', () => {});
  const fehler = [];
  p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/', {timeout: 180000});
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, {timeout: 180000});
  const result = await p.evaluate(() => {
    const g = window.__game, sv = window.__save(), tex = g.textures;
    g.loop.sleep();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    const bild = (n = 1) => {
      for (let i = 1; i < n; i++) { jetzt += 32; g.headlessStep(t += 32, 32); }
      jetzt += 32;
      g.step(t += 32, 32);
    };
    Object.assign(sv, { started: true, day: 18, stars: 12, level: 6, xp: 2000, taler: 5000, sahne: 80,
      stadt: 1550, news: 15, know: 15, seen: 15, newSorts: [], wishSeen: true, tutDone: true, sound: 0, music: 0, calm: true });
    sv.story.moments = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'kh-uhr', 'kh-hanne', 'kh-regen', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
    sv.lern.da = [...sv.story.moments];
    const quelle = key => tex.get(key).getSourceImage();
    const pixel = key => {
      const c = quelle(key), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let h = 0;
      for (let i = 0; i < d.length; i++) h = (Math.imul(h, 31) + d[i]) | 0;
      return h;
    };
    let s = g.scene.getScene('Menu');
    const start = (key, data = {}) => { s.scene.start(key, data); bild(10); s = g.scene.getScene(key); };
    const befehle = () => s.children.list.reduce((n, o) => n + (o.commandBuffer?.length || 0), 0);
    const r = {};
    window.__album.notebook(s, {tab:2}, false);
    bild(5);
    r.buch = befehle();
    r.karten = window.__story.notebookHits.length;
    start('Tages', {quiet: true, result: { date:'2026-12-27', stars:3, served:9, missed:0, soured:0, combo:4 }});
    r.tag = befehle();
    start('Shop', {visit:true, rank:6, total:12, newSorts:[]});
    r.seitenWeg = !tex.exists('notizblatt_5600') && !tex.exists('tages_striche');
    const wieder = () => { s.scene.restart(s.stats); bild(6); };
    const brett = quelle('laden_bretter');
    r.brett = pixel('laden_bretter');
    r.brettpixel = brett.width * brett.height;
    const bilder = tex.getTextureKeys().filter(k => k.startsWith('aus_') || k === 'laden_licht');
    const alt = bilder.map(quelle);
    wieder();
    r.brettBleibt = brett === quelle('laden_bretter');
    r.neueBilder = bilder.filter((k,i) => quelle(k) !== alt[i]).length;
    s.tab = 'einrichten'; wieder();
    r.wechsel = pixel('laden_bretter') !== r.brett;
    s.tab = 'laden'; wieder();
    r.zurueck = pixel('laden_bretter') === r.brett;
    start('Sahne', {quiet:true});
    r.ladenWeg = !tex.exists('laden_bretter') && !tex.exists('laden_licht') && !tex.exists('ls_hof_stube_180');
    const sahne = quelle('bg_sahne');
    r.vorteile = pixel('bg_sahne');
    const tab = id => { s.scene.restart({quiet:true, tab:id}); bild(8); };
    tab('fein');
    r.fein = pixel('bg_sahne');
    r.sahneBleibt = sahne === quelle('bg_sahne');
    tab('vorteile');
    r.punkte = pixel('bg_sahne') === r.vorteile;
    start('Raetsel', {quiet:true,nr:1});
    r.sahneWeg = !tex.exists('bg_sahne');
    const st = s.vorn.values().next().value;
    s.heben(st);
    const clear = s.licht.clear.bind(s.licht);
    let zeichnen = 0;
    s.licht.clear = () => { zeichnen++; return clear(); };
    for (let i = 0; i < 120; i++) s.plaetze(Math.floor(i/40));
    r.neuGezeichnet = zeichnen;
    s.ablegen(); s.heben(st);
    r.felder = s.licht.commandBuffer.length > 10;
    return r;
  });
  console.log(result);
  assert.deepEqual(fehler, []);
  for (const id of ['seitenWeg','wechsel','zurueck','ladenWeg','punkte','sahneWeg','felder']) assert.ok(result[id], id);
  assert.ok(result.karten > 5);
  assert.notEqual(result.vorteile, result.fein);
  if (!process.env.ALT) {
    assert.equal(result.brettBleibt, true);
    assert.equal(result.neueBilder, 0);
    assert.equal(result.sahneBleibt, true);
    assert.equal(result.neuGezeichnet, 3);
  }
  console.log('ALLES OK');
} finally { await browser.close(); }
