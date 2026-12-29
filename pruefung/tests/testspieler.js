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
    if (window.rufProbe && s.zeig?.ruf) {
      const {o,ruf}=s.zeig;
      const p=window.rufProbe;
      if (!p.dauer) {
        p.auftrag=o.kind;
        p.ware=ruf.product.id;
        p.zeit=o.patience;
        p.reaktion=s.__cd;
        p.leben=ruf.life;
        window.rufStart={o,ruf};
      }
      p.dauer += dt;
    } else if (window.rufProbe?.dauer && window.rufStart) {
      const {o,ruf}=window.rufStart;
      window.rufProbe.ende={fertig:o.ready,ort:ruf.st,leben:ruf.life,zeit:o.patience};
      window.rufStart=null;
    }
    s.__cd = (s.__cd ?? 0.5) - dt;
    if (s.__cd > 0) return;
    if (cfg.alltag) {
      // Eigener Strom für wechselnde Griffdauer und kurze Denkpausen.
      // Kein Einfluss auf die Zufallsfolge für Lieferungen oder Bestellungen.
      const zufall = () => (cfg.takt = (Math.imul(cfg.takt,1664525)+1013904223)>>>0) / 4294967296;
      if (zufall() < .025) { s.__cd = .7 + zufall()*1.6; act('pause'); return; }
      cfg.drag = cfg.zug * (.74 + zufall()*.52);
      cfg.serve = cfg.kasse * (.7 + zufall()*.6);
      cfg.abgelenkt = zufall() < .12;
    }
    // 1) fertige Bestellung abkassieren (wenig Geduld zuerst)
    if (window.rufProbe && s.zeig?.ruf) window.rufProbe.aktionen++;
    let o = null;
    for (const x of s.orders) if (x && x.ready && (!o || x.patience < o.patience)) o = x;
    if (cfg.nurKasse) {
      // Pro Bestellung erst nach einer Reaktionszeit tippen, sonst alles den Helfern überlassen.
      if (s.__gesehen !== o) { s.__gesehen = o; s.__warten = cfg.serve; }
      if (!o || (s.__warten -= dt) > 0) return;
      s.tryServe(o); act('serve'); return;
    }
    if (o) { s.tryServe(o); s.__cd = cfg.serve; act('serve'); return; }
    const room = (sh) => sh.cap - sh.items.length;
    // Wer Jackis einmaligen Tipp befolgt, räumt die markierte Ware vor dem Aufräumen ein.
    // Keine Abkürzung bei Reaktion, Griffdauer oder Fehlgriffchance.
    const hinweis = window.rufFolgen && s.zeig?.ruf;
    if (hinweis && hinweis.st === 'pile' && !hinweis.sour && room(s.stockOf(hinweis.product)) > 0) {
      window.griffZahl++;
      einraeumen(hinweis);
      return;
    }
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
    // Zusatzprobe im Hof. Nur bei Bedarf kochen, sofern keine passende Ware schon zum Einräumen bereitliegt.
    const fehlt = p => (need.get(p) || 0) > s.stockOf(p).items.length;
    const direkt = cfg.gezielt && pile.some(it => !it.sour && fehlt(it.product));
    const idle = !direkt && (s.stations || []).find((st) => (!cfg.gezielt || fehlt(st.product)) && st.left <= 0 && s.shelves.some((sh) => sh.product === st.product) && s.stockOf(st.product).items.length <= 2 && room(s.stockOf(st.product)) > 0);
    if (idle) {
      const milk = pile.filter((it) => !it.sour && !it.pack && inp.includes(it.product.id)).sort((a, b) => a.life - b.life)[0];
      if (milk && (!cfg.gezielt || !need.has(milk.product)) && (s.stockOf(milk.product).items.length >= 2 || milk.life <= 3 || room(s.stockOf(milk.product)) <= 0)) {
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
    if(cfg.rat){
      // Jackis Tipp zum Wartebalken. Bei gleichem Bedarf bleibt die bisherige Reihenfolge.
      const dringend=new Map();
      for(const x of s.orders)if(x&&!x.ready&&x.kind!=='schnapper'&&x.kind!=='pendler'){
        for(const z of x.needs)if(s.stockOf(z.product).items.length<z.n)
          dringend.set(z.product,Math.min(dringend.get(z.product)??2,x.patience/x.max));
      }
      cands.sort((a,b)=>(dringend.get(a.product)??2)-(dringend.get(b.product)??2));
    }
    const it = cfg.abgelenkt && cands.length>1 ? cands[1] : cands[0];
    if (pal && (!it || need.has(pal.product) || !need.has(it.product))) {
      s.unpack(pal, s.stockOf(pal.product)); s.__cd = cfg.drag; act('unpack'); return;
    }
    if (it) return einraeumen(it);
    function einraeumen(it) {
      const sh = s.stockOf(it.product);
      // Eigener Zufallsstrom für einen echten Griff ins falsche Fach.
      // Weder Waren noch Kunden hängen vom Ziehen dieses Wurfs ab.
      if (cfg.fehlgriff && (cfg.griffSeed = (Math.imul(cfg.griffSeed,1664525) + 1013904223) >>> 0) < cfg.fehlgriff * 4294967296) {
        s.reject(it, 'Falsches Fach', true); s.__cd = cfg.drag; act('fehlgriff'); return;
      }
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
