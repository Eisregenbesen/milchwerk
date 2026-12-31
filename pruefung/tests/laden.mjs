// Der Laden aus Material (0.88): Regale, Böden, Wände, Preisschilder, Kreidetafel in allen sieben Läden.
//   node tests/laden.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Lm<p|l>_<sprache>_<laden>.png; SCALE=2 für doppelte Auflösung).
// Je Laden: Material wie geplant (Regal, Wand, Boden), die feinen Bilder der Regale, der Lieferzone und des Fensters sind da, so fein wie der
// Bildschirm und nicht größer als nötig, die gebackenen Hintergründe bleiben klein, die Tagesansage steht in Handschrift auf einer Tafel.
// Endet mit „ALLES OK“, wenn nichts schiefging und kein Fehler im Browser stand.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
import { readFileSync } from 'fs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const [VW, VH] = fmt === 'port' ? [720, 1280] : [1280, 720];
const SCALE = +(process.env.SCALE || 1);
const BASE = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: SCALE });
if (process.env.SEED !== '0') await ctx.addInitScript(() => { let a = 12345; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
const p = await ctx.newPage();
await (await ctx.newCDPSession(p)).send('Emulation.setFocusEmulationEnabled', { enabled: true });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

const order = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
// Das Material je Laden (wie in tests/laden.ts, dort ohne Browser geprüft; hier zeigt es der echte Laden).
const SOLL = {
  hof: { stoff: 'holz', wand: 'streifen', boden: 'dielen' },
  dorf: { stoff: 'lack', wand: 'backstein', boden: 'klinker' },
  markt: { stoff: 'stahl', wand: 'streifen', boden: 'fliesen' },
  bio: { stoff: 'birke', wand: 'streifen', boden: 'dielen' },
  gross: { stoff: 'blech', wand: 'streifen', boden: 'fliesen' },
  feinkost: { stoff: 'nuss', wand: 'streifen', boden: 'dielen' },
  bahnhof: { stoff: 'blech', wand: 'streifen', boden: 'fliesen' },
};
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, ...o });
const S = `window.__game.scene.getScene('Game')`;
const ids = {};
for (const m of readFileSync('/home/user/milchwerk/src/config.ts', 'utf8').matchAll(/\{ id: '(\w+)'[^\n]*market: '(\w+)'/g)) (ids[m[2]] ||= []).push(m[1]);

const tag = `Lm${fmt[0]}_${L}`;
for (const M of order) {
  console.log(`--- ${M}`);
  await p.goto(BASE + '?titel');
  const shops = {}; for (const id of order.slice(0, order.indexOf(M))) shops[id] = shop({ stars: 30 });
  const s = { v: 3, mode: M, shops, stadt: 3000, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, music: 0, sound: 0, lang: L,
    ...shop({ stars: 12, seen: 13, day: 20, taler: 5000, level: 6, xp: 2000, wishSeen: true, upgrades: { regal: 1 }, eventDay: 20, eventId: 'hitze',
      stock: Object.fromEntries((ids[M] || []).map((id, i) => [id, [[2, 4, 6], [3, 7], [5, 6, 8, 9], [4], [1, 5, 9]][i % 5]])) }) };
  await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, s);
  await p.reload(); await bereit(p, 1500);
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game'));
  await p.waitForFunction(() => { const g = window.__game.scene.getScene('Game'); return g && g.sys.settings.status === 5 && g.textures.exists('bg_game'); }, null, { timeout: 20000 }).catch(() => console.log('LADEN NOT FOUND'));
  await p.waitForTimeout(1200);
  // Hinweise vom ersten Besuch wegtippen (wie im Bildertest).
  for (let k = 0; k < 5; k++) {
    const c = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); if (!c) return null; const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + c.x * k, y: r.top + c.y * k }; })()`);
    if (!c) break; await p.mouse.click(c.x, c.y); await p.waitForTimeout(400);
  }
  await p.waitForTimeout(2500);

  // 1. Material: Regal, Wand, Boden wie geplant.
  const mat = await p.evaluate(`(() => { const s = ${S}; return { stoff: s.th.shelves.milch.stoff, kuehl: s.th.shelves.kuehl.stoff, wand: s.fur.wall.pattern, boden: s.fur.floor.pattern, holz: s.fur.floor.holz ?? s.th.holz ?? null }; })()`);
  const soll = SOLL[M];
  check(mat.stoff === soll.stoff, `${M}: das Regal ist aus ${soll.stoff}`, JSON.stringify(mat));
  check(mat.kuehl === 'kuehl', `${M}: das Kühlregal ist aus Glas`, mat.kuehl);
  check(mat.wand === soll.wand, `${M}: die Wand ist ${soll.wand}`, mat.wand);
  check(mat.boden === soll.boden, `${M}: der Boden ist ${soll.boden}`, mat.boden);

  // 2. Die feinen Bilder: da, so fein wie der Bildschirm, Ausschnitt statt ganzes Bild, im Spiel richtig groß.
  const tex = await p.evaluate(`(() => {
    const s = ${S}; const T = window.__game.textures; const out = { names: [], mb: 0, per: {}, S: 0, imgs: {} };
    for (const k of T.getTextureKeys()) { if (!/^bg_/.test(k)) continue; const im = T.get(k).getSourceImage(); out.names.push(k); out.per[k] = [im.width, im.height]; out.mb += im.width * im.height * 4 / 1048576; }
    const sh = out.names.find(k => /^bg_shelves@/.test(k)); out.S = sh ? +sh.split('@')[1] : 0;
    for (const o of s.children.list) if (o.type === 'Image' && o.texture && /^bg_(shelves|zone|fenster)@/.test(o.texture.key)) out.imgs[o.texture.key.split('@')[0]] = [o.displayWidth, o.displayHeight, o.x, o.y];
    out.cw = s.scale.width; out.ch = s.scale.height;
    return out;
  })()`);
  check(tex.S >= 1 && tex.S === Math.max(1, Math.min(2, Math.round(SCALE))), 'die Bilder sind so fein wie der Bildschirm', `S=${tex.S}`);
  for (const k of ['bg_game', `bg_shelves@${tex.S}`, `bg_zone@${tex.S}`, `bg_fenster@${tex.S}`]) check(tex.names.includes(k), `${M}: Bild ${k}`, JSON.stringify(tex.per[k] || null));
  const [shw, shh] = tex.per[`bg_shelves@${tex.S}`] || [0, 0];
  check(shw >= 600 * tex.S && shw <= 720 * tex.S && shh >= 400 * tex.S && shh < tex.ch * tex.S, `${M}: die Regale sind ein Ausschnitt, kein ganzes Bild`, `${shw}×${shh}`);
  const di = tex.imgs.bg_shelves;
  check(!!di && Math.abs(di[0] - shw / tex.S) < 1.5 && Math.abs(di[1] - shh / tex.S) < 1.5, `${M}: die Regale stehen in Spielpunkten richtig groß`, JSON.stringify(di));
  check(!!tex.imgs.bg_zone && !!tex.imgs.bg_fenster, `${M}: Lieferzone und Fenster sind feine Bilder`, JSON.stringify(Object.keys(tex.imgs)));
  check(tex.mb < 13 * tex.S * tex.S, `${M}: die gebackenen Hintergründe bleiben klein`, `${tex.mb.toFixed(1)} MB`);

  // 3. Die Tagesansage: Handschrift auf der Kreidetafel (Rahmen aus Holz), der Text liegt innerhalb.
  const tf = await p.evaluate(`(() => {
    const s = ${S}; const im = s.children.list.find(o => o.name === 'kreidetafel'); const tx = s.eventText;
    if (!im || !tx) return null;
    const a = im.getBounds(), t = tx.getBounds();
    return { key: im.texture.key, font: tx.style.fontFamily, text: tx.text, a: [a.x, a.y, a.right, a.bottom].map(Math.round), t: [t.x, t.y, t.right, t.bottom].map(Math.round), shown: im.visible && tx.visible, win: [s.scale.width] };
  })()`);
  check(!!tf, `${M}: die Tagesansage hängt als Tafel im Fenster`, JSON.stringify(tf));
  if (tf) {
    check(/^kreide_\d+_\d+@/.test(tf.key), `${M}: die Tafel ist ein gebackenes Bild`, tf.key);
    check(/^Pangolin/.test(tf.font), `${M}: die Ansage steht in Handschrift`, `${tf.font}: ${tf.text}`);
    check(tf.t[0] >= tf.a[0] - 1 && tf.t[2] <= tf.a[2] + 1 && tf.t[1] >= tf.a[1] - 1 && tf.t[3] <= tf.a[3] + 1, `${M}: die Schrift liegt auf der Tafel`, `Tafel ${tf.a} Schrift ${tf.t}`);
    check(tf.shown && tf.a[0] >= 0 && tf.a[2] <= tex.cw, `${M}: die Tafel passt aufs Bild`, `${tf.a}`);
  }

  // 4. Der Laden läuft: Ware steht im Regal (die Preisschilder sitzen im Regalbild), Bild gemacht.
  // Bei wenigen Bildern je Sekunde kommt die erste Lieferung später an.
  await p.waitForFunction(`(${S})?.items.length > 0`, null, { timeout: 30000 }).catch(() => {});
  const run = await p.evaluate(`(() => { const s = ${S}; return { items: s.items.length, shelf: s.shelves.map(x => x.items.length).reduce((a, c) => a + c, 0) }; })()`);
  check(run.items > 0 && run.shelf > 0, `${M}: im Laden steht Ware im Regal`, JSON.stringify(run));
  await p.screenshot({ path: `/tmp/t/${tag}_${M}.png` });
}
console.log('errors', errs);
check(errs.length === 0, 'keine Fehler im Browser', errs.slice(0, 3).join(' | '));
console.log(fails.length ? `FEHLER (${fails.length})` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
