// Die Stadtkarte im schrägen Blick (seit 0.99.8): node tests/karte3d.mjs [port|land] [canvas]
// Prüft, was nur die gebackenen Bilder betrifft: vergessene Bilder (das Handy verliert die Grafik beim Wechsel der App), der Wechsel
// zwischen halben und vollen Bögen, Ausbau, Tippen auf Dächer, der Blick neben einem Blatt, Verstecke und Kostüme der Feste.
// Gezeichnet wird mit WebGL wie auf dem Handy: Ohne Grafikkarte nähme das Spiel seit 0.99.27 von selbst Canvas, und dort gibt es
// keine Grafik, die verloren gehen könnte. Mit „canvas“ laufen alle übrigen Prüfungen auf diesem Weg.
import { chromium } from '/home/user/milchwerk/node_modules/playwright-core/index.mjs';
import { grafikUrl } from './grafik.mjs';
const [fmt = 'port', weg = 'webgl'] = process.argv.slice(2);
const webgl = weg !== 'canvas';
const vp = fmt === 'land' ? { width: 1280, height: 720 } : { width: 720, height: 1280 };
const GAME = grafikUrl(process.env.URL || 'file:///home/user/milchwerk/dist-single/index.html', webgl);
const KEY = 'milchwerk-save-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', ...(webgl ? ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-webgl'])] });
let bad = 0, good = 0;
const errs = [];
const ok = (c, m, info = '') => { if (c) good++; else { bad++; console.log('FEHLER', m, info === '' ? '' : JSON.stringify(info)); } };

const shop = (o) => ({ day: 9, stars: 30, seen: 15, taler: 9000, upgrades: { h_leitung: 1 }, stock: {}, eventDay: 0, eventId: '', regular: null, streak: 0, totalEarned: 0, xp: 0, level: 0, newSorts: [], tillAt: Date.now(), wishSeen: true, ...o });
const built = { kuhweide: 1, baeckerei: 1, schreinerei: 1, bauernhaus: 3, reihenhaus: 4, brunnen: 1, springbrunnen: 1 };
const stand = {
  v: 3, news: 15, started: true, sahne: 0, sahneSpent: 0, perks: {}, erfolge: [], tutDone: true, won: false, marktOpen: false, music: 0, sound: 0, lang: 'de', hubSeen: true, lastAt: 0,
  mode: 'markt', know: 15, stadt: 900000, miles: ['hof-sterne', 'dorf-sterne', 'markt-sterne'], ...shop({}), shops: { hof: shop({}), dorf: shop({ upgrades: {} }) },
  story: { prolog: 'nein', later: 0, moments: [], notes: [], cards: [], handover: 99 },
  city: {
    goals: Array.from({ length: 7 }, (_, i) => i < 2), shipped: ['hof', 'dorf', 'markt'], rankMin: 0, feste: [], built, lots: Object.entries(built).flatMap(([id, n]) => Array(n).fill(id)),
    made: {}, stock: {}, ruf: { level: 2, xp: 0 }, firstOrders: 3, orders: [], rampAt: Date.now(), rush: {}, fresh: {}, crew: {}, crewOff: [], works: { steg: 10 }, name: 'Teststadt',
    tally: { orders: 5, ordersWith: {}, delivered: {}, made: {}, rush: 0 },
  },
};

/** Öffnet das Spiel mit dem Stand, auf Wunsch mit verschobener Uhr. `warten: false` kommt schon zurück, während es noch lädt. */
async function spiel({ uhr = 0, warten = true } = {}) {
  const ctx = await b.newContext({ viewport: vp, timezoneId: 'Europe/Berlin' });
  await ctx.addInitScript(([key, s, uhr]) => {
    try { localStorage.setItem(key, s); } catch { /* noch keine Seite */ }
    if (!uhr) return;
    const Real = Date, off = uhr - Real.now();
    window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } };
  }, [KEY, JSON.stringify(stand), uhr]);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERROR', (e.stack || '').slice(0, 600)); });
  await p.goto(GAME);
  const h = {
    p, zu: () => ctx.close(),
    g: (code) => p.evaluate(`(async () => { const game = window.__game, s = game.scene.getScene('Map'); ${code} })()`),
    bis: (code, ms = 120000) => p.waitForFunction(`(() => { const game = window.__game, s = game?.scene?.getScene('Map'); ${code} })()`, null, { timeout: ms, polling: 50 }).then(() => true, () => false),
    /** Die Karte steht, das Startbild ist weg, alle Bilder im Blick sind geliefert. */
    steht: () => h.bis(`return s?.sys.settings.status === 5 && s.boden?.aufgebaut && s.bilder.aufgebaut && document.getElementById('start').hidden`),
    ruhe: (ms = 300) => p.waitForTimeout(ms),
    /** Das Handy vergisst alle Bilder und bekommt die Grafik nach `ms` zurück. */
    verlust: (ms = 300) => h.g(`const e = game.renderer.gl.getExtension('WEBGL_lose_context'); e.loseContext(); await new Promise((r) => setTimeout(r, ${ms})); e.restoreContext();`),
  };
  if (warten) { ok(await h.steht(), 'Karte steht nach dem Start'); ok(await h.g('return !!game.renderer.gl') === webgl, 'Gezeichnet wird mit ' + weg); await h.g('s.closeCard(false)'); }
  return h;
}
const haus = (id) => `const h = s.houses.find((x) => x.p.id === '${id}'), at = s.hits.find((x) => x.p === h.p).at;`;

// ---------- Vergessene Bilder ----------
if (webgl) {
  const h = await spiel();
  for (const [was, code] of [['Hausblatt', `${haus('bauernhaus')} s.openHouse(h.p);`], ['Bau-Leiste', 's.closeCard(false); s.enterBuild();']]) {
    await h.g(code);
    await h.ruhe();
    await h.verlust();
    await h.ruhe(600);
    const vor = await h.g('return game.loop.frame');
    ok(await h.bis(`return game.loop.frame > ${vor + 5}`, 8000), `${was} offen, Grafik verloren: Das Spiel läuft weiter`);
    ok(await h.bis(`return s.bilder.aufgebaut && s.boden.aufgebaut && [...s.bilder.vorschau.keys()].every((i) => i.texture.key !== '__DEFAULT')`), `${was}: Alle Bilder kommen zurück`);
  }
  // Im Titelbild vergessen: Die Karte erscheint erst, wenn Boden und Häuser im Blick stehen. Nach 25 Sekunden zeigt das Spiel sie
  // auf jeden Fall (`nachErstemBild`). Braucht ein überlasteter Rechner so lange, sagt das nichts aus, dann folgt ein neuer Versuch.
  let erst;
  for (let k = 0; k < 3; k++) {
    await h.g(`game.scene.getScene('Map').scene.start('Menu')`);
    await h.bis(`return game.scene.isActive('Menu')`);
    await h.verlust(100);
    await h.ruhe(500);
    erst = await h.g(`return await new Promise((fertig) => {
      let zu = 0;
      const f = () => {
        const st = document.getElementById('start');
        if (!st.hidden && !st.classList.contains('weg')) zu ||= performance.now();
        else if (zu) { fertig({ boden: s.boden.aufgebaut, fehlt: [...s.bilder.dinge].filter((d) => d.imBlick && !d.bogen.halb.textur).length, ms: Math.round(performance.now() - zu) }); return; }
        requestAnimationFrame(f);
      };
      game.scene.getScene('Menu').scene.start('Map');
      f();
      setTimeout(() => fertig(null), 120000);
    });`);
    if (!erst || erst.ms < 25000) break;
    console.log('zu langsam, neuer Versuch', JSON.stringify(erst));
  }
  ok(erst?.boden && erst.fehlt === 0, 'Erster Blick auf die Karte: Boden und Häuser stehen schon', erst);
  await h.zu();
  // Beim Laden vergessen: Der Start geht trotzdem zu Ende.
  const l = await spiel({ warten: false });
  await l.bis(`return game && Object.keys(game.textures.list).filter((k) => k.startsWith('karte3d-')).length >= 25`);
  await l.verlust(1);
  ok(await l.steht(), 'Grafik beim Laden verloren: Das Spiel startet trotzdem');
  await l.zu();
}

// ---------- Größe, Ausbau, Tippen, Blick neben dem Blatt ----------
{
  const h = await spiel();
  const mass = () => h.g(`const k = [], t0 = performance.now(); while (performance.now() - t0 < 900) { const d = s.houses.find((x) => x.p.id === 'bauernhaus').ding; if (d.koerper) k.push(Math.abs(d.koerper.scaleX) / d.massstab); await new Promise((r) => requestAnimationFrame(r)); } return [Math.min(...k), Math.max(...k), s.houses.find((x) => x.p.id === 'bauernhaus').ding.textur.key];`);
  await h.g(`${haus('bauernhaus')} s.enterBuild(); s.setView(at.x, at.y, 0.95); s.setPick({ kind: 'move', uid: h.p.uid });`);
  await h.ruhe(600);
  const halb = await mass();
  for (const z of [1.6, 0.95]) {
    await h.g(`${haus('bauernhaus')} s.setView(at.x, at.y, ${z});`);
    await h.bis(`const d = s.houses.find((x) => x.p.id === 'bauernhaus').ding; return ${z > 1 ? 'd.textur === d.bogen.voll.textur' : 'd.textur === d.bogen.halb.textur'}`);
    const m = await mass();
    ok(m[0] > 0.97 && m[1] < 1.1 && m[1] > 1.02, `Haus in der Hand pulsiert in der richtigen Größe (Zoom ${z})`, [halb, m]);
  }
  // Ohne etwas in der Hand zählt das Haus unter dem Finger, auch wenn sein Dach über einem anderen Feld liegt.
  const dach = await h.g(`s.setPick(null); const out = { n: 0, falsch: [] };
    for (const { uid, id } of s.houses.map((h) => h.p)) {
      const at = s.hits.find((x) => x.p?.uid === uid).at; s.setView(at.x, at.y, 0.95);
      for (let i = 0; i < 60; i++) {
        const d = s.houses.find((x) => x.p.uid === uid).ding, r = d.daten.b, k = d.faktor('b');
        const mx = d.x + (r[2] * ((i * 7) % 60) / 60 - r[4]) * k, my = d.y + (r[3] * i / 60 - r[5]) * k;
        s.schritt();
        if (s.hits.find((x) => x.p && x.ding.trifft(mx, my))?.p.uid !== uid) continue;
        const w = s.toWorld(s.world.x + mx * s.view.z, s.world.y + my * s.view.z);
        s.tapBuild(w);
        out.n++;
        if (s.pick?.uid !== uid || s.card) out.falsch.push([id, s.pick?.uid ?? 'nichts', !!s.card]);
        s.closeCard(false); s.setPick(null);
      }
    }
    s.setPick(null); return { n: out.n, falsch: out.falsch.length, z: out.falsch.slice(0, 3) };`);
  ok(dach.n > 100 && dach.falsch === 0, 'Bau-Modus: Ein Tipp auf ein sichtbares Haus nimmt dieses Haus', dach);
  await h.g('s.exitBuild();');
  await h.ruhe();
  // Ein Ausbau auf Stufe 4 bringt ein neues Aussehen: Das alte bleibt stehen, bis das neue geliefert ist, und das Haus hüpft.
  const bau = await h.g(`const p = s.houses.find((x) => x.p.id === 'schreinerei').p; s.closeCard(false); p.level = 4; s.layoutChanged(); const d = s.houses.find((x) => x.p.uid === p.uid).ding;
    return { bild: !!d.koerper && d.textur !== undefined, key: d.key };`);
  ok(bau.bild && bau.key === 'schreinerei_2', 'Neue Bauform: Das Haus ist nie weg', bau);
  ok(await h.bis(`const d = s.houses.find((x) => x.p.id === 'schreinerei').ding; return !d.wechsel && d.bildname === 'schreinerei_2'`), 'Neue Bauform: Das neue Bild kommt');
  const grenze = await h.g(`const out = { n: 0, kriecht: 0, fern: 0 };
    for (const z of [0.4, 0.55, 0.663, 0.95, 1.5]) for (const inset of [{ x: 0, y: 0 }, { x: 0, y: 700 }, { x: 600, y: 0 }]) {
      s.inset = inset;
      for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) {
        const p = { x: -400 + i * 260, y: -1800 + j * 160 }, a = s.limits(z, p), b = s.limits(z, a);
        out.n++;
        if (Math.hypot(a.x - b.x, a.y - b.y) > 0.5) out.kriecht++;
        // Ein Blatt darf den Blick nie enger machen als ohne.
        const alt = s.inset; s.inset = { x: 0, y: 0 }; const c = s.limits(z, p); s.inset = alt;
        if (Math.hypot(a.x - p.x, a.y - p.y) > Math.hypot(c.x - p.x, c.y - p.y) + 0.5) out.fern++;
      }
    }
    s.inset = { x: 0, y: 0 }; return out;`);
  ok(grenze.kriecht === 0 && grenze.fern === 0, 'Neben einem offenen Blatt kriecht der Blick nicht weiter', grenze);
  const frei = await h.g(`const out = []; const q = s.t.quarters[0];
    for (const h of s.houses) { const at = s.hits.find((x) => x.p === h.p).at; s.closeCard(false); s.setView(at.x, at.y, 0.663); s.openHouse(h.p); await new Promise((r) => setTimeout(r, 700));
      const sheet = s.card.parts[1], k = s.toScreen(at.x, at.y); const zu = ${fmt === 'land' ? 'k.x > sheet.x' : 'k.y > sheet.y'}; if (zu) out.push([h.p.id, h.p.c, h.p.r, Math.round(k.x), Math.round(k.y), Math.round(${fmt === 'land' ? 'sheet.x' : 'sheet.y'})]); }
    s.closeCard(false); return out;`);
  ok(frei.length === 0, 'Das angetippte Haus steht neben seinem Blatt', frei);
  ok(await h.g(`return [...s.bilder.dinge].some((d) => d.key === 'boot_0')`), 'Am fertigen Steg liegt ein Boot');
  await h.zu();
}

// ---------- Feste: Verstecke und Kostüme ----------
for (const [fest, uhr, n] of [['Ostern', Date.UTC(2027, 2, 26, 11), 5], ['Erntefest', Date.UTC(2027, 9, 2, 11), 4]]) {
  const h = await spiel({ uhr });
  const eier = await h.g(`for (const e of s.hunt.eggs) { s.setView(e.x, e.fy, 1.5); s.schritt(); }
    return s.hunt.eggs.map((e) => ({ x: Math.round(e.x), y: Math.round(e.fy), hinter: s.hits.filter((t) => t.ding.depth > e.o.depth && t.ding.deckt(e.o.x, e.o.y - 8)).map((t) => t.ding.key), strasse: s.t.roadCells.some((c) => c.c === Math.floor(e.x / 96) && c.r === Math.floor(e.fy / 96)) }));`);
  ok(eier.length === n && eier.every((e) => !e.hinter.length && !e.strasse), `${fest}: Alle Verstecke sind zu sehen`, eier);
  await h.g(`const e = s.hunt.eggs[0]; s.setView(e.x, e.fy, 1.5);`);
  await h.ruhe(700);
  await h.p.screenshot({ path: `/tmp/t/K3D_${fmt}_${fest}.png` });
  await h.zu();
}
{
  const h = await spiel({ uhr: Date.UTC(2027, 1, 6, 11) });
  // Unter dem Kostüm steckt eine ganze Figur: Auch die untere Hälfte des Bilds ist bemalt.
  const kost = await h.g(`const out = {};
    for (const k of Object.keys(s.textures.list).filter((k) => /^town_(ped|gast)\\d+k_0$/.test(k))) {
      const im = await new Promise((r) => s.textures.get(k).snapshot(r)), c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, Math.floor(c.height / 2), c.width, Math.floor(c.height / 2)).data; let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++;
      out[k] = n;
    }
    return out;`);
  ok(Object.keys(kost).length > 0 && Object.values(kost).every((n) => n > 800), 'Fasching: Unter jedem Kostüm steckt eine ganze Figur', kost);
  await h.g(`const w = s.walkers[1]; s.setView(w.fx, w.fy, 1.6);`);
  await h.ruhe(700);
  await h.p.screenshot({ path: `/tmp/t/K3D_${fmt}_Fasching.png` });
  await h.zu();
}
ok(errs.length === 0, `Seitenfehler: ${errs.length}`, errs.slice(0, 3));
console.log(bad ? `ROT: ${bad} Fehler, ${good} ok` : `ALLES OK (${good} ok)`);
await b.close();
process.exit(bad ? 1 : 0);
