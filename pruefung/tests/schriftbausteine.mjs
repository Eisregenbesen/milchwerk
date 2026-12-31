// Bausteine für lesbare Schrift (seit 0.99.53), mit stehender Uhr im fertigen Spiel:
// 1. fitLesbar: erst der kurze Name, dann zwei Zeilen, dann kleiner bis zur kleinsten lesbaren Schrift, zuletzt „…“. Auch wiederholt.
//    Was nach dem Verkleinern genau passt, bleibt ganz, auch wenn beim Rechnen ein winziger Rest übrig ist.
// 2. Knöpfe: ohne neue Werte wie immer, mit `greif` nur eine höhere Tippfläche.
// 3. Schwebetexte: im Bild, im Laden nie aufeinander, gleiche Art binnen einer halben Sekunde zählt weiter, der Vorrat bleibt sauber.
// 4. Verkauf: höchstens zwei Zeilen mit Zuschlägen, die Summe stimmt. Münzen und Ware fliegen dahinter, ein neuer Bestellzettel liegt darüber.
// 5. Meldung: Ein langer Satz macht das Schild erst breiter, dann höher. Jeder Satz, den das Spiel so zeigt, steht ganz da, nie mit „…“.
//    Frau Ilses Wunsch im Hofladen steht ganz in einer Blase, bis man tippt, auch nach dem Drehen.
// 6. Kurze Namen: jede Ware passt neben die Zahl am Regal (159 Punkte), jeder Markt an seine Rampe (74 Punkte).
//   node tests/schriftbausteine.mjs <port|land> <de|en|es|ru>     Endet mit „ALLES OK“.
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { schilder, messe } from './_schilder.mjs';

const [form = 'port', L = 'de'] = process.argv.slice(2);
const P = form === 'port';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const p = await browser.newPage({ viewport: P ? { width: 390, height: 844 } : { width: 844, height: 390 } });
const errs = [];
const fails = [];
const check = (ok, was, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', was, ok ? '' : JSON.stringify(info)); if (!ok) fails.push(was); };
p.on('pageerror', (e) => errs.push(String(e)));
await p.goto((process.env.URL || new URL('../dist-single/index.html', import.meta.url).href) + '?titel', { timeout: 120000 });
await p.waitForFunction(() => window.__game?.scene.isActive('Menu') && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });
await p.evaluate((L) => {
  const sv = __save();
  __game.loop.sleep();
  // Phaser misst seine Bewegungen an Date.now: Beide Uhren laufen nur mit `bild`.
  let t = performance.now(), jetzt = Date.now();
  Date.now = () => jetzt;
  window.bild = (n = 1, ms = 50) => { for (let i = 0; i < n; i++) { jetzt += ms; __game.step(t += ms, ms); } };
  Object.assign(sv, { lang: L, started: true, day: 19, stars: 20, level: 6, xp: 2000, taler: 5000, news: 15, know: 15, seen: 15, newSorts: [], wishSeen: true, tutDone: true, sound: 0, music: 0, hubSeen: true, miles: ['hof-sterne'], calm: false, eventDay: 19, eventId: '', mode: 'hof', stock: { vollmilch: [9, 9, 9, 9] } });
  sv.story.prolog = 'gesehen';
  sv.story.handover = 99;
  sv.story.moments = __story.MOMENTS.map((m) => m.id);
  sv.lern.da = [...sv.story.moments];
  sv.erfolge = [...__schmuck.erfolgeIds];
  sv.look.peek = sv.look.told = 99;
  window.S = __schrift;
  __game.scene.getScene('Menu').scene.start('Game', {});
  bild(30);
  window.l = __game.scene.getScene('Game');
  // Der Laden steht: Es kommt nichts von selbst dazu.
  for (let i = 0; i < 7; i++) { l.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input)?.emit('pointerdown', l.input.activePointer); bild(3); }
  Object.assign(l, { orderIn: 1e9, deliveryIn: 1e9, vorIn: 1e9, inspectAt: Infinity });
  l.running = false;
  bild(60);
}, L);
const G = (fn, a) => p.evaluate(fn, a);

// ---------- 1. fitLesbar ----------
const MIN = P ? 20.4 : 16;
const f = await G(() => {
  const mass = (t) => ({ text: t.text, w: t.displayWidth, h: t.displayHeight, px: parseFloat(t.style.fontSize) * t.scaleX, wrap: t.style.wordWrapWidth ?? null, zeilen: t.style.wordWrapWidth ? t.getWrappedText().length : 1 });
  const neu = (text, max, o) => { const t = S.label(l, 0, 0, text, 26); const r = mass(S.fitLesbar(t, max, o)); t.destroy(); return r; };
  const lang = 'Butterkuchen mit Mandeln';
  const t = S.label(l, 0, 0, lang, 26);
  const voll = t.width;
  const mal = [];
  S.fitLesbar(t, voll * 0.7, { zeilen: 2 }); mal.push(mass(t));
  t.setText('Milch'); S.fitLesbar(t, voll * 0.7, { zeilen: 2 }); mal.push(mass(t));
  t.setText(lang); S.fitLesbar(t, voll * 0.4); mal.push(mass(t));
  t.setText('Milch'); S.fitLesbar(t, voll * 0.7); mal.push(mass(t));
  t.destroy();
  const klein = S.label(l, 0, 0, lang, 10); const px = parseFloat(klein.style.fontSize);
  S.fitLesbar(klein, klein.width * 0.5); const k = { ...mass(klein), vorher: px }; klein.destroy();
  // Bei etwa jeder zehnten Breite ist Breite mal Verkleinerung um einen winzigen Rest größer als der Platz (577 auf 300).
  const rest = { faelle: 0, ab: [] };
  for (const wort of ['Гастроном деликатесов', lang]) {
    const x = S.label(l, 0, 0, wort, 50), w = x.width;
    for (let max = Math.ceil(w * 0.5); max < w; max++) {
      if (!((max / w) * w > max)) continue;
      rest.faelle++;
      S.fitLesbar(x.setText(wort), max);
      if (x.text !== wort) rest.ab.push([w, max, x.text]);
    }
    x.destroy();
  }
  return { rest, voll, passt: neu(lang, voll + 5), kurz: neu(lang, voll * 0.6, { kurz: 'Kuchen' }), zwei: neu(lang, voll * 0.7, { zeilen: 2 }), kleiner: neu(lang, voll * 0.9), punkte: neu(lang, voll * 0.4), mal, k };
});
const drin = (m, max) => m.w <= max + 0.6 && m.px >= MIN - 0.05;
check(f.passt.text === 'Butterkuchen mit Mandeln' && f.passt.px >= 26, 'fitLesbar: Was passt, bleibt', f.passt);
check(f.kurz.text === 'Kuchen' && drin(f.kurz, f.voll * 0.6), 'fitLesbar: Der kurze Name kommt vor dem Schrumpfen', f.kurz);
check(f.zwei.zeilen === 2 && f.zwei.text === 'Butterkuchen mit Mandeln' && f.zwei.px >= 26 && drin(f.zwei, f.voll * 0.7), 'fitLesbar: Zwei Zeilen in voller Größe, der Wortlaut bleibt', f.zwei);
check(f.kleiner.text === 'Butterkuchen mit Mandeln' && f.kleiner.px < 26 && drin(f.kleiner, f.voll * 0.9), 'fitLesbar: Ein wenig zu breit wird kleiner', f.kleiner);
check(f.rest.faelle > 5 && !f.rest.ab.length, 'fitLesbar: Was genau passt, wird nicht abgeschnitten', f.rest);
check(f.punkte.text.endsWith('…') && f.punkte.text.length > 4 && drin(f.punkte, f.voll * 0.4), 'fitLesbar: Zuletzt „…“, nie unter der kleinsten Schrift', f.punkte);
check(f.mal[0].zeilen === 2 && f.mal[1].text === 'Milch' && f.mal[1].px >= 26 && f.mal[2].wrap === null && f.mal[2].text.endsWith('…') && f.mal[3].text === 'Milch' && f.mal[3].px >= 26 && f.mal[3].wrap === null, 'fitLesbar: Wiederholt bleibt nichts vom letzten Mal hängen', f.mal);
check(f.k.px >= f.k.vorher - 0.01, 'fitLesbar: Zu klein gesetzte Schrift schrumpft nicht noch weiter', f.k);

// ---------- 2. Knöpfe ----------
const k = await G(() => {
  const bau = (o) => {
    const b = o ? S.button(l, 300, 300, 200, 44, 'Vollbild beenden bitte', () => { window.getippt = (window.getippt ?? 0) + 1; }, 0x4a90d9, o) : S.button(l, 300, 300, 200, 44, 'Vollbild beenden bitte', () => 0);
    const t = b.box.list[1], r = b.box.input.hitArea;
    const treffer = (dy) => b.box.input.hitAreaCallback(r, b.box.displayOriginX, b.box.displayOriginY + dy, b.box);
    const m = { text: t.text, px: parseFloat(t.style.fontSize), w: t.displayWidth, scale: t.scaleX, kasten: [b.box.width, b.box.height], hoch: r.height, breit: r.width, oben: treffer(-36), daneben: treffer(-39), mitte: treffer(0) };
    b.setText('Los'); m.kurz = b.box.list[1].text;
    b.setText('Vollbild beenden bitte'); m.wieder = b.box.list[1].text;
    b.resize(420, 44); m.gross = b.box.list[1].text;
    b.box.destroy();
    return m;
  };
  return { alt: bau(), greif: bau({ greif: 74 }), schrift: bau({ schrift: 24 }) };
});
check(k.alt.hoch === 44 && !k.alt.oben && k.alt.mitte && k.alt.text === 'Vollbild beenden bitte', 'Knopf ohne neue Werte wie immer', k.alt);
check(k.greif.hoch === 74 && k.greif.breit === 200 && k.greif.oben && !k.greif.daneben && k.greif.kasten.join() === '200,44' && k.greif.scale === k.alt.scale && k.greif.px === k.alt.px, 'Knopf mit `greif`: nur die Tippfläche ist 74 hoch, mittig', k.greif);
check(k.schrift.px >= 24 && k.schrift.px * k.schrift.scale >= MIN - 0.05 && k.schrift.kurz === 'Los' && k.schrift.wieder === k.schrift.text && k.schrift.gross === 'Vollbild beenden bitte', 'Knopf mit `schrift`: nie winzig, und nach dem Verbreitern steht wieder alles da', k.schrift);

// ---------- 3. Schwebetexte ----------
const s = await G(() => {
  const W = l.scale.width;
  const texte = () => l.children.list.filter((o) => o.type === 'Text' && o.depth === 3000 && o.alpha > 0);
  const mass = (t) => { const b = t.getBounds(); return { text: t.text, x: b.x, r: b.right, y: t.y, alpha: t.alpha, px: parseFloat(t.style.fontSize) * t.scaleX }; };
  const r = {};
  bild(30);
  S.floatText(l, 2, 500, 'Fach voll, der Rest liegt bereit', '#b35a1f', 17);
  S.floatText(l, W - 2, 700, 'Fach voll, der Rest liegt bereit', '#b35a1f', 17);
  r.rand = texte().map(mass);
  r.W = W;
  bild(30);
  r.leer = texte().length;
  for (let i = 0; i < 4; i++) S.floatText(l, 300, 600, 'Entsorgt', '#5d7d5d', 18);
  r.stapel = texte().map((t) => t.y);
  bild(30);
  const bau = (n, sum) => (n > 1 ? S.kut('Schnäppchen ×{0} +{1}', n, sum) : `+${sum}`);
  S.sammelText(l, 'bargain', 300, 600, 90, bau, '#00838f', 17); r.eins = texte().map(mass);
  bild(6); S.sammelText(l, 'bargain', 320, 610, 100, bau, '#00838f', 17); S.sammelText(l, 'sauer', 300, 800, 5, bau, '#c62828', 20);
  bild(6); r.vorher = texte().map(mass);
  S.sammelText(l, 'bargain', 310, 620, 100, bau, '#00838f', 17); r.drei = texte().map(mass);
  bild(12); S.sammelText(l, 'bargain', 300, 600, 7, bau, '#00838f', 17); r.neu = texte().map(mass);
  bild(40); r.weg = texte().length;
  // Der abgelegte Text gehört längst jemand anderem: Eine neue Sammlung fasst ihn nicht an.
  S.floatText(l, 300, 600, 'Entsorgt', '#5d7d5d', 17); S.sammelText(l, 'bargain', 300, 900, 3, bau, '#00838f', 17); r.vorrat = texte().map((t) => t.text).sort();
  bild(40);
  return r;
});
check(s.rand.length === 2 && s.rand.every((t) => t.x >= 7.5 && t.r <= s.W - 7.5 && t.px >= MIN - 0.05), 'Schwebetext am Rand bleibt ganz im Bild und ist lesbar', s.rand);
check(s.leer === 0, 'Danach ist er weg', s.leer);
check(new Set(s.stapel).size === 4 && s.stapel.every((y, i) => i === 0 || Math.abs(y - s.stapel[i - 1]) >= 26), 'Vier auf einmal stehen übereinander statt aufeinander', s.stapel);
check(s.eins.length === 1 && s.eins[0].text === '+90', 'Sammeln: der erste steht allein', s.eins);
check(s.drei.length === 2 && s.drei.some((t) => /×3 \+290$/.test(t.text) && t.alpha === 1 && Math.abs(t.y - 600) < 1), 'Sammeln: drei gleiche werden ein Text mit Anzahl und Summe, die Bewegung beginnt neu', s.drei);
check(s.neu.some((t) => t.text === '+7') && s.neu.some((t) => /×3 \+290$/.test(t.text)), 'Sammeln: nach einer halben Sekunde kommt ein neuer', s.neu);
check(s.weg === 0 && s.vorrat.join('|') === '+3|Entsorgt', 'Sammeln: Abgelegtes wird nicht mehr angefasst', [s.weg, s.vorrat]);

// ---------- 4. Verkauf ----------
const v = await G(() => {
  const W = l.scale.width;
  const zusatz = [['Hausgemacht +974', '#855309'], ['Bio +74', '#386022'], ['Gereift +6', '#754605'], ['Ordnungsbonus +122', '#80510a']];
  for (const o of l.orders) if (o) o.patience = o.max = 1e6;
  const alt = l.orders.find(Boolean) ?? l.addOrder({ slot: 0, kind: 'normal', counts: [[l.shelves[0].product, 1]], pay: 68, max: 1e6, patience: 1e6, title: 'Bestellung', face: 'face_0' });
  bild(10);
  l.children.depthSort();
  S.verkaufsAnzeige(l, alt.box.x, alt.box.y, 3677, zusatz);
  l.earn(3677, { x: alt.box.x, y: alt.box.y });
  const bon = l.children.getByName('verkauf');
  // So liegt es gleich im Bild: die Liste der Szene, nach der Tiefe sortiert.
  const platz = (o) => { l.children.depthSort(); return l.children.list.indexOf(o); };
  const flug = l.children.list.filter((o) => o.name === 'flug');
  bild(1);
  const vorn = flug.length > 2 && flug.every((o) => platz(o) < platz(bon)) && platz(alt.box) < platz(bon) && bon.depth > 1600;
  const texte = bon.list.filter((o) => o.type === 'Text').map((o) => ({ text: o.text, px: parseFloat(o.style.fontSize) * o.scaleX }));
  // Erst kommt ein Zettel an einem anderen Platz, dann der an seinem.
  const zettel = (slot) => l.addOrder({ slot, kind: 'normal', counts: [[l.shelves[0].product, 1]], pay: 68, max: 1e6, patience: 1e6, title: 'Bestellung', face: 'face_0' });
  const fern = [0, 1, 2].find((i) => i !== alt.slot && !l.orders[i]) ?? [0, 1, 2].find((i) => i !== alt.slot);
  zettel(fern);
  const bleibt = bon.depth > 3200;
  bild(1);
  const neu = zettel(alt.slot);
  bild(1);
  const r = { texte, vorn, bleibt, folge: platz(alt.box) < platz(bon) && platz(bon) < platz(neu.box), soll: S.kut('Weitere Extras +{0}', 202) };
  bild(40);
  S.verkaufsAnzeige(l, 20, 500, 99, [['Ordnungsbonus +122', '#80510a']]);
  const b = l.children.getByName('verkauf'); b.setScale(1);
  r.links = b.getBounds().x; r.eine = b.list.filter((o) => o.type === 'Text').length;
  bild(40);
  r.rest = !!l.children.getByName('verkauf');
  return r;
});
check(v.texte.length === 3 && v.texte[1].text === 'Hausgemacht +974' && v.texte[2].text === v.soll, 'Verkauf: höchstens zwei Zuschläge, der Rest zusammengezählt', v.texte);
check(v.texte.every((t) => t.px >= MIN - 0.05), 'Verkauf: alle Zeilen lesbar', v.texte);
check(v.vorn, 'Verkauf: Münzen und Ware fliegen hinter dem Betrag', v);
check(v.bleibt && v.folge, 'Verkauf: über dem alten Zettel, unter dem neuen an seinem Platz', v);
check(v.links >= 7.5 && v.eine === 2 && !v.rest, 'Verkauf: bleibt im Bild und räumt sich weg', v);

// ---------- 5. Meldung ----------
const LANG = 'Bald im Laden: Der kleine Helfer sammelt das Leergut für dich ein und bringt es gleich zurück in den Keller';
const m = await G((LANG) => {
  __game.scene.getScene('Game').scene.start('Bauhof', { quiet: true });
  bild(20);
  const b = __game.scene.getScene('Bauhof');
  const r = [];
  for (const text of ['Kurz', 'Bald im Laden: Der kleine Helfer sammelt', LANG]) {
    for (let i = 0; i < 400 && (__feier.laeuft(b) || b.children.getByName('meldung')); i++) bild(5);
    __feier.melde(b, { head: 'Belohnung', text, bild: 'medal', name: 'meldung' });
    let box = null;
    for (let i = 0; i < 200 && !(box = b.children.getByName('meldung')); i++) bild(1);
    if (!box) { r.push(null); continue; }
    bild(16);
    const g = box.getBounds(), t = box.list.filter((o) => o.type === 'Text');
    r.push({ breit: box.width, hoch: box.height, text: t[1].text, x: g.x, r: g.right, oben: g.y, unten: g.bottom, W: b.scale.width, H: b.scale.height, px: t.map((o) => parseFloat(o.style.fontSize) * o.scaleX * box.scaleX), schrift: t.map((o) => { const q = o.getBounds(); return [q.y, q.bottom, q.right]; }), kasten: [box.y - box.height / 2, box.y + box.height / 2, box.x + box.width / 2] });
    box.emit('pointerdown'); bild(20);
  }
  return r;
}, LANG);
// Hochkant ist ein Schild so hoch wie eine Tippfläche, denn ein Tipp schickt es weg (seit 0.99.54).
const HOCH = P ? 74 : 68;
check(m[0]?.breit === 440 && m[0].hoch === HOCH && m[1]?.breit > 440 && m[1].hoch === HOCH, 'Meldung: ein längerer Satz bekommt ein breiteres Schild', m);
check(m[2]?.hoch === HOCH + 30 && m[2].breit > m[1].breit && m[2].text === LANG, 'Meldung: ein sehr langer Satz dazu eine zweite Zeile, ungekürzt', m[2]);
check(m.every((x) => x && x.x >= 10 && x.r <= x.W - 10 && x.unten <= x.H + 4 && x.px.every((n) => n >= MIN - 0.05)), 'Meldung: ganz im Bild und lesbar', m);
check(m.every((x) => x && x.schrift.every((q) => q[0] >= x.kasten[0] - 1 && q[1] <= x.kasten[1] + 1 && q[2] <= x.kasten[2] - 4)), 'Meldung: die Schrift bleibt auf dem Schild', m);

// Jeder Satz an jedem Platz. Die Feier des Tagesabschlusses gibt es nur mit Geschichte, `?titel` hat sie abgeschaltet.
await G(() => { __story.storyConfig.on = true; });
const saetze = await schilder(L);
check(saetze.ueberall.length > 80 && saetze.abend.length > saetze.ueberall.length + 25, 'Schilder: alle Sätze gefunden', [saetze.ueberall.length, saetze.abend.length]);
const tag = { rank: 3, total: 20, stars: 2, sahne: 0, stadt: 0, sorted: 12, tidy: 8, wrong: 0, served: 9, bonusSales: 4, missed: 1, soured: 0, made: 0, homemadeSold: 0, leftSour: 0, earned: 200, bestCombo: 8, bonus: 20, penalty: 0, lost: 0, rent: 0, pfand: 0, untidy: 0, kasse: 0, korb: 0, wishes: 0, wishTotal: 0, inspect: 0, goal: 0, goalBonus: 0, bioSold: 0, bioSour: 0, seal: 0, xp: 10, newSorts: [], auto: 0 };
const auf = (sc, daten = {}) => G(([sc, daten]) => {
  __game.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor').scene.start(sc, daten);
  for (let i = 0; i < 400 && !(__game.scene.isActive(sc) && !__feier.laeuft(__game.scene.getScene(sc)) && !__game.scene.getScene(sc).feier?.laeuft); i++) bild(3);
  bild(5);
  return __game.scene.isActive(sc);
}, [sc, daten]);
for (const [name, sc, daten, liste] of [
  ['Tagesabschluss', 'Shop', tag, saetze.abend], ['Besuch im Laden', 'Shop', { ...tag, visit: true, stars: 0 }, saetze.ueberall],
  ['Karte', 'Map', {}, saetze.ueberall], ['Bauhof', 'Bauhof', { quiet: true }, saetze.ueberall], ['Milchwache', 'Battle', {}, saetze.ueberall],
  ['Sahne-Laden', 'Sahne', {}, saetze.ueberall], ['Hauptmenü', 'Menu', {}, saetze.ueberall],
]) {
  const da = await auf(sc, daten);
  const r = await G(messe, [sc, liste]);
  check(da && !r.gekuerzt.length && !r.klein.length, `Schilder: jeder Satz steht ganz und lesbar da (${name})`, r);
}

// ---------- Frau Ilse ----------
await G(() => { const sv = __save(); sv.stars = 15; sv.miles = []; sv.plus.leben.kapitel = 0; delete sv.shops.dorf; });
await auf('Shop', { ...tag, total: 15 });
const ilse = () => G(() => {
  const s = __game.scene.getScene('Shop');
  const b = __story.bubbles().find((x) => x.scene === s && x.container.name === 'ilses-wunsch');
  if (!b) return null;
  const k = b.container.list.find((o) => o.type === 'Zone').getBounds(), t = b.text.getBounds();
  const sterne = Math.max(...s.feier.sterne.map((x) => x.bild.getBounds().bottom));
  return { satz: b.pages.join(' '), seiten: b.pages.length, wer: b.who, px: parseFloat(b.text.style.fontSize) * b.text.scaleX, unten: k.bottom, oben: k.y, kasse: s.feier.kasseText.getBounds().y, sterne, im: t.x > k.x && t.right < k.right && t.y > k.y && t.bottom < k.bottom, W: s.scale.width };
});
const SATZ = { de: 'Ein Stück Butter, bitte. Wie gern würde ich die wieder bei uns im Dorf kaufen!', en: 'Some butter, please. I wish we could buy it in the village again!', es: 'Un poco de mantequilla, por favor. ¡Ojalá pudiera comprarla de nuevo en el pueblo!', ru: 'Немного масла, пожалуйста. Вот бы снова покупать его в нашей деревне!' }[L];
const i1 = await ilse();
check(i1?.satz === SATZ && i1.wer === 'ilse' && i1.px >= MIN - 0.05 && i1.im, 'Frau Ilse: Ihr Wunsch steht ganz und groß in der Blase', i1);
check(i1 && i1.oben >= i1.sterne - 8 && i1.unten <= i1.kasse, 'Frau Ilse: Sterne und Ladenkasse bleiben frei', i1);
await G(() => bild(200));
check((await ilse())?.satz === SATZ, 'Frau Ilse: Die Blase bleibt stehen, bis man tippt', i1);
await p.setViewportSize(P ? { width: 844, height: 390 } : { width: 390, height: 844 });
await p.waitForTimeout(300);
await G(() => bild(20));
const i2 = await ilse();
check(i2 && i2.W !== i1?.W && i2.satz === SATZ, 'Frau Ilse: Nach dem Drehen ist sie noch da', i2);
await p.setViewportSize(P ? { width: 390, height: 844 } : { width: 844, height: 390 });
await p.waitForTimeout(300);
const weg = await G(() => { bild(20); const s = __game.scene.getScene('Shop'); for (let i = 0; i < 6; i++) { __story.bubbles().find((x) => x.scene === s && x.container.name === 'ilses-wunsch')?.tap(); bild(2); } return { blase: __story.bubbles().filter((x) => x.scene === s).length, coach: s.coachOn }; });
check(weg.blase === 0 && weg.coach === '', 'Frau Ilse: Ein Tipp nach dem letzten Satz, und sie ist weg', weg);

// ---------- 6. Kurze Namen ----------
await auf('Bauhof', { quiet: true });
const n = await G(() => {
  const b = __game.scene.getScene('Bauhof');
  const weit = (text) => { const t = S.label(b, 0, 0, text, 20.4); const w = t.width; t.destroy(); return w; };
  const waren = new Map(__funde.ALBUM_WAREN.map((w) => [w.id, w.name]));
  const fremd = Object.keys(S.WARE_KURZ).filter((id) => !waren.has(id));
  const breit = [...waren].map(([id, name]) => [S.wareKurz(id) ?? __funde.tr(name), id]).map(([t, id]) => [id, t, Math.round(weit(t))]).filter((x) => x[2] > 139);
  const markt = Object.keys(S.MARKT_KURZ).map((id) => [S.marktKurz(id), Math.round(weit(S.marktKurz(id)))]).filter((x) => x[1] > 74);
  return { fremd, breit, markt, tabelle: S.checkKurzTable(), fehlt: [...__i18n.missing], n: waren.size };
});
check(!n.fremd.length && n.n > 40, 'Kurze Namen: jede Kennung gibt es', n);
check(!P || !n.breit.length, 'Kurze Namen: jede Ware passt neben die Zahl', n.breit);
check(!P || !n.markt.length, 'Kurze Namen: jeder Markt passt an seine Rampe', n.markt);
check(!n.tabelle.length, 'Tabelle vollständig', n.tabelle);

console.log('errors ' + JSON.stringify(errs));
await browser.close();
const gut = !fails.length && !errs.length;
console.log(gut ? 'ALLES OK' : `${fails.length} Fehler`);
process.exit(gut ? 0 : 1);
