// Sahne-Laden mit zwei Reitern, Jackis Sahnetorte, Flaschenorgel und Sahnetupfer (seit 0.99.12).
// 1. Beim Öffnen „Vorteile“ mit den fünf alten Zeilen, daneben „Für dich“ mit goldenem Punkt. Die leere Tortenplatte führt dorthin.
// 2. Torte kaufen: Der Stand ändert sich sofort, die Torte wächst um eine Etage. Ein Tipp lässt sie hüpfen. Im Titelbild steht sie neben Jacki.
// 3. Flaschenorgel: Stufe 1 acht Flaschen, Stufe 2 zwölf und die Kuhglocke, Stufe 3 das Notenband. Tippen, mehrere Finger, Wischen, Aufnehmen, Drehen, Speichern.
// 4. Der Gruß klingt beim Betreten eines Ladens genau einmal. 5. Sahnetupfer auf der Karte und im Sahne-Laden, jeder Punkt nur einmal.
//    Dazu die Funde der Durchsicht: kein doppelter Kauf, ein volles Lied geht nicht mit einem Tipp verloren, Tupfer nur, wo man sie sieht.
// 6. Alles gekauft, dazu der alte Look: nichts stößt an, nichts ragt hinaus.
//   node tests/sahne.mjs <port|land|lang> <de|en|es|ru>     Bilder nach /tmp/t (Sa<p|l|n>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VPS = { port: { width: 720, height: 1280 }, land: { width: 1280, height: 720 }, lang: { width: 720, height: 1560 } };
const VP = VPS[fmt];
const tag = `Sa${{ port: 'p', land: 'l', lang: 'n' }[fmt]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: VP, hasTouch: true });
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
const ERFOLGE = await p.evaluate(() => window.__schmuck.erfolgeIds);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const ort = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 250) => { const q = await ort(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const bis = (f, a, ms = 20000) => p.waitForFunction(f, a, { timeout: ms, polling: 50 }).then(() => true, () => false);
const shop = (o) => ({ day: 9, taler: 900, stars: 12, upgrades: {}, ...o });
const stand = (o) => ({
  v: 3, mode: 'dorf', stadt: 12800, know: 15, news: 15, started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ERFOLGE, tutDone: true, won: false, marktOpen: true, hubSeen: true, heuteSeen: true,
  music: 0, sound: 0, umgebung: 0, lang: L, shops: { hof: shop({ stars: 90 }) }, miles: ['hof-sterne'], story: { prolog: 'gesehen', later: 0, moments: [], notes: [], cards: ['k1'], handover: 99, szenen: ['hof', 'dorf'] },
  extra: { tupfer: o.sahne ?? 0, melodie: [], gruss: false }, ...shop({}), ...o,
});
const los = (sc) => p.evaluate((sc) => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(sc), sc);
const da = async (sc) => { const ok = await bis((sc) => window.__game.scene.isActive(sc) && window.__game.scene.getScene(sc).sys.settings.status === 5, sc, 30000); await p.waitForTimeout(500); return ok; };
const oeffne = async (sc, s, q = '') => { await laden(p, KEY, s, { url: URL0 + q }); await los(sc); await da(sc); };
/** Texte und Knöpfe der Szene. Ist die Orgel offen, nur die Tafel. */
const bild = (sc = 'Sahne') => p.evaluate((sc) => {
  const s = window.__game.scene.getScene(sc); const W = s.scale.width; const H = s.scale.height; const T = []; const K = [];
  const auf = window.__orgel.state.offen;
  const walk = (o) => {
    if (!o.visible) return;
    if (o.type === 'Text' && o.text) { const r = o.getBounds(); T.push({ t: o.text, x: r.x, y: r.y, r: r.right, b: r.bottom, k: r.width / o.width }); }
    if (o.type === 'Container') {
      const txt = o.list.find((c) => c.type === 'Text');
      if (o.input && txt) K.push({ t: txt.text, name: o.name, x: o.x, y: o.y, w: o.width, h: o.height, an: o.input.enabled && o.getData('enabled') !== false, punkt: !!o.getData('hinweis') });
      o.list.forEach(walk);
    }
  };
  s.children.list.filter((o) => (auf ? o.depth >= 5000 : (o.depth ?? 0) < 900)).forEach(walk);
  const stoss = [];
  T.forEach((a, i) => T.slice(i + 1).forEach((c) => { const w = Math.min(a.r, c.r) - Math.max(a.x, c.x); const h = Math.min(a.b, c.b) - Math.max(a.y, c.y); if (w > 3 && h > Math.min(a.b - a.y, c.b - c.y) * 0.34) stoss.push([a.t.slice(0, 24), c.t.slice(0, 24), Math.round(w), Math.round(h)]); }));
  // Ein Knopf darf keinen fremden Text und keinen anderen Knopf berühren.
  const kasten = (k) => ({ x: k.x - k.w / 2, r: k.x + k.w / 2, y: k.y - k.h / 2, b: k.y + k.h / 2 });
  K.forEach((k, i) => {
    const a = kasten(k);
    T.filter((t) => t.t !== k.t).forEach((t) => { if (Math.min(a.r, t.r) - Math.max(a.x, t.x) > 2 && Math.min(a.b, t.b) - Math.max(a.y, t.y) > 6) stoss.push([`[${k.t}]`, t.t.slice(0, 24)]); });
    K.slice(i + 1).forEach((o) => { const c = kasten(o); if (Math.min(a.r, c.r) - Math.max(a.x, c.x) > 0 && Math.min(a.b, c.b) - Math.max(a.y, c.y) > 0) stoss.push([`[${k.t}]`, `[${o.t}]`]); });
  });
  const rahmen = auf ? window.__orgel.state.rahmen : { x: 0, y: 0, w: W, h: H };
  const raus = T.filter((a) => a.x < rahmen.x + (auf ? 12 : 4) || a.r > rahmen.x + rahmen.w - (auf ? 12 : 4) || a.y < rahmen.y || a.b > rahmen.y + rahmen.h).map((a) => a.t);
  const bilder = s.children.list.filter((o) => o.type === 'Image' && /^(torte|jacki)/.test(o.name)).map((o) => o.name);
  return { texte: T.map((a) => a.t), klein: T.filter((a) => a.k < 0.62).map((a) => [a.t, +a.k.toFixed(2)]), knoepfe: K, stoss, raus, bilder, tab: s.tab, spots: s.spots, stufe: s.torte?.stufe, W, H };
}, sc);
const passt = async (was, sc) => { const v = await bild(sc); check(!v.stoss.length && !v.raus.length && !v.klein.length, `${was}: alles lesbar, nichts stößt an`, { stoss: v.stoss, raus: v.raus, klein: v.klein }); return v; };
const knopf = (v, name) => v.knoepfe.find((k) => k.name === name);
const reiter = async (id) => { const v = await bild(); await tap(v.spots[`tab:${id}`], 100); await bis((id) => window.__game.scene.getScene('Sahne').tab === id && window.__game.scene.getScene('Sahne').sys.settings.status === 5, id); await p.waitForTimeout(400); };
/** Mehrere Finger zugleich, wieder los mit `window.__los()`. */
const finger = (orte) => p.evaluate((orte) => {
  const c = window.__game.canvas; const r = c.getBoundingClientRect(); const k = r.width / window.__game.scale.width;
  const t = orte.map((o, n) => new Touch({ identifier: 40 + n, target: c, clientX: r.left + o.x * k, clientY: r.top + o.y * k, pageX: r.left + o.x * k, pageY: r.top + o.y * k }));
  c.dispatchEvent(new TouchEvent('touchstart', { touches: t, targetTouches: t, changedTouches: t, bubbles: true, cancelable: true }));
  window.__los = () => c.dispatchEvent(new TouchEvent('touchend', { touches: [], targetTouches: [], changedTouches: t, bubbles: true, cancelable: true }));
}, orte);
const kaufe = async (id) => { const v = await bild(); await tap(v.spots[id], 60); };
const o = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__orgel.state)));
const hit = async (id) => (await o()).hits.find((h) => h.id === id);
const orgelAuf = async () => { const v = await bild(); await tap(v.spots.spielen, 100); const ok = await bis(() => window.__orgel.state.offen); await p.waitForTimeout(450); return ok; };

// ---------- 1. Reiter ----------
await oeffne('Sahne', stand({ sahne: 37 }));
let v = await passt('Vorteile');
check(v.tab === 'vorteile' && ['start', 'frisch', 'geduld', 'sorte', 'herz'].every((id) => v.spots[id]), 'Beim Öffnen steht der Reiter „Vorteile“ mit den fünf alten Ausbauten', Object.keys(v.spots));
const zeilen = ['start', 'frisch', 'geduld', 'sorte', 'herz'].map((id) => [v.spots[id].x, v.spots[id].y]);
check(knopf(v, 'tab:fein')?.punkt && !knopf(v, 'tab:vorteile')?.punkt, 'Goldener Punkt am anderen Reiter, nicht am offenen', v.knoepfe.filter((k) => k.name.startsWith('tab')));
await shot('1_vorteile');
check(v.stufe === 0 && !!v.spots.sahnetorte, 'Ohne Etage steht eine leere Tortenplatte da');
await tap(v.spots.sahnetorte, 100);
await bis(() => window.__game.scene.getScene('Sahne').tab === 'fein');
await p.waitForTimeout(500);
v = await passt('Für dich');
check(v.tab === 'fein' && ['torte', 'orgel', 'tausch', 'koerbe', 'bauplatz'].every((id) => v.spots[id]), 'Ein Tipp auf die leere Platte öffnet „Für dich“ mit fünf Sachen', Object.keys(v.spots));
check(JSON.stringify(['tausch', 'koerbe', 'bauplatz'].map((id) => [v.spots[id].x, v.spots[id].y])) === JSON.stringify(zeilen.slice(2)), 'Die Knöpfe stehen in beiden Reitern an denselben Stellen');
check(!v.spots.spielen, 'Ohne Orgel gibt es keinen Knopf „Spielen“');

// ---------- 2. Torte ----------
for (const n of [1, 2]) {
  await kaufe('torte');
  check((await sv()).perks.torte === n, `Etage ${n}: sofort im Spielstand`);
  check(await bis((n) => window.__game.scene.getScene('Sahne').torte.stufe === n, n, 6000), `Die Torte wächst auf ${n}`);
  if (n === 1) { await p.waitForTimeout(120); await shot('2_waechst'); }
  await p.waitForTimeout(1000);
}
let s = await sv();
check(s.sahneSpent === 13 && s.sahne === 37, 'Zwei Etagen kosten 5 und 8 Sahne-Punkte', [s.sahne, s.sahneSpent]);
await tap((await bild()).spots.sahnetorte, 60);
check(await p.evaluate(() => window.__game.scene.getScene('Sahne').torte.getData('huepft') === true), 'Ein Tipp auf die Torte lässt sie hüpfen');
check((await bild()).tab === 'fein', 'Mit Torte bleibt der Reiter beim Tippen, wie er ist');
await reiter('vorteile');
v = await bild();
check(v.stufe === 2, 'Die Torte steht auch neben „Vorteile“');

// Ein Kauf je Tipp: zwei Finger zugleich und ein Doppeltipp kaufen nur eine Stufe
await reiter('fein');
v = await bild();
await finger([{ x: v.spots.torte.x - 20, y: v.spots.torte.y }, { x: v.spots.torte.x + 20, y: v.spots.torte.y }]);
await p.evaluate(() => window.__los());
await p.waitForTimeout(1200);
check((await sv()).perks.torte === 3, 'Zwei Finger zugleich kaufen nur eine Stufe', (await sv()).perks);
{
  const q = await ort((await bild()).spots.orgel);
  await p.evaluate(() => { window.__save().sahne += 40; window.__save().extra.tupfer += 40; const s = window.__game.scene.getScene('Sahne'); s.scene.restart({ quiet: true, tab: 'fein' }); });
  await p.waitForTimeout(600);
  await p.mouse.click(q.x, q.y); await bis(() => window.__game.scene.getScene('Sahne').spots.spielen, null, 5000); await p.mouse.click(q.x, q.y);
  await p.waitForTimeout(1200);
  check((await sv()).perks.orgel === 1, 'Ein Doppeltipp auch', (await sv()).perks);
  await p.mouse.click(q.x, q.y); await p.waitForTimeout(600);
  check((await sv()).perks.orgel === 2, 'Kurz danach geht der nächste Kauf wieder', (await sv()).perks);
  await p.evaluate(() => { window.__save().perks.torte = 2; });
}

// Titelbild
await los('Menu'); await da('Menu');
const titel = await p.evaluate(() => {
  const s = window.__game.scene.getScene('Menu'); const t = s.children.list.find((x) => x.name === 'torte-titel'); if (!t) return null;
  const r = t.list[1].getBounds(); const c = s.children.list.find((x) => x.name === 'jacki-titel').getBounds();
  // Das Bild hat oben und an den Seiten freien Rand: Gemessen wird die sichtbare Torte.
  const k = t.list[1].scaleX; const x = t.x - 100 * k; const rr = t.x + 100 * k; const oben = t.y - 200 * k;
  const an = s.children.list.filter((q) => q.type === 'Container' && q.input && q !== t).map((q) => q.getBounds()).filter((q) => Math.min(q.right, rr) - Math.max(q.x, x) > 0 && Math.min(q.bottom, r.bottom) - Math.max(q.y, oben) > 0).length;
  return { stufe: t.stufe, x: t.x, y: t.y, jacki: Math.min(c.right, rr) - Math.max(c.x, x), an, drin: x >= 0 && rr <= s.scale.width };
});
check(titel?.stufe === 2 && titel.drin && titel.an === 0 && titel.jacki < 14, 'Im Titelbild steht sie neben Jacki, ohne Knöpfe oder Jacki zu verdecken', titel);
await shot('3_titel');
if (titel) {
  await tap({ x: titel.x, y: titel.y - 22 }, 40);
  check(await p.evaluate(() => window.__game.scene.getScene('Menu').children.list.find((x) => x.name === 'torte-titel').getData('huepft') === true), 'Auch dort hüpft sie beim Tippen');
}

// ---------- 3. Flaschenorgel ----------
await oeffne('Sahne', stand({ sahne: 60, sahneSpent: 0, perks: { torte: 2 } }));
await reiter('fein');
await kaufe('orgel');
await bis(() => !!window.__game.scene.getScene('Sahne').spots.spielen); await p.waitForTimeout(500);
v = await passt('Orgel gekauft');
check(!!v.spots.spielen, 'Mit der ersten Stufe kommt der Knopf „Spielen“');
await shot('4_orgel_zeile');
check(await orgelAuf(), 'Die Orgel öffnet sich');
let z = await o();
check(z.flaschen.length === 8 && z.stufe === 1 && z.hits.map((h) => h.id).join() === 'fertig', 'Stufe 1: acht Flaschen, sonst nur „Fertig“', z.hits);
check(z.flaschen.every((f) => f.w >= 76 && f.h >= 150), 'Jede Flasche ist groß genug für einen Finger', z.flaschen[0]);
await tap(z.flaschen[0], 30); await tap(z.flaschen[4], 30);
check((await o()).gespielt.join() === '0,4', 'Tippen spielt genau diese Flaschen', (await o()).gespielt);
// Wischen von der ersten zur letzten
const [q0, q7] = [await ort(z.flaschen[0]), await ort(z.flaschen[7])];
await p.mouse.move(q0.x, q0.y); await p.mouse.down(); await p.mouse.move(q7.x, q7.y, { steps: 4 }); await p.mouse.up();
await bis(() => window.__orgel.state.gespielt.length >= 10, null, 4000);
z = await o();
check([...z.gespielt.slice(2)].sort((a, c) => a - c).join() === '0,1,2,3,4,5,6,7', 'Wischen spielt alle acht Flaschen', z.gespielt);
// Drei Finger zugleich
await finger([0, 2, 4].map((i) => z.flaschen[i]));
await p.waitForTimeout(120);
await shot('5_orgel1');
z = await o();
check([...z.gespielt.slice(10)].sort().join() === '0,2,4', 'Drei Finger spielen einen Akkord', z.gespielt.slice(10));
await p.evaluate(() => window.__los());
await passt('Orgel Stufe 1');
await tap(await hit('fertig'), 400);
check(!(await o()).offen, '„Fertig“ schließt die Orgel');

await kaufe('orgel'); await p.waitForTimeout(700);
await orgelAuf();
z = await o();
check(z.flaschen.length === 12 && z.hits.map((h) => h.id).join() === 'glocke,fertig', 'Stufe 2: zwölf Flaschen und die Kuhglocke', z.hits);
check(z.flaschen.every((f) => f.w >= 76 && f.x - f.w / 2 >= z.rahmen.x && f.x + f.w / 2 <= z.rahmen.x + z.rahmen.w), 'Alle zwölf passen auf die Tafel', [new Set(z.flaschen.map((f) => f.y)).size, z.flaschen[0].w]);
await tap(z.hits[0], 50);
check((await o()).glocke && await bis(() => window.__orgel.state.schlaege >= 3, null, 8000), 'Die Kuhglocke schlägt den Takt', (await o()).schlaege);
await shot('6_orgel2');
await passt('Orgel Stufe 2');
await tap(await hit('glocke'), 300);
const schl = (await o()).schlaege; await p.waitForTimeout(1500);
check(!(await o()).glocke && (await o()).schlaege <= schl + 1, 'Noch ein Tipp, und sie schweigt', [schl, (await o()).schlaege]);
await tap(await hit('fertig'), 400);

await kaufe('orgel'); await p.waitForTimeout(700);
v = await passt('Orgel ganz ausgebaut');
await orgelAuf();
z = await o();
check(['glocke', 'aufnehmen', 'pause', 'loeschen', 'abspielen', 'speichern', 'gruss', 'fertig'].every((id) => z.hits.some((h) => h.id === id)), 'Stufe 3: Aufnehmen, Pause, Ton löschen, Abspielen, Speichern und Gruß', z.hits.map((h) => h.id));
const AUFNEHMEN = (await bild()).knoepfe.find((k) => k.name === 'orgel:aufnehmen').t;
const beispiel = await p.evaluate(() => window.__orgel.BEISPIEL);
check(z.band.join() === beispiel.join() && beispiel.length <= 16, 'Auf dem Band steht das Beispiel', z.status);
v = await passt('Orgel Stufe 3');
await shot('7_orgel3');
await tap(await hit('abspielen'), 100);
const vor = z.gespielt.length;
check((await o()).spielt && await bis((n) => window.__orgel.state.gespielt.length >= n, vor + 5, 8000), 'Abspielen: Die Flaschen spielen von selbst');
await shot('8_spielt');
check(await bis(() => !window.__orgel.state.spielt, null, 12000), 'und hören am Ende auf');
check((await o()).gespielt.slice(vor).join() === beispiel.filter((n) => n >= 0).join(), 'Es klang genau das Lied', (await o()).gespielt.slice(vor));
check(!(await sv()).extra.melodie.length, 'Bis hierher ist nichts gespeichert');
// Seite im Hintergrund, während das Lied läuft: Es geht da weiter, wo es war, statt alles auf einmal nachzuholen.
await tap(await hit('abspielen'), 100);
await bis((n) => window.__orgel.state.gespielt.length >= n, (await o()).gespielt.length + 2, 8000);
const mitte = (await o()).gespielt.length;
await p.evaluate(() => window.__game.loop.sleep()); await p.waitForTimeout(3000); await p.evaluate(() => window.__game.loop.wake());
await p.waitForTimeout(150);
z = await o();
check(z.spielt && z.gespielt.length - mitte <= 3, 'Nach einer Pause im Hintergrund kommt kein Tonhaufen', z.gespielt.length - mitte);
await bis(() => !window.__orgel.state.spielt, null, 12000);
check((await o()).gespielt.slice(-14).join() === beispiel.filter((n) => n >= 0).join(), 'und das Lied klingt bis zum Ende', (await o()).gespielt.slice(-14));
// Der Schalter ohne eigenes Lied: Das Beispiel grüßt, wird aber nicht zum eigenen Lied.
await tap(await hit('gruss'), 120);
s = await sv();
check(s.extra.gruss === true && !s.extra.melodie.length && (await o()).status === z.status, 'Der Schalter macht aus dem Beispiel kein eigenes Lied', [s.extra.melodie, (await o()).status]);
await tap(await hit('gruss'), 120);
// Aufnehmen
await tap(await hit('aufnehmen'), 150);
z = await o();
check(z.nimmt && !z.band.length, 'Aufnehmen beginnt mit einem leeren Band', z.status);
for (const i of [0, 4, 7]) await tap(z.flaschen[i], 90);
await tap(await hit('pause'), 90);
await tap(z.flaschen[11], 90); await tap(z.flaschen[2], 90);
await tap(await hit('loeschen'), 90);
check((await o()).band.join() === '0,4,7,-1,11', 'Töne und Pause reihen sich auf, der letzte lässt sich löschen', (await o()).band);
await shot('9_aufnahme');
// Mitten in der Aufnahme das Gerät drehen
const anders = VP.width > VP.height ? VPS.port : { width: VP.height, height: VP.width };
await p.setViewportSize(anders);
await bis((quer) => { const g = window.__game; return (g.scale.width > g.scale.height) === quer && window.__orgel.state.offen && g.scene.getScene('Sahne').sys.settings.status === 5; }, anders.width > anders.height);
await p.waitForTimeout(600);
z = await o();
check(z.offen && z.nimmt && z.band.join() === '0,4,7,-1,11', 'Drehen: Die Orgel ist noch offen, die Aufnahme geht weiter', { offen: z.offen, nimmt: z.nimmt, band: z.band });
await passt('Orgel Stufe 3 gedreht');
await tap(z.flaschen[5], 100);
check((await o()).band.join() === '0,4,7,-1,11,5', 'und der nächste Ton landet genau einmal auf dem Band', (await o()).band);
await p.setViewportSize(VP);
await bis((quer) => { const g = window.__game; return (g.scale.width > g.scale.height) === quer && window.__orgel.state.offen && g.scene.getScene('Sahne').sys.settings.status === 5; }, VP.width > VP.height);
await p.waitForTimeout(600);
await tap(await hit('speichern'), 200);
s = await sv();
check(s.extra.melodie.join() === '0,4,7,-1,11,5' && s.extra.gruss === true && (await o()).schalter, 'Speichern: Die Melodie liegt im Spielstand, der Gruß ist an, auch am Schalter', s.extra);
await shot('10_gespeichert');
await tap(await hit('gruss'), 150);
check((await sv()).extra.gruss === false && !(await o()).schalter, 'Der Schalter macht den Gruß aus');
await tap(await hit('gruss'), 150);
check((await sv()).extra.gruss === true && (await o()).schalter, 'und wieder an');
// Nichts aufgenommen oder nur Töne gelöscht: Das gespeicherte Lied kommt wieder.
await tap(await hit('aufnehmen'), 120);
check(!(await o()).band.length, 'Eine neue Aufnahme beginnt leer');
await tap(await hit('aufnehmen'), 120);
check((await o()).band.join() === '0,4,7,-1,11,5' && !(await o()).nimmt, 'Gleich wieder „Stopp“: Das gespeicherte Lied liegt noch da', (await o()).status);
await tap(await hit('loeschen'), 90); await tap(await hit('loeschen'), 90);
check((await o()).band.length === 4, 'Ton löschen kürzt das Band');
await tap(await hit('fertig'), 400); await orgelAuf();
check((await o()).band.join() === '0,4,7,-1,11,5', 'Beim nächsten Öffnen ist das gespeicherte Lied wieder ganz', (await o()).status);
// Das volle Band
await tap(await hit('aufnehmen'), 120);
z = await o();
for (let i = 0; i < 18; i++) await tap(z.flaschen[i % 12], 15);
check((await o()).band.length === 16 && !(await o()).nimmt, 'Bei sechzehn Tönen ist das Band voll', (await o()).status);
check((await sv()).extra.melodie.length === 6, 'Das gespeicherte Lied bleibt, bis man neu speichert');
const stoppKnopf = await hit('aufnehmen');
await tap(stoppKnopf, 40); await tap(stoppKnopf, 60);
check((await o()).band.length === 16, 'Wer nach dem letzten Ton noch auf „Stopp“ tippt, verliert nichts', (await o()).band.length);
const frage = () => p.evaluate((t) => window.__game.scene.getScene('Sahne').children.list.find((c) => c.name === 'orgel:aufnehmen').list.find((c) => c.type === 'Text').text !== t, AUFNEHMEN);
await bis((t) => window.__game.scene.getScene('Sahne').children.list.find((c) => c.name === 'orgel:aufnehmen').list.find((c) => c.type === 'Text').text === t, AUFNEHMEN, 9000);
await p.waitForTimeout(1600);
await tap(stoppKnopf, 40); await tap(stoppKnopf, 60);
check((await o()).band.length === 16 && !(await o()).nimmt && await frage(), 'Ein volles Lied geht nur nach einer Rückfrage weg, ein Doppeltipp zählt nicht');
await passt('Rückfrage beim vollen Band');
await shot('10b_rueckfrage');
await tap(await hit('fertig'), 400); await orgelAuf();
check((await o()).band.length === 16, 'Es liegt auch nach dem Schließen noch da');
await tap(await hit('aufnehmen'), 1100); await tap(await hit('aufnehmen'), 120);
check((await o()).nimmt && !(await o()).band.length, 'Mit „Neu anfangen?“ beginnt eine leere Aufnahme');
await tap(await hit('fertig'), 400);
const rest = await p.evaluate(() => ({ t: ['orgel_regal', 'orgel_licht'].filter((k) => window.__game.textures.exists(k)), n: window.__game.scene.getScene('Sahne').children.list.filter((c) => c.depth >= 5000).length }));
check(!rest.t.length && !rest.n, 'Nach dem Schließen bleibt nichts liegen', rest);

// ---------- 4. Gruß ----------
const besuch = async () => {
  await p.evaluate(() => window.__town.play(window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor'), window.__save().mode));
  await da('Shop');
  await bis(() => !window.__fahrt.zu(), null, 8000); await p.waitForTimeout(500);
};
const gruesse = async () => (await o()).gruesse;
const mitGruss = () => p.evaluate(() => { const e = window.__save().extra; e.melodie = [0, 4, 7, -1, 11, 5]; e.gruss = true; });
await mitGruss();
await los('Map'); await da('Map');
await besuch();
let gr = await gruesse();
check(await bis(() => window.__orgel.state.gruesse[0]?.klang === 5, null, 8000), 'Der Gruß klingt ganz', gr);
check(gr.length === 1 && gr[0].n === 5 && gr[0].s <= 4.2, 'Beim Betreten des Ladens klingt die Melodie, höchstens rund vier Sekunden', gr);
await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); s.scene.restart(s.stats); }); await da('Shop'); await p.waitForTimeout(500);
await p.setViewportSize(anders); await p.waitForTimeout(1500); await p.setViewportSize(VP); await p.waitForTimeout(1500); await da('Shop');
check((await gruesse()).length === 1, 'Neuaufbau und Drehen: kein zweiter Gruß', await gruesse());
await los('Map'); await da('Map'); await besuch();
check((await gruesse()).length === 2, 'Beim nächsten Besuch klingt sie wieder');
// Gleich weiter: Der Rest des Lieds kommt nicht mit.
await p.evaluate(() => { const e = window.__save().extra; e.melodie = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3]; });
await los('Map'); await da('Map');
await p.evaluate(() => window.__town.play(window.__game.scene.getScene('Map'), window.__save().mode));
await bis(() => window.__orgel.state.gruesse.length === 3, null, 12000);
await los('Map'); await da('Map'); await p.waitForTimeout(4500);
gr = await gruesse();
check(gr.length === 3 && gr[2].klang < gr[2].n, 'Wer den Laden gleich wieder verlässt, nimmt den Gruß nicht mit', gr[2]);
// Drehen, solange die Tür noch zu ist: Der Gruß fällt nicht aus. (Der Aufbau läuft hinter der Tür, danach startet die Szene neu.)
await mitGruss();
await p.evaluate(() => {
  const s = window.__game.scene.getScene('Shop');
  s.events.once('create', () => { window.__vorher = window.__orgel.state.gruesse.length; s.scene.restart(s.stats); });
  window.__town.play(window.__game.scene.getScene('Map'), window.__save().mode);
});
await bis(() => window.__orgel.state.gruesse.length === 4, null, 12000);
check(await p.evaluate(() => window.__vorher) === 3 && (await gruesse()).length === 4, 'Baut sich der Laden noch hinter der Tür neu auf, klingt der Gruß trotzdem', (await gruesse()).length);
await p.evaluate(() => { window.__save().extra.gruss = false; });
await los('Map'); await da('Map'); await besuch();
check((await gruesse()).length === 4, 'Mit ausgeschaltetem Gruß bleibt es still');

// ---------- 5. Sahnetupfer ----------
const tupf = () => p.evaluate(() => ({ ...window.__tupfer }));
/** Hält das Spiel an, sobald der `n`-te Tupfer sitzt, für ein Bild. */
const halt = (n) => p.evaluate((n) => new Promise((ok) => { const g = window.__game; const t0 = performance.now(); const id = setInterval(() => { const t = window.__tupfer; if (t.tupfer >= n || performance.now() - t0 > 30000) { clearInterval(id); if (t.tupfer >= n) g.loop.sleep(); ok(t.tupfer >= n); } }, 8); }), n);
const weiter = () => p.evaluate(() => window.__game.loop.wake());
await laden(p, KEY, stand({ sahne: 37, extra: { tupfer: 34, melodie: [], gruss: false } }), { url: URL0 });
await da('Map');
check(await halt(2), 'Auf der Karte: Neue Sahne-Punkte bekommen ihre Tupfer');
await p.waitForTimeout(60); await shot('11_tupfer_karte');
check((await sv()).extra.tupfer === 37, 'Der Spielstand merkt sich alle drei sofort');
check(await p.evaluate(() => window.__game.scene.getScene('Map').children.list.some((c) => c.name === 'sahne-schild')), 'Dazu hängt ein kleines Schild mit der Zahl');
await weiter();
const t0 = Date.now();
check(await bis(() => !window.__tupfer.laeuft, null, 9000), 'und verschwindet von selbst', `${Date.now() - t0} ms`);
let t = await tupf();
check(t.tupfer === 3 && t.zahl === 37 && t.laeufe === 1, 'Drei Punkte, drei Tupfer, am Ende die ganze Zahl', t);
await p.waitForTimeout(1500);
check((await tupf()).laeufe === 1 && await p.evaluate(() => !window.__game.scene.getScene('Map').children.list.some((c) => c.name === 'sahne-schild')), 'Danach ist Ruhe');
// Im Fotomodus und hinter einer Tafel der Seite warten sie.
await p.evaluate(() => { window.__game.scene.getScene('Map').enterPhoto(); const s = window.__save(); s.sahne += 1; });
await p.waitForTimeout(2200);
check((await tupf()).laeufe === 1 && (await sv()).extra.tupfer === 37, 'Im Fotomodus warten die Tupfer');
await p.evaluate(() => { window.__game.scene.getScene('Map').exitPhoto(); window.__sichern.open(window.__game.scene.getScene('Map'), 1, () => undefined); });
await p.waitForTimeout(2200);
check((await tupf()).laeufe === 1, 'Hinter der Tafel „Sicherung“ auch');
await p.keyboard.press('Escape');
check(await bis(() => window.__tupfer.laeufe === 2 && !window.__tupfer.laeuft, null, 12000), 'Danach kommen sie', await tupf());
await p.waitForTimeout(500);
await p.evaluate(() => { const s = window.__save(); s.sahne -= 1; s.extra.tupfer -= 1; window.__tupfer.laeufe = 1; window.__tupfer.tupfer = 3; });
await los('Sahne'); await da('Sahne');
await p.evaluate(() => { const s = window.__save(); s.sahne += 9; });
check(await halt(3 + 4), 'Im Sahne-Laden landen die Tupfer auf der Zahl');
await p.waitForTimeout(60); await shot('12_tupfer_laden');
await weiter();
await bis(() => !window.__tupfer.laeuft, null, 9000);
t = await tupf();
check(t.tupfer === 9 && t.zahl === 46 && (await bild()).texte.some((x) => x.includes('46')), 'Neun Punkte auf einmal: höchstens sechs Tupfer, dann steht die ganze Zahl da', t);
// Weniger Bewegung
await p.evaluate(() => { const s = window.__save(); s.calm = true; s.sahne += 2; });
await bis(() => window.__tupfer.laeufe >= 3, null, 9000); await bis(() => !window.__tupfer.laeuft, null, 9000);
t = await tupf();
check(t.laeufe === 3 && t.tupfer === 10 && t.zahl === 48, 'Mit „Weniger Bewegung“ ein Tupfer und gleich die ganze Zahl', t);
// Neue Punkte beim Öffnen: Die Zahl beginnt beim alten Stand und fällt nicht erst zurück. Ein Tipp irgendwohin beendet die Tupfer.
await p.evaluate(() => { const s = window.__save(); s.calm = false; s.sahne += 6; });
await los('Menu');
await da('Menu');
const zahlen = (sc) => p.evaluate((sc) => { const t = window.__game.scene.getScene(sc).children.list.filter((o) => o.type === 'Text').map((o) => o.text).find((x) => /\b(48|54)\b/.test(x)); return t ?? ''; }, sc);
if (!(await tupf()).laeuft && (await tupf()).laeufe === 3) check(/\b48\b/.test(await zahlen('Menu')), 'Im Titelbild steht zuerst die alte Zahl', await zahlen('Menu'));
check(await halt(12), 'Auch im Titelbild landen die Tupfer auf der Zahl');
await p.waitForTimeout(60); await shot('12b_tupfer_titel');
await weiter();
await tap({ x: VP.width / 2, y: 4 }, 60);
check(!(await tupf()).laeuft && (await tupf()).zahl === 54 && /\b54\b/.test(await zahlen('Menu')), 'Ein Tipp irgendwohin, und die ganze Zahl steht da', [await tupf(), await zahlen('Menu')]);
await p.evaluate(() => { const s = window.__save(); s.sahne += 6; window.__mit = []; const g = window.__game; g.events.on('postrender', () => { const s = g.scene.getScene('Sahne'); if (!g.scene.isActive('Sahne')) return; const t = s.children.list.filter((o) => o.type === 'Text').map((o) => o.text.match(/\b(5[4-9]|60)\b/)?.[1]).find(Boolean); if (t && window.__mit.at(-1) !== +t) window.__mit.push(+t); }); });
await los('Sahne'); await da('Sahne');
await bis(() => window.__tupfer.laeufe === 5 && !window.__tupfer.laeuft, null, 12000);
const mit = await p.evaluate(() => window.__mit);
check(mit[0] === 54 && mit.at(-1) === 60 && mit.every((n, i) => !i || n > mit[i - 1]), 'Beim Öffnen des Sahne-Ladens zählt die Zahl nur hinauf', mit);
// Laden: am Abend macht Jackis Satz dem Schild Platz, beim Besuch bleiben die Knöpfe frei.
const TAG = { rank: 9, total: 12, done: false, sahne: 0, stadt: 0, sorted: 20, tidy: 5, wrong: 0, served: 14, bonusSales: 3, missed: 1, soured: 1, made: 0, homemadeSold: 0, leftSour: 0, earned: 420, bestCombo: 9, stars: 2, bonus: 10, penalty: 0, lost: 0, rent: 0, closed: false, bankrupt: false, pfand: 0, untidy: 0, kasse: 0, korb: 0, wishes: 0, wishTotal: 0, inspect: 0, goal: 0, goalBonus: 0, bioSold: 0, bioSour: 0, seal: 0, won: false, xp: 0, newSorts: [], auto: 0 };
const schildLage = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Shop'); const b = s.children.list.find((c) => c.name === 'sahne-schild')?.getBounds(); if (!b) return null;
  const satz = s.children.list.find((c) => c.name === 'jacki-satz');
  const an = s.children.list.filter((c) => c.type === 'Container' && c.visible && c.input && c.list.some((x) => x.type === 'Text') && c.name !== 'sahne-schild').filter((c) => { const r = c.getBounds(); return Math.min(r.right, b.right) - Math.max(r.x, b.x) > 0 && Math.min(r.bottom, b.bottom) - Math.max(r.y, b.y) > 12; }).map((c) => c.list.find((x) => x.type === 'Text').text);
  return { satz: satz ? satz.visible : null, an };
});
await p.evaluate((d) => { window.__save().sahne += 3; window.__game.scene.getScene('Sahne').scene.start('Shop', d); }, TAG);
check(await halt((await tupf()).tupfer + 2), 'Am Abend im Laden kommen die Tupfer nach der Feier');
await p.waitForTimeout(60); await shot('12c_tupfer_abend');
let lage = await schildLage();
check(lage?.satz === false && !lage.an.length, 'Jackis Satz macht dem Schild Platz', lage);
await weiter();
await bis(() => { const s = window.__game.scene.getScene('Shop'); return !s.children.list.some((c) => c.name === 'sahne-schild'); }, null, 9000);
check(await p.evaluate(() => window.__game.scene.getScene('Shop').children.list.find((c) => c.name === 'jacki-satz').visible), 'und steht danach wieder da');
await p.evaluate(() => { const s = window.__save(); s.sahne += 2; s.stars = 30; if (!s.miles.includes('dorf-sterne')) s.miles.push('dorf-sterne'); window.__game.scene.getScene('Shop').scene.start('Shop', { visit: true, rank: 9, total: 30, newSorts: [], stars: 0 }); });
check(await halt((await tupf()).tupfer + 1), 'Beim Besuch im Laden auch');
await p.waitForTimeout(60); await shot('12d_tupfer_besuch');
lage = await schildLage();
check(lage && !lage.an.length, 'und das Schild verdeckt keinen Knopf', lage);
await weiter();
// Ältere Prüfläufe: nichts von selbst
await laden(p, KEY, stand({ sahne: 37, extra: { tupfer: 30, melodie: [], gruss: false } }), { url: `${URL0}?titel` });
await p.waitForTimeout(2500);
check((await tupf()).laeufe === 0, 'Mit „?titel“ kommt nichts von selbst');

// ---------- 6. Alles gekauft, alter Look ----------
const voll = { sahne: 139, sahneSpent: 132, perks: { start: 3, frisch: 2, geduld: 3, sorte: 3, herz: 1, torte: 5, orgel: 3, tausch: 1, koerbe: 1, bauplatz: 1 } };
await oeffne('Sahne', stand(voll));
v = await passt('Alles gekauft, Vorteile');
check(!v.knoepfe.some((k) => k.punkt) && v.stufe === 5, 'Alles gekauft: kein goldener Punkt mehr, die Torte hat fünf Etagen');
await reiter('fein');
await passt('Alles gekauft, Für dich');
await shot('13_voll');
await los('Menu'); await da('Menu'); await shot('14_titel_voll');
await oeffne('Sahne', stand({ ...voll, sahne: 60, sahneSpent: 40, perks: { torte: 3, orgel: 2 } }), '?look=alt');
await reiter('fein');
await passt('Alter Look');
await shot('15_alt');
await orgelAuf();
z = await o();
await tap(z.flaschen[3], 120);
await shot('16_alt_orgel');
check((await o()).gespielt.at(-1) === 3, 'Auch im alten Look spielt die Orgel');

const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(!miss.length, 'keine fehlenden Übersetzungen', miss);
console.log('errors', JSON.stringify(errs));
await b.close();
if (errs.length) console.log('FEHLER Seitenfehler', errs.length);
if (fails.length || errs.length) { console.log(`FEHLER (${fails.length}):`, fails.join(' | ')); process.exit(1); }
console.log('ALLES OK');
