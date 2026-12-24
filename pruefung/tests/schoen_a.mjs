// Schöne Stadt auf der Karte, Teil A (seit 0.99.13): Fassade (B1), Anbauten am Milchwerk (B4), Glanz der Viertel (B5), ihre Feiern (Rest von C2).
// 1. Die Orte: Auf keinem Brunnenfeld kann je gebaut werden, Laternen und Masten stehen auf der Straße, die Felder der Seilbahn bleiben frei.
// 2. Der goldene Punkt zeigt einmal zur „Schönen Stadt“. 3. Alle Anbauten und alle Stufen über das Blatt: Geld genau einmal ab, Einnahmen gleich, gefeiert am
// Ort, danach steht es da. Drehen mitten in der Feier. 4. Neu geladen steht alles wieder. 5. „Hinfliegen“ fliegt nur. Tipp auf den Zeppelin, Turmuhr mit
// echter Zeit und Muh zur vollen Stunde. 6. Merken, und der Tipp auf den Balken führt zum Blatt. 7. Fassade an allen Märkten, auch mit anderem Look, am Festtag,
// mit Pokal. 8. Volle Ausstattung bei Nacht, mit „Weniger Bewegung“.
//   node tests/schoen_a.mjs <port|land|lang> <de|en|es|ru>     Bilder nach /tmp/t (Sa<p|l|n>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VPS = { port: { width: 720, height: 1280 }, land: { width: 1280, height: 720 }, lang: { width: 720, height: 1560 } };
const VP = VPS[fmt];
const tag = `Sa${{ port: 'p', land: 'l', lang: 'n' }[fmt]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP, timezoneId: 'Europe/Berlin' });
// Die Uhr des Spiels lässt sich stellen: `stelle()` gilt auch nach jedem Neuladen, `window.__stelle` nur bis dahin.
await ctx.addInitScript(() => {
  const Real = Date;
  let off = 0;
  window.__stelle = (ms) => { off = ms - Real.now(); };
  window.__versatz = (ms) => { off = ms; };
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } };
});
/** Ortszeit in Berlin, Sommerzeit oder Winterzeit steht mit dabei (`+02:00`). */
const stelle = (zeit) => ctx.addInitScript((ms) => window.__versatz(ms), new Date(zeit).getTime() - Date.now());
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || new URL('../dist-single/index.html', import.meta.url).href;
const KEY = 'milchwerk-save-v2';
await p.goto(URL0);
await p.waitForTimeout(800);

// ---------- Helfer ----------
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const tap = async (o, ms = 200) => { const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
/** Code mit `m` (Karte), `f` (Freuden), `k` (Schmuck der Karte) und `s` (Spielstand). */
const KOPF = `const m = window.__game.scene.getScene('Map'), f = m.freude, k = m.schoenKarte, s = window.__save();`;
const lies = (code) => p.evaluate(`(() => { ${KOPF} ${code} })()`);
const warte = (code, ms = 30000) => p.waitForFunction(`(() => { ${KOPF} ${code} })()`, null, { timeout: ms, polling: 50 }).then(() => true, () => false);
const steht = () => warte(`return m?.sys.settings.status === 5 && !!k && m.boden?.aufgebaut && m.bilder.aufgebaut && document.getElementById('start').hidden && m.scale.width === innerWidth`, 60000);
const ruhe = (ms = 40000) => warte(`return !!f && f.ruhe === 'frei' && !k.feiert`, ms);
const REIHE = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const HAUS = { hof: 'hofladen', dorf: 'dorfladen', markt: 'supermarkt', bio: 'biomarkt', gross: 'grossmarkt', feinkost: 'feinkost', bahnhof: 'bahnhofsmarkt' };
const ANBAU = [['turmuhr', 2], ['besucher', 4], ['leuchtschrift', 6], ['glasgang', 10], ['zeppelin', 15], ['kanne', 25]];
const GLANZ = [1, 3, 8];
const MIO = 1e6;
const PRUEFUNGEN = ['frisch', 'hand', 'ordnung'];
const ERFOLGE = await p.evaluate(() => [...window.__schmuck.erfolgeIds]);
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache', 'finale'];
const BLATT = ['kunden', 'herzen', ...[...REIHE, 'stadt'].map((m) => `waren-${m}`), 'gegner-dieb', 'gegner-boss', 'gegner-tag', 'tiere-stadt', 'tiere-laden', 'geschenke'];
const shop = (o) => ({ day: 9, stars: 95, seen: 15, taler: 900, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 50000, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), wishSeen: true, ...o });
const HAEUSER = { kuhweide: 1, baeckerei: 1, bauernhaus: 3, reihenhaus: 4, brunnen: 1, milchwerk: 1 };
const stand = ({ city = {}, extra = {}, ...o } = {}) => ({
  v: 3, news: 15, started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ERFOLGE, tutDone: true, won: true, marktOpen: true, hubSeen: true, heuteSeen: true, music: 0, sound: 0.4, umgebung: 0, lang: L, lastAt: Date.now(),
  mode: 'bahnhof', know: 15, stadt: 900, miles: REIHE.map((id) => id + '-sterne'), ...shop({}), shops: Object.fromEntries(REIHE.slice(0, 6).map((id) => [id, shop({})])),
  story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1'], handover: 99, szenen: REIHE }, extra: { urkunde: 6, summe: 5000, ...extra }, sammeln: { blatt: BLATT },
  city: { goals: Array(7).fill(true), shipped: REIHE, rankMin: 0, feste: [], fest: true, built: HAEUSER, lots: Object.entries(HAEUSER).filter(([i]) => i !== 'milchwerk').flatMap(([id, n]) => Array(n).fill(id)),
    made: {}, stock: {}, ruf: { level: 9, xp: 0 }, firstOrders: 3, orders: [], rampAt: Date.now(), rush: {}, fresh: {}, crew: {}, crewOff: [], works: { steg: 10, beleuchtung: 10 }, name: 'Teststadt',
    tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, ...city }, ...o,
});
const karte = async (o, uhr = null) => {
  if (uhr) await stelle(uhr);
  await laden(p, KEY, stand(o), { url: URL0, ms: 1000 });
  check(await steht(), 'Die Karte steht');
  if (uhr) check(Math.abs(await lies('return Date.now()') - new Date(uhr).getTime()) < 9e4, 'Die Uhr ist gestellt', await lies('return new Date().toString()'));
  await lies(`if (m.festBox) m.endFest(); m.closeCard(false);`);
};
const blick = async (x, y, z) => { await lies(`m.closeCard(false); m.setView(${x * 96}, ${y * 96}, ${z})`); await warte(`return m.boden.aufgebaut && m.bilder.aufgebaut`); await p.waitForTimeout(350); };
const einnahmen = () => p.evaluate(() => JSON.stringify(window.__city.cityBonus(window.__save().city)));

// ---------- 1. Orte ----------
console.log('== Orte ==');
await karte({ stadt: 300 * MIO }, '2026-07-01T12:20:00+02:00');
const orte = await lies(`
  const t = m.t, R = 46, C = t.kind.length / R, art = (c, r) => t.kind[Math.floor(r) * C + Math.floor(c)], schlecht = [];
  const seil = ['12,34', '14,37', '23,32', '23,27', '24,29', '20,26', '13,19', '10,13', '12,12', '13,12', '21,15', '28,6', '29,8'];
  k.glanz.orte.forEach((o, q) => {
    const [c, r] = o.brunnen, i = r * C + c;
    if (!['wiese', 'huegel'].includes(t.kind[i]) || t.fieldCell[i] >= 0 || t.sites.some((x) => c >= x.c && c < x.c + x.size && r >= x.r && r < x.r + x.size) || seil.includes(c + ',' + r)) schlecht.push(['brunnen', q, c, r, t.kind[i]]);
    for (const [x, y] of o.dazu) if (art(x, y) !== 'strasse') schlecht.push(['laterne', q, x, y, art(x, y)]);
    for (const [x, y] of o.ketten) for (const d of [-0.47, 0.47]) if (art(x + d, y + d) !== 'strasse') schlecht.push(['mast', q, x + d, y + d, art(x + d, y + d)]);
  });
  return { schlecht, C, n: k.glanz.orte.length }`);
check(orte.C === 38 && orte.n === 7 && !orte.schlecht.length, 'Brunnen auf freier Wiese, Laternen und Masten am Rand der Straße, die Seilbahn hat Platz', orte.schlecht);

// ---------- 2. Goldener Punkt ----------
console.log('== Hinweis ==');
await ruhe();
const punkt = `return !!m.children.getByName('schoenPunkt')`;
check(await lies(punkt), 'Neben dem Namen der Stadt sitzt der goldene Punkt');
await tap(await lies('return m.titleAt'), 500);
check(await lies(`return m.card?.id === 'stadt' && m.card.parts.some((o) => (o.list ?? [o]).some((x) => x.name === 'schoenPunkt'))`), 'Auch am Knopf „Schöne Stadt“ sitzt der Punkt');
await shot('1_punkt');
await tap(await lies(`return m.hubBtns.find((x) => x.kind === 'schoen')`), 500);
check(await lies(`return m.card?.id === 'schoen' && s.schoenSeen && !m.schoenPunkt`) && !(await lies(punkt)), 'Einmal geöffnet, ist der Punkt weg');

// ---------- 3. Alles kaufen ----------
console.log('== Kaufen ==');
const geld0 = await einnahmen();
/** Kauft über das Blatt: ein Tipp auf den Knopf mit dem Preis. */
const kaufe = async (reiter, key, preis, was) => {
  await lies(`m.busy = false; m.openSchoen('${reiter}', false)`);
  await p.waitForTimeout(120);
  const vor = await lies(`return { taler: m.src.stadtkasse(), n: k.feiern, knopf: m.hubBtns.find((x) => x.kind === 'schoen' && x.id === '${key}') ?? null, extra: JSON.stringify(s.city.extra) }`);
  if (!vor.knopf?.on) { check(false, `${was}: Der Knopf lässt sich drücken`, vor); return false; }
  // Zwei schnelle Tipps auf dieselbe Stelle: gekauft wird einmal, und der zweite öffnet nichts auf der Karte.
  await tap(vor.knopf, 0); await tap(vor.knopf, 40);
  const nach = await lies(`return { taler: m.src.stadtkasse(), n: k.feiern, card: m.card?.id ?? null, extra: JSON.stringify(s.city.extra) }`);
  const ok = vor.taler - nach.taler === preis * MIO && nach.n === vor.n + 1 && nach.card === null && nach.extra !== vor.extra;
  if (!ok) check(false, `${was}: sofort gekauft, Geld einmal ab, das Blatt ist zu`, { vor, nach });
  return ok;
};
const fertig = () => warte('return !k.feiert', 15000);
let alle = true;
for (const [i, [id, preis]] of ANBAU.entries()) {
  const ok = await kaufe('werk', 'anbau', preis, id);
  const fest = await warte('return f.feiert', 12000);
  // Bis das Gerüst fällt, ist das Neue noch nicht zu sehen.
  if (i === 0) { await p.waitForTimeout(150); await shot('2_geruest'); }
  const da = await fertig() && await warte(`const d = k.anbau.dinge.${id}; return !!d?.visible && Math.abs(d.puls - 1) < 0.1`, 8000);
  if (i === 0 || i === 4 || i === 5) { await p.waitForTimeout(700); await shot(`2_${id}`); }
  if (!ok || !fest || !da) { alle = false; check(false, `Anbau ${id}: gekauft, gefeiert, steht da`, { ok, fest, da }); }
}
check(alle, 'Alle sechs Anbauten: Geld einmal ab, das Milchwerk feiert, das Neue springt heraus');
check(await lies(`return !!m.fxLayer && m.fxLayer.list.filter((o) => o.name === 'werkrauch').length > 0 && m.fxLayer.list.filter((o) => o.name === 'werkrauch' && o.visible).length === 0`), 'Auf dem Schornstein sitzt die Kanne, dort raucht nichts mehr');
check(!(await lies(`return f.dank?.laeuft`)), 'Während der Feier bedankt sich niemand gleichzeitig');

const zaehl = `return k.glanz.viertel.map((v) => [v.stufe, v.ampeln.length, v.ketten.length, v.brunnen ? 1 : 0].join(''))`;
alle = true;
for (let q = 0; q < 7; q++) for (let n = 0; n < 3; n++) {
  const was = `${REIHE[q]} Stufe ${n + 1}`;
  const ok = await kaufe('glanz', `glanz:${q}`, GLANZ[n], was);
  if (q === 3 && n === 1) {
    // Mitten in der Feier dreht jemand das Gerät: Danach steht alles, nichts kommt doppelt, nichts kostet noch einmal.
    await warte('return f.feiert', 12000);
    const vorher = await lies('return m.src.stadtkasse()');
    await p.setViewportSize(fmt === 'land' ? VPS.port : VPS.land);
    check(await steht(), 'Gedreht mitten in der Feier: Die Karte steht wieder');
    const v = await lies(`const v = k.glanz.viertel[3]; return { taler: m.src.stadtkasse(), stufe: v.stufe, ketten: v.ketten.map((x) => x.box.visible && x.birnen.length === 7 && x.masten.length === 2), feiert: k.feiert, fest: f.feiert, anbau: Object.keys(k.anbau.dinge).length }`);
    check(v.taler === vorher && v.stufe === 2 && v.ketten.length === 2 && v.ketten.every(Boolean) && !v.feiert && !v.fest && v.anbau === 6, 'Nach dem Drehen steht alles fertig da, einmal bezahlt', v);
    await p.waitForTimeout(500);
    await shot('3_gedreht');
    await p.setViewportSize(VP);
    await steht();
    continue;
  }
  const da = await fertig();
  if (q === 0 || (q === 5 && n === 2)) { await p.waitForTimeout(650); await shot(`3_${REIHE[q]}_${n + 1}`); }
  if (!ok || !da) { alle = false; check(false, `Glanz ${was}`, { ok, da }); }
}
check(alle, 'Alle 21 Stufen Glanz: Geld einmal ab, am Ort gefeiert');
const glanzDa = await lies(zaehl);
check(glanzDa.every((x) => x[0] === '3' && Number(x[1]) >= 2 && x[2] === '2' && x[3] === '1'), 'In jedem Viertel: Laternen mit Blumen, zwei Ketten, ein Brunnen', glanzDa);
check(await lies(`return m.src.stadtkasse()`) === 300 * MIO - (62 + 7 * 12) * MIO, 'Zusammen genau 146 Millionen ausgegeben', await lies(`return m.src.stadtkasse()`));
check(await einnahmen() === geld0, 'Kein Kauf bringt mehr Einnahmen, Einwohner oder Sahne');

// ---------- 4. Neu laden ----------
console.log('== Neu geladen ==');
await p.evaluate(() => window.__game.scene.getScene('Map').src.persist?.());
await p.reload();
await steht();
check(JSON.stringify(await lies(zaehl)) === JSON.stringify(glanzDa) && await lies(`return Object.keys(k.anbau.dinge).join()`) === ANBAU.map((a) => a[0]).join(), 'Nach dem Neuladen steht alles wieder');
check(!(await lies(punkt)) && await lies('return s.schoenSeen'), 'Der goldene Punkt kommt nicht wieder');
check(await lies('return k.feiern') === 0, 'Nichts wird noch einmal gefeiert');

// ---------- 5. Hinfliegen, Zeppelin, Turmuhr ----------
console.log('== Hinfliegen, Zeppelin, Uhr ==');
await ruhe();
const flieg = async (reiter, id) => {
  await lies(`m.busy = false; m.openSchoen('${reiter}', false)`);
  await p.waitForTimeout(150);
  if (id === 'anbau:4') await shot('4_blatt');
  const vor = await lies(`return { taler: m.src.stadtkasse(), fest: f.test.fest.n, knopf: m.hubBtns.find((x) => x.kind === 'hin' && x.id === '${id}') ?? null }`);
  if (!vor.knopf) return { vor };
  await tap(vor.knopf, 100);
  await warte('return !m.fly', 5000);
  await p.waitForTimeout(150);
  return { vor, nach: await lies(`return { taler: m.src.stadtkasse(), fest: f.test.fest.n, feiert: k.feiert, card: m.card?.id ?? null }`) };
};
let h = await flieg('glanz', 'glanz:5');
const mitte = `const b = k.glanz.viertel[5].brunnen, z = m.view.z; return { x: m.world.x + b.x * z, y: m.world.y + b.y * z }`;
let wo = await lies(mitte);
const nah = (a, w = 90) => Math.abs(a.x - VP.width / 2) < w && Math.abs(a.y - (VP.height + 80) / 2) < w + 40;
check(h.nach && h.nach.taler === h.vor.taler && h.nach.fest === h.vor.fest && !h.nach.feiert && !h.nach.card && nah(wo), '„Hinfliegen“ fliegt zum Brunnen und feiert nichts', { ...h, wo });
h = await flieg('werk', 'anbau:4');
await warte('return m.bilder.aufgebaut && k.anbau.dinge.zeppelin.visible', 8000);
const zep = `const a = k.anbau.zeppelin(), z = m.view.z; return { x: m.world.x + a.x * z, y: m.world.y + a.y * z, t: k.anbau.tipps, r: k.anbau.dinge.zeppelin.key }`;
wo = await lies(zep);
check(nah(wo, 120), '„Hinfliegen“ findet den Zeppelin, wo er gerade ist', wo);
await ruhe();
// Schilder und Blasen liegen über ihm: Zieht er gerade darunter durch, zählt der Tipp für das Schild. Also dort tippen, wo er frei zu sehen ist.
const frei = `const a = k.anbau.zeppelin(), z = m.view.z, x0 = m.world.x + a.x * z, y0 = m.world.y + a.y * z;
  const unter = (x, y) => m.tags.some((t) => t.hit && t.box.visible && t.box.alpha >= 0.5 && Math.abs(x - t.box.x - (t.hit.ox ?? 0) * t.box.scale) <= t.hit.w * t.box.scale / 2 + 6 && Math.abs(y - t.box.y - t.hit.oy * t.box.scale) <= t.hit.h * t.box.scale / 2 + 6);
  const o = [[0, 0], [30, 0], [-30, 0], [0, -18], [0, 18]].map(([x, y]) => ({ x: x0 + x * z, y: y0 + y * z })).find((q) => !unter(q.x, q.y)); return o ?? null`;
check(await warte(frei, 60000), 'Der Zeppelin ist frei zu sehen');
await tap(await lies(frei) ?? await lies(zep), 350);
await shot('4_zeppelin');
await warte('return k.anbau.tipps === 1 || m.card', 15000);
check((await lies(zep)).t === 1 && !(await lies('return m.card')), 'Ein Tipp auf den Zeppelin: Er antwortet, und kein Blatt geht auf', await lies('return { t: k.anbau.tipps, blatt: m.card?.id ?? null }'));
await p.waitForTimeout(2300);
const weiter = await lies(zep);
check(Math.hypot(weiter.x - wo.x, weiter.y - wo.y) > 6, 'Er zieht gemütlich weiter', { wo, weiter });

await blick(30.8, 5, 1.6);
const uhr = () => lies(`const d = new Date(), u = k.anbau.uhr; return { soll: [((d.getHours() % 12) * 60 + d.getMinutes()) / 2, d.getMinutes() * 6], ist: [u.stunde.angle, u.minute.angle].map((a) => Math.round(((a % 360) + 360) % 360 * 10) / 10), da: u.box.visible, muhs: k.anbau.muhs }`);
// Beides in einem Bild gemessen: Springt gerade die Minute um, zählt das nächste.
const richtig = await warte(`const d = new Date(), u = k.anbau.uhr, w = (o) => Math.round(((o.angle % 360) + 360) % 360 * 10) / 10; return u.box.visible && w(u.stunde) === ((d.getHours() % 12) * 60 + d.getMinutes()) / 2 && w(u.minute) === d.getMinutes() * 6`, 8000);
let u = await uhr();
check(richtig, 'Die Turmuhr zeigt die echte Zeit', u);
await shot('4_uhr');
await p.evaluate(() => window.__stelle(new Date('2026-07-01T14:59:57+02:00').getTime()));
await ruhe();
check(await lies('return k.anbau.muhs') === 0 || await lies('return new Date().getMinutes()') === 0, 'Vor der vollen Stunde ist sie still');
check(await warte('return k.anbau.muhs === 1', 15000), 'Zur vollen Stunde muht sie einmal');
await warte('return k.anbau.wackel === 0', 9000);
u = await uhr();
check(u.muhs === 1 && u.ist[0] === 90 && u.ist[1] === 0, 'Und steht danach wieder gerade auf drei Uhr', u);
// Mit offenem Blatt bleibt sie still.
await lies(`m.busy = false; m.openTown(false)`);
await p.evaluate(() => window.__stelle(new Date('2026-07-01T15:59:58+02:00').getTime()));
await p.waitForTimeout(3500);
check(await lies('return k.anbau.muhs') === 1, 'Liegt ein Blatt auf der Karte, bleibt sie still');
await lies('m.closeCard(false)');

// ---------- 6. Merken ----------
console.log('== Merken ==');
await karte({ stadt: 1.4 * MIO, schoenSeen: true, city: { extra: { anbau: 0, glanz: [1, 0, 0, 0, 0, 0, 0], seil: [] } } });
await ruhe();
for (const [reiter, key] of [['werk', 'anbau'], ['glanz', 'glanz:0']]) {
  await lies(`m.busy = false; m.openSchoen('${reiter}', false)`);
  await p.waitForTimeout(200);
  const mk = await p.evaluate((key) => {
    const m = window.__game.scene.getScene('Map'), z = [];
    const walk = (o) => { if (o.type === 'Container') { if (o.input && o.getData?.('key') === key) { const w = o.getWorldTransformMatrix(); z.push({ x: w.tx, y: w.ty }); } o.list.forEach(walk); } };
    m.children.list.forEach(walk);
    return z[0] ?? null;
  }, key);
  check(!!mk, `${key}: Der Knopf „Merken“ ist da`);
  if (!mk) continue;
  await tap(mk, 400);
  await lies('m.closeCard(false)');
  const bal = await lies(`const b = f.wunsch.balken; return { da: b.visible, key: s.extra.wunschStadt, x: b.x + b.breit / 2, y: b.y + 20 }`);
  await tap(bal, 600);
  check(bal.da && bal.key === key && await lies(`return m.card?.id === 'schoen' && m.schoenTab === '${reiter}'`), `${key}: gemerkt, und ein Tipp auf den Balken führt zum Blatt`, bal);
  if (key === 'glanz:0') await shot('5_merken');
  await lies('m.closeCard(false)');
}

// ---------- 7. Fassade ----------
console.log('== Fassade ==');
const voll = { anbau: 6, glanz: Array(7).fill(3), seil: Array(7).fill(0) };
const FAS = Object.fromEntries(REIHE.map((m) => [m, 4]));
const reihenfolge = `const aus = {}; for (const q of m.t.quarters) { const d = k.fassade.dinge[q.market] ?? [], haus = m.hits.find((h) => h.id === q.market).ding; aus[q.market] = d.map((x) => x.key).join() + '|' + d.every((x, i) => x.depth > (i ? d[i - 1].depth : haus.depth + 0.1) && x.depth < haus.depth + 0.2); } return aus`;
const soll = Object.fromEntries(REIHE.map((m) => [m, [1, 2, 3, 4].map((n) => `fas_${HAUS[m]}_${n}`).join() + '|true']));
await karte({ extra: { fassade: { hof: 1, dorf: 2, markt: 3 } } });
check(await lies(`return REIHE.map((m) => (k.fassade.dinge[m] ?? []).length).join('')`.replace('REIHE', JSON.stringify(REIHE))) === '1230000', 'Jeder Markt zeigt nur die gekauften Stufen');
// Ein Festtag im Advent, dazu ein anderer Look am Hofladen und überall der Pokal.
await karte({ extra: { fassade: FAS }, city: { extra: voll }, look: { markise: 'bunt', schild: 'stern' }, meister: { done: Object.fromEntries(REIHE.map((m) => [m, PRUEFUNGEN])) } }, '2026-12-12T13:30:00+01:00');
check(JSON.stringify(await lies(reihenfolge)) === JSON.stringify(soll), 'An allen sieben Märkten hängen alle vier Stufen, über dem Look und unter dem Festschmuck', await lies(reihenfolge));
await lies('m.tagLayer.setVisible(false)');
for (const [m, x, y] of [['hof', 9.6, 37.4], ['bio', 15.6, 26.4], ['bahnhof', 24.6, 10.4]]) { await blick(x, y, 1.5); await shot(`6_advent_${m}`); }

// ---------- 8. Nacht ----------
console.log('== Nacht ==');
await karte({ extra: { fassade: FAS }, city: { extra: voll } }, '2026-07-01T23:20:00+02:00');
await lies('m.tagLayer.setVisible(false)');
await blick(9.6, 37.4, 1.2);
check(await warte(`return m.night === 1 && k.fassade.schilder[0].ding.alpha > 0.9`, 5000), 'Nachts leuchtet das Schild am Hofladen');
await shot('7_nacht_hof');
await blick(31, 6, 1);
check(await warte(`return k.anbau.geflackert === 1`, 8000), 'Die Leuchtschrift flackert, wenn sie zum ersten Mal angeht');
check(await warte(`return k.anbau.flackert < 0 && k.anbau.schrift.an === 1 && k.anbau.schrift.ding.alpha > 0.9`, 12000), 'Dann leuchtet sie ruhig');
await shot('7_nacht_werk');
check(await lies(`return m.glows.length > 98 + 20`), 'Birnen, Laternen und Brunnen haben Licht', await lies('return m.glows.length'));
await lies(`s.calm = true; m.scene.restart({ quiet: true })`);
await p.waitForTimeout(400);
await steht();
await blick(9.6, 37.4, 1.2);
const starr = `const h = k.fassade.haehne[0].ding.koerper; return h ? h.scaleX / h.scaleY : 0`;
const a1 = await lies(starr);
await p.waitForTimeout(900);
check(a1 === 1 && await lies(starr) === 1, 'Mit „Weniger Bewegung“ steht der Wetterhahn still');

const missing = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(!missing.length, 'Alle Texte sind übersetzt', missing);
check(!errs.length, 'Keine Fehler in der Konsole', errs.slice(0, 5));
await b.close();
console.log(fails.length ? `\n${fails.length} FEHLER:\n- ${fails.join('\n- ')}` : '\nALLES OK');
process.exit(fails.length ? 1 : 0);
