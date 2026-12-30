// Nach build:single. Tatsächlicher Stadtstand und vollständiger Neuaufbau müssen übereinstimmen.
import assert from 'node:assert/strict';
import {messe} from './stadtprobe.mjs';
await messe(process.env.URL||'http://127.0.0.1:5175/', async p=>{
  const result=await p.evaluate(()=>{
    const sv=__save(), s=sv.city;
    const eis=__town.layout.placed.find(p=>p.id==='eisdiele');
    m.setView((eis.c+.5)*96,(eis.r+.5)*96,1.3);
    s.crew.milchbote=0;
    s.stock={rohmilch:1};
    s.made.eisdiele=0;
    m.goodsTick();
    step(3,false);
    const alt=m.tags.find(t=>t.kind==='name'&&t.id==='werk').box;
    const knopf=m.barParts[0];
    const tags=()=>m.tags.map(t=>[t.kind,t.id,t.box.visible,t.hit?.w,t.hit?.h,t.box.visible?t.box.x:null,t.box.visible?t.box.y:null]);
    const folge=()=>m.tagLayer.list.map(o=>m.tags.findIndex(t=>t.box===o));
    const daten=[];
    for(let i=0;i<5;i++){
      const vorher=s.stock.eis??0;
      s.made.eisdiele=2;
      m.goodsTick();
      step(3,false);
      const blase=m.tags.find(t=>t.kind==='ware'&&t.id==='eisdiele'&&t.box.visible);
      if(!blase?.hit)throw Error('Eisdiele nicht erreichbar');
      if(i===0){
        const bewegung=m.bobs.find(b=>b.o.parentContainer===blase.box);
        if(!bewegung)throw Error('Bewegung der Sammelblase fehlt');
        const pruefeHoehe=()=>{
          const {o,y0,dy,ms}=bewegung;
          const ziel=y0-dy*(.5-.5*Math.cos(Math.PI*window.uhr/ms));
          if(!blase.box.visible||Math.abs(o.y-ziel)>1e-6)throw Error('Sammelblase ist aus dem Takt');
        };
        pruefeHoehe();
        // Kamera an den gegenüberliegenden Kartenrand schieben.
        m.setView((eis.c+.5)*96<1800?3600:0, (eis.r+.5)*96<2100?4200:0, 1.3);
        step(5,false);
        if(blase.box.visible)throw Error('Die Blase bleibt außerhalb des Bildes sichtbar');
        m.setView((eis.c+.5)*96,(eis.r+.5)*96,1.3);
        step(1,false);
        pruefeHoehe();
      }
      const n=m.bobs.length;
      blase.hit.fn();
      step(2,false);
      daten.push([s.stock.eis-vorher,!!blase.box.scene,m.bobs.every(b=>!!b.o.scene),
        m.tags.some(t=>t.box===alt),m.barParts[0]===knopf,n,m.bobs.length]);
    }
    const a=tags(),z=folge(),anzahl=m.bobs.length;
    m.buildTags();m.apply();
    const b=tags(),y=folge();
    return {daten,gleich:JSON.stringify(a)===JSON.stringify(b),reihenfolge:JSON.stringify(z)===JSON.stringify(y),
      anzahl,neu:m.bobs.length};
  });
  console.log(result);
  assert(result.gleich && result.reihenfolge);
  assert.equal(result.anzahl,result.neu);
  for(const s of result.daten)assert.deepEqual(s.slice(0,5),[2,false,true,true,true]);
  assert.equal(new Set(result.daten.map(d=>d[6])).size,1);
}, {viewport:{width:411,height:891},hasTouch:true});
