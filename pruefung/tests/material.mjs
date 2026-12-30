// Schilder, Knöpfe und Schrift aus Material (0.87): die Handschrift Pangolin (Latein und Kyrillisch), die selbst gezeichneten
// Symbole ★ ♥ ✓ in einer eigenen kleinen Schrift, Knöpfe aus Holz, Blätter aus Pappe mit Klebestreifen, runde Knöpfe aus Messing und blauem Lack.
//   node tests/material.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Mt<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `Mt${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
await p.goto(URL0);
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const M = `window.__game.scene.getScene('Map')`;
const KEY = 'milchwerk-save-v2';
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, lastAt: Date.now(), music: 0, sound: 0, lang: L, story: { prolog: 'gesehen', moments: [], notes: [], cards: [], handover: 99 }, ...shop({}), ...o });
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
const city = { goals: goals(0), shipped: ['hof'], rankMin: 0, feste: [], built: { kuhweide: 1, schreinerei: 1, bauernhaus: 3 }, lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'bauernhaus'] };
const seed = (s) => laden(p, KEY, s);
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(900); };

await seed(v3({ city }));
await mapReady();
await p.evaluate(`(() => { const s = ${M}; if (s.card) s.closeCard(false); })()`);
await p.waitForTimeout(300);

// 1. Die Schriften sind alle geladen (kein Warten auf die Schrift des Geräts, nichts fällt zurück).
const faces = await p.evaluate(() => [...document.fonts].map((f) => ({ fam: f.family.replace(/"/g, ''), w: String(f.weight), st: f.status })));
const fam = (n) => faces.filter((f) => f.fam === n);
check(fam('Nunito').length >= 3 && fam('Nunito').every((f) => f.st === 'loaded'), 'Nunito ist geladen', JSON.stringify(fam('Nunito').map((f) => f.w + ':' + f.st)));
check(fam('Pangolin').length === 2 && fam('Pangolin').every((f) => f.st === 'loaded'), 'Pangolin (Latein und Kyrillisch) ist geladen', JSON.stringify(fam('Pangolin').map((f) => f.st)));
check(fam('Milchwerk Symbole').length === 1 && fam('Milchwerk Symbole')[0].st === 'loaded', 'die Symbolschrift ist geladen', JSON.stringify(fam('Milchwerk Symbole')));
const hand = await p.evaluate(() => ({ kyr: document.fonts.check('20px Pangolin', 'Привет'), lat: document.fonts.check('20px Pangolin', 'Hofladen äöüß'), sym: document.fonts.check('20px "Milchwerk Symbole"', '★♥✓') }));
check(hand.kyr && hand.lat && hand.sym, 'Pangolin deckt Latein und Kyrillisch ab, die Symbole gibt es', JSON.stringify(hand));

// 2. Die Symbole kommen aus der eigenen Schrift: gleich breit wie dort gemessen, nicht wie in der Schrift des Geräts.
const sym = await p.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d');
  const w = (f, t) => { c.font = f; return c.measureText(t).width; };
  return { own: w('100px "Milchwerk Symbole"', '★'), fb: w('100px "Trebuchet MS", sans-serif', '★'), withNunito: w('100px Nunito, "Milchwerk Symbole", sans-serif', '★'), heart: w('100px "Milchwerk Symbole"', '♥'), tick: w('100px "Milchwerk Symbole"', '✓') };
});
check(sym.own > 40 && sym.own < 120 && Math.abs(sym.withNunito - sym.own) < 0.5, 'Nunito greift für ★ auf die Symbolschrift zurück', JSON.stringify(sym));
check(sym.heart > 40 && sym.tick > 30, '♥ und ✓ haben Breite', `${sym.heart} ${sym.tick}`);

// 3. Namen und Überschriften stehen in Handschrift.
const scan = () => p.evaluate(`(() => {
  const s = ${M}; const out = { hand: 0, handTexts: [], knopf: 0, knopfBad: 0, tafel: 0, streifen: 0, knoepfe: 0, schild: 0, rund: 0, lack: [], text: 0, star: 0, starOk: 0 };
  const walk = (o) => {
    if (!o) return;
    if (o.type === 'Text') { out.text++; const f = o.style && o.style.fontFamily || ''; if (/^Pangolin/.test(f)) { out.hand++; if (out.handTexts.length < 8) out.handTexts.push(o.text); } if (/[★♥✓]/.test(o.text)) { out.star++; if (/Milchwerk Symbole/.test(f)) out.starOk++; } }
    if (o.type === 'NineSlice' && o.texture) { const k = o.texture.key; if (/^knopf_/.test(k)) out.knopf++; if (/^tafel_/.test(k)) out.tafel++; }
    if (o.type === 'Image' && o.texture) { const k = o.texture.key; if (/^streifen_/.test(k)) out.streifen++; if (/^schild_/.test(k)) out.schild++; if (/^rund_/.test(k)) out.rund++; const m = /^stadt_feld_(\\d+)_(\\d+)_([a-z]+)_(\\d+)$/.exec(k); if (m && m[1] === m[2] && +m[4] === m[1] / 2) out.lack.push(m[3] + m[1]); }
    if (o.type === 'Container' && o.list && o.list[0] && o.list[0].type === 'NineSlice' && o.list[1] && o.list[1].type === 'Text') out.knoepfe++;
    if (o.list) o.list.forEach(walk);
  };
  s.children.list.forEach(walk);
  return out;
})()`);
let sc = await scan();
check(sc.hand >= 3, 'auf der Karte stehen Namen in Handschrift', JSON.stringify(sc.handTexts));
check(sc.schild >= 2, 'die Namensschilder sind gebackene Bilder (Holz, Papier, Etikett)', `${sc.schild}`);
// Seit 0.99.43 sind Bauen, Auftragsbrett, Zoom und Übersicht blau lackiert (`stadtKapsel` in `art/stadtBedienung.ts`), der Zettel „Heute“ bleibt Messing mit Holz.
check(sc.rund === 1, 'der runde Knopf „Heute“ auf der Karte ist Messing mit Holz', `${sc.rund}`);
check(sc.lack.length >= 5 && sc.lack.every((x) => /^blau/.test(x)), 'die übrigen runden Knöpfe der Karte sind blau lackiert', JSON.stringify(sc.lack));
await shot('1_karte');

// 4. Ein Markt-Blatt: Papier auf Pappe, zwei Klebestreifen, Knöpfe aus Holz mit Schrift.
await p.evaluate(`${M}.openCard('hof', false)`);
await p.waitForTimeout(700);
sc = await scan();
check(sc.tafel === 1, 'das Blatt ist Papier auf Pappe', `${sc.tafel}`);
check(sc.streifen >= 2, 'oben kleben zwei Streifen', `${sc.streifen}`);
check(sc.knoepfe >= 2 && sc.knopf >= 2, 'die Knöpfe sind Holz: Bild und Schrift', `${sc.knoepfe} Knöpfe, ${sc.knopf} Hölzer`);
const cardHand = await p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text' && /^Pangolin/.test(o.style.fontFamily || '')) out.push(o.text); if (o.list) o.list.forEach(walk); }; (${M}.card ? ${M}.card.parts : []).forEach(walk); return out; })()`);
check(cardHand.length >= 1, 'der Name des Markts auf dem Blatt ist Handschrift', JSON.stringify(cardHand));
const sheetBox = await p.evaluate(`(() => { const c = ${M}.card.parts.find((o) => o.type === 'Container'); const b = c.getBounds(); return { x: c.x, y: c.y, w: b.width, h: b.height, W: window.__game.scale.width, H: window.__game.scale.height }; })()`);
check(sheetBox.x >= 0 && sheetBox.x + 100 <= sheetBox.W, 'das Blatt sitzt im Bild', JSON.stringify(sheetBox));
sc = await scan();
check(sc.star === 0 || sc.starOk === sc.star, 'Texte mit ★ ♥ ✓ nennen die Symbolschrift', `${sc.starOk} von ${sc.star}`);
await shot('2_blatt');
await p.evaluate(`${M}.closeCard(false)`);

// 5. Die Texte aller Knöpfe passen in den Knopf (die Schrift wird nur etwas kleiner).
await p.evaluate(`${M}.openCard('hof', false)`);
await p.waitForTimeout(500);
const fitBad = await p.evaluate(`(() => { const out = []; const walk = (o, ox, oy) => { if (o.type === 'Container' && o.list && o.list[0] && o.list[0].type === 'NineSlice' && o.list[1] && o.list[1].type === 'Text') { const t = o.list[1]; const bw = o.list[0].width * o.list[0].scaleX; if (t.displayWidth > bw - 10) out.push(t.text + ' ' + Math.round(t.displayWidth) + '>' + Math.round(bw)); } if (o.list) o.list.forEach((c) => walk(c)); }; (${M}.card ? ${M}.card.parts : []).forEach((o) => walk(o)); return out; })()`);
check(fitBad.length === 0, 'die Schrift passt in jeden Knopf', JSON.stringify(fitBad));
await p.evaluate(`${M}.closeCard(false)`);

// 6. Der Texturspeicher bleibt unter der Grenze (Karte, Schilder, Knöpfe, Schrift zusammen).
const mem = await p.evaluate(() => { let n = 0; let c = 0; for (const k of window.__game.textures.getTextureKeys()) { const t = window.__game.textures.get(k); const img = t.getSourceImage && t.getSourceImage(); if (img && img.width) { n += img.width * img.height * 4; c++; } } return { mb: n / 1048576, c }; });
check(mem.mb < 147.2, 'der Texturspeicher bleibt unter der Grenze (147,2 MB)', `${mem.mb.toFixed(1)} MB in ${mem.c} Bildern`);

check(errs.length === 0, 'Keine Fehler', errs.slice(0, 3).join(' | '));
console.log(fails.length ? `FEHLER: ${fails.length}\n${fails.join('\n')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
