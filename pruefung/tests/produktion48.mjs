// Reale Stadt mit allen Feldern belegt. Nach build:single mit URL=… starten.
import assert from 'node:assert/strict';
import {messe} from './stadtprobe.mjs';
await messe(process.env.URL||'http://127.0.0.1:5175/',async p=>{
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
    for(let i=0;i<3;i++){phasen.push([]);step(1,false);}
    // Eine zwischenzeitliche Spieleraktion darf keinen weiteren Neuaufbau auslösen.
    phasen.push([]);
    m.goodsSig='';
    m.goodsTick();
    m.buildTags();m.drawBar();m.apply();
    phasen.push([]);
    step(2,false);
    __takt.zeitspur.wert=undefined;
    m.time.paused=false;
    return {phasen,gleich:bestand===m.goodsState(),vorher,zwischen,nachher};
  });
  const sofort=['stadtProduktion','stadtBestand','stadtSichern'];
  assert.deepEqual(result.phasen,[sofort,['stadtSchilder'],['stadtLeiste'],[],[...sofort,'stadtSchilder','stadtLeiste'],[]]);
  assert(result.gleich);
  assert.deepEqual(result.vorher,result.zwischen);
  assert.notDeepEqual(result.vorher,result.nachher);
  console.log('Vollausbau · Bestand und Speicherung sofort, Schilder und Leiste einzeln, kein doppelter Neuaufbau, Umbau wirksam');
},{viewport:{width:411,height:891}});
