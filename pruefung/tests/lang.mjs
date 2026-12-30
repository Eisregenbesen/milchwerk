import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const L = process.argv[2];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file:///home/user/milchwerk/dist-single/index.html?titel');
const S = `window.__game.scene.getScene('Game')`;
const shot = (n) => p.screenshot({ path: `/tmp/t/L_${L}_${n}.png` });
// 1) Einstieg in der Sprache
await p.evaluate((L) => { localStorage.clear(); localStorage.setItem('milchwerk-save-v2', JSON.stringify({ lang: L, music: 0, sound: 0 })); Storage.prototype.setItem = () => {}; }, L);
await p.reload(); await bereit(p, 900); await shot('menu0');
await p.mouse.click(1280 - 110, 40); await p.waitForTimeout(400); await shot('settings');
// Seit 0.63 ist die Tafel im Hauptmenü höher (Zeile „Schwierigkeit“): „Fertig“ über seine Schrift suchen statt über eine feste Stelle.
const fertig = (fx, fy) => p.evaluate(([fx, fy]) => { const s = window.__game.scene.getScene('Menu'); const t = window.__sichern.tr('Fertig'); let best = null; const walk = (o, ox, oy) => { if (o.type === 'Container' && o.input && o.input.enabled && o.visible && o.list.some((x) => x.type === 'Text' && x.text === t) && (!best || (o.depth ?? 0) >= best.d)) best = { x: ox + o.x, y: oy + o.y, d: o.depth ?? 0 }; if (o.type === 'Container') o.list.forEach((c) => walk(c, ox + o.x, oy + o.y)); }; s.children.list.forEach((o) => walk(o, 0, 0)); return best ?? { x: fx, y: fy }; }, [fx, fy]);
const done = await fertig(640, 599);
await p.mouse.click(done.x, done.y); await p.waitForTimeout(300);
await p.mouse.click(640 - 215, 552); await p.waitForTimeout(1300); await shot('tut1');
const st = () => p.evaluate(`(() => { const s = ${S}; const sh = s.shelves[0]; return { tut: s.tut, items: s.items.map(i => ({ x: i.x, y: i.y })), slot0: s.slotPos(sh, 0) }; })()`);
// Auf langsamen Rechnern (GitHub) kommt die nächste Ware später als nach der festen Wartezeit: warten, bis eine da ist.
const ware = () => p.waitForFunction(`${S}.items && ${S}.items.length > 0`, null, { timeout: 15000 });
const drag = async (a, c) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(c.x, c.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(900); };
await ware(); let s = await st(); await drag(s.items[0], s.slot0); await shot('tut2');
await ware(); s = await st(); await drag(s.items[0], { x: s.slot0.x - 10, y: s.slot0.y }); await p.waitForTimeout(500); await shot('tut4');
await p.mouse.click(580 + 108, 66 + 75); await p.waitForTimeout(1400); await shot('tut5');
await ware(); s = await st(); await drag(s.items[0], { x: 77, y: 640 }); await shot('tut6');
// 2) Später Supermarkt-Tag
const base = { day: 14, taler: 900, upgrades: { regal: 1, produkt: 6, glocke: 2, band: 1 }, stock: { vollmilch: [3, 5, 7], kakao: [4, 6], joghurt: [5, 106], butter: [2, 4] }, mode: 'markt', started: true, eventDay: 14, eventId: 'strom', regular: null, streak: 2, sahne: 5, totalEarned: 4300, music: 0, sound: 0, branch: 2, erfolge: ['tag1', 'sterne3', 'umzug'], tutDone: true, lang: L, perks: { herz: 1 }, sahneSpent: 3 };
await p.evaluate((s) => localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)), base);
await p.reload(); await bereit(p, 900); await shot('menu');
await p.mouse.click(1280 - 300, 40); await p.waitForTimeout(400); await shot('erfolge');
// Seit 0.60 hat die Tafel „Erfolge“ zwei Knöpfe unten: „Fertig“ über seine Schrift suchen.
{ const f = await fertig(640, 646); await p.mouse.click(f.x, f.y); } await p.waitForTimeout(300);
await p.mouse.click(1280 - 700, 40); await p.waitForTimeout(600); await shot('sahne');
{ const f = await fertig(1280 - 130, 668); await p.mouse.click(f.x, f.y); } await p.waitForTimeout(600);
await p.mouse.click(640, 545); await p.waitForTimeout(900); await shot('start');
const btn = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return { x: c.x, y: c.y }; })()`);
await p.mouse.click(btn.x, btn.y); await p.waitForTimeout(13000); await shot('game');
await p.keyboard.press('Escape'); await p.waitForTimeout(400); await shot('pause');
await p.mouse.click(640, 360 + 287 - 48); await p.waitForTimeout(300);
await p.evaluate(`(() => { const s = ${S}; s.stats.inspect = 1; s.stats.pfand = 4; s.stats.made = 2; s.stats.homemadeSold = 1; s.timeLeft = 0.2; })()`);
await p.waitForTimeout(1500); await shot('shop');
// Tag 15 → Ende
await p.evaluate(`(() => { const j = JSON.parse(localStorage.getItem('milchwerk-save-v2')); j.day = 15; j.taler = 3000; localStorage.setItem('milchwerk-save-v2', JSON.stringify(j)); })()`);
await p.reload(); await bereit(p, 900);
await p.mouse.click(640, 545); await p.waitForTimeout(900);
const btn2 = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return { x: c.x, y: c.y }; })()`);
await p.mouse.click(btn2.x, btn2.y); await p.waitForTimeout(800);
await p.evaluate(`(() => { const s = ${S}; s.timeLeft = 0.2; })()`);
await p.waitForTimeout(1600); await shot('ending');
console.log(L, 'missing', await p.evaluate(`[...window.__i18n.missing]`), 'errors', errs);
// Kurze Namen und Texte der aufgeräumten Optik (`config/kurz.ts`, seit 0.99.53): Tabelle vollständig, jede Zeile kommt in der gewählten Sprache an.
const kurz = await p.evaluate((L) => {
  const S = window.__schrift, i = ['de', 'en', 'es', 'ru'].indexOf(L);
  const lose = Object.keys(S.WARE_KURZ).filter((id) => (S.wareKurz(id) ?? '') !== S.WARE_KURZ[id][i]);
  // „{0}:{1} h“ heißt auf Englisch und Spanisch genauso: Nur Texte mit einem Wort zählen.
  const deutsch = i ? S.kurzKeys().filter((k) => /\p{L}{2}/u.test(k) && S.kut(k) === k) : [];
  return { n: S.kurzKeys().length, tabelle: S.checkKurzTable(), lose, deutsch };
}, L);
console.log(kurz.n < 12 || kurz.tabelle.length || kurz.lose.length || kurz.deutsch.length ? 'FEHLER' : 'ok    ', 'Kurze Texte in dieser Sprache', JSON.stringify(kurz));
// Texte der Baukasse und der besonderen Schichten (`config/baukasseText.ts`, seit 0.99.54): Tabelle vollständig, keine Zeile bleibt deutsch.
const bau = await p.evaluate((L) => {
  const B = window.__baukasse;
  return { n: B.keys().length, tabelle: B.checkTable(), deutsch: L === 'de' ? [] : B.keys().filter((k) => B.bkt(k) === k) };
}, L);
console.log(bau.n < 30 || bau.tabelle.length || bau.deutsch.length ? 'FEHLER' : 'ok    ', 'Texte der Baukasse in dieser Sprache', JSON.stringify(bau));
await b.close();
