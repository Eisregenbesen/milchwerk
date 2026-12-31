// Tageskarten (seit 0.99.5): Vor der Schicht liegen drei Karten auf dem Tisch, eine kommt mit in den Tag.
// a: Hofladen: vor ihrem Tag keine Karten; am ersten Kartentag „Heute neu: Tageskarten“ und die ruhige Karte liegt bereit; jede Karte lässt
//    sich in der Mitte und nahe am Rand antippen; Drehen behält die Wahl; „Schicht starten“ bringt das Ereignis, das Schild im Fenster und
//    Jackis Satz; Drehen mitten in der Schicht; Kassenbon; am nächsten Morgen neue Karten; Neuladen legt dieselben Karten hin; der ruhige
//    Tag bringt nichts; alles auf dem Tisch passt ins Bild und in die Karten.
// b: Doppelkarten im Supermarkt; Notstrom; Lieferverzug und Stromausfall wirken; ein Spielstand mit dem Ereignis von früher; eine volle
//    Morgentafel im Dorfladen; Meisterprüfung, Tages-Challenge und `?titel` haben keine Karten.
// Die Regeln selbst prüft `tests/karten.ts`. Die Uhr steht auf Dienstag, 22.12.2026, 10 Uhr in Berlin.
//   node tests/karten.mjs <port|land|handy> <de|en|es|ru> [a|b]     Bilder nach /tmp/t (Ka<p|l|h>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { ausreden, nachFeier } from './_feier.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de', teil = 'ab'] = process.argv.slice(2);
const [VW, VH] = { port: [720, 1280], land: [1280, 720], handy: [360, 780] }[fmt];
const tag = `Ka${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin', locale: { de: 'de-DE', en: 'en-US', es: 'es-ES', ru: 'ru-RU' }[L] });
await ctx.addInitScript((at) => {
  const Real = Date;
  const off = at - Real.now();
  class Shifted extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }
  window.Date = Shifted;
}, Date.UTC(2026, 11, 22, 9));
const p = await ctx.newPage();
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

const T = {
  shift: { de: '^Schicht starten$', en: '^Start shift$', es: '^Empezar turno$', ru: '^Начать смену$' }[L],
  weiter: { de: '^Weiter$', en: '^Continue$', es: '^Continuar$', ru: '^Дальше$' }[L],
  next: { de: '^Nächster Tag$', en: '^Next day$', es: '^Día siguiente$', ru: '^Следующий день$' }[L],
  alles: { de: '^Alles zeigen$', en: '^Show all$', es: '^Ver todo$', ru: '^Показать всё$' }[L],
};
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const waitFor = async (fn, ms = 8000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(120); } return v; };
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { if (!o) { check(false, 'nichts zum Antippen da'); return; } const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const texts = (scene, ab = -1e9) => p.evaluate(([sc, ab]) => {
  const out = [];
  const walk = (o, d) => { if (!o.visible) return; const dd = Math.max(d, o.depth ?? 0); if (o.type === 'Text' && o.text && dd >= ab) out.push(o.text); if (o.list) o.list.forEach((c) => walk(c, dd)); };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, -1e9));
  return out;
}, [scene, ab]);
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  const s = window.__game.scene.getScene(sc);
  const hit = (o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re, 'i').test(t.text));
  let found = null;
  const walk = (o, ox, oy) => { if (found) return; if (hit(o)) { found = { x: ox + o.x, y: oy + o.y }; return; } if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);

const ALLE = ['ordnung', 'eil', 'khelfer', 'joghurt', 'gross', 'ereignis', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const BIS5 = ALLE.slice(0, 5);
/** Ein Spielstand. `da`: diese Lektionen sind schon gelernt, ihre Momente schon gesagt. */
const stand = ({ da = ALLE, moments = da, ...o } = {}) => {
  const stufe = 1 + Math.floor((o.stars || 0) / 2);
  const s = { v: 3, mode: 'hof', shops: {}, stadt: 740, know: o.mode ? 15 : stufe, news: o.mode ? 15 : stufe, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true,
    day: 6, stars: 14, seen: stufe, taler: 520, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 900, xp: 40, level: 1, newSorts: [], tillAt: 0, friends: {}, music: 0, sound: 0, lang: L,
    story: { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', ...moments], notes: [], cards: [], handover: 99 }, lern: { da, tag: '', alt: false }, ...o };
  return s;
};
const HOF = { day: 8, stars: 20, seen: 10, taler: 900, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 900, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true };
const offen = () => waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').startOpen), 25000);
const inDenLaden = async () => {
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
  await offen();
  await p.waitForTimeout(400);
};
const spiel = async (s, query = '') => { await laden(p, KEY, s, { url: URL0 + query, ms: 900 }); await inDenLaden(); };
/** Bis zur Seite mit den Karten. Gibt zurück, was auf dem Tisch liegt. */
const zumTisch = async () => {
  for (let k = 0; k < 4 && !(await p.evaluate(() => !!window.__game.scene.getScene('Game').tisch)); k++) { const w = await btn('Game', T.weiter); if (!w) break; await tap(w, 400); }
  // Bis alle Karten ausgeteilt sind
  await waitFor(() => p.evaluate(() => { const s = window.__game.scene.getScene('Game'); return !s.tisch || s.tisch.stand.every((k) => !s.tweens.getTweensOf(s.children.list.find((o) => o.name === `karte_${k.id || 'ruhig'}`)).length); }), 6000);
  return tisch();
};
const tisch = () => p.evaluate(() => window.__game.scene.getScene('Game').tisch?.stand ?? null);
const G = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  return { neu: s.startNew, offen: s.startOpen, event: s.event?.id ?? null, event2: s.event2?.id ?? null, geld: s.ereignisGeld(), schild: s.eventText?.text ?? null, talk: s.talkNow, text: s.talkBubble?.text?.text ?? '', karte: s.stats.karte,
    spaet: s.tripleNext, wagen: s.deliveryIn, aus: Number.isFinite(s.outageAt) ? s.outageAt : null, zeit: s.timeLeft };
});
const nimm = async (id) => { const k = (await tisch()).find((x) => x.id === id); await tap(k, 350); };
const start = async () => { await tap(await btn('Game', T.shift), 250); await waitFor(() => p.evaluate(() => !window.__game.scene.getScene('Game').startOpen), 5000); };
/** Alles auf dem Tisch liegt im Bild, die Texte einer Karte in ihrer Karte, und nichts liegt aufeinander. */
const passt = async (wo) => {
  const r = await p.evaluate(() => {
    const s = window.__game.scene.getScene('Game'), W = window.__game.scale.width, H = window.__game.scale.height, bad = [];
    const box = (o) => { const q = o.getBounds(); return [q.x, q.y, q.right, q.bottom].map(Math.round); };
    const karten = s.tisch.stand;
    for (const k of karten) {
      const [x0, y0, x1, y1] = [k.x - k.w / 2, k.y - k.h / 2, k.x + k.w / 2, k.y + k.h / 2];
      if (x0 < 4 || y0 < 4 || x1 > W - 4 || y1 > H - 4) bad.push(`Karte ${k.id} ragt hinaus: ${[x0, y0, x1, y1].map(Math.round)}`);
      const c = s.children.list.find((o) => o.name === `karte_${k.id || 'ruhig'}`), t = [];
      const walk = (o) => { if (o.type === 'Text') t.push(o); (o.list ?? []).forEach(walk); };
      walk(c);
      for (const o of t) { const [a, u, z, v] = box(o); if (a < x0 + 4 || z > x1 - 4 || u < y0 + 4 || v > y1 - 6) bad.push(`„${o.text}“ ragt aus der Karte ${k.id}: ${[a, u, z, v]} in ${[x0, y0, x1, y1].map(Math.round)}`); if (o.style.fontSize && parseFloat(o.style.fontSize) * o.scale < 13) bad.push(`„${o.text}“ zu klein`); }
      for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const A = box(t[i]), B = box(t[j]); if (Math.min(A[2], B[2]) - Math.max(A[0], B[0]) > 2 && Math.min(A[3], B[3]) - Math.max(A[1], B[1]) > 9) bad.push(`„${t[i].text}“ liegt auf „${t[j].text}“`); }
    }
    // Die Tafel darüber und der Knopf darunter
    const knopf = s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input && o.list.some((t) => t.type === 'Text')), kb = box(knopf);
    const oben = Math.min(...karten.map((k) => k.y - k.h / 2)), unten = Math.max(...karten.map((k) => k.y + k.h / 2));
    if (kb[1] < unten - 2 || kb[3] > H - 6) bad.push(`Knopf ${kb}, Karten bis ${Math.round(unten)}, Bild ${H}`);
    for (const o of s.children.list.filter((o) => o.type === 'Text' && o.depth === 4002 && o.text)) { const q = box(o); if (q[3] > oben - 20 || q[0] < 4 || q[2] > W - 4 || q[1] < 2) bad.push(`Tafel „${o.text.slice(0, 20)}“ ${q}, Karten ab ${Math.round(oben)}`); }
    return bad;
  });
  check(!r.length, `${wo}: alles passt in die Karten und ins Bild`, r.slice(0, 5));
};
const drehen = async (hin) => {
  const quer = hin ? fmt !== 'land' : fmt === 'land';
  await p.setViewportSize(quer ? { width: 1280, height: 720 } : { width: fmt === 'handy' ? 360 : 720, height: fmt === 'handy' ? 780 : 1280 });
  await p.waitForTimeout(700);
};
const bisAbend = async () => {
  await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.talkBubble?.close?.(); s.talkNow = ''; s.talkNext = ''; s.running = true; s.stats.served = 9; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap((x) => x.items)).forEach((i) => { i.sour = false; }); s.timeLeft = 0.05; });
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Shop')), 15000);
  await nachFeier(p);
  await p.waitForTimeout(900);
};
const name = (id) => p.evaluate((id) => window.__karten.name(id), id);
/** Auf dem Schild im Fenster steht der Name ganz oder, wo er sonst zu klein würde, in seiner kurzen Fassung. */
const aufSchild = async (schild, id) => schild.includes(await name(id)) || schild.includes(await p.evaluate((id) => window.__karten.kurz(id), id));
/** Wie breit der blaue Lieferbalken gemalt wird, wenn der Wagen noch so viele Sekunden braucht. */
const balken = (rest) => p.evaluate((rest) => {
  // Seit 0.99.14 hat jeder Balken der Kopfleiste sein eigenes Bild und merkt sich seine Breite, die Lieferung ist der dritte.
  const s = window.__game.scene.getScene('Game'), b = s.balken[2], war = s.deliveryIn;
  s.deliveryIn = rest;
  s.drawHud();
  const breit = b.g === s.hud && b.g.commandBuffer.length ? b.breit : null;
  s.deliveryIn = war;
  return breit;
}, rest);
/**
 * Lieferverzug: Der Balken wächst vom ersten Augenblick an gleichmäßig, bis der Wagen nach 15 Sekunden da ist, auch nach dem Drehen.
 * Er rückt in halben Punkten, damit er nicht für unsichtbare Änderungen neu gemalt wird (wie die Geduldsbalken): Von der geraden Linie zwischen
 * leer und voll weicht er deshalb nie mehr als einen viertel Punkt ab.
 */
const balkenLaeuft = async () => {
  const weg = [];
  for (const rest of [15, 12, 9, 6, 3, 0]) weg.push(await balken(rest));
  const [leer, ganz] = [weg[0], weg[5]];
  check(ganz - leer > 100 && weg.every((x, i) => x !== null && Math.abs(x - (leer + ((ganz - leer) * i) / 5)) <= 0.251), 'Lieferverzug: Der Lieferbalken läuft gleichmäßig über alle 15 Sekunden', weg);
  await p.evaluate(() => { window.__game.scene.getScene('Game').deliveryIn = 7; });
  await drehen(true);
  const da = await waitFor(async () => { const x = await G(); return x.event ? x : null; }, 6000) ?? await G();
  check(da.spaet && da.wagen > 3 && da.wagen <= 7 && Math.abs((await balken(9)) - weg[2]) < 0.5, 'Gedreht mitten im Verzug läuft er da weiter, wo er war', { da, b: await balken(9), weg });
  await drehen(false);
};

await p.goto(URL0);
if (teil.includes('a')) {
  console.log('== Hofladen ==');
  await spiel(stand({ stars: 9, day: 4, da: BIS5.slice(0, 3) }));
  check((await zumTisch()) === null && !(await G()).event, 'Vor ihrem Tag gibt es keine Karten und kein Ereignis', await G());

  // Der erste Kartentag
  await spiel(stand({ stars: 12, day: 6, da: BIS5 }));
  let t = await zumTisch();
  let g = await G();
  const lektion = await p.evaluate(() => window.__lernen.lt(window.__lernen.lektion('ereignis').name));
  check(g.neu.length === 1 && g.neu[0].includes(lektion), 'Heute neu: Tageskarten', g.neu);
  check(!!t && t.length === 3 && t[0].id === '' && t[0].an && !t[1].an && !t[2].an, 'Drei Karten liegen da, die ruhige ist schon gewählt', t);
  check(!!t && t.slice(1).every((k) => k.plus && k.haken.length === 1 && k.namen.length === 1) && !t[0].plus && !t[0].haken.length, 'Jede andere Karte nennt ihren Vorteil und ihren Haken', t);
  check(!g.event && !g.schild && g.geld === 1, 'Vor der Wahl ist noch nichts los', g);
  await passt('Erster Kartentag');
  await shot('1_tisch');
  // Mitte und Ränder
  for (const [i, dx, dy] of [[1, 0, 0], [2, 0.42, 0.44], [0, -0.42, -0.4], [1, 0.4, -0.42], [2, -0.4, 0.3]]) {
    const k = (await tisch())[i];
    await tap({ x: k.x + dx * k.w, y: k.y + dy * k.h }, 260);
    const an = (await tisch()).filter((x) => x.an).map((x) => x.id);
    const s = await sv();
    check(an.length === 1 && an[0] === t[i].id && s.eventId === t[i].id, `Antippen bei ${dx}/${dy} nimmt Karte ${i + 1}`, { an, s: s.eventId });
  }
  await shot('2_gewaehlt');
  await drehen(true); await offen(); await zumTisch();
  const quer = await tisch();
  check(quer?.map((k) => k.id).join() === t.map((k) => k.id).join() && quer?.[2].an, 'Nach dem Drehen liegen dieselben Karten da, die Wahl bleibt', quer);
  await passt('Gedreht');
  await drehen(false); await offen(); await zumTisch();
  const wahl = t[2].id;
  await start();
  g = await waitFor(async () => { const x = await G(); return x.talk && x.text ? x : null; }, 6000) ?? await G();
  const s1 = await sv();
  check(g.event === wahl && !g.event2 && g.karte === wahl && s1.eventId === wahl && s1.eventDay === 6 && g.geld > 1, 'Die gewählte Karte gilt für den Tag', { g, wahl });
  check(!!g.schild && await aufSchild(g.schild, wahl), 'Das Schild im Fenster nennt sie', g.schild);
  check(g.talk === 'ereignis' && g.text.includes(await name(wahl)) && !/\d/.test(g.text), 'Jacki spricht über die erste Karte und wiederholt nicht, was darauf steht', g);
  await waitFor(() => p.evaluate(() => { const s = window.__game.scene.getScene('Game'); return s.eventText?.visible && !s.children.list.some((o) => /^karte_/.test(o.name)); }), 4000);
  check(await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); return s.eventText.visible && !s.children.list.some((o) => /^karte_/.test(o.name)); }), 'Die Karte ist ans Schild geflogen, der Tisch ist leer');
  await shot('3_schild');
  await drehen(true);
  const g2 = await waitFor(async () => { const x = await G(); return x.event ? x : null; }, 6000) ?? await G();
  check(g2.event === wahl && g2.karte === wahl && g2.geld === g.geld && g2.schild === g.schild, 'Drehen mitten in der Schicht ändert nichts daran', { g2, g });
  await drehen(false); await p.waitForTimeout(400);
  await bisAbend();
  // Hochkant liegt Frau Ilses Blase über dem Knopf, der erste Tipp gilt ihr.
  await ausreden(p);
  await tap(await btn('Shop', T.alles), 800);
  const bon = await texts('Shop');
  const zeile = await p.evaluate((id) => window.__karten.zeile(id), wahl);
  check(bon.includes(zeile[0]) && bon.includes(zeile[1]), 'Auf dem Kassenbon steht, was die Karte gebracht hat', { zeile, bon: bon.slice(0, 40) });
  await shot('4_bon');

  // Der nächste Morgen, Neuladen und der ruhige Tag
  const s2 = { ...(await sv()), day: 7, stars: 14, know: 8, news: 8 };
  await spiel(s2);
  const t2 = await zumTisch();
  check(!!t2 && t2[0].an && t2.slice(1).every((k) => !t.slice(1).some((x) => x.id === k.id)), 'Am nächsten Morgen liegen andere Karten da, die ruhige ist gewählt', t2);
  await nimm(t2[1].id);
  const s3 = await sv();
  await spiel(s3);
  const t3 = await zumTisch();
  check(t3?.map((k) => k.id).join() === t2.map((k) => k.id).join() && t3?.[1].an, 'Neuladen legt dieselben Karten hin', t3);
  await nimm('');
  await start();
  g = await G();
  check(!g.event && g.karte === '' && g.geld === 1 && !g.spaet && g.aus === null && (await sv()).eventDay === 7, 'Der ruhige Tag: kein Ereignis, kein Aufschlag', g);
  check(!g.schild || !['hitze', 'markt', 'strom', 'verzug', 'schule'].some((id) => g.schild.includes(id)), 'Kein Ereignis auf dem Schild', g.schild);
  await bisAbend();
  await tap(await btn('Shop', T.alles), 800);
  const kopf = (await p.evaluate(() => window.__karten.zeile('hitze')))[0].split(':')[0];
  check(!(await texts('Shop')).some((x) => x.startsWith(kopf)), 'Nach einem ruhigen Tag steht keine Karte auf dem Bon');
}

if (teil.includes('b')) {
  console.log('== Doppelkarten ==');
  const markt = (o) => stand({ mode: 'markt', stars: 29, seen: 14, day: 16, miles: ['hof-sterne', 'dorf-sterne'], shops: { hof: HOF }, ...o });
  await spiel(markt());
  let t = await zumTisch();
  check(!!t && t[2].id.includes('+') && t[2].namen.length === 2 && t[2].haken.length === 2 && !t[1].id.includes('+'), 'Ab der vorletzten Stufe ist die dritte Karte eine Doppelkarte', t);
  await passt('Doppelkarte');
  await shot('5_doppel');
  await nimm(t[2].id);
  await start();
  await p.waitForTimeout(700);
  let g = await G();
  const [e1, e2] = t[2].id.split('+');
  check(g.event === e1 && g.event2 === e2 && await aufSchild(g.schild, e1) && await aufSchild(g.schild, e2) && g.geld > 1.2, 'Beide Ereignisse gelten, beide stehen auf dem Schild', g);
  await shot('6_doppelschild');

  // Jede Karte wirkt: Der Stand von früher bestimmt, welche daliegt.
  for (const id of ['verzug', 'strom', 'hitze', 'verzug+strom', 'hitze+verzug']) {
    await spiel(markt({ eventDay: 16, eventId: id }));
    t = await zumTisch();
    check(!!t && t.find((k) => k.id === id)?.an, `Ein Spielstand mit „${id}“ von heute: Die Karte liegt da und ist gewählt`, t);
    if (id.includes('+')) await passt(`Zwei lange Haken (${id})`);
    await start();
    g = await G();
    const soll = { verzug: g.spaet && g.wagen > 3 && g.aus === null, strom: !g.spaet && g.aus >= 25, hitze: !g.spaet && g.aus === null && g.geld === 1.25, 'verzug+strom': g.spaet && g.aus >= 25 && g.geld === 1.55, 'hitze+verzug': g.spaet && g.aus === null && g.geld === 1.5 }[id];
    check(soll, `„${id}“ wirkt`, g);
    if (id === 'verzug') await balkenLaeuft();
  }
  await spiel(markt({ eventDay: 16, eventId: 'strom', upgrades: { h_strom: 1 } }));
  t = await zumTisch();
  const ohne = await p.evaluate(() => { const s = window.__save(); const u = s.upgrades; s.upgrades = {}; const x = window.__karten.haken('strom'); s.upgrades = u; return x; });
  check(t.find((k) => k.id === 'strom').haken[0] !== ohne && !!ohne, 'Mit dem Notstrom steht da, dass die Kühlung hält', t);
  await shot('7_notstrom');

  // Dorfladen: Stammkundschaft, Angebot und ein bunter Tag über den Karten
  let voll = false;
  for (const day of [14, 12, 15, 18]) {
    await spiel(stand({ mode: 'dorf', stars: 24, seen: 12, day, miles: ['hof-sterne'], shops: { hof: HOF } }));
    t = await zumTisch();
    if (!t) { check(false, `Dorfladen Tag ${day}: keine Karten`); continue; }
    voll ||= await p.evaluate(() => !!window.__game.scene.getScene('Game').bunt);
    await passt(`Dorfladen, Tag ${day}`);
    if (day === 14) await shot('8_dorf');
  }
  check(voll, 'Dabei war auch ein bunter Tag');

  console.log('== Ohne Karten ==');
  await laden(p, KEY, stand({ stars: 16, day: 9 }), { url: `${URL0}?titel`, ms: 900 });
  await inDenLaden();
  g = await G();
  check((await tisch()) === null && !!g.event && g.offen, 'Mit `?titel` bestimmt es wie früher der Zufall', g);
  await laden(p, KEY, stand({ stars: 20, day: 12, seen: 10, miles: ['hof-sterne'], hubSeen: true }), { url: URL0, ms: 900 });
  const pruef = await p.evaluate(() => { const m = window.__meister, id = m.PRUEFUNGEN[0].id; m.sondertag.startPruefung(id); return id; });
  await inDenLaden();
  const weg = async () => { for (let k = 0; k < 4; k++) { const w = await btn('Game', T.weiter); if (!w) break; await tap(w, 400); } };
  await weg();
  g = await G();
  const erst = g.event;
  check(pruef && (await tisch()) === null && !!g.event, 'In einer Meisterprüfung steht das Ereignis fest', { g, pruef });
  await inDenLaden();
  check((await G()).event === erst, 'Es bleibt dasselbe, auch beim zweiten Versuch', { erst, jetzt: (await G()).event });
  await p.evaluate(() => { const m = window.__meister; m.sondertag.endSondertag(); m.sondertag.startTages(m.tages.tagesPlan(m.today())); });
  await inDenLaden(); await weg();
  g = await G();
  check((await tisch()) === null && (await sv()).eventId === (g.event ?? ''), 'In der Tages-Challenge auch', g);
}
const fehlt = await p.evaluate(() => [...(window.__i18n?.missing || [])]);
check(!fehlt.length, 'Keine fehlenden Übersetzungen', fehlt.slice(0, 5));
check(!errs.length, 'Keine Fehler in der Konsole', errs.slice(0, 3));
console.log(fails.length ? `FEHLER (${fails.length}): ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
