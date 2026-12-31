// Gemeinsame Hilfe für lesbar.mjs und freiraum.mjs: startet das fertige Spiel aus dist-single, stellt es an die Orte, die ein
// Spieler sieht, und misst dort Schrift und Flächen. Keine Bilder, keine festen Wartezeiten.
//
// Die Uhr des Spiels steht. `schritt()` rückt sie von Hand weiter, der Zufall kommt aus einem festen Startwert und das Datum ist
// immer derselbe Sommertag. So steht bei jedem Lauf dasselbe im Bild, auch auf einem langsamen Rechner.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { grafikUrl } from './grafik.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const SEITE = process.env.URL || pathToFileURL(path.join(HIER, '..', 'dist-single', 'index.html')).href;
const CHROME = process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome');

export const SPRACHEN = ['de', 'en', 'es', 'ru'];
export const BEREICHE = ['laden', 'abend', 'wache', 'bauhof', 'karte', 'tafeln', 'einstellungen'];
export const MAERKTE = ['hof', 'dorf', 'markt', 'bio', 'gross', 'feinkost', 'bahnhof'];
/** Bildgrößen in CSS-Pixeln. „gross“ ist hochkant mit „Große Schrift“, „landgross“ quer, „kurz“ das kleinste Handy. */
export const FORMEN = {
  port: { w: 390, h: 844, hoch: true },
  gross: { w: 390, h: 844, hoch: true, bigText: true },
  kurz: { w: 360, h: 640, hoch: true },
  land: { w: 844, h: 390, hoch: false },
  landgross: { w: 844, h: 390, hoch: false, bigText: true },
};
/** Hochkant sind 390 CSS-Pixel 720 Spielpunkte breit. Gerechnet wird überall in Spielpunkten. */
export const K = 390 / 720;

/** Argumente: Form, Sprache (oder „alle“), Bereiche mit Komma. BEREICH= geht genauso. Ein Tippfehler darf nie grün sein. */
export function werte(argv = process.argv.slice(2)) {
  const [form = 'port', sprache = 'de', wo = process.env.BEREICH || 'alle'] = argv;
  if (!FORMEN[form]) throw Error(`Form „${form}“ gibt es nicht: ${Object.keys(FORMEN).join(', ')}`);
  const sprachen = sprache === 'alle' ? SPRACHEN : sprache.split(',');
  for (const l of sprachen) if (!SPRACHEN.includes(l)) throw Error(`Sprache „${l}“ gibt es nicht`);
  const bereiche = wo === 'alle' ? BEREICHE : wo.split(',').map((b) => b.trim()).filter(Boolean);
  for (const b of bereiche) if (!BEREICHE.includes(b.split('/')[0])) throw Error(`Bereich „${b}“ gibt es nicht: ${BEREICHE.join(', ')}`);
  if (!bereiche.length) throw Error('Kein Bereich gewählt');
  return { form, sprachen, bereiche };
}
const passt = (o, b) => o.id === b || o.id.startsWith(b + '/');
/** „laden“ wählt den ganzen Bereich, „laden/kontrolle“ nur diesen Ort. */
export const gewaehlt = (orte, bereiche) => orte.filter((o) => bereiche.some((b) => passt(o, b)));
/** Bricht ab, wenn es einen gewünschten Ort nicht gibt. */
export function gibtEs(orte, bereiche) {
  for (const b of bereiche) if (!orte.some((o) => passt(o, b))) throw Error(`Ort „${b}“ gibt es nicht: ${orte.map((o) => o.id).filter((id) => id.startsWith(b.split('/')[0])).join(', ')}`);
}

// ---------- Spielstände ----------

const lade = (name) => JSON.parse(readFileSync(path.join(HIER, 'staende', name + '.json'), 'utf8'));
function mitWachhaus(s) {
  s.city.built.wachhaus = 1;
  const uid = s.city.town.uid;
  s.city.town.placed.push({ uid, id: 'wachhaus', c: 9, r: 37, level: 1 });
  s.city.town.uid = uid + 1;
  return s;
}
/** „hof“ ist der dritte Tag im Hofladen, „feinkost“ die Stadt mit sechs Märkten und Wachhaus, „bahnhof“ die mit allen sieben. */
export const stand = (name) => (name === 'feinkost' ? mitWachhaus(lade(name)) : lade(name));

// ---------- Seite ----------

/** Läuft vor dem Spiel in der Seite: fester Zufall, stehende Uhr und die Messwerkzeuge. */
function imSpiel({ s, fix }) {
  // Zwei Würfel: einer für alles, was die Prüfung auslöst, einer für das, was nebenher lädt. Wann ein Bild ankommt, ändert so nichts
  // an dem, was im Spiel passiert.
  const wurf = [20261230, 53];
  let w = 1;
  Math.random = () => {
    const a = wurf[w] = wurf[w] + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const Echt = Date;
  const echt = performance.now.bind(performance);
  let halt = null;
  const jetzt = () => halt ?? echt();
  performance.now = jetzt;
  window.Date = class extends Echt {
    constructor(...x) { if (x.length) super(...x); else super(Math.round(fix + jetzt())); }
    static now() { return Math.round(fix + jetzt()); }
  };
  if (!localStorage.getItem('milchwerk-save-v2')) localStorage.setItem('milchwerk-save-v2', JSON.stringify(s));

  const M = window.__mess = {};
  const spiel = () => window.__game;
  M.halte = () => { spiel().loop.sleep(); halt = 100000; };
  /**
   * Jeder Ort würfelt mit seinem eigenen Startwert. So ist er allein geprüft derselbe wie in der ganzen Runde. Nie zweimal derselbe
   * Wert: Phaser würfelt auch die Namen seiner Texturen, zwei gleiche gäben einen Absturz.
   */
  const schon = {};
  M.wuerfel = (wort) => { wort += schon[wort] = (schon[wort] ?? 0) + 1; let a = 7; for (const c of wort) a = Math.imul(a, 31) + c.charCodeAt(0) | 0; wurf[0] = a; };
  M.schritt = (n = 1, ms = 50) => { for (let i = 0; i < n; i++) { halt += ms; spiel().headlessStep(halt, ms); } };
  /** Ein Bild ohne Zeit: Nur was inzwischen geladen ist, kommt an. */
  M.still = () => { const war = w; w = 1; spiel().headlessStep(halt, 0); w = war; };
  /** Alles, was die Prüfung in der Seite tut, geht hier durch. */
  M.tu = (text, arg) => { w = 0; try { return (0, eval)(`(${text})`)(arg); } finally { w = 1; } };
  /** Ein Schritt mit Zeichnen. Manche Flächen entstehen erst dabei. */
  M.bild = () => { halt += 50; spiel().step(halt, 50); };
  M.szene = () => spiel().scene.getScenes(true).find((x) => x.scene.key !== 'Cursor');
  M.nach = (key, daten = {}) => { M.szene().scene.start(key, daten); M.schritt(3); };

  // ---- Lage im Bild ----
  /** Weltmatrix, Deckkraft und ob das Ding zu sehen ist. Behälter zählen mit. */
  const lage = (o) => {
    let alpha = o.alpha ?? 1;
    let sichtbar = o.visible !== false;
    for (let p = o.parentContainer; p; p = p.parentContainer) { alpha *= p.alpha; sichtbar &&= p.visible; }
    const cam = o.scene.cameras.cameras.find((c) => c.visible && !((o.parentContainer ?? o).cameraFilter & c.id)) ?? o.scene.cameras.main;
    const m = o.getWorldTransformMatrix();
    return { alpha, sichtbar, m, cam, zoom: cam.zoom };
  };
  /** Rechteck in Weltpunkten auf den Bildschirm. */
  const aufsBild = (r, l) => {
    const c = l.cam, z = l.zoom;
    const ox = c.x + c.width * c.originX, oy = c.y + c.height * c.originY;
    const mx = c.scrollX + c.width * c.originX, my = c.scrollY + c.height * c.originY;
    return { x: (r.x - mx) * z + ox, y: (r.y - my) * z + oy, w: r.w * z, h: r.h * z };
  };
  const huelle = (m, x0, y0, x1, y1) => {
    const ps = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
    const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  };
  const vereint = (rs) => {
    if (!rs.length) return null;
    const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y));
    return { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y };
  };
  /**
   * Was ein Graphics gemalt hat, in seinen eigenen Punkten: je gemalter Form ein Rechteck [links, oben, rechts, unten]. Gelesen wird
   * die Befehlsliste, nach Phaser 3.90.
   */
  const formen = (g) => {
    const b = g.commandBuffer, out = [];
    let p = [];
    const fertig = () => {
      if (p.length) { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); out.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]); }
      p = [];
    };
    let m = [1, 0, 0, 1, 0, 0];
    const lager = [];
    const add = (x, y) => p.push([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
    for (let i = 0; i < b.length; i++) {
      switch (b[i]) {
        case 0: { const [x, y, r] = [b[i + 1], b[i + 2], b[i + 3]]; const [s0, s1, gegen] = [b[i + 4], b[i + 5], b[i + 6]]; let d = s1 - s0; if (gegen) { if (d > 0) d -= Math.PI * 2; } else if (d < 0) d += Math.PI * 2; for (let k = 0; k <= 8; k++) add(x + r * Math.cos(s0 + d * k / 8), y + r * Math.sin(s0 + d * k / 8)); i += 7; break; }
        case 1: p = []; break;
        case 2: break;
        case 8: case 9: { const weg = p; fertig(); p = weg; break; }
        case 3: p = []; add(b[i + 1], b[i + 2]); add(b[i + 1] + b[i + 3], b[i + 2] + b[i + 4]); fertig(); i += 4; break;
        case 4: case 5: add(b[i + 1], b[i + 2]); i += 2; break;
        case 6: i += 3; break;
        case 7: i += 2; break;
        case 10: case 11: p = []; add(b[i + 1], b[i + 2]); add(b[i + 3], b[i + 4]); add(b[i + 5], b[i + 6]); fertig(); i += 6; break;
        case 14: lager.push(m); break;
        case 15: m = lager.pop() ?? [1, 0, 0, 1, 0, 0]; break;
        case 16: { const [x, y] = [b[i + 1], b[i + 2]]; m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; i += 2; break; }
        case 17: m = [m[0] * b[i + 1], m[1] * b[i + 1], m[2] * b[i + 2], m[3] * b[i + 2], m[4], m[5]]; i += 2; break;
        case 18: { const c = Math.cos(b[i + 1]), s = Math.sin(b[i + 1]); m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]]; i += 1; break; }
        case 21: i += 5; break;
        case 22: i += 6; break;
        default: throw Error('Unbekannter Zeichenbefehl ' + b[i]);
      }
    }
    return out;
  };
  const gemalt = (g) => {
    const f = formen(g);
    return f.length ? [Math.min(...f.map((q) => q[0])), Math.min(...f.map((q) => q[1])), Math.max(...f.map((q) => q[2])), Math.max(...f.map((q) => q[3]))] : null;
  };
  /** Die einzelnen Formen eines Graphics im Bild. */
  M.formen = (g) => { const l = lage(g); return formen(g).map((q) => aufsBild(huelle(l.m, ...q), l)); };
  /** Ein Bild oder eine Schrift in den eigenen Punkten. Der weiche Rand um eine Schrift ist leer: Bei Text zählt die Zeile ohne Polster. */
  const rahmen = (o) => {
    const [x, y] = [-o.displayOriginX, -o.displayOriginY];
    const q = (o.type === 'Text' && o.padding) || {};
    return [x + (q.left ?? 0), y + (q.top ?? 0), x + o.width - (q.right ?? 0), y + o.height - (q.bottom ?? 0)];
  };
  /** Rechteck eines Dings im Bild (Spielpunkte), Behälter mit allem darin. null: nichts zu sehen. */
  M.mass = (o, ab = 0.05) => {
    if (!o?.scene) return null;
    const l = lage(o);
    if (!l.sichtbar || l.alpha < ab) return null;
    if (o.type === 'Container') return vereint(o.list.map((k) => M.mass(k, ab)).filter(Boolean));
    if (o.type === 'Graphics') {
      const g = gemalt(o);
      return g && aufsBild(huelle(l.m, ...g), l);
    }
    if (o.type === 'Text' && !o.text.trim()) return null;
    if (!(o.width > 0) || !(o.height > 0) || o.type === 'Zone') return null;
    return aufsBild(huelle(l.m, ...rahmen(o)), l);
  };
  /** Ein Wort als Liste von Rechtecken. Steht es schräg, sind es viele kleine Felder: Ein Rechteck um das Ganze hätte leere Ecken. */
  M.felder = (o) => {
    if (o.type === 'Container') return o.list.flatMap(M.felder);
    const ganz = M.mass(o);
    const l = lage(o);
    if (!ganz || Math.abs(l.m.b) < 0.001) return ganz ? [ganz] : [];
    const [x0, y0, x1, y1] = rahmen(o);
    const [b, h] = [(x1 - x0) / 12, (y1 - y0) / 6];
    return Array.from({ length: 72 }, (_, i) => aufsBild(huelle(l.m, x0 + b * (i % 12), y0 + h * Math.floor(i / 12), x0 + b * (i % 12 + 1), y0 + h * (Math.floor(i / 12) + 1)), l));
  };
  const bildW = () => spiel().scale.gameSize.width, bildH = () => spiel().scale.gameSize.height;
  M.groesse = () => { const r = spiel().canvas.getBoundingClientRect(); return { w: bildW(), h: bildH(), k: r.width / bildW() }; };

  /** Alles, was gezeichnet wird, in der Reihenfolge des Bildes. */
  M.alles = () => {
    const out = [];
    const rein = (o) => { out.push(o); if (o.type === 'Container') o.list.forEach(rein); };
    for (const s of spiel().scene.getScenes(true)) {
      if (s.scene.key === 'Cursor' || !s.sys.settings.visible) continue;
      // Der Szenenbaum sortiert erst beim Zeichnen nach der Tiefe.
      s.children.depthSort();
      s.children.list.forEach(rein);
    }
    return out;
  };
  /** Rechteck der Tippfläche im Bild. */
  M.greif = (o) => {
    const h = o.input?.hitArea;
    if (!h) return null;
    const l = lage(o);
    let r = null;
    if (h.width !== undefined) r = [h.x, h.y, h.x + h.width, h.y + h.height];
    else if (h.radius !== undefined) r = [h.x - h.radius, h.y - h.radius, h.x + h.radius, h.y + h.radius];
    else if (h.points) { const xs = h.points.map((p) => p.x), ys = h.points.map((p) => p.y); r = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
    if (!r) return null;
    // Phaser prüft gegen die linke obere Ecke des Dings, der Ursprung kommt also noch weg.
    const [dx, dy] = [o.displayOriginX ?? 0, o.displayOriginY ?? 0];
    return aufsBild(huelle(l.m, r[0] - dx, r[1] - dy, r[2] - dx, r[3] - dy), l);
  };
  /** Liegt eine Tafel mit einer Decke über das ganze Bild da, zählt nur, was darüber liegt. */
  M.obenauf = () => {
    const alle = M.alles();
    const [W, H] = [bildW(), bildH()];
    for (let i = alle.length - 1; i > 0; i--) {
      const o = alle[i];
      if (!o.input?.enabled || !lage(o).sichtbar) continue;
      const r = M.greif(o);
      if (r && r.x <= 4 && r.y <= 4 && r.x + r.w >= W - 4 && r.y + r.h >= H - 4) return alle.slice(i + 1);
    }
    return alle;
  };
  const verdecktVonMaske = (o, r) => {
    for (let p = o; p; p = p.parentContainer) {
      const g = p.mask?.geometryMask;
      if (!g) continue;
      const m = M.mass(g, -1) ?? (() => { const b = gemalt(g); return b && { x: b[0] + g.x, y: b[1] + g.y, w: b[2] - b[0], h: b[3] - b[1] }; })();
      if (m && (r.x + r.w / 2 < m.x || r.x + r.w / 2 > m.x + m.w || r.y + r.h / 2 < m.y || r.y + r.h / 2 > m.y + m.h)) return true;
    }
    return false;
  };
  /** Woran eine erlaubte Ausnahme zu erkennen ist: die Reiter am Auftragsbrett und die zweite Zeile der Kontroll-Tafel. */
  const rolle = (o, r) => {
    const s = o.scene;
    if (s.inspectInfo === o) return 'kontrolle-zeile2';
    if (s.card?.id === 'brett' && s.hubBtns?.some((b) => b.kind === 'tab' && Math.abs(b.x - r.x - r.w / 2) < 30 && Math.abs(b.y - r.y - r.h / 2) < 12)) return 'brett-reiter';
    return '';
  };
  /** Jede sichtbare Schrift mit ihrer Größe in Spielpunkten. Zeichen ohne Buchstabe, Ziffer oder Prozent sind Zier, auch das „II“ für Pause. */
  M.texte = () => {
    const [W, H] = [bildW(), bildH()];
    const out = [];
    for (const o of M.obenauf()) {
      if (o.type !== 'Text' || !/[\p{L}\p{N}%]/u.test(o.text) || o.text === 'II') continue;
      const l = lage(o);
      if (!l.sichtbar || l.alpha < 0.05) continue;
      const r = M.mass(o);
      if (!r || r.x + r.w / 2 < 0 || r.x + r.w / 2 > W || r.y + r.h / 2 < 0 || r.y + r.h / 2 > H || verdecktVonMaske(o, r)) continue;
      const hoch = parseFloat(o.style.fontSize) * Math.hypot(l.m.c, l.m.d) * l.zoom;
      out.push({ text: o.text.replace(/\s+/g, ' ').trim(), punkte: Math.round(hoch * 100) / 100, x: Math.round(r.x + r.w / 2), y: Math.round(r.y + r.h / 2), rolle: rolle(o, r) });
    }
    return out;
  };
  const wort = (o) => {
    if (o.name) return o.name;
    const t = [];
    const geh = (k) => { if (k.type === 'Text' && k.text.trim()) t.push(k.text); if (k.type === 'Container') k.list.forEach(geh); };
    geh(o);
    return t.length ? '„' + t.join(' ').replace(/\s+/g, ' ').slice(0, 40) + '“' : '';
  };
  const horcht = (o) => ['pointerdown', 'pointerup'].some((e) => o.listenerCount(e) > 0);
  const nummern = new WeakMap();
  let letzte = 0;
  const nummer = (o) => nummern.get(o) ?? (nummern.set(o, ++letzte), letzte);
  /**
   * Jede Tippfläche mit ihrem Rechteck. Ohne Decken über das ganze Bild und ohne Ware, die man zieht. `id` bleibt beim Schieben
   * gleich. In der Bauliste sind die Knöpfe abgeschaltet, eine Fläche darüber nimmt den Tipp für sie an: Auch sie zählen, solange sie
   * nicht gesperrt sind.
   */
  M.tippen = () => {
    const [W, H] = [bildW(), bildH()];
    const out = [];
    const oben = M.obenauf();
    const schrift = oben.filter((o) => o.type === 'Text' && o.text.trim()).map((o) => ({ o, r: M.mass(o) })).filter((x) => x.r);
    const decken = oben.map((o, i) => ({ o, i })).filter(({ o }) => o.type === 'Zone' && o.input?.enabled && horcht(o) && lage(o).sichtbar).map(({ o, i }) => ({ i, r: M.greif(o) }));
    for (const [i, o] of oben.entries()) {
      if (!o.input || o.input.draggable || !o.scene || !horcht(o) || !lage(o).sichtbar) continue;
      const r = M.greif(o);
      if (!r || (r.w > W * 0.9 && r.h > H * 0.9)) continue;
      const [mx, my] = [r.x + r.w / 2, r.y + r.h / 2];
      if (mx < 0 || mx > W || my < 0 || my > H || verdecktVonMaske(o, r)) continue;
      if (!o.input.enabled && (o.data?.get('enabled') === false || !decken.some((d) => d.i > i && mx > d.r.x && mx < d.r.x + d.r.w && my > d.r.y && my < d.r.y + d.r.h))) continue;
      // Eine leere Fläche heißt nach der Schrift, die in ihr steht.
      const drin = schrift.filter((x) => x.r.x + x.r.w / 2 > r.x && x.r.x + x.r.w / 2 < r.x + r.w && x.r.y + x.r.h / 2 > r.y && x.r.y + x.r.h / 2 < r.y + r.h);
      out.push({ id: nummer(o), was: wort(o) || (drin.length ? '„' + drin.map((x) => x.o.text).join(' ').replace(/\s+/g, ' ').slice(0, 40) + '“' : 'Fläche ohne Namen'), ...r });
    }
    // Die Schilder der Karte prüft die Karte selbst (`tippe`). Name und Stand eines Markts sind für den Finger eine Fläche.
    const s = M.szene();
    if (s.scene.key === 'Map' && !s.card && oben.length === M.alles().length) {
      const da = new Map();
      for (const t of s.tags) {
        if (!t.hit || !t.box.visible || t.box.alpha < 0.5 || (s.building && t.kind !== 'grund')) continue;
        const k = t.box.scale;
        const r = { x: t.box.x + (t.hit.ox ?? 0) * k - t.hit.w * k / 2, y: t.box.y + t.hit.oy * k - t.hit.h * k / 2, w: t.hit.w * k, h: t.hit.h * k };
        if (r.x + r.w / 2 < 0 || r.x + r.w / 2 > W || r.y + r.h / 2 < 0 || r.y + r.h / 2 > H) continue;
        const art = t.kind === 'name' || t.kind === 'stand' ? 'markt' : t.kind;
        const key = art + '/' + (art === 'markt' ? t.id : da.size);
        const war = da.get(key);
        da.set(key, war ? { ...war, ...vereint([war, r]) } : { was: `Schild ${art} ${wort(t.box)}`.trim(), ...r });
      }
      out.push(...da.values());
    }
    return out;
  };
  /**
   * Schiebt, was sich im Bild schieben lässt (die Bauliste, die Bauleiste), mit dem Finger ein Stück weiter. Zwei Drittel der Fläche,
   * so kommt nichts ungesehen vorbei. Gibt false zurück, wenn das Ende schon da war.
   */
  M.schieben = () => {
    const wo = M.obenauf().filter((o) => o.type === 'Zone' && o.input?.enabled && o.listenerCount('pointermove') > 0);
    if (!wo.length) throw Error('hier lässt sich nichts schieben');
    const bild = () => JSON.stringify(M.texte().map((t) => [t.text, t.x, t.y]));
    const vorher = bild();
    for (const o of wo) {
      const r = M.greif(o);
      const finger = (x, y) => ({ x, y, isDown: true, wasCanceled: false });
      const [x, y] = [r.x + r.w * 0.85, r.y + r.h * 0.85];
      o.emit('pointerdown', finger(x, y));
      for (const k of [0.2, 0.66]) o.emit('pointermove', finger(x - r.w * k, y - r.h * k));
      o.emit('pointerup', finger(x - r.w * 0.66, y - r.h * 0.66));
    }
    return bild() !== vorher;
  };
}

/** Ein Fenster mit dem Spiel. `starte()` lädt einen Stand neu, alles andere arbeitet in der offenen Seite. `webgl` zeichnet wie auf dem Handy. */
export async function oeffne(form, { webgl = false } = {}) {
  const f = FORMEN[form];
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', ...(webgl ? ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-webgl'])] });
  const fehler = [];
  let ctx = null, p = null, wo = '';
  const g = (fn, arg) => p.evaluate(([text, arg]) => window.__mess.tu(text, arg), [fn.toString(), arg]);
  const h = {
    form, hoch: f.hoch, fehler, browser,
    get p() { return p; },
    g,
    ort(name) { wo = name; },
    async starte(name, lang) {
      await ctx?.close();
      ctx = await browser.newContext({
        viewport: { width: f.w, height: f.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'de-DE', timezoneId: 'Europe/Berlin',
      });
      p = await ctx.newPage();
      p.setDefaultTimeout(180000);
      p.on('pageerror', (e) => fehler.push(`${wo}: ${e.message}`));
      await p.routeWebSocket('**', () => {});
      const s = stand(name);
      Object.assign(s, { lang, sound: 0, music: 0, bigText: !!f.bigText });
      await p.addInitScript(imSpiel, { s, fix: s.lastAt });
      await p.goto(grafikUrl(SEITE, webgl));
      await p.waitForFunction(() => window.__game?.isRunning && window.__game.scene.getScenes(true).some((x) => !['Boot', 'Cursor'].includes(x.scene.key)), null, { polling: 50 });
      await g(() => {
        __mess.halte();
        __mess.wuerfel('anfang');
        // Alles Einmalige gilt als gesehen: Sonst redet Jacki dazwischen, und jeder Ort sieht je nach Reihenfolge anders aus.
        const sv = __save();
        Object.assign(sv, { started: true, tutDone: true, hubSeen: true, wishSeen: true, heuteSeen: true, schoenSeen: true, umgebung: 0, calm: true });
        for (const m of Object.values(sv.shops)) m.wishSeen = true;
        sv.story.prolog = 'gesehen';
        sv.story.handover = 99;
        sv.lern.da = __lernen.LEKTIONEN.map((l) => l.id);
        sv.story.moments = [...new Set([...sv.story.moments, ...sv.lern.da, ...__story.MOMENTS.map((m) => m.id), 'kueche', ...Object.keys(__story.SCENES)])];
        sv.erfolge = [...__schmuck.erfolgeIds];
        sv.look.peek = sv.look.told = 99;
        sv.funde.waren = __funde.ALBUM_WAREN.map((w) => w.id);
        sv.funde.warenSeen = [...sv.funde.waren];
        sv.sammeln.blatt = __sammeln.BLAETTER.map((b) => b.id);
        sv.city.kampf.seen = true;
        sv.extra.urkunde = 999;
        const h = new Date();
        sv.post.tag = Math.round(Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()) / 86400000);
        sv.city.feste = [];
        sv.city.fest = true;
        window.__rein = JSON.stringify(sv);
        window.__reinAm = Date.now();
        // Was beim Laden schon auf ein Schild gewartet hat, kommt noch auf dieser ersten Karte.
        __mess.nach('Map', { quiet: true });
      });
      await h.bis(() => __mess.szene().tags?.length > 0 && !__feier.laeuft(__mess.szene()), null, 'die ersten Schilder sind weg');
    },
    /** Der Stand von eben nach dem Laden. Jeder Ort fängt damit an, und jeder gleich spät: Die Uhrzeiten im Stand rücken mit. */
    async zurueck() { await g((wo) => { __meister.sondertag.endSondertag(); const sv = __save(); for (const k of Object.keys(sv)) delete sv[k]; const spaeter = Date.now() - window.__reinAm; Object.assign(sv, JSON.parse(window.__rein, (_k, v) => (typeof v === 'number' && v > 1.7e12 && v < 1.9e12 ? v + spaeter : v))); __mess.wuerfel(wo); __mess.schildZaehlt = false; }, wo); },
    /**
     * Weiter, bis die Bedingung in der Seite stimmt. Zuerst mit stehender Uhr: Was nur noch lädt, kommt so an, ohne dass im Spiel Zeit
     * vergeht, auf einem langsamen Rechner genauso wie auf einem schnellen. Erst danach läuft das Spiel in kleinen Schritten.
     */
    async bis(fn, arg, was = fn.toString().slice(0, 90)) {
      for (let i = 0; i < 400; i++) {
        if (await g(fn, arg)) return;
        await h.luft();
        if (await g(fn, arg)) return;
        await g(() => __mess.schritt(2));
      }
      throw Error(`${wo}: kommt nicht: ${was}`);
    },
    /** Bilder und Karten laden nebenher. Die Uhr des Spiels steht, bis nichts mehr dazukommt. */
    async luft() {
      let alt = '';
      for (let i = 0, gleich = 0; i < 400 && gleich < 3; i++) {
        const neu = await g(() => {
          __mess.still();
          return __game.scene.getScenes(true).some((s) => s.load.isLoading()) ? '' : `${Object.keys(__game.textures.list).length}/${__mess.alles().length}`;
        });
        gleich = neu && neu === alt ? gleich + 1 : 0;
        alt = neu;
        await p.waitForTimeout(gleich ? 4 : 15);
      }
    },
    /**
     * Bis fünfmal nacheinander dieselben Schriften dastehen, gut eine Sekunde lang. Zahlen dürfen laufen. Gibt false zurück, wenn es
     * nie still wird: Dann stimmt etwas mit dem Ort nicht.
     */
    async ruhe() {
      let alt = '';
      for (let i = 0, gleich = 0; i < 60; i++) {
        await h.luft();
        const neu = await g(() => {
          __mess.schritt(4);
          __mess.bild();
          // Ein Schild, das gleich wieder geht, wartet diese Prüfung ab. Gehört es zum Ort, zählt es mit.
          const schild = !__mess.schildZaehlt && __mess.szene().children.list.some((o) => o.depth === 990 && o.type === 'Container');
          return schild ? '' : JSON.stringify(__mess.texte().map((t) => t.text.replace(/\d/g, '0')));
        });
        gleich = neu && neu === alt ? gleich + 1 : 0;
        if (gleich >= 4) return true;
        alt = neu;
      }
      return false;
    },
    /**
     * Alle Ansichten eines Orts: zuerst die, mit der er aufgeht. Hat er ein `weiter`, wird geschoben oder geblättert, bis nichts Neues
     * mehr kommt.
     */
    async *ansichten(o) {
      yield 1;
      for (let i = 2; o.weiter && await g(o.weiter); i++) {
        if (i > 30) throw Error(`${wo}: das Ende kommt nicht`);
        await h.luft();
        await g(() => { __mess.schritt(2); __mess.bild(); });
        yield i;
      }
    },
    /** Die Schriften des Orts. Was pocht oder gerade aufspringt, zählt mit seiner größten Größe aus einer Sekunde. */
    async schriften() {
      return g(() => {
        let da = __mess.texte();
        for (let i = 0; i < 4; i++) {
          __mess.schritt(5);
          const neu = __mess.texte();
          if (neu.length === da.length) neu.forEach((t, k) => { if (t.punkte < da[k].punkte) t.punkte = da[k].punkte; });
          da = neu;
        }
        return da;
      });
    },
    async foto(name) {
      if (!process.env.BILDER) return;
      await g(() => __mess.bild());
      await p.screenshot({ path: path.join(process.env.BILDER, name.replace(/\//g, '_') + '.png'), timeout: 90000 });
    },
    async zu() { await browser.close(); },
  };
  return h;
}

// ---------- Orte ----------

/**
 * Stellt den Laden eines Markts hin und beginnt die Schicht. Ohne `mehr` passiert dort nichts von selbst: keine Lieferung,
 * keine Kontrolle, kein Ereignis. `mehr` geht in der Seite über die Szene, sobald sie läuft.
 */
export async function schicht(h, markt, { ereignis = '', leitung = true, ruhig = false, start = false, vorher, sekunden = 6, weiter = false } = {}) {
  await h.zurueck();
  // Eine Funktion oder [Funktion, Wert]: Was sie braucht, muss mit in die Seite.
  if (vorher) await h.g(...[vorher].flat());
  await h.g(([markt, ereignis, leitung]) => {
    const sv = __save();
    if (markt && sv.mode !== markt) {
      const je = ['day', 'stars', 'seen', 'taler', 'upgrades', 'stock', 'eventDay', 'eventId', 'regular', 'streak', 'totalEarned', 'xp', 'level', 'newSorts', 'tillAt', 'friends', 'wishSeen', 'stockFest'];
      const neu = sv.shops[markt];
      sv.shops[sv.mode] = Object.fromEntries(je.map((k) => [k, sv[k]]));
      delete sv.shops[markt];
      for (const k of je) sv[k] = neu[k];
      sv.mode = markt;
    }
    sv.taler = Math.max(sv.taler, 5000);
    sv.eventDay = sv.day;
    sv.eventId = ereignis;
    if (!leitung) delete sv.upgrades.h_leitung;
    __mess.nach('Game');
  }, [markt, ereignis, leitung]);
  await h.bis(() => { const s = __mess.szene(); return s.scene.key === 'Game' && (s.startOpen || s.running); }, null, 'der Laden steht');
  // Ein ruhiger Tag ohne Ansage im Fenster: Ob etwas los ist, hängt am Datum im Laden. Also den nächsten Tag nehmen, der frei ist.
  if (ruhig) await h.bis(() => { const s = __mess.szene(), sv = __save(); if (!s.bunt) return true; sv.day++; sv.eventDay = sv.day; __mess.nach('Game'); return false; }, null, 'ein Tag ohne Ansage');
  if (start) return;
  await h.bis(() => {
    const s = __mess.szene();
    if (s.running) return true;
    s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input)?.emit('pointerdown', __game.input.activePointer);
    return false;
  }, null, 'die Schicht läuft');
  await h.g(() => __mess.wuerfel('schicht' + __save().mode));
  // Jedes Regal zeigt Ware, die Kundschaft kommt wie im Spiel. Danach steht der Laden still.
  await h.g(([n, weiter]) => {
    const s = __mess.szene();
    s.inspectAt = Infinity;
    __mess.schritt(n * 20);
    Object.assign(s, { orderIn: 9999, vorIn: 9999, deliveryIn: 9999, testIn: 9999, tickIn: 9999, visitAt: Infinity });
    // Die Bestellungen warten geduldig, bis alles gemessen ist.
    for (const o of s.orders) if (o) o.patience = o.max = 9999;
    for (const it of s.items) it.life = Math.max(it.life, 3);
    // Die Uhr der Schicht steht. Wer noch etwas braucht (die Kontrolle), lässt sie weiterlaufen.
    s.running = weiter;
  }, [sekunden, weiter]);
}
/** Eine Schicht bis zur Kontroll-Tafel. Ein Stück im Regal ist sauer, damit die Tafel ihren langen Satz zeigt. */
export async function kontrolle(h, markt, mehr = {}) {
  await schicht(h, markt, { ...mehr, weiter: true });
  await h.g(() => {
    const s = __mess.szene();
    for (const so of s.sorters) so.wait = 9999;
    const fach = s.shelves.find((x) => x.items.length > 1);
    s.sourLook(fach.items[1]);
    s.refreshShelf(fach);
    s.inspectAt = 90 - s.timeLeft + 10;
  });
  await h.bis(() => { const b = __mess.szene().inspectBox; return !!b && b.alpha === 1 && !__game.scene.getScene('Game').tweens.isTweening(b); }, null, 'die Kontroll-Tafel steht');
}
/** Ein Großandrang: Die Karte liegt morgens auf dem Tisch und wird genommen. Danach steht der Laden still. */
export async function andrang(h, markt, mehr = {}) {
  await schicht(h, markt, { ...mehr, ereignis: '', ruhig: false, start: true });
  await h.g((markt) => { const sv = __save(); sv.zahl['ga_' + markt] = 3; sv.eventDay = 0; sv.eventId = ''; __mess.nach('Game'); }, markt);
  await h.bis(() => { const s = __mess.szene(); return s.scene.key === 'Game' && s.startOpen; }, null, 'die Karten liegen aus');
  await h.bis(() => {
    const s = __mess.szene();
    if (s.running) return true;
    s.tisch?.karten.find((k) => k.sicht.id === 'grossandrang')?.box.emit('pointerdown', __game.input.activePointer);
    s.children.list.find((o) => o.type === 'Container' && o.depth === 4002 && o.input)?.emit('pointerdown', __game.input.activePointer);
    return false;
  }, null, 'der Großandrang läuft');
  await h.g(() => { const s = __mess.szene(); s.inspectAt = Infinity; __mess.schritt(140); for (const o of s.orders) if (o) o.patience = o.max = 9999; s.running = false; });
  if (!(await h.g(() => __mess.szene().andrang))) throw new Error('kein Großandrang');
}
/** Züge bis auf den letzten sind durch, der letzte ist ein Express. */
const express = (state) => (h) => h.g((state) => { const s = __mess.szene(); for (const t of s.trains) t.state = 2; Object.assign(s.trains.at(-1), { state, ice: true }); s.drawTrainChip(); s.drawHud(); }, state);
/**
 * Was im Schaufenster stehen kann. `soll` nennt die Teile, die da sein müssen (für freiraum.mjs), `ort` heißt: Auch lesbar.mjs misst
 * hier, sonst reicht ihm der Ort mit dem Namen des Markts. `tafel` wartet auf die Kontrolle, `andrang` nimmt die Karte dazu.
 */
export const LAGEN = [
  { id: 'laden/zug', markt: 'bahnhof', soll: ['Fahrplan', 'Tipp'] },
  { id: 'laden/express', markt: 'bahnhof', ort: true, soll: ['Fahrplan'], danach: express(0) },
  { id: 'laden/express-da', markt: 'bahnhof', ort: true, soll: ['Fahrplan'], danach: express(1) },
  { id: 'laden/cafe', markt: 'gross', soll: ['Café'] },
  { id: 'laden/wunsch', markt: 'dorf', soll: ['Wunschzettel'] },
  { id: 'laden/ohne-plan', markt: 'markt', soll: [] },
  { id: 'laden/kontrolle', markt: 'bahnhof', ort: true, soll: ['Kontroll-Tafel'], tafel: true },
  {
    id: 'laden/nach-kontrolle', markt: 'bahnhof', ort: true, soll: ['Kontrollschild', 'Fahrplan'], tafel: true, danach: async (h) => {
      await h.bis(() => __mess.szene().stats.inspect < 0, null, 'die Kontrolle ist vorbei');
      await h.bis(() => !__mess.szene().children.list.some((o) => o.depth === 2400), null, 'die Kontroll-Tafel ist weg');
    },
  },
  // Ein Tag mit der Pille „Selbst gemacht“, und einer, an dem die Sortierer frei haben (seit 0.99.54).
  { id: 'laden/griffe', markt: 'gross', soll: ['Pille', 'Zonenschild', 'Sortierer'] },
  { id: 'laden/andrang', markt: 'bahnhof', ort: true, soll: ['Frei', 'Zonenschild', 'Sortierer', 'Kreidetafel'], andrang: true },
  { id: 'laden/pruefung', markt: 'bahnhof', ort: true, soll: ['Sondertag', 'Fahrplan'], vorher: () => __meister.sondertag.startPruefung('ordnung') },
  // Die Generalprobe in der Bauzeit: Schild mit Stand, Zugplan und Pille zugleich (seit 0.99.54).
  { id: 'laden/bautag', markt: 'bahnhof', ort: true, soll: ['Sondertag', 'Fahrplan', 'Pille'], vorher: () => { const c = __save().city; Object.assign(c, { goals: Array(7).fill(true), werkBau: 2, werkKasse: 0 }); delete c.werkTag; delete c.built.milchwerk; if (!__meister.sondertag.startBautag()) throw new Error('keine besondere Schicht'); } },
  { id: 'laden/brief', markt: 'bio', ort: true, soll: ['Marktbrief'], danach: (h) => h.g(() => { const s = __mess.szene(); s.stats.marktbrief ??= { markt: 'bio', teil: 0, art: 'umsatz', stand: 0, ziel: 3 }; s.drawBrief(); }) },
];
/** Stellt eine Lage hin und hält die Schicht an. `mehr` geht an `schicht`. */
export async function stelle(h, l, mehr = {}) {
  await (l.tafel ? kontrolle : l.andrang ? andrang : schicht)(h, l.markt, { vorher: l.vorher, ...mehr });
  await l.danach?.(h);
  await h.g(() => { __mess.szene().running = false; });
}
/** Der Abend nach einer Schicht. `tag` gilt schon in der Schicht und wird mit abgerechnet, `werte` geht erst danach über das Ergebnis. */
export async function abend(h, markt, werte = {}, { fertig = true, vorher, tag = {} } = {}) {
  await schicht(h, markt, { vorher, sekunden: 1, weiter: true });
  await h.g(([w, tag]) => {
    const s = __mess.szene();
    Object.assign(s.stats, { sorted: 42, served: 14, bonusSales: 9, bestCombo: 22, missed: 0, soured: 1 }, tag);
    s.earn(180);
    s.endDay(!!tag.closed);
    const st = { ...s.stats, fest: null, teile: 0, ...w };
    if (w.bankrupt) __save().taler = -140;
    __mess.nach('Shop', st);
  }, [werte, tag]);
  await h.bis(() => __mess.szene().scene.key === 'Shop' && !!__mess.szene().feier, null, 'der Abend steht');
  if (fertig) await h.bis(() => !__mess.szene().feier.laeuft, null, 'die Feier ist vorbei');
}
/** Alle Viertelziele sind erfüllt, das Milchwerk ist bei dieser Etappe und in der Baukasse liegt `kasse`. `sonder`: Heute ist die besondere Schicht. */
export const bauzeit = (etappe, kasse, sonder = false, mehr = {}) => [([etappe, kasse, sonder, mehr]) => {
  const sv = __save(), c = sv.city;
  Object.assign(c, { goals: Array(7).fill(true), werkBau: etappe, werkKasse: kasse });
  delete c.werkTag;
  delete c.built.milchwerk;
  Object.assign(sv, mehr);
  if (sonder && !__meister.sondertag.startBautag()) throw Error('keine besondere Schicht');
}, [etappe, kasse, sonder, mehr]];
/** Der Laden beim Besuch über die Karte. `vorher` ändert den Stand, `danach` läuft im fertigen Laden. */
const besuch = (markt, vorher, danach) => async (h) => {
  await schicht(h, markt, { vorher, start: true });
  await h.g(() => { __mess.nach('Shop', { visit: true, rank: 3, total: __save().stars, stars: 0, newSorts: [] }); });
  await h.bis(() => __mess.szene().scene.key === 'Shop' && !!__mess.szene().kasseAt, null, 'der Laden steht');
  if (danach) await h.g(danach);
};
async function szene(h, key, daten = {}, vorher, arg) {
  await h.zurueck();
  if (vorher) await h.g(vorher, arg);
  await h.g(([key, daten]) => __mess.nach(key, daten), [key, daten]);
  await h.bis((key) => __mess.szene()?.scene.key === key, key, 'die Szene ' + key);
}
const karte = async (h, blick) => {
  await szene(h, 'Map', { quiet: true });
  await h.bis(() => __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht');
  // Weit, mittel oder nah über dem eigenen Markt
  await h.g((blick) => { const s = __mess.szene(); s.setView(s.view.x, s.view.y, { weit: s.zMin, mittel: s.quarterZoom(), nah: 1.1 }[blick]); s.apply(); }, blick);
};
const blatt = (blick, fn, arg) => async (h) => { await karte(h, blick); await h.g(fn, arg); };
/** Ein Blatt der Karte, für das der Stand vorher etwas anderes braucht (`vorher`). */
const blattMit = (vorher, fn, arg) => async (h) => {
  await szene(h, 'Map', { quiet: true }, vorher, arg);
  await h.bis(() => __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht');
  await h.g(fn, arg);
};
/** Das Milchwerk: Der Stadtrang reicht, `werkBau` Etappen stehen. */
const werkBau = { eins: () => { const c = __save().city; c.rankMin = 9; c.werkBau = 0; }, probe: () => { const c = __save().city; c.rankMin = 9; c.werkBau = 2; c.progress.milchwerk = __city.building('milchwerk').parts.map((q) => q.n); __save().stadt = 9e6; }, fertig: () => { const c = __save().city; c.rankMin = 9; c.built.milchwerk = 1; c.fest = true; __save().stadt = 9e6; } };
/** Das Milchwerk in der Bauzeit und danach (seit 0.99.54). `siegel`: je Stadt eine Zahl, oder eine für alle. */
const werkStand = (o) => {
  const sv = __save(), c = sv.city;
  c.goals = c.goals.map(() => true);
  Object.assign(c, { werkBau: o.etappe ?? 0, werkKasse: o.kasse ?? 0, plans: o.plan === false ? [] : ['milchwerk'] });
  delete c.werkTag;
  if (o.geschafft) c.werkTag = true;
  delete c.built.milchwerk;
  if (o.gebaut) Object.assign(c, { fest: true, werkLevel: o.stufe ?? 1 }).built.milchwerk = 1;
  c.progress.milchwerk = __city.building('milchwerk').parts.map((q, i) => (o.fehlt && i % 3 ? 0 : q.n));
  sv.stadt = o.geld ?? 113000;
  Object.assign(sv.werk, { gesehen: !!o.gesehen, siegel: typeof o.siegel === 'number' ? Object.fromEntries(__werk.STAEDTE.map((x) => [x.id, o.siegel])) : { ...o.siegel } });
  // Die Post kommt im Schild, nicht hier.
  sv.zahl.werkPost = 9;
  if (o.kassen) for (const l of [sv, ...Object.values(sv.shops)]) l.tillAt = Date.now() - 5 * 3600000;
};
const bauhof = (fn, arg, vorher) => async (h) => { await szene(h, 'Bauhof', { quiet: true }, vorher); if (fn) await h.g(fn, arg); };
/** Der Bauplan `id` liegt mit allen Teilen und genug Geld aus und wird gebaut. */
const baue = (id) => async (h) => {
  await szene(h, 'Bauhof', { quiet: true, back: 'Map' });
  await h.g((id) => {
    const s = __mess.szene(), c = __save().city;
    const d = ['markt', 'wohnen', 'betrieb', 'versorgung', 'wahrzeichen'].flatMap((t) => s.plansOf(t)).find((x) => x.id === id);
    __save().stadt = 900000;
    if (d.market) delete __save().shops[d.market];
    c.goals = c.goals.map(() => true);
    c.plans = [id];
    c.progress[id] = d.parts.map((q) => q.n);
    s.refresh();
    s.construct(d);
    __mess.schritt(20);
  }, id);
};
const wache = (fn, arg) => async (h) => { await szene(h, 'Battle'); await h.bis(() => !!__mess.szene().bFight, null, 'die Bühne steht'); if (fn) await h.g(fn, arg); };

/**
 * Die Wache weit oben (seit 0.99.54): Jeder Wächter trägt drei Stücke, von 12.345 bis über eine Milliarde Kraft, sie heißen so lang wie
 * erlaubt, eine Brotzeit läuft und 16 sind im Dienst. Im gewöhnlichen Stand ist alles leer, dort fehlt keine Zahl.
 */
const VOLL = () => {
  const sv = __save(), k = sv.city.kampf;
  const kraft = [321456, 47672, 1234567, 12345, 1234567890, 98765];
  k.gear = Object.fromEntries(__kampf.SLOT_IDS.map((slot, j) => [slot, Array.from({ length: 16 }, (_, i) => ({ q: (i + j) % 5, s: 80, p: kraft[(i + j) % 6] })).sort((a, b) => b.p - a.p)]));
  Object.assign(k, { best: 119, stage: 120, train: 45, chests: [12, 34, 5, 1], buff: { f: 0.35, left: 10 }, names: ['Александрина', 'Wilhelmine W', 'Константин Ф', 'Bartholomäus', 'Maximiliane'] });
  sv.city.town.stock.push({ id: 'uebungsplatz', level: 10 });
};
/** Wie `wache`, aber `vorher` richtet erst den Spielstand her. */
const wacheMit = (vorher, fn, arg) => async (h) => { await szene(h, 'Battle', {}, vorher); await h.bis(() => !!__mess.szene().bFight, null, 'die Bühne steht'); if (fn) await h.g(fn, arg); };
/** Die längsten Funde, die es gibt: erst die legendären Stücke, dann die epischen, mit kleiner und mit großer Kraft. */
const funde = (zeige) => async (h) => {
  await wacheMit(VOLL)(h);
  await h.g(() => {
    const s = __mess.szene();
    s.clearBanner();
    let n = 0;
    s.dropLine = () => { const d = { slot: ['w', 'r', 'g'][n % 3], item: { q: n < 3 ? 4 : 3, p: 1 }, gain: 1, power: [234567, 1234567, 12345][(n + (n > 2)) % 3] }; n++; return Object.getPrototypeOf(s).dropLine.call(s, d); };
  });
  await h.g(zeige);
  // Die Szene gibt es nur einmal: Der nächste Ort bekommt wieder echte Funde.
  await h.g(() => { delete __mess.szene().dropLine; });
};
const wappen = (id, vorher) => wacheMit(vorher, (id) => {
  const s = __mess.szene();
  s.wachhilfe();
  __mess.schritt(2);
  s.children.getByName('wachplan').emit('pointerdown', {}, 0, 0, { stopPropagation() {} });
  __mess.schritt(8);
  if (id) { s.children.getByName('wachplan:' + id).emit('pointerdown'); __mess.schritt(8); }
}, id);

/** Ein Stand, in dem jede Art von Bitte und jeder Zustand vorkommt, dazu ein volles Picknick, Post, neue Puzzleteile und ein paar Auszeichnungen. */
const BITTEN = () => {
  const sv = __save();
  for (const k of Object.keys(sv.zahl)) if (k.startsWith('marktbrief')) delete sv.zahl[k];
  Object.assign(sv.zahl, { 'marktbrief-hof': 4, 'marktbrief-dorf': 1, ehrenband_handwerk: 1, ehrenband_solo: 1 });
  sv.album.n = sv.album.n.map((n, i) => (i === 10 ? 0 : Math.max(n, 6)));
  sv.album.seen = sv.album.n.map(() => 3);
  sv.erzaehlt = { erna: { phase: 4, wahl: 1, anfang: 0, fortschritt: 3, neu: true }, jan: { phase: 2, wahl: 2, anfang: sv.city.tally.made.brot ?? 0, fortschritt: 0, neu: false }, mia: { phase: 1, wahl: 0, anfang: 0, fortschritt: 0, neu: false }, fenster: '' };
  sv.touren = { aktiv: { gast: 'mia', start: sv.city.tally.made.eis ?? 0, tage: 1, werte: [2, 0] }, gewonnen: { jan: 3, mia: 1, erna: 0 }, rekord: { jan: 4, mia: 0, erna: 0 } };
  sv.bitteBlick = 'folge:jan';
  sv.meister.done = { hof: ['frisch', 'hand', 'ordnung'], [sv.mode]: ['frisch', 'hand'] };
  sv.extra.urkunde = 2;
  sv.city.picknick = { korb: 6, ware: ['milch', 'joghurt', 'butter', 'milch', 'joghurt', 'butter'], feste: 1 };
};
/** Auf der Karte mit dem Stand oben eine Tafel öffnen. */
export const tafel = (fn, arg, mehr = null) => async (h) => {
  await szene(h, 'Map', { quiet: true }, BITTEN);
  await h.bis(() => __mess.szene().tags?.length > 0 && !__mess.szene().leer, null, 'die Karte steht');
  if (mehr) await h.g(mehr);
  await h.g(fn, arg);
};

/** Mehr, als in die erste Ansicht passt: schieben oder blättern. */
const WEITER = {
  schieben: () => __mess.schieben(),
  bitten: () => { const b = __mess.szene().children.getByName('bitten:vor'); b?.emit('pointerdown'); return !!b; },
  projekte: () => { const s = __mess.szene(), war = s.hubPage++; s.openHub('projekte', false); return s.hubPage > war; },
};
/** Woran zu sehen ist, dass die Tafel eines Orts wirklich offen ist. Sonst mäße die Prüfung nur, was dahinter liegt. */
const DA = {
  liste: () => __mess.szene().listObjs.length > 0,
  tafel: () => __mess.szene().sheetObjs.length > 0,
  blatt: () => !!__mess.szene().card,
  bau: () => __mess.szene().building,
  decke: () => __mess.obenauf().length < __mess.alles().length,
};
/** Alle Orte in der Reihenfolge des Spiels. `stand` ist der Spielstand, `auf` stellt das Spiel dorthin, `weiter` zeigt den Rest. */
export const ORTE = [
  { id: 'laden/anfang', stand: 'hof', auf: (h) => schicht(h, 'hof') },
  { id: 'laden/start', stand: 'bahnhof', auf: (h) => schicht(h, 'bahnhof', { start: true }) },
  ...MAERKTE.map((m) => ({ id: 'laden/' + m, stand: 'bahnhof', auf: (h) => schicht(h, m) })),
  { id: 'laden/ereignis', stand: 'bahnhof', auf: (h) => schicht(h, 'bahnhof', { ereignis: 'schule+markt' }) },
  ...LAGEN.filter((l) => l.ort).map((l) => ({ id: l.id, stand: 'bahnhof', auf: (h) => stelle(h, l) })),
  { id: 'abend/tag1', stand: 'hof', auf: (h) => abend(h, 'hof', { stars: 2 }, { vorher: () => { const sv = __save(); sv.day = 1; sv.stars = 0; sv.level = 1; sv.story.moments = sv.story.moments.filter((m) => m !== 'kauf'); } }) },
  { id: 'abend/markt', stand: 'bahnhof', auf: (h) => abend(h, 'markt', { stars: 3 }) },
  {
    id: 'abend/schild', stand: 'bahnhof', auf: async (h) => {
      await abend(h, 'markt', { stars: 3, teile: 1 });
      await h.bis(() => { __mess.schildZaehlt = true; return __mess.szene().children.list.some((o) => o.depth === 990 && o.type === 'Container' && o.alpha === 1); }, null, 'das Schild steht');
    },
  },
  {
    id: 'abend/ilse', stand: 'hof', auf: async (h) => {
      await abend(h, 'hof', { stars: 2 }, { vorher: () => { const sv = __save(); sv.day = 6; sv.stars = 14; sv.miles = []; } });
      await h.g(() => { __mess.schildZaehlt = true; });
      await h.bis(() => __story.bubbles().length > 0 || __mess.szene().children.list.some((o) => o.name === 'ilses-wunsch' && o.alpha === 1), null, 'Frau Ilse spricht');
    },
  },
  { id: 'abend/alles-zeigen', da: DA.decke, stand: 'bahnhof', auf: async (h) => { await abend(h, 'gross', { stars: 3 }); await h.g(() => __mess.szene().feier.zeigeAlles()); } },
  { id: 'abend/geschlossen', stand: 'bahnhof', auf: (h) => abend(h, 'bio', { stars: 0, closed: true }) },
  { id: 'abend/pleite', stand: 'bahnhof', auf: (h) => abend(h, 'dorf', { stars: 1, bankrupt: true }) },
  { id: 'abend/geschafft', da: DA.decke, stand: 'bahnhof', auf: (h) => abend(h, 'feinkost', { stars: 3, done: true, sahne: 4 }) },
  ...['molkerei', 'laden', 'sortierer', 'helfer', 'einrichten', 'extras'].map((tab) => ({
    id: 'abend/reiter-' + tab, stand: 'bahnhof',
    auf: async (h) => {
      await abend(h, 'bahnhof', { stars: 3 }, { vorher: () => { __save().upgrades = { kuehl: 1, h_kasse: 1, s_milch: 1, h_leitung: 1 }; } });
      await h.g((tab) => { const s = __mess.szene(); s.tab = tab; s.scene.restart(s.stats); __mess.schritt(3); }, tab);
    },
  })),
  // Neu aufgebaut, der erste Tag: Unter „Extras“ steht statt des Preises „nach dem ersten Tag“.
  {
    id: 'abend/extras-tag1', stand: 'bahnhof', auf: async (h) => {
      await abend(h, 'markt', { stars: 3 });
      await h.g(() => { __save().day = 1; const s = __mess.szene(); s.tab = 'extras'; s.scene.restart(s.stats); __mess.schritt(3); });
    },
  },
  // Der Markt ist geschafft, der nächste steht noch nicht: zwei Reihen Knöpfe unten und die Meisterprüfung unter der Kasse.
  { id: 'abend/weiterbau', stand: 'hof', auf: (h) => abend(h, 'hof', { stars: 3 }, { vorher: () => { const sv = __save(); sv.day = 9; sv.stars = 30; sv.miles = ['hof-sterne']; } }) },
  // Pleite, und die Stadtkasse reicht nicht: Statt „ausgleichen“ steht dort nur der Weg zurück.
  { id: 'abend/pleite-arm', stand: 'bahnhof', auf: (h) => abend(h, 'dorf', { stars: 0, bankrupt: true }, { vorher: () => { __save().stadt = 0; } }) },
  // Zu teuer für heute: Unter dem Kaufknopf steht „Merken“.
  {
    id: 'abend/merken', stand: 'bahnhof', auf: async (h) => {
      await abend(h, 'markt', { stars: 2 }, { vorher: () => { __save().upgrades = {}; } });
      await h.g(() => { __save().taler = 5; const s = __mess.szene(); s.scene.restart(s.stats); __mess.schritt(3); });
    },
  },
  // Etwas ist gemerkt: Neben „Alles zeigen“ füllt sich der Balken.
  { id: 'abend/gemerkt', stand: 'bahnhof', auf: (h) => abend(h, 'markt', { stars: 2 }, { vorher: () => { const sv = __save(); sv.upgrades = {}; sv.extra.wunschLaden.markt = 'u:laster'; } }) },
  // Eigene Ausbauten allein auf dem oberen Brett, darunter die fünf Grundausbauten.
  {
    id: 'abend/eigene', stand: 'bahnhof', auf: async (h) => {
      await abend(h, 'gross', { stars: 3 });
      await h.g(() => { __costs.schalteEigenes(true); const s = __mess.szene(); s.scene.restart(s.stats); __mess.schritt(3); });
      await h.g(() => __costs.schalteEigenes(false));
    },
  },
  // Eine perfekte Schicht mit einem neuen Stück am Hof: Der Stempel liegt links oben, wo auch die Überschrift steht.
  { id: 'abend/stempel', stand: 'hof', auf: (h) => abend(h, 'hof', { stars: 3, missed: 0, soured: 0 }, { vorher: () => { const sv = __save(); sv.day = 6; sv.stars = 8; sv.miles = []; } }) },
  // Die Bauzeit des Milchwerks (seit 0.99.54): ein gewöhnlicher Tag, einer mit zu wenig eigenen Griffen, die volle Baukasse und die besondere
  // Schicht, einmal geschafft (mit dem ganzen Bon) und einmal nicht. Dann steht „Noch einmal versuchen“ da, wo sonst die Meisterprüfung ist.
  { id: 'abend/baustelle', stand: 'bahnhof', auf: (h) => abend(h, 'markt', {}, { vorher: bauzeit(0, 100000), tag: { griffe: 31, soured: 0 } }) },
  { id: 'abend/baustelle-schild', stand: 'bahnhof', auf: async (h) => { await abend(h, 'markt', { teile: 1 }, { vorher: bauzeit(0, 100000), tag: { griffe: 31, soured: 0 } }); await h.bis(() => { __mess.schildZaehlt = true; return __mess.szene().children.list.some((o) => o.depth === 990 && o.type === 'Container' && o.alpha === 1); }, null, 'das Schild steht'); } },
  { id: 'abend/baustelle-wenig', stand: 'bahnhof', auf: (h) => abend(h, 'bio', {}, { vorher: bauzeit(1, 262500), tag: { griffe: 3, missed: 1 } }) },
  { id: 'abend/baustelle-voll', stand: 'bahnhof', auf: (h) => abend(h, 'feinkost', {}, { vorher: bauzeit(2, 700000), tag: { griffe: 31 } }) },
  { id: 'abend/besondere', stand: 'bahnhof', auf: (h) => abend(h, 'bahnhof', {}, { vorher: bauzeit(2, 250000, true), tag: { griffe: 40, served: 34, soured: 0 } }) },
  { id: 'abend/besondere-bon', da: DA.decke, stand: 'bahnhof', auf: async (h) => { await abend(h, 'bahnhof', {}, { vorher: bauzeit(2, 250000, true), tag: { griffe: 40, served: 34, soured: 0 } }); await h.g(() => __mess.szene().feier.zeigeAlles()); } },
  { id: 'abend/nochmal', stand: 'bahnhof', auf: (h) => abend(h, 'gross', {}, { vorher: bauzeit(1, 105000, true), tag: { griffe: 31, amtZahl: 2, amtOk: 1 } }) },
  { id: 'abend/nochmal-zu', stand: 'bahnhof', auf: (h) => abend(h, 'hof', {}, { vorher: bauzeit(0, 0, true), tag: { griffe: 12, missed: 4, closed: true } }) },
  // Ein Rekord mit sechsstelligem Verdienst neben „Nicht geschafft“: Enger wird es am Abend nirgends. Und eine Rate, die schon am Morgen voll war.
  { id: 'abend/nochmal-rekord', stand: 'bahnhof', auf: (h) => abend(h, 'bahnhof', { earned: 250000, rekordTag: true }, { vorher: bauzeit(2, 250000, true), tag: { griffe: 40, served: 14, soured: 0 } }) },
  { id: 'abend/baustelle-ueber', stand: 'bahnhof', auf: (h) => abend(h, 'markt', {}, { vorher: bauzeit(0, 320000), tag: { griffe: 31, soured: 0 } }) },
  // Der Laden beim Besuch über die Karte: mit Miete, Meisterprüfung und Wunschzettel, mitten im Markt, im Minus und mit einem Schild.
  { id: 'abend/besuch', stand: 'bahnhof', auf: besuch('gross', () => { __save().extra.wunschLaden.gross = 'u:laster'; }) },
  { id: 'abend/besuch-offen', stand: 'bahnhof', auf: besuch('bio', () => { const sv = __save(), b = sv.shops.bio; b.stars = 17; b.taler = 128350; b.upgrades = { kuehl: 1 }; sv.miles = sv.miles.filter((m) => m !== 'bio-sterne'); sv.stadt = 1284500; }) },
  { id: 'abend/besuch-pleite', stand: 'bahnhof', auf: besuch('markt', null, () => { __save().taler = -1480; const s = __mess.szene(); s.scene.restart(s.stats); __mess.schritt(3); }) },
  {
    id: 'abend/besuch-schild', stand: 'bahnhof', auf: async (h) => {
      await besuch('gross')(h);
      await h.g(() => { __mess.schildZaehlt = true; __feier.melde(__mess.szene(), { head: 'Probe', text: 'Ein Schild', bild: 'medal', name: 'meldung' }); });
      await h.bis(() => __mess.szene().children.list.some((o) => o.name === 'meldung' && o.alpha === 1), null, 'das Schild steht');
    },
  },
  { id: 'wache/buehne', stand: 'feinkost', auf: wache() },
  { id: 'wache/sieg', stand: 'feinkost', auf: async (h) => { await wache(() => __mess.szene().startFight())(h); await h.bis(() => __mess.szene().banner.length > 0, null, 'die Siegtafel steht'); await h.g(() => __mess.schritt(8)); } },
  { id: 'wache/tagesboss', da: DA.tafel, stand: 'feinkost', auf: wache(() => __mess.szene().dailySheet()) },
  { id: 'wache/kraft', da: DA.tafel, stand: 'feinkost', auf: wache(() => __mess.szene().powerSheet()) },
  { id: 'wache/ausruestung', da: DA.tafel, stand: 'feinkost', auf: wache(() => __mess.szene().gearSheet()) },
  { id: 'wache/hilfe', da: DA.tafel, stand: 'feinkost', auf: wache(() => __mess.szene().wachhilfe()) },
  { id: 'wache/truhe', da: DA.tafel, stand: 'feinkost', auf: wache(() => { const s = __mess.szene(); s.k().chests = [2, 2, 2, 2]; s.chestTap(1); __mess.schritt(60); }) },
  { id: 'wache/voll', stand: 'feinkost', auf: wacheMit(VOLL, () => __mess.szene().clearBanner()) },
  { id: 'wache/voll-ausruestung', da: DA.tafel, stand: 'feinkost', auf: wacheMit(VOLL, () => __mess.szene().gearSheet()) },
  { id: 'wache/voll-kraft', da: DA.tafel, stand: 'feinkost', auf: wacheMit(VOLL, () => __mess.szene().powerSheet()) },
  { id: 'wache/voll-tagesboss', da: DA.tafel, stand: 'feinkost', auf: wacheMit(VOLL, () => __mess.szene().dailySheet()) },
  { id: 'wache/voll-truhe', da: DA.tafel, stand: 'feinkost', auf: funde(() => { __mess.szene().chestTap(2); __mess.schritt(60); }) },
  { id: 'wache/voll-sieg', stand: 'feinkost', auf: funde(() => { const s = __mess.szene(); s.showBanner('Test 1', '#2e7d32', [s.dropLine(), s.dropLine(), s.dropLine(), s.dropLine()]); __mess.schritt(8); }) },
  // Die Tafel hinter „Wen schützt die Wache?“: ohne Schutz, mit gewähltem Laden und offenen Bauplänen, und die Investitionen.
  { id: 'wache/plan', da: DA.decke, stand: 'feinkost', auf: wappen('') },
  { id: 'wache/plan-laden', da: DA.decke, stand: 'feinkost', auf: wappen('', () => { const sv = __save(); sv.city.kampf.schutz = 3; sv.plus.wachziel = 'gross'; sv.city.plans = ['betonwerk', 'uebungsplatz', 'bank']; }) },
  { id: 'wache/plan-ausbau', da: DA.decke, stand: 'feinkost', auf: wappen('ausbau', () => { __save().plus.ausbau = ['vitrine']; }) },
  { id: 'bauhof/hof', stand: 'feinkost', auf: bauhof() },
  // Ausgelegte Baupläne: einer ist fertig zum Bauen, einem fehlt ein Teil, für die Bank fehlt das Geld. Zu viert sind die Karten schmal.
  { id: 'bauhof/plan', stand: 'feinkost', auf: bauhof(null, null, () => { const c = __save().city; __save().stadt = 20000; c.plans = ['betonwerk', 'schule', 'bank']; Object.assign(c.progress, { betonwerk: [1, 1], schule: [1, 1] }); }) },
  { id: 'bauhof/plan-vier', stand: 'feinkost', auf: bauhof(null, null, () => { const c = __save().city; __save().stadt = 20000; c.plans = ['betonwerk', 'uebungsplatz', 'bank', 'milchwerk']; c.progress.betonwerk = [1, 1]; }) },
  // Mit gemerktem Wunsch steht der Zettel links neben dem Stand der Stadt (seit 0.99.54 auch hochkant groß genug).
  { id: 'bauhof/wunsch', stand: 'feinkost', auf: bauhof(null, null, () => { const s = __save(); s.extra.wunschStadt = 'plan:bahnhofskueche'; s.stadt = 20000; }) },
  { id: 'bauhof/wunsch-voll', stand: 'feinkost', auf: bauhof(null, null, () => { const s = __save(); s.extra.wunschStadt = 'plan:hochhaus'; s.stadt = 9e6; }) },
  // Alles bezahlbar, und die besondere Schicht ist noch offen: Vor dem Bezahlen steht oben, dass sie danach weg ist.
  { id: 'bauhof/schicht-offen', stand: 'feinkost', auf: async (h) => { await szene(h, 'Bauhof', { quiet: true, back: 'Map' }, werkStand, { etappe: 1, kasse: 620000 }); } },
  ...['markt', 'wohnen', 'betrieb', 'versorgung', 'wahrzeichen'].map((t) => ({ id: 'bauhof/liste-' + t, da: DA.liste, weiter: WEITER.schieben, stand: 'feinkost', auf: bauhof((t) => __mess.szene().openList(t, true), t) })),
  { id: 'bauhof/handel', da: DA.liste, stand: 'feinkost', auf: bauhof(() => __mess.szene().openTrade(true)) },
  { id: 'bauhof/helfer', da: DA.liste, stand: 'feinkost', auf: bauhof(() => __mess.szene().openYard(true)) },
  // Die Feier nach dem Bauen (seit 0.99.54), mit vielen Zeilen, und die eines neuen Markts.
  { id: 'bauhof/feier', da: DA.liste, stand: 'feinkost', auf: baue('hochhaus') },
  { id: 'bauhof/feier-markt', da: DA.liste, stand: 'feinkost', auf: baue('markt_bahnhof') },
  { id: 'karte/weit', stand: 'feinkost', auf: (h) => karte(h, 'weit') },
  { id: 'karte/mittel', stand: 'feinkost', auf: (h) => karte(h, 'mittel') },
  { id: 'karte/nah', stand: 'feinkost', auf: (h) => karte(h, 'nah') },
  { id: 'karte/bauen', da: DA.bau, weiter: WEITER.schieben, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().enterBuild()) },
  ...['auftraege', 'liefern', 'wuensche', 'helfer', 'projekte'].map((t) => ({ id: 'karte/brett-' + t, da: DA.blatt, weiter: WEITER[t], stand: 'feinkost', auf: blatt('mittel', (t) => __mess.szene().openHub(t, false), t) })),
  { id: 'karte/uebersicht', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openOverview(false)) },
  { id: 'karte/heute', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openHeute()) },
  { id: 'karte/marktblatt', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openCard('feinkost', false)) },
  { id: 'karte/viertelziel', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openGoal(6, false)) },
  { id: 'karte/stadt', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openTown(false)) },
  // Seit 0.99.54 auch die übrigen Blätter der Karte und die Feier eines neuen Markts.
  { id: 'karte/haus', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openHouse(__town.layout.placed.find((p) => p.id === 'kaeserei'))) },
  { id: 'karte/wohnhaus', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openHouse(__town.layout.placed.find((p) => p.id === 'bauernhaus'))) },
  { id: 'karte/grundstueck', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().zumWunsch('grund:4')) },
  { id: 'karte/baustelle', da: DA.blatt, stand: 'feinkost', auf: blattMit(() => { delete __save().shops.bahnhof; __save().city.goals[5] = true; }, () => __mess.szene().openCard('bahnhof', false)) },
  // Alles, was es gibt, liegt in der Bauleiste: Quer muss jeder Name auf sein Kärtchen passen.
  { id: 'karte/bauen-voll', da: DA.bau, weiter: WEITER.schieben, stand: 'feinkost', auf: blattMit(() => { const c = __save().city; for (const b of __city.BUILDINGS) if (!/^markt_|milchwerk|bauhof/.test(b.id)) c.built[b.id] = Math.max(1, c.built[b.id] ?? 0); }, () => __mess.szene().enterBuild()) },
  { id: 'karte/gemerkt', stand: 'feinkost', auf: blattMit(() => { __save().extra.wunschStadt = 'plan:bahnhofskueche'; }, () => __mess.szene().freude?.wunsch?.zeige(__save().stadt)) },
  { id: 'karte/gesperrt', da: DA.blatt, stand: 'feinkost', auf: blattMit(() => { delete __save().shops.bahnhof; __save().city.goals[5] = false; __save().city.tally.made.kaese = 4; }, () => __mess.szene().openCard('bahnhof', false)) },
  { id: 'karte/milchwerk', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openCard('werk', false)) },
  { id: 'karte/milchwerk-bau', da: DA.blatt, stand: 'feinkost', auf: blattMit(werkBau.eins, () => __mess.szene().openCard('werk', false)) },
  { id: 'karte/milchwerk-probe', da: DA.blatt, stand: 'feinkost', auf: blattMit(werkBau.probe, () => __mess.szene().openCard('werk', false)) },
  { id: 'karte/milchwerk-fertig', da: DA.blatt, stand: 'feinkost', auf: blattMit(werkBau.fertig, () => __mess.szene().openCard('werk', false)) },
  // Die Bauzeit (Baukasse, besondere Schicht) und das fertige Werk mit der Werkschicht, dazu die Schilder am Werk (seit 0.99.54).
  ...[
    ['werk-teile', { fehlt: true, kasse: 60000 }], ['werk-ohne-plan', { fehlt: true, plan: false }], ['werk-teile-mehr', { fehlt: true, kasse: 335000, geschafft: true }],
    ['werk-kassen', { etappe: 1, kasse: 150000, geld: 113000, kassen: true }], ['werk-mehr', { etappe: 1, kasse: 620000 }], ['werk-generalprobe', { etappe: 2, kasse: 250000 }], ['werk-voll', { etappe: 2, kasse: 700000 }], ['werk-bereit', { etappe: 2, kasse: 700000, geschafft: true }],
    ['werk-neu', { gebaut: true, geld: 9e6 }], ['werk-netz', { gebaut: true, gesehen: true, stufe: 4, siegel: { wiesenau: 14, muehlbach: 6 } }], ['werk-landes', { gebaut: true, gesehen: true, siegel: 25 }],
    ['schild-neu', { gebaut: true, schild: true }], ['schild-netz', { gebaut: true, gesehen: true, schild: true, siegel: { wiesenau: 14 } }], ['schild-landes', { gebaut: true, gesehen: true, schild: true, siegel: 25 }],
  ].map(([n, o]) => ({ id: 'karte/' + n, da: o.schild ? undefined : DA.blatt, stand: 'feinkost', auf: blattMit(werkStand, (o) => {
    const s = __mess.szene();
    if (!o.schild) return void s.openCard('werk', false);
    const p = s.stopAt('werk');
    s.setView(p.x, p.y, 0.62);
    s.apply();
  }, o) })),
  // Zu wenig Geld: Neben jedem Kaufknopf steht „Merken“. Dazu die Erleichterungen am Brett.
  ...[['haus-knapp', () => __mess.szene().openHouse(__town.layout.placed.find((p) => p.id === 'bauernhaus'))], ['grundstueck-knapp', () => __mess.szene().zumWunsch('grund:4')],
    ['markt-knapp', () => __mess.szene().openCard('bahnhof', false)], ['milchwerk-knapp', () => __mess.szene().openCard('werk', false)],
    ['brett-tauschfrei', () => __mess.szene().openHub('auftraege', false)], ['brett-koerbe', () => __mess.szene().openHub('liefern', false)], ['brett-helfer-knapp', () => __mess.szene().openHub('helfer', false)], ['brett-projekte-knapp', () => __mess.szene().openHub('projekte', false)],
  ].map(([n, fn]) => ({ id: 'karte/' + n, da: DA.blatt, stand: 'feinkost', auf: blattMit((n) => {
    const s = __save(), c = s.city;
    if (n === 'milchwerk-knapp') { c.rankMin = 9; c.built.milchwerk = 1; c.fest = true; }
    if (n === 'markt-knapp') { delete s.shops.bahnhof; c.goals[5] = true; c.plans = ['markt_bahnhof']; c.progress.markt_bahnhof = __city.building('markt_bahnhof').parts.map((q) => q.n); }
    s.perks.tausch = s.perks.koerbe = 1;
    s.stadt = 10;
  }, fn, n) })),
  { id: 'karte/chronik', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openAlbum(0)) },
  { id: 'karte/menue', da: DA.blatt, stand: 'feinkost', auf: blatt('mittel', () => __mess.szene().openMenu(false)) },
  // Alle fünf Kacheln unter „Spielen“: Wache, Challenge, Rätsel, Werkschicht und Sahne-Laden.
  { id: 'karte/menue-voll', da: DA.blatt, stand: 'feinkost', auf: blattMit(() => { const c = __save().city; c.rankMin = 9; c.built.milchwerk = 1; c.fest = true; __save().sahne = 5; }, () => { const p = __town.layout.placed; if (!p.some((x) => x.id === 'wachhaus')) p.push({ ...p[0], id: 'wachhaus' }); __mess.szene().openMenu(false); }) },
  { id: 'karte/eroeffnung', mindest: 3, da: () => !!__mess.szene().festBox, stand: 'feinkost', auf: async (h) => { await szene(h, 'Map', { quiet: true, focus: 'bahnhof', opened: true }); await h.bis(() => !!__mess.szene().festBox, null, 'die Feier'); } },
  // Seit 0.99.54: der Zettel „Heute“ mit allem darauf, die Bitten der Kundschaft und was mit ihnen zusammengelegt ist.
  { id: 'tafeln/heute', da: DA.decke, stand: 'feinkost', auf: tafel(() => __heute.open(__mess.szene(), { picknick: () => {}, aufgabe: () => {} })) },
  { id: 'tafeln/bitten', da: DA.decke, weiter: WEITER.bitten, stand: 'feinkost', auf: tafel(() => __bitten.open(__mess.szene())) },
  { id: 'tafeln/bitten-erfuellt', da: DA.decke, stand: 'feinkost', auf: tafel(() => __bitten.open(__mess.szene(), {}, { reiter: 1, seite: 0, detail: '' })) },
  { id: 'tafeln/bitten-brief', da: DA.decke, stand: 'feinkost', auf: tafel(() => __bitten.open(__mess.szene(), { detail: 'brief:hof' })) },
  { id: 'tafeln/bitten-tour', da: DA.decke, stand: 'feinkost', auf: async (h) => { await szene(h, 'Menu', { quiet: true }, BITTEN); await h.g(() => __bitten.open(__mess.szene(), { detail: 'tour:mia' })); } },
  { id: 'tafeln/meister', da: DA.decke, stand: 'feinkost', auf: tafel(() => __meister.open(__mess.szene(), () => {})) },
  { id: 'tafeln/baender', da: DA.decke, stand: 'feinkost', auf: tafel(() => { __meister.open(__mess.szene(), () => {}); __mess.szene().children.getByName('meister:plus').emit('pointerdown'); }) },
  { id: 'tafeln/woche', da: DA.decke, stand: 'feinkost', auf: tafel(() => __heute.woche(__mess.szene())) },
  { id: 'tafeln/auszeichnungen', da: DA.decke, stand: 'feinkost', auf: tafel(() => __album.notebook(__mess.szene(), { tab: 2, seite: 'auszeichnungen' })) },
  { id: 'einstellungen/karte', da: DA.decke, stand: 'feinkost', auf: blatt('mittel', () => __sehen.settings(__mess.szene(), { menu: true })) },
  { id: 'einstellungen/sehen', da: DA.decke, stand: 'feinkost', auf: blatt('mittel', () => __sehen.open(__mess.szene(), true)) },
  { id: 'einstellungen/pause', da: DA.decke, stand: 'bahnhof', auf: async (h) => { await schicht(h, 'bahnhof', { weiter: true }); await h.g(() => __mess.szene().pause()); } },
];

// Seit 0.99.54: die Werkschicht im Laden. Die Starttafel vor der ersten Lieferung und die mit Kaution, die Schicht mit Fahrplan und
// Jackis Hinweis, ein Zug am Gleis mit Ladezettel. `bis` ist die Sekunde der Schicht, bei -1 kurz nach der Ankunft des ersten Zugs.
const werkOrt = (stadt, stufe, n, bis) => async (h) => {
  await h.zurueck();
  await h.g(([stadt, stufe, n]) => {
    __werk.schalteWerk(true);
    const sv = __save();
    sv.city.built.milchwerk ||= 1;
    Object.assign(sv.werk, __werk.freshWerk(), { gesehen: true, n, lauf: n });
    for (const st of __werk.STAEDTE) sv.werk.siegel[st.id] = 5;
    sv.werk.siegel[stadt] = (stufe - 1) * 5;
    sv.stadt = 500000;
    __mess.nach('Werk', {});
    __mess.szene().liefern(stadt);
  }, [stadt, stufe, n]);
  await h.bis(() => { const s = __mess.szene(); return s.scene.key === 'Game' && s.startOpen > 0; }, null, 'die Starttafel der Werkschicht steht');
  if (bis === null) return;
  await h.g((bis) => {
    const s = __mess.szene(), b = s.children.getByName('schicht-starten');
    b.emit('pointerdown'); b.emit('pointerup');
    __mess.schritt(Math.round((bis < 0 ? s.trains[0].at + 0.5 : bis) * 20));
    s.running = false;
  }, bis);
};
ORTE.push(
  { id: 'laden/werk-start', stand: 'bahnhof', auf: werkOrt('wiesenau', 1, 0, null) },
  { id: 'laden/werk-kaution', stand: 'bahnhof', auf: werkOrt('hafenbrueck', 4, 12, null) },
  { id: 'laden/werk-hinweis', stand: 'bahnhof', auf: werkOrt('wiesenau', 1, 0, 2) },
  { id: 'laden/werk-fahrplan', stand: 'bahnhof', auf: werkOrt('sonnental', 3, 12, 4) },
  { id: 'laden/werk-zug', stand: 'bahnhof', auf: werkOrt('bergried', 5, 12, -1) },
);
