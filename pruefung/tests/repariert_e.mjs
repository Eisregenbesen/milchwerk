// Fehler aus der Durchsicht von 0.99.5 in Rätsel, Tages-Challenge, Geschichte und Ton, jeder erst nachgestellt und dann behoben:
//  zurueck      Rätsel: „Zug zurück“, während verkaufte Ware noch fliegt: Alle Waren stehen, wo das Brett sie führt, nichts bleibt darüber liegen.
//  vorruecken   Rätsel: Eine gerade vorgerückte Ware, die man gleich weiterstellt, bleibt am neuen Platz.
//  finger       Rätsel: Ein zweiter Finger nimmt die gehaltene Ware nicht mit und legt sie nicht ab, der erste schon.
//  wirklich     Rätsel: Nach „Neu mischen“ und „Zug zurück“ steht auf dem Knopf wieder „Neu mischen“.
//  mitternacht  Tages-Challenge: Steht die Vorschau über Mitternacht offen, zeigt „Los geht’s“ erst den neuen Tag und startet dann ihn.
//  prolog       Der Prolog aus der Pause dreht sich mit, danach steht der Spieltag im neuen Format und ist noch pausiert.
//  zeiger       Einstieg: Der Zeigefinger auf der ersten Bestellung ist voll zu sehen, auch wenn er beim Zugreifen gerade ausblendete.
//               Seit 0.99.43 verschwindet er, solange man die Milch selbst zieht.
//  finale       Im Finale blättert auch ein Tipp neben die Blase weiter, wie in den anderen Szenen. Die Karte darunter bleibt gesperrt.
//  wagen        Der Lieferwagen mit der Postkarte fährt aus dem Bild, statt unterwegs zu verschwinden, und ist danach weg.
//  ton          Umgebungsgeräusche: Nach mehreren App-Wechseln laufen auf der Karte nicht mehr Schleifen als vorher, im Laden keine.
//  becken       Kein Rauschen der Festmusik (großes Becken) ist länger geplant, als sein Puffer reicht.
//   node tests/repariert_e.mjs <port|land> <de|en|es|ru> [a|b|c|d oder nur diese Prüfungen, mit Komma]   Bilder nach /tmp/t (RE<p|l>_<sprache>_*.png)
//   a: Rätsel und Tages-Challenge, b: Prolog und Einstieg, c: Finale und Postkarte, d: Ton (je Teil eine halbe bis eine Minute)
// Endet mit „ALLES OK“, sonst mit einer Zeile je FEHLER.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [fmt = 'land', L = 'de', only = ''] = process.argv.slice(2);
const P = fmt === 'port', VW = P ? 720 : 1280, VH = P ? 1280 : 720;
mkdirSync('/tmp/t', { recursive: true });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH }, hasTouch: true });
const p = await ctx.newPage();
const errs = [], fails = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
const shot = (n) => p.screenshot({ path: `/tmp/t/RE${fmt[0]}_${L}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o, ms = 80) => { if (!o) { check(false, 'Der Knopf oder Platz zum Antippen ist da'); return; } const q = await page(o); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.waitForTimeout(25); await p.mouse.up(); if (ms) await p.waitForTimeout(ms); };
/** Wartet auf einen Zustand statt auf die Uhr. Gezählt werden die Nachfragen: Bleibt der Rechner kurz stehen, ist die Wartezeit nicht um. */
const until = async (code, what, ms = 20000) => {
  for (let left = ms; left > 0; left -= 60) { if (await p.evaluate(`(() => { ${code} })()`)) return true; await p.waitForTimeout(60); }
  if (what) check(false, `Wartezeit vorbei: ${what}`);
  return false;
};
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'], notes: ['grundlagen'], cards: [], handover: 99 };
const shop = (o) => ({ day: 1, stars: 0, seen: 15, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, umgebung: 2, lang: L, story: STORY, ...shop({}), ...o });
const hof = (o) => v3({ day: 9, stars: 14, taler: 300, stock: { vollmilch: [5, 6, 8] }, ...o });
const stadt = (o) => v3({ mode: 'dorf', day: 14, stars: 12, seen: 6, stadt: 40000, taler: 900, miles: ['hof-sterne'], marktOpen: true, hubSeen: true, shops: { hof: shop({ day: 16, stars: 30, taler: 300 }) }, ...o });
const seed = async (s) => {
  if (p.url() === 'about:blank') await p.goto(URL0);
  await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.reload();
  await p.waitForFunction(() => !!window.__game && window.__game.scene.scenes.length > 3 && window.__game.scene.getScenes(true).some((s) => ['Menu', 'Map'].includes(s.scene.key)), null, { timeout: 60000 });
  await p.waitForTimeout(500);
};
const start = async (key, data) => {
  await p.evaluate(([k, d]) => { window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]);
  await p.waitForFunction((k) => window.__game.scene.isActive(k), key, { timeout: 60000 });
  await p.waitForTimeout(400);
};
/** Der Knopf, auf dem dieser Text steht (Muster), in der obersten Tafel der Szene. */
const knob = (key, re) => p.evaluate(([key, re]) => {
  const r = new RegExp(re); let f = null;
  const walk = (o, ox, oy) => { if (o.type !== 'Container') return; if (o.input?.enabled && o.list.some((c) => c.type === 'Text' && r.test(c.text)) && (!f || o.depth >= f.d)) f = { x: ox + o.x, y: oy + o.y, d: o.depth }; o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  window.__game.scene.getScene(key).children.list.forEach((o) => walk(o, 0, 0));
  return f;
}, [key, re]);
/** Vier Teile, damit jeder Lauf kurz bleibt. Der Ton hängt nicht an der Sprache, ihn einmal je Format zu prüfen reicht. */
const TEILE = { a: ['zurueck', 'vorruecken', 'finger', 'wirklich', 'mitternacht'], b: ['prolog', 'zeiger'], c: ['finale', 'wagen'], d: ['ton', 'becken'] };
const nur = only ? only.split(',').flatMap((x) => TEILE[x] ?? [x]) : null;
const run = async (id, f) => { if (nur && !nur.includes(id)) return; console.log(`-- ${id}`); await f(); };

// ---------- Rätsel ----------
const RAETSEL = ['zurueck', 'vorruecken', 'finger', 'wirklich'];
const pruef = () => p.evaluate(() => window.__raetsel.szene().pruef());
const ort = (s, o) => s.plaetze.find((x) => x.c === o.c && x.s === o.s);
const raetsel = async (nr) => {
  await p.evaluate((nr) => { window.__save().raetsel = { st: '3'.repeat(nr - 1), lauf: null, deko: Math.floor((nr - 1) / 10), tut: 7, tag: '' }; }, nr);
  await start('Raetsel', { nr });
  await p.waitForFunction((nr) => window.__raetsel.szene().pruef().nr === nr, nr);
};
/** Der nächste Zug des Lösers, und ob er ein Fach mit hinterer Reihe verkauft. */
const plan = () => p.evaluate(() => { const R = window.__raetsel, b = R.szene().pruef().brett; const w = R.loese(b, 60); if (!w?.length) return null; const z = R.alsZug(b, w[0]); return { z, neu: R.ziehe(JSON.parse(JSON.stringify(b)), z).neu }; });
/** Spielt Rätsel 21, bis der nächste Zug verkauft. Die Ware dafür ist schon in der Hand. */
const bisVerkauf = async () => {
  await raetsel(21);
  for (let i = 0; i < 25; i++) {
    const s = await pruef(), w = await plan();
    if (!w) break;
    await tap(ort(s, w.z.von), 0);
    await until(`return !!window.__raetsel.szene().gewaehlt;`, 'Ware in der Hand', 6000);
    if (w.neu) return w.z;
    await tap(ort(s, w.z.nach), 0);
    await until(`return window.__raetsel.szene().pruef().zuege === ${s.zuege + 1};`, 'Zug gemacht', 6000);
  }
  check(false, 'Rätsel 21 hat einen Verkauf mit hinterer Reihe');
  return null;
};
/** Mausklicks direkt auf der Leinwand, alle im selben Bild: So hängt es nicht an der Geschwindigkeit des Rechners. */
const schnell = async (punkte) => {
  const q = []; for (const o of punkte) q.push(await page(o));
  await p.evaluate((q) => {
    const cv = window.__game.canvas;
    const ev = (ty, q) => cv.dispatchEvent(new MouseEvent(ty, { bubbles: true, cancelable: true, view: window, button: 0, buttons: ty === 'mousedown' ? 1 : 0, clientX: q.x, clientY: q.y }));
    q.forEach((o) => { ev('mousemove', o); ev('mousedown', o); ev('mouseup', o); });
  }, q);
};
/** Wartet, bis im Regal nichts mehr fliegt, hüpft oder vorrückt. */
const ruhe = () => p.evaluate(() => new Promise((ok) => {
  const s = window.__raetsel.szene(); let still = 0;
  const f = () => {
    const w = s.children.list.filter((o) => o.ware);
    const uhr = s.time._active.concat(s.time._pendingInsertion).some((e) => e.delay > 0 && e.delay < 1000 && !e.loop);
    still = uhr || s.tweens.getTweens().some((t) => t.targets?.some((o) => w.includes(o) || (o && Object.keys(o).join() === 't'))) ? 0 : still + 1;
    if (still > 5) { s.events.off('update', f); ok(); }
  };
  s.events.on('update', f);
}));
/** Stimmt das Bild mit dem Brett? Jede Ware vorn an ihrem Platz, jede hintere bekannt, keine zu viel. */
const bild = () => p.evaluate(() => {
  const s = window.__raetsel.szene(), q = s.pruef(), falsch = [];
  [...q.brett.f, q.brett.a].forEach((r, c) => r.forEach((sorte, x) => {
    const st = q.bild.find((o) => o.k === `${c}.${x}`), soll = q.plaetze.find((o) => o.c === c && o.s === x);
    if (sorte < 0 ? !!st : !st || st.sorte !== sorte || Math.hypot(st.x - soll.x, st.y - soll.y) > 5) falsch.push([c, x, sorte, st ?? null, soll]);
  }));
  const hinten = q.brett.h.map((r) => r?.length ?? 0), da = s.hinten.map((r) => r.length);
  const zahl = [...q.brett.f, ...q.brett.h.map((r) => r ?? []), q.brett.a].flat().filter((x) => x >= 0).length;
  return { falsch, hinten, da, zahl, stuecke: s.children.list.filter((o) => o.ware).length };
});

if (!nur || nur.some((x) => RAETSEL.includes(x))) await seed(hof({}));

await run('zurueck', async () => {
  const z = await bisVerkauf(); if (!z) return;
  const s = await pruef();
  await schnell([ort(s, z.nach), s.hits.find((h) => h.id === 'undo')]);
  await ruhe();
  const n = await pruef(), r = await bild();
  check(n.zuege === s.zuege && JSON.stringify(n.brett) === JSON.stringify(s.brett), '„Zug zurück“ mitten im Verkauf: Das Brett ist wieder wie vorher', { vor: s.zuege, nach: n.zuege });
  check(!r.falsch.length && r.hinten.join() === r.da.join(), 'Alle Waren stehen, wo das Brett sie führt, hinten wie vorn', r);
  check(r.stuecke === r.zahl, 'Keine verkaufte Ware bleibt über dem Regal liegen', r);
  await shot('zurueck');
  // Und es geht weiter: derselbe Verkauf noch einmal, diesmal in Ruhe.
  await tap(ort(n, z.von), 0);
  await until(`return !!window.__raetsel.szene().gewaehlt;`, 'Ware noch einmal in der Hand', 6000);
  await tap(ort(n, z.nach), 0);
  await until(`return window.__raetsel.szene().pruef().zuege === ${n.zuege + 1};`, 'Verkauf noch einmal', 6000);
  await ruhe();
  const e = await bild();
  check(!e.falsch.length && e.hinten.join() === e.da.join() && e.stuecke === e.zahl, 'Nach dem erneuten Verkauf ist die hintere Reihe vorn und greifbar', e);
});

await run('vorruecken', async () => {
  const z = await bisVerkauf(); if (!z) return;
  const s = await pruef();
  // Verkaufen, eine Ware der hinteren Reihe nehmen und auf den frei gewordenen Platz stellen, alles bevor sie vorgerückt ist.
  await schnell([ort(s, z.nach), ort(s, { c: z.nach.c, s: 2 }), ort(s, z.von)]);
  await ruhe();
  const n = await pruef(), r = await bild();
  check(n.zuege === s.zuege + 2, 'Die vorgerückte Ware ließ sich gleich weiterstellen', { vor: s.zuege, nach: n.zuege });
  check(!r.falsch.length, 'Sie bleibt am neuen Platz und springt nicht zurück', r);
  await shot('vorruecken');
});

await run('finger', async () => {
  await raetsel(12);
  // Genau das macht die Stadtkarte: Danach kennt das Spiel mehrere Finger.
  await p.evaluate(() => window.__game.input.addPointer(2));
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([q, id]) => ({ x: Math.round(q.x), y: Math.round(q.y), id })) });
  const w = await plan(), s = await pruef();
  const a = await page(ort(s, w.z.von)), c = await page(ort(s, w.z.nach)), k = await page({ x: P ? 660 : 1200, y: P ? 40 : 36 });
  const halt = () => p.evaluate(() => { const s = window.__raetsel.szene(), g = s.gewaehlt; return { da: !!g && !!s.druck, x: Math.round(g?.x ?? -1), y: Math.round(g?.y ?? -1) }; });
  const m = { x: a.x + (c.x - a.x) * 0.5, y: a.y + (c.y - a.y) * 0.5 };
  await touch('touchStart', [[a, 0]]);
  for (const t of [0.2, 0.35, 0.5]) await touch('touchMove', [[{ x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t }, 0]]);
  await until(`return !!window.__raetsel.szene().druck?.zug;`, 'Ware wird gezogen', 6000);
  const h0 = await halt();
  await touch('touchStart', [[m, 0], [k, 1]]);
  await touch('touchMove', [[m, 0], [{ x: k.x - 30, y: k.y + 12 }, 1]]);
  await p.waitForTimeout(150);
  const h1 = await halt();
  check(await p.evaluate(() => window.__game.input.pointers.filter((x) => x.isDown).length) === 2, 'Zwei Finger liegen auf dem Bildschirm');
  check(h0.da && h1.da && Math.hypot(h1.x - h0.x, h1.y - h0.y) < 4, 'Streicht ein zweiter Finger über den Schirm, bleibt die Ware beim ersten', { h0, h1 });
  await touch('touchEnd', [[{ x: k.x - 30, y: k.y + 12 }, 1]]);
  await p.waitForTimeout(150);
  check(await p.evaluate(() => window.__game.input.pointers.filter((x) => x.isDown).length) === 1, 'Nur noch der erste Finger liegt auf');
  const h2 = await halt();
  check(h2.da && Math.hypot(h2.x - h0.x, h2.y - h0.y) < 4 && (await pruef()).zuege === 0, 'Hebt der zweite Finger ab, bleibt die Ware in der Hand', h2);
  await touch('touchMove', [[c, 0]]);
  await touch('touchMove', [[{ x: c.x, y: c.y + (await page({ x: 0, y: 46 })).y - (await page({ x: 0, y: 0 })).y }, 0]]);
  await touch('touchEnd', [[c, 0]]);
  await until(`return window.__raetsel.szene().pruef().zuege === 1;`, '');
  const e = await pruef();
  check(e.zuege === 1 && !e.gewaehlt && !(await halt()).da, 'Lässt der erste Finger los, liegt die Ware an ihrem Platz', { zuege: e.zuege, gewaehlt: e.gewaehlt });
  // Danach geht es mit einem Finger ganz normal weiter.
  await ruhe();
  const v = await plan(), f = await pruef();
  for (const o of [v.z.von, v.z.nach]) { const q = await page(ort(f, o)); await touch('touchStart', [[q, 0]]); await touch('touchEnd', [[q, 0]]); await p.waitForTimeout(120); }
  await until(`return window.__raetsel.szene().pruef().zuege === 2;`, 'Zug mit einem Finger');
});

await run('wirklich', async () => {
  await raetsel(12);
  const text = () => p.evaluate(() => window.__raetsel.szene().knoepfe.mix.box.list[1].text);
  const alt = await text();
  for (let i = 0; i < 4; i++) {
    const w = await plan(), s = await pruef();
    await tap(ort(s, w.z.von), 60); await tap(ort(s, w.z.nach), 60);
    await until(`return window.__raetsel.szene().pruef().zuege === ${s.zuege + 1};`, 'Zug gemacht', 6000);
  }
  const hit = async (id) => (await pruef()).hits.find((h) => h.id === id);
  await tap(await hit('mix'));
  const frage = await text();
  check(frage !== alt, '„Neu mischen“ fragt nach vier Zügen erst nach', [alt, frage]);
  await tap(await hit('undo'));
  check((await text()) === alt && (await pruef()).zuege === 3, 'Nach „Zug zurück“ steht wieder „Neu mischen“ auf dem Knopf', [alt, await text()]);
});

// ---------- Tages-Challenge ----------
await run('mitternacht', async () => {
  await seed(hof({}));
  await p.evaluate(() => { window.__uhrT = new Date(2026, 11, 22, 23, 59, 30); window.__town.clock = () => new Date(window.__uhrT); });
  await start('Tages', {});
  const datum = () => p.evaluate(() => { const s = window.__game.scene.getScene('Tages'); return s.children.list.filter((o) => o.type === 'Text').map((o) => o.text).find((t) => /22|23/.test(t)) ?? ''; });
  const los = () => p.evaluate(() => { const o = window.__game.scene.getScene('Tages').children.getByName('tages_los'); return o ? { x: o.x, y: o.y } : null; });
  check(/22/.test(await datum()), 'Die Vorschau zeigt den 22. Dezember', await datum());
  await p.evaluate(() => { window.__uhrT = new Date(2026, 11, 23, 0, 0, 20); });
  await tap(await los(), 0);
  await until(`const s = window.__game.scene.getScene('Tages'); return window.__game.scene.isActive('Game') || (window.__game.scene.isActive('Tages') && s.children.list.some((o) => o.type === 'Text' && /23/.test(o.text)));`, 'neuer Tag');
  check(await p.evaluate(() => window.__game.scene.isActive('Tages') && !window.__game.scene.isActive('Game')) && /23/.test(await datum()), 'Nach Mitternacht zeigt „Los geht’s“ erst den neuen Tag', await datum());
  await shot('mitternacht');
  await p.waitForTimeout(300);
  await tap(await los(), 0);
  await p.waitForFunction(() => window.__game.scene.isActive('Game'), null, { timeout: 60000 }).catch(() => 0);
  check(await p.evaluate(() => window.__meister.sondertag.sondertag()?.plan?.date) === '2026-12-23', 'Noch ein Tipp startet genau diesen Tag');
});

// ---------- Geschichte ----------
await run('prolog', async () => {
  await seed(hof({}));
  await start('Game', {});
  for (let k = 0; k < 10 && !(await p.evaluate(() => window.__game.scene.getScene('Game').running)); k++) {
    const at = await p.evaluate(() => { const c = window.__game.scene.getScene('Game').children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; });
    if (at) await tap(at); await p.waitForTimeout(300);
  }
  await until(`return window.__game.scene.getScene('Game').running;`, 'Schicht beginnt');
  await p.evaluate(() => window.__game.scene.getScene('Game').pause()); await p.waitForTimeout(400);
  await tap(await knob('Game', '^(Notizbuch|Notebook|Cuaderno|Блокнот|.*[Nn]otebook.*|Записная книжка)$'));
  const hit = async (id) => { await until(`return window.__story.notebookHits.some((h) => h.id === '${id}');`, `Notizbuch: ${id}`); return p.evaluate((id) => window.__story.notebookHits.find((h) => h.id === id), id); };
  await p.waitForTimeout(400);
  await tap(await hit('tab1')); await tap(await hit('prolog'));
  await until(`return window.__game.scene.isActive('Prolog');`, 'Prolog läuft'); await p.waitForTimeout(500);
  await p.setViewportSize({ width: VH, height: VW });
  const quer = !P ? 'g.width < g.height' : 'g.width > g.height';
  const ok = await until(`const g = window.__game.scale; return ${quer} && window.__game.scene.isActive('Prolog');`, '', 5000);
  await p.waitForTimeout(500);
  const m = await p.evaluate(() => { const r = window.__game.canvas.getBoundingClientRect(); const g = window.__game.scale; return { spiel: [g.width, g.height], leinwand: [Math.round(r.width), Math.round(r.height)], fenster: [innerWidth, innerHeight], zu: window.__game.scene.isPaused('Game') }; });
  check(ok && m.leinwand[0] * m.leinwand[1] > m.fenster[0] * m.fenster[1] * 0.85, 'Der Prolog aus der Pause dreht sich mit und füllt das Bild', m);
  check(m.zu, 'Der Spieltag darunter wartet weiter', m);
  await shot('prolog');
  for (let i = 0; i < 6 && await p.evaluate(() => window.__game.scene.isActive('Prolog')); i++) await tap(await p.evaluate(() => ({ x: window.__game.scale.width / 2, y: window.__game.scale.height * 0.4 })), 500);
  await until(`return window.__game.scene.isActive('Game') && !!window.__game.scene.getScene('Game').paused;`, 'Spieltag ist wieder da');
  const e = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'), g = window.__game.scale; return { spiel: [g.width, g.height], pause: s.paused, laeuft: s.running }; });
  check(e.pause && !e.laeuft && (P ? e.spiel[0] > e.spiel[1] : e.spiel[1] >= 1340), 'Danach steht der Spieltag im neuen Format, noch in der Pause', e);
  await shot('prolog_danach');
  await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(500);
});

await run('zeiger', async () => {
  await seed(v3({ tutDone: false, know: 0, news: 0, seen: 0, story: { ...STORY, moments: [], notes: [], handover: 0 } }));
  await start('Game', {});
  const J = `const s = window.__game.scene.getScene('Game'), j = s.jacki;`;
  // Milch einräumen, bis der Finger auf eine Bestellung zeigt. Zugegriffen wird immer, während er gerade ausblendet.
  let blass = 0, gezogen = 0;
  for (let k = 0; k < 5; k++) {
    await until(`${J} return !!j?.target;`, 'Der Finger zeigt etwas');
    const at = await p.evaluate(`(() => { ${J} return { von: j.source, nach: j.target }; })()`);
    if (!at.von) break;
    const a = await page(at.von), c = await page(at.nach);
    // Den Finger kurz vor das Ausblenden stellen und warten, bis er blass ist.
    await p.evaluate(`(() => { ${J} j.clock = 2100; })()`);
    await until(`${J} return j.hand.alpha < 0.9;`, 'Der Finger blendet aus', 9000);
    await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + c.x) / 2, (a.y + c.y) / 2, { steps: 4 }); await p.mouse.move(c.x, c.y, { steps: 4 });
    if (await until(`${J} return !j.hand.visible;`, 'Beim eigenen Griff verschwindet der Finger', 9000)) gezogen++;
    blass = await p.evaluate(`(() => { ${J} return j.hand.alpha; })()`);
    const tut = await p.evaluate(`(() => { ${J} return s.tut; })()`);
    await p.mouse.up();
    await until(`${J} return s.tut !== ${tut} || !j?.source || j.clock < 1500;`, 'Nächster Schritt');
    await p.waitForTimeout(700);
  }
  const e = await p.evaluate(`(() => { ${J} return { tut: s.tut, von: j.source, nach: !!j.target, alpha: j.hand.alpha, da: j.hand.visible }; })()`);
  check(!e.von && e.nach && e.da && gezogen >= 2 && blass < 0.9, 'Zugegriffen, während der Finger ausblendete: Jetzt zeigt er auf die Bestellung', { ...e, blass, gezogen });
  check(e.alpha === 1, 'Der Finger auf der Bestellung ist voll zu sehen', e);
  await shot('zeiger');
});

const blase = () => p.evaluate(() => window.__story.bubbles().map((b) => [b.who, b.page, b.text.text].join('|'))[0] ?? '');
const spielpunkt = (u, v) => p.evaluate(([u, v]) => ({ x: window.__game.scale.width * u, y: window.__game.scale.height * v }), [u, v]);
const MAP = `window.__game.scene.getScene('Map')`;
let karteDa = false;
/** Die Stadtkarte, für beide Prüfungen nur einmal geladen. */
const karte = async () => { if (!karteDa) { await seed(stadt({})); if (!(await p.evaluate(() => window.__game.scene.isActive('Map')))) await start('Map', {}); } karteDa = true; };

await run('finale', async () => {
  await karte();
  await p.evaluate(() => { window.__fertig = 0; window.__town.chapters.finale(window.__game.scene.getScene('Map'), () => { window.__fertig++; }); });
  await until(`return window.__story.bubbles().length > 0;`, 'Das Finale beginnt'); await p.waitForTimeout(600);
  await shot('finale');
  const sicht = await p.evaluate(`JSON.stringify([${MAP}.view.x, ${MAP}.view.y, ${MAP}.view.z])`);
  // Oben am Rand, auf den Figuren und zwischen Bühne und Blase.
  const orte = [[0.5, 0.05], [0.4, 0.3], [0.5, 0.5]];
  for (let i = 0; i < 12 && await blase(); i++) {
    const vor = await blase(), [u, v] = orte[i % 3];
    await tap(await spielpunkt(u, v), 0);
    const ok = await until(`return (window.__story.bubbles().map((b) => [b.who, b.page, b.text.text].join('|'))[0] ?? '') !== ${JSON.stringify(vor)};`, '', 2500);
    check(ok, `Finale: Ein Tipp neben die Blase (${Math.round(v * 100)} % der Höhe) blättert weiter`, vor);
    if (!ok) break;
    await p.waitForTimeout(80);
  }
  await until(`return window.__fertig === 1;`, 'Das Finale endet', 4000);
  check(await p.evaluate(() => window.__fertig) === 1 && !(await p.evaluate(() => window.__story.chapter.finale)), 'Das Finale ist durch Tippen zu Ende, die Bühne ist weg');
  check(await p.evaluate(`JSON.stringify([${MAP}.view.x, ${MAP}.view.y, ${MAP}.view.z])`) === sicht, 'Die Karte darunter hat sich nicht bewegt');
});

await run('wagen', async () => {
  await karte();
  await p.evaluate(() => { window.__fertig = 0; window.__town.chapters.fest(window.__game.scene.getScene('Map'), 0, () => { window.__fertig++; }); });
  await until(`return window.__story.bubbles().length > 0;`, 'Das Viertelfest beginnt');
  for (let i = 0; i < 12 && await blase(); i++) await tap(await spielpunkt(0.5, 0.3), 200);
  await until(`return window.__story.chapterHits.length > 0;`, 'Die Postkarte liegt da'); await p.waitForTimeout(400);
  await p.evaluate(() => {
    const s = window.__game.scene.getScene('Map');
    const v = window.__van = s.children.list.find((o) => ['hd_map_van', 'truck'].includes(o.texture?.key) && o.depth >= 6500 && o.depth < 6600);
    // Wo steht er, wenn er verschwindet? (Bilder zählen hilft nicht, langsame Rechner lassen welche aus.)
    window.__start = window.__weit = v?.x ?? -1;
    if (v) { const weg = v.destroy; v.destroy = function (...a) { if (this.scene) window.__weit = this.x; return weg.apply(this, a); }; }
  });
  await shot('wagen');
  // Bewegungen zählt Phaser nach der Uhr, Zeitgeber nach Bildern: Auf langsamen Rechnern laufen sie auseinander. So läuft beides wie bei 60 Bildern je Sekunde.
  await p.evaluate(() => { const g = window.__game, echt = Date.now; let t = echt.call(Date); Date.now = () => t; const f = () => { t += 1000 / 60; }; g.events.on('prestep', f); window.__uhrZurueck = () => { Date.now = echt; g.events.off('prestep', f); }; });
  await tap(await p.evaluate(() => window.__story.chapterHits[0]), 0);
  await until(`return window.__fertig === 1 && !window.__van?.scene;`, 'Karte zu und Wagen weg', 60000);
  await p.evaluate(() => window.__uhrZurueck());
  const r = await p.evaluate(() => ({ von: Math.round(window.__start), bis: Math.round(window.__weit), breite: window.__game.scale.width, rest: window.__game.scene.getScene('Map').children.list.filter((o) => o.depth >= 6500 && o.depth < 6600).length }));
  check(r.von > 0 && r.bis > r.breite, 'Der Lieferwagen fährt ganz aus dem Bild', r);
  check(r.rest === 0, 'Danach bleibt nichts von der Postkarte liegen', r);
});

// ---------- Ton ----------
const lauschen = () => p.evaluate(() => {
  if (window.__quellen) return;
  // Hört mit, welche Schleifen laufen: gestartet, aber noch nicht zu Ende.
  window.__quellen = []; window.__ton = new Set();
  const st = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) {
    if (!(this.context instanceof OfflineAudioContext)) { window.__ton.add(this.context); const e = { loop: this.loop, an: true }; window.__quellen.push(e); this.addEventListener('ended', () => { e.an = false; }); }
    return st.apply(this, a);
  };
});
const ton = () => p.evaluate(() => ({ laufen: window.__quellen.filter((e) => e.loop && e.an).length, geplant: Object.keys(window.__klang.ambient.now().beds).length, steht: [...window.__ton].map((c) => c.state) }));
await run('ton', async () => {
  await seed(stadt({}));
  await lauschen();
  if (!(await p.evaluate(() => window.__game.scene.isActive('Map')))) await start('Map', {});
  await p.keyboard.press('q');
  const gleich = `const n = window.__quellen.filter((e) => e.loop && e.an).length; return n > 0 && n === Object.keys(window.__klang.ambient.now().beds).length;`;
  await until(gleich, 'Umgebung läuft');
  const vor = await ton();
  check(vor.laufen > 0 && vor.laufen === vor.geplant, `Auf der Karte laufen so viele Schleifen wie geplant (${vor.laufen})`, vor);
  // Wie in der App (milchwerk-app/src/lifecycle.ts): Ton und Spiel stehen, danach geht beides weiter.
  const weg = async (ms) => {
    await p.evaluate(() => { window.__ton.forEach((c) => void c.suspend()); window.__game.loop.sleep(); });
    await until(`return [...window.__ton].every((c) => c.state === 'suspended');`, 'Ton steht');
    await p.waitForTimeout(ms);
    await p.evaluate(() => { window.__game.loop.wake(); window.__ton.forEach((c) => void c.resume()); });
    await until(`return [...window.__ton].every((c) => c.state === 'running') && Object.keys(window.__klang.ambient.now().beds).length > 0;`, 'Umgebung läuft wieder');
  };
  for (let i = 0; i < 4; i++) await weg(500);
  // Einmal so lange weg, dass die Umgebung ausklingt und neu beginnt.
  await weg(3500);
  await until(gleich, '', 9000);
  const nach = await ton();
  check(nach.laufen > 0 && nach.laufen === nach.geplant, `Nach fünf App-Wechseln läuft keine Schleife doppelt (${vor.laufen} vorher, ${nach.laufen} nachher)`, { vor, nach });
  await start('Shop', {});
  await until(`return window.__quellen.every((e) => !e.loop || !e.an);`, '', 12000);
  check((await ton()).laufen === 0, 'Im Laden ist die Umgebung still, keine Schleife läuft weiter', await ton());
  // Die Karte geht zu, während der Ton steht.
  await start('Map', {});
  await until(`return Object.keys(window.__klang.ambient.now().beds).length > 0;`, 'Umgebung läuft auf der Karte');
  await p.evaluate(() => window.__ton.forEach((c) => void c.suspend()));
  await start('Shop', {});
  await until(`return !window.__klang.ambient.now().on;`, 'Die Umgebung hat gemerkt, dass die Karte zu ist');
  await p.evaluate(() => window.__ton.forEach((c) => void c.resume()));
  await until(`return window.__quellen.every((e) => !e.loop || !e.an);`, '', 12000);
  check((await ton()).laufen === 0, 'Auch wenn die Karte zuging, während der Ton stand, bleibt keine Schleife übrig', await ton());
});

await run('becken', async () => {
  if (p.url() === 'about:blank') await seed(hof({}));
  const r = await p.evaluate(async () => {
    const kurz = []; let n = 0;
    const st = AudioBufferSourceNode.prototype.start, sp = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (t = 0, off = 0, ...a) { this.__von = t; this.__off = off; return st.call(this, t, off, ...a); };
    AudioBufferSourceNode.prototype.stop = function (t = 0) { n++; if (!this.loop && this.buffer && t - this.__von > this.buffer.duration - this.__off + 0.02) kurz.push([+(t - this.__von).toFixed(2), +(this.buffer.duration - this.__off).toFixed(2)]); return sp.call(this, t); };
    try { for (const id of ['tusch:fest', 'tusch:finale']) await window.__renderMusic(id, id.endsWith('fest') ? 5 : 8, {}); } finally { AudioBufferSourceNode.prototype.start = st; AudioBufferSourceNode.prototype.stop = sp; }
    return { n, kurz };
  });
  check(r.n > 0 && !r.kurz.length, `Festmusik: Alle ${r.n} Rauschklänge klingen so lange, wie sie geplant sind`, r);
});

const miss = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(!miss.length, 'Keine fehlenden Übersetzungen', miss);
check(!errs.length, 'Keine Seitenfehler', errs.slice(0, 4));
console.log('missing', miss, 'errors', errs);
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
