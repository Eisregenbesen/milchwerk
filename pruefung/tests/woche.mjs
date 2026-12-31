// Version 0.50: die Wochenkarte (seit 0.99.2 eine eigene Tafel hinter dem Zettel „Heute“: Stempel, Belohnungen, neue Woche), die Saison
// (Saisonware mit mehr Talern, Saison-Deko in der Bau-Leiste) und die Namen der Wächter.
// node tests/woche.mjs <port|land> <de|en|es|ru>   (URL= für einen anderen Build)
// Der Kalender ist festgelegt: Die Seite sieht eine verschobene Uhr (Europe/Berlin). Die Regeln prüfen tests/kreis.ts
// und tests/kampf.ts ohne Browser.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { zettel } from './_zettel.mjs';
const [fmt = 'port', L = 'de'] = process.argv.slice(2);
const VW = fmt === 'port' ? 720 : 1280, VH = fmt === 'port' ? 1280 : 720;
const tag = `X${fmt[0]}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, info); if (!ok) fails.push(what); };
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
const M = `window.__game.scene.getScene('Map')`;
const B = `window.__game.scene.getScene('Battle')`;
const shop = (o) => ({ day: 1, stars: 30, seen: 15, taler: 0, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: 0, friends: {}, wishSeen: true, ...o });
// Seit 0.53 bekäme ein alter Stand ohne Geschichte einmal den Prolog angeboten. Darum geht es hier nicht: Er gilt als gesehen.
// Seit 0.54 gelten auch alle Jacki-Momente als gesehen: Sonst hielte eine Blase im Spieltag die Uhr an.
const STORY = { prolog: 'gesehen', later: 0, moments: ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel'], notes: [], cards: [], handover: 99 };
const v3 = (o) => ({ v: 3, mode: 'hof', shops: {}, stadt: 0, know: 15, news: 15, miles: [], started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, hubSeen: true, music: 0, sound: 0, lang: L, story: STORY, ...shop({}), ...o });
const sep = L === 'en' ? ',' : L === 'ru' ? ' ' : '.';
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
const has = (list, ...parts) => list.some((x) => parts.every((q) => x.includes(q)));
const T = {
  card: { de: 'Wochenkarte', en: 'Weekly card', es: 'Tarjeta semanal', ru: 'Карта недели' }[L],
  days: { de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] }[L],
  stamps: (n) => ({ de: `${n} Stempel`, en: `${n} stamps`, es: `${n} sellos`, ru: `Штампов: ${n}` }[L]),
  of: (a, z) => ({ de: `${a} von ${z}`, en: `${a} of ${z}`, es: `${a} de ${z}`, ru: `${a} из ${z}` }[L]),
  claim: { de: 'Abholen', en: 'Collect', es: 'Recoger', ru: 'Забрать' }[L],
  done: { de: 'Erledigt', en: 'Done', es: 'Hecho', ru: 'Готово' }[L],
  got: (t, k) => ({ de: `+${t} Taler und ${k} Kisten für den Bauhof`, en: `+${t} coins and ${k} crates for the builder’s yard`, es: `+${t} monedas y ${k} cajas para el almacén de obras`, ru: `+${t} тал. и ${k} ящ. для стройдвора` }[L]),
  winter: { de: 'Winter', en: 'Winter', es: 'Invierno', ru: 'Зима' }[L],
  bread: { de: 'Brot', en: 'Bread', es: 'Pan', ru: 'Хлеб' }[L],
  snowman: { de: 'Schneemann', en: 'Snowman', es: 'Muñeco de nieve', ru: 'Снеговик' }[L],
  silver: { de: 'Silbertruhe', en: 'Silver chest', es: 'Cofre de plata', ru: 'Серебряный сундук' }[L],
  rename: { de: 'Namen zu geben', en: 'give them a name', es: 'ponerle nombre', ru: 'дать ему имя' }[L],
};

// Montag, 7.12.2026, 12 Uhr in Berlin: Winter (Saisonware Brot, Saison-Deko Schneemann), erster Tag der Woche.
const MON = Date.UTC(2026, 11, 7, 11);
const DAY = 86400000;
const town = (o = {}, city = {}) => v3({
  stadt: 5000, mode: 'dorf', shops: { hof: shop({}) }, miles: ['hof-sterne', 'dorf-sterne'],
  // Der Lohn für das volle Blatt „Alle Milchdiebe“ (seit dem Sammeln) ist schon da, sonst käme beim Laden erst seine Tafel.
  sammeln: { blatt: ['gegner-dieb'] },
  city: {
    goals: [true, true, false, false, false, false, false], rampAt: MON,
    built: { bauernhaus: 4, wachhaus: 1, kuhweide: 1, baeckerei: 1 }, stock: { rohmilch: 6, brot: 6 }, made: { kuhweide: 0, baeckerei: 0 }, firstOrders: 3,
    orders: [{ items: { brot: 2 }, crate: { chain: 'holz', tier: 1 } }, { items: { rohmilch: 3 }, crate: { chain: 'holz', tier: 1 } }],
    kampf: { best: 12, stage: 13, seen: true },
    ...city,
  },
  ...o,
});

async function session(at) {
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, timezoneId: 'Europe/Berlin', locale: 'de-DE' });
  // Die Uhr der Seite ist verschoben: Sie läuft weiter, beginnt aber am gewünschten Tag.
  await ctx.addInitScript((at) => {
    const Real = Date;
    const off = at - Real.now();
    class Shifted extends Real {
      constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); }
      static now() { return Real.now() + off; }
    }
    window.Date = Shifted;
  }, at);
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
    mapReady: async () => { await p.waitForFunction(() => window.__game.scene.isActive('Map') && window.__game.scene.getScene('Map').sys.settings.status === 5, null, { timeout: 30000 }).catch(() => console.log('KARTE NOT FOUND')); await p.waitForTimeout(500); },
    texts: (what) => p.evaluate(`(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); if (o.list) o.list.forEach(walk); }; (${what} || []).forEach(walk); return out; })()`),
    cardTexts: () => h.texts(`${M}.card && ${M}.card.parts`),
    hubBtns: () => p.evaluate(`${M}.hubBtns`),
    hub: (kind, id) => p.evaluate(`${M}.hubBtns.find(b => b.kind === '${kind}' && b.id === '${id}') || null`),
    z: zettel(p),
    // Die Tafel der Wochenkarte (`window.__heute.wocheState`).
    woche: () => p.evaluate(() => JSON.parse(JSON.stringify(window.__heute.wocheState))),
    /** Texte der Tafel, die über ihren Rand ragen oder kleiner als `min` Spielpunkte sind. */
    lage: (min = VW < VH ? 16 : 14) => p.evaluate((min) => {
      const r = window.__heute.wocheState.rahmen, out = [];
      const walk = (o, d, k) => {
        const dd = Math.max(d, o.depth || 0);
        if (o.type === 'Text' && o.visible && o.text && dd >= 5003 && dd < 5900) {
          const bb = o.getBounds(), gr = parseFloat(o.style.fontSize) * o.scaleX * k;
          if (bb.x < r.x + 6 || bb.right > r.x + r.w - 6 || bb.y < r.y || bb.bottom > r.y + r.h || gr < min) out.push([o.text.slice(0, 40), Math.round(bb.x), Math.round(bb.right), Math.round(gr * 10) / 10]);
        }
        if (o.type === 'Container') o.list.forEach((c) => walk(c, dd, k * o.scaleX));
      };
      window.__game.scene.getScene('Map').children.list.forEach((o) => walk(o, 0, 1));
      return out;
    }, min),
    live: () => p.evaluate(`(() => { const s = window.__save(); return JSON.parse(JSON.stringify({ city: s.city, stadt: s.stadt })); })()`),
    missing: () => p.evaluate(() => [...window.__i18n.missing]),
    close: () => ctx.close(),
  };
  return h;
}

// ---------- 1. Montag im Winter: die Karte der Woche, die Saison ----------
console.log('== Wochenkarte ==');
let s = await session(MON);
let { p } = s;
console.log('Grafik:', await p.evaluate(() => window.__game.renderer.type === 2 ? 'webgl' : 'canvas'));
await s.load(town());
await s.mapReady();
let live = await s.live();
check(live.city.week && live.city.week.id === '2026-12-07' && live.city.week.days.length === 0, 'Die Karte der laufenden Woche ist angelegt', JSON.stringify(live.city.week));
await p.evaluate(`${M}.openHub('wuensche', false)`); await p.waitForTimeout(400);
let btns = await s.hubBtns();
let tabs = btns.filter(x => x.kind === 'tab');
check(tabs.length === 5 && !tabs.some(x => x.id === 'woche'), 'Das Auftragsbrett hat fünf Reiter, die Woche ist auf den Zettel umgezogen', tabs.map(x => x.id).join());
const tabBtns = await p.evaluate(`(() => { const out = []; const walk = (o, ox, oy) => { if (o.type !== 'Container') return; const t = o.list.find(c => c.type === 'Text'); if (o.input && t) out.push({ text: t.text, x: ox + o.x, w: o.width, k: +t.scaleX.toFixed(2), tw: Math.round(t.displayWidth) }); o.list.forEach(c => walk(c, ox + o.x, oy + o.y)); }; (${M}.card.parts || []).forEach(o => walk(o, 0, 0)); return out; })()`);
// Der Hilfe-Knopf „?“ (seit 0.66) ist kein Reiter.
const five = tabBtns.filter(x => x.text !== '?' && x.w < 200).slice(0, 5);
check(five.length === 5 && five.every(x => x.tw <= x.w - 8 && x.k >= 0.55) && five.every((x, i) => i === 0 || x.x - five[i - 1].x >= (x.w + five[i - 1].w) / 2), 'Alle fünf Reiter sind lesbar und überdecken sich nicht', JSON.stringify(five.map(x => [x.text, x.k])));
let tx = await s.cardTexts();
// Seit 0.63 bringt die Saisonware 30 % mehr (vorher 50 %).
check(has(tx, T.winter, T.bread) && has(tx, '30') && has(tx, T.snowman), 'Unter „Wünsche“ steht die Saison: Winter, Brot bringt 30 % mehr, Schneemann nur jetzt');
const inside = await p.evaluate(`(() => { const m = ${M}; const out = []; const walk = (o) => { if (o.type === 'Text') { const r = o.getBounds(); out.push(r.right <= m.scale.width + 1 && r.bottom <= m.scale.height + 1 && r.left >= -1); } if (o.list) o.list.forEach(walk); }; (m.card.parts || []).forEach(walk); return out.every(Boolean); })()`);
check(inside, 'Alle Texte am Brett liegen im Bild');
await s.shot('1_wuensche');
await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(300);
// Zur Wochenkarte geht es über den Zettel „Heute“, zurück auch.
const ze = await s.z.auf();
check(ze.zeilen[0].id === 'geschenk' && ze.zeilen[0].titel === T.card && /\b0\D+7$/.test(ze.zeilen[0].unter) && !ze.hits.some(x => x.id === 'woche'), 'Auf dem Zettel steht die Wochenkarte mit 0 von 7, zusammen mit dem Kärtchen des Tages (seit 0.99.54)', JSON.stringify(ze.texts.slice(-6)));
await s.z.los('geschenk');
let wk = await s.woche();
check(wk.open && !(await s.z.stand()).open && has(wk.texts, T.card) && T.days.every(d => wk.texts.includes(d)) && [3, 5, 7].every(n => wk.texts.includes(T.stamps(n))) && wk.texts.includes(T.of(0, 3)), 'Sieben Tage, drei Belohnungen, noch kein Stempel', JSON.stringify(wk.texts));
check(has(wk.texts, T.silver), 'Mit Wachhaus liegt bei der zweiten Belohnung eine Silbertruhe dabei');
check((await s.lage()).length === 0, 'Alle Texte der Wochenkarte passen und sind groß genug', JSON.stringify(await s.lage()));
await s.shot('1_woche_leer');
await s.tap(wk.hits.find(x => x.id === 'fertig')); await p.waitForTimeout(800);
check(!(await s.woche()).open && (await s.z.stand()).open, '„Fertig“ führt zurück zum Zettel');
await s.z.zu();

// Drei Stempel: ein Tag mit drei Sternen heute, dazu zwei Tage aus dem Speicher.
await s.load(town({}, { week: { id: '2026-12-07', days: [], claimed: 0 } }));
await s.mapReady();
const stamped = await p.evaluate(`(() => { const c = window.__city; return [c.weekStamp(c.src), c.weekStamp(c.src), window.__save().city.week.days.join()]; })()`);
check(stamped[0] === true && stamped[1] === false && stamped[2] === '2026-12-07', 'Ein Tag mit drei Sternen stempelt den Montag, aber nur einmal', JSON.stringify(stamped));

// ---------- 2. Donnerstag: vier Stempel, die erste Belohnung liegt bereit ----------
await s.close();
s = await session(MON + 3 * DAY); p = s.p;
await s.load(town({}, { week: { id: '2026-12-07', days: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'], claimed: 0 } }));
await s.mapReady();
await p.evaluate(`${M}.openHub('auftraege', false)`); await p.waitForTimeout(400);
tx = await s.cardTexts();
// Donnerstag, 10.12.: Frühling, die Saisonware ist Rohmilch (3 Stück zu 5 Talern, mit Bonus seit 0.63 20 statt 15, vorher 23).
check(tx.includes('+20') && tx.includes('+30'), 'Frühling: Der Auftrag mit Rohmilch bringt 30 % mehr Taler, der mit Brot nicht', JSON.stringify(tx.filter(x => x.startsWith('+'))));
await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(300);
check((await s.z.knopf()).rot, 'Eine Belohnung wartet: Die Zahl am Knopf „Heute“ ist rot');
await s.z.los('geschenk');
wk = await s.woche();
const go = wk.hits.find(x => x.id === 'holen0');
check(!!go && wk.hits.filter(x => x.id.startsWith('holen')).length === 1 && wk.texts.includes(T.of(4, 5)) && wk.texts.includes(T.of(4, 7)), 'Vier Stempel: Die erste Belohnung lässt sich abholen, die anderen zeigen den Stand', JSON.stringify(wk.texts.filter(x => /\d/.test(x))));
check((await s.lage()).length === 0, 'Alle Texte passen, auch neben dem Knopf „Abholen“', JSON.stringify(await s.lage()));
await s.shot('2_woche_bereit');
let before = await s.live();
// Zweimal schnell hintereinander: Ausgezahlt wird nur einmal.
if (go) { await s.tap(go); await s.tap(go); await p.waitForTimeout(700); }
live = await s.live();
const crates = (c) => c.board.filter(x => x && x.chain === 'ziegel' && x.tier === 2).length;
check(live.city.week.claimed === 1 && live.stadt === before.stadt + 400 && crates(live.city) === crates(before.city) + 3 && live.city.tally.week === 1, 'Abgeholt: 3 Kisten der neuesten Kette und 200 Taler (seit 0.63, vorher 300) mal Preisfaktor des Viertels', JSON.stringify([live.stadt - before.stadt, crates(live.city)]));
wk = await s.woche();
check(wk.texts.includes(T.done) && wk.texts.includes(T.got(num(400), 3)) && !wk.hits.some(x => x.id.startsWith('holen')), 'Danach hat die Zeile einen Haken, und oben steht, was es gab', JSON.stringify(wk.texts.slice(-3)));
check((await s.lage()).length === 0, 'Alle Texte passen nach dem Abholen', JSON.stringify(await s.lage()));
await s.shot('3_woche_abgeholt');
await p.keyboard.press('Escape'); await p.waitForTimeout(700);
check(!(await s.woche()).open && (await s.z.stand()).open, 'Escape führt zurück zum Zettel');
await s.z.zu();

// Die Bau-Leiste: Im Frühling gibt es Narzissen, keinen Schneemann.
await p.evaluate(`${M}.closeCard(false)`); await p.waitForTimeout(200);
await p.evaluate(`${M}.enterBuild()`); await p.waitForTimeout(600);
// Die Leiste zeigt nur, was gerade sichtbar ist: ganz nach rechts schieben.
const bar = async () => { await p.evaluate(`(() => { const m = ${M}; m.barScroll = -99999; m.drawBarNow(); })()`); await p.waitForTimeout(400); return p.evaluate(`${M}.shopAt.map(x => x.id)`); };
const ids = await bar();
check(ids.includes('narzissen') && !ids.includes('schneemann') && !ids.includes('kuerbisse') && !ids.includes('sonnenschirm'), 'In der Bau-Leiste steht die Saison-Deko dieser Jahreszeit, die anderen nicht', ids.join());
await s.shot('4_leiste');
// Die anderen Jahreszeiten: Die Uhr der Karte lässt sich stellen. Jede bringt ihr Stück mit Bild in die Leiste.
const seasons = [['sommer', 'sonnenschirm', 2], ['herbst', 'kuerbisse', 5], ['winter', 'schneemann', 7]];
for (const [se, id, day] of seasons) {
  await p.evaluate(`(() => { window.__town.clock = () => new Date(2026, 11, ${day}, 12); const m = ${M}; m.exitBuild(); m.enterBuild(); })()`); await p.waitForTimeout(500);
  const got = await bar();
  const tex = await p.evaluate(`!!${M}.bilder.paket.bild['deko_${id}']`);
  check(got.includes(id) && got.filter(x => ['narzissen', 'sonnenschirm', 'kuerbisse', 'schneemann'].includes(x)).length === 1 && tex, `${se}: in der Leiste steht ${id}, mit Bild`, got.join());
  await s.shot(`4_leiste_${se}`);
}
// Kaufen und aufstellen: Der Schneemann kostet Taler aus der Stadtkasse und kommt in die Chronik.
const snow = await p.evaluate(`${M}.shopAt.find(x => x.id === 'schneemann') || null`);
before = await s.live();
if (snow) { await s.tap(snow); await p.waitForTimeout(400); }
const pickNow = await p.evaluate(`${M}.probeBuild().pick`);
check(!!snow && !!pickNow, 'Ein Tipp auf den Schneemann wählt ihn zum Aufstellen', JSON.stringify([snow, pickNow]));
const free = await p.evaluate(`${M}.probeBuild().free`);
if (free) {
  await p.evaluate(`${M}.setView(${(free.c + 0.5) * 96}, ${(free.r + 0.5) * 96}, 1)`); await p.waitForTimeout(400);
  await s.tap(await p.evaluate(`${M}.toScreen(${(free.c + 0.5) * 96}, ${(free.r + 0.5) * 96})`)); await p.waitForTimeout(600);
}
live = await s.live();
check(!!free && live.city.built.schneemann === 1 && live.stadt === before.stadt - 200 && live.city.town.placed.some(h => h.id === 'schneemann') && live.city.album.schneemann === 1, 'Ein Tipp auf ein freies Feld kauft ihn für 200 Taler und stellt ihn auf, die Chronik zählt ihn', JSON.stringify([live.city.built.schneemann, before.stadt - live.stadt, live.city.album.schneemann]));
await p.evaluate(`(() => { ${M}.exitBuild(); })()`); await p.waitForTimeout(500);
await s.shot('4_schneemann');
await p.evaluate(`(() => { window.__town.clock = () => new Date(); })()`);

// ---------- 3. Namen der Wächter ----------
console.log('== Namen der Wächter ==');
await s.load(town({}, { built: { bauernhaus: 10, wachhaus: 1, kuhweide: 1, baeckerei: 1 } }));
await s.mapReady();
await p.evaluate(() => window.__game.scene.getScene('Map').scene.start('Battle'));
await p.waitForFunction(() => window.__game.scene.isActive('Battle') && window.__game.scene.getScene('Battle').sys.settings.status === 5, null, { timeout: 20000 }).catch(() => console.log('WACHE NOT FOUND'));
await p.waitForTimeout(600);
let tags = await p.evaluate(`${B}.guardTags.map(t => t.text)`);
check(tags.length >= 2 && tags[0] === 'Alma' && tags[1] === 'Bruno', 'Auf der Bühne stehen die Namen unter den Wächtern', tags.join());
const tagsIn = await p.evaluate(`${B}.guardTags.every(t => { const r = t.getBounds(); return r.left >= 0 && r.right <= ${B}.scale.width && r.bottom <= ${B}.scale.height; })`);
check(tagsIn, 'Die Namen liegen im Bild');
await s.shot('5_buehne');
await p.evaluate(`${B}.gearSheet()`); await p.waitForTimeout(400);
let sheet = await s.texts(`${B}.sheetObjs`);
check(has(sheet, T.rename) && sheet.includes('Alma') && sheet.includes('Bruno'), 'Die Tafel zeigt die Namen und sagt, wie man sie ändert', JSON.stringify(sheet.slice(0, 6)));
await s.shot('6_tafel');
let zone = await p.evaluate(`${B}.guardZones.find(z => z.i === 1)`);
await s.tap(zone); await p.waitForTimeout(300);
let input = await p.$('input[type=text]');
check(!!input && (await input.inputValue()) === 'Bruno' && (await input.getAttribute('maxlength')) === '12', 'Ein Tipp auf den Wächter öffnet ein Feld mit seinem Namen (höchstens 12 Zeichen)');
if (input) { await input.fill('Zenzi <3'); await s.shot('7_eingabe'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
live = await s.live();
sheet = await s.texts(`${B}.sheetObjs`);
tags = await p.evaluate(`${B}.guardTags.map(t => t.text)`);
check(live.city.kampf.names[1] === 'Zenzi 3' && sheet.includes('Zenzi 3') && tags.includes('Zenzi 3') && !(await p.$('input[type=text]')), 'Enter übernimmt den aufgeräumten Namen: auf der Tafel, auf der Bühne und im Spielstand', JSON.stringify([live.city.kampf.names, tags]));
zone = await p.evaluate(`${B}.guardZones.find(z => z.i === 1)`);
await s.tap(zone); await p.waitForTimeout(300);
input = await p.$('input[type=text]');
if (input) { await input.fill('Quatsch'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
check((await s.live()).city.kampf.names[1] === 'Zenzi 3' && !(await p.$('input[type=text]')), 'Escape verwirft die Eingabe');
zone = await p.evaluate(`${B}.guardZones.find(z => z.i === 1)`);
await s.tap(zone); await p.waitForTimeout(300);
input = await p.$('input[type=text]');
if (input) { await input.fill(''); await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
live = await s.live();
check(live.city.kampf.names.length === 0 && (await p.evaluate(`${B}.guardTags.map(t => t.text)`)).includes('Bruno'), 'Ein leerer Name stellt den alten wieder her', JSON.stringify(live.city.kampf.names));
// Schließen räumt das Feld weg.
zone = await p.evaluate(`${B}.guardZones.find(z => z.i === 0)`);
await s.tap(zone); await p.waitForTimeout(300);
const closeBtn = await p.evaluate(`(() => { const c = ${B}.sheetObjs.find(o => o.name === 'sheetClose'); return c ? { x: c.x, y: c.y } : null; })()`);
if (closeBtn) { await s.tap(closeBtn); await p.waitForTimeout(500); }
if (await p.evaluate(`${B}.sheetObjs.length`)) { const c2 = await p.evaluate(`(() => { const c = ${B}.sheetObjs.find(o => o.name === 'sheetClose'); return c ? { x: c.x, y: c.y } : null; })()`); if (c2) { await s.tap(c2); await p.waitForTimeout(500); } }
check(!(await p.$('input[type=text]')) && (await p.evaluate(`${B}.sheetObjs.length`)) === 0, 'Mit der Tafel verschwindet auch das Eingabefeld');
check((await s.missing()).length === 0, 'Kein Text ohne Übersetzung', JSON.stringify(await s.missing()));
check((await p.evaluate(() => window.__i18n.checkTable())).length === 0, 'Die Übersetzungstabellen sind vollständig');

// ---------- 4. Der nächste Montag: Die vergessene Belohnung kommt von selbst, eine neue Karte beginnt ----------
console.log('== Neue Woche ==');
await s.close();
s = await session(MON + 7 * DAY); p = s.p;
const full = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
await s.load(town({}, { week: { id: '2026-12-07', days: full, claimed: 2 }, kampf: { best: 12, stage: 13, seen: true, chests: [0, 0, 0, 0] } }));
await s.mapReady();
live = await s.live();
check(live.city.week.id === '2026-12-14' && live.city.week.days.length === 0 && live.city.week.claimed === 0 && live.city.kampf.chests[2] === 1 && live.stadt === 5000 + 4000 && live.city.tally.weekFull === 1,
  'Am Montag beginnt eine neue Karte, die dritte Belohnung der alten Woche ist ausgezahlt (Goldtruhe, seit 0.63 2.000 Taler mal Preisfaktor)', JSON.stringify([live.city.week, live.city.kampf.chests, live.stadt]));
await s.z.los('geschenk');
wk = await s.woche();
check(wk.open && wk.texts.includes(T.of(0, 3)) && !wk.hits.some(x => x.id.startsWith('holen')), 'Die neue Karte ist leer');
await s.shot('8_neue_woche');
// Ein Stand von vor 0.50 (ohne Wochenkarte) lädt ohne Fehler und bekommt eine Karte.
await s.load(town({}, {}));
await s.mapReady();
live = await s.live();
check(live.city.week && live.city.week.id === '2026-12-14' && live.city.tally.week === 0, 'Ein Stand von vor 0.50 bekommt eine leere Karte');
check((await s.missing()).length === 0, 'Kein Text ohne Übersetzung (neue Woche)', JSON.stringify(await s.missing()));

console.log('errors', JSON.stringify(errs.slice(0, 5)));
check(errs.length === 0, 'Keine Fehler');
console.log(fails.length ? `${fails.length} FEHLER: ${fails.join(' | ')}` : 'ALLES OK');
await b.close();
process.exit(fails.length ? 1 : 0);
