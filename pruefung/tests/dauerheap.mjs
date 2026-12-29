// Optionale Diagnose im isolierten Browser. Der komplette Speicherabzug bleibt ausschließlich im RAM.
// Ausgegeben werden nur Häufigkeiten, Objekttypen und Größen. Keine Quelltexte oder gespeicherten Werte.
export async function profil(cdp) {
  const teile = [];
  const empfang = ({ chunk }) => teile.push(chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', empfang);
  try {
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  } finally {
    cdp.off('HeapProfiler.addHeapSnapshotChunk', empfang);
  }
  const { snapshot, nodes, strings } = JSON.parse(teile.join(''));
  const { node_fields: felder, node_types: typen } = snapshot.meta;
  const typ = felder.indexOf('type'), name = felder.indexOf('name'), bytes = felder.indexOf('self_size');
  const gruppen = {}, klassen = Object.create(null);
  function zaehle(liste, key, b) {
    const z = liste[key] ??= { anzahl: 0, bytes: 0 };
    z.anzahl++;
    z.bytes += b;
  }
  for (let i = 0; i < nodes.length; i += felder.length) {
    const art = typen[typ][nodes[i + typ]];
    zaehle(gruppen, art, nodes[i + bytes]);
    if (art !== 'object' && art !== 'native' && art !== 'closure') continue;
    const k = strings[nodes[i + name]];
    if (k.length <= 60 && /^[a-zA-Z0-9._ $<>:()\-]*$/.test(k)) zaehle(klassen, art + '/' + k, nodes[i + bytes]);
  }
  return { gruppen, klassen };
}

// Nur schwache Verweise auf die erste vollständige Runde. Die Prüfung hält kein Spielobjekt am Leben.
export async function merken(page, ort) {
  await page.evaluate(ort => {
    const liste = window.__ersteRunde ??= {};
    const s = __game.scene.getScene(ort);
    liste[ort] = s.children.list.map(o => new WeakRef(o));
    if (ort === 'Map') liste.Kartenobjekte = Array.from(s.bilder.dinge, d => new WeakRef(d));
    if (ort === 'Game') {
      liste.Waren = [...s.items, ...s.shelves.flatMap(sh => sh.items)].map(o => new WeakRef(o));
      liste.Sortierer = s.sorters.map(o => new WeakRef(o));
    }
  }, ort);
}

const vorher = new WeakMap();
export async function pruefen(page) {
  const { texturen, ...befund } = await page.evaluate(() => ({
    texturen: Object.keys(__game.textures.list).filter(k => /^[a-zA-Z0-9_äöüÄÖÜ-]{1,60}$/.test(k)),
    ersteRunde: Object.fromEntries(Object.entries(__ersteRunde).map(([k, ref]) =>
      [k, { vorher: ref.length, nochDa: ref.filter(r => r.deref() !== undefined).length }])),
    // Nur technische Typen und Positionen der verbliebenen Testobjekte, keine Textinhalte.
    rest: (window.__ersteRunde.Game ?? []).flatMap((r, i) => {
      const o = r.deref();
      return o ? [[i, o.type, !!o.scene, !!o.parentContainer]] : [];
    }).slice(0, 5),
    jubel: window.__feier?.jubelLog?.length,
  }));
  befund.paare = texturen.filter(k => /^karte_bild_[a-z]+_[a-z]+$/.test(k)).length;
  if (!process.env.ALT && (befund.paare > 4 || !(befund.jubel <= 24))) throw Error('Grenze für Tageskarten oder Jubel überschritten');
  const alt = vorher.get(page);
  const neu = new Set(texturen);
  vorher.set(page, neu);
  if (!alt) return befund;
  return { ...befund, hinzu: texturen.filter(k => !alt.has(k)), weg: [...alt].filter(k => !neu.has(k)) };
}
