// Die Stadtkarte als Hauptmenü (0.41): Sobald der Hofladen geschafft ist, beginnt das Spiel auf der Karte. Oben links steht "Menü"
// mit allem aus dem Titelbild (weiterspielen, Sahne-Laden, Erfolge, Spielstände, Einstellungen), und jedes "zurück ins Menü"
// führt auf die Karte. Davor bleibt alles beim Titelbild. Dazu die Eingänge für Gebäude (`townConfig.doors`).
// node tests/menue.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Dieser Test lädt das Spiel ohne `?titel`, also so, wie es beim Spielen startet. Alle älteren Tests hängen `?titel` an die
// Adresse: Dann beginnt das Spiel immer im Titelbild, wie vor 0.41.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { nachFeier } from './_feier.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `Me${fmt[0]}_${L}`;
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: VW, height: VH } });
const p = await ctx.newPage();
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
p.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
// Von der ersten Zeile der Seite an mitschreiben, welche Bilder laufen (in dieser Reihenfolge) und was im Bootbild steht:
// Der Titel ist nur zu sehen, während die Karte sich aufbaut.
await p.addInitScript(() => {
  window.__seen = []; window.__splash = null;
  const merke = (k) => {
    if (k !== 'Cursor' && window.__seen[window.__seen.length - 1] !== k) window.__seen.push(k);
    // Seit 0.98 steht der Titel im Startbild der Seite (`#start`), nicht mehr in der Boot-Szene.
    const bild = document.getElementById('start');
    if (k === 'Boot' && bild && !bild.hidden && !bild.classList.contains('weg')) window.__splash = [bild.getAttribute('aria-label')];
  };
  let hoert = null;
  setInterval(() => {
    const g = window.__game;
    if (!g || !g.scene) return;
    for (const s of g.scene.getScenes(true)) merke(s.scene.key);
    // Beim Malen in Stücken (`inStuecken()`) kommt oft kein Zeitgeber dran, und ein Neustart dauert nur noch einen Wimpernschlag:
    // Deshalb meldet auch jede Szene selbst, dass sie läuft. Sonst fehlte „Boot“ nach dem Sprachwechsel je nach Rechner.
    if (hoert !== g && g.scene.scenes.length > 3) { hoert = g; for (const s of g.scene.scenes) s.sys.events.on('create', () => merke(s.scene.key)); }
  }, 15);
});
await p.goto(URL0);
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
const tap = async (o) => { const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(450); };
const M = `window.__game.scene.getScene('Map')`;
const KEY = 'milchwerk-save-v2';
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), ...o });
// Seit 0.53 bekommt ein alter Stand ohne Geschichte einmal den Prolog angeboten. Hier geht es um das Menü: Die Geschichte ist schon gesehen.
// Seit 0.54 gelten auch alle Jacki-Momente als gesehen: Sonst hielte eine Blase im Spieltag die Uhr an.
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'], notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, wishSeen: true, music: 0, sound: 0, lang: L, story: STORY, ...shop({}), ...o });
const active = () => p.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key).filter(k => k !== 'Cursor').join(','));
const seen = () => p.evaluate(() => (window.__seen || []).join(','));
const forget = () => p.evaluate(() => { window.__seen = []; window.__splash = null; });
// Die Sprache gilt schon mit dem Tipp, da läuft noch die alte Karte: fertig ist es erst, wenn danach eine neue da ist.
const neuInSprache = (l) => p.waitForFunction((l) => window.__save().lang === l && window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5 && /Boot,Map$/.test(window.__seen.join()), l, { timeout: 30000 }).catch(() => console.log('SPRACHE NOT FOUND'));
// Der Tag beginnt mit Ansagen: Erst wenn sie weggetippt sind, läuft die Schicht.
const beginDay = async () => {
  for (let k = 0; k < 8; k++) { const st = await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); const c = s.children.list.find(o => o.type === 'Container' && o.depth === 4002 && o.input); return c ? { x: c.x, y: c.y } : null; }); if (!st) break; await tap(st); }
  await p.waitForFunction(() => window.__game.scene.getScene('Game').running === true, null, { timeout: 15000 }).catch(() => console.log('SCHICHT NOT FOUND'));
};
const load = async (s, url = URL0) => {
  await p.evaluate(([k, s]) => { localStorage.clear(); if (s) localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [KEY, s]);
  await p.goto('about:blank'); await p.goto(url);
  await p.waitForFunction(() => !!window.__game && window.__game.scene.getScenes(true).some((s) => ['Map', 'Menu', 'Prolog'].includes(s.scene.key)), null, { timeout: 60000 });
};
const mapReady = async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 30000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(600); };
const on = async (key) => { await p.waitForFunction((key) => { const g = window.__game; return g.scene.isActive(key) && g.scene.getScene(key).sys.settings.status === 5; }, key, { timeout: 30000 }).catch(() => console.log('BILD NOT FOUND', key)); await p.waitForTimeout(500); };
const texts = (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`);
const cardTexts = () => texts(`${M}.card && ${M}.card.parts`);
const cardId = () => p.evaluate(`${M}.card ? ${M}.card.id : null`);
const hub = (kind, id) => p.evaluate(`${M}.hubBtns.find(b => b.kind === '${kind}' && b.id === '${id}') || null`);
// Knöpfe eines Bilds: Text, Mitte und wie stark die Schrift verkleinert wurde, damit sie in den Knopf passt.
const buttons = (key, minDepth = -1e9) => p.evaluate(([key, minDepth]) => {
  const out = [];
  const walk = (o, ox, oy, d) => {
    if (o.type !== 'Container') return;
    const depth = Math.max(d, o.depth || 0);
    const t = o.list.find(c => c.type === 'Text');
    if (o.input && o.input.enabled && t && depth >= minDepth) out.push({ text: t.text, x: ox + o.x, y: oy + o.y, k: +t.scaleX.toFixed(2), depth });
    o.list.forEach(c => walk(c, ox + o.x, oy + o.y, depth));
  };
  window.__game.scene.getScene(key).children.list.forEach(o => walk(o, 0, 0, 0));
  return out;
}, [key, minDepth]);
const press = async (key, re, minDepth = -1e9) => {
  const bs = (await buttons(key, minDepth)).filter(x => new RegExp(re).test(x.text)).sort((a, z) => z.depth - a.depth);
  if (!bs.length) { console.log('BUTTON NOT FOUND', re); return false; }
  await tap(bs[0]); return true;
};
const T = {
  de: { menu: 'Menü', back: 'Zurück', done: '^Fertig$', map: '^Karte$', toMap: 'Zur Karte', quit: 'Tag abbrechen', neu: '^Neu$', laden: '^Laden$', slot: '^Spielstand', next: 'Nächster Tag', hello: 'Willkommen', ok: 'Alles klar', other: ['English', 'en'], settings: 'Einstellungen' },
  en: { menu: 'Menu', back: 'Back', done: '^Done$', map: '^Map$', toMap: 'To the map', quit: 'End the day early|Cancel day|Abort day', neu: '^New$', laden: '^Load$', slot: '^Save slot', next: 'Next day', hello: 'Welcome', ok: 'Got it', other: ['Deutsch', 'de'], settings: 'Settings' },
  es: { menu: 'Menú', back: 'Volver', done: '^Listo$', map: '^Mapa$', toMap: 'Al mapa', quit: 'día', neu: '^Nuev', laden: '^Cargar$', slot: '^Partida', next: 'Día siguiente', hello: 'bienvenida', ok: 'Entendido', other: ['Deutsch', 'de'], settings: 'Ajustes' },
  ru: { menu: 'Меню', back: 'Назад', done: '^Готово$', map: '^Карта$', toMap: 'На карту', quit: 'день', neu: '^Нов', laden: '^Загрузить$', slot: '^Сохранение', next: 'Следующий день', hello: 'Добро пожаловать', ok: 'Понятно', other: ['Deutsch', 'de'], settings: 'Настройки' },
}[L];
const goals = (n) => Array.from({ length: 7 }, (_, i) => i < n);
const cityA = {
  goals: goals(1), shipped: ['hof', 'dorf'], rankMin: 0, feste: [],
  built: { kuhweide: 2, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 2, brunnen: 1 },
  lots: ['kuhweide', 'bauernhaus', 'schreinerei', 'bauernhaus', 'kuhweide', 'baeckerei', 'reihenhaus', 'bauernhaus', 'brunnen', 'reihenhaus'],
  made: {}, stock: { rohmilch: 20 }, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [],
  tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 }, rush: {}, fresh: {}, crew: {}, crewOff: [], works: {},
};
const done = v3({ mode: 'dorf', stars: 12, seen: 6, stadt: 40000, taler: 900, sahne: 4, miles: ['hof-sterne'], shops: { hof: shop({ taler: 300 }) }, city: cityA });

// 1. Ohne Fortschritt und vor dem Ende des Hofladens bleibt alles beim Titelbild.
await load(null);
await on('Menu');
check((await active()) === 'Menu' && !(await seen()).includes('Map') && ((await p.evaluate(() => window.__splash)) || []).includes('Milchwerk'), 'ein neues Spiel beginnt im Titelbild, davor das Startbild', await seen());
// Seit 0.53: „Spiel starten“ führt zuerst in den Prolog, Überspringen direkt in den ersten Tag.
// Ohne Spielstand gilt die Sprache des Browsers.
await press('Menu', '^(Spiel starten|Start game|Empezar a jugar|Начать игру)$'); await on('Prolog');
check((await active()) === 'Prolog', 'ein neues Spiel beginnt mit dem Prolog', await active());
await p.evaluate(() => window.__game.scene.getScene('Prolog').finish()); await on('Game');
check((await active()) === 'Game' && (await p.evaluate(() => window.__save().story.prolog)) === 'gesehen', 'danach der erste Tag', await active());
await load(v3({ stars: 12, seen: 6 }));
await on('Menu');
check((await active()) === 'Menu', 'Hofladen noch nicht geschafft: Titelbild', await active());
check(await press('Menu', T.toMap), 'im Titelbild führt ein Knopf zur Karte');
await mapReady();
check((await p.evaluate(`${M}.menuAt`)) === null, 'auf der Karte steht dann kein "Menü"');
check((await buttons('Map')).some(x => new RegExp(`^${T.back}$`).test(x.text)), 'sondern "Zurück"');
await press('Map', `^${T.back}$`); await on('Menu');
check((await active()) === 'Menu', '"Zurück" führt ins Titelbild', await active());
await p.waitForTimeout(1500);
check((await p.evaluate(() => window.__save().hubSeen)) === false, 'der Hinweis zur Karte kommt vorher nicht');

// 2. Hofladen geschafft: Das Spiel beginnt auf der Karte, das Titelbild kommt nicht mehr. Beim ersten Mal stellt sich die Karte vor.
await load(done);
await p.waitForFunction(() => window.__splash !== null || window.__game.scene.isActive('Map'), null, { timeout: 20000 }).catch(() => 0);
await shot('1_titel');
await mapReady();
const splash = await p.evaluate(() => window.__splash);
check(!!splash && splash.includes('Milchwerk'), 'während die Karte sich aufbaut, steht der Titel im Bild', JSON.stringify(splash));
check((await active()) === 'Map' && !(await seen()).includes('Menu'), 'das Spiel beginnt auf der Karte, ohne Titelbild', `${await active()} | ${await seen()}`);
await p.waitForFunction(() => window.__save().hubSeen === true, null, { timeout: 30000 }).catch(() => console.log('HINWEIS NOT FOUND'));
await p.waitForTimeout(500);
check((await cardId()) === 'hallo', 'beim ersten Mal stellt sich die Karte vor', String(await cardId()));
let ct = await cardTexts();
check(ct.some(t => new RegExp(T.hello).test(t)) && ct.some(t => t.includes(T.menu)), 'der Hinweis nennt das Menü', JSON.stringify(ct).slice(0, 200));
// Die Tafel bleibt im Bild, ihr Text in der Tafel.
const box = await p.evaluate(`(() => { const c = ${M}.card.parts[1]; const b = c.getBounds(); const t = c.list.filter(o => o.type === 'Text').map(o => Math.round(o.displayWidth)); return { x: b.x, y: b.y, r: b.right, bo: b.bottom, w: b.width, t, W: window.__game.scale.width, H: window.__game.scale.height }; })()`);
check(box.x >= 0 && box.r <= box.W && box.y >= 0 && box.bo <= box.H && box.t.every(w => w <= box.w - 40), 'der Hinweis passt ins Bild', JSON.stringify(box));
await shot('2_hallo');
await tap(await hub('hallo', 'ok'));
check((await cardId()) === null, '"' + T.ok + '" schließt ihn');
await load(await p.evaluate(`JSON.parse(localStorage.getItem('${KEY}'))`));
await mapReady();
await p.waitForFunction(`${M}.time.now > 2500`, null, { timeout: 40000 }).catch(() => 0);
check((await cardId()) === null && (await p.evaluate(() => window.__save().hubSeen)) === true, 'beim nächsten Start kommt der Hinweis nicht wieder');

// Runde Knöpfe: rechts die Übersicht (seit 0.99.54 allein). Nur mit der Maus stehen darüber „+“ und „−“, am Handy
// zoomt man mit zwei Fingern (das prüft zoom.mjs).
const rund = await p.evaluate(`${M}.children.list.filter(o => o.type === 'Container' && o.input && o.visible && o.width === o.height && o.depth === 101 && o.x > ${M}.scale.width / 2).map(o => ({ y: Math.round(o.y), d: o.width, t: o.list.find(c => c.type === 'Text')?.text ?? '' })).sort((a, b) => b.y - a.y)`);
check(rund.length === 3 && rund[1].d < rund[0].d && rund[1].d === rund[2].d && rund.map(o => o.t).join('') === '+−', 'rechts steht die Übersicht, mit der Maus darüber „+“ und „−“', JSON.stringify(rund));

// 3. Das Menü der Karte: alles aus dem Titelbild.
const at = await p.evaluate(`${M}.menuAt`);
check(!!at && (await buttons('Map')).some(x => x.text === T.menu && Math.abs(x.x - at.x) < 2), 'oben links steht "Menü" statt "Zurück"', JSON.stringify(at));
await tap(at); await p.waitForTimeout(500);
check((await cardId()) === 'menu', 'ein Tipp öffnet das Menü');
ct = await cardTexts();
const btns = await p.evaluate(`${M}.hubBtns`);
check(['weiter', 'tages', 'raetsel', 'sahne', 'notizbuch', 'erfolge', 'schmuck', 'statistik', 'slots', 'settings', 'rueckmeldung'].every(id => btns.some(x => x.kind === 'menu' && x.id === id)), 'Weiterspielen, drei Spiele, Jackis Buch mit vier Kacheln, unten Spielstand, Einstellungen, Rückmeldung', btns.map(x => x.id).join(','));
check(ct.includes('Milchwerk') && ct.some(t => /0\.\d\d/.test(t)) && ct.some(t => t.includes('★ 12 / 30')) && ct.includes('4') && ct.some(t => /^\d+\/\d\d$/.test(t)), 'Titel, Version, Sterne, vier freie Sahne-Punkte und der Stand der Erfolge stehen auf dem Blatt', JSON.stringify(ct));
// Die Kacheln stehen in zwei Reihen, jede mit einem Bild, das es wirklich gibt.
const kachel = await p.evaluate(`${M}.card.parts[1].list.filter(o => o.type === 'Container' && o.input && o.list.some(c => c.type === 'Image' && c.texture.key !== '__MISSING') && o.list.some(c => c.type === 'Text') && o.height > 100).map(o => ({ y: Math.round(o.y), x: Math.round(o.x), w: o.width, bild: o.list.find(c => c.type === 'Image').texture.key }))`);
check(kachel.length === 7 && new Set(kachel.map(k => k.y)).size === 2 && new Set(kachel.map(k => k.bild)).size === 7 && !kachel.some(k => k.bild === 'lock'), 'Sieben Kacheln in zwei Reihen, jede mit eigenem Bild', JSON.stringify(kachel));
const mb = (await buttons('Map', 200)).filter(x => x.depth < 5000);
check(mb.length >= 6 && mb.every(x => x.k >= 0.72), 'die Schrift der Knöpfe bleibt gut lesbar', mb.map(x => `${x.text}:${x.k}`).join(' | '));
const sheet = await p.evaluate(`(() => { const s = ${M}.card.parts[1]; return { y: s.y, H: window.__game.scale.height, bar: ${M}.bar }; })()`);
check(btns.every(x => x.y > sheet.y + 110 && x.y < sheet.H - 40), 'alle Knöpfe liegen auf dem Blatt', JSON.stringify(sheet));
await shot('3_menue');
// Schmuck: seit 0.99.3 ein eigener Eingang (vorher nur über die Erfolge)
await tap(await hub('menu', 'schmuck')); await p.waitForTimeout(300);
check(await p.evaluate(() => window.__schmuck.state.open), 'Jackis Schmuck öffnet sich über der Karte');
await press('Map', T.done, 5000); await p.waitForTimeout(300);
check((await cardId()) === 'menu' && !(await p.evaluate(() => window.__schmuck.state.open)), 'danach steht wieder das Menü da');
// Rückmeldung: die Tafel aus HTML
await tap(await hub('menu', 'rueckmeldung')); await p.waitForTimeout(300);
check(await p.evaluate(() => window.__rueckmeldung.isOpen()), 'Rückmeldung öffnet sich');
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
if (await p.evaluate(() => window.__rueckmeldung.isOpen())) { await p.evaluate(() => [...document.querySelectorAll('button')].pop()?.click()); await p.waitForTimeout(300); }
check(!(await p.evaluate(() => window.__rueckmeldung.isOpen())), 'und lässt sich schließen');
// Erfolge
await tap(await hub('menu', 'erfolge'));
check((await buttons('Map', 5000)).some(x => new RegExp(T.done).test(x.text)), 'Erfolge öffnen sich über der Karte');
await shot('4_erfolge');
await press('Map', T.done, 5000);
check((await cardId()) === 'menu' && !(await buttons('Map', 5000)).length, 'danach steht wieder das Menü da');
// Einstellungen mit Sprache
await tap(await hub('menu', 'settings'));
let sb = await buttons('Map', 5000);
check(['Deutsch', 'English', 'Español', 'Русский'].every(n => sb.some(x => x.text === n)), 'Einstellungen mit Sprachwahl', sb.map(x => x.text).join(','));
await shot('5_einstellungen');
await forget();
await press('Map', `^${T.other[0]}$`, 5000);
await neuInSprache(T.other[1]);
await p.waitForTimeout(600);
check((await active()) === 'Map' && (await seen()).includes('Boot') && !(await seen()).includes('Menu') && !!(await p.evaluate(() => window.__splash)), 'nach dem Sprachwechsel steht man wieder auf der Karte, dazwischen der Titel', `${await active()} | ${await seen()}`);
// zurück in die Sprache des Tests
await p.evaluate(`${M}.openMenu(false)`); await p.waitForTimeout(300);
await tap(await hub('menu', 'settings'));
await forget();
await press('Map', `^${{ de: 'Deutsch', en: 'English', es: 'Español', ru: 'Русский' }[L]}$`, 5000);
await neuInSprache(L);
await p.waitForTimeout(600);
// Sahne-Laden und zurück
await p.evaluate(`${M}.openMenu(false)`); await p.waitForTimeout(300);
await tap(await hub('menu', 'sahne')); await on('Sahne');
check((await active()) === 'Sahne', 'der Sahne-Laden öffnet sich aus dem Menü', await active());
await press('Sahne', `^${T.back}$`); await mapReady();
check((await active()) === 'Map', 'und führt zurück auf die Karte', await active());
// Die goldene Zahl steht da, solange es etwas zu kaufen gibt. Ist alles gekauft, ist sie weg, und der Sahne-Laden sagt es (Idee 9 aus der Durchsicht nach 0.99.5). Seit 0.99.12 gehören die Sachen aus „Für dich“ dazu.
const marke = async () => { await p.evaluate(`${M}.openMenu(false)`); await p.waitForTimeout(300); return p.evaluate(() => window.__town.menu().items.find((i) => i.id === 'sahne').marke ?? null); };
check((await marke())?.text === '4', 'Vier freie Sahne-Punkte: goldene Zahl an der Kachel', JSON.stringify(await marke()));
const perks0 = await p.evaluate(() => { const s = window.__save(); const alt = { perks: { ...s.perks }, sahne: s.sahne, spent: s.sahneSpent }; Object.assign(s, { perks: { start: 3, frisch: 2, geduld: 3, sorte: 3, herz: 1, torte: 5, orgel: 3, tausch: 1, koerbe: 1, bauplatz: 1 }, sahne: 139, sahneSpent: 132 }); s.extra.tupfer = 139; return alt; }); // Die Sahnetupfer dafür sind schon gesetzt, sonst zählt die Zahl gerade erst hoch.
check((await marke()) === null, 'Alles gekauft: keine Zahl mehr, auch mit 7 freien Punkten');
await shot('5_sahne_kachel');
await tap(await hub('menu', 'sahne')); await on('Sahne');
await p.waitForTimeout(500);
const voll = await p.evaluate(() => { const s = window.__game.scene.getScene('Sahne'); return s.children.list.filter((o) => o.type === 'Text').map((o) => ({ s: o.text, k: o.scaleX, b: o.getBounds() })).map((o) => ({ s: o.s, k: o.k, drin: o.b.x >= 0 && o.b.right <= s.scale.width })); });
const zeile = async (de, n) => { const t = await p.evaluate(([de, n]) => window.__funde.tr(de, n), [de, n]); return voll.find((o) => o.s.replace(/\n/g, ' ') === t); };
const z1 = await zeile('Alles gekauft! Du hast {0} Sahne-Punkte.', 139), z2 = await zeile('Deine Sahne-Punkte bringen {0}\u00a0% mehr Einnahmen. Jeder neue bringt 2\u00a0% dazu.', 278);
check(!!z1 && !!z2 && [z1, z2].every((z) => z.k >= 0.8 && z.drin), 'Der Sahne-Laden sagt freundlich, dass alles gekauft ist und die Punkte weiter wirken', JSON.stringify(voll.map((o) => o.s)));
await shot('5_sahne_voll');
await p.evaluate((alt) => { const s = window.__save(); Object.assign(s, { perks: alt.perks, sahne: alt.sahne, sahneSpent: alt.spent }); s.extra.tupfer = alt.sahne; }, perks0);
await press('Sahne', `^${T.back}$`); await mapReady();
// Weiterspielen, Pause, Tag abbrechen
await p.evaluate(`${M}.openMenu(false)`); await p.waitForTimeout(300);
await tap(await hub('menu', 'weiter')); await on('Game');
check((await active()) === 'Game', '"Weiter" startet die Schicht im aktuellen Markt', await active());
await beginDay();
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.pause(); }); await p.waitForTimeout(500);
const pb = await buttons('Game', 5000);
await shot('6_pause');
// Der Knopf zum Abbrechen ist der vorletzte der Pause-Tafel (darunter steht nur "Weiterspielen").
const quit = pb.sort((a, z) => a.y - z.y)[pb.length - 2];
await tap(quit);
check((await active()) === 'Game', 'Der erste Tipp auf „Tag abbrechen“ lässt die Pause offen');
check(await press('Game', '^(Ja, abbrechen|Yes, abandon|Sí, abandonar|Да, прервать)$', 5010), 'Der Abbruch lässt sich bestätigen');
await mapReady();
check((await active()) === 'Map', 'Der bestätigte Abbruch führt auf die Karte', `${await active()} | ${quit && quit.text}`);
// Ende eines Tages: Der Knopf unten links heißt "Karte" und führt dorthin.
await p.evaluate(`${M}.openMenu(false)`); await p.waitForTimeout(300);
await tap(await hub('menu', 'weiter')); await on('Game');
await beginDay();
await p.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.stats.served = 6; s.stats.missed = 0; s.stats.soured = 0; s.items.concat(s.shelves.flatMap(sh => sh.items)).forEach(i => { i.sour = false; }); s.timeLeft = 0.05; });
await on('Shop'); await nachFeier(p); await p.waitForTimeout(900);
const eb = await buttons('Shop');
check(eb.some(x => new RegExp(T.map).test(x.text)) && !eb.some(x => x.text === T.menu), 'nach dem Tag heißt der Knopf unten links "Karte"', eb.map(x => `${x.text}:${x.k}`).join(' | ').slice(0, 300));
check(eb.filter(x => new RegExp(T.map).test(x.text)).every(x => x.k >= 0.72), 'und ist gut lesbar');
await shot('7_tagesende');
await press('Shop', T.map); await mapReady();
check((await active()) === 'Map', 'er führt auf die Karte', await active());

// 4. Spielstände: Ein neuer Spielstand beginnt im Titelbild, zurück im alten steht man wieder auf der Karte.
await p.evaluate(`${M}.openMenu(false)`); await p.waitForTimeout(300);
await tap(await hub('menu', 'slots'));
await shot('8_spielstaende');
check(await press('Map', T.neu, 5000), 'Spielstände öffnen sich über der Karte');
await on('Menu');
check((await active()) === 'Menu' && (await p.evaluate(() => window.__save().started)) === false, 'ein neuer Spielstand beginnt im Titelbild', await active());
await press('Menu', T.slot); await p.waitForTimeout(300);
await press('Menu', T.laden, 5000); await mapReady();
check((await active()) === 'Map' && (await p.evaluate(() => window.__save().mode)) === 'dorf', 'zurück im alten Spielstand steht man wieder auf der Karte', await active());

// 5. Eingänge für Gebäude (hier als Beispiel an der Schreinerei): Schild, Knopf auf dem Blatt, Knopf im Menü.
await p.evaluate(`(() => { window.__door = 0; window.__town.doors.schreinerei = { label: () => 'Hinein', note: () => 'Kraft 1.240', go: () => { window.__door++; } }; ${M}.closeCard(false); ${M}.buildTags(); ${M}.apply(); })()`);
const tor = await p.evaluate(`(() => { const t = ${M}.tags.find(t => t.kind === 'tor'); if (!t) return null; const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; walk(t.box); return { id: t.id, texts: out, hit: !!t.hit }; })()`);
check(!!tor && tor.id === 'schreinerei' && tor.texts.includes('Kraft 1.240') && tor.texts.length === 2 && tor.hit, 'das Gebäude trägt ein Schild mit Namen und Zeile des Eingangs', JSON.stringify(tor));
await p.evaluate(`${M}.openHouse(window.__town.layout.placed.find(p => p.id === 'schreinerei'))`); await p.waitForTimeout(600);
ct = await cardTexts();
check(ct.includes('Hinein') && ct.some(t => t.includes('Kraft 1.240')), 'auf seinem Blatt steht der Knopf des Eingangs', JSON.stringify(ct).slice(0, 240));
await shot('9_eingang');
await press('Map', '^Hinein$', 200);
check((await p.evaluate(() => window.__door)) === 1 && (await cardId()) === null, 'der Knopf führt hinein und schließt das Blatt');
await tap(at); await p.waitForTimeout(500);
check(!!(await hub('tor', 'schreinerei')), 'im Menü steht derselbe Eingang');
const fits = await p.evaluate(`${M}.hubBtns`);
check(fits.every(x => x.y < sheet.H - 40) && new Set(fits.map(x => Math.round(x.y))).size === 4, 'auch mit Eingang liegen alle Knöpfe auf dem Blatt, in vier Reihen', fits.map(x => `${x.id}:${Math.round(x.y)}`).join(','));
await shot('10_menue_eingang');
await tap(await hub('tor', 'schreinerei'));
check((await p.evaluate(() => window.__door)) === 2, 'auch von dort führt er hinein');
// Zwei Eingänge: Die Kacheln rücken zusammen, keine liegt über einer anderen.
await p.evaluate(`(() => { window.__town.doors.baeckerei = { label: () => 'Hinein 2', go: () => {} }; })()`);
await tap(at); await p.waitForTimeout(500);
const two = await p.evaluate(`${M}.hubBtns`);
const breit = await p.evaluate(`${M}.card.parts[1].list.filter(o => o.type === 'Container' && o.input && o.height > 100).map(o => ({ x: o.x, y: Math.round(o.y), w: o.width, t: o.list.find(c => c.type === 'Text').scaleX }))`);
const enge = breit.some((k, i) => breit.some((q, j) => j > i && q.y === k.y && Math.abs(q.x - k.x) < (q.w + k.w) / 2));
check(two.filter(x => x.kind === 'tor').length === 2 && breit.length === 9 && !enge && breit.every(k => k.t >= 0.55), 'zwei Eingänge passen mit allen Kacheln auf das Blatt', JSON.stringify(breit));
await shot('10b_zwei_eingaenge');
await p.evaluate(`(() => { delete window.__town.doors.baeckerei; ${M}.closeCard(false); })()`);
// Die Werkschicht (seit 0.99.54): Der Schalter ist an. Ohne Milchwerk gibt es die Kachel nicht, mit fertigem Werk kommt sie dazu.
const felder = `${M}.card.parts[1].list.filter(o => o.type === 'Container' && o.input && o.height > 100).map(o => ({ x: o.x, y: Math.round(o.y), w: o.width, t: o.list.find(c => c.type === 'Text').scaleX }))`;
await tap(at); await p.waitForTimeout(500);
const ohneWerk = { btns: await p.evaluate(`${M}.hubBtns`), felder: await p.evaluate(felder) };
check(await p.evaluate(() => window.__werk.WERK_AN === true) && !ohneWerk.btns.some(x => x.id === 'werk'), 'ohne Milchwerk gibt es keine Kachel „Werkschicht“', ohneWerk.btns.map(x => x.id).join(','));
await p.evaluate(`(() => { const s = window.__save(); s.city.built.milchwerk = 1; s.werk.gesehen = false; ${M}.closeCard(false); })()`);
await tap(at); await p.waitForTimeout(500);
const mitWerk = { btns: await p.evaluate(`${M}.hubBtns`), felder: await p.evaluate(felder) };
const engeWerk = mitWerk.felder.some((k, i) => mitWerk.felder.some((q, j) => j > i && q.y === k.y && Math.abs(q.x - k.x) < (q.w + k.w) / 2));
check(mitWerk.btns.some(x => x.kind === 'menu' && x.id === 'werk') && mitWerk.felder.length === ohneWerk.felder.length + 1 && !engeWerk && mitWerk.felder.every(k => k.t >= 0.55),
  'mit fertigem Milchwerk steht eine Kachel mehr da, die Werkschicht, und keine liegt über einer anderen', JSON.stringify(mitWerk.felder));
await shot('10c_werkschicht');
await p.evaluate(`(() => { const s = window.__save(); delete s.city.built.milchwerk; s.werk.gesehen = false; ${M}.closeCard(false); })()`);
await p.evaluate(`(() => { delete window.__town.doors.schreinerei; ${M}.buildTags(); ${M}.apply(); })()`);
check((await p.evaluate(`${M}.tags.some(t => t.kind === 'tor')`)) === false, 'ohne Eingang gibt es kein Schild');
// Im Bau-Modus beendet "Menü" erst das Bauen.
await p.evaluate(`${M}.enterBuild(null)`); await p.waitForTimeout(500);
await tap(at); await p.waitForTimeout(600);
check((await cardId()) === 'menu' && (await p.evaluate(`${M}.building`)) === false, '"Menü" beendet den Bau-Modus und öffnet das Menü');
// Drehen des Geräts mit offenem Menü: Die Karte baut sich neu auf und bleibt die Karte.
await p.setViewportSize({ width: VH, height: VW }); await p.waitForTimeout(900); await mapReady();
check((await active()) === 'Map' && !!(await p.evaluate(`${M}.menuAt`)), 'nach dem Drehen steht wieder die Karte mit "Menü" da', await active());
await tap(await p.evaluate(`${M}.menuAt`)); await p.waitForTimeout(500);
const rot = await p.evaluate(`${M}.hubBtns`);
const rs = await p.evaluate(`({ W: window.__game.scale.width, H: window.__game.scale.height })`);
check((await cardId()) === 'menu' && rot.every(x => x.x > 0 && x.x < rs.W && x.y > 0 && x.y < rs.H), 'das Menü passt auch im anderen Format', JSON.stringify(rs));
await shot('11_gedreht');
await p.setViewportSize({ width: VW, height: VH }); await p.waitForTimeout(900); await mapReady();

// 6. Ältere Spielstände: Wer den Hofladen nach altem Maß schon geschafft hat, beginnt ebenfalls auf der Karte.
await load({ mode: 'markt', started: true, day: 3, taler: 240, sahne: 6, branch: 2, totalEarned: 900, tutDone: true, music: 0, sound: 0, lang: L, story: STORY });
await mapReady();
check((await active()) === 'Map' && (await p.evaluate(() => window.__save().miles.includes('hof-sterne'))), 'ein alter Spielstand aus dem Supermarkt beginnt auf der Karte', await active());
await load({ mode: 'hof', started: true, day: 8, taler: 500, totalEarned: 2100, upgrades: { band: 2 }, music: 0, sound: 0, lang: L, story: STORY });
await on('Menu');
check((await active()) === 'Menu', 'ein alter Spielstand mitten im Hofladen beginnt im Titelbild', await active());
// 7. Mit `?titel` beginnt das Spiel immer im Titelbild (so laufen die älteren Tests).
await load(done, `${URL0}?titel`);
await on('Menu');
check((await active()) === 'Menu', 'mit ?titel beginnt auch ein fertiger Hofladen im Titelbild', await active());
await press('Menu', T.toMap); await mapReady();
check((await p.evaluate(`${M}.menuAt`)) === null, 'und die Karte zeigt "Zurück"');

const tbl = await p.evaluate(`({ missing: [...window.__i18n.missing], table: window.__i18n.checkTable() })`);
check(!tbl.missing.length && !tbl.table.length, 'Texte vollständig', JSON.stringify(tbl).slice(0, 300));
check(!errs.length, 'Keine Fehler', errs.slice(0, 3).join(' | '));
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' · ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
