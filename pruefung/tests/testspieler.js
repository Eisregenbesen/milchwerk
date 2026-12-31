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
      // Im Werk zählt die Denkpause je Griff wie beim Rechen-Spieler, nicht je Blick: Wer wartet, schaut alle 0,05 Sekunden hin.
      cfg.denk = 0;
      if (zufall() < .025) {
        if (!s.imWerk) { s.__cd = .7 + zufall()*1.6; act('pause'); return; }
        cfg.denk = .7 + zufall()*1.6;
      }
      cfg.drag = cfg.zug * (.74 + zufall()*.52);
      cfg.serve = cfg.kasse * (.7 + zufall()*.6);
      cfg.abgelenkt = zufall() < .12;
    }
    // Werkschicht (seit 0.99.54): eigene Reihenfolge, siehe `werkStep`.
    if (s.imWerk) {
      // Wie beim Rechen-Spieler wirkt ein Griff erst am Ende seiner Dauer: Erst jetzt geschieht, was beim letzten Mal gewählt wurde.
      // Die Szene wird je Schicht neu aufgebaut: Ein Griff aus der vorigen Schicht gilt nicht mehr.
      const tat = s.__tatIn === s.shelves ? s.__tat : null;
      s.__tat = null;
      if (tat) tat();
      return werkStep(s, cfg);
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
    // Nur mit `ordnet`: Ist das Amt angesagt, rückt er schiefe Fächer gerade, ein Stück je Griff. Ein Mensch sieht dieselben Farben.
    if (cfg.ordnet && s.inspectBox) {
      const farbe = (it) => (it.life >= 5 ? 2 : it.life >= 3 ? 1 : 0);
      for (const sh of s.shelves) {
        const i = sh.items.findIndex((it, k) => k && farbe(it) < farbe(sh.items[k - 1]));
        if (i < 0) continue;
        const [it] = sh.items.splice(i, 1);
        it.origin = { shelf: sh, index: i };
        let at = sh.items.findIndex((x) => farbe(x) > farbe(it));
        if (at < 0) at = sh.items.length;
        s.place(it, sh, at, true); s.__cd = cfg.drag; act('ordnen'); return;
      }
    }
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

  // Werkschicht: derselbe Ablauf wie der Rechen-Spieler in tests/werkschicht.ts (`waehle`), nur mit den echten Griffen des Ladens.
  // Er sieht den Zug am Gleis und die nächsten zwei im Fahrplan. Reihenfolge: Zettel antippen, Milch für den stehenden Zug,
  // fertige Ware einräumen, Milch ins freie Gerät, das der nächste Zettel braucht, Milch fürs Fach, Saures weg.
  function werkStep(s, cfg) {
    const WK = window.__werk;
    const sd = WK.sondertag();
    if (!sd || sd.kind !== 'werk') return;
    const stadt = WK.stadtVon(sd.angebot.stadt);
    const frisch = stadt.regel === 'frisch';
    const TICK = 10, t = 90 - s.timeLeft, stunden = s.hour - 8;
    const milch = s.products[0], mf = s.stockOf(milch);
    const zug = s.trains, zeiten = zug.map((z) => ({ ab: z.at, halt: z.halt }));
    // Ein Griff: jetzt gewählt, am Ende seiner Dauer getan (wenn es dann noch geht).
    const plane = (name, tu) => { s.__tat = tu; s.__tatIn = s.shelves; s.__cd = cfg.drag + (cfg.denk || 0); if (cfg.denk) act('pause'); act(name); };
    const liegt = (it) => it.active && it.st === 'pile';
    const braucht = (k, p) => (zug[k].fracht.find(([x]) => x === p) || [p, 0])[1];
    const lebenBei = (it, wann) => it.life - Math.max(0, Math.floor(wann / TICK + 1e-9) - stunden);
    const taugt = (it, wann) => !it.sour && lebenBei(it, wann) >= (frisch ? WK.WERK.frisch : 1);
    const insFach = (it, sh) => { let at = sh.items.findIndex((x) => !x.sour && x.life > it.life); if (at < 0) at = sh.items.length; s.place(it, sh, at, true); };
    const ausFach = (it, sh) => { sh.items.splice(sh.items.indexOf(it), 1); it.shelf = null; s.relayout(sh); };
    const pile = s.items.filter((it) => it.st === 'pile');
    const paletten = pile.filter((it) => it.pack && !it.sour && it.product === milch);
    const lose = pile.filter((it) => !it.pack && it.product === milch);
    const da = zug.findIndex((z) => z.state === 1);
    const offen = zug.map((_z, k) => k).filter((k) => zug[k].state < 2);
    const blick = offen.filter((k) => zug[k].state === 1).concat(offen.filter((k) => zug[k].state === 0).slice(0, WK.WERK.sicht));
    // Der erste Zug im Blick, für den von dieser Sorte noch etwas fehlt (Regal und laufendes Gerät abgezogen), sonst -1.
    const fehltFuer = (p, laeuft) => {
      let soll = 0;
      for (const k of blick) {
        soll += braucht(k, p);
        const wann = Math.max(t, zug[k].at);
        if (braucht(k, p) && soll > s.stockOf(p).items.filter((it) => taugt(it, wann)).length + laeuft) return k;
      }
      return -1;
    };
    // 1) Alles im Regal: Zettel antippen (wenig Haltezeit zuerst).
    let o = null;
    for (const x of s.orders) if (x && x.ready && (!o || x.patience < o.patience)) o = x;
    if (o) { const z = o; plane('serve', () => { if (s.orders.includes(z)) s.tryServe(z); }); return; }
    const milchZug = fehltFuer(milch, 0);
    const milchInsFach = () => {
      if (mf.items.length >= mf.cap) {
        const alt = mf.items.find((it) => it.sour);
        if (!alt) return false;
        plane('sourShelf', () => { if (mf.items.includes(alt)) { ausFach(alt, mf); s.trash(alt); } });
        return true;
      }
      if (paletten.length) {
        // Für frische Zettel die frischeste Palette, sonst die älteste.
        const p = [...paletten].sort((a, b) => (frisch ? b.life - a.life : a.life - b.life))[0];
        plane('unpack', () => { if (liegt(p) && !p.sour) s.unpack(p, mf); });
        return true;
      }
      const l = lose.filter((it) => taugt(it, t)).sort((a, b) => b.life - a.life)[0];
      if (!l) return false;
      plane('place', () => { if (liegt(l) && !l.sour && mf.items.length < mf.cap) insFach(l, mf); });
      return true;
    };
    // 2) Der Zug steht da und ihm fehlt Milch im Fach.
    if (da >= 0 && milchZug === da && milchInsFach()) return;
    // 3) Fertige Ware, die nicht ins volle Fach passte, einräumen.
    const ueber = pile.find((it) => !it.sour && !it.pack && it.product !== milch && s.stockOf(it.product).items.length < s.stockOf(it.product).cap);
    if (ueber) { plane('place', () => { const sh = s.stockOf(ueber.product); if (liegt(ueber) && !ueber.sour && sh.items.length < sh.cap) insFach(ueber, sh); }); return; }
    // 4) Geräte füllen: das Stück mit der frühesten Frist zuerst.
    const g0 = cfg.zug || cfg.drag;
    const wahl = s.stations.filter((st) => st.left <= 0).map((st) => {
      const k = fehltFuer(st.product, 0);
      if (k < 0) return null;
      const f = WK.zeitfenster(stadt, zeiten, k, st.product.id);
      // Zu früh gemacht wäre es bei der Abfahrt nicht mehr frisch: Das weiß jeder aus dem Satz der Stadt.
      if (frisch && t + g0 + st.def.seconds <= f.von) return null;
      return { st, k, bis: f.bis };
    }).filter(Boolean).sort((a, b) => a.bis - b.bis || a.k - b.k || b.st.def.seconds - a.st.def.seconds);
    if (wahl.length) {
      const { st } = wahl[cfg.abgelenkt && wahl.length > 1 ? 1 : 0];
      // Milch fürs Gerät: lose aus der Lieferzone, sonst Milch aus dem Fach, die kein Zettel im Blick braucht, sonst eine Palette auspacken.
      let m = lose.filter((it) => !it.sour).sort((a, b) => a.life - b.life)[0];
      if (!m) {
        const soll = blick.reduce((n, k) => n + braucht(k, milch), 0);
        const brauchbar = mf.items.filter((it) => taugt(it, t));
        m = mf.items.find((it) => !it.sour && !taugt(it, t)) || (brauchbar.length > soll || (!paletten.length && da < 0 && brauchbar.length > 0 && s.deliveryIn > 3) ? brauchbar[0] : undefined);
      }
      if (m) {
        const stueck = m;
        plane('cook', () => {
          if (st.left > 0 || !stueck.active || stueck.sour) return;
          if (mf.items.includes(stueck)) ausFach(stueck, mf);
          else if (!liegt(stueck)) return;
          s.cook(stueck, st);
        });
        return;
      }
      if (paletten.length) {
        const p = [...paletten].sort((a, b) => a.life - b.life)[0];
        plane('unpack', () => { if (liegt(p) && !p.sour) s.unpack(p, null); });
        return;
      }
    }
    // 5) Milch für die nächsten Zettel ins Fach. Bei „frisch“ erst kurz vorher, im Fach altert sie schneller.
    if (milchZug >= 0 && (!frisch || zug[milchZug].at - t <= TICK) && milchInsFach()) return;
    // 6) Saures aus dem Regal, bei fast vollem Fach auch, was nichts mehr taugt.
    for (const sh of s.shelves) {
      const it = sh.items.find((x) => x.sour) || (sh.items.length >= sh.cap - 1 ? sh.items.find((x) => !taugt(x, t)) : undefined);
      if (it) { plane('sourShelf', () => { if (sh.items.includes(it)) { ausFach(it, sh); s.trash(it); } }); return; }
    }
    s.__cd = 0.05;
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
