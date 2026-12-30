// Was erst später erscheint (seit 0.99.53): Knöpfe der Ziel-Tafel, Zeilen im Wachplan und bei den Investitionen. Gekauftes bleibt sichtbar.
// URL=http://127.0.0.1:5173/ [BILDER=...] node tests/spaeter.mjs [land|port|lang] [de|en|es|ru]   Ohne URL läuft das fertige Spiel aus dist-single.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [format = 'land', lang = 'de'] = process.argv.slice(2);
const [width, height] = { land: [1280, 720], port: [720, 1280], lang: [390, 812] }[format];
const ordner = process.env.BILDER;
if (ordner) mkdirSync(ordner, { recursive: true });
const AUSBAU = {
  de: ['Kühle Auslagen', 'Markisen für die Ladenzeile', 'Schulung für Lieferteams', 'Schauraum der Käserei', 'Handwerkerarkaden'],
  en: ['Chilled displays', 'Shop awnings', 'Delivery training', 'Dairy showroom', 'Craftsmen’s arcade'],
  es: ['Vitrinas frías', 'Toldos para las tiendas', 'Formación de reparto', 'Exposición de quesos', 'Galería artesanal'],
  ru: ['Холодные витрины', 'Навесы над магазинами', 'Обучение водителей', 'Зал сыроварни', 'Ремесленные ряды'],
}[lang];
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < height });
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
try {
  await p.routeWebSocket('**', () => {});
  await p.goto(process.env.URL || new URL('../dist-single/index.html?titel', import.meta.url).href, { timeout: 150000 });
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, { timeout: 150000 });
  await p.evaluate(lang => {
    const g = window.__game, sv = window.__save();
    g.loop.sleep();
    let t = performance.now();
    window.bild = (n = 1) => { for (let i = 0; i < n; i++) g.step(t += 32, 32); };
    Object.assign(sv, { lang, started: true, tutDone: true, sound: 0, music: 0, umgebung: 0, day: 19, stadt: 120000, mode: 'hof' });
    sv.city.goals[0] = true;
    sv.miles = ['hof-sterne'];
    window.szene = g.scene.getScene('Menu');
    window.zu = () => { window.szene.scene.restart(); bild(20); window.szene = g.scene.getScene('Menu'); };
  }, lang);
  const foto = async name => { if (ordner) await p.screenshot({ path: `${ordner}/${format}-${lang}-${name}.png`, timeout: 90000 }); };

  // Die Ziel-Tafel in einer Lage: welche Knöpfe stehen da, und füllen sie die Reihe?
  const tafel = async (name, lage) => {
    const r = await p.evaluate(lage => {
      const sv = window.__save();
      zu();
      sv.city.built.wachhaus = lage.wachhaus ?? 0;
      sv.plus.ausbau = lage.ausbau ?? [];
      sv.upgrades = lage.leitungen ? { h_leitung: 1 } : {};
      sv.shops = {};
      for (const id of ['dorf', 'markt'].slice(0, Math.max(0, (lage.leitungen ?? 0) - 1))) sv.shops[id] = { ...sv, shops: undefined, city: undefined, plus: undefined, upgrades: { h_leitung: 1 } };
      sv.extra.wunschStadt = lage.wunsch ? 'plan:bank' : '';
      window.__tafel.vorhaben(szene, () => {}, () => {});
      bild(8);
      const knopf = id => szene.children.getByName('vorhaben-' + id);
      return {
        knoepfe: ['wechsel', 'wache', 'ausbau'].filter(id => knopf(id)),
        x: ['wechsel', 'wache', 'ausbau'].map(knopf).filter(Boolean).map(k => k.x),
        zu: !!knopf('zu'),
      };
    }, lage);
    await foto(name);
    assert.ok(r.zu, name + ': „Schließen“ fehlt');
    if (r.x.length) assert.ok(Math.abs((r.x[0] + r.x.at(-1)) / 2 - (await p.evaluate(() => window.__game.scale.width / 2))) < 1, name + ': Knopfreihe nicht mittig');
    return r.knoepfe;
  };
  // Mit Filialleitung im Hofladen bleibt nur ein Ziel, ohne sie steht die Leitung als zweites zur Wahl.
  assert.deepEqual(await tafel('ein-ziel', { leitungen: 1 }), []);
  assert.deepEqual(await tafel('zwei-ziele', {}), ['wechsel']);
  assert.deepEqual(await tafel('wachhaus', { wachhaus: 1, leitungen: 1 }), ['wache']);
  assert.deepEqual(await tafel('zwei-leitungen', { wachhaus: 1, leitungen: 2, wunsch: true }), ['wechsel', 'wache']);
  assert.deepEqual(await tafel('drei-leitungen', { wachhaus: 1, leitungen: 3, wunsch: true }), ['wechsel', 'wache', 'ausbau']);
  // Schon Gekauftes hält den Knopf, auch ohne drei Leitungen.
  assert.ok((await tafel('gekauft', { ausbau: ['vitrine'] })).includes('ausbau'));

  // Ohne gewählten Laden verspricht der Kasten nichts: Er sagt zuerst, dass ein Laden gewählt sein muss.
  const WAHL = { de: 'Mit gewähltem Laden', en: 'With a chosen shop', es: 'Con una tienda elegida', ru: 'С выбранным магазином' }[lang];

  // Wachplan: nur eröffnete Märkte. Investitionen: Gekauftes, Freigeschaltetes und genau eine gesperrte Vorschau.
  const plan = async (name, tab, lage) => {
    const r = await p.evaluate(({ tab, lage, namen }) => {
      const sv = window.__save();
      zu();
      sv.city.kampf.schutz = 2;
      sv.plus.wachziel = '';
      sv.plus.ausbau = lage.ausbau ?? [];
      sv.upgrades = {};
      sv.shops = {};
      for (const [i, id] of (lage.maerkte ?? []).entries()) sv.shops[id] = { ...sv, shops: undefined, city: undefined, plus: undefined, upgrades: i < (lage.leitungen ?? 0) ? { h_leitung: 1 } : {} };
      sv.plus.wachziel = lage.ziel ?? '';
      window.__tafel.wache(szene, () => {}, tab);
      bild(8);
      const sichtbar = szene.children.list.filter(o => o.type === 'Text' && o.visible);
      const texte = sichtbar.map(o => o.text);
      // Kein Text stößt an einen anderen oder ragt aus der Karte, die man antippt.
      const tafel = sichtbar.filter(o => o.depth === 6103).map(o => ({ t: o.text, b: o.getBounds() }));
      const stoesst = [];
      for (const [i, a] of tafel.entries()) for (const c of tafel.slice(i + 1))
        if (Math.min(a.b.right, c.b.right) - Math.max(a.b.x, c.b.x) > 2 && Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.y, c.b.y) > 4)
          stoesst.push(a.t + ' / ' + c.t);
      for (const z of szene.children.list.filter(o => o.type === 'Zone' && o.name.startsWith('wachplan:'))) {
        const k = z.getBounds();
        for (const { t, b } of tafel) if (k.contains(b.centerX, b.centerY) && (b.y < k.y - 2 || b.bottom > k.bottom + 2 || b.right > k.right + 2))
          stoesst.push('ragt heraus: ' + t);
      }
      return {
        stoesst,
        texte,
        zeilen: szene.children.list.filter(o => o.type === 'Zone' && o.name.startsWith('wachplan:')).map(o => o.name.slice(9)),
        ausbau: namen.map((n, i) => texte.includes(n) ? i : -1).filter(i => i >= 0),
      };
    }, { tab, lage, namen: AUSBAU });
    await foto(name);
    assert.deepEqual(r.stoesst, [], name);
    return r;
  };
  const sagtWahl = r => r.texte.some(t => t.replaceAll('\n', ' ').startsWith(WAHL));
  assert.ok(sagtWahl(await plan('wache-ohne-wahl', 'wache', {})), 'ohne Laden fehlt der Hinweis auf den gewählten Laden');
  assert.ok(!sagtWahl(await plan('wache-mit-wahl', 'wache', { ziel: 'hof' })), 'mit Laden steht noch der Hinweis');
  const maerkte = z => z.filter(n => ['auftrag', 'hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'].includes(n));
  assert.deepEqual(maerkte((await plan('wache-hof', 'wache', {})).zeilen), ['auftrag', 'hof']);
  assert.deepEqual(maerkte((await plan('wache-drei', 'wache', { maerkte: ['dorf', 'markt'] })).zeilen), ['auftrag', 'hof', 'dorf', 'markt']);
  assert.deepEqual(maerkte((await plan('wache-alle', 'wache', { maerkte: ['dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'] })).zeilen).length, 8);
  assert.deepEqual((await plan('ausbau-keine', 'ausbau', {})).ausbau, [0]);
  assert.deepEqual((await plan('ausbau-drei', 'ausbau', { maerkte: ['dorf', 'markt', 'bio'], leitungen: 3 })).ausbau, [0, 1]);
  assert.deepEqual((await plan('ausbau-gekauft', 'ausbau', { ausbau: ['vitrine', 'kurse'] })).ausbau, [0, 1, 2]);
  assert.deepEqual((await plan('ausbau-alles', 'ausbau', { ausbau: ['vitrine', 'markise', 'kurse', 'schauraum', 'arkaden'] })).ausbau, [0, 1, 2, 3, 4]);
  // Tafel am Morgen: Die zwei Sätze zum Ladenschutz stehen untereinander, sonst schrumpft die ganze Tafel.
  const morgen = await p.evaluate(() => {
    const sv = window.__save();
    zu();
    sv.city.kampf.schutz = 2;
    sv.plus.wachziel = '';
    sv.shops = {};
    szene.scene.start('Game', {});
    bild(40);
    return window.__game.scene.getScene('Game').children.list.filter(o => o.type === 'Text').map(o => o.text);
  });
  await foto('morgen');
  const SATZ = { de: 'Ware bleibt', en: 'Goods stay', es: 'La mercancía', ru: 'Товар остаётся' }[lang];
  const tafelText = morgen.find(t => t.includes(SATZ));
  assert.ok(tafelText && /^[^\n]+\.\n[^\n]+\./.test(tafelText.slice(tafelText.indexOf(SATZ))), 'Schutz-Sätze nicht umbrochen: ' + tafelText);
  assert.deepEqual(fehler, []);
  console.log('ALLES OK', format, lang);
} finally {
  await browser.close();
}
