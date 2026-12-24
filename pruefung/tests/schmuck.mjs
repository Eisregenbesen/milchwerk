// Belohnungen für Erfolge (0.60): Schmuck für Jacki und den Hofladen.
// 1. Alter Stand ohne Schmuck: Beim Start auf der Karte sagt ein Schild die verdienten Stücke an, genau einmal.
// 2. Erfolge → „Schmuck“ (mit rotem Punkt für Neues): Kacheln je Art, gesperrte Stücke sagen, ab wie vielen Erfolgen.
//    Hut, Halsschmuck, Markise und Schild anlegen: Jacki in der Vorschau und der Hofladen auf der Karte ändern sich sofort.
//    „Zurück“ führt zu den Erfolgen, der Punkt ist weg. Kein Text ragt hinaus, keine fehlenden Übersetzungen.
// 3. Neu laden: Der Schmuck bleibt, die Kuh im Titelbild trägt ihn auch.
// 4. Mit `?titel` fahren keine Tafeln für Stücke ein.
//   node tests/schmuck.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (Sm<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden, bereit } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `Sm${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = 'file:///home/user/milchwerk/dist-single/index.html';
await p.goto(URL0);
await p.waitForTimeout(800);
const KEY = 'milchwerk-save-v2';
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 450) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor'));
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const seed = (s, url = URL0) => laden(p, KEY, s, { url, ms: 1400 });
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const tr = (de, ...a) => p.evaluate(([de, a]) => window.__schmuck.tr(de, ...a), [de, a]);
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  const s = window.__game.scene.getScene(sc);
  const hit = (o) => o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re, 'i').test(t.text));
  let found = null;
  const walk = (o, ox, oy) => { if (hit(o) && (!found || (o.depth ?? 0) >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth ?? 0, dot: o.list.some((c) => c.type === 'Arc') }; if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  s.children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const press = async (scene, text) => { const o = await btn(scene, `^${esc(text)}$`); check(!!o, `Knopf „${text}“ in ${scene}`); if (o) await tap(o, 600); return !!o; };
const mapReady = async () => { await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5), 20000); await p.waitForTimeout(900); };
const toMap = async () => {
  await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') || window.__game.scene.isActive('Menu')), 20000);
  if ((await active()).includes('Menu')) await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map'));
  await mapReady();
};
/** Texte des Schilds, das gerade zu sehen ist (seit 0.96 kommt eins nach dem anderen). */
const toastTexts = (scene) => p.evaluate((sc) => window.__game.scene.getScene(sc).children.list.filter((o) => o.name === 'meldung').flatMap((c) => c.list.filter((t) => t.type === 'Text').map((t) => t.text)), scene);
/** Sammelt die Texte aller Schilder ein, bis keins mehr wartet oder `bis` erscheint. */
const alleToasts = async (scene, bis = '') => {
  const out = [];
  await waitFor(async () => {
    out.push(...(await toastTexts(scene)));
    return (bis && out.includes(bis)) || !(await p.evaluate((sc) => window.__feier.laeuft(window.__game.scene.getScene(sc)), scene));
  }, 25000);
  return [...new Set(out)];
};
/** Texte ab einer Tiefe, die über den Bildrand ragen. */
const outside = (scene, depth) => p.evaluate(([sc, depth]) => {
  const s = window.__game.scene.getScene(sc);
  const W = s.scale.width, H = s.scale.height;
  const out = [];
  const walk = (o, d) => { const dd = Math.max(d, o.depth || 0); if (o.type === 'Text' && o.visible && o.text && dd >= depth && dd < 7000) { const bb = o.getBounds(); if (bb.x < 4 || bb.right > W - 4 || bb.y < 0 || bb.bottom > H) out.push({ t: o.text.slice(0, 30), x: Math.round(bb.x), r: Math.round(bb.right), y: Math.round(bb.y), b: Math.round(bb.bottom) }); } if (o.type === 'Container') o.list.forEach((c) => walk(c, dd)); };
  s.children.list.forEach((o) => walk(o, 0));
  return out;
}, [scene, depth]);
const hits = () => p.evaluate(() => window.__schmuck.hits.map((h) => ({ ...h })));
const hit = async (art, id) => (await hits()).find((h) => h.art === art && h.id === id);
/** Schlüssel der Jacki-Bilder in einer Szene (auch in Containern). */
const jackiKeys = (scene) => p.evaluate((sc) => {
  const out = [];
  const walk = (o) => { if (o.type === 'Image' && /^(fig_jacki_|cow|town_jacki_0)/.test(o.texture.key)) out.push(o.texture.key); if (o.type === 'Container') o.list.forEach(walk); };
  window.__game.scene.getScene(sc).children.list.forEach(walk);
  return out;
}, scene);

const base = { music: 0, sound: 0, lang: L };
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'];
const story = { prolog: 'gesehen', later: 0, moments: [...MOMENTS, 'wache'], notes: [], cards: ['k1'], handover: 99 };
const shop = (o) => ({ day: 20, stars: 30, seen: 15, taler: 5000, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), friends: {}, wishSeen: true, ...o });
const ids = await p.evaluate(() => window.__schmuck.erfolgeIds);
/** Bilder von Markise und Schild am Hofladen: rot und Kuhfleck, dann blau und Herz. */
const NORMAL = 'markise_0:b/schild_0:b', GEPUTZT = 'markise_1:b/schild_1:b';
/** Stand nach dem Hofladen, im Dorfladen, mit `n` Erfolgen. Ohne Schmuck wie vor 0.60. */
const oldSave = (n) => ({
  v: 3, mode: 'dorf', shops: { hof: shop({}) }, stadt: 50000, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 5, sahneSpent: 0, perks: {},
  erfolge: ids.slice(0, n), tutDone: true, won: false, marktOpen: true, hubSeen: true, ...base, ...shop({ stars: 12 }),
  city: { built: { kuhweide: 1, wachhaus: 1 }, lots: Array.from({ length: 38 }, (_, i) => ['kuhweide', 'wachhaus'][i] ?? null), goals: [true], feste: [], kampf: { seen: true } },
  story,
});

// ---------- 1. Alter Stand: verdiente Stücke werden angesagt ----------
await seed(oldSave(30));
await toMap();
let s = await sv();
const n = s.erfolge.length;
const want = await p.evaluate((n) => window.__schmuck.rewardsAt(n), n);
check(n >= 30 && want >= 10, 'Stand mit mindestens 30 Erfolgen', { n, want });
check(s.look && s.look.hut === '' && s.look.hals === 'glocke' && s.look.markise === 'rot' && s.look.schild === 'fleck', 'alter Stand trägt das Gewohnte', s.look);
const head = await tr('Neue Belohnungen');
let tt = await alleToasts('Map', head);
s = await sv();
check(s.look.told === want, 'alle verdienten Stücke sind angesagt', { told: s.look.told, want });
check(tt.includes(head) && tt.includes(await tr('{0} Stücke im Schmuck', want)), 'Schild: neue Belohnungen mit Zahl', tt);
await p.waitForTimeout(400);
await shot('1_tafel');
check((await p.evaluate(() => window.__game.scene.getScene('Map').hofTexture())) === 'tb_map_hof', 'Hofladen auf der Karte wie gewohnt', await p.evaluate(() => window.__game.scene.getScene('Map').hofTexture()));
await p.goto(URL0); await bereit(p, 1400);
await toMap();
tt = await alleToasts('Map');
check(!tt.includes(head) && !tt.some((t) => t.startsWith((head || 'x').slice(0, 4)) && t !== head), 'nach neuem Laden keine Tafel mehr', tt);

// ---------- 2. Erfolge → Schmuck ----------
const M = "window.__game.scene.getScene('Map')";
await p.evaluate(`${M}.openMenu(false)`); await p.waitForTimeout(400);
const eb = await p.evaluate(`${M}.hubBtns.find((x) => x.kind === 'menu' && x.id === 'erfolge')`);
check(!!eb, 'Erfolge im Menü der Karte');
await tap(eb, 700);
const sbText = await tr('Schmuck');
let sb = await btn('Map', `^${esc(sbText)}$`);
check(!!sb && sb.dot, 'Erfolge: Knopf „Schmuck“ mit rotem Punkt', sb);
check(!!(await btn('Map', `^${esc(await tr('Fertig'))}$`)), 'Erfolge: „Fertig“ steht daneben');
check(!(await outside('Map', 5000)).length, 'Erfolge mit zwei Knöpfen: Text passt ins Bild', await outside('Map', 5000));
await shot('2_erfolge');
await tap(sb, 800);
check(await p.evaluate(() => window.__schmuck.state.open), 'Tafel „Schmuck“ ist offen');
let hs = await hits();
check(hs.length === 23, '23 Kacheln (7 Hüte, 5 Halsschmuck, 6 Markisen, 5 Schilder)', hs.length);
check(hs.filter((h) => h.open).length === want + 4, 'freie Kacheln: die vier gewohnten und alle verdienten', { open: hs.filter((h) => h.open).length, want });
check(!(await hit('hut', 'krone')).open && (await hit('hut', 'stroh')).open, 'Krone gesperrt, Strohhut frei');
s = await sv();
check(s.look.peek === want, 'Öffnen merkt sich, was gesehen ist', s.look.peek);
check(!(await outside('Map', 5000)).length, 'Schmuck: Text passt ins Bild', await outside('Map', 5000));
await shot('3_schmuck');
// Gesperrtes Stück
await tap(await hit('hut', 'krone'), 300);
const lockText = await p.evaluate(() => window.__schmuck.state.locked);
check(lockText === (await tr('Ab {0} Erfolgen', ids.length)), 'gesperrte Krone sagt, ab wie vielen Erfolgen', lockText);
check((await sv()).look.hut === '', 'gesperrtes Stück wird nicht angelegt');
await p.waitForTimeout(1400);
// Anlegen
await tap(await hit('hut', 'stroh'), 700);
s = await sv();
check(s.look.hut === 'stroh' && (await stored()).look.hut === 'stroh', 'Strohhut angelegt und gespeichert', s.look);
check((await jackiKeys('Map')).some((k) => k.includes('~stroh~glocke')), 'Jacki in der Vorschau trägt den Strohhut', await jackiKeys('Map'));
await tap(await hit('hals', 'halstuch'), 700);
await tap(await hit('markise', 'blau'), 700);
await tap(await hit('schild', 'herz'), 700);
s = await sv();
check(s.look.hals === 'halstuch' && s.look.markise === 'blau' && s.look.schild === 'herz', 'Halstuch, blaue Markise und Herz angelegt', s.look);
check((await jackiKeys('Map')).some((k) => k.includes('~stroh~halstuch')), 'Vorschau: Jacki mit Hut und Halstuch', await jackiKeys('Map'));
const hk = await p.evaluate(() => window.__game.scene.getScene('Map').hofTexture());
check(hk === GEPUTZT, 'Hofladen auf der Karte hat sofort Markise und Schild', hk);
check(!(await outside('Map', 5000)).length, 'Schmuck nach dem Anlegen: Text passt ins Bild', await outside('Map', 5000));
await shot('4_angelegt');
// Zurück zu den Erfolgen, kein Punkt mehr
await press('Map', await tr('Zurück'));
check(!(await p.evaluate(() => window.__schmuck.state.open)), '„Zurück“ schließt den Schmuck');
sb = await btn('Map', `^${esc(sbText)}$`);
check(!!sb && !sb.dot, 'wieder bei den Erfolgen, ohne roten Punkt', sb);
await press('Map', await tr('Fertig'));
await p.evaluate(`${M}.closeCard?.(false)`); await p.waitForTimeout(300);
// Hofladen auf der Karte ansehen
await p.evaluate(`(() => { const m = ${M}; const q = m.t.quarters.find((x) => x.market === 'hof'); m.goQuarter(m.t.quarters.indexOf(q)); })()`).catch(() => 0);
await p.waitForTimeout(2200);
await shot('5_hofladen');

// ---------- 3. Neu laden: Schmuck bleibt, auch im Titelbild ----------
await p.goto(URL0); await bereit(p, 1400);
await toMap();
check((await p.evaluate(() => window.__game.scene.getScene('Map').hofTexture())) === GEPUTZT, 'nach neuem Laden: Hofladen mit Schmuck');
s = await sv();
check(s.look.hut === 'stroh' && s.look.hals === 'halstuch', 'nach neuem Laden: Jacki trägt den Schmuck', s.look);
await p.evaluate(() => window.__game.scene.getScene('Map').scene.start('Menu'));
await waitFor(async () => (await active()).includes('Menu'), 6000);
await p.waitForTimeout(1200);
const cows = await jackiKeys('Menu');
check(cows.some((k) => /^town_jacki_0z?~stroh~halstuch$/.test(k)), 'Titelbild: Jacki mit Strohhut und Halstuch', cows);
await shot('6_titel');

// ---------- 4. Mit ?titel keine Tafeln für Stücke ----------
await seed(oldSave(12), URL0 + '?titel');
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Menu')), 15000);
await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map'));
await mapReady();
tt = await alleToasts('Map');
s = await sv();
check(!tt.includes(head) && s.look.told === 0, 'mit ?titel keine Tafel und nichts angesagt', { tt, told: s.look.told });

const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(!miss.length, 'keine fehlenden Übersetzungen', miss);
console.log('missing', JSON.stringify(miss));
console.log('errors', JSON.stringify(errs));
await b.close();
if (errs.length) console.log('FEHLER Seitenfehler', errs.length);
if (fails.length || errs.length) { console.log(`FEHLER (${fails.length}):`, fails.join(' | ')); process.exit(1); }
console.log('ALLES OK');
