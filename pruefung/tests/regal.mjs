// Der Laden als Regal (seit 0.99.11): Überblick links, rechts die Ausbauten als große Sachen mit Preisschild und genau einem Kaufknopf.
// 1. Neu im Hofladen: am ersten Tag nur die Überschrift „Ausbauen“, keine Reiter, keine Zahlen zur Automatisierung. Ab dem zweiten Tag steht daneben genau
//    ein Reiter: „Einrichten“, denn dort liegt seit 0.99.35 das geschenkte Ladenschild („Schild & Ausstattung“). Ohne Punkt, solange kein Look frei ist.
// 2. Später: Reiter mit goldenem Punkt. Ein Tipp wählt aus, ohne die Szene neu zu bauen, unten steht alles zur Sache. Kaufen geht nur mit dem Knopf,
//    die Sache bleibt gewählt. Ein gekaufter Sortierer zeigt gleich seine Teile. Gesperrte Helfer sagen, ab wann es sie gibt. Filialleitung am Ende des Balkens.
// 3. Alle sieben Märkte, dazu Pleite und Meisterprüfung: Kein Text stößt an einen anderen oder ragt aus dem Bild. 4. Dasselbe im alten Look.
// Mit „eigene“ als drittem Wert statt alledem: Grundausbauten kommen mit (seit 0.99.54), und mit eingeschaltetem Schalter stehen die eigenen
// Ausbauten jedes Markts allein auf dem oberen Brett: lesbar groß, gesperrte mit Grund, kaufen geht. Ohne Bildpaket hat jeder ein vorhandenes Bild.
// Bei allen fünf Grundausbauten steht „Kommt mit aus …“ dabei, auch knapp über der Miete und mit großer Schrift.
// Mit „hoch“ dahinter ist jede Zeile zwei Punkte höher: So verschieden messen Browser und Handys dieselbe Schrift.
//   node tests/regal.mjs <port|land|lang> <de|en|es|ru> [eigene [hoch]]     Bilder nach /tmp/t (Rg<p|l|n>_<sprache>_*.png). Endet mit „ALLES OK“.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { laden } from './_laden.mjs';
const [fmt = 'port', L = 'de', TEIL = '', ZEILE = ''] = process.argv.slice(2);
const VP = { port: { width: 720, height: 1280 }, land: { width: 1280, height: 720 }, lang: { width: 720, height: 1560 } }[fmt];
const tag = `Rg${{ port: 'p', land: 'l', lang: 'n' }[fmt]}${ZEILE && 'h'}_${L}`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: VP })).newPage();
if (ZEILE === 'hoch') await p.addInitScript(() => {
  const P = CanvasRenderingContext2D.prototype, messen = P.measureText;
  P.measureText = function (t) {
    const m = messen.call(this, t), auf = m.actualBoundingBoxAscent + 1, ab = m.actualBoundingBoxDescent + 1;
    return Object.defineProperties(m, { actualBoundingBoxAscent: { value: auf }, actualBoundingBoxDescent: { value: ab } });
  };
});
const errs = [];
const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };
p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').split('\n').slice(0, 6).join(' | ').slice(0, 900)); });
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const URL0 = process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html';
const KEY = 'milchwerk-save-v2';
await p.goto(URL0);
await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `/tmp/t/${tag}_${n}.png` });
const tap = async (o, ms = 350) => { const q = await p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };
const tr = (de, ...a) => p.evaluate(([de, a]) => window.__einrichtung.tr(de, ...a), [de, a]);
const sv = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__save())));
const shop = (o) => ({ day: 9, taler: 900, stars: 12, upgrades: {}, ...o });
const MOMENTS = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'khelfer', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
const REIHE = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
const stand = (o) => {
  const m = REIHE.indexOf(o.mode ?? 'hof');
  return { v: 3, mode: 'hof', stadt: 12800, know: 15, news: 15, started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: ['erster'], tutDone: true, won: false, marktOpen: true, hubSeen: true, heuteSeen: true, music: 0, sound: 0, umgebung: 0, lang: L,
    shops: Object.fromEntries(REIHE.slice(0, m).map((id) => [id, shop({ stars: 90 })])), miles: REIHE.slice(0, m).map((id) => `${id}-sterne`), story: { prolog: 'gesehen', later: 0, moments: MOMENTS, notes: [], cards: ['k1'], handover: 99, szenen: REIHE }, ...shop({}), ...o };
};
/** Spielstand laden und den Markt über die Karte betreten. */
const hinein = async (s, look = '') => {
  await laden(p, KEY, s, { url: URL0 + look, ms: 1300 });
  await p.evaluate(() => window.__town.play(window.__game.scene.getScenes(true).find((s) => s.scene.key !== 'Cursor'), window.__save().mode));
  await p.waitForFunction(() => window.__game.scene.isActive('Shop') && window.__game.scene.getScene('Shop').sys.settings.status === 5, null, { timeout: 30000 });
  await p.waitForTimeout(1200);
};
/** Texte und Knöpfe der Szene, ohne Schilder und Tafeln darüber (ab Tiefe 900) und ohne das Zeichen des Fests. */
const bild = () => p.evaluate(() => {
  const s = window.__game.scene.getScene('Shop'); const W = s.scale.width; const H = s.scale.height; const T = []; const K = [];
  const walk = (o, knopf) => {
    if (!o.visible) return;
    if (o.type === 'Text' && o.text) { const r = o.getBounds(); T.push({ t: o.text, x: r.x, y: r.y, r: r.right, b: r.bottom }); }
    if (o.type === 'Container') { if (o.input && o.list.some((c) => c.type === 'Text')) K.push({ t: o.list.find((c) => c.type === 'Text').text, x: o.x, y: o.y, w: o.width, h: o.height, an: o.input.enabled && o.getData('enabled') !== false, punkt: !!o.getData('hinweis') }); o.list.forEach((c) => walk(c)); }
  };
  s.children.list.filter((o) => (o.depth ?? 0) < 900 && o.depth !== 20).forEach((o) => walk(o));
  const stoss = [];
  T.forEach((a, i) => T.slice(i + 1).forEach((c) => { const w = Math.min(a.r, c.r) - Math.max(a.x, c.x); const h = Math.min(a.b, c.b) - Math.max(a.y, c.y); if (w > 3 && h > Math.min(a.b - a.y, c.b - c.y) * 0.34) stoss.push([a.t.slice(0, 24), c.t.slice(0, 24), Math.round(w), Math.round(h)]); }));
  const raus = T.filter((a) => a.x < 4 || a.r > W - 4 || a.y < 0 || a.b > H).map((a) => a.t);
  return { texte: T.map((a) => a.t), knoepfe: K, stoss, raus, wahl: s.wahl, sel: s.sel, tab: s.tab, spots: s.spots, bau: s.__bau ?? 0, H };
});
const passt = async (was) => { const v = await bild(); check(!v.stoss.length && !v.raus.length, `${was}: alles lesbar, nichts stößt an`, { stoss: v.stoss, raus: v.raus }); return v; };
/** Der eine Kaufknopf unten auf der Tafel. */
const kauf = (v) => v.knoepfe.filter((k) => Math.abs(k.x - v.spots.kauf.x) < 3 && Math.abs(k.y - v.spots.kauf.y) < 3);
let T = {};
/** Zählt, wie oft die Szene neu aufgebaut wird. */
const zaehle = () => p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); s.__bau = 0; if (!s.__horcht) { s.__horcht = true; s.sys.events.on('create', () => { s.__bau++; }); } });

// ---------- Mitgebracht und eigene Ausbauten, eigener Lauf ----------
async function eigene() {
  let v, vor, nach;
  const mindest = fmt === 'land' ? 16 : 20.4;
  /** Schilder auf dem Regal mit ihrer wirklichen Schriftgröße, dazu Name und Beschreibung im Feld. */
  const schrift = () => p.evaluate(() => { const t = window.__game.scene.getScene('Shop').tafel; const px = (o) => ({ t: o.text, px: parseFloat(o.style.fontSize) * o.scaleX }); return [...t.regal.list.filter((o) => o.type === 'Text').map(px), ...t.feld.filter((o) => o.type === 'Text' && o.name !== 'miete:reserve').map(px)]; });
  /** Jede Sache einmal wählen, mit `knapp` genau so viel Geld, dass danach die Miete fehlt: Steht die Herkunft da, bleibt alles im Feld und links vom Knopf? */
  const herkunft = (knapp) => p.evaluate((knapp) => {
    const s = window.__game.scene.getScene('Shop'), t = s.tafel, sv = window.__save(), [geld, wahl] = [sv.taler, s.wahl], aus = [];
    const feld = { oben: t.unten, unten: 2 * t.kaufAt.y - t.unten };
    for (const a of t.angebote.laden) {
      if (knapp) sv.taler = a.preis + 1;
      s.wahl = '';
      t.waehlen(a.key);
      const texte = t.feld.filter((o) => o.type === 'Text'), knopf = t.feld.find((o) => o.type === 'Container').getBounds();
      aus.push({ key: a.key, her: texte.find((o) => o.name === 'herkunft')?.text ?? '', miete: texte.some((o) => o.name === 'miete:reserve'),
        px: Math.min(...texte.filter((o) => o.name !== 'miete:reserve').map((o) => +(parseFloat(o.style.fontSize) * o.scaleX).toFixed(1))),
        raus: texte.filter((o) => { const r = o.getBounds(); return r.top < feld.oben + 2 || r.bottom > feld.unten - 2 || r.right > knopf.left; }).map((o) => o.text) });
    }
    sv.taler = geld; s.wahl = ''; t.waehlen(wahl);
    return aus;
  }, knapp);
  /** Der Laden malt seinen Hintergrund nur in Ausschnitten neu. Rund um das Feld muss er danach aussehen wie frisch gemalt, auch wenn es vorher höher war. */
  const reste = async () => {
    const lies = (merken) => p.evaluate((merken) => {
      const s = window.__game.scene.getScene('Shop'), c = s.textures.get('bg_shop').getSourceImage(), k = c.width / s.scale.width, u = s.tafel.u;
      const k2 = document.createElement('canvas'); k2.width = Math.round(u.w); k2.height = 260;
      k2.getContext('2d').drawImage(c, u.x * k, (u.y + u.h - 260) * k, u.w * k, 260 * k, 0, 0, k2.width, 260);
      const d = k2.getContext('2d').getImageData(0, 0, k2.width, 260).data;
      if (merken) { window.__vorher = d; s.events.once('shutdown', () => s.textures.remove('bg_shop')); s.scene.restart(s.stats); return 0; }
      let n = 0;
      for (let i = 0; i < d.length; i++) if (Math.abs(d[i] - window.__vorher[i]) > 12) n++;
      return n;
    }, merken);
    await lies(true);
    await p.waitForTimeout(900);
    return lies(false);
  };
  const EIGENE = await p.evaluate(() => window.__costs.EIGENES.map(({ id, markt, max }) => ({ id, markt, max })));
  for (const mode of REIHE) {
    const m = REIHE.indexOf(mode);
    const davor = Object.fromEntries(REIHE.slice(0, m).map((id) => [id, shop({ stars: 90, upgrades: { glocke: 4, kombo: 2, regal: 1, kuehl: 3, laster: 2 } })]));
    // Betreten wie auf der Karte: Dabei kommen die Grundausbauten mit.
    await laden(p, KEY, stand({ mode, taler: 5e5, stars: 30, shops: davor, miles: ['hof-sterne', ...REIHE.slice(0, m).map((id) => `${id}-sterne`)], upgrades: mode === 'hof' ? { m_butter: 1 } : {} }), { url: URL0, ms: 1300 });
    const hier = EIGENE.filter((e) => e.markt === mode);
    for (const an of mode === 'dorf' ? [false, true] : [true]) {
      await p.evaluate(([mode, an]) => { const w = window; w.__costs.schalteEigenes(an); w.__town.source.enter(mode); const s = w.__game.scene.getScene('Shop'); if (w.__game.scene.isActive('Shop')) s.scene.restart(s.stats); else w.__town.play(w.__game.scene.getScenes(true).find((x) => x.scene.key !== 'Cursor'), mode); }, [mode, an]);
      await p.waitForFunction((n) => window.__game.scene.isActive('Shop') && Object.keys(window.__game.scene.getScene('Shop').spots).filter((k) => k.startsWith('u:')).length === n, 5 + (an ? hier.length : 0), { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(900);
      v = await passt(`${mode}, ${an ? 'mit' : 'ohne'} eigene Ausbauten`);
      check(Object.keys(v.spots).filter((k) => k.startsWith('u:')).length === 5 + (an ? hier.length : 0), `${mode}: ${an ? `fünf Grundausbauten und ${hier.length} eigene` : 'Schalter aus, nur die fünf Grundausbauten'}`, Object.keys(v.spots));
    }
    const ups = (await sv()).upgrades;
    check(mode === 'hof' ? !ups.glocke : ups.glocke === 2 && ups.kombo === 2 && ups.regal === 1 && ups.kuehl === 2 && !ups.laster, `${mode}: ${mode === 'hof' ? 'nichts mitgebracht' : 'Glocke 2, Finger 2, Fächer 1 und Matte 2 sind mitgekommen, der Wagen nicht'}`, ups);
    const ys = [...hier.map((e) => v.spots[`u:${e.id}`]?.y), ...['regal', 'glocke', 'kombo', 'kuehl', 'laster'].map((k) => v.spots[`u:${k}`]?.y)];
    check(Math.max(...ys.slice(0, hier.length)) < Math.min(...ys.slice(hier.length)), `${mode}: Die eigenen stehen allein oben`, ys.map(Math.round));
    if (mode !== 'hof') {
      await tap(v.spots['u:glocke']);
      await passt(`${mode}: mitgebrachte Glocke`);
    }
    const her = m ? await tr({ dorf: 'Hofladen', markt: 'Dorfladen', bio: 'Supermarkt', gross: 'Biomarkt', feinkost: 'Großmarkt', bahnhof: 'Feinkost-Kaufhaus' }[mode]) : '';
    for (const gross of [false, true]) {
      if (gross) {
        await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); window.__save().bigText = true; s.scene.restart(s.stats); });
        await p.waitForTimeout(900);
        v = await passt(`${mode}, große Schrift`);
      }
      for (const knapp of [false, true]) {
        const f = await herkunft(knapp), wo = `${mode}${gross ? ', große Schrift' : ''}${knapp ? ', danach fehlt die Miete' : ''}`;
        const fehlt = f.filter((x) => x.key.startsWith('u:e_') ? !x.her : her && x.key !== 'u:laster' ? !x.her.includes(her) : x.her);
        check(f.length === 5 + hier.length && !fehlt.length, `${wo}: Bei jedem Ausbau steht, woher er kommt, beim Lieferwagen nichts`, fehlt);
        check(!f.some((x) => x.raus.length || x.px < mindest - 0.05), `${wo}: alles im Feld und groß genug`, f.filter((x) => x.raus.length || x.px < mindest - 0.05));
        if (knapp && m > 1) check(f.some((x) => x.miete), `${wo}: Der Hinweis auf die Miete steht da`);
      }
      if (gross) {
        await tap(v.spots['u:kuehl']);
        await shot(`9_gross_${mode}`);
        await p.evaluate(() => { const s = window.__game.scene.getScene('Shop'); window.__save().bigText = false; s.scene.restart(s.stats); });
        await p.waitForTimeout(900);
        v = await bild();
      }
    }
    await tap(v.spots['tab:helfer'], 900);
    let rest = await reste();
    check(!rest, `${mode}: Unter „Helfer“ bleibt vom höheren Feld nichts stehen`, rest);
    await tap((await bild()).spots['tab:laden'], 900);
    v = await bild();
    rest = await reste();
    check(!rest, `${mode}: Zurück unter „Ausbauen“ ist der Hintergrund ganz`, rest);
    v = await bild();
    let klein = (await schrift()).filter((t) => t.px < mindest - 0.05);
    for (const e of hier) {
      await tap(v.spots[`u:${e.id}`], 250);
      const w2 = await passt(`${mode}: ${e.id}`);
      klein.push(...(await schrift()).filter((t) => t.px < mindest - 0.05));
      check(w2.wahl === `u:${e.id}` && kauf(w2).length === 1 && kauf(w2)[0].an, `${e.id}: ausgewählt, ein Kaufknopf`, kauf(w2));
    }
    check(!klein.length, `${mode}: Namen und Beschreibungen mindestens ${mindest} groß`, klein);
    await tap(v.spots[`u:${hier[0].id}`], 250);
    await shot(`9_eigene_${mode}`);
    vor = await sv();
    await tap((await bild()).spots.kauf, 900);
    nach = await sv();
    // Nach dem Kauf steht kurz ein Band wie „Ausbau geschafft“ auf der Fortschrittszeile, das zählt nicht.
    v = await bild();
    const stoss = v.stoss.filter((s) => !s.some((x) => /^(Ausbau geschafft|Upgrade complete|Mejora lista|Улучшение готово|Voll ausgebaut|Fully upgraded|Mejora máxima|Максимальный уровень)/.test(x)));
    check(!stoss.length && !v.raus.length, `${mode}: ${hier[0].id} gekauft: alles lesbar, nichts stößt an`, { stoss, raus: v.raus });
    check(nach.upgrades[hier[0].id] === 1 && nach.taler < vor.taler && v.wahl === `u:${hier[0].id}`, `${mode}: ${hier[0].id} lässt sich kaufen und bleibt gewählt`, { taler: [vor.taler, nach.taler], wahl: v.wahl });
  }
}

if (TEIL === 'eigene') await eigene();
else for (const look of ['', '?look=alt']) {
  const wo = look ? 'alter Look, ' : '';
  // ---------- 1. Ganz am Anfang ----------
  // Der erste Tag ist noch nicht geschafft (zum Beispiel „Laden geschlossen“): Es gibt nur die Ausbauten.
  await hinein(stand({ day: 1, stars: 0, taler: 130, know: 1, news: 1, stadt: 0, seen: 1 }), look);
  // Erst mit dem Spielstand steht die Sprache fest.
  T = { ausbauen: await tr('Ausbauen'), sortierer: await tr('Sortierer'), helfer: await tr('Helfer'), einrichten: await tr('Einrichten'), max: await tr('Maximum') };
  let v = await passt(`${wo}Erster Tag`);
  check(v.texte.includes(T.ausbauen) && ![T.ausbauen, T.sortierer, T.helfer, T.einrichten].some((t) => v.knoepfe.some((k) => k.t === t)), `${wo}Erster Tag: nur die Überschrift „Ausbauen“, keine Reiter`, v.knoepfe.map((k) => k.t));
  // Der erste Bon ist da: Jetzt kommt „Einrichten“ dazu, sonst nichts.
  await hinein(stand({ day: 2, stars: 2, taler: 130, know: 1, news: 1, stadt: 0, seen: 1 }), look);
  v = await passt(`${wo}Anfang`);
  const reiter = v.knoepfe.filter((k) => Math.abs(k.y - v.spots['tab:laden'].y) < 3);
  check(reiter.map((k) => k.t).join() === [T.ausbauen, T.einrichten].join() && !reiter.some((k) => k.punkt) && !v.knoepfe.some((k) => [T.sortierer, T.helfer].includes(k.t)), `${wo}Anfang: neben „Ausbauen“ nur der Reiter „Einrichten“, ohne Punkt, noch keine Sortierer und Helfer`, v.knoepfe.map((k) => k.t));
  check(!v.texte.some((t) => t.includes('/ 49')) && !v.texte.includes(await tr('Filialleitung')), `${wo}Anfang: keine Automatisierung, keine Filialleitung`);
  check(Object.keys(v.spots).filter((k) => k.startsWith('u:')).length === 5 && kauf(v).length === 1 && v.wahl === 'u:kombo' && kauf(v)[0].an, `${wo}Fünf Sachen im Regal, ein Kaufknopf, das Günstigste ist gewählt`, { wahl: v.wahl, kauf: kauf(v) });
  await shot(`1_anfang${look ? '_alt' : ''}`);

  // ---------- 2. Später: auswählen und kaufen ----------
  await hinein(stand({ taler: 3000, know: 5, news: 5, stars: 10, upgrades: { regal: 1, s_milch: 1 } }), look);
  await zaehle();
  v = await passt(`${wo}Ausbauen`);
  check([T.sortierer, T.helfer, T.einrichten].every((t) => v.knoepfe.some((k) => k.t === t)), `${wo}Reiter sind da`, v.knoepfe.map((k) => k.t));
  check(v.knoepfe.find((k) => k.t === T.sortierer)?.punkt && v.knoepfe.find((k) => k.t === T.helfer)?.punkt, `${wo}Punkt am Reiter, wenn es dort etwas zu kaufen gibt`);
  for (const id of ['glocke', 'laster', 'regal']) {
    await tap(v.spots[`u:${id}`]);
    const w = await passt(`${wo}Auswahl ${id}`);
    check(w.wahl === `u:${id}` && kauf(w).length === 1 && w.bau === 0, `${wo}Tipp auf ${id} wählt aus, ohne neu aufzubauen`, { wahl: w.wahl, bau: w.bau });
    if (id === 'regal') check(kauf(w)[0].t === T.max && !kauf(w)[0].an, `${wo}Fertig ausgebaut: „Maximum“, nicht zu drücken`);
  }
  await tap(v.spots['u:glocke']);
  let vor = await sv();
  await tap(v.spots['u:glocke']);
  check((await sv()).taler === vor.taler, `${wo}Ein zweiter Tipp auf die Sache kauft nichts`);
  await tap(v.spots.kauf, 900);
  let nach = await sv();
  v = await bild();
  check(nach.upgrades.glocke === 1 && nach.taler < vor.taler && v.wahl === 'u:glocke' && v.bau === 1, `${wo}Der Knopf kauft, die Glocke bleibt gewählt`, { taler: [vor.taler, nach.taler], wahl: v.wahl, bau: v.bau });
  await shot(`2_ausbauen${look ? '_alt' : ''}`);

  // ---------- 3. Sortierer ----------
  await tap(v.spots['tab:sortierer'], 900);
  v = await passt(`${wo}Sortierer`);
  check(v.sel === 'milch' && v.wahl.startsWith('p:') && ['t:milch', 't:drinks', 't:kuehl', 'p:tempo', 'p:arm', 'p:mhd', 'p:puffer'].every((k) => v.spots[k]), `${wo}Milch-Sortierer gekauft: unten stehen seine Teile`, { wahl: v.wahl, spots: Object.keys(v.spots) });
  await shot(`3_sortierer${look ? '_alt' : ''}`);
  await tap(v.spots['t:drinks']);
  v = await passt(`${wo}Sortierer für Getränke`);
  check(v.wahl === 't:drinks' && !Object.keys(v.spots).some((k) => k.startsWith('p:')) && kauf(v)[0]?.an, `${wo}Noch nicht gekauft: nur das obere Brett, Knopf mit Preis`, { wahl: v.wahl, kauf: kauf(v) });
  vor = await sv();
  await tap(v.spots.kauf, 900);
  nach = await sv();
  v = await passt(`${wo}Sortierer für Getränke gekauft`);
  check(nach.upgrades.s_drinks === 1 && nach.taler < vor.taler && v.sel === 'drinks' && v.wahl.startsWith('p:'), `${wo}Gekauft: Jetzt geht es bei seinen Teilen weiter`, { sel: v.sel, wahl: v.wahl });
  await tap(v.spots['t:milch']);
  v = await bild();
  check(v.sel === 'milch' && v.wahl.startsWith('p:') && kauf(v).length === 1, `${wo}Tipp auf den Milch-Sortierer zeigt dessen Teile`, { sel: v.sel, wahl: v.wahl });
  // Die Teile heißen bei jedem Sortierer gleich: Der Knopf muss trotzdem für den gewählten kaufen.
  for (const [id, andere] of [['drinks', 'milch'], ['milch', 'drinks']]) {
    await tap(v.spots[`t:${id}`]);
    v = await bild();
    vor = await sv();
    const teil = v.wahl.slice(2);
    if (v.sel !== id) check(false, `${wo}Sortierer ${id} gewählt`, v.sel);
    await tap(v.spots.kauf, 900);
    nach = await sv();
    const [a, c] = [id, andere].map((g) => (nach.upgrades[`s_${g}_${teil}`] ?? 0) - (vor.upgrades[`s_${g}_${teil}`] ?? 0));
    check(a === 1 && c === 0, `${wo}Teil ${teil} gekauft: Es geht an den Sortierer ${id}, nicht an ${andere}`, { a, c });
    v = await bild();
  }

  // ---------- 4. Helfer ----------
  await tap(v.spots['tab:helfer'], 900);
  v = await passt(`${wo}Helfer`);
  check(Object.keys(v.spots).filter((k) => k.startsWith('h:')).length === 6 && v.wahl === 'h:kasse', `${wo}Sechs Helfer, die Kassenkraft ist gewählt`, v.wahl);
  await tap(v.spots['h:dispo']);
  let w = await passt(`${wo}Gesperrter Helfer`);
  check(w.wahl === 'h:dispo' && !kauf(w)[0].an && kauf(w)[0].t.includes('★'), `${wo}Disponent gesperrt: Der Knopf sagt, ab wann`, kauf(w));
  await tap(v.spots.leitung);
  w = await passt(`${wo}Filialleitung`);
  check(w.wahl === 'leitung' && !kauf(w)[0].an && w.texte.includes(await tr('Filialleitung')), `${wo}Filialleitung am Ende des Balkens`, w.wahl);
  await shot(`4_helfer${look ? '_alt' : ''}`);
  await tap(v.spots['tab:einrichten'], 900);
  v = await passt(`${wo}Einrichten`);
  check(['ev:gewohnt', 'ev:hof_stube', 'ev:hof_wiese'].every((k) => v.spots[k]), `${wo}Drei Bilder zum Einrichten`, Object.keys(v.spots));
  check(v.wahl === 'ev:hof_stube', `${wo}Die neue Einrichtung ist vorgewählt`, v.wahl);
  await shot(`5_einrichten${look ? '_alt' : ''}`);
  if (look) {
    check((await p.evaluate(() => window.__costs.EIGENES.filter((e) => !window.__game.textures.exists(e.icon)).map((e) => e.id))).length === 0, 'Ohne Bildpaket hat jeder eigene Ausbau ein vorhandenes Bild');
    break;
  }

  // ---------- 5. Alle Märkte, Pleite, Meisterprüfung ----------
  for (const mode of REIHE.slice(1)) {
    await hinein(stand({ mode, taler: 26200, stadt: 112800, stars: 14, upgrades: { regal: 1, s_milch: 1, h_kasse: 1 } }));
    v = await passt(`Überblick ${mode}`);
    const m = await p.evaluate((id) => { const o = window.__game.scene.getScene('Shop').children.list.find((x) => x.type === 'Image' && x.texture.key.startsWith(`map_${id}`)); return o && { w: Math.round(o.displayWidth), key: o.frame.name }; }, mode);
    check(!!m && m.w > 120, `${mode}: Bild des Markts`, m);
    for (const t of ['sortierer', 'helfer']) { await tap(v.spots[`tab:${t}`], 700); await passt(`${mode}, Reiter ${t}`); }
    if (mode === 'bahnhof') await shot('6_bahnhof');
  }
  await hinein(stand({ mode: 'markt', taler: -130, stadt: 400 }));
  v = await passt('Kasse im Minus');
  check(v.knoepfe.some((k) => k.t.includes('130') && k.an) && !kauf(v)[0].an, 'Im Minus: Die Stadtkasse kann ausgleichen, kaufen geht nicht', v.knoepfe.map((k) => k.t));
  await shot('7_minus');
  await hinein(stand({ mode: 'markt', taler: 90000, stars: 88, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], upgrades: { s_milch: 1, s_drinks: 1, s_kuehl: 1, h_kasse: 1, h_molkerei: 1, h_strom: 1, h_korb: 1, h_pfand: 1, h_dispo: 1 } }));
  v = await passt('Markt geschafft, Meisterprüfung');
  await tap(v.spots['tab:helfer'], 700);
  v = await bild();
  check(v.wahl === 'leitung' && kauf(v)[0].an && v.texte.includes(await tr('Filialleitung')), 'Alle da: Die Filialleitung ist vorgewählt und lässt sich einstellen', kauf(v));
  await tap(v.spots.kauf, 900);
  check((await sv()).upgrades.h_leitung === 1, 'Filialleitung eingestellt');
  await shot('8_leitung');
}

const miss = await p.evaluate(() => [...window.__i18n.missing, ...window.__i18n.checkTable()]);
check(!miss.length, 'keine fehlenden Übersetzungen', miss);
console.log('missing', JSON.stringify(miss));
console.log('errors', JSON.stringify(errs));
await b.close();
if (errs.length) console.log('FEHLER Seitenfehler', errs.length);
if (fails.length || errs.length) { console.log(`FEHLER (${fails.length}):`, fails.join(' | ')); process.exit(1); }
console.log('ALLES OK');
