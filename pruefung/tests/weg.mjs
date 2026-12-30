// Version 0.49: die Tafel „Während du weg warst“ (Kassen, Waren, Kisten, Wachdienst), der Knopf „Alles einsammeln“,
// der Wachdienst der Milchwache, die Statistik im Menü der Karte, die Zähler dafür nach einem Spieltag und die Vibration
// mit ihrer Einstellung. Dazu: Ein Stand von vor 0.49 zeigt beim ersten Start keine Tafel.
// node tests/weg.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Die Regeln des Wachdiensts prüft tests/kampf.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `W${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const M = `window.__game.scene.getScene('Map')`;
const HOUR = 3600000;
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), friends: {}, wishSeen: true, ...o });
// Seit 0.53 bekäme ein alter Stand ohne Geschichte einmal den Prolog angeboten. Darum geht es hier nicht: Er gilt als gesehen.
// Seit 0.54 gelten auch alle Jacki-Momente als gesehen: Sonst hielte eine Blase im Spieltag die Uhr an.
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'], notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, ...shop({}), ...o });
const sep = L === 'en' ? ',' : L === 'ru' ? '\u00a0' : '.';
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
const has = (list, ...parts) => list.some((x) => parts.every((q) => x.includes(q)));
const T = {
  title: { de: 'Willkommen zurück!', en: 'Welcome back!', es: '¡Hola de nuevo!', ru: 'С возвращением!' }[L],
  tills: { de: 'In den Kassen warten', en: 'coins are waiting in the tills', es: 'En las cajas esperan', ru: 'В кассах ждут' }[L],
  goods: { de: 'Waren hergestellt', en: 'goods produced', es: 'productos elaborados', ru: 'Произведено товаров' }[L],
  duty: { de: 'Wachdienst', en: 'Guard duty', es: 'Guardia', ru: 'Дозор' }[L],
  // Seit 0.63 (Wachdienst: eine Holztruhe alle 6 statt 4 Stunden) bringen achteinhalb Stunden nur noch eine Truhe.
  chests: { de: '1 Holztruhe', en: '1 wooden chest', es: '1 cofre de madera', ru: '1 деревянный сундук' }[L],
  task: { de: 'Eine neue Tagesaufgabe wartet', en: 'A new task of the day is waiting', es: 'Espera una nueva tarea del día', ru: 'Ждёт новое задание дня' }[L],
  boss: { de: 'Ein neuer Tagesboss wartet', en: 'A new boss of the day is waiting', es: 'Espera un nuevo jefe del día', ru: 'Ждёт новый босс дня' }[L],
  day: { de: 'über einen Tag', en: 'more than a day', es: 'más de un día', ru: 'больше суток' }[L],
  stats: { de: 'Statistik', en: 'Statistics', es: 'Estadísticas', ru: 'Статистика' }[L],
  days: { de: 'Gespielte Tage', en: 'Days played', es: 'Días jugados', ru: 'Сыграно дней' }[L],
  combo: { de: 'Längste Kombo', en: 'Longest combo', es: 'Combo más largo', ru: 'Самое длинное комбо' }[L],
  town: { de: 'Stadt', en: 'Town', es: 'Ciudad', ru: 'Город' }[L],
  guard: { de: 'Milchwache', en: 'Milk Guard', es: 'Guardia lechera', ru: 'Молочная стража' }[L],
  residents: { de: 'Einwohner', en: 'Residents', es: 'Habitantes', ru: 'Жители' }[L],
  dutyWins: { de: 'Siege im Wachdienst', en: 'Wins on guard duty', es: 'Victorias de guardia', ru: 'Победы в дозоре' }[L],
  since: { de: '0.49', en: '0.49', es: '0.49', ru: '0.49' }[L],
  vib: { de: 'Vibration', en: 'Vibration', es: 'Vibración', ru: 'Вибрация' }[L],
  much: { de: 'Viel', en: 'A lot', es: 'Mucha', ru: 'Много' }[L],
  little: { de: 'Wenig', en: 'A little', es: 'Poca', ru: 'Мало' }[L],
  off: { de: 'Aus', en: 'Off', es: 'No', ru: 'Выкл.' }[L],
};

// Eine Stadt mit Kuhweide und Wache, ein Hofladen mit Filialleitung, gespielt wird im Dorfladen.
// Zwölf besiegte Milchdiebe füllen ihr Blatt im Album: Der Lohn dafür ist schon abgeholt. Sonst liegt kurz nach dem Aufbau
// „Blatt voll!“ auf der Karte: Auf schnellen Rechnern sah der Lauf diese Tafel, auf langsamen noch nicht.
const town = (ago, o = {}, kampf = {}) => v3({
  stadt: 500, mode: 'dorf', lastAt: Date.now() - ago,
  sammeln: { blatt: ['gegner-dieb'] },
  shops: { hof: shop({ tillAt: Date.now() - ago }) }, miles: ['hof-sterne', 'dorf-sterne'],
  city: {
    goals: [true, true, false, false, false, false, false], rampAt: Date.now() - ago,
    built: { bauernhaus: 4, wachhaus: 1, kuhweide: 1 }, stock: { rohmilch: 3 }, made: { kuhweide: 0 },
    kampf: { best: 12, stage: 13, ...kampf },
  },
  ...o,
});

async function session(opts = {}) {
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL0);
  await p.waitForTimeout(600);
  const h = {
    p,
    shot: (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` }),
    page: (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o),
    tap: async (o) => { const q = await h.page(o); await p.mouse.click(q.x, q.y); },
    load: async (s) => {
      await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
      await p.goto('about:blank'); await p.goto(URL0);
      await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
    },
    mapReady: async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 30000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(400); },
    // Was von selbst kommt, legt die Karte 0,6 bis 0,8 Sekunden nach dem Aufbau hin. Gewartet wird auf derselben Uhr, sie geht bei Last nach.
    ruhig: async (ms = 2500) => {
      await p.evaluate(`(() => { window.__ruhig = false; ${M}.time.delayedCall(${ms}, () => { window.__ruhig = true; }); })()`);
      await p.waitForFunction(() => window.__ruhig, null, { timeout: 60000 }).catch(() => console.log('UHR NOT FOUND'));
    },
    cardId: () => p.evaluate(`${M}.card ? ${M}.card.id : null`),
    waitCard: async (id) => { await p.waitForFunction((id) => { const m = window.__game.scene.getScene('Map'); return !!m.card && m.card.id === id; }, id, { timeout: 8000 }).catch(() => console.log('TAFEL NOT FOUND', id)); await p.waitForTimeout(450); },
    texts: (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`),
    cardTexts: () => h.texts(`${M}.card && ${M}.card.parts`),
    hub: (kind, id) => p.evaluate(`${M}.hubBtns.find(b => b.kind === '${kind}' && b.id === '${id}') || null`),
    live: () => p.evaluate(`(() => { const s = window.__save(); return JSON.parse(JSON.stringify({ city: s.city, stadt: s.stadt, zahl: s.zahl, haptic: s.haptic, lastAt: s.lastAt })); })()`),
    // Alle Texte ab einer Tiefe (die Tafeln aus ui.ts liegen bei 5000).
    deep: (key, min) => p.evaluate(([key, min]) => window.__game.scene.getScene(key).children.list.filter(o => o.type === 'Text' && o.depth >= min).map(o => o.text), [key, min]),
    buttons: (key, minDepth = -1e9) => p.evaluate(([key, minDepth]) => {
      const out = [];
      const walk = (o, ox, oy, d) => {
        if (o.type !== 'Container') return;
        const depth = Math.max(d, o.depth || 0);
        const t = o.list.find(c => c.type === 'Text');
        if (o.input && o.input.enabled && t && depth >= minDepth) out.push({ text: t.text, x: ox + o.x, y: oy + o.y, w: o.width, h: o.height, k: +t.scaleX.toFixed(2), depth });
        o.list.forEach(c => walk(c, ox + o.x, oy + o.y, depth));
      };
      window.__game.scene.getScene(key).children.list.forEach(o => walk(o, 0, 0, 0));
      return out;
    }, [key, minDepth]),
    press: async (key, re, minDepth = -1e9) => {
      const bs = (await h.buttons(key, minDepth)).filter(x => (re instanceof RegExp ? re : new RegExp(re)).test(x.text)).sort((a, z) => z.depth - a.depth);
      if (!bs.length) { console.log('BUTTON NOT FOUND', String(re)); return false; }
      await h.tap(bs[0]); await p.waitForTimeout(350); return true;
    },
    missing: () => p.evaluate(() => [...window.__i18n.missing]),
  };
  return h;
}

const s = await session();
const { p } = s;
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));

console.log('== Drei Stunden weg ==');
await s.load(town(3 * HOUR));
await s.mapReady();
await s.waitCard('weg');
let texts = await s.cardTexts();
let st = await s.live();
await s.shot('1_weg');
check(await s.cardId() === 'weg' && texts.includes(T.title), 'Nach drei Stunden zeigt die Karte die Tafel „Während du weg warst“', JSON.stringify(texts));
check(has(texts, T.tills) && has(texts, T.goods) && has(texts, T.duty), 'Sie nennt Kassen, hergestellte Ware und den Wachdienst', JSON.stringify(texts));
check(!has(texts, T.task) && !has(texts, T.boss) || new Date(Date.now() - 3 * HOUR).getDate() !== new Date().getDate(), 'Am selben Tag kündigt sie keine neue Tagesaufgabe an');
const againT = await p.evaluate(`window.__kampf.againTaler(window.__city.src, 12)`);
// Seit 0.63 vier Siege je Stunde (vorher sechs).
check(st.city.kampf.dienst.wins === 12 && st.city.kampf.dienst.taler === 12 * againT && st.city.kampf.chests[0] === 0 && Math.abs(st.city.kampf.dienst.carry - 3) < 0.01, 'Wachdienst: 12 Siege in drei Stunden, die Stunden zählen für die nächste Truhe', JSON.stringify(st.city.kampf.dienst));
check(st.stadt === 500 + 12 * againT, 'Die Beute liegt in der Stadtkasse', `${st.stadt}`);
check(has(texts, T.duty, `+${num(12 * againT)}`), 'Die Tafel nennt die Beute der Wache');
const made = st.city.made.kuhweide;
check(made > 0 && has(texts, String(Math.floor(made)), T.goods), 'Die Kuhweide hat in der Zeit Rohmilch hergestellt, die Tafel nennt die Menge', `${made}`);
const tills = await p.evaluate(`(() => { let n = 0; for (const b of ${M}.card.parts[1].list) if (b.type === 'Text') { const m = b.text.replace(/[^0-9]/g, ''); if (b.text.includes(${JSON.stringify(T.tills)})) n = +m; } return n; })()`);
check(tills > 0, 'In der Kasse des Hofladens warten Taler', `${tills}`);
const fits = await p.evaluate(`(() => { const box = ${M}.card.parts[1]; const g = box.list[0]; const w = ${M}.scale.width; const hgt = ${M}.scale.height; return box.list.filter(o => o.type === 'Text').every(t => Math.abs(t.x) * 1 <= w / 2 && t.displayWidth <= w - 40) && box.y > 0 && box.y < hgt; })()`);
check(fits, 'Alle Zeilen passen in die Tafel');
const all = await s.hub('weg', 'alles');
check(!!all, 'Es gibt den Knopf „Alles einsammeln“');
if (all) { await s.tap(all); await p.waitForTimeout(900); }
st = await s.live();
check(await s.cardId() === null && st.stadt === 500 + 12 * againT + tills && Math.floor(st.city.made.kuhweide) === 0 && st.city.stock.rohmilch === 3 + Math.floor(made), 'Ein Tipp holt die Kasse ab und sammelt die Ware ein', JSON.stringify({ stadt: st.stadt, made: st.city.made, stock: st.city.stock }));
await s.shot('2_eingesammelt');
check(st.zahl.kassen === 1, 'Die abgeholte Kasse zählt mit');
check(typeof st.lastAt === 'number' && Date.now() - st.lastAt < 60000, 'Der Spielstand merkt sich, wann zuletzt gespeichert wurde');

console.log('== Gleich wieder da, alter Stand ==');
await p.goto('about:blank'); await p.goto(URL0);
await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
await s.mapReady(); await s.ruhig();
check(await s.cardId() === null, 'Wer gleich wieder da ist, sieht keine Tafel', JSON.stringify([await s.cardId(), await s.cardTexts()]));
const old = town(5 * HOUR); delete old.lastAt;
await s.load(old); await s.mapReady(); await s.ruhig();
st = await s.live();
check(await s.cardId() === null && st.city.kampf.dienst.wins === 0, 'Ein Stand von vor 0.49 zeigt beim ersten Start keine Tafel und rechnet keinen Wachdienst ab');

console.log('== Über einen Tag weg ==');
await s.load(town(30 * HOUR, {}, { dienst: { wins: 0, taler: 0, chests: 0, carry: 0.5 } }));
await s.mapReady(); await s.waitCard('weg');
texts = await s.cardTexts(); st = await s.live();
await s.shot('3_tag');
check(has(texts, T.day), 'Die Tafel sagt „über einen Tag“', JSON.stringify(texts));
check(st.city.kampf.dienst.wins === 32 && st.city.kampf.chests[0] === 1 && has(texts, T.duty, T.chests), 'Mehr als acht Stunden zählen nicht: 32 Siege und eine Holztruhe', JSON.stringify(st.city.kampf.dienst));
check(has(texts, T.task) && has(texts, T.boss), 'Ein neuer Tag: Tagesaufgabe und Tagesboss warten');
const ok = await s.hub('weg', 'ok');
if (ok) { await s.tap(ok); await p.waitForTimeout(400); }
check(await s.cardId() === null, '„Weiter“ schließt die Tafel');
await p.evaluate(`${M}.scene.restart({ quiet: true })`); await s.mapReady(); await p.waitForTimeout(1000);
check(await s.cardId() !== 'weg', 'Beim nächsten Aufbau der Karte kommt sie nicht noch einmal');
// Eine andere Tafel (ein volles Blatt im Album) darf kommen, sie ist nur im Weg.
for (let i = 0; i < 4; i++) { await p.waitForTimeout(500); if (await s.cardId()) await p.evaluate(`${M}.closeCard(false)`); }

console.log('== Im Hintergrund ==');
await p.evaluate(() => {
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
  const real = Date.now.bind(Date);
  Date.now = () => real() + 2 * 3600000;
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
});
await s.waitCard('weg');
texts = await s.cardTexts(); st = await s.live();
check(await s.cardId() === 'weg' && st.city.kampf.dienst.wins === 32 + 8, 'Lag das Spiel zwei Stunden im Hintergrund, zeigt die offene Karte die Tafel gleich', JSON.stringify(texts));
await p.evaluate(`${M}.closeCard(false)`);

console.log('== Statistik ==');
await s.load(town(60000, { zahl: { bedient: 1234, kassen: 7, tage: 12, sortiert: 345, kombo: 23, besterTag: 4567 } }, { fights: 40, wins: 31, dienst: { wins: 18, taler: 36, chests: 0, carry: 0 } }));
await s.mapReady(); await p.waitForTimeout(500);
await p.evaluate(`${M}.openMenu(false)`); await p.waitForTimeout(400);
const mb = await s.hub('menu', 'statistik');
check(!!mb, 'Im Menü der Karte gibt es den Knopf „Statistik“');
const menuBtns = (await s.buttons('Map')).filter(x => x.depth >= 200);
check(menuBtns.every(x => x.y + x.h / 2 <= VH && x.y - x.h / 2 >= 0) && menuBtns.length >= 6, 'Alle Knöpfe des Menüs liegen im Bild', JSON.stringify(menuBtns.map(x => [x.text, Math.round(x.y)])));
const over = menuBtns.some((a, i) => menuBtns.some((z, j) => j > i && Math.abs(a.x - z.x) < (a.w + z.w) / 2 - 2 && Math.abs(a.y - z.y) < (a.h + z.h) / 2 - 2));
check(!over, 'Kein Knopf des Menüs liegt über einem anderen');
await s.shot('4_menue');
if (mb) { await s.tap(mb); await p.waitForTimeout(500); }
let deep = await s.deep('Map', 5000);
await s.shot('5_statistik');
check(deep.includes(T.stats) && has(deep, T.days) && deep.includes('12') && has(deep, T.combo) && deep.includes('23') && deep.includes(num(1234)), 'Die Statistik zeigt die Zahlen der Läden', JSON.stringify(deep));
check(has(deep, '0.49'), 'Ein Hinweis sagt, was erst seit 0.49 mitzählt');
await s.press('Map', `^${T.town}$`, 5000);
deep = await s.deep('Map', 5000);
check(has(deep, T.residents) && deep.includes('80'), 'Reiter „Stadt“: Einwohner und mehr', JSON.stringify(deep));
await s.press('Map', `^${T.guard}$`, 5000);
deep = await s.deep('Map', 5000);
await s.shot('6_wache');
check(has(deep, T.dutyWins) && deep.includes('18') && deep.includes('31') && deep.includes('40'), 'Reiter „Milchwache“: Kämpfe, Siege und Siege im Wachdienst', JSON.stringify(deep));
const inside = await p.evaluate(() => { const m = window.__game.scene.getScene('Map'); return m.children.list.filter(o => o.type === 'Text' && o.depth >= 5000).every(t => { const r = t.getBounds(); return r.left >= 0 && r.right <= m.scale.width && r.top >= 0 && r.bottom <= m.scale.height; }); });
check(inside, 'Alle Texte der Statistik liegen im Bild');
await s.press('Map', { de: '^Fertig$', en: '^Done$', es: '^Listo$', ru: '^Готово$' }[L], 5000);
check((await s.deep('Map', 5000)).length === 0, '„Fertig“ schließt die Statistik');
await s.press('Map', { de: '^Einstellungen$', en: '^Settings$', es: '^Ajustes$', ru: '^Настройки$' }[L]);
deep = await s.deep('Map', 5000);
check(!deep.includes(T.vib), 'Ohne Touch-Bildschirm zeigen die Einstellungen keine Zeile zur Vibration');
await s.press('Map', { de: '^Fertig$', en: '^Done$', es: '^Listo$', ru: '^Готово$' }[L], 5000);

console.log('== Zähler nach einem Spieltag ==');
await p.evaluate(() => window.__game.scene.getScene('Map').scene.start('Game'));
for (let k = 0; k < 10; k++) {
  const stp = await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); if (!g || g.sys.settings.status !== 5) return null; const c = g.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : (g.running ? 'run' : null); });
  if (stp === 'run') break;
  if (stp) await s.tap(stp);
  await p.waitForTimeout(500);
}
await p.waitForFunction(() => window.__game.scene.getScene('Game').running === true, null, { timeout: 15000 }).catch(() => console.log('SCHICHT NOT FOUND'));
await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); g.stats.sorted = 9; g.stats.bestCombo = 31; g.stats.earned = 5000; g.stats.served = 3; g.endDay(); });
await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 15000 }).catch(() => console.log('LADEN NOT FOUND'));
st = await s.live();
check(st.zahl.tage === 13 && st.zahl.sortiert === 354 && st.zahl.kombo === 31 && st.zahl.besterTag >= 5000, 'Ein Spieltag zählt: Tage, einsortierte Ware, längste Kombo, bester Tag', JSON.stringify(st.zahl));
check((await s.missing()).length === 0, 'Kein Text ohne Übersetzung', JSON.stringify(await s.missing()));
await p.context().close();

console.log('== Vibration ==');
const m = await session({ hasTouch: true, isMobile: true });
await m.p.addInitScript(() => { window.__vib = []; navigator.vibrate = (x) => { window.__vib.push(x); return true; }; });
await m.load(town(60000));
await m.mapReady(); await m.p.waitForTimeout(500);
st = await m.live();
check(st.haptic === 1, 'Die Vibration steht anfangs auf „Wenig“');
await m.p.evaluate(`${M}.openMenu(false)`); await m.p.waitForTimeout(400);
const tapBtn = async (re, minDepth) => { const bs = (await m.buttons('Map', minDepth)).filter(x => new RegExp(re).test(x.text)).sort((a, z) => z.depth - a.depth); if (!bs.length) { console.log('BUTTON NOT FOUND', re); return; } const q = await m.page(bs[0]); await m.p.touchscreen.tap(q.x, q.y); await m.p.waitForTimeout(350); };
await m.p.evaluate(() => { window.__vib.length = 0; });
await tapBtn({ de: '^Einstellungen$', en: '^Settings$', es: '^Ajustes$', ru: '^Настройки$' }[L]);
let vib = await m.p.evaluate(() => window.__vib.slice());
check(vib.length === 0, 'Auf „Wenig“ vibriert ein Knopfdruck nicht', JSON.stringify(vib));
deep = await m.deep('Map', 5000);
await m.shot('7_vibration');
check(deep.includes(T.vib), 'Am Handy zeigen die Einstellungen die Zeile „Vibration“', JSON.stringify(deep));
const setBtns = (await m.buttons('Map', 5000));
check(setBtns.every(x => x.y + x.h / 2 <= VH && x.y - x.h / 2 >= 0), 'Alle Knöpfe der Einstellungen liegen im Bild');
await tapBtn(`^${T.much}$`, 5000);
st = await m.live(); vib = await m.p.evaluate(() => window.__vib.slice());
check(st.haptic === 2 && vib.length >= 1, '„Viel“ stellt um und lässt es gleich spüren', JSON.stringify(vib));
await m.p.evaluate(() => { window.__vib.length = 0; });
await tapBtn(`^${T.little}$`, 5000);
st = await m.live(); vib = await m.p.evaluate(() => window.__vib.slice());
check(st.haptic === 1 && vib.length >= 1, '„Wenig“ stellt um und lässt es spüren (davor vibrierte auf „Viel“ auch der Knopf)', JSON.stringify(vib));
await tapBtn(`^${T.off}$`, 5000);
await m.p.evaluate(() => { window.__vib.length = 0; });
st = await m.live();
await tapBtn(`^${T.little}$`, 5000); await tapBtn(`^${T.off}$`, 5000);
await m.p.evaluate(() => { window.__vib.length = 0; });
await m.press('Map', { de: '^Fertig$', en: '^Done$', es: '^Listo$', ru: '^Готово$' }[L], 5000);
vib = await m.p.evaluate(() => window.__vib.slice());
st = await m.live();
check(st.haptic === 0 && vib.length === 0, '„Aus“ schaltet die Vibration ab', JSON.stringify({ haptic: st.haptic, vib }));
// Die Einstellung gilt für alle Spielstände und übersteht ein Neuladen.
await m.p.goto('about:blank'); await m.p.goto(URL0);
await m.p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
await m.mapReady();
st = await m.live();
check(st.haptic === 0, 'Die Einstellung bleibt nach einem Neuladen');
await m.p.evaluate(() => { const s = window.__save(); s.haptic = 1; s.shops.hof.tillAt -= 3600000; window.__vib.length = 0; });
await m.p.evaluate(`${M}.collect('hof')`); await m.p.waitForTimeout(300);
vib = await m.p.evaluate(() => window.__vib.slice());
check(vib.length >= 1, 'Auf „Wenig“ vibriert es, wenn eine Kasse abgeholt wird', JSON.stringify(vib));
check((await m.missing()).length === 0, 'Kein Text ohne Übersetzung (Handy)', JSON.stringify(await m.missing()));

const tableBad = await m.p.evaluate(() => window.__i18n.checkTable());
check(tableBad.length === 0, 'Die Übersetzungstabellen sind vollständig', JSON.stringify(tableBad.slice(0, 5)));
console.log('errors', JSON.stringify(errs.slice(0, 5)));
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length || errs.length ? 1 : 0);
