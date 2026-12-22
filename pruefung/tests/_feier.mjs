// Hilfen für Prüfläufe, die einen Tag beenden (seit 0.96). Der Tagesabschluss beginnt mit einer kleinen Feier: Solange sie läuft,
// überspringt ein Tipp sie nur, und Glückwunsch, Jackis Worte und Schilder kommen erst danach. `tests/feiern.mjs` prüft die Feier selbst.

/** Springt ans Ende der Feier. Läuft keine (Besuch über die Karte, `?titel`), passiert nichts. */
export const nachFeier = async (p) => {
  await p.waitForFunction(() => window.__game.scene.isActive('Shop'), null, { timeout: 20000 }).catch(() => console.log('LADEN NOT FOUND'));
  await p.evaluate(() => { const f = window.__game.scene.getScene('Shop').feier; if (f?.laeuft) f.ueberspringen(); });
};

/** Alle Texte des ganzen Kassenbons: öffnet „Alles zeigen“, liest und schließt wieder. Mit `?titel` steht der Bon schon offen da. */
export const ganzerBon = (p) => p.evaluate(() => {
  const s = window.__game.scene.getScene('Shop');
  const lies = (ab) => { const out = []; const geh = (o, d) => { const dd = Math.max(d, o.depth || 0); if (o.type === 'Text' && o.visible && dd >= ab) out.push(o.text); if (o.type === 'Container') o.list.forEach((c) => geh(c, dd)); }; s.children.list.forEach((o) => geh(o, 0)); return out; };
  if (!s.feier) return lies(0);
  s.feier.zeigeAlles();
  const out = lies(5000);
  s.children.list.find((o) => o.depth === 5000 && o.input).emit('pointerdown');
  return out;
});
