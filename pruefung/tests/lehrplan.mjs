// Neues kommt einzeln (seit 0.99.4): höchstens eine neue Sache je Morgen, eine Erklärung je Abend, ein ruhiges Titelbild am Anfang.
// a: Titelbild auf einem neuen Gerät, nach dem ersten Tag, am dritten Tag, ab der halben Strecke; ein Spielstand von vor 0.99.4 sieht alles.
//    Morgentafel mit nur einer Neuigkeit, obwohl mehrere warten; gemerkt wird sie erst mit „Schicht starten“, ein Neuladen bringt keine
//    zweite, am nächsten Tag kommt die nächste. Neue Kundschaft zeigt sich an ihrem Tag bald. Alle Lektionen haben Bild und Namen.
// b: Abend: „Morgen neu“ und „Noch n Sterne bis“, am ersten Abend kein Fest, eine Erklärung je Abend. Helfer „kommt bald“. Dorfladen: am
//    ersten Tag nur die Ruf-Herzen, am zweiten die Stammkundschaft. Mit `?titel` und in der Tages-Challenge gibt es keinen Lehrplan.
// Die Regeln selbst prüft `tests/lehrplan.ts`. Die Uhr steht auf Dienstag, 22.12.2026, 10 Uhr in Berlin (Advent).
//   node tests/lehrplan.mjs <port|land|handy> <de|en|es|ru> [a|b]     Bilder nach /tmp/t (Lp<p|l|h>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de', teil = 'ab'] = process.argv.slice(2);
const [VW, VH] = { port: [720, 1280], land: [1280, 720], handy: [360, 780] }[fmt];
const tag = `Lp${fmt[0]}_${L}`;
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
  start: { de: '^Spiel starten$', en: '^Start game$', es: '^Empezar a jugar$', ru: '^Начать игру$' }[L],
  karte: { de: '^Zur Karte$', en: '^To the map$', es: '^Al mapa$', ru: '^На карту$' }[L],
  heft: { de: '^Notizbuch$', en: '^Notebook$', es: '^Cuaderno$', ru: '^Блокнот$' }[L],
  stand: { de: '^Spielstand \\d$', en: '^Save slot \\d$', es: '^Partida \\d$', ru: '^Сохранение \\d$' }[L],
  erfolge: { de: '^Erfolge \\d+/', en: '^Achievements \\d+/', es: '^Logros \\d+/', ru: '^Достижения \\d+/' }[L],
  kasse: { de: '^Stadtkasse$', en: '^Town funds$', es: '^Caja de la ciudad$', ru: 'касса' }[L],
  shift: { de: '^Schicht starten$', en: '^Start shift$', es: '^Empezar turno$', ru: '^Начать смену$' }[L],
  weiter: { de: '^Weiter$', en: '^Continue$', es: '^Continuar$', ru: '^Дальше$' }[L],
  gabe: { de: 'Zum ersten Bon schenke ich dir ein Ladenschild!', en: 'Your first receipt! Pick a shop sign, my treat.', es: '¡Por tu primer recibo te regalo un letrero!', ru: 'В честь первого чека я дарю тебе вывеску!' }[L],
  next: { de: '^Nächster Tag$', en: '^Next day$', es: '^Día siguiente$', ru: '^Следующий день$' }[L],
};
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const waitFor = async (fn, ms = 8000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(120); } return v; };
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { if (!o) { check(false, 'nichts zum Antippen da'); return; } const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
/** Alle sichtbaren Texte einer Szene mit ihrer Tiefe, auch aus Containern. */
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
const lt = (de, ...a) => p.evaluate(([de, a]) => window.__lernen.lt(de, ...a), [de, a]);
const name = (id) => p.evaluate((id) => window.__lernen.lt(window.__lernen.lektion(id).name), id);

const load = async (s, query = '') => {
  await p.goto(URL0 + query);
  // Das Spiel auf der alten Seite darf den neuen Stand nicht mehr überschreiben, bevor sie weg ist.
  await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(URL0 + query);
  await p.waitForFunction(() => !!window.__game && window.__game.scene.scenes.length > 3 && ['Map', 'Menu'].some((k) => window.__game.scene.isActive(k)), null, { timeout: 30000 });
  await p.waitForTimeout(900);
};
/** Ein Spielstand im Hofladen. `lern` fehlt bei `alt: true`, wie vor 0.99.4. */
const hof = ({ da = [], alt = false, moments = [], ...o } = {}) => {
  const stufe = 1 + Math.floor((o.stars || 0) / 2);
  const s = { v: 3, mode: 'hof', shops: {}, stadt: 740, know: stufe, news: stufe, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: false,
    day: 2, stars: 3, seen: stufe, taler: 520, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 900, xp: 40, level: 1, newSorts: [], tillAt: 0, friends: {}, music: 0, sound: 0, lang: L,
    story: { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', ...da, ...moments], notes: [], cards: [], handover: 0 }, lern: { da, tag: '', alt: false }, ...o };
  if (alt) delete s.lern;
  return s;
};
const inDenLaden = async () => {
  await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'));
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').startOpen), 20000);
  await p.waitForTimeout(600);
};
const G = () => p.evaluate(() => { const s = window.__game.scene.getScene('Game'); return { neu: s.startNew, lektion: s.lektion, offen: s.startOpen, talk: s.talkNow, event: s.event?.id ?? null, wuensche: s.wishes.length, kann: Object.fromEntries(window.__lernen.LEKTIONEN.map((l) => [l.id, window.__lernen.kann(l.id)])) }; });
/** Durch alle Seiten der Morgentafel und los. */
const los = async () => {
  for (let k = 0; k < 4; k++) { const w = await btn('Game', T.weiter); if (!w) break; await tap(w, 450); }
  await tap(await btn('Game', T.shift), 500);
};
const bisAbend = async (served = 8) => {
  await p.evaluate((served) => { const s = window.__game.scene.getScene('Game'); s.jacki?.close?.(); s.stats.served = served; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap((x) => x.items)).forEach((i) => { i.sour = false; }); s.talkNow = ''; s.running = true; s.timeLeft = 0.05; }, served);
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Shop')), 15000);
  await nachFeier(p);
  await p.waitForTimeout(1500);
};

let g0;
if (teil.includes('a')) {
  // ---------- 1. Titelbild ----------
  console.log('== Titelbild ==');
  const menue = async () => ({ t: await texts('Menu'), karte: !!(await btn('Menu', T.karte)), heft: !!(await btn('Menu', T.heft)), stand: !!(await btn('Menu', T.stand)), erfolge: !!(await btn('Menu', T.erfolge)), kasse: (await texts('Menu')).some((x) => new RegExp(T.kasse, 'i').test(x)), zettel: !!(await p.evaluate(() => window.__heute.heuteKnopfStand())) });
  await load(null);
  let m = await menue();
  check(!!(await btn('Menu', T.start)) && !m.karte && !m.heft && !m.stand && !m.erfolge && !m.kasse && !m.zettel, 'Neues Gerät: nur „Spiel starten“ und die Einstellungen', m);
  const holen = await p.evaluate(() => {
    const s = window.__game.scene.getScene('Menu'), t = s.children.getByName('spielstand-holen'), k = s.children.getByName('titeltafel');
    if (!t) return null;
    const r = t.getBounds(), q = k.getBounds();
    return { x: t.x, y: t.y, text: t.text, drin: r.x > q.x + 16 && r.right < q.right - 16 && r.y > q.y + 16 && r.bottom < q.bottom - 14, r: [r.x, r.y, r.right, r.bottom], q: [q.x, q.y, q.right, q.bottom] };
  });
  check(!!holen && holen.text === await lt('Schon gespielt? Spielstand holen') && holen.drin, 'Wer schon gespielt hat, holt hier seine Sicherung, die Zeile liegt in der Tafel', holen);
  // Ein ehrlicher Satz (Idee 8 aus der Durchsicht nach 0.99.5): Mit 20 Sternen wird das Hofviertel Bauland, mehr verspricht das Titelbild nicht.
  const satz = await p.evaluate(() => {
    const s = window.__game.scene.getScene('Menu'), soll = window.__funde.tr('Mach Omas Hofladen wieder flott.\nMit {0} Sternen bauen wir das Hofviertel auf!', 20);
    const t = s.children.list.find((o) => o.type === 'Text' && o.text === soll), h = s.children.getByName('spielstand-holen').getBounds(), q = s.children.getByName('titeltafel').getBounds();
    if (!t) return null;
    const r = t.getBounds();
    return { text: t.text, k: t.scaleX, passt: r.x > q.x + 14 && r.right < q.right - 14 && r.bottom <= h.y + 2 };
  });
  check(!!satz && /\b20\b/.test(satz.text) && satz.k >= 0.8 && satz.passt, 'Titelbild: „Mit 20 Sternen bauen wir das Hofviertel auf!“ steht lesbar in der Tafel', satz);
  await shot('1_neu');
  if (holen) await tap({ x: holen.x + 40, y: holen.y + 6 }, 900);
  check(await p.evaluate(() => window.__sichern.isOpen()), 'Ein Tipp öffnet die Tafel „Spielstand sichern“');
  await shot('2_holen');
  await load(hof());
  m = await menue();
  check(m.heft && m.stand && !m.karte && !m.kasse && !m.erfolge && !m.zettel, 'Nach dem ersten Tag: weiter, Notizbuch und Spielstand, sonst nichts', m);
  await shot('3_tag2');
  await load(hof({ day: 3, stars: 6, da: ['ordnung'] }));
  m = await menue();
  check(m.zettel && !m.karte && !m.erfolge, 'Am dritten Tag kommt der Zettel „Heute“ dazu', m);
  await load(hof({ day: 5, stars: 10, da: ['ordnung', 'eil', 'khelfer'], erfolge: ['tag1'] }));
  m = await menue();
  check(m.karte && m.kasse && m.erfolge && m.heft && m.zettel, 'Ab zehn Sternen die Karte mit der Stadtkasse, nach dem ersten Erfolg die Erfolge', m);
  await shot('4_halb');
  await load(hof({ alt: true }));
  m = await menue();
  check(m.karte && m.kasse && m.erfolge && m.stand && m.heft && m.zettel && (await sv()).lern.alt, 'Ein Spielstand von vor 0.99.4 sieht alles wie gewohnt', m);

  // ---------- 2. Morgentafel ----------
  console.log('== Morgen ==');
  // Die kleinen Helfer sind hier schon da: Ihre Belohnungen kämen sonst zuerst (`tests/einstieg.mjs`).
  await load(hof({ day: 5, stars: 13, da: ['khelfer'] }));
  await inDenLaden();
  let g = await G();
  check(g.neu.length === 1 && g.neu[0].includes(await name('ordnung')) && g.lektion === 'ordnung', 'Sechs Sachen warten, eine kommt: Ordnungsbonus', g);
  check(!g.kann.ordnung && !g.event && !(await sv()).lern.da.includes('ordnung'), 'Gemerkt ist sie noch nicht, ein Tagesereignis gibt es auch nicht', g);
  await shot('5_morgen');
  await los();
  let s = await sv();
  check(s.lern.da.join() === 'kh-uhr,kh-hanne,kh-regen,ordnung' && s.lern.tag === 'hof:5:ordnung' && !(await G()).kann.eil, '„Schicht starten“ merkt sie sich, die anderen gelten noch nicht', s.lern);
  // Neu geladen, bevor der Tag vorbei ist: Es bleibt bei der einen.
  s.lern = { ...s.lern };
  await load(s);
  await inDenLaden();
  g = await G();
  check(g.neu.length === 1 && g.lektion === 'ordnung', 'Neu geladen am selben Tag: dieselbe Lektion, keine zweite', g);
  await los();
  await bisAbend();
  await tap(await btn('Shop', T.next), 600);
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').startOpen), 20000);
  await p.waitForTimeout(500);
  g = await G();
  check(g.neu.length === 1 && g.lektion === 'eil', 'Am nächsten Morgen kommt die nächste: Eilbestellungen', g);
  await los();
  // Die neue Kundschaft lässt nicht auf sich warten: spätestens die vierte Bestellung ist eilig.
  const arten = await p.evaluate(() => {
    const s = window.__game.scene.getScene('Game'), real = Math.random, out = [];
    s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); });
    // Immer viel, aber nie zweimal dasselbe: Phaser macht aus dem Zufall auch die Namen seiner Bilder.
    let z = 7;
    Math.random = () => 0.9 + ((z = (z * 16807) % 2147483647) / 2147483647) * 0.09;
    try { for (let k = 0; k < 5; k++) { s.spawnOrder(); const o = s.orders.find((x) => x); if (o) { out.push(o.kind); if (s.talkNow) s.endTalk(); s.closeOrder(o, 0); } } } finally { Math.random = real; }
    return out;
  });
  check(arten.includes('eil') && arten.filter((x) => x === 'eil').length === 1, 'An ihrem ersten Tag kommt die Eilbestellung auch ohne Glück, aber nur einmal', arten);

  // ---------- 3. Alle Lektionen: Bild da, Name passt ----------
  const alle = await p.evaluate(() => {
    const s = window.__game.scene.getScene('Game'), W = s.scale.width, pw = Math.min(800, W - 24), out = [];
    for (const l of window.__lernen.LEKTIONEN) {
      const teile = s.neuZeile(l, 400, pw, W / 2);
      const [kopf, name, bild] = teile;
      const img = bild.list.find((o) => o.type === 'Image');
      const links = W / 2 - pw / 2 + 20, rechts = W / 2 + pw / 2 - 20;
      out.push({ id: l.id, bild: img.texture.key !== '__MISSING', gross: img.displayWidth > 24 && img.displayHeight > 24 && img.displayWidth <= 61 && img.displayHeight <= 61, passt: name.x + name.displayWidth < rechts && bild.x - 46 > links, px: Math.round(parseFloat(name.style.fontSize) * name.scaleX) });
      teile.forEach((o) => o.destroy());
    }
    return out;
  });
  check(alle.length === 20 && alle.every((x) => x.bild && x.gross && x.passt && x.px >= 24), 'Alle 20 Lektionen: Bild da, Name passt auf die Tafel', alle.filter((x) => !(x.bild && x.gross && x.passt && x.px >= 24)));
}

if (teil.includes('b')) {
  // ---------- 4. Abend ----------
  console.log('== Abend ==');
  const bon = async () => (await texts('Shop')).join(' | ');
  const fest = () => p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); const walk = (o) => (o.type === 'Text' && /^\d\/4$/.test(o.text)) || (o.list ?? []).some(walk); return s.children.list.some(walk); });
  const coach = () => p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); return { id: s.coachOn, blasen: window.__story.bubbles().filter((x) => x.scene === s).length }; });
  await load(hof({ day: 1, stars: 0, taler: 700, story: { prolog: 'gesehen', later: 0, moments: ['tag1'], notes: [], cards: [], handover: 0 } }));
  await inDenLaden();
  check((await G()).neu.length === 0, 'Am ersten Tag nichts Neues auf der Tafel', await G());
  await los();
  await bisAbend();
  check((await bon()).includes(await lt('Morgen neu: {0}', await name('ordnung'))), 'Erster Abend: „Morgen neu: Ordnungsbonus“', await bon());
  check(!(await fest()), 'Erster Abend: noch kein Knopf zum Fest');
  let c = await coach();
  check(c.id === 'kauf' && c.blasen === 1, 'Erster Abend: Jacki erklärt den ersten Kauf', c);
  await shot('6_abend1');
  for (let k = 0; k < 4 && (await coach()).blasen; k++) { const q = await p.evaluate(() => { const x = window.__story.bubbles()[0]; return x.target ?? x.center; }); await tap(q, 900); }
  c = await coach();
  check(!c.id && !c.blasen && !(await sv()).story.moments.includes('sortierer'), 'Danach ist sie still, obwohl die Kasse für einen Sortierer reicht', { c, taler: (await sv()).taler });
  await tap(await btn('Shop', T.next), 600);
  // Seit 0.99.35 schenkt Oma Hanne nach dem allerersten Abend ein Schild für den Laden. „Später“ führt trotzdem in den nächsten Tag.
  const gabe = await waitFor(() => p.evaluate(() => { const o = window.__game.scene.getScene('Shop').children.getByName('stil-zurueck'); return o ? { x: o.x, y: o.y } : null; }));
  check(!!gabe && (await texts('Shop', 5000)).includes(T.gabe), 'Nach dem ersten Abend schenkt Oma Hanne ein Schild für den Laden', gabe);
  await shot('6b_schild');
  await tap(gabe, 600);
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').startOpen), 20000);
  await p.waitForTimeout(500);
  await los();
  await bisAbend();
  c = await coach();
  check(['helfer', 'sortierer'].includes(c.id) && (await fest()), 'Zweiter Abend: die nächste Erklärung, und das Fest ist da', { c, fest: await fest() });

  await load(hof({ day: 4, stars: 4, da: ['ordnung', 'eil', 'khelfer'], taler: 100 }));
  await inDenLaden();
  check((await G()).neu.length === 0, 'Ist alles gelernt, was die Stufe hergibt, gibt es keine Neuigkeit', await G());
  await los();
  await bisAbend(0);
  const st = (await sv()).stars;
  if (st < 6) check((await bon()).includes(await name('joghurt')) && !(await bon()).includes(await lt('Morgen neu: {0}', await name('joghurt'))), `Mit ${st} Sternen: wie viele noch fehlen bis zum Joghurtbereiter`, await bon());

  // ---------- 5. Helfer warten auf ihre Lektion ----------
  await load(hof({ day: 8, stars: 15, da: ['ordnung', 'eil', 'khelfer', 'joghurt', 'gross'], taler: 9000 }));
  await inDenLaden();
  await los();
  await bisAbend();
  await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); s.tab = 'helfer'; s.scene.restart(s.stats); });
  await p.waitForTimeout(900);
  const h = await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); return { bald: window.__lernen.lt('kommt bald'), n: 0, spots: Object.keys(s.spots).filter((k) => k.startsWith('h:')) }; });
  const ht = await texts('Shop');
  check(ht.includes(h.bald), 'Der Pfandautomat wartet auf seine Lektion: „kommt bald“', ht.filter((x) => x.length < 30));
  await shot('7_helfer');

  // ---------- 6. Dorfladen ----------
  console.log('== Dorfladen ==');
  const DA = ['ordnung', 'eil', 'khelfer', 'joghurt', 'gross', 'ereignis'];
  const alt = hof({ day: 9, stars: 21, da: DA });
  const dorf = (o) => ({ ...hof({ da: DA, ...o }), mode: 'dorf', miles: ['hof-sterne'], know: 11, news: 11, shops: { hof: { day: 9, stars: 21, seen: 11, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: false } }, story: { ...alt.story, handover: 99 } });
  await load(dorf({ day: 1, stars: 0, seen: 0 }));
  await inDenLaden();
  g0 = await G();
  let tafel = (await texts('Game', 4000)).join(' | ');
  check(!g0.neu.length && !g0.wuensche && /3|drei|three|tres|три/i.test(tafel), 'Erster Tag im Dorfladen: die Ruf-Herzen, keine Lektion, keine Wünsche', { g0, tafel });
  await shot('8_dorf1');
  await los();
  check(!(await sv()).wishSeen, 'Die Stammkundschaft hat sich noch nicht vorgestellt');
  await load(dorf({ day: 2, stars: 2, seen: 1 }));
  await inDenLaden();
  g0 = await G();
  check(!g0.neu.length && g0.wuensche > 0, 'Zweiter Tag: Die Stammkundschaft stellt sich vor, sonst nichts Neues', g0);
  await shot('9_dorf2');
  await los();
  check((await sv()).wishSeen, 'Gemerkt');
  await load({ ...dorf({ day: 3, stars: 4, seen: 3 }), wishSeen: true });
  await inDenLaden();
  g0 = await G();
  check(g0.neu.length === 1 && g0.lektion === 'pfand', 'Dritter Tag: Der Lehrplan geht im Dorfladen weiter', g0);

  // ---------- 7. Ohne Lehrplan ----------
  await load(hof({ day: 5, stars: 13 }), '?titel');
  await inDenLaden();
  g0 = await G();
  check(!g0.neu.length && !g0.lektion && Object.values(g0.kann).every(Boolean), 'Mit ?titel gilt alles sofort wie früher', g0);
}

// ---------- Abschluss ----------
const miss = await p.evaluate(() => [...(window.__i18n.missing || [])]);
check(!miss.length, 'keine fehlenden Übersetzungen', miss);
check(!errs.length, 'keine Fehler im Browser', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `FEHLER: ${fails.length}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
