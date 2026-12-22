// In-page Testspieler für Milchwerk (Kopie aus milchwerk-konzepte/balancing-werkzeuge/bot.js, seit 0.54 für tests/ersttag.mjs). Wird per addInitScript geladen.
// window.__botCfg = { drag: 0.75, serve: 0.35, on: true }
(() => {
  const INPUT = {
    hof: ['vollmilch', 'fettarm'], dorf: ['landmilch', 'buttermilch'], markt: ['hmilch', 'laktosefrei'], bio: ['heumilch'],
    gross: ['milchtray', 'baristamilch'], feinkost: ['rohmilch'], bahnhof: ['frischmilch'],
  };
  window.__botCfg = window.__botCfg || { drag: 0.75, serve: 0.35, on: true };
  window.__botStats = { acts: {} };
  const act = (k) => { window.__botStats.acts[k] = (window.__botStats.acts[k] || 0) + 1; };

  function botStep(s, dt) {
    const cfg = window.__botCfg;
    if (!cfg.on || !s.running) return;
    s.__cd = (s.__cd ?? 0.5) - dt;
    if (s.__cd > 0) return;
    // 1) fertige Bestellung abkassieren (wenig Geduld zuerst)
    let o = null;
    for (const x of s.orders) if (x && x.ready && (!o || x.patience < o.patience)) o = x;
    if (o) { s.tryServe(o); s.__cd = cfg.serve; act('serve'); return; }
    const room = (sh) => sh.cap - sh.items.length;
    // 2) Saures aus dem Regal
    for (const sh of s.shelves) {
      const i = sh.items.findIndex((it) => it.sour);
      if (i >= 0) {
        const it = sh.items[i];
        sh.items.splice(i, 1); it.shelf = null; s.relayout(sh); s.trash(it);
        s.__cd = cfg.drag; act('sourShelf'); return;
      }
    }
    const pile = s.items.filter((it) => it.st === 'pile');
    // 3) Saures aus der Lieferzone
    const sp = pile.find((it) => it.sour);
    if (sp) { s.trash(sp); s.__cd = cfg.drag; act('sourPile'); return; }
    // Was offene Bestellungen brauchen
    const need = new Map();
    for (const x of s.orders) if (x && !x.ready && x.kind !== 'schnapper') for (const n of x.needs) need.set(n.product, (need.get(n.product) || 0) + n.n);
    // 4) Maschine füllen
    const mode = window.__save().mode;
    const inp = INPUT[mode] || [];
    const idle = (s.stations || []).find((st) => st.left <= 0 && s.shelves.some((sh) => sh.product === st.product) && s.stockOf(st.product).items.length <= 2 && room(s.stockOf(st.product)) > 0);
    if (idle) {
      const milk = pile.filter((it) => !it.sour && !it.pack && inp.includes(it.product.id)).sort((a, b) => a.life - b.life)[0];
      if (milk && (s.stockOf(milk.product).items.length >= 2 || milk.life <= 3 || room(s.stockOf(milk.product)) <= 0)) {
        s.cook(milk, idle); s.__cd = cfg.drag; act('cook'); return;
      }
    }
    // 5) Paletten auspacken (Großmarkt)
    const pal = pile.find((it) => it.pack && !it.sour && room(s.stockOf(it.product)) > 0);
    // 6) Einräumen: zuerst, was Bestellungen brauchen, dann Kühlware, dann das Älteste
    const cands = pile.filter((it) => !it.sour && !it.pack && room(s.stockOf(it.product)) > 0);
    cands.sort((a, b) => {
      const na = need.has(a.product) ? 1 : 0, nb = need.has(b.product) ? 1 : 0;
      if (na !== nb) return nb - na;
      const ca = a.product.group === 'kuehl' ? 1 : 0, cb = b.product.group === 'kuehl' ? 1 : 0;
      if (ca !== cb) return cb - ca;
      return a.life - b.life;
    });
    const it = cands[0];
    if (pal && (!it || need.has(pal.product) || !need.has(it.product))) {
      s.unpack(pal, s.stockOf(pal.product)); s.__cd = cfg.drag; act('unpack'); return;
    }
    if (it) {
      const sh = s.stockOf(it.product);
      let at = sh.items.findIndex((x) => !x.sour && x.life > it.life);
      if (at < 0) at = sh.items.length;
      s.place(it, sh, at, true); s.__cd = cfg.drag; act('place'); return;
    }
    // 7) Leergut
    const em = s.crate && s.empties.find((e) => e.st === 'pile');
    if (em) { s.collectEmpty(em); s.__cd = cfg.drag; act('empty'); return; }
    s.__cd = 0.1;
  }

  // Den Schritt der Spielszene einmal umhüllen, sobald es sie gibt.
  const hook = setInterval(() => {
    const g = window.__game;
    if (!g || !g.scene) return;
    const s = g.scene.getScene('Game');
    if (!s) return;
    const proto = Object.getPrototypeOf(s);
    if (proto.__botHooked) { clearInterval(hook); return; }
    const orig = proto.step;
    proto.step = function (dt) { orig.call(this, dt); try { botStep(this, dt); } catch (e) { window.__botErr = String(e && e.stack || e); } };
    proto.__botHooked = true;
    clearInterval(hook);
  }, 50);
})();
