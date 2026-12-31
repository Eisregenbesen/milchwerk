// Einstieg für neue Spieler (seit 0.99.10), im Browser:
// a: Erster Tag ohne Helfer und ohne Karten; unter Jackis Worten steht klein, wie es weitgeht („Du bist dran!“, „Tippen für weiter“), ohne
//    etwas zu verdecken. Drei Sterne: Abends kündigt ein Schild die Belohnung an, am Morgen steht sie auf der Tafel, Jacki erklärt sie, und
//    nur dieser eine Knopf steht im Laden. Ohne Erfolg kommt sie für die gesammelten Sterne. Die Tafel der Erfolge nennt die Belohnungen.
// b: Dorfladen: am ersten Tag weder Helfer noch Karten, am zweiten die Helfer, am dritten auch die Karten. Ein Spielstand, der die Helfer
//    schon hatte, behält alle drei und hört die Erklärung nicht noch einmal. Kein Ereignis aus dem Zufall, solange keine Karten liegen.
// Die Regeln selbst prüfen `tests/lehrplan.ts` und `tests/kundschaft.ts`, die Zoom-Grenze der Karte prüft `tests/zoom.mjs`.
//   node tests/einstieg.mjs <port|land|handy> <de|en|es|ru> [a|b]     Bilder nach /tmp/t (Es<p|l|h>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
import { nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de', teil = 'ab'] = process.argv.slice(2);
const [VW, VH] = { port: [720, 1280], land: [1280, 720], handy: [360, 780] }[fmt];
const tag = `Es${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin', locale: 'de-DE' });
const p = await ctx.newPage();
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL0);

const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const waitFor = async (fn, ms = 8000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(100); } return v; };
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 400) => { if (!o) { check(false, 'nichts zum Antippen da'); return; } const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const lt = (de, ...a) => p.evaluate(([de, a]) => window.__lernen.lt(de, ...a), [de, a]);
const name = (id) => p.evaluate((id) => window.__lernen.lt(window.__lernen.lektion(id).name), id);
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const texts = (scene, ab = -1e9) => p.evaluate(([sc, ab]) => {
  const out = [];
  const walk = (o, d) => { if (!o.visible) return; const dd = Math.max(d, o.depth ?? 0); if (o.type === 'Text' && o.text && dd >= ab) out.push(o.text); if (o.list) o.list.forEach((c) => walk(c, dd)); };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, -1e9));
  return out;
}, [scene, ab]);
/** „Weiter“ und „Schicht starten“ auf der Morgentafel: Knöpfe auf ihrer Tiefe. */
const los = async () => {
  for (let k = 0; k < 6 && await p.evaluate(() => !!window.__game.scene.getScene('Game').startOpen); k++) {
    await tap(await p.evaluate(() => { const c = window.__game.scene.getScene('Game').children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input && o.list.some((t) => t.type === 'Text')); return c ? { x: c.x, y: c.y } : null; }), 350);
  }
};
const G = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Game'), j = s.talkBubble?.open ? s.talkBubble : s.jacki?.open ? s.jacki : null;
  return { tag: window.__save().day, kh: s.kh?.knoepfe.map((k) => k.id) ?? [], karten: !!s.tisch, lektion: s.lektion, talk: s.talkNow, tut: s.tut, hint: j?.hint ?? null, seite: j ? [j.page, j.pages.length] : null, event: s.event?.id ?? null, running: s.running };
});
/** Der Hinweis liegt in der Blase, ist lesbar und verdeckt weder Text noch Punkte noch „Überspringen“. */
const hintPasst = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Game'), j = s.talkBubble?.open ? s.talkBubble : s.jacki, r = (o) => { const q = o.getBounds(); return [q.x, q.y, q.right, q.bottom].map(Math.round); };
  const h = r(j.more), t = r(j.text), b = [j.box.x, j.box.y, j.box.x + j.w, j.box.y + j.h].map(Math.round), u = j.skipText?.visible ? r(j.skipText) : null, punkte = j.pages.length > 1 ? j.box.x + j.figSize + 22 + (j.pages.length - 1) * 16 + 5 : 0;
  const bad = [];
  if (h[0] < b[0] + 8 || h[2] > b[2] - 8 || h[3] > b[3] - 2) bad.push('ragt aus der Blase');
  if (h[1] < t[3] - 4) bad.push('liegt auf dem Text');
  if (u && h[2] > u[0] - 6) bad.push('stößt an „Überspringen“');
  if (h[0] < punkte + 2) bad.push('liegt auf den Punkten');
  if (parseFloat(j.more.style.fontSize) * j.more.scale < 14) bad.push('zu klein');
  return { bad, h, t, b, u, punkte };
});
const spiel = async (s) => {
  await laden(p, KEY, s, { url: URL0, ms: 900 });
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
  await waitFor(() => p.evaluate(() => { const s = window.__game.scene.getScene('Game'); return window.__game.scene.isActive('Game') && (!!s.startOpen || s.tut > 0); }), 25000);
  await p.waitForTimeout(500);
};
const BASIS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift'];
const stand = ({ da = [], moments = da, ...o } = {}) => {
  const stufe = 1 + Math.floor((o.stars || 0) / 2);
  return { v: 3, mode: 'hof', shops: {}, stadt: 740, know: o.mode ? 11 : stufe, news: o.mode ? 11 : stufe, miles: o.mode ? ['hof-sterne'] : [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true,
    day: 2, stars: 3, seen: stufe, taler: 200, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 900, xp: 40, level: 1, newSorts: [], tillAt: 0, friends: {}, music: 0, sound: 0, lang: L,
    story: { prolog: 'gesehen', later: 0, moments: [...BASIS, ...moments], notes: [], cards: [], handover: 99 }, lern: { da, tag: '', alt: false }, ...o };
};
const kein = async (wo) => { const m = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]); check(!m.length, `${wo}: keine fehlenden Texte`, m); };

if (teil.includes('a')) {
  console.log('== Erster Tag ==');
  await spiel(stand({ day: 1, stars: 0, taler: 0, tutDone: false, seen: 0, moments: [], story: { prolog: 'gesehen', later: 0, moments: [], notes: [], cards: [], handover: 0 } }));
  let g = await G();
  check(g.tut === 1 && !g.kh.length && !g.karten && !g.event, 'Ein neuer Spieler: kein Helfer, keine Karten, kein Ereignis', g);
  const du = await p.evaluate(() => window.__game.scene.getScene('Game').jacki.hint);
  let h = await hintPasst();
  check(du.length > 4 && !du.includes('▸') && !h.bad.length, `Wo man selbst etwas tun soll, steht „${du}“`, h);
  await shot('1_dran');
  // Der Tag geht ohne geführten Einstieg zu Ende, mit drei Sternen.
  await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.endTut(); s.startOpen = 0; s.begun = true; s.running = true; });
  g = await G();
  check(!g.kh.length, 'Auch danach steht am ersten Tag kein Helfer im Laden', g);
  await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.stats.served = 9; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap((x) => x.items)).forEach((i) => { i.sour = false; }); s.timeLeft = 0.05; });
  await nachFeier(p);
  // Zuerst erklärt Jacki die Ausbauten („Tippen für weiter“ steht auch hier), so lange warten die Schilder.
  await p.waitForTimeout(700);
  await shot('1_abend');
  // Ihre Blase liegt je nach Höhe des Bildes woanders, deshalb trifft der Tipp das Wort selbst.
  const weiter = () => p.evaluate(() => { for (const c of window.__game.scene.getScene('Shop').children.list) { const t = c.list?.find?.((o) => o.name === 'jacki-weiter'); if (t?.text) { const m = t.getWorldTransformMatrix(); return { x: m.tx + 20, y: m.ty }; } } return null; });
  for (let k = 0; k < 6 && (await texts('Shop', 5000)).length; k++) await tap(await weiter() ?? (fmt === 'land' ? { x: 250, y: 250 } : { x: 360, y: 210 }), 500);
  // Wer weitertippt, solange „Erfolg geschafft“ noch steht (Kauf, Reiter: Der Laden baut sich neu auf), sieht die Belohnung trotzdem.
  const muster = await p.evaluate(() => window.__schmuck.tr('Musterladen'));
  const erfolg = await waitFor(() => p.evaluate((n) => { const c = window.__game.scene.getScene('Shop')?.children.getByName('meldung'); return !!c && c.alpha > 0.9 && c.list.some((o) => o.text === n); }, muster), 15000);
  await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); s.scene.restart(s.stats); });
  check(erfolg, `Zuerst steht dort „${muster}“`);
  const schild = await waitFor(() => p.evaluate(() => { const c = window.__game.scene.getScene('Shop')?.children.getByName('belohnung'); return c && c.alpha > 0.9 ? { t: c.list.filter((o) => o.type === 'Text').map((o) => o.text), bild: c.list.some((o) => o.type === 'Image' && /^kh_uhr/.test(o.texture.key)), k: Math.min(...c.list.filter((o) => o.type === 'Text').map((o) => o.scale)) } : null; }), 25000);
  check(!!schild && schild.t[0] === await lt('Deine Belohnung') && schild.t[1] === await lt('Bald im Laden: {0}', await name('kh-uhr')) && schild.bild && schild.k > 0.6, 'Drei Sterne am ersten Tag: Abends kündigt ein Schild den ersten Helfer an', schild);
  await shot('2_schild');
  let s = await sv();
  check(s.erfolge.includes('sterne3') && s.lern.da.length === 0, 'Da ist er damit noch nicht', s.lern);

  console.log('== Belohnung am Morgen ==');
  await spiel(stand({ day: 3, stars: 5, da: ['ordnung'], erfolge: ['tag1', 'sterne3'] }));
  g = await G();
  let t = await texts('Game', 4000);
  check(g.lektion === 'kh-uhr' && [await lt('Deine Belohnung'), await name('kh-uhr'), await lt('Für drei Sterne an einem Tag')].every((x) => t.includes(x)), 'Auf der Tafel: die Belohnung, ihr Name und wofür es sie gab', t);
  await shot('3_tafel');
  await los();
  await waitFor(async () => (await G()).talk === 'kh-uhr', 5000);
  await p.waitForTimeout(500);
  g = await G();
  check(g.kh.join() === 'uhr' && g.talk === 'kh-uhr' && !g.running, 'Nur dieser eine Knopf steht im Laden, Jacki erklärt ihn, die Uhr steht', g);
  h = await hintPasst();
  check(g.seite[1] > 1 && /▸$/.test(g.hint) && !h.bad.length, `Unten steht „${g.hint}“, frei von allem anderen`, h);
  const finger = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'), t = s.talkBubble.target, k = s.kh.platz('uhr'); return Math.hypot(t.x - k.x, t.y - k.y); });
  check(finger < 4, 'Der Finger zeigt auf den neuen Knopf', String(finger));
  await shot('4_jacki');
  for (let k = 0; k < g.seite[1]; k++) await tap(await p.evaluate(() => window.__game.scene.getScene('Game').talkBubble?.center ?? null), 450);
  g = await G();
  check(!g.talk && g.running, 'So oft getippt, wie es Seiten gibt: Jacki ist fertig, die Uhr läuft', g);
  s = await sv();
  check(s.lern.da.includes('kh-uhr') && !s.lern.da.includes('kh-hanne') && s.story.moments.includes('kh-uhr'), 'Gemerkt ist genau dieser Helfer', s.lern);
  const nach = await p.evaluate(() => { const k = window.__kh, z = { n: { uhr: 1, hanne: 1, regen: 1 }, neu: [], aufgaben: 0, erspielt: 0, benutzt: 0 }; return [k.giveKh(z, window.__lernen.khOffen()), k.giveKh(z, window.__lernen.khOffen())]; });
  check(nach.join() === 'uhr,uhr', 'Nachschub gibt es nur für ihn', nach);
  await kein('Belohnung');

  console.log('== Ohne Erfolg ==');
  await spiel(stand({ day: 6, stars: 8, da: ['ordnung', 'eil', 'joghurt'] }));
  g = await G();
  t = await texts('Game', 4000);
  check(g.lektion === 'kh-uhr' && t.includes(await lt('Für deine gesammelten Sterne')), 'Mit acht Sternen kommt der erste Helfer auch ohne den Erfolg', { g, t });

  console.log('== Tafel der Erfolge ==');
  await p.evaluate(() => { window.__game.scene.getScenes(true).filter((s) => s.scene.key !== 'Cursor').forEach((s) => s.scene.start('Menu')); });
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Menu')), 8000);
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__schmuck.openErfolge(window.__game.scene.getScene('Menu')));
  await p.waitForTimeout(700);
  const reihe = await p.evaluate(() => {
    const s = window.__game.scene.getScene('Menu'), lt = window.__lernen.lt, out = [], T = s.children.list.filter((o) => o.type === 'Text' && o.depth >= 5000);
    for (const id of ['kh-uhr', 'kh-hanne', 'kh-regen']) {
      const soll = lt('Belohnung: {0}', lt(window.__lernen.lektion(id).name)), o = T.find((x) => x.text === soll);
      if (!o) { out.push({ id, soll }); continue; }
      const q = o.getBounds(), links = T.filter((x) => x !== o && Math.abs(x.getBounds().centerY - q.centerY) < 14 && x.getBounds().x < q.x).map((x) => x.getBounds().right);
      out.push({ id, da: true, frei: links.length > 0 && Math.max(...links) < q.x - 4, px: Math.round(parseFloat(o.style.fontSize) * o.scale) });
    }
    return out;
  });
  check(reihe.every((x) => x.da && x.frei && x.px >= 11), 'Dort steht, welcher Erfolg welchen Helfer bringt', reihe);
  await shot('5_erfolge');
  await kein('Erfolge');
}

if (teil.includes('b')) {
  const ALLE = ['ordnung', 'khelfer', 'eil', 'joghurt', 'gross', 'ereignis', 'pfand', 'stamm', 'schnapper', 'noergler', 'kuehl', 'mittag', 'angebot'];
  const HOF = { day: 9, stars: 20, seen: 11, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true };
  console.log('== Dorfladen ==');
  const dorf = (o) => stand({ mode: 'dorf', da: ALLE, shops: { hof: HOF }, eventDay: 0, ...o });
  await spiel(dorf({ day: 1, stars: 0, seen: 0, wishSeen: false }));
  let g = await G();
  let s = await sv();
  check(['kh-uhr', 'kh-hanne', 'kh-regen'].every((x) => s.lern.da.includes(x) && s.story.moments.includes(x)), 'Wer die Helfer schon hatte, behält alle drei und kennt sie', s.lern);
  await shot('6_dorf1');
  await los();
  g = await G();
  check(!g.kh.length && !g.karten && !g.event && !g.talk.startsWith('kh-'), 'Erster Tag in einem neuen Laden: keine Helfer, keine Karten, kein Ereignis', g);
  await spiel(dorf({ day: 2, stars: 2, seen: 2 }));
  g = await G();
  check(g.kh.length === 3 && !g.karten && !g.event, 'Zweiter Tag: die Helfer sind wieder da, Karten noch nicht', g);
  await spiel(dorf({ day: 3, stars: 5, seen: 3 }));
  for (let k = 0; k < 3 && !(await G()).karten; k++) await tap(await p.evaluate(() => { const c = window.__game.scene.getScene('Game').children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input && o.list.some((t) => t.type === 'Text')); return c ? { x: c.x, y: c.y } : null; }), 500);
  g = await G();
  check(g.kh.length === 3 && g.karten, 'Dritter Tag: Jetzt liegen auch die Karten auf dem Tisch', g);
  await p.waitForTimeout(900);
  await shot('7_dorf3');
  await los();
  g = await G();
  check(!g.talk.startsWith('kh-'), 'Jacki erklärt die Helfer nicht noch einmal', g);
  await kein('Dorfladen');
}

check(!errs.length, 'Keine Fehler in der Konsole', errs.slice(0, 3));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
