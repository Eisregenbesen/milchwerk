// Dieselbe voll ausgebaute Stadt in 0.99.33 und 0.99.34. Kein realer Spielstand.
// Bildweise prüfen, ob der schnelle Weg dieselben Teile zeigt wie die Vollprüfung.
import assert from 'node:assert/strict';
import {messe,blick} from './stadtprobe.mjs';
async function lauf(url,alt){
 const liste=[];
 await messe(url,async p=>{
   assert.equal(await p.evaluate(()=>!!__game.renderer.gl),!!process.env.WEBGL);
   await blick(p,1800,2100,1.08);
   for(const art of ['Schieben','Zoom','Fahrt']){
     const wert=await p.evaluate(art=>{
       const b=m.bilder,dinge=[...b.dinge],proto=Object.getPrototypeOf(dinge[0]);
       const pruefe=proto.pruefe,faktor=proto.faktor,schritt=m.schritt,draussen=proto.draussen;
       let ausgelassen=0,umrechnung=0,sicht=0,schritte=0,abgleich=0,reserve=0,kacheln=0,differenz=0,anker=0;
       const waehle=b.waehleUmfeld;
       let bestand=0,nah=0,vorauswahl=0;
       if(waehle)b.waehleUmfeld=function(v){vorauswahl+=this.dinge.size;return waehle.call(this,v);};
       const fehler=new Set();
       let zaehle=true;
       proto.faktor=function(t){if(zaehle)umrechnung++;return faktor.call(this,t)};
       proto.pruefe=function(v,merken){sicht++;return pruefe.call(this,v,merken)};
       // Ab 0.99.47 zusätzlich zählen, wie oft das gemeinsame Rechteck
       // eine Detailprüfung außerhalb des Sichtfelds erspart.
       if(draussen)proto.draussen=function(v){
         const weg=draussen.call(this,v);
         if(weg)ausgelassen++;
         return weg;
       };
       m.schritt=function(){
         schritte++;
         const r=schritt.call(this);
         bestand+=b.dinge.size;
         nah+=b.nah?.size??b.dinge.size;
         return r;
       };
       const n=96;
       try{
         for(let i=0;i<n;i++){
           const f=i*2*Math.PI/n;
           if(art==='Zoom'){
             const p=m.mid,ort=m.karteBei(p.x,p.y),z=1.08+.49*Math.sin(2*f);
             const dy=Math.log(m.view.z/z)/.0016/4;
             for(let r=0;r<4;r++)m.input.emit('wheel',p,[],0,dy,0);
             const neu=m.karteBei(p.x,p.y);
             anker=Math.max(anker,Math.abs(ort.x-neu.x),Math.abs(ort.y-neu.y));
             if(Math.abs(m.view.z-z)>1e-6)fehler.add('Zoomfaktor');
           }else if(art==='Schieben'){
             // Ein Finger, mehrere Bewegungen je Bild, dann ein Richtungswechsel.
             if(!i){m.touches.set(1,{x:450,y:350});m.startGesture(0)}
             for(let j=1;j<=3;j++){
               const f2=f+j*2*Math.PI/(n*3);
               m.touches.set(1,{x:450+360*Math.sin(f2),y:350+235*Math.sin(2*f2)});
               m.moveGesture(16*i+j*4);
             }
           }else m.setView(1800+1280*Math.sin(f),2100-1440*Math.cos(f),.8+.4*Math.sin(2*f));
           step(1,false);
           const z=m.view.z,v={x:-m.world.x/z,y:-m.world.y/z,w:m.scale.width/z,h:m.scale.height/z};
           zaehle=false;
           for(const d of b.dinge){
             const vor=d.imBlick;
             pruefe.call(d,v,false);
             if(vor!==d.imBlick){fehler.add(d.key);differenz++}
             abgleich++;
           }
           zaehle=true;
           for(const q of m.boden.fein){
             if(!q.bild||q.zuletzt!==m.boden.takt)continue;
             kacheln++;
             if(q.bild.visible)continue;
             reserve++;
             if(q.x<v.x+v.w&&q.y<v.y+v.h&&q.x+512/q.k>v.x&&q.y+512/q.k>v.y)fehler.add(q.id);
           }
         }
       }finally{
         if(waehle)b.waehleUmfeld=waehle;
         if(draussen)proto.draussen=draussen;
         proto.faktor=faktor;proto.pruefe=pruefe;m.schritt=schritt;
         m.touches.clear();m.drag=null;m.gestureMoved=false;
       }
       return {art,n,schritte,bestand,nah,vorauswahl,sicht,ausgelassen:draussen?ausgelassen:undefined,umrechnung,abgleich,differenz,anker,reserve,kacheln,fehler:[...fehler].slice(0,6)};
     },art);
     console.log(JSON.stringify({alt,...wert}));
     assert.deepEqual(wert.fehler,[]);
     if(wert.vorauswahl && art==='Schieben')assert.ok(wert.nah+wert.vorauswahl<wert.bestand);
     if(wert.ausgelassen!=null)assert.ok(wert.ausgelassen>0);
     if(art==='Zoom'){
       assert.ok(wert.anker<1e-5);
       assert.ok(alt?wert.schritte>=4*wert.n:wert.schritte<=wert.n+2);
     }
     liste.push(wert);
     await blick(p,1800,2100,1.08);
   }
   if(!alt){
     // Dasselbe Ausschnittobjekt bewegt sich vom leeren Gelände direkt
     // über eine Randwolke. Ihre Ebene muss sofort wieder sichtbar werden.
     const wolke=await p.evaluate(()=>{
       const d=[...m.bilder.dinge].find(o=>o.key.startsWith('wolke_'));
       const v={x:-100000,y:-100000,w:600,h:600};
       m.wolken(500,v);
       const leer=!d.opt.ebene.visible;
       v.x=d.x-300;v.y=d.y-300;
       m.wolken(700,v);
       const rand=d.opt.ebene.visible;
       m.schritt();
       return {leer,rand};
     });
     assert.deepEqual(wolke,{leer:true,rand:true});
     // Bei zwei Fingern den Punkt unter ihrer Mitte festhalten.
     const pinch=await p.evaluate(()=>{
       m.touches.set(1,{x:400,y:310});m.touches.set(2,{x:700,y:310});m.startGesture(0);
       const weg=m.karteBei(550,310);
       for(let i=0;i<32;i++){
         m.touches.set(1,{x:400-i,y:310+i});m.touches.set(2,{x:700+i,y:310+i});
         m.moveGesture(16*i);step(1,false);
       }
       const ende=m.karteBei(550,341);
       m.touches.clear();m.pinch=null;m.gestureMoved=false;
       return Math.hypot(weg.x-ende.x,weg.y-ende.y);
     });
     console.log('Abweichung Zweifingergeste',pinch);assert.ok(pinch<1e-5);
   }
 });
 return liste;
}
const alt=process.env.ALT?await lauf(process.env.ALT,true):null;
const neu=await lauf(process.env.URL,false);
if(alt)for(let i=0;i<alt.length;i++)assert.ok(neu[i].umrechnung<alt[i].umrechnung);
console.log('Kameraprüfung bestanden.');
