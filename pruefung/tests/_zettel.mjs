// Hilfen für Prüfläufe rund um den Zettel „Heute“ (seit 0.99.2). Er ersetzt den Knopf des Fests, das Päckchen „Für dich“ und die Reiter
// „Heute“ und „Woche“ am Auftragsbrett. `tests/zettel.mjs` prüft den Zettel selbst, die anderen Läufe kommen nur an ihm vorbei.

export const zettel = (p) => {
  const page = (o) => p.evaluate((o) => { const r = window.__game.canvas.getBoundingClientRect(); const k = r.width / window.__game.scale.width; return { x: r.left + o.x * k, y: r.top + o.y * k }; }, o);
  /** Zwei Bilder abwarten: Erst dann kennt Phaser Knöpfe, die gerade neu gemalt wurden (sonst geht der Tipp ins Leere). */
  const bild = () => p.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r())); }));
  const tap = async (o, ms = 700) => { if (!o) { console.log('ZETTEL NOT FOUND: nichts zum Antippen'); return false; } await bild(); const q = await page(o); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); return true; };
  /** Der runde Knopf, auf der Karte oder im Titelbild. Null, wenn es ihn dort nicht gibt. */
  const knopf = () => p.evaluate(() => {
    const g = window.__game, h = window.__heute;
    if (g.scene.isActive('Map')) return g.scene.getScene('Map').heuteAt;
    return h.knopf.scene && g.scene.isActive(h.knopf.scene) && h.heuteKnopfStand() ? { ...h.knopf } : null;
  });
  const stand = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__heute.state)));
  /** Was in dieser Zeile stünde, ohne den Zettel zu öffnen. Null, wenn es sie nicht gibt. Das Fest steht bei dem, was mehrere Tage läuft. */
  const zeile = (id) => p.evaluate((id) => { const h = window.__heute.heuteStand(); return id === 'fest' ? h.fest : h.zeilen.find((z) => z.id === id) ?? null; }, id);
  const hit = async (id) => (await stand()).hits.find((h) => h.id === id) ?? null;
  /** Warum der Zettel zu bleibt: was gerade auf der Karte offen oder beschäftigt ist. */
  const warum = () => p.evaluate(() => {
    const g = window.__game, m = g.scene.getScene('Map');
    return JSON.stringify({ szenen: g.scene.getScenes(true).map((s) => s.scene.key), karte: m.card?.id ?? null, busy: m.busy, baut: m.building, an: m.input?.enabled, offen: window.__heute.state.open, blasen: window.__story?.bubbles?.().length ?? 0 });
  });
  const auf = async () => {
    if (!(await stand()).open) {
      const k = await knopf(), t0 = Date.now();
      await tap(k, 200);
      const da = await p.waitForFunction(() => window.__heute.state.open, null, { timeout: 8000, polling: 100 }).then(() => true, () => false);
      if (!da) console.log('ZETTEL NOT FOUND: geht nicht auf', await warum(), JSON.stringify(k));
      else if (Date.now() - t0 > 3000) console.log('Zettel langsam:', Date.now() - t0, 'ms');
      await p.waitForTimeout(450);
    }
    return stand();
  };
  /** Öffnet den Zettel, wenn er zu ist, und tippt auf den Knopf der Zeile (oder auf die Zeile, wenn sie keinen mehr hat). */
  const los = async (id, ms = 900) => { const z = await auf(); return tap(z.hits.find((h) => h.id === `los:${id}`) ?? z.hits.find((h) => h.id === id), ms); };
  const zu = async () => { const x = await hit('zu'); if (x) await tap(x, 600); };
  return { tap, knopf, stand, zeile, hit, auf, los, zu };
};
