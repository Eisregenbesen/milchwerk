// Schöne Fassade und Milchmurmelbahn im Laden (seit 0.99.13): kaufen, ansehen, spielen, merken.
// 1. Reiter „Extras“: drei Sachen oben. Die Fassade ist zu, solange etwas im Markt fehlt (auch ein Gerät der Küche), danach vier Stufen, eine nach der anderen. Geld geht genau einmal ab,
//    sonst ändert sich im Spielstand nichts (kein Kauf bringt mehr Einnahmen). Das Haus im Überblick zeigt jede Stufe.
// 2. Murmelbahn: drei Stufen, „Spielen“ steht ab der ersten da. Die Murmel rollt nach der Uhr und kommt an, höchstens sechs zugleich, jede Schiene klingt anders,
//    ab Stufe 2 Wippe und Glocken, in Stufe 3 drei auf einmal und das Rad. Drehen mitten im Lauf, Schließen (nichts bleibt liegen), Neuöffnen, „Weniger Bewegung“.
// 3. Wunschzettel für `f:` und `m:`: merken, Tipp auf den Balken, Klingel, nach dem Kauf weg. 4. Alter Spielstand, alter Look, keine fehlenden Texte.
//   node tests/murmelbahn.mjs <port|land|lang> <de|en|es|ru>     Bilder nach /tmp/t (Mu<p|l|n>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const FORM = { port: { width: 720, height: 1280 }, land: { width: 1280, height: 720 }, lang: { width: 720, height: 1560 } };
const VP = FORM[fmt];
const ANDERS = FORM[fmt === 'land' ? 'port' : 'land'];
const tag = `Mu${{ port: 'p', land: 'l', lang: 'n' }[fmt]}_${L}`;
const URL0 = process.env.URL || new URL('../dist-single/index.html', import.meta.url).href;
const KEY = 'milchwerk-save-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error' || /^(fassade|stil3d)/.test(m.text())) errs.push(m.text()); });
await p.goto(URL0);
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const wort = (...z) => z[['de', 'en', 'es', 'ru'].indexOf(L)];
const TXT = {
  erstAlles: wort('wenn alles da ist', 'once you have it all', 'cuando lo tengas todo', 'когда всё куплено'), danach: wort('danach', 'after that', 'después', 'потом'),
  spielen: wort('Spielen', 'Play', 'Jugar', 'Играть'), los: wort('Murmel los!', 'Marble, go!', '¡Suelta la canica!', 'Пускай шарик!'),
  zuerst: wort('Kauf zuerst alles andere', 'First buy everything else', 'Primero compra todo lo demás', 'Сначала купи всё остальное'),
};
const REIHE = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
// Alle Erfolge sind schon da: Ihre Schilder stehen den Bildern nicht im Weg.
const ERFOLGE = await p.evaluate(() => (window.__costs.ERFOLGE ?? []).map((e) => e.id));
const shop = (o) => ({ day: 9, taler: 900, stars: 12, seen: 15, upgrades: {}, wishSeen: true, ...o });
const stand = ({ extra = {}, ...o } = {}) => {
  const m = REIHE.indexOf(o.mode ?? 'hof');
  return { v: 3, mode: 'hof', stadt: 12800, know: 15, news: 15, started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ['erster', ...ERFOLGE], tutDone: true, won: false, marktOpen: true, hubSeen: true, heuteSeen: true, music: 0, sound: 0, umgebung: 0, lang: L,
    shops: Object.fromEntries(REIHE.slice(0, m).map((id) => [id, shop({ stars: 90 })])), miles: REIHE.slice(0, m + 1).map((id) => `${id}-sterne`),
    story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1'], handover: 99, szenen: REIHE }, ...shop({ stars: 95, day: 14 }), extra: { kuckuck: REIHE, ...extra }, ...o };
};
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const warte = async (fn, arg, ms = 15000) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 40 }); return true; } catch { return false; } };
const tap = async (o, ms = 250) => { const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const imLaden = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Shop') && window.__game.scene.getScene('Shop').sys.settings.status === 5 && window.__game.scene.getScene('Shop').tafel, null, { timeout: 30000 }); };
const hinein = async (s, look = '') => {
  await laden(p, KEY, s, { url: URL0 + look, ms: 1100 });
  await p.evaluate(() => window.__town.play(window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor'), window.__save().mode));
  await imLaden();
  await p.waitForTimeout(900);
};
const auf = async (k, ms = 420) => {
  const o = await p.evaluate((k) => window.__game.scene.getScene('Shop').spots[k] ?? null, k);
  if (!o) return check(false, `Stelle „${k}“ gibt es`);
  await tap(o, ms);
  await imLaden();
};
/** Alles, was auf dem Blatt und der Tafel steht (oder mit `ab` auf der Tafel darüber), und ob sich etwas berührt. */
const bild = (ab = 0) => p.evaluate((ab) => {
  const s = window.__game.scene.getScene('Shop'); const W = s.scale.width; const H = s.scale.height; const T = []; const K = [];
  const walk = (o) => {
    if (!o.visible || o.alpha === 0) return;
    if (o.type === 'Text' && o.text) { const r = o.getBounds(); T.push({ t: o.text, x: r.x, y: r.y, r: r.right, b: r.bottom, k: o.scaleX }); }
    if (o.list) { if (o.input && o.list.some((c) => c.type === 'Text')) K.push({ t: o.list.find((c) => c.type === 'Text').text, x: o.x, y: o.y, w: o.width, h: o.height, an: o.input.enabled && o.getData('enabled') !== false }); o.list.forEach((c) => walk(c)); }
  };
  s.children.list.filter((o) => (ab ? o.depth >= ab : (o.depth ?? 0) < 900 && o.depth !== 20)).forEach((o) => walk(o));
  const stoss = [];
  T.forEach((a, i) => T.slice(i + 1).forEach((c) => { const w = Math.min(a.r, c.r) - Math.max(a.x, c.x); const h = Math.min(a.b, c.b) - Math.max(a.y, c.y); if (w > 3 && h > Math.min(a.b - a.y, c.b - c.y) * 0.34) stoss.push([a.t.slice(0, 24), c.t.slice(0, 24), Math.round(w), Math.round(h)]); }));
  K.forEach((a, i) => K.slice(i + 1).forEach((c) => { if (Math.abs(a.x - c.x) < (a.w + c.w) / 2 && Math.abs(a.y - c.y) < (a.h + c.h) / 2 + 4) stoss.push([a.t, c.t, 'Knopf']); }));
  T.forEach((a) => K.forEach((c) => { if (a.t !== c.t && a.r > c.x - c.w / 2 && a.x < c.x + c.w / 2 && a.b > c.y - c.h / 2 + 3 && a.y < c.y + c.h / 2 - 3) stoss.push([a.t.slice(0, 24), c.t, 'Text am Knopf']); }));
  const w = s.wunsch?.balken;
  return { texte: T.map((a) => a.t.replace(/\n/g, ' ')), klein: T.filter((a) => a.k < 0.62).map((a) => [a.t, a.k]), knoepfe: K, stoss, raus: T.filter((a) => a.x < 4 || a.r > W - 4 || a.y < 0 || a.b > H).map((a) => a.t), wahl: s.wahl, tab: s.tab, ding: s.ding, spots: s.spots,
    zettel: s.tafel.regal.list.filter((o) => o.name === 'wunsch-zettel').length, balken: w ? { ...w.zeigt, x: w.x, y: w.y, w: w.breit } : null, W, H };
}, ab);
const passt = async (was, ab = 0) => { const v = await bild(ab); check(!v.stoss.length && !v.raus.length && !v.klein.length, `${was}: alles lesbar, nichts stößt an`, { stoss: v.stoss, raus: v.raus, klein: v.klein }); return v; };
const am = (v, k) => v.spots[k] && v.knoepfe.find((q) => Math.abs(q.x - v.spots[k].x) < 3 && Math.abs(q.y - v.spots[k].y) < 3);
/** Die drei Geräte der Küche je Markt. Seit 0.99.25 gehören sie zu „alles gekauft“. */
const KUECHE = { hof: ['joghurt', 'butter', 'kaese'], dorf: ['sahne', 'kuchen', 'quark'] };
/** Alles in diesem Markt gekauft. */
const voll = (id) => p.evaluate((kueche) => {
  const c = window.__costs; const up = Object.fromEntries(kueche.map((g) => [`m_${g}`, 1]));
  for (const u of c.UPGRADES) up[u.id] = u.max;
  for (const g of c.GROUPS) { up[`s_${g.id}`] = 1; for (const q of c.SORTER_PARTS) if (!q.only || q.only === g.id) up[`s_${g.id}_${q.id}`] = q.max; }
  for (const h of c.HELPERS) up[`h_${h.id}`] = h.max;
  return { ...up, h_leitung: 1 };
}, KUECHE[id]);
const VOLL = { hof: await voll('hof'), dorf: await voll('dorf') };
/** Welche Stellen im Spielstand anders sind. Uhrzeiten zählen nicht. */
const anders = (a, b2, wo = '') => [...new Set([...Object.keys(a ?? {}), ...Object.keys(b2 ?? {})])].flatMap((k) => {
  const [x, y] = [a?.[k], b2?.[k]];
  if (JSON.stringify(x) === JSON.stringify(y) || ['lastAt', 'told'].includes(k)) return [];
  return x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) ? anders(x, y, `${wo}${k}.`) : [`${wo}${k}`];
});
/** Kauft die gewählte Sache mit einem Doppeltipp und prüft: der Preis geht genau einmal ab, sonst bleibt alles gleich. */
const kaufe = async (key, preis, feld) => {
  await auf(key);
  const v = await bild();
  const k = am(v, 'kauf');
  check(k?.an && Number(k.t.replace(/\D/g, '')) === preis, `${key} kostet ${preis}`, k);
  const vor = await sv();
  const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, v.spots.kauf);
  await p.mouse.dblclick(q.x, q.y);
  await imLaden();
  await p.waitForTimeout(1500);
  const nach = await sv();
  check(vor.taler - nach.taler === preis, `${key}: Das Geld geht genau einmal ab`, [vor.taler, nach.taler]);
  const neu = anders(vor, nach);
  check(neu.every((x) => ['taler', 'extra.summe', `extra.${feld}`, `extra.${feld}.${nach.mode}`, `shops.${nach.mode}.taler`].includes(x)) && nach.extra[feld][nach.mode] === (vor.extra[feld][nach.mode] ?? 0) + 1, `${key}: Eine Stufe mehr, sonst ändert sich nichts`, neu);
};
const M = () => p.evaluate(() => { const s = window.__murmel.state; const st = window.__murmel.stand; return JSON.parse(JSON.stringify({ ...s, uhr: st.uhr, wartend: st.kugeln.length, da: st.offen })); });
const treffer = (id) => p.evaluate((id) => window.__murmel.state.hits.find((h) => h.id === id), id);
/** Was gerade in der Szene und im Bildspeicher liegt. Der Laden selbst bewegt sich nicht, so zählt nur, was die Tafel mitbringt. */
const kram = () => p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); return { liste: s.children.list.map((o) => [o.type, o.name, o.type === 'Text' ? o.text : o.texture?.key ?? ''].join('|')), zuhoerer: s.events.listenerCount('update'), bilder: s.textures.getTextureKeys().filter((k) => k.startsWith('murmel_')), regler: s.input.listenerCount('pointermove') }; });
const spielen = async () => { await auf('spielen', 0); return warte(() => window.__murmel.state.offen); };
const fertig = async () => { await tap(await treffer('fertig'), 350); };

// ---------- 1. Extras: gesperrt ----------
console.log('== Fassade gesperrt ==');
await hinein(stand({ mode: 'dorf', taler: 9000000, upgrades: { s_milch: 1 } }));
await auf('tab:extras');
let v = await passt('Extras mit drei Sachen');
check(['e:bunt', 'e:fassade', 'e:murmel'].every((k) => v.spots[k]) && new Set(['e:bunt', 'e:fassade', 'e:murmel'].map((k) => Math.round(v.spots[k].x))).size === 3, 'Auf dem oberen Brett stehen drei Sachen', Object.keys(v.spots));
await auf('e:fassade');
v = await passt('Fassade gesperrt');
check(v.wahl === 'f:0' && v.texte.filter((t) => t === TXT.erstAlles).length === 1 && v.texte.some((t) => t.startsWith(TXT.zuerst)) && v.texte.filter((t) => t === TXT.danach).length === 4, 'Fassade: Es steht kurz da, dass erst alles andere dran ist', v.texte);
check(!am(v, 'kauf').an && !v.spots.merken, 'Sie lässt sich noch nicht kaufen und nicht merken', am(v, 'kauf'));
const vorher = await sv();
await auf('kauf');
check((await sv()).taler === vorher.taler, 'Ein Tipp kauft nichts');
await shot('1_gesperrt');

// Auch die Küche zählt: Fehlt nur noch ein Gerät, bleibt die Fassade zu. (`geraetekauf`: Das Spiel schreibt es sonst einem alten Stand gut.)
await hinein(stand({ mode: 'dorf', taler: 9000000, geraetekauf: true, upgrades: { ...VOLL.dorf, [`m_${KUECHE.dorf[2]}`]: 0 } }));
await auf('tab:extras');
await auf('e:fassade');
v = await passt('Fassade ohne das letzte Küchengerät');
check(v.wahl === 'f:0' && !am(v, 'kauf').an && v.texte.some((t) => t.startsWith(TXT.zuerst)), 'Es fehlt nur noch ein Gerät der Küche: Die Fassade ist noch zu', am(v, 'kauf'));

// ---------- 2. Fassade kaufen ----------
console.log('== Fassade kaufen ==');
await hinein(stand({ mode: 'dorf', taler: 9000000, upgrades: VOLL.dorf }));
await auf('tab:extras');
await auf('e:fassade');
for (let n = 0; n < 4; n++) {
  await kaufe(`f:${n}`, [10000, 25000, 60000, 150000][n] * 2, 'fassade');
  check(await warte((n) => { const f = window.__fassade.state; return f.markt === 'dorf' && f.stufe === n && f.gelandet >= n; }, n + 1), `Das Haus im Überblick trägt Stufe ${n + 1}`, await p.evaluate(() => window.__fassade.state));
  if (n === 1) { await p.waitForTimeout(2600); await passt('Halb fertige Fassade'); await shot('2_fassade'); }
}
await p.waitForTimeout(2600);
v = await passt('Fassade ganz fertig');
check(v.wahl === 'f:3' && !am(v, 'kauf').an && am(v, 'kauf').t.startsWith('✓') && v.texte.filter((t) => t === '✓').length === 5, 'Alles fertig: überall ein Haken, nichts mehr zu kaufen', { k: am(v, 'kauf'), t: v.texte });
await shot('3_fassade_fertig');
await p.setViewportSize(ANDERS);
await p.waitForTimeout(1500);
check(await warte(() => { const f = window.__fassade.state; return f.stufe === 4 && !f.neu && window.__game.scene.getScene('Shop').children.getByName('laden_haus'); }), 'Nach dem Drehen steht das Haus wieder da, ohne dass etwas noch einmal herabfällt');
await p.setViewportSize(VP);
await p.waitForTimeout(1200);

// ---------- 3. Murmelbahn kaufen und spielen ----------
await hinein(stand({ mode: 'hof', taler: 200000, upgrades: { s_milch: 1 } }));
await auf('tab:extras');
await auf('e:murmel');
v = await bild();
check(v.wahl === 'm:0' && !v.spots.spielen && !v.texte.includes(TXT.spielen), 'Ohne Murmelbahn gibt es kein „Spielen“');
for (const stufe of [1, 2, 3]) {
  console.log(`== Murmelbahn Stufe ${stufe} ==`);
  await kaufe(`m:${stufe - 1}`, 7000 * [1, 2, 4][stufe - 1], 'murmel');
  check(!(await M()).offen, 'Der zweite Tipp eines Doppeltipps öffnet nicht gleich die Bahn');
  await p.waitForTimeout(1700);
  v = await passt(`Stufe ${stufe} gekauft`);
  check(am(v, 'spielen')?.an, 'Bei der gekauften Stufe steht „Spielen“', v.spots.spielen);
  if (stufe < 3) {
    await auf(`m:${stufe}`);
    v = await passt('Spielen neben dem Preis der nächsten Stufe');
    check(am(v, 'spielen')?.an && am(v, 'kauf')?.an && am(v, 'spielen').x < am(v, 'kauf').x, '„Spielen“ steht links neben dem Kaufknopf', { s: v.spots.spielen, k: v.spots.kauf });
    if (stufe === 1) await shot('4_naechste');
  }
  const leer = await kram();
  const vor = await sv();
  check(await spielen(), 'Die Tafel geht auf');
  await p.waitForTimeout(350);
  await passt('Tafel der Murmelbahn', 5000);
  let m = await M();
  check(m.stufe === stufe && m.rahmen.x >= 0 && m.rahmen.y >= 0 && m.rahmen.x + m.rahmen.w <= VP.width && m.rahmen.y + m.rahmen.h <= VP.height && m.hits.every((h) => h.x > m.rahmen.x && h.y > m.rahmen.y && h.x < m.rahmen.x + m.rahmen.w && h.y < m.rahmen.y + m.rahmen.h), 'Alles liegt im Bild', m.rahmen);
  // Eine Fahrt nach der Uhr
  const je = stufe === 3 ? 3 : 1;
  await tap(await treffer(stufe === 1 ? 'kanne' : 'los'), 0);
  m = await M();
  check(m.gestartet === je && m.wartend === je, `Ein Tipp lässt ${je === 1 ? 'eine Murmel' : 'drei Murmeln'} los`, { n: m.wartend });
  await warte(() => window.__murmel.state.kugeln[0]?.lauf > 0.3);
  const messe = () => p.evaluate(() => new Promise((ok) => window.__game.events.once('postrender', () => ok([performance.now() / 1000, window.__murmel.stand.uhr]))));
  const [w0, u0] = await messe();
  await p.waitForTimeout(1500);
  const [w1, u1] = await messe();
  check(Math.abs((u1 - u0) / (w1 - w0) - 1) < 0.12, 'Die Fahrt hängt an der Uhr, nicht an der Bildrate', (u1 - u0) / (w1 - w0));
  if (stufe === 1) await shot('5_stufe1');
  if (stufe === 2) check(await warte(() => window.__murmel.state.wippe > 0.6), 'Die Wippe kippt');
  if (stufe === 2) check(await warte(() => Math.abs(window.__murmel.state.glocken[0]) > 0.5), 'Die erste Glocke schwingt');
  // Drehen mitten im Lauf
  if (stufe !== 2) {
    const a = await M();
    await p.setViewportSize(ANDERS);
    check(await warte((u) => window.__murmel.state.offen && window.__murmel.stand.uhr > u, a.uhr), 'Nach dem Drehen ist die Tafel wieder da');
    const c = await M();
    check(c.wartend === a.wartend && c.gestartet === a.gestartet && c.uhr - a.uhr < 2.5 && c.stufe === stufe, 'Die Murmeln rollen da weiter, wo sie waren', { a: [a.wartend, a.uhr], c: [c.wartend, c.uhr] });
    if (stufe === 3) { await p.waitForTimeout(1200); await shot('7_gedreht'); }
    await p.setViewportSize(VP);
    await p.waitForTimeout(700);
    check((await M()).offen, 'Und zurück');
  }
  const ziel = (await M()).gestartet;
  check(await warte((z) => window.__murmel.state.angekommen >= z && !window.__murmel.stand.kugeln.length, ziel, 30000), 'Sie kommen in der Milch an', await M());
  m = await M();
  const toene = m.toene.filter((t) => t.ton);
  // Steht ein langsamer Rechner länger als ein paar Zehntel, lässt die Bahn zu späte Töne weg und merkt sie als stumm: Dran war die Schiene trotzdem.
  const dran = (art) => m.toene.filter((t) => t.art === art || t.art === `${art}_stumm`).map((t) => t.nr);
  const schienen = new Set(dran('ton'));
  check(schienen.size === (stufe === 1 ? 7 : 5), 'Jede Schiene ist dran', [...schienen]);
  check(toene.every((t) => [0, 2, 4, 7, 9].includes(t.ton % 12)), 'Alle Töne liegen auf einer Tonleiter');
  const kl = dran('glocke').join('');
  if (stufe > 1) check(stufe === 3 ? kl.length === 9 && kl.startsWith('0') : kl === '012', 'Die Glocken klingen der Reihe nach', kl);
  const stumm = m.toene.filter((t) => t.art.endsWith('_stumm')).length;
  check(stumm < m.toene.length / 2, `Fast alles ist zu hören (${stumm} von ${m.toene.length} kamen zu spät)`);
  if (stufe === 1) check(!kl && !m.toene.some((t) => ['wippe', 'rad'].includes(t.art)), 'Stufe 1 hat noch keine Glocken');
  if (stufe === 3) check(dran('rad').length >= 3 && m.rad > 1, 'Das Löffelrad dreht sich', m.rad);
  // Viele Tipps
  const start = m.gestartet;
  const ka = await treffer('kanne');
  for (let i = 0; i < 9; i++) await tap(ka, 20);
  m = await M();
  check(m.gestartet - start === 6 && m.wartend === 6 && m.meiste <= 6, 'Neun Tipps: höchstens sechs zugleich', [m.gestartet - start, m.wartend]);
  check(!(await bild(5000)).knoepfe.find((k) => k.x === (m.hits.find((h) => h.id === 'los')).x)?.an, 'Der Startknopf ist so lange grau');
  await warte(() => window.__murmel.state.kugeln.filter((k) => k.lauf > 0).length >= 5, null, 14000);
  const nah = await p.evaluate(() => { const k = window.__murmel.state.kugeln.filter((q) => q.lauf > 0); let n = 999; k.forEach((a, i) => k.slice(i + 1).forEach((c) => { n = Math.min(n, Math.hypot(a.x - c.x, a.y - c.y)); })); return n; });
  check(nah > 28, 'Sie rollen nacheinander und nie ineinander', nah);
  await shot(`6_sechs${stufe}`);
  if (stufe >= 2) { const g0 = (await M()).toene.length; await tap(await treffer('glocke1'), 60); m = await M(); check(m.toene.slice(g0).some((t) => t.art === 'glocke' && t.nr === 1) && m.wartend <= 6, 'Eine Glocke klingt auch auf einen Tipp'); }
  // Mitten im Lauf schließen
  await fertig();
  m = await M();
  const danach = await kram();
  // Gezählt wird, was vorher nicht da war (nach Art, Name, Bild und Text, denn das Drehen baut den Laden neu auf).
  // Auf langsamen Rechnern verblasst beim Öffnen manchmal noch die Meldung vom Kauf, danach ist dann eins weniger da.
  const rest = [...leer.liste]; const neu = danach.liste.filter((k) => { const i = rest.indexOf(k); if (i >= 0) rest.splice(i, 1); return i < 0; });
  check(!m.offen && !m.da && !neu.length && danach.zuhoerer === leer.zuhoerer && !danach.bilder.length && danach.regler === leer.regler, 'Geschlossen: Nichts bleibt liegen', { neu, rest, vorher: leer.zuhoerer, danach: danach.zuhoerer, bilder: danach.bilder });
  const spielt = anders(vor, await sv());
  check(!spielt.length, 'Spielen ändert nichts am Spielstand', spielt);
  check(await spielen() && (await M()).wartend === 0, 'Neu geöffnet: ein leeres Brett');
  await fertig();
  await imLaden();
}
v = await bild();
check(v.ding === 'murmel' && v.wahl === 'm:2' && v.texte.filter((t) => t === '✓').length === 4 && !v.texte.includes(TXT.danach), 'Alles fertig: drei Haken und einer oben', v.texte);
await shot('8_fertig');

console.log('== Weniger Bewegung ==');
await hinein(stand({ mode: 'markt', taler: 900, calm: true, extra: { murmel: { markt: 3 }, fassade: { markt: 2 } } }));
await auf('tab:extras');
await auf('e:murmel');
await spielen();
await tap(await treffer('los'), 0);
check((await M()).tempo < 0.7 && await warte(() => window.__murmel.state.kugeln[0]?.lauf > 0), 'Ruhige Fahrt: langsamer');
let funken = 0;
for (let i = 0; i < 60 && (await M()).angekommen < 1; i++) { funken += (await M()).funken; await p.waitForTimeout(250); }
check((await M()).angekommen >= 1 && funken + (await M()).funken === 0, 'Sie kommt an, ohne Funken und Tropfen', funken);
await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Map'));
await p.waitForTimeout(1200);
check(!(await M()).da && !(await M()).offen, 'Verlässt man den Laden, ist auch die Murmelbahn zu');

// ---------- 4. Wunschzettel ----------
console.log('== Wunschzettel ==');
const G = (code) => p.evaluate((code) => new Function('s', code)(window.__game.scene.getScene('Game')), code);
for (const [key, ding, extra, preis] of [['m:1', 'murmel', { murmel: { dorf: 1 } }, 32000], ['f:1', 'fassade', { fassade: { dorf: 1 } }, 50000]]) {
  await hinein(stand({ mode: 'dorf', taler: preis - 200, upgrades: VOLL.dorf, extra }));
  await auf('tab:extras');
  await auf(`e:${ding}`);
  v = await passt(`${key} zu teuer`);
  check(v.wahl === key && !am(v, 'kauf').an && am(v, 'merken')?.an, `${key}: Unter dem Preis steht „Merken“`, v.wahl);
  await auf('merken', 700);
  v = await passt(`${key} gemerkt`);
  check((await sv()).extra.wunschLaden.dorf === key && v.zettel === 1 && v.balken?.key === key && Math.abs(v.balken.anteil - (preis - 200) / preis) < 0.001, `${key}: Der Zettel klebt, der Balken steht neben der Kasse`, { z: v.zettel, b: v.balken });
  await shot(`9_wunsch_${ding}`);
  await auf('tab:laden');
  v = await bild();
  await tap({ x: v.balken.x + v.balken.w / 2, y: v.balken.y + 20 }, 700);
  v = await bild();
  check(v.tab === 'extras' && v.ding === ding && v.wahl === key, `${key}: Ein Tipp auf den Balken öffnet die Sache`, { tab: v.tab, ding: v.ding, wahl: v.wahl });
  // In der Schicht reicht das Geld: Es klingelt einmal.
  await p.evaluate(() => window.__game.scene.getScene('Shop').scene.start('Game'));
  await p.waitForFunction(() => window.__game.scene.isActive('Game') && window.__game.scene.getScene('Game').sys.settings.status === 5, null, { timeout: 30000 });
  await p.waitForTimeout(350);
  check(await G(`return s.wunsch?.zeigt.key === '${key}' && !s.wunsch.zeigt.reicht && s.wunsch.bild.texture.key === 'aus_${ding}_${ding === 'murmel' ? 'wippen' : 'markise'}'`), `${key}: In der Schicht steht er an der Kasse, mit seinem Bild`);
  await G("s.children.list.filter((o) => o.depth >= 3990).forEach((o) => o.destroy()); s.startOpen = 0; s.begun = true; s.running = true; window.__kl = 0; const alt = s.wunsch.reicht; s.wunsch.reicht = (z) => { window.__kl++; alt(z); }; for (let i = 0; i < 120 && s.items.filter((x) => !x.sour).length < 3; i++) s.step(0.05); s.step = () => {}; s.orders.forEach((o) => { if (o) s.closeOrder(o, 0); });");
  await p.waitForTimeout(400);
  await G("const it = s.items.find((x) => !x.sour && s.shelves.some((q) => q.product === x.product)); const sh = s.shelves.find((q) => q.items.some((i) => !i.sour)) ?? s.shelves.find((q) => q.product === it.product); if (!sh.items.length) s.autoPlace(it); sh.items.forEach((i) => { i.sour = false; }); const o = s.addOrder({ slot: 0, kind: 'normal', counts: [[sh.product, 1]], pay: 900, max: 20, patience: 20, title: 'x', face: 'face_1' }); o.ready = true; s.tryServe(o);");
  check(await warte(() => window.__kl === 1), `${key}: Das Geld reicht, es klingelt`);
  await p.waitForTimeout(500);
  check(await p.evaluate(() => window.__kl) === 1, `${key}: Es klingelt nur einmal`);
  // Zurück in den Laden und kaufen
  await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.running = true; g.endDay(false); });
  await p.waitForFunction(() => window.__game.scene.isActive('Shop') && window.__game.scene.getScene('Shop').feier, null, { timeout: 30000 });
  await imLaden();
  await warte(() => !window.__game.scene.getScene('Shop').feier?.laeuft, null, 20000);
  await p.waitForTimeout(500);
  await auf('tab:extras');
  await auf(`e:${ding}`);
  await auf('kauf', 900);
  const s = await sv();
  v = await bild();
  check(s.extra[ding].dorf === 2 && !s.extra.wunschLaden.dorf && !v.zettel && !v.balken, `${key}: Nach dem Kauf ist der Zettel weg`, { w: s.extra.wunschLaden, z: v.zettel });
  if (ding === 'murmel') { await p.waitForTimeout(1500); await passt('Am Abend gekauft'); check(await spielen(), 'Auch am Abend kann man gleich spielen'); await fertig(); }
}

// ---------- 5. Alter Spielstand, alter Look ----------
console.log('== Alter Stand ==');
{
  const { extra, ...alt } = stand({ mode: 'markt', taler: 90000, upgrades: { s_milch: 1 } });
  await hinein({ ...alt, extra: undefined });
  await auf('tab:extras');
  await auf('e:murmel');
  v = await passt('Alter Spielstand');
  check(v.wahl === 'm:0' && !v.spots.spielen && am(v, 'kauf')?.an, 'Ein alter Spielstand beginnt ohne alles und kann kaufen', v.wahl);
}
await hinein(stand({ mode: 'hof', taler: 9000, upgrades: VOLL.hof, extra: { murmel: { hof: 3 }, fassade: { hof: 4 } } }), '?look=alt');
await auf('tab:extras');
await auf('e:murmel');
check(await spielen(), 'Alter Look: Die Tafel geht auf');
await tap(await treffer('los'), 0);
await warte(() => window.__murmel.state.kugeln[0]?.lauf > 3);
await shot('10_alt');
await fertig();
check(!(await kram()).bilder.length, 'Alter Look: Nichts bleibt liegen');

const fehlt = await p.evaluate(() => (window.__i18n?.missing ? [...(window.__i18n.missing.values?.() ?? window.__i18n.missing)] : []));
check(!fehlt.length, 'Keine fehlenden Texte', fehlt);
check(!errs.length, 'Keine Fehler in der Konsole', errs);
await b.close();
console.log(fails.length ? `\n${fails.length} FEHLER:\n - ${fails.join('\n - ')}` : '\nALLES OK');
process.exit(fails.length ? 1 : 0);
