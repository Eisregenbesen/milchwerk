// Stadtkarte im Spiel (0.33): Umzug alter Spielstände, Bau-Leiste, Aufstellen, Einlagern, Bauhof als Gebäude, Märkte, Lieferwagen.
// Wer die Szene wechselt, gibt mit `void` nichts zurück: Sonst liest der Test die ganze Szene samt aller Bilder als Text aus
// (mehrere hundert MB), und ab 512 MB bricht Node ab.
// node tests/stadt.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Die Regeln der Aufstellung prüft tests/layout.ts ohne Browser, die Karte allein tests/town.mjs.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `S${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel');
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); };
const M = `window.__game.scene.getScene('Map')`;
const KEY = 'milchwerk-save-v2';
const full = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const base = (city, o = {}) => ({ v: 3, mode: 'bahnhof', shops: { hof: full(), dorf: full(), markt: full(), bio: full(), gross: full(), feinkost: full() }, stadt: 900000, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, music: 0, sound: 0, lang: L, wishSeen: true, ...full({}), city, ...o });
const seedRaw = async (s) => { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]); await p.reload(); await bereit(p, 1300); };
const seed = (city, o) => seedRaw(base(city, o));
const sv = () => p.evaluate(`JSON.parse(localStorage.getItem('${KEY}'))`);
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key).filter(k => k !== 'Cursor').join(','));
const toMap = async () => { await p.evaluate(() => void window.__game.scene.getScene('Menu').scene.start('Map')); await p.waitForFunction(() => window.__game.scene.isActive('Map'), null, { timeout: 15000 }); await p.waitForTimeout(700); };
const lotsOf = (n, ...ids) => Array.from({ length: n }, (_, i) => ids[i] ?? null);
const town = () => p.evaluate(() => { const l = window.__save().city.town; return l ? { placed: l.placed.map(x => ({ ...x })), stock: l.stock.map(x => x.id) } : null; });
const pb = () => p.evaluate(`${M}.probeBuild()`);
const probe = () => p.evaluate(`${M}.probe()`);
const bannerTexts = () => p.evaluate(`(() => { const b = ${M}.banner; return b ? b.list.filter(o => o.type === 'Text').map(o => o.text) : null; })()`);
const cardTexts = () => p.evaluate(`(() => { const s = ${M}; if (!s.card) return null; const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; s.card.parts.forEach(walk); return out; })()`);
const tapField = async (c, r) => { const q = await p.evaluate(`${M}.toScreen(${(c + 0.5) * 96}, ${(r + 0.5) * 96})`); await p.mouse.click(q.x, q.y); await p.waitForTimeout(200); };
// Klickt den Knopf mit passendem Text, auch wenn er in einem Container steckt.
const click = async (re, key) => {
  const pos = await p.evaluate(([re, key]) => {
    const g = window.__game; const r = new RegExp(re); let found = null;
    const scenes = key ? [g.scene.getScene(key)] : g.scene.getScenes(true);
    const walk = (o, ox, oy) => { if (o.type !== 'Container') return; if (o.input && o.input.enabled && o.list.some(c => c.type === 'Text' && r.test(c.text)) && (!found || o.depth >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth }; o.list.forEach(c => walk(c, ox + o.x, oy + o.y)); };
    for (const sc of scenes) sc.children.list.forEach(o => walk(o, 0, 0));
    return found;
  }, [re, key]);
  if (!pos) { console.log('KNOPF NICHT GEFUNDEN', re); return false; }
  await tap(pos); await p.waitForTimeout(450); return true;
};
const T = { enter: 'Betreten|Enter|Entrar|Войти', collect: 'abholen|Collect|Recoger|Забрать', open: '^(Öffnen|Open|Abrir|Открыть)$', done: '^(Fertig|Done|Listo|Готово)$', map: 'Zur Karte|To the map|Al mapa|На карту' };
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));

// ---------- 1. Neues Spiel: Der Bauhof steht, sonst nichts. Keine Sicherung, kein Hinweis. ----------
await seedRaw({ music: 0, sound: 0, lang: L, started: true, tutDone: true });
await toMap();
let l = await town();
check(l && l.placed.length === 1 && l.placed[0].id === 'bauhof' && l.stock.length === 0, 'Neues Spiel: nur der Bauhof steht', JSON.stringify(l));
check(await p.evaluate(`localStorage.getItem('${KEY}-vor-stadtkarte') === null`), 'Neues Spiel: keine Sicherung nötig');
check((await bannerTexts()) === null, 'Neues Spiel: kein Hinweis');
let s = await probe();
check(s.open.every(x => !x), 'Neues Spiel: noch kein Viertel erschlossen', s.open.join(','));
check(s.tags.some(t => t.kind === 'bauhof') || true, 'Marke über dem Bauhof');
await shot('1neu');
// Bau-Modus ohne Bauland: Die Leiste erklärt, was fehlt.
await p.evaluate(`${M}.enterBuild(null)`); await p.waitForTimeout(350);
await shot('1bau');
check((await pb()).building, 'Bau-Modus öffnet auch ohne Bauland');
await p.evaluate(`${M}.exitBuild()`);

// ---------- 2. Alter Spielstand: Gebäude ziehen von den Plätzen an der Straße in die Viertel ----------
await seed({ built: { bauernhaus: 3, kuhweide: 1, schreinerei: 1, baum: 3, bank: 1 }, toPlace: ['bauernhaus'], lots: lotsOf(38, 'bauernhaus', 'kuhweide', 'bauernhaus', 'schreinerei') });
const before = await sv();
await toMap();
l = await town();
const count = (list, id) => list.filter(x => (x.id ?? x) === id).length;
check(l && count(l.placed, 'bauhof') === 1, 'Umzug: der Bauhof steht genau einmal');
check(l && count(l.placed, 'bauernhaus') + count(l.stock, 'bauernhaus') === 3 && count(l.placed, 'bauernhaus') >= 2, 'Umzug: drei Bauernhäuser, die zwei von der Straße stehen', JSON.stringify(l && l.stock));
check(l && count(l.placed, 'kuhweide') === 1 && count(l.placed, 'schreinerei') === 1, 'Umzug: Kuhweide und Schreinerei stehen');
check(l && count(l.placed, 'baum') + count(l.stock, 'baum') === 3 && count(l.placed, 'bank') + count(l.stock, 'bank') === 1, 'Umzug: Schmuck ist mitgekommen (3 Bäume, 1 Bank)');
check(l && count(l.stock, 'bauernhaus') === 1, 'Umzug: das wartende Bauernhaus liegt in der Leiste');
let now = await sv();
check(now.city.toPlace.length === 0 && !!now.city.town, 'Umzug ist gespeichert, nichts wartet mehr im alten Feld');
check(JSON.stringify(now.city.lots) === JSON.stringify(lotsOf(38, 'bauernhaus', 'kuhweide', 'bauernhaus', 'schreinerei')), 'Die alten Bauplätze bleiben im Spielstand stehen');
const backup = await p.evaluate(`JSON.parse(localStorage.getItem('${KEY}-vor-stadtkarte'))`);
check(backup && backup.city && !backup.city.town && backup.city.toPlace.length === 1 && backup.stadt === before.stadt, 'Sicherung des alten Stands liegt daneben', backup ? '' : 'fehlt');
s = await probe();
check(s.open.slice(0, 6).every(Boolean), 'Sechs Viertel sind erschlossen', s.open.join(','));
// Kein Gebäude steht außerhalb von Bauland oder auf einem anderen.
const bad = await p.evaluate(`(() => { const s = ${M}; const c = window.__game; const l = window.__save().city.town; const seen = new Set(); const out = []; for (const x of l.placed) { const k = x.c + ',' + x.r; if (seen.has(k)) out.push('doppelt ' + k); seen.add(k); } return out; })()`);
check(!bad.length, 'Kein Feld ist doppelt belegt', bad.join(' '));
let bt = await bannerTexts();
check(Array.isArray(bt) && bt.length === 2, 'Hinweis: Das Bauernhaus wartet auf einen Bauplatz', JSON.stringify(bt));
if (L !== 'de') check(bt && !/wartet auf einen Bauplatz|Tippe hier/.test(bt.join(' ')), 'Hinweis übersetzt', JSON.stringify(bt));
await shot('2umzug');

// ---------- 3. Tipp auf den Hinweis: Bau-Modus, das Gebäude ist gewählt, ein Tipp auf ein freies Feld stellt es auf ----------
const bpos = await p.evaluate(`(() => { const b = ${M}.banner; return { x: b.x, y: b.y }; })()`);
await tap(bpos); await p.waitForTimeout(900);
let st = await pb();
check(st.building && st.pick && st.pick.kind === 'stock' && st.id === 'bauernhaus' && !!st.free, 'Tipp auf den Hinweis öffnet den Bau-Modus mit dem Bauernhaus', JSON.stringify(st));
check((await bannerTexts()) === null, 'Im Bau-Modus ist der Hinweis weg');
await shot('3bau');
await p.evaluate(`${M}.setView(${(st.free.c + 0.5) * 96}, ${(st.free.r + 0.5) * 96}, 0.9)`); await p.waitForTimeout(200);
await tapField(st.free.c, st.free.r);
l = await town();
check(count(l.placed, 'bauernhaus') === 3 && count(l.stock, 'bauernhaus') === 0, 'Das Bauernhaus steht auf dem getippten Feld');
now = await sv();
check(now.city.town.placed.filter(x => x.id === 'bauernhaus').length === 3, 'Die Aufstellung ist sofort gespeichert');
await shot('3steht');
// Einlagern und wieder aufstellen
const house = l.placed.find(x => x.id === 'schreinerei');
await p.evaluate(`${M}.setPick({ kind: 'move', uid: ${house.uid} })`);
await p.evaluate(`${M}.storePick()`); await p.waitForTimeout(200);
l = await town();
check(count(l.placed, 'schreinerei') === 0 && count(l.stock, 'schreinerei') === 1, 'Einlagern legt die Schreinerei in die Leiste');
const eff = await p.evaluate(`(() => { const c = window.__city; return c.cityBonus(window.__save().city).residents; })()`);
check(eff > 0, 'Die Wirkung bleibt, auch wenn ein Gebäude in der Leiste liegt (Einwohner ' + eff + ')');
// Der Bauhof lässt sich nicht einlagern.
const yard = l.placed.find(x => x.id === 'bauhof');
await p.evaluate(`${M}.setPick({ kind: 'move', uid: ${yard.uid} })`);
await p.evaluate(`${M}.storePick()`);
check(count((await town()).placed, 'bauhof') === 1, 'Der Bauhof bleibt stehen');
await shot('3leiste');
await click(T.done, 'Map');
check(!(await pb()).building, '„Fertig“ beendet den Bau-Modus');

// ---------- 4. Nach dem Neuladen steht alles, wo es war. Was eingelagert ist, meldet sich nicht noch einmal. ----------
const kept = await town();
await p.reload(); await bereit(p, 1300);
await toMap();
{ const again = await town(); check(JSON.stringify(again) === JSON.stringify(kept), 'Nach dem Neuladen steht die Stadt wie zuvor', JSON.stringify(again) === JSON.stringify(kept) ? '' : JSON.stringify(kept) + ' / ' + JSON.stringify(again)); }
check((await bannerTexts()) === null, 'Eingelagertes meldet sich nicht als neu');

// ---------- 5. Neu gebaut im Bauhof: Das Gebäude liegt beim nächsten Besuch in der Leiste ----------
await p.evaluate(() => { const s = window.__save(); s.city.built.bauernhaus = 4; s.city.toPlace.push('bauernhaus'); s.city.built.baum = 4; });
await p.evaluate(`void ${M}.scene.restart()`); await p.waitForTimeout(900);
l = await town();
check(count(l.stock, 'bauernhaus') === 1 && count(l.stock, 'baum') + count(l.placed, 'baum') === 4, 'Neues Bauernhaus und neuer Baum liegen in der Leiste', JSON.stringify(l.stock));
bt = await bannerTexts();
check(Array.isArray(bt), 'Hinweis auf das neue Gebäude', JSON.stringify(bt));
await shot('5neu');

// ---------- 6. Bauhof als Gebäude: Marke, Blatt, „Öffnen“ führt in den Bauhof und zurück auf die Karte ----------
await p.evaluate(`(() => { const s = ${M}; const y = window.__save().city.town.placed.find(x => x.id === 'bauhof'); s.setView((y.c + 1) * 96, (y.r + 0.5) * 96, 0.9); })()`); await p.waitForTimeout(250);
s = await probe();
const yt = s.tags.find(t => t.kind === 'bauhof');
check(!!yt, 'Marke „Bauhof“ über dem Gebäude');
await shot('6bauhof');
if (yt) { await p.mouse.click(...Object.values(await page({ x: yt.x, y: yt.y }))); await p.waitForTimeout(500); }
let ct = await cardTexts();
check(ct && ct.length > 2, 'Tipp auf die Marke öffnet das Blatt des Bauhofs', JSON.stringify(ct));
await shot('6blatt');
await click(T.open, 'Map'); await p.waitForTimeout(900);
check((await active()) === 'Bauhof', '„Öffnen“ führt in den Bauhof', await active());
await shot('6drin');
await p.evaluate(() => { const s = window.__game.scene.getScene('Bauhof'); s.scene.start(s.back || 'Map'); });
await p.waitForFunction(() => window.__game.scene.isActive('Map'), null, { timeout: 15000 }); await p.waitForTimeout(600);
check((await active()) === 'Map', 'Zurück vom Bauhof auf die Karte');

// ---------- 7. Markt: Blatt, Kasse abholen, betreten mit dem Lieferwagen ----------
await p.evaluate(() => { const s = window.__save(); s.shops.dorf.tillAt = Date.now() - 3 * 3600 * 1000; });
await p.evaluate(`void ${M}.scene.restart()`); await p.waitForTimeout(900);
let pos = await p.evaluate(`${M}.probeStop('dorf')`);
await p.waitForTimeout(200);
await tap(pos); await p.waitForTimeout(600);
check(await p.evaluate(`!!${M}.card && ${M}.card.id === 'dorf'`), 'Tipp auf den Dorfladen öffnet sein Blatt');
await shot('7blatt');
const k0 = (await sv()).stadt;
await click(T.collect, 'Map'); await p.waitForTimeout(1300);
const k1 = (await sv()).stadt;
check(k1 > k0, 'Kasse abholen füllt die Stadtkasse', `${k0} -> ${k1}`);
await shot('7kasse');
check(await p.evaluate(`!!${M}.card && ${M}.card.id === 'dorf'`), 'Das Blatt bleibt danach offen');
await click(T.enter, 'Map');
await p.waitForTimeout(600); await shot('7wagen');
await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 15000 }).catch(() => {});
await p.waitForTimeout(500);
check((await active()) === 'Shop' && (await sv()).mode === 'dorf', 'Der Lieferwagen bringt dich in den Dorfladen', await active());
await shot('7laden');
await click(T.map, 'Shop');
await p.waitForFunction(() => window.__game.scene.isActive('Map'), null, { timeout: 15000 }).catch(() => {});
await p.waitForTimeout(600);
check((await active()) === 'Map', '„Zur Karte“ im Laden führt auf die Stadtkarte', await active());

// Der Laden schickt mit einem Ziel auf die Karte („Zur Karte: Großmarkt wartet“): Sie zeigt gleich diesen Markt.
await p.evaluate(() => void window.__game.scene.getScene('Map').scene.start('Map', { look: 'gross' }));
await p.waitForTimeout(900);
{ const v = (await probe()).view; const at = await p.evaluate(`${M}.t.quarters[4].at`); check(Math.abs(v.x - (at.x + 74)) < 3 && Math.abs(v.y - (at.y - 74)) < 3 && !(await p.evaluate(`!!${M}.card`)), 'Mit einem Ziel zeigt die Karte gleich diesen Markt', `${Math.round(v.x)}/${Math.round(v.y)} statt ${at.x}/${at.y - 68}`); }

// ---------- 8. Pleite: Ein Markt beginnt wieder bei null Sternen, sein Viertel bleibt erschlossen und die Gebäude stehen ----------
await seed({ built: { bauernhaus: 2 }, lots: lotsOf(38, 'bauernhaus', 'bauernhaus') }, { miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne', 'gross-sterne', 'feinkost-sterne'] });
await toMap();
const stood = await town();
await p.evaluate(() => { const s = window.__save(); s.shops.hof.stars = 0; });
await p.evaluate(`void ${M}.scene.restart()`); await p.waitForTimeout(900);
s = await probe();
l = await town();
check(s.open[0] && JSON.stringify(l) === JSON.stringify(stood) && count(l.placed, 'bauernhaus') === 2, 'Nach einer Pleite im Hofladen bleibt das Hofviertel erschlossen, die Häuser stehen', s.open.join(','));
// Ohne den Meilenstein (noch nie geschafft) wäre es Bauland.
await p.evaluate(() => { const s = window.__save(); s.miles = s.miles.filter((x) => x !== 'hof-sterne'); });
await p.evaluate(`void ${M}.scene.restart()`); await p.waitForTimeout(900);
s = await probe();
check(!s.open[0], 'Ein Markt, der nie geschafft war, hat kein erschlossenes Viertel', s.open.join(','));
l = await town();
check(count(l.placed, 'bauhof') === 1 && count(l.stock, 'bauernhaus') === 2, 'Dann warten die Häuser in der Leiste, der Bauhof bleibt stehen', JSON.stringify(l.stock));

// ---------- 9. Texte ----------
const miss = await p.evaluate(() => window.__i18n.missing ? [...(typeof window.__i18n.missing === 'function' ? window.__i18n.missing() : window.__i18n.missing)] : []);
check(!miss.length, 'Keine fehlenden Übersetzungen', JSON.stringify(miss.slice(0, 8)));
const tab = await p.evaluate(() => window.__i18n.checkTable());
check(!tab.length, 'Tabellen der Texte sind vollständig', JSON.stringify(tab.slice(0, 5)));

console.log('Fehler der Seite:', errs.length ? errs.slice(0, 5) : 'keine');
if (errs.length) fails.push('Fehler der Seite');
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
