// Große Bilder im Regal am Abend (seit 0.99.54). Die Namen darunter sind lesbar groß, aber ein langer Name nimmt den Bildern nicht den
// Platz: Er wird zuerst etwas schmaler und bekommt erst dann eine zweite Zeile. Gemessen wird die Größe der Bilder unter „Helfer“, wo auf
// Spanisch und Russisch die längsten Namen stehen, dazu die fünf Grundausbauten.
//   node tests/regalbilder.mjs <port|kurz|land> <de|en|es|ru|alle>     Endet mit „ALLES OK“.
import { abend, oeffne, werte } from './_orte.mjs';

const { form, sprachen } = werte();
/**
 * So groß sind die Bilder mindestens, gemessen an ihrer längeren Seite (der Lieferwagen ist breit): höchstens ein Zehntel kleiner als in
 * 0.99.53, als die Namen noch zu klein waren. Unter „Ausbauen“ stehen seither die eigenen Ausbauten des Markts auf einem zweiten Brett.
 */
const HOCH = { kurz: { helfer: 74, laden: 70 }, port: { helfer: 145, laden: 100 }, land: { helfer: 100, laden: 100 } }[form];
if (!HOCH) throw Error(`Form „${form}“ prüft dieser Lauf nicht`);
const h = await oeffne(form);
let fehler = 0;
for (const lang of sprachen) {
  await h.starte('bahnhof', lang);
  for (const markt of ['hof', 'dorf']) {
    h.ort(`${markt} ${lang}`);
    await abend(h, markt, { stars: 3 }, { vorher: () => { const sv = __save(); for (const m of [sv, ...Object.values(sv.shops)]) m.upgrades = {}; } });
    for (const [tab, mindest] of Object.entries(HOCH)) {
      const bilder = await h.g((tab) => {
        const s = __mess.szene();
        s.tab = tab;
        s.wahl = '';
        s.scene.restart(s.stats);
        __mess.schritt(3);
        return __mess.szene().tafel.regal.list.filter((o) => o.type === 'Image' && o.originY === 1).map((o) => Math.round(Math.max(o.displayHeight, o.displayWidth)));
      }, tab);
      await h.foto(`regalbilder_${form}_${lang}_${markt}_${tab}`);
      const gut = bilder.length >= 5 && Math.min(...bilder) >= mindest;
      if (!gut) fehler++;
      console.log(`${gut ? 'ok    ' : 'FEHLER'} ${markt} ${lang}, ${tab}: Bilder ${bilder.join(', ')} groß, mindestens ${mindest}`);
    }
  }
}
await h.zu();
console.log('errors ' + JSON.stringify(h.fehler));
if (h.fehler.length) fehler++;
console.log(fehler ? `${fehler} Fehler` : 'ALLES OK');
process.exit(fehler ? 1 : 0);
