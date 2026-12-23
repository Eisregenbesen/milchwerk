// Überraschungen im Laden (Idee 3), im Browser:
// 1. Die fünf bunten Tage: Die Tafel vor der Schicht nennt den Tag, was los ist und die gefragte Sorte. Im Fenster stehen
//    Schild mit Bildchen, Regen, Musikpavillon, Marktstände, Girlande mit Ballons oder Sonne mit Sonnenbrille. Ein Teil der
//    Kundschaft hat Schirm, Noten, Korb, Partyhut oder Sonnenbrille dabei. Alles liegt im Bild, auch gedreht.
// 2. Oma Hanne kommt zu Besuch: Karte mit ihrem Bild an der Pinnwand, bedienen bringt Geld, eine Zeile auf dem Bon.
// 3. Frau Ilse (Gastgeberin des Dorfladens) kommt und geht wieder: keine Strafe, kein Herz weg, niemand verpasst.
// 4. Graf Schimmel schleicht verkleidet durchs Fenster, übersteht das Drehen, Antippen erkennt ihn (seit 0.76 ohne Taler,
//    Zeile auf dem Bon).
//    Bemerkt ihn niemand, schleicht er weiter, ohne dass es etwas kostet.
// 5. Nach dem Finale kommt er als Käsemeister: ohne Verkleidung, mit freundlichem Gruß, und bei drei sauren Waren kichert niemand.
// 6. Meisterprüfung ohne Besuch, Tages-Challenge ohne alles, kein bunter Tag an Tagen mit Neuem, mit `?titel` ohne alles.
// 7. Keine fehlenden Übersetzungen, keine Seitenfehler.
//   node tests/ueberraschung.mjs <port|land> <de|en|es|ru>   Bilder nach /tmp/t (U<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
// Die Uhr der Seite steht auf Mitte November (kein Fest, kein Schnee im Fenster). Die Regeln prüft tests/ueberraschung.ts.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { nachFeier, ganzerBon } from './_feier.mjs';
import { mkdirSync } from 'node:fs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `U${fmt[0]}_${L}`;
mkdirSync('/tmp/t', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : (typeof info === 'string' ? info : JSON.stringify(info))); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const S = `window.__game.scene.getScene('Game')`;
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'], notes: [], cards: [], handover: 99 };
const full = [8, 8, 9, 9];
const STOCK = { vollmilch: full, kakao: full, joghurt: full, fettarm: full, erdbeer: full, butter: full, hafer: full };
const shop = (o) => ({ day: 8, stars: 14, seen: 15, taler: 300, upgrades: { regal: 1 }, stock: STOCK, eventDay: 8, eventId: 'markt', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 4, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
// Hofladen, Stufe 8, Dorfladen schon eröffnet (Frau Ilse kann zu Besuch kommen). Das Ereignis des Tags ist der Markttag.
const save = (day) => ({ v: 3, mode: 'hof', shops: { dorf: shop({ day: 3, stars: 2, stock: {} }) }, stadt: 0, know: 8, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, ...shop({ day, eventDay: day }) });
const at = Date.UTC(2026, 10, 15, 11);

const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin', locale: 'de-DE' });
await ctx.addInitScript((t) => {
  const Real = Date;
  const off = t - Real.now();
  class Shifted extends Real {
    constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); }
    static now() { return Real.now() + off; }
  }
  window.Date = Shifted;
}, at);
const p = await ctx.newPage();
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL0);
await p.waitForTimeout(600);

const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const g = (code) => p.evaluate(`(() => { const s = ${S}; ${code} })()`);
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 500) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const ut = (de, ...a) => p.evaluate(([de, a]) => window.__ueberraschung.ut(de, ...a), [de, a]);
const load = async (s, query = '') => {
  await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(URL0 + query);
  await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
  await p.waitForTimeout(1000);
};
/** Alle sichtbaren Texte einer Szene (auch in Containern) ab einer Tiefe. */
const texts = (scene, depth = -1) => p.evaluate(([sc, d]) => {
  const out = [];
  const walk = (o, dd) => { const depth = Math.max(dd, o.depth ?? 0); if (o.type === 'Text' && o.visible && o.text && depth >= d) out.push(o.text); if (o.list) o.list.forEach((c) => walk(c, depth)); };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, -1));
  return out;
}, [scene, depth]);
const has = (list, part) => list.some((x) => x.replace(/\s+/g, ' ').includes(part.replace(/\s+/g, ' ')));
/** Bilder der Szene mit dieser Textur (auch in Containern und als Teilchen-Sender). */
const count = (key, scene = 'Game') => p.evaluate(([sc, key]) => { let n = 0; const walk = (o) => { if (o.texture && o.texture.key === key && o.visible !== false) n++; if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene(sc).children.list.forEach(walk); return n; }, [scene, key]);
/** Ragt eine Schrift aus dem Bild? (Tafeln, die gerade ganz über dem Bild hereinfahren, zählen nicht.) */
const outside = (scene) => p.evaluate((sc) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const out = [];
  const walk = (o) => { if (!o.visible || !o.active) return; if (o.type === 'Text' && o.text && o.alpha > 0.2) { const r = o.getBounds(); if (r.bottom > 0 && (r.x < 0 || r.y < 0 || r.right > W || r.bottom > H)) out.push(`${o.text.slice(0, 40)} ${[r.x, r.y, r.right, r.bottom].map(Math.round)}`); } if (o.list) o.list.forEach(walk); };
  s.children.list.forEach(walk);
  return out;
}, scene);
/** Spieltag starten. Die Texte jeder Seite der Tafel vor der Schicht werden gesammelt, dann weggetippt. */
const startDay = async () => {
  await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game'); });
  await p.waitForFunction(() => window.__game.scene.isActive('Game'), null, { timeout: 15000 });
  await p.waitForTimeout(1100);
  const panel = [];
  for (let k = 0; k < 6; k++) {
    const st = await g(`const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null;`);
    if (!st) break;
    panel.push(...(await texts('Game', 4000)));
    await tap(st, 450);
  }
  await p.waitForTimeout(300);
  return panel;
};
const state = () => g(`return { bunt: s.bunt, want: s.buntWant, who: s.visitWho, at: s.visitAt, vs: s.visitState, graf: s.grafLeft, parts: s.grafParts.length, statsBunt: s.stats.bunt ?? '', besuch: s.stats.besuch ?? '', grafGift: s.stats.graf ?? 0, missed: s.stats.missed, lost: s.stats.lost, earned: s.stats.earned, hearts: s.hearts, chip: s.eventText ? s.eventText.text : '', running: s.running, products: s.products.map(x => x.id) };`);
/** Alle Bestellungen weg, keine neuen (für feste Abläufe). */
const quiet = () => g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 999;`);
const finish = async () => {
  await g(`s.stats.served = Math.max(s.stats.served, 6); s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05;`);
  await nachFeier(p);
  await p.waitForTimeout(1400);
};

// Tage finden: je bunter Tag einer ohne Besuch, dazu Tage mit Oma Hanne, Frau Ilse und Graf Schimmel ohne bunten Tag.
const days = await p.evaluate(() => {
  const U = window.__ueberraschung;
  // Seit 0.99.5: Liegt die Hitzewelle als Karte auf dem Tisch, gibt es weder Regen noch Sonne.
  const hitzeAm = (d) => window.__karten.tisch('hof', d, false).some((k) => k.ereignisse.includes('hitze'));
  const out = {};
  for (let d = 2; d < 400; d++) {
    const pl = U.ueberraschung({ mode: 'hof', day: d, know: 8, hitze: hitzeAm(d), snow: false, sondertag: '', story: true, tut: false, hosts: ['ilse'] });
    if (pl.bunt && !pl.visit && !out[pl.bunt]) out[pl.bunt] = d;
    if (pl.visit && !pl.bunt && !out[`v_${pl.visit.who}`]) out[`v_${pl.visit.who}`] = d;
    if (pl.visit && pl.bunt && !out.beides) out.beides = d;
  }
  return out;
});
console.log('Tage:', JSON.stringify(days));
const BUNT = await p.evaluate(() => window.__ueberraschung.BUNT_TAGE.map((t) => ({ id: t.id, name: t.name, desc: t.desc, look: t.look })));
// Was im Fenster zu jedem bunten Tag zu sehen ist
const WINDOW = { regen: ['bunt_drop'], konzert: ['bunt_buehne'], ernte: ['bunt_stand_a', 'bunt_stand_b'], geburtstag: ['bunt_wimpel', 'bunt_ballon'], sonne: ['bunt_sonnenbrille', 'bunt_falter'] };

// ---------- 1. Die fünf bunten Tage ----------
for (const t of BUNT) {
  console.log(`== ${t.name} (Tag ${days[t.id]}) ==`);
  await load(save(days[t.id]));
  const panel = await startDay();
  const s = await state();
  const name = await ut(t.name);
  check(s.bunt === t.id && s.statsBunt === t.id, `${t.id}: der Tag ist bunt`, s.bunt);
  check(has(panel, name) && has(panel, (await ut(t.desc)).split('\n')[0]), `${t.id}: Die Tafel vor der Schicht nennt den Tag und was er bringt`, panel.slice(0, 6));
  const wantName = s.want ? await p.evaluate((id) => { const pr = window.__game.scene.getScene('Game').products.find((x) => x.id === id); return pr ? window.__ueberraschung.tr(pr.name) : ''; }, s.want) : '';
  check(!!s.want && s.products.includes(s.want) && has(panel, await ut('Gefragt ist heute vor allem: {0}', wantName)), `${t.id}: gefragte Sorte aus dem Laden (${s.want}) steht auf der Tafel`, { want: s.want, panel: panel.slice(0, 6) });
  check(s.chip.includes(name) && (await count(`bunt_icon_${t.id}`)) === 1, `${t.id}: Schild im Fenster mit Name und Bildchen`, s.chip);
  for (const key of WINDOW[t.id]) check((await count(key)) >= 1, `${t.id}: im Fenster ist ${key} zu sehen`, await count(key));
  // Kundschaft mit Schirm, Noten, Korb, Partyhut oder Sonnenbrille
  const acc = await g(`
    const found = []; let n = 0;
    const want = '${t.id}' === 'geburtstag' ? 'normal' : '';
    for (let k = 0; k < 40 && !found.length; k++) {
      s.orders.forEach(o => { if (o) s.closeOrder(o, 0); });
      s.orderIn = 999;
      s.spawnOrder('normal');
      const o = s.orders.find(x => x); if (!o) continue; n++;
      if (o.acc && (!want || o.kind === want)) found.push({ kind: o.kind, acc: o.acc, img: o.box.list.some(c => c.texture && c.texture.key === 'bunt_acc_' + o.acc), title: o.title, pay: o.pay });
    }
    return { found, n };`);
  const f = acc.found[0];
  check(!!f && f.acc === t.look && f.img, `${t.id}: Kundschaft mit ${t.look} an der Karte`, acc);
  if (t.id === 'geburtstag' && f) check(f.title === (await ut('Geburtstagsgast')), 'Geburtstag: Gast mit Partyhut heißt „Geburtstagsgast“', f);
  await p.waitForTimeout(700);
  check((await outside('Game')).length === 0, `${t.id}: alles im Bild`, await outside('Game'));
  await shot(`1_${t.id}`);
  if (t.id === 'konzert') {
    // Drehen: Der bunte Tag bleibt, Bilder und Schild kommen wieder.
    await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1700);
    const r = await state();
    check(r.bunt === 'konzert' && r.chip.includes(name) && (await count('bunt_buehne')) >= 1 && (await count('bunt_icon_konzert')) === 1, 'Gedreht: Platzkonzert bleibt, Pavillon und Schild sind wieder da', r);
    const kept = await g(`return s.orders.filter(o => o && o.acc).map(o => ({ acc: o.acc, img: o.box.list.some(c => c.texture && c.texture.key === 'bunt_acc_' + o.acc) }));`);
    check(kept.length >= 1 && kept.every((k) => k.img), 'Gedreht: Die Kundschaft hat ihre Noten noch', kept);
    check((await outside('Game')).length === 0, 'Gedreht: alles im Bild', await outside('Game'));
    await shot('1_konzert_gedreht');
    await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1500);
  }
}

// ---------- 2. Oma Hanne ----------
console.log(`== Oma Hanne (Tag ${days.v_hanne}) ==`);
await load(save(days.v_hanne));
await startDay();
let s0 = await state();
check(s0.who === 'hanne' && s0.bunt === '' && s0.vs === 0 && s0.at > 0 && s0.at < 90, 'Oma Hanne hat sich für heute angekündigt', s0);
await quiet();
await g(`s.visitAt = 0;`);
await p.waitForTimeout(500);
let o = await g(`const o = s.orders.find(x => x && x.kind === 'besuch'); return o ? { who: o.who, title: o.title, pay: o.pay, ready: o.ready, fig: o.box.list.some(c => c.who === 'hanne'), x: o.box.x, y: o.box.y, needs: o.needs.map(n => n.product.id + '×' + n.n) } : null;`);
let tx = await texts('Game');
check(!!o && o.who === 'hanne' && o.fig && o.title === (await ut('Oma Hanne')), 'Karte „Oma Hanne“ mit ihrem Bild an der Pinnwand', o);
check(has(tx, await ut('Oma Hanne kauft ein!')), 'Unter der Karte: „Oma Hanne kauft ein!“', tx.filter((x) => x.length > 8).slice(0, 8));
check(!!o && o.needs[0].startsWith('vollmilch×2'), 'Oma Hanne kauft die Milch des Ladens', o && o.needs);
await shot('2_hanne');
await p.waitForTimeout(400);
o = await g(`const o = s.orders.find(x => x && x.kind === 'besuch'); return o ? { ready: o.ready, x: o.box.x, y: o.box.y, pay: o.pay } : null;`);
check(!!o && o.ready, 'Die Ware für Oma Hanne steht im Regal', o);
let before = await state();
if (o) await tap(o, 500);
let after = await state();
tx = await texts('Game');
check(after.besuch === 'hanne' && after.vs === 2 && after.earned - before.earned >= o.pay, 'Antippen bedient Oma Hanne: Geld dazu', { before: before.earned, after: after.earned, pay: o && o.pay });
check(has(tx, await ut('Oma Hanne: Danke, Kindchen!')), 'Oma Hanne bedankt sich', tx.filter((x) => x.length > 8).slice(0, 8));
check(after.missed === before.missed && after.hearts >= before.hearts, 'Nichts verpasst, kein Herz weg');
await finish();
tx = await ganzerBon(p);
check(has(tx, await ut('Besuch bedient')) && has(tx, await ut('Oma Hanne')), 'Bon: „Besuch bedient: Oma Hanne“', tx.slice(0, 30));
check((await outside('Shop')).length === 0, 'Bon: alles im Bild', await outside('Shop'));
await shot('2_hanne_bon');

// ---------- 3. Frau Ilse kommt und geht ----------
console.log(`== Frau Ilse (Tag ${days.v_ilse}) ==`);
await load(save(days.v_ilse));
await startDay();
s0 = await state();
check(s0.who === 'ilse', 'Frau Ilse aus dem Dorfladen hat sich angekündigt', s0.who);
await quiet();
await g(`s.visitAt = 0;`);
await p.waitForTimeout(500);
o = await g(`const o = s.orders.find(x => x && x.kind === 'besuch'); return o ? { who: o.who, title: o.title } : null;`);
tx = await texts('Game');
const dorfName = await p.evaluate(() => window.__ueberraschung.tr('Dorfladen'));
check(!!o && o.who === 'ilse' && o.title === (await ut('Frau Ilse')), 'Karte „Frau Ilse“ an der Pinnwand', o);
check(has(tx, await ut('Besuch aus dem {0}!', dorfName)), 'Unter der Karte: Besuch aus dem Dorfladen', tx.filter((x) => x.length > 8).slice(0, 8));
await shot('3_ilse');
before = await state();
await g(`const o = s.orders.find(x => x && x.kind === 'besuch'); o.patience = 0.05;`);
await p.waitForTimeout(500);
after = await state();
tx = await texts('Game');
check(after.vs === 3 && !(await g(`return s.orders.some(x => x && x.kind === 'besuch');`)), 'Ohne Bedienen geht Frau Ilse wieder', after.vs);
check(has(tx, await ut('{0} muss weiter. Bis bald!', await ut('Frau Ilse'))), '„Frau Ilse muss weiter. Bis bald!“', tx.filter((x) => x.length > 8).slice(0, 8));
check(after.missed === before.missed && after.lost === before.lost && after.hearts === before.hearts && after.earned === before.earned, 'Gehen kostet nichts: kein Herz, keine Strafe, niemand verpasst', { before, after });

// ---------- 4. Graf Schimmel verkleidet ----------
console.log(`== Graf Schimmel (Tag ${days.v_graf}) ==`);
await load(save(days.v_graf));
await startDay();
s0 = await state();
check(s0.who === 'graf', 'Graf Schimmel hat sich (heimlich) angekündigt', s0.who);
await g(`s.visitAt = 0;`);
await p.waitForTimeout(1000);
await g(`s.grafLeft = 60;`);
let gr = await state();
tx = await texts('Game');
check(gr.vs === 1 && gr.parts === 3, 'Der Graf schleicht durchs Fenster: Figur, Verkleidung, saurer Joghurt', gr);
check(has(tx, await ut('Wer schleicht denn da? Tipp ihn an!')), 'Hinweis: „Wer schleicht denn da? Tipp ihn an!“', tx.filter((x) => x.length > 8).slice(0, 8));
check((await g(`return s.children.list.filter(o => o.name === 'graf_verkleidet' && o.visible).length;`)) === 3, 'Drei Teile im Fenster');
await shot('4_graf');
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1700);
gr = await state();
check(gr.vs === 1 && gr.parts === 3 && gr.graf > 0 && (await g(`return s.children.list.filter(o => o.name === 'graf_verkleidet' && o.visible).length;`)) === 3, 'Gedreht: Der Graf schleicht weiter durchs Fenster', gr);
await shot('4_graf_gedreht');
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1700);
before = await state();
const fig = await g(`const f = s.grafParts[0]; return f ? { x: f.x, y: f.y - f.displayHeight * 0.22 } : null;`);
check(!!fig, 'Der Graf ist da, man kann ihn antippen');
if (fig) await tap(fig, 600);
after = await state();
tx = await texts('Game');
const gift = after.earned - before.earned;
check(after.vs === 2 && after.grafGift === 1 && gift === 0, 'Antippen erkennt den Graf, ohne Taler (seit 0.76)', { vs: after.vs, gift, stat: after.grafGift });
check(has(tx, await ut('Erwischt! Graf Schimmel ärgert sich.')), '„Erwischt! Graf Schimmel ärgert sich.“', tx.filter((x) => x.length > 8).slice(0, 8));
await shot('4_graf_erwischt');
await p.waitForTimeout(1800);
check((await g(`return s.children.list.filter(o => o.name === 'graf_verkleidet' && o.active).length;`)) === 0, 'Danach ist der Graf wieder weg');
// Ein zweites Mal: Diesmal bemerkt ihn niemand.
await g(`s.visitState = 0; s.visitAt = 0;`);
await p.waitForTimeout(900);
before = await state();
await g(`s.grafLeft = 0.05;`);
await p.waitForTimeout(500);
after = await state();
tx = await texts('Game');
check(after.vs === 3 && has(tx, await ut('Graf Schimmel ist weitergeschlichen.')), 'Unbemerkt schleicht der Graf weiter', after.vs);
check(after.missed === before.missed && after.lost === before.lost && after.hearts === before.hearts && after.earned === before.earned, 'Unbemerkt kostet er nichts', { before, after });
await finish();
tx = await ganzerBon(p);
check(has(tx, await ut('Graf Schimmel erkannt')) && has(tx, '✓'), 'Bon: „Graf Schimmel erkannt ✓“', tx.slice(0, 30));
check((await outside('Shop')).length === 0, 'Bon: alles im Bild', await outside('Shop'));
await shot('4_graf_bon');

// ---------- 5. Nach dem Finale: Der Graf kommt als Käsemeister (Idee 7 aus der Durchsicht nach 0.99.5) ----------
console.log(`== Käsemeister (Tag ${days.v_graf}) ==`);
await load({ ...save(days.v_graf), story: { ...STORY, moments: [...STORY.moments, 'finale'] } });
await startDay();
await quiet();
/** Graf-Figuren im Fenster, dazu Verkleidung und saurer Joghurt. */
const grafen = () => g(`return { figuren: s.children.list.filter(o => o.who === 'graf' && o.active).map(o => o.mood), verkleidet: s.children.list.filter(o => o.name === 'graf_verkleidet').length };`);
// Drei saure Waren: Niemand kichert mehr, aber Jacki erschrickt deutlich.
const sauer = () => g(`
  s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.grafDone = false; s.headHop = false; s.deliveryIn = 999;
  const laut = []; const react = s.react; s.react = (...a) => { laut.push(a); react.apply(s, a); };
  s.shelves.flatMap(sh => sh.items).slice(0, 3).forEach(i => s.makeSour(i)); delete s.react;
  const r = { sauer: s.sourNow(), laut: laut.length, hop: laut.some(a => a[0] === 'erschrickt' && a[1] > 2000 && a[2]), mood: s.head.mood, graf: s.children.list.some(o => o.who === 'graf') };
  s.shelves.flatMap(sh => sh.items).forEach(i => { i.sour = false; }); return r;`);
let sa = await sauer();
check(sa.sauer === 3 && sa.hop && sa.mood === 'erschrickt' && !sa.graf, 'Drei saure Waren: Jacki erschrickt, der Graf lugt und kichert nicht mehr', sa);
await g(`s.visitAt = 0;`);
await p.waitForFunction(() => { const s = window.__game.scene.getScene('Game'); return s.visitState === 1 && s.grafParts.length === 1 && s.grafParts[0].y < 9999; }, null, { timeout: 10000, polling: 50 });
await g(`s.grafLeft = 60; s.timeLeft = Math.max(s.timeLeft, 60);`);
tx = await texts('Game');
check(has(tx, await ut('Der Käsemeister ist da! Tipp ihn an!')) && !has(tx, await ut('Wer schleicht denn da? Tipp ihn an!')), 'Der Käsemeister meldet sich an', tx.filter((x) => x.length > 8).slice(0, 8));
await p.waitForTimeout(900);
const klein = () => g(`return s.children.list.filter(o => o.type === 'Text' && o.depth === 3000 && o.scaleX < 0.8).map(o => o.text + ' ' + o.scaleX.toFixed(2));`);
check((await klein()).length === 0, 'Sein Satz bleibt gut lesbar', await klein());
let gf = await grafen();
check(gf.figuren.join() === 'kaese' && gf.verkleidet === 0, 'Er steht mit Kochmütze am Fenster, ohne Verkleidung und sauren Joghurt', gf);
check((await outside('Game')).length === 0, 'Käsemeister: alles im Bild', await outside('Game'));
await shot('5_kaesemeister');
check((await g(`return s.grafDone;`)) === true && (await g(`s.grafDone = false; s.visitState = 0; s.grafParts.forEach(o => o.destroy()); s.grafParts = []; s.visitArrive(); return s.grafDone;`)) === false, 'Sein Besuch schaltet das Warnzeichen nicht ab');
await g(`s.grafLeft = 60;`);
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1700);
gr = await state(); gf = await grafen();
check(gr.vs === 1 && gr.graf > 0 && gr.parts === 1 && gf.figuren.join() === 'kaese' && gf.verkleidet === 0, 'Gedreht: Der Käsemeister steht noch da', { gr, gf });
await shot('5_kaesemeister_gedreht');
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1700);
before = await state();
// Angetippt am Rand, nicht in der Mitte
const km = await g(`const f = s.grafParts[0]; return { x: f.x - f.displayWidth * 0.3, y: f.y + f.displayHeight * 0.1 };`);
await tap(km, 400);
after = await state(); tx = await texts('Game');
check(after.vs === 2 && after.earned === before.earned && after.hearts === before.hearts, 'Antippen bringt keine Taler', { before, after });
check(has(tx, await ut('Guten Tag! Mein Käse stinkt heute prächtig!')) && !has(tx, await ut('Erwischt! Graf Schimmel ärgert sich.')), 'Er grüßt freundlich', tx.filter((x) => x.length > 8).slice(0, 8));
check((await grafen()).figuren.join() === 'kaese' && (await klein()).length === 0, 'Er ärgert sich nicht, sein Gruß ist gut lesbar', await klein());
await shot('5_kaesemeister_gruss');
await p.waitForFunction(() => !window.__game.scene.getScene('Game').children.list.some((o) => o.who === 'graf' && o.active), null, { timeout: 8000 });
// Wer gleich tippt, sieht nur den Gruß: Die Ansage steht an derselben Stelle und muss vorher weg.
await g(`s.visitState = 0; s.visitAt = 0;`);
await p.waitForFunction(() => Math.abs(window.__game.scene.getScene('Game').grafParts[0]?.angle ?? 0) > 0.2, null, { timeout: 5000, polling: 30 });
const vorTipp = await texts('Game');
await tap(await g(`const f = s.grafParts[0]; return { x: f.x, y: f.y };`), 100);
tx = await texts('Game');
check(has(vorTipp, await ut('Der Käsemeister ist da! Tipp ihn an!')) && has(tx, await ut('Guten Tag! Mein Käse stinkt heute prächtig!')) && !has(tx, await ut('Der Käsemeister ist da! Tipp ihn an!')), 'Gleich angetippt: Ansage und Gruß stehen nicht übereinander', tx.filter((x) => x.length > 8).slice(0, 8));
await shot('5_kaesemeister_gleich');
await p.waitForFunction(() => !window.__game.scene.getScene('Game').children.list.some((o) => o.who === 'graf' && o.active), null, { timeout: 8000 });
// Beim nächsten Mal tippt ihn niemand an.
await g(`s.visitState = 0; s.visitAt = 0;`);
await p.waitForFunction(() => window.__game.scene.getScene('Game').visitState === 1, null, { timeout: 5000, polling: 30 });
await g(`s.grafLeft = 0.05;`);
await p.waitForFunction(() => window.__game.scene.getScene('Game').visitState === 3, null, { timeout: 5000, polling: 30 });
tx = await texts('Game');
check(has(tx, await ut('{0} muss weiter. Bis bald!', await ut('Graf Schimmel'))) && !has(tx, await ut('Graf Schimmel ist weitergeschlichen.')), 'Ohne Antippen verabschiedet er sich', tx.filter((x) => x.length > 8).slice(0, 8));
await finish();
tx = await ganzerBon(p);
check(has(tx, await ut('Besuch vom Käsemeister')) && !has(tx, await ut('Graf Schimmel erkannt')), 'Bon: „Besuch vom Käsemeister ✓“', tx.slice(0, 30));
check((await outside('Shop')).length === 0, 'Bon: alles im Bild', await outside('Shop'));
await shot('5_kaesemeister_bon');

// ---------- 6. Meisterprüfung, Tages-Challenge, ?titel ----------
console.log('== Sondertage und ?titel ==');
await load(save(days.beides));
await p.evaluate(() => window.__meister.sondertag.startPruefung('frisch'));
await startDay();
let sd = await state();
// In der Prüfung liegen keine Karten auf dem Tisch, dort steht das Ereignis fest.
const planned = await p.evaluate((d) => window.__ueberraschung.ueberraschung({ mode: 'hof', day: d, know: 8, hitze: window.__game.scene.getScene('Game').has('hitze'), snow: false, sondertag: '', story: true, tut: false, hosts: ['ilse'] }), days.beides);
check(sd.who === '' && sd.bunt === planned.bunt && !!sd.bunt, 'Meisterprüfung: bunter Tag ja, Besuch nein', { sd: [sd.bunt, sd.who], planned });
await p.evaluate(() => window.__meister.sondertag.endSondertag());
await load(save(days.beides));
await p.evaluate(() => { const T = window.__meister.tages; window.__meister.sondertag.startTages(T.tagesPlan(T.dateKey(new Date()))); });
await startDay();
sd = await state();
const chal = await g(`return s.chalDate;`);
check(!!chal && sd.bunt === '' && sd.who === '' && (await count('bunt_icon_' + planned.bunt)) === 0, 'Tages-Challenge: kein bunter Tag, kein Besuch (für alle gleich)', { chal, sd: [sd.bunt, sd.who] });
await p.evaluate(() => window.__meister.sondertag.endSondertag());
// Neue Stufe (Neues auf der Tafel): kein bunter Tag
await load({ ...save(days.beides), news: 7, seen: 7 });
await startDay();
sd = await state();
check(sd.bunt === '' && sd.who === planned.visit.who, 'Tag mit Neuem auf der Tafel: kein bunter Tag, Besuch wie geplant', [sd.bunt, sd.who]);
await load(save(days.beides), '?titel');
await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Cursor') g.scene.stop(s); }); g.scene.start('Game'); });
await p.waitForTimeout(1500);
sd = await state();
check(sd.bunt === '' && sd.who === '' && (await count('bunt_icon_' + planned.bunt)) === 0, 'Mit ?titel: keine Überraschungen (ältere Prüfläufe bleiben, wie sie waren)', [sd.bunt, sd.who]);

// ---------- 7. Übersetzungen und Fehler ----------
const missing = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(missing.length === 0, 'Keine fehlenden Übersetzungen', missing.slice(0, 10));
check(errs.length === 0, 'Keine Seitenfehler', errs.slice(0, 5));
await b.close();
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
