// Sehen und Bewegung (Idee 8, seit 0.74), im Browser:
// 1. In den Einstellungen sitzt oben rechts ein runder Knopf, er öffnet die Tafel mit vier Schaltern (Aus/An) und Erklärung.
// 2. Weniger Bewegung: Die Kamera wackelt und blitzt nicht, Konfetti nur ein Viertel.
// 2b. Ruhiges Regal (seit 0.89, Voreinstellung an): grüne Frische-Kreise klein und ohne Rand (Bildschlüssel gq), aus: wie vorher.
// 3. Farben für Rot-Grün-Schwäche: Frische-Kreise in anderen Farben (Bildschlüssel mit _cb), auch auf der Ware im Laden.
// 4. Große Schrift: Texte größer, im Hauptmenü sofort (Neuaufbau). Auf Hauptmenü, Einstellungen, Laden, Pause und Karte
//    entstehen dadurch keine neuen Überlappungen von Texten und nichts ragt aus dem Bild (Vergleich mit normaler Schrift).
//   node tests/sehen.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Se<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import fs from 'node:fs';
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Se${fmt[0]}_${L}`;
fs.mkdirSync('/tmp/t', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: VP });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URLT = (process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html') + '?titel';
await p.goto(URLT);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.key);
const st = (de, ...a) => p.evaluate(([de, a]) => window.__album.st(de, ...a), [de, a]);
// Ein Objekt mit Namen in der aktiven Szene (auch in Containern), Mitte in Spielpunkten
const named = (name) => p.evaluate((name) => {
  const s = window.__game.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor');
  let hit = null;
  const walk = (list) => { for (const o of list) { if (o.name === name && o.visible !== false) hit = o; if (o.list) walk(o.list); } };
  walk(s.children.list);
  if (!hit) return null;
  const m = hit.getWorldTransformMatrix ? hit.getWorldTransformMatrix() : null;
  return m ? { x: m.tx, y: m.ty } : { x: hit.x, y: hit.y };
}, name);
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const story = (notes) => ({ prolog: 'gesehen', later: 0, moments: MOMENTS, notes, cards: [], handover: 99 });
const shop = (o) => ({ day: 6, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1, regal: 1, produkt: 4 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const city = {
  goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [], name: 'Milchhausen',
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, wachhaus: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'bauernhaus', 'wachhaus'],
  made: { kuhweide: 10 }, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {},
};
const SAVE = { v: 3, mode: 'dorf', shops: { hof: shop({ taler: 3000 }), markt: shop({ taler: 4000 }) }, stadt: 40000, know: 15, news: 15, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], started: true, sahne: 3, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: L, ...shop({ taler: 9000 }), story: story(['grundlagen']), city };
const seed = async (extra) => { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, { ...SAVE, ...extra }]); await p.goto(URLT); await bereit(p, 1500); };
const start = async (key) => { await p.evaluate((k) => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k), key); await p.waitForTimeout(2600); };
const scene = `window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor')`;

// Texte auf dem Bild: Paare, die sich zu mehr als 30 % decken, und was aus dem Bild ragt. Ist eine Tafel offen (Tiefe ab 5000),
// zählen nur deren Texte.
const textCheck = () => p.evaluate(() => {
  const g = window.__game; const W = g.scale.width; const H = g.scale.height;
  const s = g.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor');
  const top = s.children.list.filter((o) => o.visible !== false);
  // Die oberste offene Tafel: ab 5000 die Einstellungen, ab 6000 „Sehen und Bewegung“ darüber.
  const deep = Math.max(0, ...top.filter((o) => o.depth >= 5000 && o.depth < 9000).map((o) => o.depth));
  const panel = deep >= 5000;
  const floor = Math.floor(deep / 1000) * 1000;
  const out = [];
  const walk = (list, vis, d) => {
    for (const o of list) {
      const v = vis && o.visible !== false && (o.alpha ?? 1) > 0.3;
      const dd = d ?? o.depth;
      if (o.type === 'Text' && v && o.text.trim() && (!panel || dd >= floor)) { const bb = o.getBounds(); out.push({ t: o.text.replace(/\s+/g, ' ').slice(0, 28), x: bb.x, y: bb.y, w: bb.width, h: bb.height, d: dd }); }
      if (o.list && v) walk(o.list, v, dd);
    }
  };
  walk(s.children.list, true, null);
  const bad = [];
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const a = out[i]; const c = out[j];
    // Nur Texte derselben Ebene: Ein Blatt über dem Laden darf Texte darunter verdecken.
    if (a.d !== c.d) continue;
    const ix = Math.max(0, Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x));
    const iy = Math.max(0, Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y));
    if (ix * iy > 0.3 * Math.min(a.w * a.h, c.w * c.h)) bad.push(`${a.t} × ${c.t}`);
  }
  // Schilder auf der Karte hängen an ihrem Ort und dürfen mit der Karte aus dem Bild wandern: nur Leiste und Knöpfe zählen.
  const off = out.filter((q) => !(s.scene.key === 'Map' && q.d < 100)).filter((q) => q.x < -4 || q.y < -4 || q.x + q.w > W + 4 || q.y + q.h > H + 4).map((q) => q.t);
  return { n: out.length, bad, off };
});

// Die Bilder für den Vergleich: Hauptmenü, Einstellungen, Laden, Pause, Karte
const visit = async (mark) => {
  const r = {};
  await start('Menu');
  r.menu = await textCheck(); await shot(`${mark}_1_menue`);
  await p.evaluate(`window.__sehen.settings(${scene}, { menu: true })`); await p.waitForTimeout(500);
  r.settings = await textCheck(); await shot(`${mark}_2_einstellungen`);
  await start('Game');
  await p.waitForTimeout(2500);
  r.game = await textCheck(); await shot(`${mark}_3_laden`);
  await p.evaluate(`window.__sehen.settings(${scene}, { extra: { text: 'Aufgeben', onClick: () => 0 }, book: () => 0 })`); await p.waitForTimeout(500);
  r.pause = await textCheck(); await shot(`${mark}_4_pause`);
  await start('Map');
  await p.evaluate(() => window.__game.scene.getScene('Map').closeCard?.(false)); await p.waitForTimeout(400);
  r.map = await textCheck(); await shot(`${mark}_5_karte`);
  return r;
};

// ---------- 0. Normale Schrift: Vergleichswerte ----------
await seed({});
const normal = await visit('n');
check(await p.evaluate(() => window.__save().bigText === false && window.__save().calm === false && window.__save().cvd === false), 'Am Anfang ist alles aus (das Testgerät wünscht keine reduzierte Bewegung)');
check(await p.evaluate(() => window.__save().quiet === true && window.__sehen.badgeFor(7, false) === 'fbadge_gq'), 'Nur das ruhige Regal ist von Anfang an an: grüne Kreise klein');

// ---------- 1. Knopf und Tafel ----------
await start('Menu');
await p.evaluate(`window.__sehen.settings(${scene}, { menu: true })`);
await p.waitForTimeout(500);
const knob = await named('sehen');
check(!!knob && knob.x > 0 && knob.x < VP.width && knob.y > 0, 'In den Einstellungen sitzt der Knopf „Sehen und Bewegung“', knob);
await tap(knob, 600);
check(await p.evaluate(() => window.__sehen.isOpen()), 'Ein Tipp öffnet die Tafel');
const toggles = {};
for (const k of ['bigText', 'calm', 'quiet', 'cvd']) for (const v of ['an', 'aus']) toggles[`${k}-${v}`] = await named(`${k}-${v}`);
const GW = await p.evaluate(() => window.__game.scale.width);
check(Object.values(toggles).every((t) => t && t.x > 0 && t.x < GW), 'Vier Schalter mit Aus und An', Object.keys(toggles).filter((k) => !toggles[k]));
const tc = await textCheck();
check(tc.bad.length === 0 && tc.off.length === 0, 'In der Tafel überdeckt sich nichts und alles passt ins Bild', tc);
await shot('6_tafel');

// ---------- 2. Weniger Bewegung ----------
await tap(toggles['calm-an']);
check(await p.evaluate(() => window.__save().calm === true), 'Weniger Bewegung ist an');
const shake = await p.evaluate(`(() => { const c = ${scene}.cameras.main; c.shake(400, 0.02); const a = c.shakeEffect.isRunning; c.flash(300); const f = c.flashEffect.isRunning; return { a, f, n: window.__sehen.calmCount(90) }; })()`);
check(!shake.a && !shake.f && shake.n === 23, 'Die Kamera wackelt und blitzt nicht, Konfetti nur ein Viertel', shake);
await tap(toggles['calm-aus']);
const shake2 = await p.evaluate(`(() => { const c = ${scene}.cameras.main; c.shake(200, 0.002); return { a: c.shakeEffect.isRunning, n: window.__sehen.calmCount(90) }; })()`);
check(shake2.a && shake2.n === 90, 'Wieder aus: Die Kamera wackelt wie früher', shake2);
await tap(toggles['calm-an']);

// ---------- 2b. Ruhiges Regal ----------
const qk = () => p.evaluate(() => ({ on: window.__save().quiet, g: window.__sehen.badgeFor(7, false), y: window.__sehen.badgeFor(4, false), r: window.__sehen.badgeFor(2, false), s: window.__sehen.badgeFor(0, true, 1) }));
let q = await qk();
check(q.on && q.g === 'fbadge_gq' && q.y === 'fbadge_o' && q.r === 'fbadge_r' && q.s === 'fbadge_s1', 'Ruhiges Regal an: nur Grün ist klein, Gelb, Rot und Sauer bleiben', q);
await tap(toggles['quiet-aus']);
q = await qk();
check(!q.on && q.g === 'fbadge_g' && q.y === 'fbadge_o' && q.r === 'fbadge_r', 'Ruhiges Regal aus: wieder wie bis 0.88', q);
await tap(toggles['quiet-an']);
q = await qk();
check(q.on && q.g === 'fbadge_gq', 'Ruhiges Regal wieder an', q);

// ---------- 3. Farben ----------
await tap(toggles['cvd-an']);
const cvd = await p.evaluate(`(() => ({ on: window.__save().cvd, key: window.__sehen.badgeFor(7, false), sour: window.__sehen.badgeFor(0, true, 1), tex: ['g', 'gq', 'o', 'r', 's0'].every((k) => window.__game.textures.exists('fbadge_' + k + '_cb')) }))()`);
check(cvd.on && cvd.key === 'fbadge_gq_cb' && cvd.sour === 'fbadge_s1_cb' && cvd.tex, 'Farben für Rot-Grün-Schwäche: andere Kreise', cvd);
await shot('7_farben');

// ---------- 4. Große Schrift ----------
await tap(toggles['bigText-an']);
const note = await p.evaluate(`(() => { let t = ''; const walk = (l) => { for (const o of l) { if (o.type === 'Text' && o.depth >= 6000 && /Schließen|close|cerrar|закрытия/i.test(o.text)) t = o.text; if (o.list) walk(o.list); } }; walk(${scene}.children.list); return t; })()`);
check(!!note, 'Im Hauptmenü sagt die Tafel: Die Schrift ändert sich beim Schließen', note);
const fertig = await named('sehen-fertig');
await tap(fertig, 2500);
const big = await p.evaluate(() => ({ on: window.__save().bigText, k: window.__sehen.textBoost(20), open: window.__sehen.isOpen() }));
check(big.on && big.k > 1.1 && !big.open, 'Große Schrift ist an, das Spiel hat sich neu aufgebaut', big);
// Gespeichert (gilt für alle Spielstände)
const stored = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
check(stored.bigText === true && stored.calm === true && stored.cvd === true && stored.quiet === true, 'Alle vier Schalter sind gespeichert', { b: stored.bigText, c: stored.calm, v: stored.cvd, q: stored.quiet });

// ---------- 5. Große Schrift überall ----------
const large = await visit('g');
for (const k of Object.keys(normal)) {
  const nb = new Set(normal[k].bad);
  const extra = large[k].bad.filter((x) => !nb.has(x));
  const noff = new Set(normal[k].off);
  const out = large[k].off.filter((x) => !noff.has(x));
  check(extra.length === 0 && out.length === 0, `Große Schrift, ${k}: keine neuen Überlappungen, nichts ragt hinaus`, { extra, out, n: large[k].n });
}
// Ware im Laden trägt die Kreise in den neuen Farben (geliefert wie in smiley.mjs)
await start('Game');
await p.waitForTimeout(1200);
await p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  const milk = s.shelves[0].product;
  const taken = [];
  [7, 4, 2].forEach((life, i) => { const at = s.freeSpot(taken); taken.push(at); s.spawn(milk, life, at.x, at.y - 120, at.x, at.y, i * 30); });
});
await p.waitForTimeout(900);
const keys = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); return s.items.filter((i) => i.badge.visible).map((i) => i.badge.texture.key); });
check(keys.length === 3 && keys.join() === 'fbadge_gq_cb,fbadge_o_cb,fbadge_r_cb', 'Die Ware im Laden trägt die Kreise in den neuen Farben (Grün klein im ruhigen Regal)', keys);
// Umschalten zeichnet die Kreise sofort neu
await p.evaluate(() => { window.__save().cvd = false; window.__sehen.installAccess(); window.__sehen.refreshBadges(window.__game); });
const keys2 = await p.evaluate(() => window.__game.scene.getScene('Game').items.filter((i) => i.badge.visible).map((i) => i.badge.texture.key));
check(keys2.join() === 'fbadge_gq,fbadge_o,fbadge_r', 'Wieder aus: sofort die gewohnten Farben', keys2);
// Das ruhige Regal im Laden: aus gibt das große grüne, an das kleine; Gelb und Rot bleiben.
await p.evaluate(() => { window.__save().quiet = false; window.__sehen.installAccess(); window.__sehen.refreshBadges(window.__game); });
const keys3 = await p.evaluate(() => window.__game.scene.getScene('Game').items.filter((i) => i.badge.visible).map((i) => i.badge.texture.key));
check(keys3.join() === 'fbadge_g,fbadge_o,fbadge_r', 'Ruhiges Regal aus: sofort das große grüne Gesicht', keys3);
await p.evaluate(() => { window.__save().quiet = true; window.__sehen.installAccess(); window.__sehen.refreshBadges(window.__game); });
await p.evaluate(() => { window.__save().cvd = true; window.__sehen.installAccess(); window.__sehen.refreshBadges(window.__game); });
await shot('8_laden_farben');
// Saure Ware wiegt sich nur sacht
const wob = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); const it = s.items[0]; s.sourLook(it); const tw = s.tweens.getTweensOf(it.img).pop(); return tw ? { d: tw.data[0].duration } : null; });
check(!!wob && wob.d >= 800, 'Mit weniger Bewegung wiegt sich saure Ware nur sacht', wob);
await p.waitForTimeout(300);
await shot('9_sauer');

// ---------- Zum Schluss ----------
const miss = await p.evaluate(() => [...window.__i18n.missing]);
check(miss.length === 0, 'Keine fehlenden Übersetzungen', miss);
check((await p.evaluate(() => window.__i18n.checkTable())).length === 0, 'Übersetzungstabellen vollständig');
check(errs.length === 0, 'Keine Fehler im Browser', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
