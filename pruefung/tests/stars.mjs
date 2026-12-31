// Sterne, Karte und mehrere Märkte (0.19).
// node tests/stars.mjs <port|land> <de|en|es|ru> <neu|leiter|fertig|karte|pleite|ende|alt|dorf|stadt|bio>
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de', what = 'neu'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `S${fmt[0]}_${L}_${what}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
const errs = [];
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html?titel');
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const tap = async (o) => { const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o); await p.mouse.click(q.x, q.y); };
const S = `window.__game.scene.getScene('Game')`;
const M = `window.__game.scene.getScene('Map')`;
const seed = (s) => laden(p, 'milchwerk-save-v2', { music: 0, sound: 0, lang: L, ...s });
const sv = () => p.evaluate(`JSON.parse(localStorage.getItem('milchwerk-save-v2'))`);
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key).filter(k => k !== 'Cursor').join(','));
// Klickt den Knopf mit passendem Text, auch wenn er in einem Container steckt.
const click = async (re, key) => {
  const pos = await p.evaluate(([re, key]) => {
    const g = window.__game; const r = new RegExp(re); let found = null;
    const scenes = key ? [g.scene.getScene(key)] : g.scene.getScenes(true);
    const walk = (o, ox, oy) => { if (o.type !== 'Container') return; if (o.input && o.input.enabled && o.list.some(c => c.type === 'Text' && r.test(c.text)) && (!found || o.depth >= found.d)) found = { x: ox + o.x, y: oy + o.y, d: o.depth }; o.list.forEach(c => walk(c, ox + o.x, oy + o.y)); };
    for (const sc of scenes) sc.children.list.forEach(o => walk(o, 0, 0));
    return found;
  }, [re, key]);
  if (!pos) { console.log('BUTTON NOT FOUND', re); return false; }
  await tap(pos); await p.waitForTimeout(450); return true;
};
// Blättert die Tafel vor dem Tag durch und merkt sich die Texte.
const begin = async (name) => {
  const pages = [];
  for (let k = 0; k < 6; k++) {
    const st = await p.evaluate(`(() => { const s = ${S}; const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); const t = s.children.list.filter(o => o.type === 'Text' && o.depth === 4002).map(o => o.text); return c ? { x: c.x, y: c.y, t } : null; })()`);
    if (!st) break;
    pages.push(st.t.join(' | ').replace(/\n/g, ' / '));
    if (name) await shot(`${name}_p${k}`);
    await tap(st); await p.waitForTimeout(350);
  }
  return pages;
};
// Beendet den Tag sofort. served/missed setzen die Sterne fest.
const finish = async (served = 6, missed = 0) => {
  await p.evaluate(`(() => { const s = ${S}; s.stats.served = ${served}; s.stats.missed = ${missed}; s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05; })()`);
  await p.waitForTimeout(1700);
};
// Die Stadtkarte ist mit der Software-Grafik im Test langsamer als auf einem Gerät: auf den Zustand warten statt auf die Uhr.
/** Seit 0.99.54 wird ein neuer Markt erst groß gefeiert. „Laden ansehen“ führt danach auf sein Blatt. */
const ansehen = async () => {
  await p.waitForFunction(() => { const s = window.__game.scene.getScene('Map'); const w = (o) => o.type === 'Container' && (o.list.some((c) => c.type === 'Text' && /Laden ansehen|See the shop|Ver la tienda|Смотреть магазин/.test(c.text)) || o.list.some(w)); return s.children.list.some(w); }, null, { timeout: 15000 }).catch(() => console.log('FEIER NOT FOUND'));
  await p.waitForTimeout(400); await click('Laden ansehen|See the shop|Ver la tienda|Смотреть магазин', 'Map'); await p.waitForTimeout(600);
};
const onMap = async () => { await p.waitForFunction(() => { const g = window.__game; return g.scene.isActive('Map') && g.scene.getScene('Map').sys.settings.status === 5; }, null, { timeout: 20000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(500); };
const inShop = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 20000 }).catch(() => console.log('LADEN NOT FOUND')); await p.waitForTimeout(600); };
const tapHit = async (kind, id) => {
  const pos = await p.evaluate(`${M}.probeStop('${id}')`); await p.waitForTimeout(250);
  if (!pos) { console.log('HIT NOT FOUND', kind, id); return false; }
  await tap(pos); await p.waitForTimeout(600); return true;
};
const sorters = Object.fromEntries(['milch', 'drinks', 'kuehl'].flatMap(g => [[`s_${g}`, 1], [`s_${g}_tempo`, 3], [`s_${g}_arm`, 1], [`s_${g}_mhd`, 3], [`s_${g}_puffer`, 2]]));
const alle = { ...sorters, h_kasse: 3, h_molkerei: 1, h_strom: 1, h_korb: 2, h_pfand: 1, h_dispo: 1 };
const shop = (o) => ({ day: 1, stars: 0, seen: 0, taler: 0, upgrades: {}, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, ...o });
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 1, news: 0, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, ...shop({}), ...o });
const T = { start: 'Spiel starten|Start game|Empezar a jugar|Начать игру', next: 'Nächster Tag|Next day|Día siguiente|Следующий день', map: 'Zur Karte|To the map|Al mapa|На карту', open: 'Eröffnen|Open for|Abrir por|Открыть', enter: 'Betreten|Enter|Entrar|Войти', collect: 'abholen|Collect|Recoger|Забрать', skip: 'Überspringen|Skip|Saltar|Пропустить', shift: '^(Schicht starten|Start shift|Empezar turno|Начать смену)$' };

if (what === 'neu') {
  await seed({}); await shot('menu');
  await click(T.start, 'Menu'); await p.waitForTimeout(1200); await shot('tut');
  // Einstieg überspringen
  // Seit 0.53 ist die Blase Jackis Baustein (jacki.ts): Er sagt, wo „Überspringen“ steht.
  const sk = await p.evaluate(() => window.__story.bubbles()[0].skipAt());
  await tap(sk); await p.waitForTimeout(500);
  console.log('tag 1:', await begin('d1'));
  await p.waitForTimeout(1500); await shot('game');
  await finish(6, 0); await shot('shop1');
  let s = await sv(); console.log('nach Tag 1: stars', s.stars, 'know', s.know, 'news', s.news, 'stadt', s.stadt, 'day', s.day);
  await click(T.next, 'Shop'); await p.waitForTimeout(900);
  console.log('tag 2:', await begin('d2'));
  await finish(6, 1); await shot('shop2');
  s = await sv(); console.log('nach Tag 2: stars', s.stars, 'know', s.know, 'news', s.news);
  await click('Menü|Menu|Menú|Меню', 'Shop'); await p.waitForTimeout(700); await shot('menu2');
}
if (what === 'leiter') {
  // Einen Tag nach dem anderen mit drei Sternen: Die Neuigkeiten kommen, auch zwei auf einmal.
  await seed(v3({ stars: 4, know: 3, news: 3, seen: 3, day: 3, taler: 300 }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  for (let d = 0; d < 10; d++) {
    const pages = await begin(d === 1 ? 'd' : '');
    await finish(6, d % 3 === 2 ? 1 : 0);
    const s = await sv();
    const notes = await p.evaluate(() => window.__game.scene.getScene('Shop').children.list.filter(o => o.type === 'Text' && /★/.test(o.text)).map(o => o.text).join(' # '));
    console.log(`Tag ${d}: Seiten ${pages.length}, stars ${s.stars}, know ${s.know} |`, notes, '|', pages.map(x => x.slice(0, 70)).join(' >> '));
    if (d === 4) await shot('shop');
    // Seit 0.55 ist der Hofladen schon mit 20 Sternen geschafft: Der Glückwunsch kommt mitten in der Leiter, danach geht es im Hofladen weiter.
    if (await p.evaluate(() => window.__game.scene.getScene('Shop').stats.done)) { await shot('geschafft'); await click('^(Im Laden bleiben|Stay in the shop|Quedarme en la tienda|Остаться в лавке)$', 'Shop'); }
    await click(T.next, 'Shop'); await p.waitForTimeout(800);
  }
}
if (what === 'fertig') {
  // Seit 0.55 ist der Hofladen mit 20 Sternen geschafft: Der letzte Tag beginnt bei 18.
  await seed(v3({ stars: 18, know: 14, news: 14, seen: 14, day: 15, taler: 4400, stadt: 2600, upgrades: { regal: 1, glocke: 2, ...alle }, level: 6, xp: 1900, totalEarned: 9000, erfolge: ['tag1'] }));
  await shot('menu');
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  console.log('seiten', await begin('d'));
  await p.waitForTimeout(6000); await shot('game');
  await finish(8, 0); await shot('done');
  let s = await sv(); console.log('stars', s.stars, 'miles', s.miles, 'sahne', s.sahne, 'stadt', s.stadt);
  await click('^(Im Laden bleiben|Stay in the shop|Quedarme en la tienda|Остаться в лавке)$', 'Shop'); await shot('shop');
  // Filialleitung einstellen
  await click('^(Helfer|Helpers|Ayudantes|Помощники)$', 'Shop'); await shot('helfer');
  await click('3600 (Taler|coins|monedas|тал)', 'Shop'); await p.waitForTimeout(300); await shot('leitung');
  s = await sv(); console.log('leitung', s.upgrades.h_leitung, 'miles', s.miles, 'sahne', s.sahne, 'tillAt', !!s.tillAt, 'rampe', JSON.stringify(s.city.ramp));
  await click(T.map, 'Shop'); await onMap(); console.log('active', await active()); await shot('map');
  // Seit 0.34 steht zwischen dem 30. Stern und dem nächsten Markt das Ziel des Viertels: Einwohner, zwei Gebäude, dann ein
  // Viertelfest. Danach liegt der Bauplan für den Dorfladen im Bauhof, und mit seinem Teil wird er auf der Karte eröffnet.
  const cardTexts = () => p.evaluate(`(() => { const s = ${M}; if (!s.card) return null; const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; s.card.parts.forEach(walk); return out; })()`);
  const goalOf = () => p.evaluate(`JSON.stringify(${M}.src.goal(0))`);
  console.log('wegweiser', await p.evaluate(`${M}.chipAt && ${M}.chipAt.text`), '| dorf', await p.evaluate(`${M}.src.market('dorf').state`), '| ziel', await goalOf());
  if ((await p.evaluate(`${M}.src.market('dorf').state`)) !== 'gesperrt') console.log('FEHLER Dorfladen ist vor dem Viertel-Ziel nicht gesperrt');
  await tapHit('stop', 'dorf'); await shot('card_dorf');
  console.log('karte dorf', JSON.stringify(await cardTexts()));
  await click('Ziel ansehen|View goal|Ver la meta|Смотреть цель', 'Map'); await p.waitForTimeout(400); await shot('ziel');
  console.log('blatt ziel', await p.evaluate(`${M}.card && ${M}.card.id`), JSON.stringify(await cardTexts()));
  await p.evaluate(`${M}.closeCard(false)`);
  // Drei Bauernhäuser, Kuhweide und Schreinerei, gebaut mit den Regeln des Spiels (die Teile kommen sonst aus dem Bauhof).
  console.log('gebaut', await p.evaluate(`(() => { const c = window.__city; const s = window.__save(); return ['bauernhaus', 'bauernhaus', 'bauernhaus', 'kuhweide', 'schreinerei'].map((id) => { const d = c.building(id); s.city.progress[id] = d.parts.map((q) => q.n); return c.build(c.src, d); }).join(); })()`));
  // Seit 0.35 gehört eine dritte Aufgabe dazu: drei Aufträge am Auftragsbrett. Die volle Kuhweide (24 Rohmilch) reicht
  // genau für die ersten drei Aufträge (6, 8 und 10 Rohmilch). Erfüllt werden genau diese drei: Was für einen erfüllten
  // Auftrag nachrückt, ist Zufall und bleibt hängen, sonst reicht die Rohmilch in jedem sechsten Lauf nicht.
  s = await sv(); console.log('vor den Aufträgen: ziele', JSON.stringify(s.city.goals), 'ware', JSON.stringify(JSON.parse(await goalOf()).ware));
  if (s.city.goals[0]) console.log('FEHLER Viertel-Ziel ohne die drei Aufträge erfüllt');
  console.log('auftraege', await p.evaluate(`(() => { const c = window.__city; const s = window.__save(); const got = c.collectMade(c.src, 'kuhweide'); c.fillOrders(c.src); const out = [got.n]; const first = s.city.orders.slice(0, 3); for (const o of first) { const i = s.city.orders.indexOf(o); out.push(i < 0 || !c.canFill(s.city, o) ? 'keiner' : (c.fillOrder(c.src, i) ? 'ok' : 'nein')); } out.push('ruf ' + s.city.ruf.level, 'zaehler ' + s.city.tally.orders); c.src.persist(); return out.join(); })()`));
  s = await sv(); console.log('ziele', JSON.stringify(s.city.goals), 'feste', JSON.stringify(s.city.feste), 'plaene', JSON.stringify(s.city.plans), 'stadt', s.stadt);
  if (!s.city.goals[0] || s.city.feste.join() !== '0' || !s.city.plans.includes('markt_dorf')) console.log('FEHLER Viertel-Ziel im Hofviertel nicht erfüllt');
  // Zurück auf der Karte feiert das Viertel.
  await p.evaluate(`${M}.scene.restart()`); await onMap();
  await p.waitForFunction(() => !!window.__game.scene.getScene('Map').festGo, null, { timeout: 10000 }).catch(() => console.log('FEST NOT FOUND'));
  await p.waitForTimeout(700); await shot('fest');
  console.log('fest', JSON.stringify(await p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${M}.festBox || []).forEach(walk); return out; })()`)));
  await tap(await p.evaluate(`${M}.festGo`)); await p.waitForTimeout(900); await shot('baustelle');
  s = await sv(); console.log('nach dem fest: feste', JSON.stringify(s.city.feste), 'blatt', await p.evaluate(`${M}.card && ${M}.card.id`), '| dorf', await p.evaluate(`${M}.src.market('dorf').state`), JSON.stringify(await cardTexts()));
  if (s.city.feste.length || (await p.evaluate(`${M}.card && ${M}.card.id`)) !== 'dorf') console.log('FEHLER Nach dem Fest zeigt die Karte nicht die Baustelle');
  // Ohne das Teil am Bauplan lässt sich nicht eröffnen: Der Knopf führt in den Bauhof.
  if (await p.evaluate(`${M}.src.open('dorf')`)) console.log('FEHLER Dorfladen ohne Teile eröffnet');
  await p.evaluate(`(() => { const c = window.__city; const s = window.__save(); s.city.progress.markt_dorf = c.projectOf('dorf').parts.map((q) => q.n); s.stadt = Math.max(s.stadt, 2600); ${M}.openCard('dorf', false); })()`); await p.waitForTimeout(400); await shot('bereit');
  console.log('alles da', JSON.stringify(await cardTexts()));
  await click(T.open, 'Map'); await p.waitForTimeout(300); await onMap(); await ansehen(); await shot('opened');
  s = await sv(); console.log('offen', Object.keys(s.shops), 'stadt', s.stadt, 'rang', await p.evaluate(`window.__city.cityRank(window.__save().city)`));
  if (!s.shops.dorf && s.mode !== 'dorf') console.log('FEHLER Dorfladen nicht eröffnet');
  await click(T.enter, 'Map'); await inShop(); console.log('active', await active()); await shot('besuch');
  // Seit 0.23 kommt man über die Karte zuerst in den Laden: ausbauen, zurück zur Karte oder die Schicht starten.
  console.log('besuch:', await p.evaluate(() => window.__game.scene.getScene('Shop').stats.visit));
  await click(T.shift, 'Shop'); await p.waitForTimeout(900); console.log('active', await active());
  s = await sv(); console.log('mode', s.mode, 'shops', Object.keys(s.shops), 'hof stars', s.shops.hof && s.shops.hof.stars, 'taler', s.taler);
  console.log('seiten dorf', await begin('dorf'));
  await p.waitForTimeout(5000); await shot('dorf_game');
  await finish(5, 0); await shot('dorf_shop');
  await click('^(Sortierer|Sorters|Clasificadores|Сортировщики)$', 'Shop'); await shot('dorf_sort');
  await click('Menü|Menu|Menú|Меню', 'Shop'); await p.waitForTimeout(700); await shot('menu2');
}
if (what === 'karte') {
  const now = Date.now();
  await seed(v3({ mode: 'markt', stars: 9, know: 15, news: 15, seen: 5, day: 6, taler: 700, stadt: 2300, miles: ['hof-sterne', 'hof-leitung', 'dorf-sterne'], sahne: 15,
    shops: { hof: shop({ stars: 41, seen: 15, day: 20, upgrades: { ...alle, h_leitung: 1 }, tillAt: now - 5 * 3600000 }), dorf: shop({ stars: 31, seen: 15, day: 16, upgrades: { s_milch: 1, h_kasse: 1 } }) } }));
  await shot('menu');
  await click(T.map, 'Menu'); await onMap(); await shot('map');
  await p.evaluate(`${M}.setView(${M}.view.x, ${M}.view.y, ${M}.zMin)`); await p.waitForTimeout(300); await shot('map_ganz');
  for (const id of ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof']) { await tapHit('stop', id); await shot('card_' + id); await p.evaluate(`${M}.closeCard()`); await p.waitForTimeout(150); }
  const before = (await sv()).stadt;
  await tapHit('stop', 'hof'); await click(T.collect, 'Map'); await p.waitForTimeout(2300);
  const s = await sv(); console.log('stadt', before, '->', s.stadt, 'tillAt neu', s.shops.hof.tillAt > now - 1000);
  await shot('collected');
  await click(T.enter, 'Map'); await inShop(); await shot('besuch');
  // Im Laden: einmal zurück zur Karte, dann wieder hinein und die Schicht starten.
  await click('^(Zur Karte|To the map|Al mapa|На карту)$', 'Shop'); await onMap(); console.log('zurück auf', await active());
  await tapHit('stop', 'hof'); await click('Weiterspielen|Keep playing|Seguir jugando|Играть дальше', 'Map'); await inShop(); console.log('wieder im', await active());
  await click(T.shift, 'Shop'); await p.waitForTimeout(900);
  const s2 = await sv(); console.log('active', await active(), 'mode', s2.mode, 'shops', Object.keys(s2.shops), 'markt stars', s2.shops.markt && s2.shops.markt.stars);
  console.log('seiten hof', await begin('hof'));
}
if (what === 'pleite') {
  await seed(v3({ mode: 'markt', stars: 12, know: 15, news: 15, seen: 7, day: 8, taler: 20, stadt: +(process.env.STADT || 3000), miles: ['hof-sterne', 'dorf-sterne'], shops: { hof: shop({ stars: 30 }), dorf: shop({ stars: 30 }) } }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  console.log('seiten', await begin('d'));
  await p.waitForTimeout(1500); await shot('game');
  await finish(1, 0); await shot('pleite');
  let s = await sv(); console.log('taler', s.taler, 'stadt', s.stadt, 'stars', s.stars);
  if (await click('Stadtkasse gleicht|Town funds cover|caja de la ciudad lo|Городская касса покроет', 'Shop')) { s = await sv(); console.log('gerettet: taler', s.taler, 'stadt', s.stadt); await shot('gerettet'); }
  // Neu aufbauen fragt seit der Durchsicht nach 0.91 immer erst nach.
  else { await click('neu aufbauen|Rebuild|Reconstruir|Отстроить', 'Shop'); await click('Sicher|Sure|Seguro|Точно|уверен', 'Shop'); await p.waitForTimeout(700); s = await sv(); console.log('neu: taler', s.taler, 'stars', s.stars, 'mode', s.mode, await active()); await shot('neu'); }
}
if (what === 'ende') {
  // Supermarkt, Biomarkt, Großmarkt und Feinkost sind nicht mehr die letzten Märkte: Das Ende kommt erst im Bahnhofsmarkt.
  await seed(v3({ mode: 'markt', stars: 28, know: 15, news: 15, seen: 14, day: 15, taler: 4000, stadt: 800, miles: ['hof-sterne', 'dorf-sterne'], upgrades: { regal: 1, ...alle }, level: 6, xp: 1900, shops: { hof: shop({ stars: 30 }), dorf: shop({ stars: 30 }) } }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  await begin('');
  await finish(8, 0); await shot('markt_fertig');
  const sm = await sv(); console.log('supermarkt: stars', sm.stars, 'won', sm.won, 'miles', sm.miles);
  await seed(v3({ mode: 'bio', stars: 28, know: 15, news: 15, seen: 14, day: 15, taler: 9000, stadt: 800, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], upgrades: { regal: 1, ...alle }, level: 6, xp: 1900, shops: { hof: shop({ stars: 30 }), dorf: shop({ stars: 30 }), markt: shop({ stars: 30 }) } }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  await begin('');
  await finish(8, 0); await shot('bio_fertig');
  const sb = await sv(); console.log('biomarkt: stars', sb.stars, 'won', sb.won, 'miles', sb.miles);
  await seed(v3({ mode: 'gross', stars: 28, know: 15, news: 15, seen: 14, day: 15, taler: 30000, stadt: 800, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne'], upgrades: { regal: 1, ...alle }, level: 6, xp: 1900, shops: { hof: shop({ stars: 30 }), dorf: shop({ stars: 30 }), markt: shop({ stars: 30 }), bio: shop({ stars: 30 }) } }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  await begin('');
  await finish(8, 0); await shot('gross_fertig');
  const sg = await sv(); console.log('großmarkt: stars', sg.stars, 'won', sg.won, 'miles', sg.miles);
  await seed(v3({ mode: 'feinkost', stars: 28, know: 15, news: 15, seen: 14, day: 15, taler: 60000, stadt: 800, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne', 'gross-sterne'], upgrades: { regal: 1, ...alle }, level: 6, xp: 1900, shops: { hof: shop({ stars: 30 }), dorf: shop({ stars: 30 }), markt: shop({ stars: 30 }), bio: shop({ stars: 30 }), gross: shop({ stars: 30 }) } }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  await begin('');
  await finish(8, 0); await shot('fein_fertig');
  const sf = await sv(); console.log('feinkost: stars', sf.stars, 'won', sf.won, 'miles', sf.miles);
  // Seit 0.27 ist der Bahnhofsmarkt der letzte Markt: Erst dort kommt das Ende.
  await seed(v3({ mode: 'bahnhof', stars: 28, know: 15, news: 15, seen: 14, day: 15, taler: 150000, stadt: 800, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne', 'bio-sterne', 'gross-sterne', 'feinkost-sterne'], upgrades: { regal: 1, ...alle }, level: 6, xp: 1900, shops: { hof: shop({ stars: 30 }), dorf: shop({ stars: 30 }), markt: shop({ stars: 30 }), bio: shop({ stars: 30 }), gross: shop({ stars: 30 }), feinkost: shop({ stars: 30 }) } }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  await begin('d');
  await p.waitForTimeout(8000); await shot('game');
  await finish(8, 0); await shot('ende');
  const s = await sv(); console.log('stars', s.stars, 'won', s.won, 'miles', s.miles, 'erfolge', s.erfolge);
}
if (what === 'dorf') {
  // Dorfladen: Stammkundschaft mit Wünschen. Tag 1 bringt Erna (Ordnung) und Mia (Menge), Tag 3 Jan (eilig) und Hanne (frisch).
  const hof = shop({ day: 16, stars: 30, seen: 15 });
  const dorf = (o) => v3({ mode: 'dorf', shops: { hof }, miles: ['hof-sterne'], know: 15, news: 15, level: 3, xp: 700, ...o });
  const g = (code) => p.evaluate(`(() => { const s = ${S}; ${code} })()`);
  const wishes = () => g(`return s.wishes.map(w => w.who + ':' + w.p.id + '×' + w.n + ':' + w.state).join(' ');`);
  const orders = () => g(`return s.orders.filter(o => o).map(o => o.kind + (o.who ? ':' + o.who + ':' + o.wish : '') + (o.ready ? ':bereit' : '')).join(' ');`);
  // Holt den nächsten angekündigten Wunsch sofort in den Laden und räumt alles Gelieferte ein.
  const call = async (i) => { await g(`s.orders.forEach(o => { if (o && o.kind !== 'wunsch') s.closeOrder(o, 0); }); s.orderIn = 99; s.wishes[${i}].at = 0;`); await p.waitForTimeout(500); };
  const stock = async () => {
    for (let k = 0; k < 2; k++) {
      await g(`s.deliver();`); await p.waitForTimeout(1600);
      await g(`[...s.items].filter(i => !i.sour && i.st === 'pile' && s.room(i.product) > 0).forEach(i => s.autoPlace(i));`); await p.waitForTimeout(500);
    }
  };
  const serve = async (who) => {
    const pos = await g(`const o = s.orders.find(o => o && o.who === '${who}'); return o ? { x: o.box.x, y: o.box.y, ready: o.ready } : null;`);
    if (!pos) { console.log('KEINE KARTE', who); return; }
    await tap(pos); await p.waitForTimeout(500);
  };

  await seed(dorf({ stars: 0, seen: 0, day: 1 }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  console.log('tafel tag 1', await begin('d1'));
  console.log('wünsche', await wishes());
  await p.waitForTimeout(700); await shot('zettel');
  // Erna wünscht Ordnung: Mit einem unordentlichen Fach ist die Karte nicht bereit.
  await call(0); await stock();
  await g(`const o = s.orders.find(o => o && o.who === 'erna'); const sh = s.stockOf(o.needs[0].product); if (sh.items.length > 1) { sh.items[0].life = 9; sh.items[sh.items.length - 1].life = 2; sh.items.forEach(i => i.drawBadge()); s.relayout(sh); }`);
  await p.waitForTimeout(400); console.log('unordentlich:', await orders());
  await serve('erna'); await shot('erna_unordentlich');
  await g(`const o = s.orders.find(o => o && o.who === 'erna'); const sh = s.stockOf(o.needs[0].product); sh.items.sort((a, b) => a.life - b.life); s.relayout(sh);`);
  await p.waitForTimeout(400); console.log('geordnet:', await orders()); await shot('erna_bereit');
  await serve('erna'); await p.waitForTimeout(300); await shot('erna_erfuellt');
  console.log('nach Erna:', await wishes(), JSON.stringify((await p.evaluate(() => window.__save().friends))), 'stats', await g(`return s.stats.wishes + '/' + s.stats.wishTotal;`));
  // Mia kommt, dann wird das Gerät gedreht: Karte, Merkzettel und Plan bleiben.
  await call(1); await p.waitForTimeout(300);
  await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1500);
  console.log('gedreht:', await orders(), '|', await wishes(), 'size', await p.evaluate(() => [window.__game.scale.width, window.__game.scale.height]));
  await shot('gedreht');
  await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1500);
  // Mia wird verpasst: Treue sinkt nicht unter 0, ein Ruf-Herz ist weg.
  await g(`const o = s.orders.find(o => o && o.who === 'mia'); o.patience = 0.05;`); await p.waitForTimeout(600);
  console.log('nach Mia:', await wishes(), JSON.stringify((await p.evaluate(() => window.__save().friends))), 'herzen', await g(`return s.hearts;`));
  await finish(5, 1); await shot('bon');
  let sd = await sv(); console.log('tag 1 gespeichert: friends', JSON.stringify(sd.friends), 'stars', sd.stars, 'day', sd.day, 'vorgestellt', sd.wishSeen);

  // Tag 3 mit hoher Treue: Jan (eilig) und Hanne (frisch). Hanne steht bei 4, alle anderen bei 5.
  await seed(dorf({ stars: 6, seen: 4, day: 3, friends: { hanne: 4, erna: 5, mia: 5, jan: 5 }, taler: 200 }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  // Dieser Stand kennt den Dorfladen schon aus 0.19: Die Stammkundschaft stellt sich trotzdem einmal vor.
  const t3 = await begin('d3');
  console.log('tafel tag 3', t3, 'seiten', t3.length, 'vorgestellt', await p.evaluate(() => window.__save().wishSeen));
  console.log('wünsche', await wishes());
  await call(0); await stock(); await p.waitForTimeout(300); await shot('jan');
  console.log('jan:', await orders()); await serve('jan');
  await g(`s.hearts = 1; s.refreshHearts();`);
  await call(1); await stock(); await p.waitForTimeout(300); await shot('hanne');
  console.log('hanne:', await orders(), 'haltbar', await g(`const o = s.orders.find(o => o && o.who === 'hanne'); return o ? s.stockOf(o.needs[0].product).items.map(i => i.life).join(',') : '';`));
  console.log('  lage:', await g(`const o = s.orders.find(o => o && o.who === 'hanne'); const pr = o.needs[0].product; return 'room ' + s.room(pr) + ' zone ' + s.items.filter(i => i.product === pr).map(i => i.life + i.st + (i.sour ? 's' : '')).join(',') + ' ev ' + (s.event ? s.event.id : '') + ' alle ' + s.items.length + ' triple ' + s.tripleNext;`));
  await serve('hanne'); await p.waitForTimeout(400); await shot('hanne_erfuellt');
  const m = await p.evaluate(() => { const s = window.__save(); return { friends: s.friends, miles: s.miles, sahne: s.sahne }; });
  console.log('nach Hanne:', JSON.stringify(m), 'herzen', await g(`return s.hearts;`), 'stats', await g(`return s.stats.wishes + '/' + s.stats.wishTotal;`));
  await finish(6, 0); await shot('bon3');
  sd = await sv(); console.log('tag 3 gespeichert: friends', JSON.stringify(sd.friends), 'miles', sd.miles, 'sahne', sd.sahne);

  // Tag abbrechen: Die Treue vom Morgen gilt wieder.
  await seed(dorf({ stars: 0, seen: 1, day: 1, friends: { erna: 2 } }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  await begin('');
  await call(0); await stock(); await serve('erna');
  const mid = await p.evaluate(() => window.__save().friends.erna);
  await g(`s.pause();`); await p.waitForTimeout(500);
  await click('Tag abbrechen|Abandon day|Abandonar el día|Прервать день');
  await click('Ja, abbrechen|Yes, abandon|Sí, abandonar|Да, прервать'); await p.waitForTimeout(700);
  console.log('abbruch: erna im Tag', mid, 'danach', await p.evaluate(() => window.__save().friends.erna), await active());

  // Im Hofladen gibt es keine Stammkundschaft mit Wünschen.
  await seed(v3({ stars: 20, know: 11, news: 11, seen: 11, day: 11 }));
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  await begin('');
  console.log('hofladen: wünsche', (await wishes()) || 'keine', 'stammIn', await g(`return s.stammIn;`));
}
if (what === 'stadt') {
  // Stadt und Bauhof am echten Spielstand: Der Hofladen hat eine Filialleitung und liefert seit drei Stunden Holz.
  const now = Date.now();
  const B = `window.__game.scene.getScene('Bauhof')`;
  const C = (code) => p.evaluate(`(() => { const c = window.__city; const s = window.__save(); ${code} })()`);
  const yardOpen = '^(Öffnen|Open|Abrir|Открыть)$';
  const back = '^(Zurück|Back|Volver|Назад)$';
  await seed(v3({ mode: 'dorf', stars: 6, know: 15, news: 15, seen: 3, day: 4, taler: 300, stadt: 2400, miles: ['hof-sterne', 'hof-leitung'], sahne: 10, wishSeen: true,
    shops: { hof: shop({ stars: 34, seen: 15, day: 20, upgrades: { ...alle, h_leitung: 1 }, tillAt: now - 2 * 3600000 }) },
    city: { rampAt: now - 3 * 3600000 } }));
  let st = await p.evaluate(() => { const s = window.__save(); return { board: s.city.board.length, ramp: s.city.ramp, plans: s.city.plans }; });
  console.log('geladen:', JSON.stringify(st));
  await click(T.map, 'Menu'); await onMap();
  await p.waitForTimeout(200); await shot('karte');
  console.log('karte: rampe', JSON.stringify(await C(`return s.city.ramp;`)), 'kisten/std hof', await C(`return Math.round(c.src.cratesPerHour('hof') * 100) / 100;`), 'dorf', await C(`return c.src.cratesPerHour('dorf');`));
  await tapHit('stop', 'hof'); await shot('karte_hof'); await p.evaluate(`${M}.closeCard()`); await p.waitForTimeout(150);
  // Seit 0.33 steht der Bauhof als Gebäude im Hofviertel: Marke antippen, dann „Öffnen“.
  await p.evaluate(`(() => { const s = ${M}; const y = window.__save().city.town.placed.find((x) => x.id === 'bauhof'); s.setView((y.c + 0.5) * 96, (y.r + 0.5) * 96, 0.9); })()`); await p.waitForTimeout(300);
  const yt = (await p.evaluate(`${M}.probe()`)).tags.find((t) => t.kind === 'bauhof');
  await tap(yt); await p.waitForTimeout(500); await shot('bauhof_blatt');
  await click(yardOpen, 'Map'); await p.waitForTimeout(900);
  console.log('im Bauhof:', await active()); await shot('bauhof');
  // Von Hand: zwei Bretter von der Rampe holen und zusammenlegen. Das Brett liegt danach im Spielstand.
  const rp = await p.evaluate(`(() => { const s = ${B}; const L = s.L; return { x: L.ramp.x + L.ramp.w / 2, y: L.ramp.y + L.ramp.h / 2, cell: L.cell, bx: L.bx, by: L.by }; })()`);
  await tap(rp); await p.waitForTimeout(300); await tap(rp); await p.waitForTimeout(400);
  let bd = await C(`return s.city.board.map((x, i) => x ? i + ':' + x.chain + x.tier : '').filter(Boolean);`);
  console.log('von der Rampe:', bd.join(' '), 'rampe', JSON.stringify(await C(`return s.city.ramp;`)));
  const cells = bd.map((x) => +x.split(':')[0]);
  const at = (i) => p.evaluate(`(() => { const s = ${B}; const L = s.L; const g = window.__game; const r = g.canvas.getBoundingClientRect(); const k = r.width / g.scale.width; return { x: r.left + (L.bx + (${i} % 6) * L.cell + L.cell / 2) * k, y: r.top + (L.by + Math.floor(${i} / 6) * L.cell + L.cell / 2) * k }; })()`);
  if (cells.length >= 2) {
    const a = await at(cells[0]); const b2 = await at(cells[1]);
    await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + b2.x) / 2, (a.y + b2.y) / 2, { steps: 4 }); await p.mouse.move(b2.x, b2.y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(500);
  }
  bd = await C(`return s.city.board.map((x, i) => x ? i + ':' + x.chain + x.tier : '').filter(Boolean);`);
  const stored = (await sv()).city.board.filter(Boolean).length;
  console.log('zusammengelegt:', bd.join(' '), 'im Speicher', stored); await shot('bauhof_hand');
  await C(`s.city.board = s.city.board.map(() => null);`);
  // Ein Bauernhaus, eine Kuhweide und die Schreinerei: Teile aufs Brett legen, anliefern und bauen wie von Hand.
  const built = await C(`
    const put = (id) => { const d = c.building(id); if (!s.city.plans.includes(id)) s.city.plans.push(id); d.parts.forEach((q) => { for (let k = 0; k < q.n; k++) { const cell = s.city.board.indexOf(null); s.city.board[cell] = { chain: q.chain, tier: q.tier }; c.deliver(s.city, d, cell); } }); const ok = c.build(c.src, d); s.city.plans = s.city.plans.filter((x) => x !== id); return ok; };
    const before = s.stadt;
    const r = [put('bauernhaus'), put('kuhweide'), put('schreinerei')];
    return { r, kosten: before - s.stadt, built: s.city.built, toPlace: s.city.toPlace };`);
  console.log('gebaut:', JSON.stringify(built));
  await p.evaluate(`${B}.scene.restart({ quiet: true })`); await p.waitForTimeout(700); await shot('bauhof_gebaut');
  await click(back, 'Bauhof'); await onMap();
  console.log('zurück auf:', await active());
  await p.waitForTimeout(300); await shot('karte_gebaut');
  const y = await p.evaluate(`(() => { const m = ${M}; const l = window.__save().city.town; return { yard: m.src.yard(), steht: l.placed.map((x) => x.id), leiste: l.stock.map((x) => x.id), bonusHof: m.src.market('hof').bonus, std: m.src.market('hof').tillHours, crates: m.src.market('hof').crates }; })()`);
  console.log('karte danach:', JSON.stringify(y));
  // Seit 0.33 liegen die neuen Gebäude in der Bau-Leiste: Der Hinweis führt in den Bau-Modus, ein Tipp auf ein freies Feld stellt auf.
  const bn = await p.evaluate(`(() => { const b = ${M}.banner; return b ? { x: b.x, y: b.y, t: b.list.filter((o) => o.type === 'Text').map((o) => o.text) } : null; })()`);
  console.log('hinweis:', JSON.stringify(bn && bn.t));
  if (bn) {
    await tap(bn); await p.waitForTimeout(1000); await shot('bau_leiste');
    for (let k = 0; k < 3; k++) {
      const st = await p.evaluate(`(() => { const s = ${M}; if (!s.pick) s.setPick({ kind: 'stock', index: 0 }); return s.probeBuild(); })()`);
      if (!st.free) { console.log('kein freies Feld für', st.id); break; }
      await p.evaluate(`${M}.setView(${(st.free.c + 0.5) * 96}, ${(st.free.r + 0.5) * 96}, 0.9)`); await p.waitForTimeout(250);
      const q = await p.evaluate(`${M}.toScreen(${(st.free.c + 0.5) * 96}, ${(st.free.r + 0.5) * 96})`);
      await tap(q); await p.waitForTimeout(350);
    }
    await shot('bau_gestellt');
    const l2 = await p.evaluate(() => { const l = window.__save().city.town; return { steht: l.placed.map((x) => x.id), leiste: l.stock.map((x) => x.id) }; });
    console.log('aufgestellt:', JSON.stringify(l2));
    await click('^(Fertig|Done|Listo|Готово)$', 'Map'); await p.waitForTimeout(400); await shot('karte_stadt');
  }
  // Im Spieltag gelten die Boni der Stadt.
  await click('^(Zurück|Back|Volver|Назад)$', 'Map'); await p.waitForTimeout(700);
  await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900);
  await begin('');
  console.log('im Tag:', JSON.stringify(await p.evaluate(`(() => { const s = ${S}; return { kunden: s.cb.customers, haltbar: s.cb.shelfLife, rang: s.cb.rank, einwohner: s.cb.residents }; })()`)));
  await finish(6, 0);
  const sd = await sv(); console.log('gespeichert: built', JSON.stringify(sd.city.built), 'toPlace', sd.city.toPlace, 'stadt', sd.stadt);
}
if (what === 'bio') {
  // Biomarkt (0.22): Bio-Ware mit Blatt, Bio-Kundschaft und das Bio-Siegel.
  const now = Date.now();
  const g = (code) => p.evaluate(`(() => { const s = ${S}; ${code} })()`);
  const done = ['hof-sterne', 'dorf-sterne', 'markt-sterne'];
  const others = { hof: shop({ stars: 30, seen: 15 }), dorf: shop({ stars: 30, seen: 15 }), markt: shop({ stars: 30, seen: 15, day: 16 }) };
  const bio = (o) => v3({ mode: 'bio', shops: others, miles: done, know: 15, news: 15, level: 3, xp: 700, taler: 500, ...o });
  const start = async () => { await p.evaluate(() => window.__game.scene.getScene('Menu').scene.start('Game')); await p.waitForTimeout(900); };
  const stock = async () => {
    for (let k = 0; k < 2; k++) {
      await g(`s.deliver();`); await p.waitForTimeout(1600);
      await g(`[...s.items].filter(i => !i.sour && i.st === 'pile' && s.room(i.product) > 0).forEach(i => s.autoPlace(i));`); await p.waitForTimeout(500);
    }
  };
  const ware = () => g(`const all = s.items.concat(s.shelves.flatMap(sh => sh.items)); const b = all.filter(i => i.bio); return 'alle ' + all.length + ' bio ' + b.length + ' haltbar bio ' + (b.length ? Math.min(...b.map(i => i.life)) + '-' + Math.max(...b.map(i => i.life)) : '') + ' sonst bis ' + Math.max(0, ...all.filter(i => !i.bio).map(i => i.life));`);
  const orders = () => g(`return s.orders.filter(o => o).map(o => o.kind + ':' + o.needs.map(n => n.product.id + '×' + n.n).join('+') + ':' + o.pay + (o.ready ? ':bereit' : '')).join(' ');`);
  // Die nächste Bestellung ist Bio-Kundschaft: Die ersten drei Zufallszahlen sind festgelegt.
  const callBio = () => g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99; const seq = [0.9, 0.9, 0.1]; const real = Math.random; Math.random = () => (seq.length ? seq.shift() : real()); const ok = s.spawnOrder(); Math.random = real; return ok;`);

  // 1. Der alte Zugang aus der Zeit vor den Sternen öffnet den Biomarkt nicht. Erst alle Sterne im Supermarkt.
  await seed(v3({ mode: 'markt', marktOpen: true, stars: 12, know: 15, news: 15, seen: 7, stadt: 9000, miles: ['hof-sterne', 'dorf-sterne'], shops: { hof: others.hof, dorf: others.dorf } }));
  await click(T.map, 'Menu'); await onMap();
  console.log('ohne Supermarkt-Sterne: bio', await p.evaluate(`${M}.src.market('bio').state`), 'gross', JSON.stringify(await p.evaluate(`(() => { const m = ${M}.src.market('gross'); return [m.state, !!m.soon]; })()`)));

  // 2. Supermarkt geschafft: Der Biomarkt wird auf der Karte eröffnet und betreten.
  // Seit 0.34 braucht es dazu noch das Ziel im Marktviertel. Ohne es bleibt der Biomarkt gesperrt.
  await seed(v3({ mode: 'markt', stars: 30, know: 15, news: 15, seen: 15, day: 16, taler: 900, stadt: 22000, miles: done, shops: { hof: others.hof, dorf: others.dorf } }));
  await click(T.map, 'Menu'); await onMap();
  console.log('ohne Viertel-Ziel: bio', await p.evaluate(`${M}.src.market('bio').state`), 'ziele', JSON.stringify(await p.evaluate(`window.__save().city.goals`)));
  if ((await p.evaluate(`${M}.src.market('bio').state`)) !== 'gesperrt') console.log('FEHLER Biomarkt ohne Viertel-Ziel nicht gesperrt');
  // Mit erfülltem Ziel und allen Teilen am Bauplan wird er auf der Karte eröffnet.
  const site = { goals: [true, true, true, false, false, false, false], feste: [], rankMin: 0, shipped: [], plans: ['markt_bio'], progress: { markt_bio: [1, 1, 1] } };
  await seed(v3({ mode: 'markt', stars: 30, know: 15, news: 15, seen: 15, day: 16, taler: 900, stadt: 22000, miles: done, shops: { hof: others.hof, dorf: others.dorf }, city: site }));
  await click(T.map, 'Menu'); await onMap(); await shot('karte');
  await tapHit('stop', 'bio'); await shot('karte_bio');
  await click(T.open, 'Map'); await p.waitForTimeout(300); await onMap(); await ansehen();
  let s = await sv(); console.log('eröffnet:', Object.keys(s.shops), 'stadt', s.stadt);
  await click(T.enter, 'Map'); await inShop(); await shot('besuch');
  await click(T.shift, 'Shop'); await p.waitForTimeout(900);
  s = await sv(); console.log('betreten:', await active(), 'mode', s.mode, 'taler', s.taler, 'stars', s.stars);
  console.log('tafel tag 1', await begin('d1'));
  await stock(); console.log('ware tag 1:', await ware(), '| ziel', await g(`return s.stats.goal;`), 'test', await g(`return s.testIn;`), 'siegel', await g(`return s.sealOn;`));
  await shot('tag1');
  // Eine normale Bestellung mit Bio-Ware bringt den Aufschlag.
  const sold = await g(`s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); s.orderIn = 99; const sh = s.shelves.find(x => x.items.filter(i => !i.sour).length >= 2); sh.items.forEach(i => { if (!i.bio) { i.bio = true; } }); const before = s.stats.earned; const o = s.addOrder({ slot: 0, kind: 'normal', counts: [[sh.product, 2]], pay: 40, max: 20, patience: 20, title: 'x', face: 'face_1' }); o.ready = true; s.tryServe(o); return { preis: sh.product.price, verdient: s.stats.earned - before, bio: s.stats.bioSold };`);
  console.log('normale Bestellung mit Bio:', JSON.stringify(sold));
  await p.waitForTimeout(300); await shot('tag1_bio_plus');
  await finish(6, 0); await shot('bon1');
  s = await sv(); console.log('tag 1 gespeichert: stars', s.stars, 'vorrat', JSON.stringify(s.stock));

  // 3. Stufe 2: Bio-Kundschaft nimmt nur Ware mit Blatt.
  await seed(bio({ stars: 2, seen: 1, day: 2 }));
  await start();
  console.log('tafel stufe 2', await begin('d2'));
  await stock();
  console.log('bio-kundschaft kommt:', await callBio(), await orders());
  // Im Regal steht nur Ware ohne Blatt: Die Karte ist nicht bereit.
  await g(`const o = s.orders.find(o => o && o.kind === 'bio'); o.needs.forEach(n => s.stockOf(n.product).items.forEach(i => { i.bio = false; })); s.items.forEach(i => { i.bio = false; });`);
  await p.waitForTimeout(400); console.log('ohne Blatt:', await orders()); await shot('bio_wartet');
  // Der Wagen bringt, was die Bio-Kundschaft braucht, mit Blatt und frisch.
  await g(`const o = s.orders.find(o => o && o.kind === 'bio'); o.needs.forEach(n => { const sh = s.stockOf(n.product); while (sh.items.length > sh.cap - 3) { const it = sh.items.pop(); it.destroy(); } s.relayout(sh); s.items.filter(i => i.product === n.product).forEach(i => { s.items.splice(s.items.indexOf(i), 1); i.destroy(); }); }); o.patience = o.max;`);
  await stock(); await p.waitForTimeout(300);
  console.log('mit Blatt:', await orders(), '|', await ware()); await shot('bio_bereit');
  const pos = await g(`const o = s.orders.find(o => o && o.kind === 'bio'); return { x: o.box.x, y: o.box.y, pay: o.pay };`);
  const e0 = await g(`return s.stats.earned;`);
  await tap(pos); await p.waitForTimeout(500);
  console.log('bedient: karte', pos.pay, 'verdient', (await g(`return s.stats.earned;`)) - e0, 'bio verkauft', await g(`return s.stats.bioSold;`), 'offen', (await orders()) || 'keine');
  // Drehen: Die Ware behält ihr Blatt.
  const leafs = () => g(`const all = s.items.concat(s.shelves.flatMap(sh => sh.items)); return all.length + ' Teile, ' + all.filter(i => i.bio).length + ' mit Blatt';`);
  const b0 = await leafs();
  await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(1500);
  console.log('gedreht:', b0 === await leafs() ? `Ware gleich (${b0})` : `ANDERS ${b0} -> ${await leafs()}`); await shot('gedreht');
  await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(1500);
  await finish(6, 0);
  s = await sv(); const codes = Object.values(s.stock).flat();
  console.log('vorrat über Nacht: bio', codes.filter(c => c >= 200).length, 'von', codes.length);
  await click(T.next, 'Shop'); await p.waitForTimeout(900); await begin('');
  console.log('nächster Morgen im Regal:', await g(`const a = s.shelves.flatMap(sh => sh.items); return 'alle ' + a.length + ' bio ' + a.filter(i => i.bio).length;`));

  // 4. Stufe 3: das Bio-Siegel. Erst ein Tag ohne saure Bio-Ware, dann einer mit.
  await seed(bio({ stars: 4, seen: 2, day: 3 }));
  await start();
  console.log('tafel stufe 3', await begin('d3'));
  await stock(); await p.waitForTimeout(300); await shot('siegel');
  console.log('siegel:', await g(`return s.sealOn + ' ' + s.sealText.text;`));
  const t0 = (await p.evaluate(() => window.__save().taler));
  await finish(6, 0); await shot('bon_siegel');
  s = await sv(); console.log('mit Siegel: taler', t0, '->', s.taler, 'stars', s.stars);
  await click(T.next, 'Shop'); await p.waitForTimeout(900); await begin('');
  await stock();
  await g(`const it = s.items.concat(s.shelves.flatMap(sh => sh.items)).find(i => i.bio && !i.sour); s.makeSour(it);`);
  await p.waitForTimeout(300); await shot('siegel_weg');
  console.log('nach saurer Bio-Ware:', await g(`return s.sealText.text + ' sauer ' + s.stats.bioSour;`));
  // Sind alle Fächer voll mit Ware ohne Blatt, kommt keine Bio-Kundschaft: Ihre Bestellung wäre nicht zu schaffen.
  const full = await g(`const keep = s.shelves.map(sh => sh.cap); s.shelves.forEach(sh => { sh.items.forEach(i => { i.bio = false; }); sh.cap = sh.items.length; }); s.items.forEach(i => { i.bio = false; }); s.orders.forEach(o => { if (o) s.closeOrder(o, 0); }); const seq = [0.9, 0.9, 0.1]; const real = Math.random; Math.random = () => (seq.length ? seq.shift() : real()); s.spawnOrder(); Math.random = real; s.shelves.forEach((sh, i) => { sh.cap = keep[i]; }); return s.orders.filter(o => o).map(o => o.kind).join(',');`);
  console.log('volle Fächer ohne Blatt:', full);
  await finish(6, 0); await shot('bon_ohne_siegel');

  // 5. Mit Filialleitung liefert der Biomarkt Pflanzen an den Bauhof. Im Supermarkt bleibt die Zentrale.
  await seed(bio({ stars: 30, seen: 15, day: 16, upgrades: { ...alle, h_leitung: 1 }, tillAt: now - 2 * 3600000, miles: [...done, 'bio-sterne', 'bio-leitung'] }));
  console.log('pflanzen/std', await p.evaluate(`Math.round(window.__city.src.cratesPerHour('bio') * 100) / 100`), 'offen', await p.evaluate(`window.__city.src.open('bio')`));
  await click(T.map, 'Menu'); await onMap(); await tapHit('stop', 'bio'); await shot('karte_bio_laeuft');
  await seed(v3({ mode: 'markt', stars: 8, know: 15, news: 15, seen: 4, day: 5, taler: 900, miles: ['hof-sterne', 'dorf-sterne'], shops: { hof: others.hof, dorf: others.dorf } }));
  await start(); await begin(''); await stock();
  console.log('supermarkt: ziel', await g(`return s.stats.goal;`), 'test', await g(`return s.testIn < 999;`), 'siegel', await g(`return s.sealOn;`), 'bio-ware', await g(`return s.items.concat(s.shelves.flatMap(sh => sh.items)).filter(i => i.bio).length;`));
}
if (what === 'alt') {
  // Übernahme alter Spielstände
  const olds = { markt3: { mode: 'markt', started: true, day: 3, taler: 240, sahne: 6, branch: 2, totalEarned: 900, tutDone: true }, hof8: { mode: 'hof', started: true, day: 8, taler: 500, totalEarned: 2100, upgrades: { band: 2 } }, hof16: { mode: 'hof', started: true, day: 16, taler: 3000, totalEarned: 12000, upgrades: { ...alle, h_leitung: 1 } }, neu: { mode: 'hof', started: false, sahne: 4, perks: { start: 2 }, sahneSpent: 3, marktOpen: true, erfolge: ['umzug'] } };
  for (const [name, o] of Object.entries(olds)) {
    await seed(o); await shot(name);
    await click('Spielstand|Save slot|Partida|Сохранение', 'Menu'); await p.waitForTimeout(300); if (name === 'markt3') await shot('slots');
    const s = await p.evaluate(`JSON.parse(JSON.stringify(window.__save()))`);
    console.log(name, JSON.stringify({ v: s.v, mode: s.mode, stars: s.stars, know: s.know, news: s.news, seen: s.seen, stadt: s.stadt, miles: s.miles, shops: Object.keys(s.shops), sahne: s.sahne, taler: s.taler, till: !!s.tillAt, up: Object.keys(s.upgrades).length, branch: s.branch, brett: s.city.board.length, rampe: s.city.ramp }));
  }
}
console.log('missing', await p.evaluate(`[...window.__i18n.missing]`), 'table', await p.evaluate(`window.__i18n.checkTable()`));
console.log('errors', errs);
await b.close();
