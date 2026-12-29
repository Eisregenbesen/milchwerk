// Milchwerk (0.30): Bauanzeige auf der Karte, Bauen im Bauhof, Wirkung auf alle Märkte, Fest, freies Weiterspielen.
// node tests/werk.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `W${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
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
const full = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const base = (city, o = {}) => ({ v: 3, mode: 'bahnhof', shops: { hof: full(), dorf: full(), markt: full(), bio: full(), gross: full(), feinkost: full() }, stadt: 2400000, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: true, music: 0, sound: 0, lang: L, wishSeen: true, ...full({}), city, ...o });
const seed = async (city, o) => { await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, base(city, o)); await p.reload(); await bereit(p, 1300); };
const C = (code) => p.evaluate(`(() => { const c = window.__city; const s = window.__save(); ${code} })()`);
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key).filter(k => k !== 'Cursor').join(','));
// Die Stadtkarte zeichnet beim ersten Öffnen nach dem Laden ihren Boden (gut eine Sekunde). Das Fest kommt kurz danach.
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 15000 }); await p.waitForTimeout(600); };
// Das Fest kommt kurz nach dem Öffnen der Karte. Mit der Software-Grafik im Test dauert das länger als auf einem Gerät.
const festReady = async () => { await p.waitForFunction(() => !!window.__game.scene.getScene('Map').festBox, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(700); };
const toMap = async () => { await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Map')); await mapReady(); };
const lotsOf = (n, ...ids) => Array.from({ length: n }, (_, i) => ids[i] ?? null);
const sheetTexts = (what) => p.evaluate(`(() => { const s = ${M}; const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`);
const cardTexts = () => sheetTexts(`${M}.card && ${M}.card.parts`);
const festTexts = () => sheetTexts(`${M}.festBox`);
const bandSchneiden = async () => {
  await tap(await p.evaluate(`${M}.festGo`));
  await p.waitForFunction(() => window.__game.scene.getScene('Map').children.getByName('fest:weiter')?.input?.enabled);
};
const tapHit = async (kind, id) => {
  const pos = await p.evaluate(`${M}.probeStop('${id}')`); await p.waitForTimeout(250);
  if (!pos) { console.log('HIT NOT FOUND', kind, id); return false; }
  await tap(pos); await p.waitForTimeout(600); return true;
};
// Knopf mit passendem Text in einer Szene antippen (wie in bahn.mjs)
const click = async (re, key) => {
  const pos = await p.evaluate(([re, key]) => {
    const g = window.__game; const r = new RegExp(re); let found = null;
    const scenes = key ? [g.scene.getScene(key)] : g.scene.getScenes(true);
    const walk = (o, ox, oy) => { if (o.type !== 'Container') return; if (o.input && o.input.enabled && o.list.some(c => c.type === 'Text' && r.test(c.text)) && (!found || o.depth >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth }; o.list.forEach(c => walk(c, ox + o.x, oy + o.y)); };
    for (const sc of scenes) sc.children.list.forEach(o => walk(o, 0, 0));
    return found;
  }, [re, key]);
  if (!pos) { console.log('BUTTON NOT FOUND', re); return false; }
  await tap(pos); await p.waitForTimeout(500); return true;
};
const T = {
  bauhof: { de: 'Zum Bauhof', en: 'To the builder’s yard', es: 'Al almacén de obras', ru: 'На стройдвор' }[L],
  weiter: { de: 'Weiterspielen', en: 'Keep playing', es: 'Seguir jugando', ru: 'Играть дальше' }[L],
  nochmal: { de: 'Fest noch einmal', en: 'Celebrate again', es: 'Celebrar otra vez', ru: 'Ещё раз отпраздновать' }[L],
  steht: { de: 'Das Milchwerk steht!', en: 'The Milchwerk is built!', es: '¡El Milchwerk está construido!', ru: 'Milchwerk построен!' }[L],
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Große Stadt aus dem Stadt-Test, ohne Milchwerk
const BIG = {
  built: { bauernhaus: 4, reihenhaus: 6, wohnblock: 8, schule: 1, kuehlhaus: 1, depot: 1, bank: 1, schreinerei: 1, ziegelei: 1, stahlwerk: 1, gaertnerei: 1, betonwerk: 1, glashuette: 1, stellwerk: 1, brunnen: 1, rathaus: 1, wasserturm: 1, riesenrad: 1, baum: 20, laterne: 20, beet: 12, sitzbank: 12 },
  toPlace: [],
  lots: lotsOf(38, 'bauernhaus', 'bauernhaus', 'reihenhaus', 'schule', 'kuehlhaus', 'depot', 'bank', 'schreinerei', 'ziegelei', 'stahlwerk', 'gaertnerei', 'betonwerk', 'brunnen', 'rathaus', 'wasserturm', 'wohnblock', 'wohnblock', 'wohnblock', 'reihenhaus', 'reihenhaus', 'reihenhaus', 'reihenhaus', 'reihenhaus', 'bauernhaus', 'bauernhaus', 'wohnblock', 'wohnblock', 'wohnblock', 'wohnblock', 'wohnblock', 'glashuette', 'stellwerk', 'riesenrad'),
};

// ---------- 1. Erreichbar: Mit Hochhäusern reicht es bis zur Milchmetropole ----------
let c = await C(`
  // Deko hat seit 0.36 keine Obergrenze mehr: Hier zählt, was ein alter Stand höchstens haben konnte.
  const max = { baum: 20, laterne: 20, beet: 12, sitzbank: 12 }; for (const d of c.BUILDINGS) if (d.kind === 'wohnen') max[d.id] = d.max;
  const t = c.fixCity({ built: { ...max, brunnen: 1, rathaus: 1, wasserturm: 1, riesenrad: 1 } });
  const b = c.cityBonus(t);
  return { residents: b.residents, rank: b.rank, need: c.GOALS[6].residents, top: c.RANKS.length - 1, min: t.rankMin };`);
check(c.residents >= c.need, 'Die Einwohner für das letzte Viertel-Ziel sind erreichbar', JSON.stringify(c));
// Seit 0.34 zählt der Rang die erfüllten Viertel-Ziele. Ein Stand von davor behält, was er hatte: Aus dem höchsten alten Rang wird der höchste neue.
check(c.rank === c.top && c.min === c.top, 'Alter Stand an der Spitze bleibt Milchmetropole', JSON.stringify(c));

// ---------- 2. Noch nicht gebaut, Großstadt: Karte zeigt, was fehlt ----------
await seed(BIG);
await toMap();
let w = await p.evaluate(`${M}.src.werk()`);
// Der alte Stand hat sechs Märkte geschafft und den siebten eröffnet: Sechs Viertel-Ziele gelten als erfüllt (Metropole), das letzte fehlt.
check(!w.built && w.rank === 6 && w.need === 7 && w.parts.length === 7, 'Stand des Werks vor dem letzten Viertel-Ziel', JSON.stringify({ rank: w.rank, need: w.need, parts: w.parts.length }));
await tapHit('stop', 'werk');
let t = await cardTexts();
check(t.some(x => /(^|\D)1[.,\s]500[.,\s]000(\D|$)/.test(x)), 'Karte nennt den Preis', '');
check(t.filter(x => / 0\/1$/.test(x)).length === 7, 'Sieben Teile, keins angeliefert', t.filter(x => /\/1$/.test(x)).join(' | '));
check(t.includes(T.bauhof), 'Knopf zum Bauhof', JSON.stringify(t.slice(-4)));
await shot('1fehlt');
await p.evaluate(`${M}.closeCard(false)`);

// ---------- 3. Milchmetropole, Bauplan liegt aus, zwei Teile da ----------
await seed({ ...BIG, built: { ...BIG.built, hochhaus: 4 }, lots: BIG.lots.map((x, i) => x ?? (i < 37 ? 'hochhaus' : null)).map((x, i) => (i >= 33 && i < 37 ? 'hochhaus' : x)), plans: ['milchwerk'], progress: { milchwerk: [1, 1, 0, 0, 0, 0, 0] } });
await toMap();
w = await p.evaluate(`${M}.src.werk()`);
check(w.rank === 7 && w.planned && w.parts.filter(q => q.have >= q.need).length === 2, 'Milchmetropole, Bauplan liegt aus, zwei Teile da', JSON.stringify({ rank: w.rank, planned: w.planned }));
await tapHit('stop', 'werk');
t = await cardTexts();
check(t.filter(x => / 1\/1$/.test(x)).length === 2, 'Karte zeigt zwei fertige Teile', '');
await shot('2plan');
await click(`^${esc(T.bauhof)}$`, 'Map'); await p.waitForTimeout(900);
check((await active()).includes('Bauhof'), 'Knopf führt in den Bauhof', await active());

// ---------- 4. Bauen: Das Milchwerk wirkt auf alle Märkte ----------
await C(`const d = c.building('milchwerk'); s.city.progress.milchwerk = d.parts.map(q => q.n); if (!s.city.plans.includes('milchwerk')) s.city.plans.push('milchwerk');`);
for(const stage of [1,2]){
  const a=await C(`window.__game.scene.getScene('Bauhof').construct(c.building('milchwerk'));return [s.city.werkBau,s.city.built.milchwerk??0];`);
  check(a[0]===stage && a[1]===0,'Bauetappe '+stage+' ohne Vorabbonus',a);
  await p.waitForTimeout(1000);
}
const before = await C(`return { b: c.cityBonus(s.city), sahne: s.sahne };`);
c = await C(`const d = c.building('milchwerk'); const B = window.__game.scene.getScene('Bauhof'); B.construct(d); return { built: s.city.built.milchwerk, toPlace: s.city.toPlace, b: c.cityBonus(s.city), sahne: s.sahne, miles: s.miles };`);
check(c.built === 1 && !c.toPlace.includes('milchwerk'), 'Milchwerk gebaut, braucht keinen Bauplatz', JSON.stringify(c.toPlace));
const up = Object.keys(c.b.market).map(m => Math.round((c.b.market[m] - before.b.market[m]) * 100));
check(up.every(x => x === 25), 'Alle Märkte +25 %', up.join(' '));
check(Math.round((c.b.shelfLife - before.b.shelfLife) * 100) === 30, 'Ware hält 30 % länger', `${before.b.shelfLife} -> ${c.b.shelfLife}`);
check(c.sahne > before.sahne, 'Sahne-Punkte für das Wahrzeichen', `${before.sahne} -> ${c.sahne}`);
await p.waitForTimeout(2500);
const hint = await p.evaluate(() => window.__game.scene.getScene('Bauhof').children.list.filter(o => o.type === 'Container' && o.depth === 7000).flatMap(c => c.list.filter(o => o.type === 'Text').map(o => o.text)));
check(!hint.some(x => /Karte|map|mapa|карте/.test(x)), 'Kein Hinweis auf einen Bauplatz', JSON.stringify(hint));
await shot('3gebaut');

// ---------- 5. Zurück auf die Karte: das Fest ----------
await click('^(Zurück|Back|Volver|Назад)$', 'Bauhof'); await mapReady(); await festReady();
check((await active()).includes('Map'), 'Zurück auf der Karte', await active());
let ft = await festTexts();
check(ft.includes(T.steht), 'Fest erscheint', JSON.stringify(ft.slice(0, 3)));
check(await p.evaluate(`${M}.busy`), 'Karte ruht während des Fests');
await shot('4fest');
await bandSchneiden();
await click(`^${esc(T.weiter)}$`, 'Map'); await p.waitForTimeout(500);
check(!(await p.evaluate(`${M}.festBox`)) && !(await p.evaluate(`${M}.busy`)), 'Weiterspielen schließt das Fest');
check(await C(`return s.city.fest;`), 'Fest ist gemerkt');
check((await p.evaluate(`JSON.parse(localStorage.getItem('milchwerk-save-v2')).city.fest`)) === true, 'Fest ist gespeichert');
await toMap();
check(!(await p.evaluate(`${M}.festBox`)), 'Kein zweites Fest beim nächsten Besuch');
await p.evaluate(`${M}.probeStop('werk')`); await p.waitForTimeout(400);
await shot('5fertig');
await tapHit('stop', 'werk');
t = await cardTexts();
check(t.includes(T.nochmal) && t.length > 5, 'Karte des fertigen Werks', JSON.stringify(t.slice(2, 6)));
await shot('6karte');
await click(`^${esc(T.nochmal)}$`, 'Map'); await p.waitForTimeout(700);
check((await festTexts()).includes(T.steht), 'Fest noch einmal');
await bandSchneiden();
await click(`^${esc(T.weiter)}$`, 'Map'); await p.waitForTimeout(400);

// ---------- 6. Drehen während des Fests ----------
await seed({ ...BIG, built: { ...BIG.built, milchwerk: 1 } });
await toMap();
await festReady();
check((await festTexts()).includes(T.steht), 'Alter Stand mit Milchwerk: Fest kommt einmal');
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1500); await festReady();
check((await festTexts()).includes(T.steht), 'Nach dem Drehen ist das Fest noch da');
await shot('7gedreht');
await bandSchneiden();
await click(`^${esc(T.weiter)}$`, 'Map'); await p.waitForTimeout(400);
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1200);

const miss = await p.evaluate(`[...window.__i18n.missing]`); const table = await p.evaluate(`window.__i18n.checkTable()`);
console.log('missing', miss, 'table', table);
console.log('errors', errs);
check(!miss.length && !table.length && !errs.length, 'Texte und Fehler');
console.log(fails.length ? `FEHLER ${fails.length}: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
