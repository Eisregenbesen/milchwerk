// Reale Stadt mit allen Feldern belegt. Nach build:single starten, ohne URL mit der gebauten dist-single.
import assert from 'node:assert/strict';
import {messe} from './stadtprobe.mjs';
await messe(process.env.URL||new URL('../dist-single/index.html',import.meta.url).href,async p=>{
  const result=await p.evaluate(()=>{
    const c=__save().city, {unitsOf,mitAufstellung}=__city;
    const kopie=structuredClone(c);
    const haus=kopie.town.placed.find(h=>h.level===10);
    const vorher=unitsOf(kopie,haus.id);
    const zwischen=mitAufstellung(kopie,()=>unitsOf(kopie,haus.id));
    haus.level=1;
    const nachher=unitsOf(kopie,haus.id);
    m.time.paused=true;
    const phasen=[[]];
    __takt.zeitspur.wert=k=>{if(k!=='stadtUpload'&&k!=='stadtFreigabe')phasen.at(-1).push(k);};
    c.made.kuhweide=12;
    m.goodsSig='';
    m.goodsTick();
    const bestand=m.goodsSig;
    // Hat sich an Abzeichen und Zielen nichts geändert, bleibt die Leiste seit 0.99.51 stehen.
    const knopf=m.barParts[0];
    for(let i=0;i<3;i++){phasen.push([]);step(1,false);}
    const steht=!!knopf?.scene&&m.barParts[0]===knopf;
    // Eine zwischenzeitliche Spieleraktion darf keinen weiteren Neuaufbau auslösen.
    phasen.push([]);
    m.goodsSig='';
    m.goodsTick();
    m.buildTags();m.drawBar();m.apply();
    phasen.push([]);
    step(2,false);
    // Ändert sich etwas, das auf der Leiste steht, wird sie im dritten Bild neu gebaut. Über den Häusern
    // steht dabei noch dasselbe, darum genügen dort die Warenzeichen (seit 0.99.51).
    // (Die Plakette der Milchwache steht dort seit 0.99.54 nicht mehr, der Hinweis am Zettel „Heute“ schon.)
    const alt=m.barParts[0],gesehen=__save().heuteSeen;
    __save().heuteSeen=!gesehen;
    phasen.push([]);
    m.goodsSig='';
    m.goodsTick();
    for(let i=0;i<3;i++){phasen.push([]);step(1,false);}
    const neu=!!alt&&!alt.scene&&!!m.barParts[0]?.scene;
    __save().heuteSeen=gesehen;
    __takt.zeitspur.wert=undefined;
    m.time.paused=false;
    return {phasen,steht,neu,gleich:bestand===m.goodsState(),vorher,zwischen,nachher};
  });
  const sofort=['stadtProduktion','stadtBestand','stadtSichern'];
  assert.deepEqual(result.phasen,[sofort,['stadtSchilder'],['stadtLeisteGleich'],[],[...sofort,'stadtSchilder','stadtLeiste'],[],
    sofort,['stadtWarenzeichen'],['stadtLeiste'],[]]);
  assert(result.steht,'Unveränderte Leiste bleibt stehen');
  assert(result.neu,'Geänderte Leiste wird neu gebaut');
  assert(result.gleich);
  assert.deepEqual(result.vorher,result.zwischen);
  assert.notDeepEqual(result.vorher,result.nachher);
  console.log('Vollausbau · Bestand und Speicherung sofort, Schilder und Leiste einzeln, unveränderte Leiste bleibt stehen, kein doppelter Neuaufbau, Umbau wirksam');
},{viewport:{width:411,height:891}});
