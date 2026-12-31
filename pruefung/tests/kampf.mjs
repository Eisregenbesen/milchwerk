// Milchwache (0.42, Tagesboss und Erfolge seit 0.43) im Spiel: Bauplan im Bauhof, Gebäude auf der Karte, die Kampf-Szene mit echten Tipps (Kämpfen, Stufenwahl,
// Auto-Kampf, Truhen, Training, Brotzeit, Tafeln), die Belohnungen in der Stadt und ein Stand von vor 0.42.
// node tests/kampf.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Die Regeln allein prüft tests/kampf.ts ohne Browser.
// Geladen wird ohne `?titel`: Seit 0.41 ist die Karte das Hauptmenü, und der Eingang der Wache liegt am Wachhaus.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `W${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html');
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); };
const B = `window.__game.scene.getScene('Battle')`;
const KEY = 'milchwerk-save-v2';
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
// Seit 0.53 bekäme ein alter Stand ohne Geschichte einmal den Prolog angeboten. Darum geht es hier nicht: Er gilt als gesehen.
// Seit 0.54 gelten auch alle Jacki-Momente als gesehen: Sonst hielte eine Blase im Spieltag die Uhr an.
// Seit 0.59 gilt auch der Kapitel-Moment der Wache als gesehen (er käme vor der Einführung); ihn prüft `tests/kapitel.mjs`.
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'], notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: ['hof-sterne'], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, ...shop({}), ...o });
const seed = async (s) => { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]); await p.reload(); await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some(s => s.scene.key === 'Map' || s.scene.key === 'Menu'), null, { timeout: 30000 }).catch(() => console.log('START NOT FOUND')); await p.waitForTimeout(900); };
const live = () => p.evaluate(`(() => { const s = window.__save(); return JSON.parse(JSON.stringify({ kampf: s.city.kampf, stadt: s.stadt, sahne: s.sahne, miles: s.miles, stock: s.city.stock, board: s.city.board.filter(Boolean), built: s.city.built })); })()`);
const start = async (key, data) => { await p.evaluate(([k, d]) => { void window.__game.scene.getScenes(true).find(s => s.scene.key !== 'Cursor').scene.start(k, d); }, [key, data]); await p.waitForTimeout(900); };
const active = () => p.evaluate(`window.__game.scene.getScenes(true).map(s => s.scene.key).filter(k => k !== 'Cursor')`);
const texts = () => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text' && o.visible) out.push(o.text); if (o.list) o.list.forEach(walk); }; ${B}.children.list.forEach(walk); return out; })()`);
const has = (list, ...parts) => list.some((x) => parts.every((q) => x.includes(q)));
const pos = (expr) => p.evaluate(`(() => { const o = ${expr}; return o ? { x: o.x, y: o.y } : null; })()`);
const btn = (name) => pos(`${B}.${name}.box`);
const enabled = (name) => p.evaluate(`${B}.${name}.box.getData('enabled') !== false`);
const sheet = () => p.evaluate(`${B}.sheetObjs.length`);
const closeSheet = async () => { const c = await pos(`${B}.sheetObjs.find(o => o.name === 'sheetClose')`); if (c) { await tap(c); await p.waitForTimeout(300); } };
const idle = async (ms = 20000) => { await p.waitForFunction(() => !window.__game.scene.getScene('Battle').busy, null, { timeout: ms }).catch(() => console.log('KAMPF NOT FOUND')); await p.waitForTimeout(150); };
const K = (body) => p.evaluate(`(() => { const k = window.__kampf; const s = window.__save(); const city = s.city; ${body} })()`);
const sep = L === 'en' ? ',' : L === 'ru' ? ' ' : '.';
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
const T = {
  title: { de: 'Milchwache', en: 'Milk Guard', es: 'Guardia lechera', ru: 'Молочная стража' }[L],
  daily: { de: 'Tagesboss', en: 'Boss of the day', es: 'Jefe del día', ru: 'Босс дня' }[L],
  dailyNote: { de: 'Tagesboss wartet', en: 'boss of the day', es: 'jefe del día', ru: 'босс дня' }[L],
  dailyWait: { de: 'Tagesboss wartet', en: 'Boss of the day', es: 'Jefe del día', ru: 'Босс дня ждёт' }[L],
  dailyDone: { de: 'Tagesboss besiegt', en: 'Daily boss beaten', es: 'Jefe del día vencido', ru: 'Босс дня побеждён' }[L],
  dailyGo: { de: 'Herausfordern', en: 'Challenge', es: 'Desafiar', ru: 'Бросить вызов' }[L],
  dailyChest: { de: 'Tagestruhe', en: 'Daily chest', es: 'Cofre del día', ru: 'Сундук дня' }[L],
  door: { de: 'Zur Milchwache', en: 'To the Milk Guard', es: 'A la guardia lechera', ru: 'К молочной страже' }[L],
  kachel: { de: 'Milchwache', en: 'Milk Guard', es: 'Guardia lechera', ru: 'Молочная стража' }[L],
  haus: { de: 'Wachhaus', en: 'Guardhouse', es: 'Casa de la guardia', ru: 'Караульня' }[L],
  need: { de: 'sobald das Wachhaus steht', en: 'once the guardhouse stands', es: 'cuando esté la casa de la guardia', ru: 'когда будет построена караульня' }[L],
  thieves: { de: 'Milchdiebe sind unterwegs!', en: 'Milk thieves are about!', es: '¡Hay ladrones de leche!', ru: 'Молочные воришки рядом!' }[L],
  stage: (n) => ({ de: `Stufe ${n}`, en: `Stage ${n}`, es: `Nivel ${n}`, ru: `Этап ${n}` }[L]),
  meadow: { de: 'Kuhwiese', en: 'Cow meadow', es: 'Prado de las vacas', ru: 'Коровий луг' }[L],
  forest: { de: 'Mühlwald', en: 'Mill forest', es: 'Bosque del molino', ru: 'Мельничный лес' }[L],
  boss: { de: 'Ratzenkönig', en: 'The Rat King', es: 'El Rey Ratón', ru: 'Крысиный король' }[L],
  sure: { de: 'Sieg sicher', en: 'Sure win', es: 'Victoria segura', ru: 'Верная победа' }[L],
  strong: { de: 'Zu stark', en: 'Too strong', es: 'Demasiado fuerte', ru: 'Слишком силён' }[L],
  buffStays: { de: 'Deine Brotzeit bleibt erhalten.', en: 'Your snack break stays with you.', es: 'Tu merienda no se gasta.', ru: 'Твой перекус не пропал.' }[L],
  buffTip: { de: 'Eine Brotzeit macht die Wache stärker.', en: 'A snack break makes the guard stronger.', es: 'Una merienda hace más fuerte a la guardia.', ru: 'Перекус сделает стражу сильнее.' }[L],
  retreat: { de: 'Rückzug!', en: 'Retreat!', es: '¡Retirada!', ru: 'Отступаем!' }[L],
  bossWin: { de: 'Boss besiegt!', en: 'Boss defeated!', es: '¡Jefe derrotado!', ru: 'Босс побеждён!' }[L],
  autoOn: { de: 'Auto: an', en: 'Auto: on', es: 'Auto: sí', ru: 'Авто: вкл' }[L],
  fast: { de: 'Tempo ×2', en: 'Speed ×2', es: 'Ritmo ×2', ru: 'Темп ×2' }[L],
  silver: { de: 'Silbertruhe', en: 'Silver chest', es: 'Cofre de plata', ru: 'Серебряный сундук' }[L],
  wood: { de: 'Holz', en: 'Wood', es: 'Madera', ru: 'Дерево' }[L],
  cheese: { de: 'Käse', en: 'Cheese', es: 'Queso', ru: 'Сыр' }[L],
  guards: (n) => ({ de: `${n} Wächter`, en: `${n} guards`, es: `${n} guardias`, ru: `Стражей: ${n}` }[L]),
  next: (n) => ({ de: `Nächster Wächter ab ${n} Einwohnern`, en: `Next guard at ${n} residents`, es: `Próximo guardia con ${n} habitantes`, ru: `Следующий страж: ${n} жителей` }[L]),
  where: { de: 'Woher die Kampfkraft kommt', en: 'Where the power comes from', es: 'De dónde viene la fuerza', ru: 'Откуда берётся сила' }[L],
  gear: { de: 'Wächter und Ausrüstung', en: 'Guards and gear', es: 'Guardias y equipo', ru: 'Стражи и снаряжение' }[L],
  sahne: { de: '+1 Sahne-Punkt', en: '+1 cream point', es: '+1 punto de nata', ru: '+1 очко сливок' }[L],
};

// ---------- 0. Texte ----------
const table = await p.evaluate(`window.__i18n.checkTable()`);
check(table.length === 0, 'Alle Texte sind in allen vier Sprachen da', JSON.stringify(table).slice(0, 300));

// ---------- 1. Ohne Wachhaus: Die Szene sagt, was fehlt. Ein Stand von vor 0.42 bekommt eine leere Wache. ----------
await seed(v3({ stadt: 500, city: { built: { bauernhaus: 2 } } }));
let s = await live();
check(s.kampf && s.kampf.best === 0 && s.kampf.stage === 1 && s.kampf.gear.w.length === 0, 'Alter Stand: Die Wache ist leer angelegt', JSON.stringify(s.kampf));
await start('Battle');
let tx = await texts();
check(has(tx, T.need), 'Ohne Wachhaus sagt die Szene, dass es fehlt', JSON.stringify(tx));
await shot('0ohne');

// ---------- 2. Bauplan im Bauhof ----------
await start('Bauhof', { back: 'Map' });
const plans = await p.evaluate(`(() => { const c = window.__city; return ['wachhaus', 'schmiede', 'uebungsplatz'].map((id) => ({ id, blocked: c.blocked(c.src, c.building(id)) })); })()`);
check(plans[0].blocked === '' && plans[1].blocked === 'quarter' && plans[2].blocked === 'quarter', 'Nach dem Hofladen gibt es den Bauplan fürs Wachhaus, Schmiede und Übungsplatz kommen mit ihren Vierteln', JSON.stringify(plans));
const errs0 = errs.length;
await p.evaluate(`(() => { const sc = window.__game.scene.getScene('Bauhof'); if (sc.openList) sc.openList('versorgung'); })()`).catch(() => {});
await p.waitForTimeout(500);
const bh = await p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text' && o.visible) out.push(o.text); if (o.list) o.list.forEach(walk); }; window.__game.scene.getScene('Bauhof').children.list.forEach(walk); return out; })()`);
check(errs.length === errs0, 'Der Bauhof zeigt die Liste ohne Fehler');
console.log('      Bauhof nennt das Wachhaus:', has(bh, T.haus));
await shot('1bauhof');

// ---------- 3. Auf der Karte ----------
await seed(v3({ stadt: 500, mode: 'dorf', shops: { hof: shop({}) }, miles: ['hof-sterne', 'dorf-sterne'], city: { goals: [true, true, false, false, false, false, false], built: { bauernhaus: 4, wachhaus: 1, schmiede: 1, uebungsplatz: 1, kuhweide: 1 }, stock: { rohmilch: 9, kaese: 4 } } }));
await start('Map');
await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND'));
await p.waitForTimeout(800);
const M = `window.__game.scene.getScene('Map')`;
// Was in der Leiste wartet, kommt auf die ersten freien Felder des Hofviertels.
const placed = await p.evaluate(`(() => { const sc = ${M}; const lay = window.__save().city.town; return { placed: lay.placed.map(x => x.id), stock: lay.stock.map(x => x.id) }; })()`);
check(['wachhaus', 'schmiede', 'uebungsplatz'].every((id) => placed.placed.includes(id) || placed.stock.includes(id)), 'Die Gebäude der Wache liegen in der Bau-Leiste oder stehen auf der Karte', JSON.stringify(placed));
await shot('2karte');

// ---------- 3b. Der Eingang: Das Wachhaus wird aufgestellt und trägt ein Schild, sein Blatt und das Menü führen zur Wache ----------
check((await p.evaluate(`${M}.tags.some(t => t.kind === 'tor')`)) === false, 'Solange das Wachhaus in der Leiste liegt, gibt es keinen Eingang');
const wIdx = await p.evaluate(`window.__town.layout.stock.findIndex(x => x.id === 'wachhaus')`);
await p.evaluate(`${M}.enterBuild({ kind: 'stock', index: ${wIdx} })`); await p.waitForTimeout(700);
const pb = await p.evaluate(`${M}.probeBuild()`);
await p.evaluate(`${M}.setView(${(pb.free.c + 0.5) * 96}, ${(pb.free.r + 0.5) * 96}, 0.9)`); await p.waitForTimeout(300);
{ const q = await p.evaluate(`${M}.toScreen(${(pb.free.c + 0.5) * 96}, ${(pb.free.r + 0.5) * 96})`); await p.mouse.click(q.x, q.y); await p.waitForTimeout(500); }
await p.evaluate(`${M}.exitBuild()`); await p.waitForTimeout(700);
// Der Zettel hat seit 0.99.54 zwei Zeilen statt einer langen. Verglichen wird der ganze Satz.
const torOf = () => p.evaluate(`(() => { const t = ${M}.tags.find(t => t.kind === 'tor'); if (!t) return null; const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; walk(t.box); return { id: t.id, texts: [...out, out.filter((x) => x !== out[0]).join(' · ')] }; })()`);
let tor = await torOf();
check(!!tor && tor.id === 'wachhaus' && tor.texts.includes(T.haus) && tor.texts.some(t => t.includes('67 · ') && t.includes(T.dailyNote)), 'Das aufgestellte Wachhaus trägt ein Schild mit Kampfkraft, und es sagt, dass der Tagesboss wartet', JSON.stringify(tor));
await p.evaluate(`${M}.openHouse(window.__town.layout.placed.find(p => p.id === 'wachhaus'))`); await p.waitForTimeout(700);
const mapTexts = () => p.evaluate(`(() => { const s = ${M}; if (!s.card) return []; const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; s.card.parts.forEach(walk); return out; })()`);
let mt = await mapTexts();
check(mt.includes(T.door), 'Auf dem Blatt des Wachhauses steht der Knopf „Zur Milchwache“', JSON.stringify(mt).slice(0, 300));
await shot('2b_blatt');
await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(300);
const menuAt = await p.evaluate(`${M}.menuAt`);
check(!!menuAt, 'Die Karte ist das Hauptmenü: Oben links steht „Menü“');
await tap(menuAt); await p.waitForTimeout(700);
const torBtn = await p.evaluate(`${M}.hubBtns.find(b => b.kind === 'tor' && b.id === 'wachhaus') || null`);
mt = await mapTexts();
// Seit 0.99.3 eine Kachel mit dem Bild des Wachhauses und kurzem Namen.
check(!!torBtn && mt.includes(T.kachel), 'Im Menü der Karte führt eine Kachel zur Wache', JSON.stringify([torBtn, mt]).slice(0, 400));
await shot('2c_menue');

// ---------- 4. Die Szene: Einführung, erster Kampf ----------
// Feste Zufallszahlen, damit die Kämpfe wiederholbar sind.
const fixRand = () => p.evaluate(`(() => { let a = 12345; window.__kampf.config.rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })()`);
await fixRand();
// Hinein geht es durch den Eingang im Menü der Karte.
await tap(torBtn); await p.waitForTimeout(1200);
tx = await texts();
check((await active()).join() === 'Battle' && has(tx, T.title) && has(tx, T.thieves) && (await sheet()) > 0, 'Beim ersten Besuch erklärt eine Tafel die Wache', JSON.stringify(tx.slice(0, 6)));
await shot('3einfuehrung');
await closeSheet();
s = await live();
check((await sheet()) === 0 && s.kampf.seen === true, 'Die Einführung kommt nur einmal');
tx = await texts();
const pw = await K(`return k.power(city);`);
check(pw.guards === 3 && pw.residents === 80 && has(tx, T.guards(3)) && has(tx, T.stage(1), T.meadow) && has(tx, T.stage(1), T.sure), '80 Einwohner und der Übungsplatz: drei Wächter, Stufe 1 auf der Kuhwiese', JSON.stringify(pw));
check(await p.evaluate(`${B}.guards.length === 3 && ${B}.foes.length === 1`), 'Drei Wächter stehen einer Naschmaus gegenüber');
await shot('4start');
await tap(await btn('bFight')); await p.waitForTimeout(250);
check(await p.evaluate(`${B}.busy`) && !(await enabled('bFight')), 'Der Kampf läuft, der Knopf ist solange grau');
s = await live();
check(s.kampf.best === 1 && s.kampf.wins === 1 && s.stadt === 500 + s.kampf.taler && s.kampf.taler > 0, 'Das Ergebnis steht sofort im Spielstand: Stufe 1 geschafft, Taler in der Stadtkasse', JSON.stringify([s.stadt, s.kampf.taler]));
await p.waitForTimeout(900); await shot('5kampf');
await idle();
s = await live();
tx = await texts();
check(s.kampf.stage === 2 && has(tx, T.stage(2)) && has(tx, num(s.stadt)), 'Nach dem Sieg steht die nächste Stufe bereit, die Stadtkasse zeigt den neuen Stand', JSON.stringify([s.kampf.stage, s.stadt]));
check(s.kampf.gear.w.length + s.kampf.gear.r.length + s.kampf.gear.g.length === 1, 'Die erste neue Stufe bringt ein Stück Ausrüstung, es ist gleich angelegt');
await shot('6sieg');

// ---------- 5. Stufenwahl ----------
await tap(await btn('bPrev')); await p.waitForTimeout(250);
check((await live()).kampf.stage === 1 && !(await enabled('bPrev')) && (await enabled('bNext')), 'Pfeil zurück: Stufe 1, weiter zurück geht es nicht');
await tap(await btn('bMax')); await p.waitForTimeout(250);
check((await live()).kampf.stage === 2 && !(await enabled('bNext')) && !(await enabled('bMax')), '„Höchste“ springt auf die Stufe über der letzten geschafften');

// ---------- 6. Tempo und Auto-Kampf bis zum Boss ----------
await tap(await btn('bFast')); await p.waitForTimeout(200);
check((await live()).kampf.fast === true && has(await texts(), T.fast), 'Tempo ×2 ist eingeschaltet');
// Starke Ausrüstung, damit der Weg bis zum Boss sicher ist.
await K(`for (const slot of k.SLOT_IDS) for (let i = 0; i < 3; i++) k.takeItem(city, slot, { p: 400, q: 3, s: 1 });`);
await tap(await btn('bAuto')); await p.waitForTimeout(300);
check((await live()).kampf.auto === true && has(await texts(), T.autoOn) && await p.evaluate(`${B}.busy`), 'Auto-Kampf: Die Wache legt gleich los');
await p.waitForFunction(() => window.__save().city.kampf.best >= 10, null, { timeout: 90000 }).catch(() => console.log('BOSS NOT FOUND'));
await p.waitForTimeout(400);
tx = await texts();
s = await live();
check(s.kampf.best >= 10 && s.kampf.chests[1] === 1, 'Der Auto-Kampf läuft von selbst bis über den Boss auf Stufe 10, der Boss lässt eine Silbertruhe da', JSON.stringify([s.kampf.best, s.kampf.chests]));
await shot('7boss');
await tap(await btn('bAuto')); await idle();
s = await live();
check(s.kampf.auto === false && s.kampf.chests[0] >= 1 && s.kampf.wins >= 10, 'Auto aus: Die Wache hält nach dem laufenden Kampf an. Unterwegs gab es eine Holztruhe', JSON.stringify([s.kampf.wins, s.kampf.chests]));
check(has(await texts(), T.forest) || s.kampf.stage <= 10, 'Ab Stufe 11 liegt der Schauplatz im Mühlwald');

// ---------- 7. Truhen ----------
const before = await live();
const c1 = await pos(`${B}.children.list.find(o => o.name === 'chest1')`);
await tap(c1); await p.waitForTimeout(1900);
s = await live();
tx = await texts();
check((await sheet()) > 0 && has(tx, T.silver) && s.kampf.chests[1] === 0 && s.kampf.opened === 1 && s.stadt > before.stadt, 'Ein Tipp öffnet die Silbertruhe: Taler in die Stadtkasse', JSON.stringify([before.stadt, s.stadt]));
check(s.board.length === before.board.length + 1 && s.board.some((x) => x.tier === 2) && has(tx, T.wood, '2'), 'Dazu eine Kiste der Stufe 2 für den Bauhof', JSON.stringify(s.board));
await shot('8truhe');
await closeSheet();
await tap(await pos(`${B}.children.list.find(o => o.name === 'chest2')`)); await p.waitForTimeout(300);
check((await sheet()) === 0 && (await live()).kampf.opened === 1, 'Ein Tipp auf eine leere Truhe öffnet nichts');

// ---------- 8. Training und Brotzeit ----------
await p.evaluate(`(() => { window.__save().stadt = 1000; ${B}.refresh(); })()`);
const p0 = (await K(`return k.power(city);`)).total;
await tap(await btn('bTrain')); await p.waitForTimeout(300);
s = await live();
const p1 = await K(`return k.power(city);`);
check(s.kampf.train === 1 && s.stadt === 800 && p1.total > p0 && Math.abs(p1.train - 0.03) < 1e-9, 'Training: 200 Taler aus der Stadtkasse, 3 % mehr Kampfkraft', JSON.stringify([s.stadt, p0, p1.total]));
await p.evaluate(`(() => { window.__save().stadt = 10; ${B}.refresh(); })()`);
check(!(await enabled('bTrain')), 'Ohne Taler ist der Knopf grau');
check(has(await texts(), T.cheese, '35'), 'Brotzeit: Die beste Ware im Stadtlager wird angeboten (Käse, +35 %)', JSON.stringify((await texts()).filter((x) => x.includes('35'))));
await tap(await btn('bFeast')); await p.waitForTimeout(300);
s = await live();
const p2 = await K(`return k.power(city);`);
check(s.stock.kaese === 1 && s.stock.rohmilch === 9 && s.kampf.buff && s.kampf.buff.left === 10 && Math.abs(p2.buff - 0.35) < 1e-9 && !(await enabled('bFeast')), 'Drei Käse aus dem Stadtlager stärken die Wache für zehn Kämpfe', JSON.stringify([s.stock, s.kampf.buff]));
await shot('9brotzeit');

// ---------- 9. Tafeln ----------
await p.evaluate(`${B}.powerSheet()`); await p.waitForTimeout(350);
tx = await texts();
check(has(tx, T.where) && has(tx, T.guards(3)) && has(tx, T.next(120)), 'Tafel zur Kampfkraft: Wächter, Ausrüstung, Boni und die nächste Schwelle', JSON.stringify(tx.slice(-12)));
await shot('10kraft');
await closeSheet();
await tap(await pos(`${B}.children.list.filter(o => o.type === 'Container' && o.list[1] && o.list[1].text === '${T.gear}')[0]`)); await p.waitForTimeout(350);
check((await sheet()) > 0 && has(await texts(), T.next(120)), 'Tafel „Wächter und Ausrüstung“ geht per Tipp auf');
await shot('11wache');
await closeSheet();

// ---------- 10. Niederlage ----------
await K(`city.kampf.best = 80; city.kampf.stage = 81;`);
await p.evaluate(`${B}.showStage(); ${B}.refresh();`);
check(has(await texts(), T.strong), 'Stufe 81 ist für diese Wache zu stark');
const lost0 = await live();
await tap(await btn('bFight')); await idle();
s = await live();
check(s.kampf.best === 80 && s.kampf.stage === 81 && s.stadt === lost0.stadt && has(await texts(), T.retreat), 'Niederlage: Rückzug, nichts geht verloren', JSON.stringify([s.kampf.best, s.stadt]));
await shot('12rueckzug');

// ---------- 11. Sahne-Punkt bei Stufe 25 ----------
await K(`city.kampf.best = 24; city.kampf.stage = 25; for (const slot of k.SLOT_IDS) for (let i = 0; i < 3; i++) k.takeItem(city, slot, { p: 5000, q: 4, s: 1 });`);
await p.evaluate(`${B}.showStage(); ${B}.refresh();`);
const sahne0 = (await live()).sahne;
await tap(await btn('bFight')); await idle();
s = await live();
check(s.kampf.best === 25 && s.sahne === sahne0 + 1 && s.miles.includes('wache-25') && has(await texts(), T.sahne), 'Stufe 25 bringt einmalig einen Sahne-Punkt', JSON.stringify([s.sahne, s.miles]));
await K(`city.kampf.stage = 25;`);
await tap(await btn('bFight')); await idle();
check((await live()).sahne === sahne0 + 1, 'In der Wiederholung gibt es ihn nicht noch einmal');

// ---------- 11b. Tagesboss (0.43): einer je Tag, Tagestruhe als Belohnung, Erfolge der Wache ----------
const setClock = (iso) => p.evaluate((iso) => { window.__town.clock = () => new Date(iso); }, iso);
const dailyText = () => p.evaluate(`${B}.daily.text.text`);
const stageText = () => p.evaluate(`${B}.tStage.text`);
await setClock('2027-03-05T10:00:00');
await p.evaluate(`${B}.clearBanner(); ${B}.refresh();`);
s = await live();
check(!!s.kampf.daily && s.kampf.daily.day === '2027-03-05' && s.kampf.daily.stage === 25 && s.kampf.daily.done === false && (await dailyText()) === T.dailyWait, 'Ein neuer Tag: Der Tagesboss wartet, der Knopf auf der Bühne sagt es', JSON.stringify(s.kampf.daily));
await tap(await pos(`${B}.daily.box`)); await p.waitForTimeout(600);
tx = await texts();
check((await sheet()) > 0 && has(tx, T.daily) && has(tx, T.dailyGo) && has(tx.map((x) => x.toLowerCase()), T.dailyChest.toLowerCase()), 'Ein Tipp öffnet die Tafel zum Tagesboss: Name, Kraft und Belohnung', JSON.stringify(tx.slice(-6)));
await shot('12tagesboss');
const d0 = await live();
await tap(await pos(`${B}.sheetObjs.find(o => o.name === 'dailyGo')`)); await p.waitForTimeout(350);
check((await p.evaluate(`${B}.busy && ${B}.dailyOn`)) && (await stageText()).includes(T.daily) && (await sheet()) === 0, '„Herausfordern“: Der Tagesboss steht auf der Bühne', await stageText());
await p.waitForFunction(() => { const b = window.__game.scene.getScene('Battle'); return !b.busy && b.sheetObjs.length > 0; }, null, { timeout: 40000 }).catch(() => console.log('TAGESTRUHE NOT FOUND'));
await p.waitForTimeout(900);
s = await live();
tx = await texts();
check(s.kampf.daily.done === true && s.kampf.dailyWins === 1 && s.stadt > d0.stadt && has(tx, T.dailyChest) && s.kampf.chests[3] === 0 && s.kampf.opened === d0.kampf.opened + 1, 'Sieg: Taler für die Stadtkasse, und die Tagestruhe geht gleich auf', JSON.stringify([d0.stadt, s.stadt, s.kampf.chests]));
await shot('13tagestruhe');
await closeSheet();
check((await dailyText()) === T.dailyDone && !(await stageText()).includes(T.daily) && (await p.evaluate(`!${B}.busy && !${B}.dailyOn`)), 'Danach steht wieder die gewählte Stufe da, der Knopf sagt: besiegt', await stageText());
await tap(await pos(`${B}.daily.box`)); await p.waitForTimeout(400);
check((await sheet()) === 0 && (await p.evaluate(`!${B}.busy`)) && (await live()).kampf.fights === s.kampf.fights, 'Heute gibt es ihn kein zweites Mal');
const erf = await p.evaluate(`window.__save().erfolge`);
check(['wache1', 'wacheboss', 'wachelegende', 'wachebauten'].every((id) => erf.includes(id)) && !erf.includes('wache100') && !erf.includes('wachetag'), 'Erfolge der Wache sind gutgeschrieben: erster Sieg, Ratzenkönig, legendäres Stück, Wachviertel', erf.filter((id) => id.startsWith('wache')).join(','));
// Der nächste Tag bringt den nächsten. Ist er zu stark, kostet die Niederlage nichts, und er bleibt.
await setClock('2027-03-06T08:00:00');
await p.evaluate(`${B}.refresh();`);
const d1 = await live();
check(d1.kampf.daily.day === '2027-03-06' && d1.kampf.daily.done === false && d1.kampf.daily.who !== s.kampf.daily.who && (await dailyText()) === T.dailyWait, 'Am nächsten Tag wartet ein anderer Tagesboss', JSON.stringify(d1.kampf.daily));
// Die Brotzeit läuft noch: Nach dem Rückzug bleibt sie, und die Meldung sagt es (Idee 12 aus der Durchsicht nach 0.99.5).
await K(`city.kampf.daily.stage = 200; city.kampf.buff = { f: 0.35, left: 6 };`);
const buffText = () => p.evaluate(`${B}.tBuff.text`);
await p.evaluate(`${B}.refresh();`);
const buff0 = await buffText();
await tap(await pos(`${B}.daily.box`)); await p.waitForTimeout(600);
tx = await texts();
check(has(tx, T.strong), 'Die Tafel warnt, wenn er zu stark ist');
await tap(await pos(`${B}.sheetObjs.find(o => o.name === 'dailyGo')`)); await p.waitForTimeout(350);
// Sobald die Meldung steht, hält die Uhr der Szene an: Sonst ist sie auf langsamen Rechnern schon wieder weg, bevor sie geprüft ist.
const banner = () => p.waitForFunction(() => { const b = window.__game.scene.getScene('Battle'); if (!b.banner.length) return false; b.time.paused = true; return true; }, null, { timeout: 40000, polling: 50 }).then(() => true, () => false);
check(await banner(), 'Nach dem Kampf steht die Meldung „Rückzug!“ da');
tx = await texts();
check(has(tx, T.retreat) && has(tx, T.buffStays) && !has(tx, T.buffTip), 'Mit laufender Brotzeit: „Deine Brotzeit bleibt erhalten.“', JSON.stringify(tx.slice(-4)));
check((await live()).kampf.buff?.left === 6 && buff0.includes('6') && (await buffText()) === buff0, 'Die Anzeige „für noch 6 Kämpfe“ springt nicht', `${buff0} -> ${await buffText()}`);
check((await p.evaluate(`${B}.banner.filter(o => o.type === 'Text').every(t => t.scaleX > 0.8)`)), 'Die Meldung steht in lesbarer Schrift da');
check(!(await p.evaluate(`!!${B}.foeTag?.scene`)), 'Die Schrift „Neu im Gegner-Album“ liegt nicht über der Meldung');
await p.waitForTimeout(250);
await shot('14bossweg');
await p.evaluate(`${B}.time.paused = false;`);
await idle(40000);
// Ohne Brotzeit empfiehlt die Meldung wie bisher eine.
await K(`city.kampf.buff = null;`);
await p.evaluate(`${B}.clearBanner(); ${B}.refresh(); ${B}.startDaily();`);
await banner();
tx = await texts();
check(has(tx, T.buffTip) && !has(tx, T.buffStays), 'Ohne Brotzeit empfiehlt die Meldung eine', JSON.stringify(tx.slice(-4)));
await p.evaluate(`${B}.time.paused = false;`);
await p.waitForFunction(() => { const b = window.__game.scene.getScene('Battle'); return !b.busy; }, null, { timeout: 40000 }).catch(() => console.log('TAGESBOSS NOT FOUND'));
await p.waitForTimeout(300);
s = await live();
check(s.kampf.daily.done === false && s.kampf.dailyWins === 1 && s.stadt === d1.stadt && (await sheet()) === 0 && (await dailyText()) === T.dailyWait, 'Niederlage: nichts verloren, der Tagesboss wartet weiter', JSON.stringify(s.kampf.daily));

// ---------- 12. Speichern und zurück ----------
const saved = await p.evaluate(`JSON.parse(localStorage.getItem('${KEY}')).city.kampf`);
s = await live();
check(saved.best === s.kampf.best && saved.train === 1 && saved.fights === s.kampf.fights && saved.dailyWins === 1 && saved.daily.day === '2027-03-06', 'Der Stand der Wache liegt im Spielstand', JSON.stringify([saved.best, saved.fights]));
await tap({ x: fmt === 'port' ? 84 : 90, y: fmt === 'port' ? 46 : 36 }); await p.waitForTimeout(1500);
check((await active()).includes('Map'), '„Zurück“ führt auf die Karte', JSON.stringify(await active()));

console.log(errs.length ? `errors ${JSON.stringify(errs).slice(0, 600)}` : 'errors []');
console.log(fails.length || errs.length ? `${fails.length} FEHLER` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
