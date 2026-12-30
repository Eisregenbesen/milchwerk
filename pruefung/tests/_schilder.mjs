// Gemeinsame Hilfe für feiern.mjs und schriftbausteine.mjs: alle Sätze, die das Spiel als Papierschild zeigt (`melde` und die Erfolge in
// src/meldungen.ts), in einer Sprache, dazu ein Test im Spiel, ob sie an ihrem Platz ganz und lesbar dastehen.
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

/** Alle Schilder in einer Sprache: `ueberall` und `abend` (siehe _schilder.ts), je Satz [Art, Kopf, Text]. */
export async function schilder(sprache) {
  const bau = await rolldown({ input: fileURLToPath(new URL('./_schilder.ts', import.meta.url)), platform: 'node', logLevel: 'silent' });
  const { output } = await bau.generate({ format: 'esm', codeSplitting: false });
  const { saetze } = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
  return saetze(sprache);
}

/**
 * Läuft im Spiel: malt jeden Satz an den Platz der Szene und räumt ihn wieder weg. `gekuerzt` und `klein` nennen, was nicht ganz oder zu
 * klein dasteht, `flaechen` die Rechtecke der Schilder, das breiteste und das höchste zuerst.
 */
export function messe([sc, liste]) {
  const s = window.__game.scene.getScene(sc);
  const p = window.__feier.platz(s);
  const min = s.scale.height > s.scale.width ? 20.4 : 16;
  const gekuerzt = [], klein = [], alle = [];
  for (const [art, head, text] of liste) {
    const box = window.__feier.male(s, { head, text }, p);
    const t = box.list.filter((o) => o.type === 'Text');
    if (t[0].text !== head || t[1].text !== text) gekuerzt.push([art, ...t.map((o) => o.text)]);
    if (t.some((o) => parseFloat(o.style.fontSize) * o.scaleX < min - 0.05)) klein.push([art, text]);
    const k = p.k ?? 1;
    alle.push({ text, x: box.x - box.width * k / 2, y: box.y - box.height * k / 2, r: box.x + box.width * k / 2, b: box.y + box.height * k / 2, hoch: box.height, breit: box.width });
    box.destroy();
  }
  const groesstes = (f) => alle.reduce((a, b) => (b[f] > a[f] ? b : a));
  return { gekuerzt, klein, flaechen: [groesstes('breit'), groesstes('hoch')] };
}
