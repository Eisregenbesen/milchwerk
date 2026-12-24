// Handy-Erinnerungen im Spiel (seit 0.67), mit nachgebautem Gerät: Die App-Hülle stellt sonst `window.__mwNotify` bereit
// (milchwerk-app/src/notify.ts), hier übernimmt das ein Ersatz, der jeden Aufruf mitschreibt.
// node tests/erinnerung.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Geprüft: ohne Gerät (Browser, Web-App, Artefakt) bleibt alles wie vorher; mit Gerät fragt Jacki einmal nach dem Hofladen,
// nicht beim ersten Blick auf die Karte; die Tafel in den Einstellungen (auch in der Pause) schaltet alles und jede Sorte,
// fragt nach der Erlaubnis, zeigt einen Hinweis bei „Nein“, schickt eine Probe; Weglegen plant, Zurückkommen räumt auf.
// Die Uhr der Seite steht auf Montag, 14.12.2026, 10 Uhr in Berlin. Die Regeln selbst prüft tests/erinnerung.ts.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `E${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const RKEY = 'milchwerk-erinnerung';
const M = `window.__game.scene.getScene('Map')`;
const T = {
  title: { de: 'Erinnerungen', en: 'Reminders', es: 'Recordatorios', ru: 'Напоминания' }[L],
  full: { de: 'Vollbild', en: 'Fullscreen', es: 'Pantalla completa', ru: 'Во весь экран' }[L],
  settings: { de: 'Einstellungen', en: 'Settings', es: 'Ajustes', ru: 'Настройки' }[L],
  ask: { de: 'Soll ich dir Bescheid sagen', en: 'Shall I let you know', es: '¿Te aviso', ru: 'Сказать тебе' }[L],
  yay: { de: 'Prima!', en: 'Great!', es: '¡Genial!', ru: 'Отлично!' }[L],
  nope: { de: 'Schade', en: 'Oh well', es: 'Vaya', ru: 'Жаль' }[L],
  denied: { de: 'Dein Handy erlaubt', en: 'Your phone does not allow', es: 'Tu móvil no permite', ru: 'Телефон сейчас не разрешает' }[L],
  probe: { de: 'Gleich kommt eine Probe', en: 'A test is on its way', es: 'Enseguida llega una prueba', ru: 'Сейчас придёт' }[L],
  hof: { de: 'Hofladen', en: 'Farm shop', es: 'Granja', ru: 'Ферма' }[L],
  book: { de: 'Notizbuch', en: 'Notebook', es: 'Cuaderno', ru: 'Блокнот' }[L],
};
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
// Prolog und Jacki-Momente gelten als gesehen, die Übergabe an die Stadt ist durch: Die Karte ist ruhig.
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'], notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, ...shop({}), ...o });
// Montag, 14.12.2026, 10 Uhr in Berlin.
const MON = Date.UTC(2026, 11, 14, 9);
const HOUR = 3600000;
// Gespielt wird im Dorfladen, der Hofladen hat eine Filialleitung (Kasse vor einer Stunde geleert), die Wache steht.
const town = (o = {}) => v3({
  stadt: 5000, mode: 'dorf', shops: { hof: shop({ tillAt: MON - HOUR }) }, miles: ['hof-sterne', 'dorf-sterne'], lastAt: MON - 60000,
  // Der Lohn für das volle Blatt „Alle Milchdiebe“ (seit dem Sammeln) ist schon da, sonst käme beim Laden erst seine Tafel.
  sammeln: { blatt: ['gegner-dieb'] },
  // Die Urkunde für das bisher Ausgegebene (seit 0.99.12) hat er schon gesehen, sonst läge sie über Jackis Frage.
  extra: { summe: 2e6, urkunde: 6 },
  city: {
    goals: [true, true, false, false, false, false, false], rampAt: MON,
    built: { bauernhaus: 4, wachhaus: 1, kuhweide: 1, baeckerei: 1 }, stock: { rohmilch: 6, brot: 6 }, made: { kuhweide: 0, baeckerei: 0 }, firstOrders: 3,
    kampf: { best: 12, stage: 13, seen: true, dailyWins: 2 },
    week: { id: '2026-12-14', days: [], claimed: 0 },
  },
  ...o,
});

/** Das nachgebaute Gerät. `answer`: was die Frage nach der Erlaubnis ergibt. */
function fakeDevice({ answer, perm }) {
  window.__fake = { perm, answer, calls: [], leave: [], back: [] };
  const f = window.__fake;
  window.__mwNotify = {
    status: async () => f.perm,
    ask: async () => { f.calls.push({ fn: 'ask' }); if (f.perm === 'fragen') f.perm = f.answer; return f.perm; },
    plan: async (list, channel) => { f.calls.push({ fn: 'plan', list, channel }); },
    test: async (note, channel) => { f.calls.push({ fn: 'test', note, channel }); },
    onLeave: (cb) => { f.leave.push(cb); },
    onBack: (cb) => { f.back.push(cb); },
  };
}

async function session(device) {
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin', locale: 'de-DE' });
  await ctx.addInitScript((at) => {
    const Real = Date;
    const off = at - Real.now();
    class Shifted extends Real {
      constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); }
      static now() { return Real.now() + off; }
    }
    window.Date = Shifted;
  }, MON);
  if (device) await ctx.addInitScript(fakeDevice, { answer: device.answer ?? 'an', perm: device.perm ?? 'fragen' });
  const p = await ctx.newPage();
  p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const h = {
    p,
    shot: (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` }),
    page: (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o),
    tap: async (o) => { const q = await h.page(o); await p.mouse.click(q.x, q.y); },
    load: async (s, extra = {}) => {
      await p.goto(URL0);
      await p.evaluate(([k, s, rk, extra]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; for (const [a, v] of Object.entries(extra)) localStorage.setItem(a, v); }, [KEY, s, RKEY, extra]);
      await p.goto('about:blank'); await p.goto(URL0);
      await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
    },
    mapReady: async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 30000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(500); },
    /** Die Karte noch einmal aufbauen, wie nach der Rückkehr aus einem Laden: ein ruhiger Moment. */
    again: async () => { await p.evaluate(`${M}.scene.restart()`); await p.waitForTimeout(300); await h.mapReady(); },
    bubbles: () => p.evaluate(() => window.__story.bubbles().map((x) => ({ text: x.text.text, pages: x.pages.length, b0: x.buttonAt(0), b1: x.buttonAt(1) }))),
    waitBubble: async (ms = 15000) => { const t0 = Date.now(); let bs = []; while (Date.now() - t0 < ms) { bs = await h.bubbles(); if (bs.length) break; await p.waitForTimeout(150); } return bs; },
    /** Knöpfe einer Szene ab einer Tiefe: Text, Name, Mitte, Deckkraft. */
    buttons: (key, minDepth = -1e9) => p.evaluate(([key, minDepth]) => {
      const out = [];
      const walk = (o, ox, oy, d) => {
        if (o.type !== 'Container') return;
        const depth = Math.max(d, o.depth || 0);
        const t = o.list.find(c => c.type === 'Text');
        if (o.input && o.input.enabled && o.visible && t && depth >= minDepth) out.push({ text: t.text, name: o.name, x: ox + o.x, y: oy + o.y, a: +o.alpha.toFixed(2), k: +t.scaleX.toFixed(2), depth });
        o.list.forEach(c => walk(c, ox + o.x, oy + o.y, depth));
      };
      window.__game.scene.getScene(key).children.list.forEach(o => walk(o, 0, 0, 0));
      return out;
    }, [key, minDepth]),
    /** Sichtbare Texte ab einer Tiefe, und welche davon nicht ins Bild passen. */
    texts: (key, minDepth) => p.evaluate(([key, minDepth]) => {
      const s = window.__game.scene.getScene(key);
      const W = s.scale.width, H = s.scale.height;
      const all = [], out = [];
      const walk = (o, d) => { const dd = Math.max(d, o.depth || 0); if (o.type === 'Text' && o.visible && o.text && dd >= minDepth) { all.push(o.text); const bb = o.getBounds(); if (bb.x < -1 || bb.right > W + 1 || bb.y < -1 || bb.bottom > H + 1) out.push(o.text.slice(0, 30)); } if (o.type === 'Container') o.list.forEach((c) => walk(c, dd)); };
      s.children.list.forEach((o) => walk(o, 0));
      return { all, out };
    }, [key, minDepth]),
    press: async (key, test, minDepth = -1e9) => {
      const bs = (await h.buttons(key, minDepth)).filter(test).sort((a, z) => z.depth - a.depth);
      if (!bs.length) { console.log('KNOPF NOT FOUND'); return false; }
      await h.tap(bs[0]); await p.waitForTimeout(350); return true;
    },
    store: () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), RKEY),
    fake: () => p.evaluate(() => JSON.parse(JSON.stringify({ perm: window.__fake.perm, calls: window.__fake.calls, leave: window.__fake.leave.length, back: window.__fake.back.length }))),
    openSettings: async () => {
      await p.evaluate(`${M}.openMenu ? ${M}.openMenu(false) : 0`); await p.waitForTimeout(400);
      const at = await p.evaluate(`(${M}.hubBtns || []).find(b => b.kind === 'menu' && b.id === 'settings') || null`);
      if (at) await h.tap(at);
      await p.waitForTimeout(500);
      return !!at;
    },
    missing: () => p.evaluate(() => [...window.__i18n.missing]),
    close: () => ctx.close(),
  };
  return h;
}

// ---------- 1. Ohne Gerät (Browser, Web-App, Artefakt): alles wie vorher ----------
console.log('== Ohne Gerät ==');
let s = await session(null);
let { p } = s;
await s.load(town());
await s.mapReady();
check(await p.evaluate(() => window.__erinnerung.remindDevice() === null), 'Kein Gerät: keine Erinnerungen');
check(await s.openSettings(), 'Einstellungen über das Menü der Karte');
let bs = await s.buttons('Map', 5000);
check(bs.some(x => x.text === T.full) && !bs.some(x => x.name === 'erinnerungen' || x.text === T.title), 'In den Einstellungen steht wie bisher „Vollbild“, kein Knopf für Erinnerungen', bs.map(x => x.text).join(' | '));
await s.shot('1_ohne_geraet');
await s.again(); await s.again();
await p.waitForTimeout(1500);
check(!(await s.bubbles()).some(x => x.text.includes(T.ask)), 'Jacki fragt im Browser nie nach Erinnerungen');
check(!(await s.store()), 'Nichts gespeichert');
await s.close();

// ---------- 2. Mit Gerät: Jacki fragt einmal, nicht beim ersten Blick auf die Karte ----------
console.log('== Mit Gerät: die Frage ==');
s = await session({ answer: 'an' }); p = s.p;
await s.load(town());
await s.mapReady();
let f = await s.fake();
check(f.leave === 1 && f.back === 1, 'Das Spiel hängt sich an Weglegen und Zurückkommen', f);
check(f.calls.length >= 1 && f.calls[0].fn === 'plan' && f.calls[0].list.length === 0, 'Beim Start räumt es auf: nichts geplant, solange gespielt wird', f.calls[0]);
await p.waitForTimeout(1600);
check(!(await s.bubbles()).some(x => x.text.includes(T.ask)), 'Beim ersten Blick auf die Karte fragt Jacki noch nicht');
// Ein Stand ohne geschafften Hofladen wird nie gefragt.
await s.load(v3({ miles: [], mode: 'hof', story: { ...STORY } }));
await p.waitForTimeout(1500);
await p.evaluate(() => { const g = window.__game; if (!g.scene.isActive('Map')) g.scene.getScene('Menu')?.scene.start('Map'); });
await p.waitForTimeout(1500);
if (await p.evaluate(() => window.__game.scene.isActive('Map'))) { await s.again(); await s.again(); }
await p.waitForTimeout(1500);
check(!(await s.bubbles()).some(x => x.text.includes(T.ask)) && !(await s.store())?.asked, 'Vor dem geschafften Hofladen fragt Jacki nicht');
await s.load(town());
await s.mapReady();
await s.again();
await p.waitForTimeout(1500);
check(!(await s.bubbles()).some(x => x.text.includes(T.ask)), 'In der ersten Dreiviertelminute nach dem Öffnen fragt Jacki nicht');
// Die Wartezeit nach dem Öffnen (45 Sekunden) wird für den Test abgekürzt.
await p.evaluate(() => { window.__erinnerung.remindAsk.after = 0; });
await s.again();
let bub = await s.waitBubble();
check(bub.length === 1 && bub[0].text.includes(T.ask) && bub[0].pages === 1 && !!bub[0].b0 && !!bub[0].b1, 'Beim nächsten ruhigen Moment fragt Jacki, auf einer Seite: Ja oder Nein', bub.map(x => [x.pages, x.text]));
const fits = await p.evaluate(() => { const out = []; for (const x of window.__story.bubbles()) { const W = x.scene.scale.width, H = x.scene.scale.height; const walk = (o) => { if (o.type === 'Text' && o.visible && o.text) { const r = o.getBounds(); if (r.x < -1 || r.right > W + 1 || r.y < -1 || r.bottom > H + 1) out.push(o.text.slice(0, 20)); } if (o.type === 'Container') o.list.forEach(walk); }; walk(x.container); } return out; });
check(fits.length === 0, 'Die Frage passt ins Bild', fits);
await s.shot('2_frage');
if (bub[0]?.b0) await s.tap(bub[0].b0);
await p.waitForTimeout(700);
f = await s.fake();
let st = await s.store();
check(f.calls.some(c => c.fn === 'ask') && st?.on === true && st?.asked === true, '„Ja, gern“: Erlaubnis erfragt, Erinnerungen an', { st, calls: f.calls.map(c => c.fn) });
bub = await s.waitBubble();
check(bub.length === 1 && bub[0].text.includes(T.yay) && bub[0].pages === 1, 'Jacki freut sich', bub.map(x => [x.pages, x.text]));
await s.shot('3_prima');
if (bub[0]?.b0) await s.tap(bub[0].b0);
await p.waitForTimeout(500);
check((await s.bubbles()).length === 0 && (await p.evaluate(`${M}.card ? ${M}.card.id : null`)) === null, 'Danach ist die Karte wieder frei');
await s.again(); await s.again();
await p.waitForTimeout(1500);
check(!(await s.bubbles()).some(x => x.text.includes(T.ask)), 'Gefragt wird nur einmal');

// ---------- 3. Die Tafel in den Einstellungen ----------
console.log('== Tafel ==');
check(await s.openSettings(), 'Einstellungen über das Menü der Karte');
bs = await s.buttons('Map', 5000);
check(bs.some(x => x.name === 'erinnerungen' && x.text === T.title) && !bs.some(x => x.text === T.full), 'In der App steht statt „Vollbild“ der Knopf „Erinnerungen“', bs.map(x => x.text).join(' | '));
await s.shot('4_einstellungen');
await s.press('Map', x => x.name === 'erinnerungen', 5000);
let pb = await s.buttons('Map', 5100);
let tx = await s.texts('Map', 5100);
const names = ['on', 'kasse', 'wache', 'boss', 'woche'];
check(names.every(n => pb.some(x => x.name === `erinnerung-${n}-an`) && pb.some(x => x.name === `erinnerung-${n}-aus`)) && pb.some(x => x.name === 'erinnerung-probe') && pb.some(x => x.name === 'erinnerung-fertig'),
  'Tafel: alles an/aus, vier Sorten, Ausprobieren, Fertig', pb.map(x => x.name).join(','));
check(tx.all.includes(T.title) && tx.out.length === 0, 'Alle Texte der Tafel liegen im Bild', tx.out);
check(pb.every(x => x.k >= 0.6), 'Die Schrift der Knöpfe bleibt lesbar', pb.filter(x => x.k < 0.6).map(x => `${x.text}:${x.k}`));
const rows = await p.evaluate(() => { const s = window.__game.scene.getScene('Map'); const out = []; const walk = (o) => { if (o.type === 'Text' && o.visible && o.depth >= 5100 && o.originX === 0) { const r = o.getBounds(); out.push({ t: o.text, r: Math.round(r.right) }); } }; s.children.list.forEach(walk); return out; });
const firstBtn = Math.min(...pb.filter(x => x.name.endsWith('-an')).map(x => x.x - 51));
check(rows.length >= 5 && rows.every(r => r.r <= firstBtn - 4), 'Namen der Zeilen stoßen nicht an die Knöpfe', rows);
await s.shot('5_tafel');
await s.press('Map', x => x.name === 'erinnerung-wache-aus', 5100);
st = await s.store();
check(st.kinds.wache === false && st.kinds.kasse && st.on, 'Sorte „Wache zurück“ einzeln aus', st.kinds);
await s.press('Map', x => x.name === 'erinnerung-probe', 5100);
await p.waitForTimeout(300);
f = await s.fake();
const probe = f.calls.find(c => c.fn === 'test');
const now = await p.evaluate(() => Date.now());
check(!!probe && probe.note.id === 199 && Math.abs(probe.note.at - now - 5000) < 3000 && probe.note.title && probe.channel?.name === T.title, '„Ausprobieren“ schickt gleich eine Probe', probe?.note);
tx = await s.texts('Map', 5100);
check(tx.all.some(t => t.startsWith(T.probe)), 'Die Tafel sagt, dass die Probe kommt');
await s.press('Map', x => x.name === 'erinnerung-on-aus', 5100);
st = await s.store();
pb = await s.buttons('Map', 5100);
check(st.on === false && pb.filter(x => /erinnerung-(kasse|wache|boss|woche)/.test(x.name)).every(x => x.a < 0.6), 'Alles aus: Die Sorten werden blass', pb.map(x => `${x.name}:${x.a}`));
await s.press('Map', x => x.name === 'erinnerung-kasse-aus', 5100);
check((await s.store()).kinds.kasse === true, 'Blasse Sorten lassen sich nicht schalten');
await s.press('Map', x => x.name === 'erinnerung-on-an', 5100);
await p.waitForTimeout(300);
st = await s.store();
check(st.on === true && st.kinds.wache === false, 'Wieder an: Die einzelne Wahl bleibt', st);
await s.press('Map', x => x.name === 'erinnerung-fertig', 5100);
bs = await s.buttons('Map', 5000);
check(!(await s.buttons('Map', 5100)).length && bs.some(x => x.name === 'erinnerungen'), '„Fertig“ führt zurück in die Einstellungen');

// ---------- 4. Weglegen und Zurückkommen ----------
console.log('== Weglegen ==');
const before = (await s.fake()).calls.length;
await p.evaluate(() => window.__fake.leave.forEach((cb) => cb()));
await p.waitForTimeout(300);
f = await s.fake();
let plan = f.calls.slice(before).find(c => c.fn === 'plan');
const lines = (plan?.list || []).map(n => `${new Date(n.at).toISOString()} ${n.title}: ${n.body}`);
console.log('Geplant:', JSON.stringify(lines));
const hourBerlin = (t) => (new Date(t).getUTCHours() + 1) % 24;
check(!!plan && plan.list.length >= 1 && plan.list.length <= 2, 'Beim Weglegen: ein bis zwei Erinnerungen geplant', lines);
check(plan?.list.every(n => n.at >= now + 2 * HOUR - 60000 && hourBerlin(n.at) >= 9 && hourBerlin(n.at) < 20), 'Frühestens nach 2 Stunden, nicht nachts');
check(new Set(plan?.list.map(n => new Date(n.at + HOUR).toISOString().slice(0, 10))).size === plan?.list.length, 'Höchstens eine am Tag');
const kasse = plan?.list.find(n => n.id === 101);
// Hofladen: Kasse vor einer Stunde geleert, sie fasst 4 Stunden: voll um 13 Uhr.
check(!!kasse && kasse.body.includes(T.hof) && hourBerlin(kasse.at) === 13, 'Die Kasse im Hofladen ist um 13 Uhr voll: Erinnerung mit Namen', kasse);
check(!plan?.list.some(n => n.id === 102), 'Die abgeschaltete Sorte „Wache“ kommt nicht');
check(plan?.list.every(n => !/[{}]/.test(n.title + n.body)) && plan?.channel?.name === T.title, 'Texte fertig, Kanal mit Namen');
st = await s.store();
check(st.planned.length === plan?.list.length, 'Gemerkt, was geplant ist', st.planned);
// Drei Tage später zurück: Was fällig war, ist gekommen, der Tag zählt als belegt.
const back = await p.evaluate((h) => { const later = Date.now() + 72 * h; window.__erinnerung.remindReturn(later); return later; }, HOUR);
st = await s.store();
f = await s.fake();
const last = f.calls[f.calls.length - 1];
check(st.planned.length === 0 && st.last >= '2026-12-14' && last.fn === 'plan' && last.list.length === 0, 'Zurück: Plan leer, letzter Tag mit Erinnerung gemerkt', { last: st.last, back });
// Ausgeschaltet plant das Weglegen nichts.
await p.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.on = false; localStorage.setItem(k, JSON.stringify(s)); }, RKEY);
await s.load(town(), { [RKEY]: JSON.stringify({ on: false, asked: true }) });
await s.mapReady();
await p.evaluate(() => window.__fake.leave.forEach((cb) => cb()));
await p.waitForTimeout(300);
f = await s.fake();
plan = f.calls.filter(c => c.fn === 'plan').pop();
check(plan && plan.list.length === 0, 'Ausgeschaltet: Weglegen plant nichts');

// ---------- 5. In der Pause eines Spieltags ----------
console.log('== Pause ==');
await p.evaluate(() => window.__game.scene.getScene('Map').scene.start('Game'));
for (let k = 0; k < 30; k++) {
  const state = await p.evaluate(() => { const g = window.__game.scene.getScene('Game'); if (!g || !g.scene.isActive()) return 'warten'; if (g.running) return 'läuft'; const c = g.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : 'warten'; });
  if (state === 'läuft') break;
  if (typeof state === 'object') await s.tap(state);
  await p.waitForTimeout(400);
}
await p.evaluate(() => window.__game.scene.getScene('Game').pause());
await p.waitForTimeout(600);
bs = await s.buttons('Game', 5000);
check(bs.some(x => x.name === 'erinnerungen') && bs.some(x => x.text === T.book) && !bs.some(x => x.text === T.full), 'Pause: „Erinnerungen“ neben dem Notizbuch', bs.map(x => x.text).join(' | '));
// Seit 0.65 stehen drei Knöpfe in der Reihe (Erinnerungen, Notizbuch, Rückmeldung), je 184 breit.
const row = bs.filter(x => x.name === 'erinnerungen' || x.name === 'rueckmeldung' || x.text === T.book).sort((a, b) => a.x - b.x);
check(row.length === 3 && row[0].name === 'erinnerungen' && row[1].text === T.book && row[2].name === 'rueckmeldung'
  && row.every(x => Math.abs(x.y - row[0].y) < 2) && row[1].x - row[0].x >= 184 && row[2].x - row[1].x >= 184,
  'Erinnerungen, Notizbuch, Rückmeldung nebeneinander, ohne sich zu überdecken', row);
await s.shot('6_pause');
await s.press('Game', x => x.name === 'erinnerungen', 5000);
tx = await s.texts('Game', 5100);
check(tx.all.includes(T.title) && tx.out.length === 0, 'Die Tafel geht auch in der Pause auf und passt ins Bild', tx.out);
await s.shot('7_pause_tafel');
await s.press('Game', x => x.name === 'erinnerung-fertig', 5100);
check((await s.buttons('Game', 5000)).some(x => x.name === 'erinnerungen'), 'Zurück in der Pause');
check((await s.missing()).length === 0, 'Keine fehlenden Übersetzungen', await s.missing());
check((await p.evaluate(() => window.__i18n.checkTable())).length === 0, 'Übersetzungstabellen vollständig');
await s.close();

// ---------- 6. Das Handy sagt Nein ----------
console.log('== Erlaubnis verweigert ==');
s = await session({ answer: 'aus' }); p = s.p;
await s.load(town(), { [RKEY]: '{kaputt' });
await s.mapReady();
await p.evaluate(() => { window.__erinnerung.remindAsk.after = 0; });
await s.again();
bub = await s.waitBubble();
check(bub.length === 1 && bub[0].text.includes(T.ask), 'Kaputter gespeicherter Stand: gilt als neu, Jacki fragt');
if (bub[0]?.b0) await s.tap(bub[0].b0);
await p.waitForTimeout(700);
st = await s.store();
bub = await s.waitBubble();
check(st.on === false && st.asked === true && bub.some(x => x.text.includes(T.nope) && x.pages === 1), '„Ja“, aber das Handy sagt Nein: bleibt aus, Jacki sagt, wo man es erlaubt', { st, bub: bub.map(x => x.text.slice(0, 30)) });
if (bub[0]?.b0) await s.tap(bub[0].b0);
await p.waitForTimeout(400);
await s.openSettings();
await s.press('Map', x => x.name === 'erinnerungen', 5000);
await p.waitForTimeout(300);
tx = await s.texts('Map', 5100);
check(tx.all.some(t => t.startsWith(T.denied)) && tx.out.length === 0, 'Die Tafel zeigt den Hinweis zur Erlaubnis', tx.out);
await s.press('Map', x => x.name === 'erinnerung-on-an', 5100);
await p.waitForTimeout(300);
check((await s.store()).on === false, 'Ohne Erlaubnis lässt es sich nicht einschalten');
await s.shot('8_verweigert');
// „Nein, danke“ bei der Frage: nie wieder gefragt, alles bleibt aus.
await s.load(town());
await s.mapReady();
await p.evaluate(() => { window.__erinnerung.remindAsk.after = 0; });
await s.again();
bub = await s.waitBubble();
if (bub[0]?.b1) await s.tap(bub[0].b1);
await p.waitForTimeout(500);
st = await s.store();
f = await s.fake();
check(st.asked === true && st.on === false && !f.calls.some(c => c.fn === 'ask'), '„Nein, danke“: keine Frage nach der Erlaubnis, bleibt aus', st);
await s.again();
await p.waitForTimeout(1500);
check(!(await s.bubbles()).length, 'Danach fragt Jacki nicht wieder');
check((await s.missing()).length === 0, 'Keine fehlenden Übersetzungen', await s.missing());
await s.close();

check(errs.length === 0, 'Keine Fehler auf der Seite', errs.slice(0, 3));
await b.close();
console.log(fails.length ? `${fails.length} FEHLER` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
