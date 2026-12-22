// Einen Spielstand hinlegen und das Spiel damit neu laden (seit 0.99.2). Zwei Fallen, die Läufe auf langsamen Rechnern wackeln ließen:
// Die alte Seite sichert noch einmal von selbst und schreibt ihren Stand über den neuen, und nach einer festen Pause malt das Spiel
// manchmal noch seine Bilder. Deshalb darf die alte Seite nichts mehr schreiben, und gewartet wird auf die erste Szene.

/** Wartet, bis nach dem Laden die erste Szene läuft (Karte, Titelbild, Vorgeschichte …). */
export const bereit = async (p, ms = 1300) => {
  const t0 = Date.now();
  await p.waitForTimeout(ms);
  await p.waitForFunction(() => { const g = window.__game; return !!g && g.isRunning && g.scene.getScenes(true).some((s) => !['Boot', 'Cursor'].includes(s.scene.key)); }, null, { timeout: 45000, polling: 100 })
    .catch(() => console.log('START NOT FOUND: nach 45 s läuft keine Szene'));
  // Kam die Szene erst nach der Pause, bekommt sie noch einen Moment für ihr erstes Bild.
  if (Date.now() - t0 > ms + 250) await p.waitForTimeout(800);
};

/** Legt den Spielstand hin und lädt neu, mit `url` auch über eine andere Adresse. */
export const laden = async (p, key, stand, { url = '', ms = 1300 } = {}) => {
  await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, [key, stand]);
  if (url) await p.goto(url); else await p.reload();
  await bereit(p, ms);
};
