// Erfolge (seit 0.32): Tafel mit Reitern in beiden Formaten, Gutschrift für ältere Spielstände, fehlende Übersetzungen.
// Aufruf: node tests/erfolge.mjs <port|land> <de|en|es|ru>
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { bereit } from './_laden.mjs';
const [fmt = 'land', lang = 'de'] = process.argv.slice(2);
const vp = fmt === 'port' ? { width: 450, height: 800 } : { width: 1280, height: 720 };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: vp })).newPage();
const errs = [];
p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e)));
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.env.URL ?? 'file:///home/user/milchwerk/dist-single/index.html?titel');
const up = { s_milch: 1, s_drinks: 1, s_kuehl: 1, h_kasse: 1, h_molkerei: 1, h_strom: 1, h_korb: 1, h_pfand: 1, h_dispo: 1, h_leitung: 1 };
const shop = (stars, extra = {}) => ({ day: 20, stars, seen: 15, taler: 5000, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 9000, xp: 0, level: 0, newSorts: [], tillAt: Date.now() - 3 * 3600e3, friends: {}, wishSeen: true, ...extra });
// Ein Spielstand aus 0.30, weit gespielt, mit den alten Erfolgen und ohne Zähler.
const save = {
  ...shop(30, { upgrades: up, level: 9 }), v: 3, mode: 'markt', started: true, tutDone: true, lang, music: 0, sound: 0, know: 15, news: 15, stadt: 90000, sahne: 23, sahneSpent: 0, perks: {},
  miles: ['hof-sterne', 'hof-leitung', 'dorf-sterne', 'markt-sterne', 'markt-leitung', 'dorf-freunde'], erfolge: ['tag1', 'sterne3', 'umzug', 'filiale3'],
  shops: { hof: shop(30, { upgrades: up }), dorf: shop(30), bio: shop(12) },
  city: { built: { bauernhaus: 2, baum: 6, sitzbank: 5, schreinerei: 1, brunnen: 1 }, yard: { stapler: 1 }, lots: ['bauernhaus', 'bauernhaus', 'schreinerei', 'brunnen'] },
};
await p.evaluate((s) => localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)), save);
await p.reload(); await bereit(p, 1500);
const read = () => p.evaluate(`JSON.parse(localStorage.getItem('milchwerk-save-v2'))`);
let j = await read();
const want = ['tag1', 'sterne3', 'umzug', 'filiale3', 'freunde', 'hof30', 'markt15', 'sortierer', 'helfer', 'leitung', 'sahne10', 'bau1', 'bauhelfer', 'deko10', 'partner', 'wahrzeichen', 'rang1', 'sterne100', 'stufe4', 'sorten'];
const not = ['filiale7', 'alle30', 'leitung7', 'sahne50', 'partner7', 'rang3', 'werk', 'kassen10', 'kunden500', 'plaetze20', 'auto100', 'stadtwunsch1', 'stadtwunsch50', 'besuch10', 'fest1', 'fest5', 'tages7', 'stadtname', 'stadthelfer', 'projekte', 'stufe10', 'werk5', 'ruf25', 'chronik50', 'chronik100'];
console.log('erfolge', j.erfolge.length, j.erfolge.join(','));
const bad = [...want.filter((x) => !j.erfolge.includes(x)), ...not.filter((x) => j.erfolge.includes(x))];
console.log('missing', JSON.stringify(want.filter((x) => !j.erfolge.includes(x))), 'zu viel', JSON.stringify(not.filter((x) => j.erfolge.includes(x))));
if (bad.length) console.log('FEHLER Gutschrift', bad.join(','));
await p.screenshot({ path: `/tmp/t/e_${fmt}_${lang}_menu.png` });
// Einblendungen: zwei einzeln, dann die Sammeltafel.
await p.waitForTimeout(4400);
await p.screenshot({ path: `/tmp/t/e_${fmt}_${lang}_toast.png` });
await p.waitForTimeout(3500);
const S = `window.__game.scene.getScene('Menu')`;
const size = await p.evaluate(`({ w: window.__game.scale.width, h: window.__game.scale.height })`);
const cv = await p.evaluate(`(() => { const r = window.__game.canvas.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
const click = async (x, y) => { await p.mouse.click(cv.x + (x / size.w) * cv.w, cv.y + (y / size.h) * cv.h); await p.waitForTimeout(450); };
// Der Knopf "Erfolge" im Menü, dann alle sechs Reiter (seit 0.39 mit dem Stadtleben, seit 0.43 mit der Milchwache).
const pos = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.filter(o => o.type === 'Container' && o.list.some(t => t.type === 'Text' && /\\d+\\/75/.test(t.text))); return c.map(o => ({ x: o.x, y: o.y })); })()`);
console.log('knopf', JSON.stringify(pos));
await click(pos[0].x, pos[0].y);
for (let t = 0; t < 6; t++) {
  const tabs = await p.evaluate(`(() => { const s = ${S}; return s.children.list.filter(o => o.type === 'Container' && o.depth === 5002 && o.list.some(t => t.type === 'Text' && /\\d+\\/\\d+$/.test(t.text))).map(o => ({ x: o.x, y: o.y, t: o.list.find(q => q.type === 'Text').text })); })()`);
  if (t === 0) console.log('reiter', JSON.stringify(tabs.map((x) => x.t)));
  await click(tabs[t].x, tabs[t].y);
  // Kein Text darf über die Tafel hinausragen.
  const out = await p.evaluate(`(() => { const s = ${S}; const W = s.scale.width; return s.children.list.filter(o => o.type === 'Text' && o.depth >= 5000).filter(o => { const b = o.getBounds(); return b.left < 8 || b.right > W - 8 || b.bottom > s.scale.height - 8 || b.top < 8; }).map(o => o.text); })()`);
  console.log('tab', t, 'raus', JSON.stringify(out));
  if (out.length) console.log('FEHLER Text ragt hinaus');
  await p.screenshot({ path: `/tmp/t/e_${fmt}_${lang}_tab${t}.png` });
}
console.log('i18n missing', JSON.stringify(await p.evaluate(`[...window.__i18n.missing, ...window.__i18n.checkTable()]`)));
// Kasse abholen zählt mit.
j = await read();
console.log('zahl', JSON.stringify(j.zahl));
// Ein Tag im Dorfladen (nur quer): Was an einem Tag gelingt, vergibt der Spieltag.
if (fmt === 'land') {
  j = await read();
  const dorf = { ...j, ...j.shops.dorf, mode: 'dorf', stars: 12, seen: 6, shops: { ...j.shops, markt: { ...shop(30, { upgrades: up, level: 9 }) } }, zahl: { serie: 4, bedient: 490 } };
  delete dorf.shops.dorf;
  await p.evaluate((s) => localStorage.setItem('milchwerk-save-v2', JSON.stringify(s)), dorf);
  // Erst wenn das Titelbild läuft: Bis dahin malt das Spiel noch seine Bilder, und ein Laden, der dazwischen startet, zeigt welche, die gleich ersetzt werden.
  await p.reload(); await bereit(p, 1200);
  await p.evaluate(`window.__game.scene.getScene('Menu').scene.start('Game')`); await p.waitForTimeout(1200);
  const G = `window.__game.scene.getScene('Game')`;
  const btn = await p.evaluate(`(() => { const s = ${G}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; })()`);
  if (btn) await click(btn.x, btn.y);
  await p.waitForTimeout(1200);
  await p.evaluate(`(() => { const s = ${G}; Object.assign(s.stats, { served: 14, bonusSales: 14, bestCombo: 31, pfand: 10, homemadeSold: 5, inspect: 1, wishes: s.stats.wishTotal, missed: 0, soured: 0 }); s.orders = [null, null, null]; s.timeLeft = 0.2; })()`);
  await p.waitForTimeout(2500);
  j = await read();
  const day = ['kombo20', 'kombo30', 'ordnung', 'frisch', 'hausgemacht', 'pfand', 'kontrolle', 'wunsch', 'serie5', 'kunden500'];
  console.log('tag missing', JSON.stringify(day.filter((x) => !j.erfolge.includes(x))), 'zahl', JSON.stringify(j.zahl), 'sterne', j.stars);
  if (day.some((x) => !j.erfolge.includes(x))) console.log('FEHLER Tag');
  await p.screenshot({ path: `/tmp/t/e_${fmt}_${lang}_tag.png` });
}
console.log('errors', JSON.stringify(errs));
if (errs.length) console.log('FEHLER Konsole');
await b.close();
