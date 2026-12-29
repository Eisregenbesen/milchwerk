// Wechselvergleich bei identischen Spielzuständen. Nur Canvas, keine Monitor-FPS.
// Je Paar wird genau einmal simuliert. Die Zeit beider Aufrufe enthält das
// Auslesen eines einzelnen Pixels, um auf das Ende der Zeichenarbeit zu warten.
import {messe,blick} from './stadtprobe.mjs';
import assert from 'node:assert/strict';
await messe(process.env.URL,async p=>{
 const probe=async (ort)=>{
  const werte=await p.evaluate(ort=>{
   const g=__game,r=g.renderer,k=r.gameContext,welt=m.world;
   const basis=welt.list.slice(0,4);
   const werte=[];
   // Der alte Weg zeichnet alle vier Ebenen und auch die vollständig verdeckten Bereiche.
   const gruppen=[welt,...basis];
   const neu=gruppen.map(o=>o.renderCanvas),alt=gruppen.map(o=>Object.getPrototypeOf(o).renderCanvas);
   const zeit=()=>{
    const start=performance.now();
    r.preRender();g.scene.render(r);r.postRender();
    k.getImageData(0,0,1,1);
    return performance.now()-start;
   };
   const ohne=()=>{
    const rueck=[];
    for(const o of m.bilder.schatten.list){
     if(!o.visible||!o.frame.trimmed)continue;
     const f=o.frame,name='vorher_'+f.name;
     const normal=f.texture.has(name)?f.texture.get(name):f.texture.add(name,0,f.cutX-f.x,f.cutY-f.y,f.realWidth,f.realHeight);
     rueck.push([o,f]);o.frame=normal;
    }
    gruppen.forEach((g,i)=>g.renderCanvas=alt[i]);
    try{return zeit()}finally{
     gruppen.forEach((g,i)=>g.renderCanvas=neu[i]);
     for(const [o,f] of rueck)o.frame=f;
    }
   };
   for(let i=-4;i<32;i++){
    if(ort==='Fahrt'||ort==='Zoom'||ort==='Schieben'){
     const f=Math.PI*2*i/32;
     const weg=ort==='Zoom'?0:1;
     m.setView(1800+weg*1280*Math.sin(f),2100-weg*1440*Math.cos(f),ort==='Schieben'?1:.8+.4*Math.sin(2*f));
    }
    step(2,false);
    const a=performance.now();
    let altMs,neuMs;
    if(i%2===0){altMs=ohne();neuMs=zeit()}else{neuMs=zeit();altMs=ohne()}
    if(i>=0)werte.push([+altMs.toFixed(2),+neuMs.toFixed(2),+(performance.now()-a).toFixed(2)]);
   }
   return {werte,cache:welt.cacheStat,modus:__game.canvas.getAttribute('width')+'x'+__game.canvas.getAttribute('height')};
  },ort);
  const a=werte.werte;
  const median=l=>{const s=l.sort((a,b)=>a-b);return +((s[15]+s[16])/2).toFixed(2)};
  const bericht={ort,alt:median(a.map(q=>q[0])),neu:median(a.map(q=>q[1])),paare:a.length,schneller:a.filter(([x,y])=>y<x).length,verhaeltnis:median(a.map(([x,y])=>y/x))};
  console.log(JSON.stringify({bericht,...werte}));
  assert.ok(a.every(t=>t[0]>0 && t[1]>0));
 };
 await blick(p,1800,2000,1);
 if(process.env.TRENNEN){
  await probe('Schieben');
  await blick(p,1800,2100,1);
  await probe('Zoom');
  return;
 }
 await probe('Fahrt');
 await blick(p,1800,660,.8,true);
 await probe('Übersicht');
 await blick(p,1800,2000,1);
 await probe('Zentrum');
});
