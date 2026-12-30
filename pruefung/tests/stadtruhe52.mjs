// Reale Stadt mit Kamerafahrten, Stillstand, Figuren und Schärfewechsel.
// Den schnellen Pfad gegen eine frische Sichtprüfung jedes Motivs prüfen.
import assert from 'node:assert/strict';
import {messe,blick} from './stadtprobe.mjs';
await messe(process.env.URL||'http://127.0.0.1:5175/',async p=>{
  const blickpunkte=[[1800,2000,1.3],[3200,3100,1.5],[1120,960,.8],[1800,2000,1.3]];
  const daten=[];
  for(const ort of blickpunkte){
    await blick(p,...ort);
    daten.push(await p.evaluate(()=>{
      const k=m.bilder, start=__tempo.sparbetrieb.ruhendeMotive;
      let geprueft=0;
      const pruefe=()=>{
        // Ohne die dauerhafte Vorauswahl, ohne gespeicherte Rechtecke.
        for(const d of k.dinge){
          if(d.neu!==k.offen.has(d))throw Error('Änderungsliste');
          if(d.neu)continue;
          const test=Object.create(d);
          test.bogen={};
          test.pruefe(k.blick,false);
          if(test.imBlick!==d.imBlick)throw Error('Sichtbarkeit '+d.key);
          geprueft++;
        }
        for(const b of k.boegen.values()){
          const sichtbar=[...b.dinge].filter(d=>d.imBlick).length;
          if(sichtbar!==b.sichtbar)throw Error('Bogen '+b.id);
          if(b.gewaehlt && !sichtbar)throw Error('Unsichtbarer Bogen gewählt');
        }
      };
      for(let j=0;j<8;j++){step(55,false);pruefe();}
      return {geprueft,gespart:__tempo.sparbetrieb.ruhendeMotive-start,freiKiB:__tempo.sparbetrieb.freiKiB};
    }));
  }
  console.log(daten);
  assert(daten.every(d=>d.geprueft>0&&d.gespart>0));
}, {viewport:{width:411,height:891},hasTouch:true});
