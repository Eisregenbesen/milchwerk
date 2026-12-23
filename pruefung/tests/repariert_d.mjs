// Fehler aus der Durchsicht nach 0.99.5, Paket Bauhof und Milchwache, jeder erst nachgestellt und dann behoben:
//  schulung Der Schalter der Stapler-Schulung wirkt: Auf „Aus“ bleiben die höheren Kisten liegen.
//  plan     Belegt ein erfülltes Viertel-Ziel den letzten Platz, während die Liste offen ist, lässt sich kein vierter Plan auslegen.
//           Stadtrang und nächster Schritt stehen sofort da.
//  ware     Ist die Ware für das Viertel-Ziel geschafft, verschwindet sie sofort aus der Zeile, auch wenn noch Einwohner fehlen.
//  jacki    Dreht man bei offener Bauplanliste, redet Jacki danach nicht von Knöpfen, die es nicht mehr gibt.
//  handel   Räumt ein Helfer ein Feld frei, verkauft der offene Baustoffhandel gleich wieder.
//  sahne    Der Sahne-Punkt für Stufe 25 kommt auch, wenn man im Sieg dreht oder das Spiel schließt. Alte Stände bekommen ihn nach, nie doppelt.
//  auto     Dreht man im Auto-Kampf, kämpft die Wache danach weiter. Beim normalen Betreten beginnt sie nicht von selbst.
//  nochmal  Wer den Tagesboss noch im verlorenen Kampf neu herausfordert, bekommt ihn gleich danach und nicht irgendwann.
//           Ist dann gerade eine Tafel offen, kommt er, sobald sie zu ist.
//  truhe    Der Auto-Kampf geht weiter, auch wenn man die Tagestruhe schon im Kampf öffnet und schließt.
//  stempel  Der Sieg über den Tagesboss stempelt die Wochenkarte sofort.
//  fund     Die Zahl hinter einem Fundstück ist die, um die Kampfkraft wirklich wächst. Schwächere Stücke liegen bereit.
//   node tests/repariert_d.mjs <port|land> <de|en|es|ru> [nur diese Prüfungen, mit Komma]   Bilder nach /tmp/t (RD<p|l>_<sprache>_*.png)
//   Statt einzelner Namen geht auch „bauhof“ (die ersten fünf) oder „wache“ (der Rest): So läuft jede Hälfte für sich.
// Die Regeln allein prüft tests/repariert_d.ts ohne Browser. Endet mit „ALLES OK“, sonst mit einer Zeile je FEHLER.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [fmt = 'land', L = 'de', only = ''] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
mkdirSync('/tmp/t', { recursive: true });
// Ohne `?titel`: Jacki führt nur im gewöhnlichen Spiel durch den Bauhof.
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [], fails = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
const shot = (n) => p.screenshot({ path: `/tmp/t/RD${fmt[0]}_${L}_${n}.png` });
/** Code in einer Szene, `s` ist die Szene, `k` der Stand der Wache. */
const g = (key, code) => p.evaluate(`(() => { const s = window.__game.scene.getScene('${key}'); const k = window.__save().city.kampf; ${code} })()`);
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); };
/** Wartet auf einen Zustand statt auf die Uhr. Gezählt werden die Nachfragen, nicht die Sekunden (siehe tests/logik.mjs). */
const until = async (key, code, what, ms = 30000) => {
  for (let left = ms; left > 0; left -= 60) { if (await g(key, code)) return true; await p.waitForTimeout(60); }
  check(false, `Wartezeit vorbei: ${what}`);
  return false;
};
const boot = async () => {
  await p.reload();
  await p.waitForFunction(() => !!window.__game && window.__game.scene.scenes.length > 3 && window.__game.scene.getScenes(true).some((s) => ['Menu', 'Map'].includes(s.scene.key)), null, { timeout: 60000 });
  await p.waitForTimeout(400);
};
const seed = async (s) => { await p.setViewportSize({ width: VW, height: VH }); await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]); await boot(); };
const start = async (key, data) => {
  // Läuft die Szene schon, beginnt sie neu: Gewartet wird, bis ihre alten Teile weg sind.
  await p.evaluate(([k, d]) => { window.__alt = window.__game.scene.getScene(k).children?.list[0] ?? null; window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]);
  await p.waitForFunction((k) => { const l = window.__game.scene.getScene(k).children?.list; return window.__game.scene.isActive(k) && l?.length > 5 && !l.includes(window.__alt); }, key, { timeout: 60000 });
  await p.waitForTimeout(300);
};
/** Dreht das Gerät und wartet, bis die Szene im anderen Format neu aufgebaut ist. */
const turn = async (key) => {
  const now = await p.evaluate(() => window.innerWidth > window.innerHeight);
  await p.evaluate((k) => { window.__alt = window.__game.scene.getScene(k).children.list[0]; }, key);
  await p.setViewportSize(now ? { width: 720, height: 1280 } : { width: 1280, height: 720 });
  await until(key, `return s.sys.isActive() && s.children.list.length > 5 && !s.children.list.includes(window.__alt) && (window.__game.scale.height > window.__game.scale.width) === ${now};`, 'Neu aufgebaut nach dem Drehen');
};
/** Lässt so viel Zeit im Spiel vergehen, nicht auf der Uhr des Rechners. */
const spielzeit = async (key, ms) => { await g(key, `window.__um = false; s.time.delayedCall(${ms}, () => { window.__um = true; });`); await until(key, 'return window.__um;', `${ms} ms im Spiel`); };
const texts = (key) => g(key, `const out = []; const walk = (o) => { if (o.type === 'Text' && o.visible && o.text) out.push(o.text); if (o.list) o.list.forEach(walk); }; s.children.list.forEach(walk); return out;`);
const sv = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const T = {
  an: { de: 'An', en: 'On', es: 'Sí', ru: 'Вкл' }[L], aus: { de: 'Aus', en: 'Off', es: 'No', ru: 'Выкл' }[L],
  voll: { de: 'Das Brett ist voll', en: 'The board is full', es: 'El tablero está lleno', ru: 'Доска заполнена' }[L],
  sahne: { de: '+1 Sahne-Punkt', en: '+1 cream point', es: '+1 punto de nata', ru: '+1 очко сливок' }[L],
  bereit: { de: 'liegt bereit', en: 'kept in reserve', es: 'en reserva', ru: 'в запасе' }[L],
  weg: { de: 'eingeschmolzen', en: 'melted down', es: 'fundido', ru: 'переплавлено' }[L],
  kraft: { de: /: \+([\d.]+) Kampfkraft$/, en: /: \+([\d,]+) power$/, es: /: \+([\d.]+) de fuerza$/, ru: /: \+([\d\s]+) к силе$/ }[L],
  neu: { de: 'liegt für neue Wächter bereit', en: 'is kept for new guards', es: 'se guarda para nuevos guardias', ru: 'хранится для новых стражей' }[L],
};
const TEIL = { bauhof: 'schulung,plan,ware,jacki,handel', wache: 'sahne,auto,nochmal,truhe,stempel,fund' };
const run = async (id, f) => { if (only && !(TEIL[only] ?? only).split(',').includes(id)) return; console.log(`-- ${id}`); await f(); };

// ---------- Spielstände ----------
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'], notes: [], cards: [], handover: 99 };
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, ...shop({}), ...o });
const drei = { mode: 'markt', shops: { hof: shop({}), dorf: shop({}) }, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'] };
const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const stueck = (n, x) => Array.from({ length: n }, () => ({ q: 3, s: 20, ...x }));
/** Eine Wache mit drei Wächtern. `p`: so stark ist jedes Stück, das sie tragen. Der Tagesboss ist für heute besiegt, wenn nichts anderes dasteht. */
const wache = (k, p = 700, o = {}) => v3({
  mode: 'dorf', shops: { hof: shop({}) }, miles: ['hof-sterne', 'dorf-sterne'], stadt: 1000,
  city: {
    goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf'], rampAt: Date.now(), built: { bauernhaus: 4, wachhaus: 1, uebungsplatz: 1 },
    kampf: {
      best: 24, stage: 25, gear: { w: stueck(3, { p }), r: stueck(3, { p }), g: stueck(3, { p }) }, chests: [0, 0, 0, 0], chestAt: 0, fights: 0, wins: 0, taler: 0, opened: 0, train: 0, buff: null,
      auto: false, fast: true, seen: true, daily: { day: heute(), stage: 24, who: 0, done: true }, dailyWins: 0, found: [0, 0, 0, 0, 0], dienst: { wins: 0, taler: 0, chests: 0, carry: 0 }, names: [], ...k,
    },
  }, ...o,
});
/** Öffnet die Wache mit diesem Stand. Geladen wird nur beim ersten Mal, danach wechselt der Stand im laufenden Spiel: Das spart viel Zeit. */
let geladen = false;
const auf = async (k, p0) => {
  const s = wache(k, p0);
  if (!geladen) { await seed(s); geladen = true; } else {
    await p.setViewportSize({ width: VW, height: VH });
    await p.evaluate((k) => { window.__game.scene.getScene('Battle').time.paused = false; Object.assign(window.__save().city.kampf, k); }, s.city.kampf);
  }
  await start('Battle');
};
const btn = (name) => g('Battle', `return { x: s.${name}.box.x, y: s.${name}.box.y };`);
const blatt = (name) => g('Battle', `const o = s.sheetObjs.find((o) => o.name === '${name}'); return o ? { x: o.x, y: o.y } : null;`);
/** Tippt auf „Kämpfen“ und hält die Zeit im Kampf an, damit alles Weitere sicher mittendrin passiert. */
const kampf = async () => { await tap(await btn('bFight')); await until('Battle', 'return s.busy;', 'Der Kampf läuft'); await halt(true); };
const halt = (on) => g('Battle', `s.time.paused = ${on};`);
/** Fordert den Tagesboss mit zwei Tipps heraus. */
const boss = async () => {
  await tap(await btn('daily')); await until('Battle', `return s.sheetObjs.some((o) => o.name === 'dailyGo');`, 'Tafel des Tagesbosses');
  await tap(await blatt('dailyGo')); await until('Battle', 'return s.dailyOn && s.busy && !s.sheetObjs.length || s.wantDaily;', 'Der Tagesboss ist herausgefordert');
};

await p.goto(URL0);

await run('schulung', async () => {
  await seed(v3({ ...drei, stadt: 5000, city: { rampAt: Date.now(), goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf', 'markt'], built: { bauernhaus: 4 }, yard: { stapler: 1, schulung: 1 }, board: [{ chain: 'holz', tier: 2 }, { chain: 'holz', tier: 2 }] } }));
  await start('Bauhof', { back: 'Map' });
  await g('Bauhof', `s.src.city.carry.stapler = 0; s.openYard();`);
  const schalter = (text) => g('Bauhof', `return s.listObjs.filter((o) => (o.list ?? []).some((t) => t.type === 'Text' && t.text === '${text}')).map((o) => ({ x: o.x, y: o.y }));`);
  const an = await schalter(T.an);
  check(an.length === 2, 'Stapler und Schulung haben je einen Schalter, beide an', an);
  await tap(an[1]);
  await until('Bauhof', `return s.src.city.yardOff.includes('schulung');`, 'Die Schulung ist aus');
  check((await schalter(T.aus)).length === 1, 'Der Schalter der Schulung zeigt „Aus“');
  // Eine Stunde Stadtzeit: Der Stapler hätte Zeit für zwölf Paare.
  const stunde = () => g('Bauhof', `const c = window.__city; c.src.city.rampAt = Date.now() - 3600000; c.advance(c.src); return c.src.city.board.filter((x) => x && x.chain === 'holz').map((x) => x.tier).sort().join();`);
  const aus = await stunde();
  check(aus.startsWith('2,2'), 'Auf „Aus“ bleiben die zwei Kisten der Stufe 2 liegen', aus);
  await tap((await schalter(T.aus))[0]);
  await until('Bauhof', `return !s.src.city.yardOff.length;`, 'Die Schulung ist wieder an');
  const ein = await stunde();
  check(ein.includes('3'), 'Auf „An“ legt der Stapler sie zusammen', ein);
});

await run('plan', async () => {
  const city = { rampAt: Date.now(), goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf', 'markt'], built: { bauernhaus: 4, kuhweide: 1, schreinerei: 1, baeckerei: 1, brunnen: 1, eisdiele: 1, rathaus: 1, reihenhaus: 8, stadthaus: 6, fachwerkhaus: 8, mietshaus: 6 }, crew: { milchbote: 3 }, stock: { rohmilch: 20 }, tally: { orders: 3, ordersWith: {}, delivered: { dorf: 2 }, made: { eis: 19 }, rush: 0 }, made: {}, plans: ['bauernhaus', 'schreinerei'] };
  await seed(v3({ ...drei, stadt: 3000, city }));
  await start('Bauhof', { back: 'Map' });
  const zeilen = () => g('Bauhof', `return [s.status1.text, s.status2.text];`);
  const vorher = await zeilen();
  await tap(await g('Bauhof', `const L = s.L.plan; return { x: L.x + 2 * (L.w + L.gap) + L.w / 2, y: L.y + L.h / 2 };`));
  await until('Bauhof', 'return !!s.listScroll;', 'Die Liste ist offen');
  check((await g('Bauhof', 'return s.src.city.plans.length;')) === 2, 'Zwei Pläne liegen aus, ein Platz ist frei');
  // Die Eisdiele macht das zwanzigste Eis fertig, der Milchbote holt es: Das Ziel des Marktviertels ist erfüllt.
  await g('Bauhof', `s.src.city.carry.w_eisdiele = 0.999; s.src.city.rampAt -= 120000;`);
  if (!await until('Bauhof', 'return s.src.city.goals[2] && s.src.city.plans.length === 3;', 'Das Viertel-Ziel ist erfüllt und legt seinen Plan aus')) return;
  await until('Bauhof', `return s.status2.text !== ${JSON.stringify(vorher[1])};`, 'Der nächste Schritt steht da', 6000);
  const [rang, schritt] = await zeilen();
  check(rang !== vorher[0] && schritt === await g('Bauhof', 'return s.nextStep();'), 'Neuer Stadtrang und nächster Schritt stehen sofort da', { vorher, rang, schritt });
  const da = await g('Bauhof', `const l = s.listScroll; return l ? l.taps.filter((t) => !s.src.city.plans.includes(t.id) && t.y > l.top + 30 && t.y < l.top + l.viewH - 30)[0] : null;`);
  check(!!da, 'Die Liste ist noch offen und hat einen Knopf „Auslegen“', da);
  if (!da) return;
  await tap(da);
  await until('Bauhof', 'return !s.listObjs.length;', 'Die Liste ist zu');
  const r = await g('Bauhof', `return { plans: [...s.src.city.plans], sichtbar: s.planRects.map((x) => x.id) };`);
  check(r.plans.length === 3 && r.sichtbar.join() === r.plans.join(), 'Es bleiben drei Pläne, und alle drei sind zu sehen', r);
  await shot('plan');
});

await run('ware', async () => {
  // Fürs Marktviertel fehlen noch viele Einwohner und ein Eis.
  const city = { rampAt: Date.now(), goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf', 'markt'], built: { bauernhaus: 4, brunnen: 1, eisdiele: 1, rathaus: 1 }, crew: { milchbote: 3 }, stock: { rohmilch: 20 }, tally: { orders: 3, ordersWith: {}, delivered: { dorf: 2 }, made: { eis: 19 }, rush: 0 }, made: {}, plans: [] };
  await seed(v3({ ...drei, stadt: 3000, city }));
  await start('Bauhof', { back: 'Map' });
  const vorher = await g('Bauhof', 'return s.status2.text;');
  await g('Bauhof', `s.src.city.carry.w_eisdiele = 0.999; s.src.city.rampAt -= 120000;`);
  await until('Bauhof', 'return s.src.city.tally.made.eis >= 20;', 'Der Milchbote holt das zwanzigste Eis');
  await spielzeit('Bauhof', 300);
  const r = await g('Bauhof', 'return { zeile: s.status2.text, stimmt: s.nextStep(), ziel: s.src.city.goals[2] };');
  check(!r.ziel && r.zeile !== vorher && r.zeile === r.stimmt, 'Das Eis ist geschafft, das Ziel noch nicht: Die Zeile nennt nur noch, was wirklich fehlt', { vorher, ...r });
});

await run('jacki', async () => {
  const board = Array(42).fill(null); [0, 1, 2, 3].forEach((i) => { board[i] = { chain: 'holz', tier: 1 }; });
  await seed(v3({ stadt: 400, story: { ...STORY, handover: 5 }, city: { rampAt: Date.now(), goals: [], shipped: ['hof'], board, built: {}, plans: [], name: 'Test' } }));
  await start('Bauhof', { back: 'Map' });
  await until('Bauhof', `return s.guideNow?.key === 'kuhweide:plan';`, 'Jacki zeigt auf den freien Platz');
  await tap(await g('Bauhof', `const L = s.L.plan; return { x: L.x + L.w / 2, y: L.y + L.h / 2 };`));
  await until('Bauhof', `return !!s.listScroll && s.guideNow?.key === 'kuhweide:auslegen';`, 'Die Liste ist offen, Jacki zeigt auf „Auslegen“');
  await turn('Bauhof');
  await until('Bauhof', 'return !!s.guideNow;', 'Jacki redet wieder');
  await spielzeit('Bauhof', 1000);
  const r = await g('Bauhof', `return { key: s.guideNow?.key, liste: s.listObjs.length, scroll: !!s.listScroll };`);
  check(r.key === 'kuhweide:plan' && !r.liste && !r.scroll, 'Nach dem Drehen zeigt Jacki wieder auf den freien Platz', r);
  await shot('jacki');
});

await run('handel', async () => {
  // Ein volles Brett: Nur die zwei Holzkisten der Stufe 1 lassen sich zusammenlegen.
  const board = Array(42).fill(null).map((_, i) => ({ chain: ['holz', 'ziegel', 'stahl', 'pflanzen', 'beton', 'glas', 'laternen'][i % 7], tier: 4 - (i % 2) }));
  board[40] = { chain: 'holz', tier: 1 }; board[41] = { chain: 'holz', tier: 1 };
  await seed(v3({ ...drei, stadt: 90000, city: { rampAt: Date.now(), goals: [true, true, false, false, false, false, false], shipped: ['hof', 'dorf', 'markt'], built: { bauernhaus: 4 }, yard: {}, board, plans: [] } }));
  await start('Bauhof', { back: 'Map' });
  await tap({ x: fmt === 'port' ? 346 : 722, y: fmt === 'port' ? 44 : 32 });
  await until('Bauhof', 'return s.tradeBtns.length > 0;', 'Der Handel ist offen');
  const an = () => g('Bauhof', 'return s.tradeBtns.filter((x) => x.on).length;');
  check((await an()) === 0 && (await texts('Bauhof')).some((x) => x.includes(T.voll)), 'Bei vollem Brett verkauft der Handel nichts und sagt es');
  await g('Bauhof', `s.src.city.yard = { stapler: 5 }; s.src.city.carry.stapler = 1; s.src.city.rampAt -= 60000;`);
  await until('Bauhof', 'return s.src.city.board.some((x) => !x);', 'Der Stapler räumt ein Feld frei');
  await until('Bauhof', 'return s.tradeBtns.some((x) => x.on);', 'Der offene Handel verkauft wieder', 6000);
  const vor = await g('Bauhof', 'return s.src.taler();');
  check((await an()) === 12 && !(await texts('Bauhof')).some((x) => x.includes(T.voll)), 'Ist ein Feld frei, verkauft der offene Handel gleich wieder', { an: await an() });
  await tap(await g('Bauhof', 'return s.tradeBtns[0];'));
  await until('Bauhof', `return s.src.taler() < ${vor};`, 'Der Kauf klappt', 6000);
  await until('Bauhof', 'return !s.tradeBtns.some((x) => x.on);', 'Danach ist das Brett wieder voll', 6000);
  await shot('handel');
});

await run('sahne', async () => {
  const st = () => p.evaluate(() => { const s = window.__save(); return { best: s.city.kampf.best, sahne: s.sahne, miles: s.miles.filter((m) => m.startsWith('wache')).join() }; });
  await seed(wache({}));
  await start('Battle');
  await kampf();
  const im = await st();
  check(im.best === 25 && im.sahne === 0, 'Im Kampf auf Stufe 25 steht der Sieg schon fest, der Punkt kommt erst danach', im);
  await turn('Battle'); await halt(false);
  let r = await st();
  check(r.sahne === 1 && r.miles === 'wache-25' && (await texts('Battle')).some((x) => x.includes(T.sahne)), 'Im Sieg gedreht: Der Sahne-Punkt ist da, und die Wache sagt es', r);
  await shot('sahne');
  await turn('Battle');
  await g('Battle', `s.k().stage = 25; s.showStage(); s.refresh();`);
  await tap(await btn('bFight')); await until('Battle', 'return s.busy;', 'Der Kampf läuft'); await until('Battle', 'return !s.busy;', 'Der Kampf ist zu Ende');
  r = await st();
  check(r.sahne === 1 && r.miles === 'wache-25', 'Noch einmal gedreht und Stufe 25 wiederholt: Es bleibt bei einem Punkt', r);
  // Das Spiel mitten im Sieg schließen.
  await seed(wache({}));
  await start('Battle');
  await kampf();
  await boot();
  check((await st()).best === 25 && (await st()).sahne === 0, 'Im Sieg geschlossen: Der Rekord ist gespeichert, der Punkt fehlt noch', await st());
  await start('Battle');
  check((await st()).sahne === 1 && (await sv()).sahne === 1, 'Beim nächsten Besuch der Wache ist er da und gespeichert', await st());
  // Ein alter Stand: Stufe 50 ist längst geschafft, ihr Punkt ging verloren.
  await seed(wache({ best: 60, stage: 61 }, 700, { sahne: 3, miles: ['hof-sterne', 'dorf-sterne', 'wache-25'] }));
  await start('Battle');
  r = await st();
  check(r.sahne === 4 && r.miles === 'wache-25,wache-50', 'Ein alter Stand bekommt nur den Punkt, der ihm fehlt', r);
});

await run('auto', async () => {
  await auf({ best: 30, stage: 20, auto: true });
  await spielzeit('Battle', 1500);
  check((await g('Battle', 'return k.fights;')) === 0 && !(await g('Battle', 'return s.busy;')), 'Beim Betreten beginnt der Spieler, auch mit „Auto: an“');
  await kampf();
  await turn('Battle'); await halt(false);
  await until('Battle', 'return k.fights >= 3;', 'Nach dem Drehen kämpft die Wache von selbst weiter');
  check(await g('Battle', 'return k.auto && k.fights >= 3;'), 'Im Auto-Kampf gedreht: Es geht weiter');
  await start('Battle');
  const n = await g('Battle', 'return k.fights;');
  await spielzeit('Battle', 1500);
  check((await g('Battle', 'return k.fights;')) === n, 'Später neu betreten: Die Wache wartet wieder auf den Tipp', { n });
});

await run('nochmal', async () => {
  await auf({ stage: 20, daily: { day: heute(), stage: 60, who: 0, done: false } });
  await boss(); await halt(true);
  await boss();
  check((await g('Battle', 'return s.wantDaily && k.fights;')) === 1, 'Im verlorenen Kampf noch einmal herausgefordert');
  await halt(false);
  await until('Battle', 'return k.fights === 2;', 'Der Tagesboss kommt gleich nach der Niederlage wieder');
  check(await g('Battle', 'return s.dailyOn && s.busy && !s.wantDaily;'), 'Es ist wieder der Tagesboss, und nichts bleibt vorgemerkt');
  await until('Battle', 'return !s.busy;', 'Der zweite Kampf ist zu Ende');
  await spielzeit('Battle', 800);
  check(await g('Battle', 'return k.fights === 2 && !s.busy && !k.daily.done;'), 'Danach ist Ruhe, der Tagesboss wartet weiter', await g('Battle', 'return [k.fights, s.busy];'));
  // Endet der Kampf, während eine Tafel offen ist, kommt der Tagesboss, sobald sie zu ist: nach einem gewöhnlichen Kampf und nach einem verlorenen gegen ihn.
  for (const [name, erst] of [['gewöhnlichen Kampf', kampf], ['verlorenen Tagesboss', async () => { await boss(); await halt(true); }]]) {
    const n = await g('Battle', 'return k.fights;');
    await erst();
    await boss();
    await g('Battle', 's.powerSheet();');
    await halt(false);
    await until('Battle', 'return !s.busy;', 'Der Kampf ist zu Ende');
    await spielzeit('Battle', 300);
    check((await g('Battle', 'return k.fights;')) === n + 1, 'Solange die Tafel offen ist, wartet er');
    await tap(await blatt('sheetClose'));
    const da = await until('Battle', `return s.dailyOn && s.busy && !s.wantDaily && k.fights === ${n + 2};`, `Nach dem ${name} kommt er, sobald die Tafel zu ist`, 3000);
    if (da) check(true, `Tafel offen nach dem ${name}: Der Tagesboss kommt, sobald sie zu ist`);
    await until('Battle', 'return !s.busy;', 'Der Tagesboss ist vorbei');
  }
});

await run('truhe', async () => {
  await auf({ stage: 20, auto: true, daily: { day: heute(), stage: 5, who: 0, done: false } });
  await boss(); await halt(true);
  await tap(await btn('daily'));
  await until('Battle', `return s.sheetObjs.some((o) => o.name === 'sheetClose');`, 'Die Tagestruhe ist offen');
  check(await g('Battle', 'return k.chests[3] === 0 && k.opened === 1 && s.busy;'), 'Die Tagestruhe geht schon im Kampf auf');
  await tap(await blatt('sheetClose'));
  await until('Battle', 'return !s.sheetObjs.length;', 'Die Tafel ist zu');
  await halt(false);
  await until('Battle', 'return k.fights >= 3;', 'Der Auto-Kampf geht nach dem Tagesboss weiter');
  check(await g('Battle', 'return k.fights >= 3 && k.opened === 1;'), 'Der Auto-Kampf geht weiter, die Truhe zählt einmal');
});

await run('stempel', async () => {
  const tag = heute();
  await auf({ stage: 20, daily: { day: tag, stage: 5, who: 0, done: false } });
  const tage = () => p.evaluate(() => (window.__save().city.week?.days ?? []).join());
  await p.evaluate(() => { const w = window.__save().city.week; if (w) w.days = []; });
  check((await tage()) === '', 'Die Wochenkarte ist noch leer');
  await boss();
  check((await tage()) === tag && (await sv()).city.week.days.join() === tag, 'Der Sieg über den Tagesboss stempelt den Tag sofort und ist gespeichert', await tage());
  await until('Battle', `return !s.busy && s.sheetObjs.some((o) => o.name === 'sheetClose');`, 'Die Tagestruhe geht auf');
  await tap(await blatt('sheetClose'));
  // Über Mitternacht in der Wache weitergespielt: Der neue Boss überschreibt den alten, der Stempel bleibt.
  await p.evaluate(() => { const d = new Date(Date.now() + 86400000); window.__town.clock = () => d; });
  await tap(await btn('bFight')); await until('Battle', 'return s.busy;', 'Der Kampf läuft'); await until('Battle', 'return !s.busy;', 'Der Kampf ist zu Ende');
  const r = await g('Battle', 'return { boss: k.daily.day, done: k.daily.done };');
  check(r.boss !== tag && !r.done && (await tage()).includes(tag), 'Am nächsten Tag wartet ein neuer Boss, der Stempel von gestern bleibt', { r, tage: await tage() });
  await p.evaluate(() => { window.__town.clock = () => new Date(); });
});

await run('fund', async () => {
  // Drei Wächter, einer mit schwachen Stücken: So kommt in den Truhen Besseres und Schwächeres.
  const gemischt = [{ p: 90, q: 4, s: 9 }, { p: 90, q: 4, s: 9 }, { p: 12, q: 1, s: 9 }];
  await auf({ best: 12, stage: 13, chests: [6, 0, 0, 0], gear: { w: gemischt, r: gemischt, g: gemischt }, train: 20 });
  await p.evaluate(`(() => { let a = 11; window.__kampf.config.rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })()`);
  const kraft = () => g('Battle', 'return window.__kampf.power(window.__save().city).total;');
  let besser = 0, bereit = 0, stimmt = true;
  const gesehen = [];
  for (let i = 0; i < 6; i++) {
    const vor = await kraft();
    if (i === 0) await tap(await g('Battle', `const o = s.children.list.find((o) => o.name === 'chest0'); return { x: o.x, y: o.y };`));
    else await tap(await blatt('chestMore'));
    await until('Battle', `return k.opened === ${i + 1} && s.sheetObjs.length > 0;`, `Truhe ${i + 1} ist offen`);
    const t = await g('Battle', `return s.sheetObjs.filter((o) => o.type === 'Text').map((o) => o.text);`);
    const zahlen = t.map((x) => T.kraft.exec(x)).filter(Boolean).map((m) => +m[1].replace(/\D/g, ''));
    const nun = await kraft();
    gesehen.push({ zahlen, wirklich: nun - vor, zeilen: t.filter((x) => x.includes('(')).length });
    if (zahlen.reduce((x, y) => x + y, 0) !== nun - vor) stimmt = false;
    besser += zahlen.length;
    bereit += t.filter((x) => x.endsWith(T.bereit)).length;
    if (t.some((x) => x.includes(T.weg))) stimmt = false;
  }
  check(besser > 0 && bereit > 0 && stimmt, 'Sechs Truhen: Die Zahlen hinter den Stücken ergeben genau den Zuwachs der Kampfkraft, Schwächeres „liegt bereit“', gesehen);
  await shot('fund');
  await tap(await blatt('sheetClose'));
  await until('Battle', 'return !s.sheetObjs.length;', 'Die Tafel ist zu');
  await g('Battle', 's.gearSheet();');
  check((await texts('Battle')).some((x) => x.includes(T.neu)), 'Die Tafel „Wächter und Ausrüstung“ sagt, dass Übriges bereitliegt');
  await shot('ausruestung');
});

const table = await p.evaluate(() => window.__i18n.checkTable());
check(!table.length, 'Alle Texte sind in allen vier Sprachen da', table);
const miss = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(!miss.length, 'Keine fehlenden Übersetzungen', miss);
check(!errs.length, 'Keine Seitenfehler', errs.slice(0, 4));
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
