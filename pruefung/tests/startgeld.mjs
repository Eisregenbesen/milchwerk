// Dorfladen am selben Abend (seit 0.99.54): Vom 20. Stern bis zum eröffneten Dorfladen, durchgespielt mit echten Tipps und Zügen.
// 1. Ein von Hand gespielter Stand (`staende/hof17.json`, 17 Sterne) mit der Stadtkasse des langsamsten Testspielers (688 Taler):
//    letzter Tag, Glückwunsch mit Oma Hannes Startgeld, Kassenbon, neu laden mitten am Abend.
// 2. Jackis Übergabe samt Satz zum Startgeld, dann drei Aufträge, Hofviertel, Wachhaus und die Teile für den Dorfladen im Bauhof,
//    eröffnen. Geld und Holz werden bei jedem Bau nachgerechnet. Kein weiterer Spieltag, keine gestellte Uhr.
// 3. Ältere Stände: ein Schild, einmal; nach „Überspringen“ ebenso, früh und mitten in der Übergabe; mit Dorfladen nichts; nie auf der Tafel „Während du weg warst“.
//   node tests/startgeld.mjs <port|land> <de|en|es|ru>     Bilder nach /tmp/t (SG<p|l>_<sprache>_*.png). Endet mit „ALLES OK“.
import { readFileSync } from 'node:fs';
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
import { nachFeier, ganzerBon } from './_feier.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VP = fmt === 'port' ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const tag = `SG${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
const errs = [], fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = 'file:///home/user/milchwerk/dist-single/index.html', KEY = 'milchwerk-save-v2';
await p.goto(URL0);
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const T = {
  shift: { de: '^Schicht starten$', en: '^Start shift$', es: '^Empezar turno$', ru: '^Начать смену$' }[L],
  weiter: { de: '^Weiter$', en: '^Continue$', es: '^Continuar$', ru: '^Дальше$' }[L],
  stadt: { de: '^In die Stadt$', en: '^To the town$', es: '^A la ciudad$', ru: '^В город$' }[L],
  back: { de: '^Zurück$', en: '^Back$', es: '^Volver$', ru: '^Назад$' }[L],
  brief: { de: '^Ins Notizbuch$', en: '^Into the notebook$', es: '^Al cuaderno$', ru: '^В блокнот$' }[L],
  bon: { de: 'Startgeld von Oma Hanne', en: 'Starting money from Grandma Hanne', es: 'Dinero de la abuela Hanne para empezar', ru: 'Деньги на старт от бабушки Ханне' }[L],
  legt: { de: 'Oma Hanne legt', en: 'Grandma Hanne adds', es: 'La abuela Hanne pone', ru: 'Бабушка Ханне кладёт' }[L],
};
const DREI = /3[.,\s\u00a0\u202f]?000/;
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 350) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const drag = async (a, c) => {
  const A = await page(a), C = await page(c);
  await p.mouse.move(A.x, A.y); await p.mouse.down();
  await p.mouse.move((A.x + C.x) / 2, (A.y + C.y) / 2, { steps: 4 }); await p.mouse.move(C.x, C.y, { steps: 6 });
  await p.mouse.up(); await p.waitForTimeout(350);
};
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor'));
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const waitFor = async (fn, ms = 4000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await p.waitForTimeout(150); } return v; };
const btn = (scene, re) => p.evaluate(([sc, re]) => {
  let found = null;
  const walk = (o, ox, oy) => {
    if (found || o.type !== 'Container') return;
    if (o.input?.enabled && o.visible && o.list.some((t) => t.type === 'Text' && new RegExp(re, 'i').test(t.text))) { found = { x: ox + o.x, y: oy + o.y, w: o.width, h: o.height }; return; }
    o.list.forEach((c) => walk(c, ox + o.x, oy + o.y));
  };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, 0, 0));
  return found;
}, [scene, re]);
const texts = (scene, minDepth = -1e9) => p.evaluate(([sc, md]) => {
  const out = [];
  const walk = (o, d) => { const dd = Math.max(d, o.depth ?? 0); if (o.type === 'Text' && o.visible && dd >= md) out.push(o.text); if (o.list) o.list.forEach((c) => walk(c, dd)); };
  window.__game.scene.getScene(sc).children.list.forEach((o) => walk(o, -1e9));
  return out;
}, [scene, minDepth]);
const lies = (js) => p.evaluate(`(() => { const g = window.__game, m = g.scene.getScene('Map'), h = g.scene.getScene('Bauhof'), s = window.__save(), c = window.__city; ${js} })()`);
const karteDa = async () => { await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5), 30000); await p.waitForTimeout(900); };
const seed = async (s) => { await laden(p, KEY, { lastAt: Date.now(), ...s }, { url: URL0, ms: 1400 }); };

// ---------- 1. Der Abend des 20. Sterns ----------
const START = 688;
const stand = JSON.parse(readFileSync(new URL('./staende/hof17.json', import.meta.url), 'utf8'));
// Die Post von heute ist schon da. Sonst fragt Jacki an jedem Tag nach der Aufnahme dieses Stands auf der Karte danach, und das Schild wartet dahinter.
const datum = new Date();
stand.post.tag = Math.round(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()) / 86400000);
await seed({ ...stand, lang: L, stadt: START });
await p.evaluate(() => { const g = window.__game; g.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start('Game'); });
await waitFor(() => p.evaluate(() => window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').startOpen), 10000);
await p.waitForTimeout(500);
for (let k = 0; k < 5; k++) { const w = await btn('Game', T.weiter); if (!w) break; await tap(w, 450); }
const los = await btn('Game', T.shift);
check(!!los, 'Der letzte Tag im Hofladen beginnt');
if (los) await tap(los, 500);
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.stats.served = 8; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap((sh) => sh.items)).forEach((i) => { i.sour = false; }); s.timeLeft = 0.05; });
await waitFor(async () => (await active()).includes('Shop'), 12000);
await nachFeier(p);
await p.waitForTimeout(1800);
let s = await sv();
const tagEnde = await p.evaluate(() => { const x = window.__game.scene.getScene('Shop').stats; return { startgeld: x.startgeld, stadt: x.stadt, closing: x.closing, earned: x.earned, bonus: x.bonus }; });
check(s.stars === 20 && s.miles.includes('hof-sterne') && s.day === 8, 'Mit 20 Sternen an Tag 7 ist der Hofladen geschafft', [s.stars, s.day]);
check(tagEnde.startgeld === 3000 && tagEnde.closing === 40 && s.stadt === START + tagEnde.stadt + 3000, 'In der Stadtkasse liegen der Anteil des Tages und 3.000 Taler Startgeld', { ...tagEnde, kasse: s.stadt });
const KASSE = s.stadt;
const glueck = await texts('Shop', 6000);
check(glueck.some((t) => t.includes(T.legt) && DREI.test(t)), 'Der Glückwunsch nennt Oma Hanne und 3.000 Taler', glueck);
const tafel = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Shop'), W = s.scale.width, H = s.scale.height, w = Math.min(800, W - 24);
  const t = s.children.list.filter((o) => o.type === 'Text' && o.visible && o.depth === 6002).map((o) => ({ s: o.text, k: o.scaleX, b: o.getBounds() }));
  const k = s.children.list.filter((o) => o.type === 'Container' && o.depth === 6004).map((o) => ({ x: o.x - o.width / 2, right: o.x + o.width / 2, y: o.y - o.height / 2, bottom: o.y + o.height / 2 }));
  const boxen = [...t.map((q) => q.b), ...k];
  return { klein: t.filter((q) => q.k < 0.8).map((q) => q.s), stoss: boxen.some((a, i) => boxen.some((b, j) => j > i && a.right - 2 > b.x && b.right - 2 > a.x && a.bottom - 2 > b.y && b.bottom - 2 > a.y)),
    raus: boxen.filter((b) => b.x < W / 2 - w / 2 + 12 || b.right > W / 2 + w / 2 - 12 || b.y < 0 || b.bottom > H - 10).length };
});
check(!tafel.klein.length && !tafel.stoss && !tafel.raus, 'Auf der Tafel hat alles Platz', tafel);
await shot('1_glueckwunsch');
await p.keyboard.press('Escape');
await p.waitForTimeout(500);
const bon = await ganzerBon(p);
const zeile = bon.indexOf(T.bon);
check(zeile >= 0 && /^\+3[.,\s\u00a0\u202f]?000$/.test(bon[zeile - 1] ?? '') || /^\+3[.,\s\u00a0\u202f]?000$/.test(bon[zeile + 1] ?? ''), 'Der ganze Bon hat dafür eine eigene Zeile', bon.slice(Math.max(0, zeile - 2), zeile + 3));
await p.evaluate(() => window.__game.scene.getScene('Shop').feier.zeigeAlles());
await p.waitForTimeout(500);
await shot('2_bon');
// Mitten am Abend neu geladen: Das Spiel beginnt auf der Karte, das Geld ist einmal da.
await p.reload();
await p.waitForTimeout(2500);
await karteDa();
s = await sv();
check(s.stadt === KASSE && s.zahl.startgeld === 1, 'Neu laden mitten am Abend verdoppelt nichts', [KASSE, s.stadt, s.zahl.startgeld]);
await p.reload();
await p.waitForTimeout(2500);
await karteDa();
check((await sv()).stadt === KASSE, 'Auch beim zweiten Mal nicht', (await sv()).stadt);

// ---------- 2. Der Rest des Abends ----------
const beginn = Date.now();
/** Holz in Kisten der Stufe 1: auf dem Brett, an der Rampe, im Speicher der Schreinerei. */
const holz = () => lies(`return s.city.board.reduce((n, k) => n + (k?.chain === 'holz' ? 2 ** (k.tier - 1) : 0), 0) + (s.city.ramp.holz ?? 0)`);
const buch = [];
const jacki = () => p.evaluate(() => {
  const g = window.__game, hand = window.__save().story.handover;
  const sc = ['Map', 'Bauhof'].map((k) => g.scene.getScene(k)).find((s) => s && s.sys.isActive());
  if (!sc) return { scene: g.scene.getScenes(true).map((s) => s.scene.key).filter((k) => k !== 'Cursor').join(), hand };
  const map = sc.scene.key === 'Map', bub = map ? sc.hand : sc.guide, now = map ? sc.handNow : sc.guideNow;
  const at = (q) => (q ? (typeof q === 'function' ? q() : q) : null), open = !!(bub && bub.open), tb = open ? bub.text.getBounds() : null;
  const sk = open && bub.skipText && bub.skipText.visible ? bub.skipText.getBounds() : null;
  return { scene: sc.scene.key, hand, key: open ? (now?.key ?? '') : '', text: open ? bub.pages.join(' ') : '', wait: open ? (bub.cur?.wait ?? 'tap') : '',
    finger: open && bub.finger ? { from: at(bub.finger.from), to: at(bub.finger.to) } : null, bubble: tb ? { x: tb.centerX, y: tb.centerY } : null, skip: sk ? { x: sk.centerX, y: sk.centerY } : null, fly: map && !!(sc.fly && sc.fly.isPlaying()) };
});
/** Die Feier nach dem Bauen (seit 0.99.54): ihre Knöpfe, leer ohne Feier. */
const feier = () => p.evaluate(() => (window.__game.scene.getScene('Bauhof').listObjs ?? []).filter((o) => o.scene && /^feier:/.test(o.name ?? '')).map((o) => ({ name: o.name, x: o.x, y: o.y })));
let startSatz = '', j, idle = 0, gleich = 0, letzter = '';
const gefeiert = [], danach = []; // welche Bauten gefeiert wurden und was Jacki nach „Weiter“ als Nächstes sagt
for (let i = 0; i < 260; i++) {
  j = await jacki();
  if (j.hand === 99 && !j.key) break;
  const knoepfe = j.scene === 'Bauhof' ? await feier() : [];
  if (knoepfe.length) {
    const bau = letzter.split(':')[0];
    j = await jacki(); // vorhin stand die Feier vielleicht noch nicht da
    if (gefeiert.includes(bau) || knoepfe.length > 1 || knoepfe[0].name !== 'feier:weiter' || j.key) { check(false, 'Solange Jacki führt, hat die Feier nur „Weiter“, und Jacki schweigt', { knoepfe, bau, j }); break; }
    // In der ersten halben Sekunde nimmt der Knopf noch nichts an.
    await p.waitForTimeout(700);
    await tap(knoepfe[0], 500);
    if (!(await waitFor(async () => !(await feier()).length, 3000))) { check(false, '„Weiter“ schließt die Feier', bau); break; }
    gefeiert.push(bau);
    const w = await waitFor(async () => { const x = await jacki(); return x.key ? x : null; }, 15000) || await jacki();
    danach.push(w.key);
    check(!!w.text && w.scene === 'Bauhof' && /:zurueck$/.test(w.key), `${bau}: Nach „Weiter“ spricht Jacki weiter und schickt zurück auf die Karte`, [w.scene, w.key, w.text]);
    continue;
  }
  if (j.scene === 'Battle') {
    await waitFor(() => p.evaluate(() => window.__story.bubbles().some((x) => x.scene.scene.key === 'Battle')), 2500);
    for (let k = 0; k < 8; k++) {
      const bb = await p.evaluate(() => { const x = window.__story.bubbles().find((y) => y.scene.scene.key === 'Battle'); return x ? x.center : null; });
      if (!bb) break;
      await tap(bb, 450);
    }
    await waitFor(() => p.evaluate(() => window.__game.scene.getScene('Battle').sheetObjs.length > 0), 4000);
    const zu = await p.evaluate(() => { const o = window.__game.scene.getScene('Battle').sheetObjs.find((x) => x.name === 'sheetClose'); return o ? { x: o.x + (o.parentContainer?.x ?? 0), y: o.y + (o.parentContainer?.y ?? 0) } : null; });
    if (zu) await tap(zu, 500);
    const r = await btn('Battle', T.back);
    if (r) await tap(r);
    await karteDa();
    continue;
  }
  if (!j.key || j.fly) { if (++idle > 60) { check(false, 'Jacki meldet sich wieder', j); break; } await p.waitForTimeout(400); continue; }
  idle = 0;
  gleich = j.key === letzter ? gleich + 1 : 0;
  letzter = j.key;
  if (gleich > 10 || /:(taler|stuff)$/.test(j.key)) { check(false, `Jackis Schritt „${j.key}“ kommt weiter`, j); break; }
  if (j.key === 'kasse:startgeld' && !startSatz) {
    startSatz = j.text;
    const kasse = await lies('return m.kasseAt');
    check(DREI.test(j.text) && Math.abs(j.finger?.to?.x - kasse.x) < 2, 'Jacki erzählt vom Startgeld und zeigt auf die Stadtkasse', j);
    await shot('3_jacki');
  }
  const vor = j.key.endsWith(':bauen') ? (await sv()).stadt : null;
  if (j.wait === 'tap') await tap(j.bubble, 500);
  else if (j.finger?.from && j.finger?.to) await drag(j.finger.from, j.finger.to);
  else if (j.finger?.to) await tap(j.finger.to, 500);
  else { await p.waitForTimeout(400); continue; }
  await p.waitForTimeout(400);
  if (vor !== null) buch.push([j.key.split(':')[0], vor - (await sv()).stadt]);
}
s = await sv();
// Den ersten Auftrag hat Jacki begleitet: Was außer den beiden Bauten in der Kasse geschah, ist sein Lohn.
const erster = s.stadt - KASSE + buch.reduce((n, [, x]) => n + x, 0);
buch.push(['auftrag', -erster]);
check(erster > 0 && erster <= 60 && s.stadt === KASSE - 450 + erster, 'Kuhweide 200, Wachhaus 250, dazu der Lohn des ersten Auftrags', { erster, kasse: s.stadt });
check(s.story.handover === 99 && s.city.built.kuhweide === 1 && s.city.built.wachhaus === 1 && s.city.tally.orders >= 1, 'Die Übergabe ist zu Ende: Kuhweide, Wachhaus und ein Auftrag', [s.story.handover, s.city.built, s.city.tally.orders]);
check(gefeiert.join() === 'kuhweide,wachhaus' && danach.join() === 'platz:zurueck,wachplatz:zurueck', 'Kuhweide und Wachhaus wurden im Bauhof gefeiert', [gefeiert, danach]);
check(!!startSatz && !s.zahl.startgeldNeu, 'Das Startgeld ist gesagt, es kommt kein zweites Mal', s.zahl);
await p.waitForTimeout(1200);

/** Oma Hannes Postkarte vom Viertelfest ins Notizbuch legen. */
const brief = async () => { const x = await btn('Map', T.brief); if (x) await tap(x, 900); return !!x; };
/** Ein offenes Blatt oder ein Fest wegtippen, damit die Karte frei ist. */
const kartefrei = async () => {
  for (const t0 = Date.now(); Date.now() - t0 < 90000;) {
    if (await brief()) continue;
    const w = await lies(`return m.festBox ? { fest: m.festGo } : m.busy ? { warte: 1 } : m.card ? { zu: m.closeAt } : m.building ? { zu: m.doneAt } : null`);
    if (!w) return true;
    if (w.fest || w.zu) await tap(w.fest ?? w.zu, 700); else await p.waitForTimeout(500);
  }
  return false;
};
const sprecherWeg = async () => {
  for (let k = 0; k < 6; k++) { const x = await p.evaluate(() => window.__story.bubbles().find((y) => y.scene.sys.isActive())?.center ?? null); if (!x) return; await tap(x, 500); }
};
const auftraege = async () => {
  await kartefrei();
  await tap(await lies('return m.hubAt'), 700);
  // Die beiden festen Aufträge, die noch am Brett hängen: 8 und 10 Rohmilch. Mit dem ersten (6) ist der Speicher der Kuhweide genau verkauft.
  for (const menge of [8, 10]) {
    const x = await lies(`const i = s.city.orders.findIndex((o) => o?.items.rohmilch === ${menge}); return m.hubBtns.find((q) => q.kind === 'auftrag' && q.on && String(q.id) === String(i)) ?? null`);
    if (!x) break;
    const vor = (await sv()).stadt;
    await tap(x, 900);
    buch.push(['auftrag', vor - (await sv()).stadt]);
  }
  await kartefrei();
};
const zumBauhof = async () => {
  await kartefrei();
  const at = await waitFor(() => lies(`return m.fly?.isPlaying() ? null : m.tagPt('bauhof', 'bauhof')`), 1500);
  if (at) await tap(at, 700);
  const oeffnen = await lies(`return m.sys.isActive() && m.card ? m.btnAt('haus', 'oeffnen') : null`);
  if (oeffnen) await tap(oeffnen, 700);
  // Liegt der Bauhof gerade außerhalb des Bilds, fliegt der Blick zuerst hin.
  if (!at) { await lies(`const y = window.__town.layout.placed.find((x) => x.id === 'bauhof'); m.openHouse(y)`); await p.waitForTimeout(700); const o = await lies(`return m.btnAt('haus', 'oeffnen')`); if (o) await tap(o, 700); }
  const da = await waitFor(async () => (await active())[0] === 'Bauhof', 12000);
  await p.waitForTimeout(900);
  return da;
};
/** Der nächste Griff im Bauhof für einen Bauplan, mit den Punkten, an denen ein Spieler tippt oder zieht. */
const griff = (id) => p.evaluate((id) => {
  const h = window.__game.scene.getScene('Bauhof'), c = window.__city, s = window.__save().city, d = c.building(id), L = h.L;
  if (h.dragging) return { warte: 1 };
  if (!s.plans.includes(id)) {
    if (!h.listScroll) { const M = h.planMass(), k = s.plans.length; return k >= M.n ? { voll: s.plans } : { was: 'plan', tipp: { x: M.x + k * (M.w + M.gap) + M.w / 2, y: M.y + M.h / 2 } }; }
    const nr = ['markt', 'wohnen', 'betrieb', 'versorgung'].indexOf(d.kind === 'partner' ? 'betrieb' : d.kind), t = h.listScroll.taps.find((x) => x.id === id);
    if (!t) { const w = (L.list.w - 32) / 5; return { was: 'reiter', tipp: { x: L.list.x + 16 + w * (nr + 0.5), y: L.list.y + (h.scale.height > h.scale.width ? 104 : 78) } }; }
    h.listScroll.set(t.y - h.listScroll.top - h.listScroll.viewH * 0.3);
    return { was: 'auslegen', tipp: { x: t.x, y: t.y - h.listScroll.at() } };
  }
  if (h.listObjs.length) return { was: 'fertig', tipp: { x: L.list.x + L.list.w / 2, y: L.list.y + L.list.h - (h.scale.height > h.scale.width ? 50 : 38) } };
  const r = h.planRects.find((x) => x.id === id)?.rect;
  if (!r) return { warte: 1 };
  if (c.partsDone(s, d)) return { was: 'bauen', tipp: { x: r.centerX, y: r.y + r.height - 30 } };
  const have = c.progressOf(s, d);
  for (let i = 0; i < d.parts.length; i++) {
    const q = d.parts[i];
    if (have[i] >= q.n) continue;
    const da = s.board.findIndex((k) => k && k.chain === q.chain && k.tier === q.tier);
    if (da >= 0) return { was: 'liefern', von: h.cellPos(da), nach: { x: r.centerX, y: r.centerY } };
    for (let t = q.tier - 1; t >= 1; t--) {
      const paar = s.board.map((k, i) => (k && k.chain === q.chain && k.tier === t ? i : -1)).filter((x) => x >= 0);
      if (paar.length > 1) return { was: 'verbinden', von: h.cellPos(paar[1]), nach: h.cellPos(paar[0]) };
    }
    if ((s.ramp[q.chain] ?? 0) > 0) return { was: 'rampe', tipp: { x: L.ramp.x + L.ramp.w / 2, y: L.ramp.y + 40 } };
  }
  return { fehlt: 'holz' };
}, id);
let griffe = 0;
const baue = async (id) => {
  const soll = await p.evaluate((id) => window.__city.building(id).taler, id);
  const da = (x) => (id === 'markt_dorf' ? !!x.shops.dorf : x.city.built[id] ?? 0);
  const vorher = await sv();
  let fest = 0;
  for (let k = 0; k < 90; k++) {
    if ((await active())[0] !== 'Bauhof') return { id, fehler: 'nicht im Bauhof' };
    const g = await griff(id);
    if (g.fehlt || g.voll) return { id, ...g, holz: await holz(), schreinerei: await lies(`return c.madeOf(s.city, 'schreinerei')`) };
    if (g.warte) { await p.waitForTimeout(300); if (++fest > 20) return { id, fehler: 'hängt' }; continue; }
    griffe++;
    const vor = (await sv()).stadt;
    if (g.tipp) await tap(g.tipp, g.was === 'bauen' ? 1200 : 450); else await drag(g.von, g.nach);
    if (g.was !== 'bauen') continue;
    const jetzt = await waitFor(async () => { const x = await sv(); return da(x) !== da(vorher) ? x : null; }, 4000);
    if (!jetzt) { if (++fest > 3) return { id, fehler: 'baut nicht' }; continue; }
    buch.push([id, vor - jetzt.stadt]);
    check(vor - jetzt.stadt === soll, `Bauhof: ${id} für ${soll} Taler`, { kasse: jetzt.stadt, holz: await holz() });
    await p.waitForTimeout(1500);
    // Ohne Jacki hat die Feier zwei Wege. Hier geht es im Bauhof weiter.
    const f = await feier(), bleiben = f.find((x) => x.name === 'feier:bleiben');
    if (!bleiben || !f.some((x) => x.name === 'feier:los')) return { id, fehler: 'keine Feier', knoepfe: f };
    if (id === 'markt_dorf') await shot('6_dorfladen');
    await tap(bleiben, 600);
    if (!(await waitFor(async () => !(await feier()).length, 3000))) return { id, fehler: 'die Feier bleibt stehen' };
    return null;
  }
  return { id, fehler: 'zu viele Griffe' };
};
const zurKarte = async () => { await sprecherWeg(); await waitFor(async () => { if ((await active())[0] !== 'Bauhof') return true; const r = await btn('Bauhof', T.back); if (r) await tap(r, 900); return false; }, 15000); await karteDa(); await kartefrei(); await sprecherWeg(); };
/** Alles, was fertig im Lager liegt, auf die Karte stellen: Hammer, Kärtchen, goldenes Feld. */
const stelle = async () => {
  for (const t0 = Date.now(); Date.now() - t0 < 150000;) {
    if (await brief()) continue;
    const x = await lies(`const id = window.__town.layout.stock.map((q) => q.id).find((q) => q !== 'gluecksschwein'); if (!id) return { fertig: 1, zu: m.building ? m.doneAt : null };
      if (m.fly?.isPlaying() || m.busy) return { warte: 1 };
      if (m.festBox) return { tipp: m.festGo };
      if (m.card) return { tipp: m.closeAt };
      if (!m.building) return { tipp: m.buildAt };
      if (m.pickId() !== id) return { tipp: m.barAt.find((q) => q.id === id) ?? null };
      const f = m.handFree(); return { feld: m.freeAt(), id };`);
    if (x.fertig) { if (x.zu) await tap(x.zu, 600); return true; }
    if (x.feld) {
      // Liegt das Feld am Rand oder außerhalb, schiebt der Finger zuerst die Karte.
      const { width: BW, height: BH } = VP, mx = BW / 2, my = BH / 2, dx = mx - x.feld.x, dy = my - x.feld.y;
      if (Math.abs(dx) > BW / 2 - 130 || dy > BH / 2 - 170 || -dy > BH / 2 - 230) {
        const k = (n, g) => Math.max(-g, Math.min(g, n));
        await drag({ x: mx, y: my }, { x: mx + k(dx, BW / 2 - 90), y: my + k(dy, BH / 2 - 190) });
        await p.waitForTimeout(500);
      } else await tap(x.feld, 600);
    } else if (x.tipp) await tap(x.tipp, 600); else await p.waitForTimeout(300);
  }
  console.log('Stand:', JSON.stringify(await lies(`return { busy: m.busy, building: m.building, fest: !!m.festBox, card: m.card?.id ?? null, fly: !!m.fly?.isPlaying(), pick: m.pickId?.() ?? null, frei: m.freeAt?.() ?? null, leiste: m.barAt.map((q) => q.id) }`)));
  return false;
};
/** Volle Blasen der Schreinerei und der Kuhweide antippen. */
const sammle = async () => {
  for (const id of ['schreinerei', 'kuhweide']) {
    await kartefrei();
    await lies(`const q = window.__town.layout.placed.find((x) => x.id === '${id}'); if (q) { const a = m.houses.find((x) => x.p.uid === q.uid); m.stopFly(); m.view = { ...m.view, ...(a ? { x: a.at?.x ?? m.view.x, y: a.at?.y ?? m.view.y } : {}) }; m.clampView(); m.apply(); }`).catch(() => null);
    const at = await lies(`return m.tagPt('ware', '${id}')`);
    if (at) await tap(at, 700);
  }
};

await auftraege();
s = await sv();
check(s.city.tally.orders === 3 && s.city.ruf.level === 2, 'Drei Aufträge erfüllt, der Stadtruf ist gestiegen', [s.city.tally.orders, s.city.ruf]);
await shot('4_auftraege');
let halt = null;
check(await zumBauhof(), 'Im Bauhof');
for (const id of ['bauernhaus', 'bauernhaus', 'bauernhaus', 'schreinerei']) { halt = await baue(id); if (halt) break; }
check(!halt, 'Drei Bauernhäuser und die Schreinerei gebaut', halt ?? '');
await zurKarte();
check(await stelle(), 'Alles steht auf der Karte', await lies('return window.__town.layout.stock'));
await kartefrei();
s = await sv();
check(s.city.goals[0] === true, 'Das Ziel des Hofviertels ist erfüllt', await lies(`return c.goalStatus(c.src, 0)`));
await sammle();
const rest = await holz();
await shot('5_viertel');
await zumBauhof();
halt = await baue('markt_dorf');
check(!halt, 'Der Dorfladen ist eröffnet', halt ?? '');
s = await sv();
const summe = buch.reduce((n, [, x]) => n + x, 0), bauten = buch.filter(([, x]) => x > 0).reduce((n, [, x]) => n + x, 0);
console.log('Buch:', JSON.stringify(buch));
console.log(`Stadtkasse ${KASSE} − ${bauten} + ${bauten - summe} = ${s.stadt} · Holz vor dem Dorfladen ${rest}, danach ${await holz()} · ${griffe} Griffe im Bauhof · ${Math.round((Date.now() - beginn) / 1000)} s im Testlauf`);
check(!!s.shops.dorf && s.mode === 'hof' && s.day === 8 && s.stars === 20, 'Am selben Abend, ohne einen weiteren Spieltag', [Object.keys(s.shops), s.day, s.stars]);
check(bauten === 3800 && KASSE - summe === s.stadt && s.stadt >= 0, 'Die Rechnung stimmt auf den Taler: 3.800 ausgegeben, Aufträge dazu', [KASSE, summe, s.stadt]);
check(s.zahl.startgeld === 1 && !s.zahl.startgeldNeu, 'Danach kommt nichts mehr nach', s.zahl);

// ---------- 3. Ältere Stände ----------
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
const alt = (o) => ({ ...stand, ...shop({ day: 11, stars: 27, seen: 12, taler: 700, level: 6, xp: 2600 }), lang: L, know: 12, news: 12, miles: ['hof-sterne'], hubSeen: true, heuteSeen: true, stadt: 128, ...o,
  city: { ...stand.city, built: { gluecksschwein: 1, kuhweide: 1, wachhaus: 1, schreinerei: 1, bauernhaus: 3 }, goals: [true], tally: { ...stand.city.tally, orders: 3 }, firstOrders: 3, shipped: ['hof'], name: 'Lindenau', rampAt: Date.now(), kampf: { ...stand.city.kampf, seen: true } }, story: { ...stand.story, handover: 99, ...o.story } });
const schild = (ms = 9000) => waitFor(() => lies(`const o = m.children.getByName('startgeld'); const t = o?.list.filter((x) => x.type === 'Text'); return t ? [...t.map((x) => x.text), Math.min(...t.map((x) => x.scaleX))] : null`), ms);
await seed(alt({}));
await karteDa();
let zettel = await schild(20000);
check(!!zettel && zettel[1].startsWith('+') && DREI.test(zettel[1]) && zettel[2] > 0.95, 'Älterer Stand ohne Dorfladen: Ein Schild sagt es, in voller Schriftgröße', zettel);
await shot('7_schild');
s = await sv();
check(s.stadt === 3128 && s.zahl.startgeld === 1, '3.000 Taler dazu, einmal', s.stadt);
await p.waitForTimeout(1500);
await p.reload();
await p.waitForTimeout(2500);
await karteDa();
zettel = await schild(4000);
check(!zettel && (await sv()).stadt === 3128, 'Nach dem Neuladen kein Schild und kein Geld mehr', [zettel, (await sv()).stadt]);
// Fünf Stunden weg.
const fern = alt({ lastAt: Date.now() - 5 * 3600000 });
Object.assign(fern.city, { rampAt: fern.lastAt, made: { kuhweide: 0 } });
// Das Schild kommt vor der Tafel oder wartet, bis sie zu ist. Der Wächter läuft deshalb schon beim Laden mit.
await p.addInitScript(() => { window.__schild = false; setInterval(() => { if (window.__game?.scene.getScene('Map')?.children?.getByName('startgeld')) window.__schild = true; }, 60); });
await seed(fern);
await karteDa();
const weg = await waitFor(() => lies(`const t = []; const walk = (o) => { if (o.type === 'Text') t.push(o.text); o.list?.forEach(walk); }; (m.card?.parts ?? []).forEach(walk); return t.length ? t : null`), 12000);
check(!!weg && (await sv()).stadt >= 3128 && !weg.some((x) => DREI.test(x)), 'Fünf Stunden weg: Die Tafel nennt es nicht als Verdienst', weg);
await shot('8_weg');
// Seit 0.99.54 liegt kein Schild mehr auf der Tafel: Es kommt, sobald sie zu ist.
if (weg) { const auf = await p.evaluate(() => window.__schild); const zu = await btn('Map', T.weiter); if (zu) await tap(zu, 700); await kartefrei(); check(!auf, 'Auf der Tafel liegt kein Schild'); check(!!(await waitFor(() => p.evaluate(() => window.__schild), 25000)), 'Das Schild kommt trotzdem'); }
// Dorfladen schon eröffnet.
await seed(alt({ shops: { dorf: shop({}) } }));
await karteDa();
zettel = await schild(4000);
check(!zettel && (await sv()).stadt === 128, 'Mit eröffnetem Dorfladen gibt es nichts', [zettel, (await sv()).stadt]);
// Übergabe gleich am Anfang übersprungen.
await seed({ ...alt({}), city: { ...stand.city, rampAt: Date.now() }, story: { ...stand.story, handover: 0 } });
await karteDa();
j = await waitFor(async () => { const x = await jacki(); return x.key ? x : null; }, 15000) || await jacki();
if (j.skip) await tap(j.skip, 300);
// Über dem gelben Band der Karte wartet jedes Schild bis zu neun Sekunden.
zettel = await schild(20000);
check(j.key === 'blick' && !!zettel && (await sv()).story.handover === 99, '„Überspringen“: Statt Jacki sagt es ein Schild', [j.key, zettel]);
// Übergabe schon hinter dem Schritt „kasse“: Das Schild wartet hinter Jackis Blase. „Überspringen“ darf es nicht noch einmal einreihen.
await seed({ ...alt({ stadt: 200 }), city: { ...stand.city, shipped: ['hof'], ramp: { holz: 30 }, name: 'Lindenau', rampAt: Date.now() }, story: { ...stand.story, handover: 4 } });
await karteDa();
await p.evaluate(() => { window.__schilder = new Set(); setInterval(() => { const o = window.__game.scene.getScene('Map').children.getByName('startgeld'); if (o) window.__schilder.add(o); }, 60); });
const schilder = () => p.evaluate(() => window.__schilder.size);
j = await waitFor(async () => { const x = await jacki(); return x.skip ? x : null; }, 15000) || await jacki();
const wartend = await lies(`return s.zahl.startgeldNeu ?? 0`);
if (j.skip) await tap(j.skip, 300);
await waitFor(schilder, 20000);
// Es steht gut zwei Sekunden, ein zweites käme spätestens neun Sekunden danach.
await p.waitForTimeout(13000);
s = await sv();
check(j.key.startsWith('bauhof') && wartend === 1 && (await schilder()) === 1 && s.stadt === 3200 && s.story.handover === 99 && !s.zahl.startgeldNeu, '„Überspringen“ nach dem Schritt „kasse“: genau ein Schild, genau 3.000 Taler', [j.key, wartend, await schilder(), s.stadt, s.story.handover]);

const fehlt = await p.evaluate(() => [...(window.__i18n?.missing || [])]);
check(!fehlt.length, 'Keine fehlenden Übersetzungen', fehlt);
check(!errs.length, 'Keine Fehler im Browser', errs.slice(0, 5));
await b.close();
console.log(fails.length ? `FEHLER (${fails.length}): ${fails.join(' | ')}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
