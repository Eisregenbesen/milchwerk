// Flüssiger (seit 0.92), im Browser: Der schnelle Weg malt dasselbe Bild wie Phasers eigener Weg.
//   node tests/tempo.mjs <port|land> [handy]     (URL= für einen anderen Build; „handy“ meldet sich als Android, dann nimmt Phaser seinen Weg fürs Handy)
// 1. An sechs Orten wird das Spiel angehalten und dasselbe Bild zweimal gemalt: mit gemerkten Formen und wie bis 0.91 (`__tempo.skip`).
//    Kein Bildpunkt darf sichtbar abweichen.
// 2. Im Spieltag und auf der Karte kommen fast alle Formen aus dem Gedächtnis, und Texte werden nicht jedes Bild neu hochgeladen.
// 3. Beim Start geht jedes gemalte Bild nur einmal in die Grafikkarte.
// 4. Ändert sich eine Form (dazu gemalt, geleert, durchsichtig), zeigt das nächste Bild die Änderung. Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { grafikUrl } from './grafik.mjs';
import { readFileSync } from 'fs';
const [fmt = 'port', dev = ''] = process.argv.slice(2);
const [VW, VH] = fmt === 'port' ? [360, 780] : [780, 360];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const UA = 'Mozilla/5.0 (Linux; Android 16; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, ...(dev === 'handy' ? { userAgent: UA, hasTouch: true, isMobile: true } : {}) });
const p = await ctx.newPage();
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const errs = []; p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 500)); });
await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });

const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'], notes: [], cards: [], handover: 99 };
const city = { goals: Array.from({ length: 7 }, (_, i) => i < 2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus', 'wachhaus'],
  made: { kuhweide: 6, schreinerei: 3 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {}, wishes: [], wishId: 901 };
const ids = {}; for (const m of readFileSync('/home/user/milchwerk/src/config.ts', 'utf8').matchAll(/\{ id: '(\w+)'[^\n]*market: '(\w+)'/g)) (ids[m[2]] ||= []).push(m[1]);
const stock = Object.fromEntries((ids.gross || []).map((id, i) => [id, [[2, 4, 6], [3, 7], [5, 6, 8, 9], [4], [1, 5, 9]][i % 5]]));
const shops = {}; for (const id of ['hof', 'dorf', 'markt', 'bio']) shops[id] = shop({ taler: 3000 });
const save = { v: 3, mode: 'gross', shops, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: 'de', story: STORY,
  ...shop({ stars: 12, seen: 13, day: 20, taler: 5000, level: 6, xp: 2000, upgrades: { regal: 1, h_leitung: 1, s_milch: 1, s_getraenke: 1, s_kuehl: 1 }, stock }), city };
// Gemessen und verglichen wird der Weg über WebGL. Ohne echte Grafikkarte nähme das Spiel seit 0.99.27 sonst Canvas.
const URL0 = grafikUrl(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html');
await p.goto(URL0);
await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, save);
await p.reload();
await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 60000 });
await p.waitForTimeout(3000);
const pipe = await p.evaluate(() => window.__game.renderer.pipelines.default.name);
check(pipe === (dev === 'handy' ? 'MobilePipeline' : 'MultiPipeline'), 'Phaser nimmt den erwarteten Weg', pipe);

// ---------- 3. Start: jedes Bild einmal ----------
const up = await p.evaluate(() => ({ ...window.__tempo, texts: Object.keys(window.__game.textures.list).length }));
check(up.on && up.uploads > 15 && up.uploads <= up.asked, 'Beim Start wird jedes gemalte Bild nur einmal hochgeladen', { gemalt: up.asked, hochgeladen: up.uploads });

// ---------- 1. Dasselbe Bild auf beiden Wegen ----------
// Hält die Uhr an und malt das stehende Bild: `n` mal, damit die Formen gemerkt sind, dann werden die Bildpunkte gelesen.
const same = () => p.evaluate(() => {
  const g = window.__game;
  const gl = g.renderer.gl;
  const paint = (skip, n) => {
    window.__tempo.skip = skip;
    for (let i = 0; i < n; i++) { g.renderer.preRender(); g.events.emit('prerender', g.renderer, 0, 0); g.scene.render(g.renderer); g.renderer.postRender(); }
    const c = document.createElement('canvas'); const s = g.canvas; const f = window.__hidpi.factor();
    c.width = Math.round(s.width * f); c.height = Math.round(s.height * f);
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(s, 0, 0); return x.getImageData(0, 0, c.width, c.height).data;
  };
  g.loop.sleep();
  const r0 = window.__tempo.replay;
  const fast = paint(false, 5);
  const used = window.__tempo.replay - r0;
  const old = paint(true, 1);
  window.__tempo.skip = false;
  g.loop.wake();
  let max = 0, soft = 0, hard = 0, sum = 0;
  for (let i = 0; i < old.length; i += 4) { const d = Math.max(Math.abs(old[i] - fast[i]), Math.abs(old[i + 1] - fast[i + 1]), Math.abs(old[i + 2] - fast[i + 2])); if (d > max) max = d; if (d > 2) soft++; if (d > 64) hard++; sum += old[i]; }
  void gl;
  return { max, soft, hard, punkte: old.length / 4, hell: Math.round(sum / (old.length / 4)), gemerkt: used };
});
const compare = async (name) => {
  const r = await same();
  // `hell` schützt davor, zwei leere Bilder zu vergleichen. Einzelne Randpunkte dürfen in der Kantenglättung um eine Stufe (ein Viertel, 64) springen.
  check(r.hell > 20 && r.gemerkt > 0 && r.soft < r.punkte * 0.0006 && r.hard < 20, `${name}: gleiches Bild auf beiden Wegen`, r);
};
const go = async (key, data) => {
  await p.evaluate(([k, d]) => { window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]);
  await p.waitForFunction((k) => window.__game.scene.isActive(k) && window.__game.scene.getScene(k).sys.settings.status === 5, key, { timeout: 20000 });
  await p.waitForTimeout(1300);
};
// Wie viele Formen je Bild gemerkt sind und wie viele Texte je Bild neu hochgeladen werden.
const rate = (ms) => p.evaluate((ms) => new Promise((ok) => {
  const R = window.__game.renderer; const f0 = R.canvasToTexture; let texts = 0, frames = 0;
  R.canvasToTexture = function (...a) { texts++; return f0.apply(this, a); };
  const t0 = { ...window.__tempo }; const count = () => { frames++; };
  window.__game.events.on('prerender', count);
  setTimeout(() => { R.canvasToTexture = f0; window.__game.events.off('prerender', count); const t = window.__tempo; ok({ bilder: frames, gemerkt: +((t.replay - t0.replay) / frames).toFixed(1), neu: +((t.fresh - t0.fresh) / frames).toFixed(1), texte: +(texts / frames).toFixed(2) }); }, ms);
}), ms);

await compare('Karte');
let r = await rate(2000);
check(r.gemerkt > 5 && r.neu < r.gemerkt * 0.25, 'Karte: fast alle Formen kommen aus dem Gedächtnis', r);
await go('Shop', {});
await compare('Ausbau');
await go('Game');
for (let k = 0; k < 5; k++) {
  const c = await p.evaluate(`(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); if (!c) return null; const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + c.x * k, y: r.top + c.y * k }; })()`);
  if (!c) break;
  await p.mouse.click(c.x, c.y); await p.waitForTimeout(400);
}
await p.waitForTimeout(5000);
await compare('Spieltag');
r = await rate(4000);
check(r.gemerkt > 10 && r.neu < r.gemerkt * 0.4, 'Spieltag: die meisten Formen kommen aus dem Gedächtnis', r);
check(r.texte < 1, 'Spieltag: Texte werden nicht jedes Bild neu hochgeladen', r);
await go('Bauhof', { back: 'Map' });
await compare('Bauhof');
await go('Battle');
await compare('Milchwache');

// ---------- 4. Änderungen kommen an ----------
const seen = await p.evaluate(() => {
  const g = window.__game;
  const s = g.scene.getScene('Battle');
  const box = s.add.graphics().setDepth(99999).setScrollFactor(0);
  const at = (n) => {
    for (let i = 0; i < n; i++) { g.renderer.preRender(); g.events.emit('prerender', g.renderer, 0, 0); g.scene.render(g.renderer); g.renderer.postRender(); }
    const c = document.createElement('canvas'); c.width = g.canvas.width; c.height = g.canvas.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(g.canvas, 0, 0, c.width, c.height);
    return [...x.getImageData(130, 130, 1, 1).data].slice(0, 3);
  };
  g.loop.sleep();
  const out = {};
  box.fillStyle(0xff0000).fillRoundedRect(100, 100, 60, 60, 12); out.rot = at(6);
  box.fillStyle(0x00ff00).fillCircle(130, 130, 20); out.gruen = at(1);
  out.gruenGemerkt = at(6);
  box.clear().fillStyle(0x0000ff).fillRoundedRect(100, 100, 60, 60, 12).fillStyle(0x0000ff).fillCircle(130, 130, 20); out.blau = at(1);
  out.blauGemerkt = at(6);
  box.x = 300; out.weg = at(1); box.x = 0;
  box.setAlpha(0.5); out.halb = at(1); out.halbGemerkt = at(6);
  box.destroy();
  g.loop.wake();
  return out;
});
const is = (c, r, g, b) => Math.abs(c[0] - r) < 12 && Math.abs(c[1] - g) < 12 && Math.abs(c[2] - b) < 12;
check(is(seen.rot, 255, 0, 0) && is(seen.gruen, 0, 255, 0) && is(seen.gruenGemerkt, 0, 255, 0), 'Dazu Gemaltes ist sofort zu sehen', seen);
check(is(seen.blau, 0, 0, 255) && is(seen.blauGemerkt, 0, 0, 255), 'Geleert und gleich lang neu gemalt: Das neue Bild gilt', seen);
check(!is(seen.weg, 0, 0, 255) && !is(seen.halb, 0, 0, 255) && String(seen.halb) === String(seen.halbGemerkt), 'Verschieben und Durchsichtigkeit wirken sofort', seen);

console.log('errors', errs);
console.log(fails.length || errs.length ? `FEHLER: ${fails.join(' · ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
