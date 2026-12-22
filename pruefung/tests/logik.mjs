// Logikfehler aus der Durchsicht nach 0.91, jeder erst nachgestellt und dann behoben:
//  xp      Die Schule der Stadt bringt wirklich so viel mehr XP, wie draufsteht (Reste gehen beim Runden nicht mehr verloren).
//  kasse   Die Kassenkraft bedient auf der letzten Stufe jede Bestellung, auch Besuch (Oma Hanne, Gastgeber). Darunter nicht.
//  hand    Ware, die man bei Ladenschluss in der Hand hält, liegt am nächsten Morgen im Regal.
//  voll    Kein Fach fasst mehr, als es kann, auch wenn der Sortierer arbeitet, während man Ware in der Hand hält.
//  tag     Angebot und zweites Ereignis eines Tages bleiben gleich, wenn man dreht, abbricht oder neu lädt.
//  pleite  Gleicht die Stadtkasse aus, zählt der Tag ganz (Erfolge, Serie). Ein geschlossener Tag wird wiederholt.
//  dicht   Ein Laden im Minus bleibt dicht, bis er ausgeglichen oder neu aufgebaut ist, auch nach dem Neuladen.
//  kaputt  Ein Spielstand, der sich nicht lesen lässt, wird aufgehoben, bevor das Spiel neu beginnt.
//  drehen  Nach mehrmaligem Drehen lauscht der Laden nur einmal auf das Ende einer Unterbrechung.
//  dispo   Der Disponent ruft den Wagen auch, wenn für einen Nörgler nur zu alte oder für Bio-Kundschaft keine Ware mit Blatt da ist.
//  noergler Ein Nörgler bestellt nur, was noch zu schaffen ist: Es gibt frische Ware, oder im Fach ist Platz für den Wagen.
//  liste   Zwei schnelle Tipps auf „Auslegen“ legen einen Bauplan im Bauhof nur einmal aus.
//  vollbild Ein Doppeltipp auf „Vollbild“ stört nicht, und die Aufschrift stimmt danach.
//   node tests/logik.mjs <port|land> <de|en|es|ru> [nur diese Prüfungen, mit Komma]   Bilder nach /tmp/t (LG<p|l>_<sprache>_*.png)
// Endet mit „ALLES OK“, sonst mit einer Zeile je FEHLER.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
const [fmt = 'land', L = 'de', only = ''] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
mkdirSync('/tmp/t', { recursive: true });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel';
const KEY = 'milchwerk-save-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [], fails = [];
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(what); };
const S = `window.__game.scene.getScene('Game')`;
const g = (code) => p.evaluate(`(() => { const s = ${S}; ${code} })()`);
const sv = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const shot = (n) => p.screenshot({ path: `/tmp/t/LG${fmt[0]}_${L}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
/**
 * Wartet auf einen Zustand des Spiels statt auf die Uhr: Ohne Grafikkarte läuft das Spiel langsamer. Gezählt werden die Nachfragen,
 * nicht die Sekunden. Bleibt der ganze Rechner kurz stehen, ist die Wartezeit sonst um, ohne dass das Spiel weiterlief.
 */
const until = async (code, what, ms = 20000) => {
  for (let left = ms; left > 0; left -= 60) { if (await p.evaluate(`(() => { const s = ${S}; ${code} })()`)) return true; await p.waitForTimeout(60); }
  check(false, `Wartezeit vorbei: ${what}`);
  return false;
};
const boot = async () => {
  await p.reload();
  await p.waitForFunction(() => !!window.__game && window.__game.scene.scenes.length > 3 && window.__game.scene.getScenes(true).some((s) => ['Menu', 'Map'].includes(s.scene.key)), null, { timeout: 60000 });
  await p.waitForTimeout(500);
};
const shop = (o) => ({ day: 1, stars: 0, seen: 15, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 1, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, music: 0, sound: 0, lang: L, ...shop({}), ...o });
const seed = async (s) => { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]); await boot(); };
const start = async (key, data) => {
  await p.evaluate(([k, d]) => { window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]);
  await p.waitForFunction((k) => window.__game.scene.isActive(k), key, { timeout: 60000 });
  await p.waitForTimeout(400);
};
/** Blättert die Tafel vor der Schicht weg. */
const begin = async () => {
  for (let k = 0; k < 10; k++) {
    if (await g(`return s.running;`)) return;
    const at = await g(`const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null;`);
    if (at) { const q = await page(at); await p.mouse.click(q.x, q.y); }
    await p.waitForTimeout(350);
  }
  await until(`return s.running;`, 'Schicht beginnt');
};
/** Der Knopf, auf dem dieser Text steht (Muster), in der obersten Tafel der Szene. */
const knob = (key, re) => p.evaluate(([key, re]) => {
  const r = new RegExp(re); let f = null;
  const walk = (o, ox, oy) => { if (o.type !== 'Container') return; if (o.input?.enabled && o.list.some((c) => c.type === 'Text' && r.test(c.text)) && (!f || o.depth >= f.d)) f = { x: ox + o.x, y: oy + o.y, d: o.depth }; o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); };
  window.__game.scene.getScene(key).children.list.forEach((o) => walk(o, 0, 0));
  return f;
}, [key, re]);
const click = async (key, re) => { const at = await knob(key, re); if (!at) return false; const q = await page(at); await p.mouse.click(q.x, q.y); await p.waitForTimeout(500); return true; };
const T = {
  cover: 'Stadtkasse gleicht|Town funds cover|caja de la ciudad lo|Городская касса покроет', again: 'neu aufbauen|Rebuild|Reconstruir|Отстроить',
  shift: '^(Schicht starten|Start shift|Empezar turno|Начать смену)$', next: 'Nächster Tag|Next day|Día siguiente|Следующий день',
  set: 'Einstellungen|Settings|Ajustes|Настройки', full: '^(Vollbild|Fullscreen|Pantalla completa|Во весь экран)$', leave: 'Vollbild beenden|Exit fullscreen|Salir de pantalla|Выйти из полного',
  repeat: 'Tag wiederholen|Repeat|Repetir|Повторить', map: 'Karte|Menü|Map|Menu|Mapa|Menú|Карта|Меню',
};
const run = async (id, f) => { if (only && !only.split(',').includes(id)) return; console.log(`-- ${id}`); await f(); };
const full = [5, 6, 7, 8, 9, 9, 9, 9, 9, 9, 9, 9];
const hof = (o) => v3({ day: 9, stars: 14, know: 8, seen: 15, taler: 300, stock: { vollmilch: [5, 6, 8] }, ...o });

await p.goto(URL0);

await run('xp', async () => {
  await seed(hof({}));
  await start('Game'); await begin();
  const r = await g(`
    s.running = false; const save = window.__save(); const out = {};
    for (const [pct, name] of [[0, 'ohne'], [0.1, 'zehn'], [0.2, 'zwanzig'], [0.33, 'drittel']]) {
      s.cb.xp = pct; save.xp = 0; s.stats.xp = 0; if ('xpRest' in s) s.xpRest = 0;
      for (let k = 0; k < 100; k++) { s.gainXp(1); if (k % 4 === 0) s.gainXp(4); }
      out[name] = [save.xp, s.stats.xp];
    }
    return out;`);
  // 100 × 1 und 25 × 4 sind 200 XP.
  check(r.ohne[0] === 200, 'Ohne Schule bleiben es genau 200 XP', r);
  check(Math.abs(r.zehn[0] - 220) <= 1, 'Mit 10 % werden aus 200 XP 220', r);
  check(Math.abs(r.zwanzig[0] - 240) <= 1, 'Mit 20 % werden aus 200 XP 240', r);
  check(Math.abs(r.drittel[0] - 266) <= 1, 'Mit 33 % werden aus 200 XP 266', r);
  check(Object.values(r).every(([a, c]) => a === c && Number.isInteger(a)), 'Spielstand und Kassenbon zählen dasselbe, ganze Zahlen', r);
});

await run('kasse', async () => {
  for (const [level, soll] of [[3, true], [2, false]]) {
    await seed(hof({ upgrades: { h_kasse: level }, stock: { vollmilch: full, kakao: full, joghurt: full } }));
    await start('Game'); await begin();
    await g(`s.orders.forEach((o, i) => { if (o) { o.box.destroy(); s.orders[i] = null; } }); s.orderIn = s.stammIn = s.vorIn = 99; s.visitState = 0; s.visitWho = 'hanne'; s.visitArrive();
      const o = s.orders.find(Boolean); for (const n of o.needs) { const sh = s.stockOf(n.product); n.n = Math.min(n.n, sh.items.length || 1); } s.refreshOrders?.();`);
    const was = await g(`const o = s.orders.find(x => x && x.kind === 'besuch'); return o ? { ready: o.ready, needs: o.needs.map(n => n.product.id + '×' + n.n) } : null;`);
    if (soll) {
      await until(`return !s.orders.some(x => x && x.kind === 'besuch');`, 'Kassenkraft bedient Besuch', 9000);
      check(await g(`return s.stats.besuch === 'hanne' && s.stats.kasse > 0;`), 'Kassenkraft Stufe 3 bedient auch Oma Hanne', { was, st: await g(`return [s.stats.besuch, s.stats.kasse];`) });
    } else {
      await p.waitForTimeout(3500);
      check(await g(`return s.orders.some(x => x && x.kind === 'besuch' && x.ready);`), 'Stufe 2 lässt Oma Hanne wie bisher für dich stehen', was);
    }
  }
});

/** Nimmt die Ware an diesem Platz mit der Maus aus dem Fach und hält sie fest. */
const grab = async (id, index = 0) => {
  const at = await g(`const it = s.shelves.find(x => x.product.id === '${id}').items[${index}]; return { x: it.x, y: it.y };`);
  const q = await page(at); const to = await page({ x: at.x + 60, y: at.y + 90 });
  await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move((q.x + to.x) / 2, (q.y + to.y) / 2, { steps: 4 }); await p.mouse.move(to.x, to.y, { steps: 4 });
  await until(`return s.children.list.some(o => o.st === 'drag');`, 'Ware in der Hand');
};

await run('hand', async () => {
  await seed(hof({ stock: { vollmilch: [5, 6, 8] } }));
  await start('Game'); await begin();
  await g(`s.orderIn = s.stammIn = s.vorIn = s.deliveryIn = 99;`);
  await p.waitForTimeout(500);
  await grab('vollmilch', 1);
  const n = await g(`const sh = s.shelves.find(x => x.product.id === 'vollmilch'); s.timeLeft = 0.05; return sh.items.length;`);
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 });
  const st = (await sv()).stock.vollmilch;
  check(n === 2 && st.length === 3 && [...st].join() === '4,5,7', 'Ware in der Hand liegt nach Ladenschluss wieder an ihrem Platz', { imFach: n, morgen: st });
  await p.mouse.up();
  // Saure Ware in der Hand zählt am Abend mit.
  await seed(v3({ mode: 'dorf', day: 9, stars: 6, know: 15, taler: 900, wishSeen: true, miles: ['hof-sterne'], shops: { hof: shop({ stars: 30 }) }, stock: { landmilch: [5, 6, 8] } }));
  await start('Game'); await begin();
  await g(`s.orderIn = s.stammIn = s.vorIn = s.testIn = s.deliveryIn = s.inspectAt = 99; s.items.slice().forEach(i => s.remove(i, 0, 0)); const it = s.shelves.find(x => x.product.id === 'landmilch').items[0]; s.makeSour(it);`);
  await p.waitForTimeout(500);
  await grab('landmilch', 0);
  await g(`s.timeLeft = 0.05;`);
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 });
  check(await p.evaluate(() => window.__game.scene.getScene('Shop').stats.leftSour) === 1, 'Saure Ware in der Hand zählt am Abend als liegen geblieben');
  await p.mouse.up();
});

await run('voll', async () => {
  await seed(hof({ upgrades: { s_milch: 1, s_milch_tempo: 3, s_milch_arm: 2 }, stock: { vollmilch: full } }));
  await start('Game'); await begin();
  await g(`s.orderIn = s.stammIn = s.vorIn = 99; s.deliveryIn = 99; s.items.slice().forEach(i => s.remove(i, 0, 0));`);
  await p.waitForTimeout(500);
  const cap = await g(`const sh = s.shelves.find(x => x.product.id === 'vollmilch'); return [sh.items.length, sh.cap];`);
  check(cap[0] === cap[1], 'Das Fach ist voll', cap);
  await grab('vollmilch', 0);
  check(await g(`return s.room(s.shelves.find(x => x.product.id === 'vollmilch').product);`) === 0, 'Der Platz der Ware in der Hand bleibt für den Lieferwagen belegt');
  // Eine Packung liegt in der Lieferzone, der Sortierer hat Zeit.
  await g(`const p0 = s.shelves.find(x => x.product.id === 'vollmilch'); const it = new (p0.items[0].constructor)(s, 300, 500, p0.product, 6); it.restX = it.x; it.restY = it.y; it.setInteractive({ draggable: true }); it.st = 'pile'; s.items.push(it);`);
  await p.waitForTimeout(2500);
  await p.mouse.up(); await p.waitForTimeout(700);
  const n = await g(`const sh = s.shelves.find(x => x.product.id === 'vollmilch'); return [sh.items.length, sh.cap, s.items.length];`);
  check(n[0] <= n[1], 'Nach dem Loslassen liegt nicht mehr im Fach, als hineinpasst', n);
  // Verschieben im vollen Fach geht weiter: Der eigene Platz sperrt die Ware nicht aus.
  const ids = await g(`const sh = s.shelves.find(x => x.product.id === 'vollmilch'); return sh.items.map(i => i.life);`);
  await grab('vollmilch', 0);
  const to = await page(await g(`const sh = s.shelves.find(x => x.product.id === 'vollmilch'); const q = s.slotPos(sh, sh.items.length - 1); return { x: q.x, y: q.y };`));
  await p.mouse.move(to.x, to.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
  const after = await g(`const sh = s.shelves.find(x => x.product.id === 'vollmilch'); return sh.items.map(i => i.life);`);
  check(after.length === ids.length && after.join() !== ids.join(), 'Umräumen im vollen Fach geht wie bisher', { ids, after });
});

await run('tag', async () => {
  await seed(hof({ stars: 60, know: 15, day: 21, eventDay: 21, eventId: 'markt' }));
  const seen = [];
  for (let k = 0; k < 6; k++) {
    await start('Game');
    seen.push(await g(`return [s.event?.id, s.event2?.id, s.offer?.id].join('/');`));
    if (k === 2) await boot();
  }
  check(new Set(seen).size === 1 && !seen[0].includes('//') && !seen[0].endsWith('/'), 'Angebot und zweites Ereignis bleiben am selben Tag gleich', seen);
  // An verschiedenen Tagen wechselt es, und nie steht zweimal dasselbe Ereignis da.
  const days = [];
  for (let d = 22; d < 40; d++) {
    await p.evaluate((d) => { const s = window.__save(); s.day = d; }, d);
    await start('Game');
    days.push(await g(`return [s.event?.id, s.event2?.id, s.offer?.id];`));
  }
  check(new Set(days.map((x) => x[2])).size >= 3 && new Set(days.map((x) => x[1])).size >= 3, 'Über die Tage wechseln beide', days.map((x) => x.join('/')));
  check(days.every((x) => x[0] !== x[1]), 'Nie zweimal dasselbe Ereignis', days.map((x) => x.join('/')));
});

const markt = (o) => v3({ mode: 'markt', stars: 12, know: 15, seen: 7, day: 8, taler: 20, stadt: 5000, miles: ['hof-sterne', 'dorf-sterne'], zahl: { serie: 3 }, shops: { hof: shop({ stars: 30 }), dorf: shop({ stars: 30 }) }, ...o });
const finish = async (o) => {
  await g(`Object.assign(s.stats, ${JSON.stringify(o)}); s.inspectAt = Infinity; s.items.concat(s.shelves.flatMap(x => x.items)).forEach(i => { i.sour = false; }); ${o.closed ? 's.endDay(true);' : 's.timeLeft = 0.05;'}`);
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 });
  await p.waitForTimeout(900);
};
await run('pleite', async () => {
  await seed(markt({ taler: -9000 , stadt: 90000 }));
  await start('Game'); await begin();
  await finish({ served: 12, bonusSales: 12, missed: 0, soured: 0, wrong: 0 });
  let s = await sv();
  check(s.taler < 0 && s.day === 8 && s.stars === 12, 'Pleite: Der Tag zählt noch nicht', { taler: s.taler, day: s.day, stars: s.stars });
  await shot('pleite');
  check(await click('Shop', T.cover), 'Knopf „Stadtkasse gleicht aus“');
  s = await sv();
  check(s.taler === 0 && s.day === 9 && s.stars === 15, 'Ausgeglichen: Tag und Sterne zählen', { taler: s.taler, day: s.day, stars: s.stars });
  check(['tag1', 'sterne3', 'ordnung', 'frisch', 'ruf'].every((x) => s.erfolge.includes(x)), 'Ausgeglichen: Die Erfolge des Tages zählen auch', s.erfolge);
  check(s.zahl.serie === 4, 'Ausgeglichen: Die Serie der Drei-Sterne-Tage läuft weiter', s.zahl.serie);
  await shot('gerettet');
  // Ein geschlossener Tag, der auch ins Minus führt, muss wiederholt werden.
  await seed(markt({ taler: -9000, stadt: 90000 }));
  await start('Game'); await begin();
  await finish({ served: 3, missed: 3, soured: 0, closed: true });
  check(await click('Shop', T.cover), 'Geschlossen und im Minus: Die Stadtkasse kann ausgleichen');
  s = await sv();
  check(s.taler === 0 && s.day === 8 && s.stars === 12, 'Geschlossener Tag wird wiederholt, auch nach dem Ausgleichen', { day: s.day, stars: s.stars });
  check(!!(await knob('Shop', T.repeat)), 'Der Knopf heißt „Tag wiederholen“');
});

await run('dicht', async () => {
  for (const [stadt, name] of [[5000, 'reich'], [100, 'arm']]) {
    await seed(markt({ taler: -400, stadt }));
    await p.evaluate(() => { window.__town.play(window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor')); });
    await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 }); await p.waitForTimeout(700);
    await shot(`dicht_${name}`);
    check(!(await knob('Shop', T.shift)), `Im Minus beginnt keine Schicht (${name})`);
    check(!!(await knob('Shop', T.map)), `Zurück zur Karte geht immer (${name})`);
    check(!!(await knob('Shop', T.again)), `Neu aufbauen geht (${name})`);
    check(!!(await knob('Shop', T.cover)) === (stadt >= 400), `Ausgleichen geht nur mit genug Stadtkasse (${name})`);
  }
  // Neu aufbauen fragt erst nach.
  await click('Shop', T.again);
  let s = await sv();
  check(s.taler === -400 && s.stars === 12, 'Neu aufbauen fragt erst nach', { taler: s.taler, stars: s.stars });
  await seed(markt({ taler: -400, stadt: 5000 }));
  await p.evaluate(() => { window.__town.play(window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor')); });
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 60000 }); await p.waitForTimeout(700);
  await click('Shop', T.cover);
  s = await sv();
  check(s.taler === 0 && s.stadt === 4600 && s.day === 8 && s.stars === 12, 'Ausgleichen beim Besuch: Kasse auf null, Tag und Sterne wie zuvor', { taler: s.taler, stadt: s.stadt, day: s.day, stars: s.stars });
  check(!!(await knob('Shop', T.shift)), 'Danach kann die Schicht beginnen');
  await shot('dicht_offen');
});

await run('kaputt', async () => {
  const raw = '{"v":3,"mode":"hof","stars":14,"taler":1234,"day":9,';
  await p.evaluate(([k, raw]) => { localStorage.clear(); localStorage.setItem(k, raw); Storage.prototype.setItem = () => {}; }, [KEY, raw]);
  await boot();
  await p.evaluate(() => { const s = window.__save(); s.day = 1; });
  const kept = await p.evaluate(([k, raw]) => Object.keys(localStorage).filter((x) => localStorage.getItem(x) === raw && x !== k), [KEY, raw]);
  check(kept.length === 1, 'Der unlesbare Spielstand ist unter eigenem Namen aufgehoben', kept);
  // Noch ein Start überschreibt die Kopie nicht.
  await boot();
  check(await p.evaluate(([k, raw]) => localStorage.getItem(k) === raw, [kept[0] ?? '-', raw]), 'Die Kopie bleibt beim nächsten Start liegen');
});

await run('drehen', async () => {
  await seed(hof({}));
  await start('Game'); await begin();
  for (let k = 0; k < 4; k++) {
    await p.setViewportSize(k % 2 ? { width: VW, height: VH } : { width: VH, height: VW });
    await p.waitForTimeout(900);
  }
  await until(`return s.sys.settings.status === 5;`, 'Laden steht wieder');
  const n = await g(`return s.events.listenerCount('resume');`);
  await start('Shop', await p.evaluate(() => ({ visit: true, rank: 1, total: 0, newSorts: [] })));
  await start('Game');
  const m = await g(`return s.events.listenerCount('resume');`);
  check(n === m, 'Nach dem Drehen hört nur einer auf das Ende der Pause', { gedreht: n, neu: m });
});

await run('dispo', async () => {
  await seed(hof({ stars: 30, seen: 15, know: 15, upgrades: { h_dispo: 1 }, stock: {} }));
  await start('Game'); await begin();
  // Eine Nörgler-Bestellung über zwei Stück einer Sorte, von der nur alte Ware im Fach liegt.
  const setup = (life, kind, bio) => g(`s.orderIn = 999; s.visitAt = Infinity; s.orders.forEach((o, i) => { if (o) { o.box.destroy(); s.orders[i] = null; } });
    [...s.items].forEach((it) => it.destroy()); s.items = [];
    const sh = s.shelves[0]; sh.items.forEach((it) => it.destroy()); sh.items = [];
    for (let k = 0; k < 3; k++) { s.spawn(sh.product, ${life}, 300, 300, 300, 300, 0, false, ${bio}); const it = s.items.pop(); it.st = 'shelf'; it.shelf = sh; sh.items.push(it); }
    s.refreshShelf(sh);
    s.addOrder({ slot: 0, kind: '${kind}', counts: [[sh.product, 2]], pay: 10, max: 90, patience: 90, title: 'x', face: 'face_0' });
    return s.lacking();`);
  check(await setup(3, 'noergler', false), 'Nur alte Ware für den Nörgler: Der Disponent ruft den Wagen');
  check(!(await setup(8, 'noergler', false)), 'Frische Ware für den Nörgler: Der Wagen bleibt im Takt');
  check(!(await setup(3, 'normal', false)), 'Für normale Kundschaft reicht die alte Ware');
  check(await setup(8, 'bio', false), 'Keine Ware mit Blatt für die Bio-Kundschaft: Der Disponent ruft den Wagen');
  check(!(await setup(8, 'bio', true)), 'Ware mit Blatt liegt da: Der Wagen bleibt im Takt');
});

await run('noergler', async () => {
  await seed(hof({ stars: 30, seen: 15, know: 15 }));
  await start('Game'); await begin();
  const pick = (full) => g(`[...s.items].forEach((it) => it.destroy()); s.items = [];
    s.shelves.forEach((sh, i) => { sh.items.forEach((it) => it.destroy()); sh.items = []; const n = i < ${full} ? sh.cap : 0; for (let k = 0; k < n; k++) { s.spawn(sh.product, 3, 300, 300, 300, 300, 0, false, false); const it = s.items.pop(); it.st = 'shelf'; it.shelf = sh; sh.items.push(it); } });
    const seen = {}; let no = 0;
    for (let k = 0; k < 200; k++) { const c = new Map(); if (!s.noerglerChoice(c)) { no++; continue; } for (const [p] of c) seen[s.shelves.findIndex((sh) => sh.product === p)] = 1; }
    return { no, seen: Object.keys(seen).map(Number), all: s.shelves.length };`);
  const some = await pick(2);
  check(some.no === 0 && some.seen.length && !some.seen.includes(0) && !some.seen.includes(1), 'Volle Fächer mit alter Ware bestellt der Nörgler nicht', some);
  const none = await pick(99);
  check(none.no === 200, 'Ist alles voll mit alter Ware, kommt kein Nörgler', none);
});

await run('liste', async () => {
  await seed(hof({ stars: 30, seen: 15, miles: ['hof-sterne'], hubSeen: true }));
  await start('Bauhof');
  const bh = `window.__game.scene.getScene('Bauhof')`;
  await p.evaluate(`${bh}.src.city.plans = []; ${bh}.openList('wohnen');`);
  await p.waitForTimeout(400);
  const at = await page(await p.evaluate(`(() => { const t = ${bh}.listScroll.taps[0]; return { x: t.x, y: t.y }; })()`));
  // Beide Tipps landen, bevor der Knopf nachgegeben hat (120 ms).
  await p.evaluate((q) => { const c = window.__game.canvas; for (let k = 0; k < 2; k++) for (const t of ['mousemove', 'mousedown', 'mouseup']) c.dispatchEvent(new MouseEvent(t, { clientX: q.x, clientY: q.y, button: 0, buttons: t === 'mousedown' ? 1 : 0, bubbles: true, cancelable: true })); }, at);
  await p.waitForTimeout(900);
  const plans = await p.evaluate(`${bh}.src.city.plans`);
  check(plans.length === 1, 'Zwei schnelle Tipps legen den Bauplan einmal aus', plans);
});

await run('vollbild', async () => {
  await seed(hof({}));
  await click(await p.evaluate(() => window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor').scene.key), T.set);
  const at = await knob('Menu', T.full);
  check(!!at, 'Die Einstellungen haben den Knopf „Vollbild“');
  if (!at) return;
  const q = await page(at);
  await p.mouse.move(q.x, q.y);
  await p.mouse.click(q.x, q.y, { clickCount: 2 });
  await p.waitForTimeout(1200);
  const is = await p.evaluate(() => window.__game.scale.isFullscreen);
  check(!!(await knob('Menu', is ? T.leave : T.full)), 'Die Aufschrift passt zum Bild', { is });
  await shot('vollbild');
  if (is) await p.evaluate(() => document.exitFullscreen());
  await p.waitForTimeout(500);
});

const miss = await p.evaluate(() => [...(window.__i18n?.missing ?? [])]);
check(!miss.length, 'Keine fehlenden Übersetzungen', miss);
check(!errs.length, 'Keine Seitenfehler', errs.slice(0, 4));
console.log('missing', miss, 'errors', errs);
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
