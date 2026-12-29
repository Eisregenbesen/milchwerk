// Teststadt mit allen Betrieben. Vergleicht Bedienwege auf Desktop, im Hochformat und mit WebGL.
import {messe} from './stadtprobe.mjs';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const {MOBIL,WEBGL,URL,BILDER}=process.env;
const profil=MOBIL?{isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2}:{viewport:{width:1440,height:810}};
await messe(URL,async p=>{
 const bild=async name=>{
   if(!BILDER)return;
   const data=await p.evaluate(()=>{step(2);return __game.canvas.toDataURL()});
   writeFileSync(resolve(BILDER,name+(MOBIL?'-hoch':'')+(WEBGL?'-gl':'')+'.png'),Buffer.from(data.split(',')[1],'base64'));
 };
 await p.evaluate(()=>{
   window.sv=__save();
   window.knopf=name=>{
     const k=m.card?.parts?.[1]?.list?.find(b=>b.name===name) || m.children.list.find(b=>b.name===name);
     if(!k)throw Error('Fehlender Knopf '+name);
     k.emit('pointerdown');step(50,false);
   };
   m.openOverview(false);step(2);
 });
 await bild('Uebersicht');
 assert.deepEqual(await p.evaluate(()=>{
   knopf('karte:ruhe');step(130);const vorher=m.photoProbe();
   m.zoomStep(1.1);step(30);m.tap(100,300);step();
   return [vorher.on,vorher.seen,m.photoProbe().on];
 }),[true,0,false]);
 await p.evaluate(()=>{
   sv.city.crew.milchbote=0;sv.city.stock={};sv.city.made={kuhweide:4};
   window.eis=__town.layout.placed.find(q=>q.id==='eisdiele');
   m.openHouse(eis);step(65);
 });
 await bild('Zutat');
 const weg=await p.evaluate(()=>{
   knopf('betrieb:quelle');
   const bei=__town.layout.placed.find(o=>o.uid===m.hausBlatt).id;
   knopf('betrieb:holen');
   knopf('betrieb:zurueck');
   const richtig=m.hausBlatt===eis.uid;
   m.closeCard(false);
   sv.city.made.kuhweide=2;
   m.openOverview(false);
   knopf('karte:alle');
   return [bei,richtig,sv.city.stock.rohmilch,sv.city.made.kuhweide];
 });
 console.log('Lieferweg',weg);
 assert.equal(weg[0],'kuhweide');assert.equal(weg[1],true);assert.ok(weg[2]>=5&&weg[3]<1);
 await p.evaluate(()=>{
   m.closeCard(false);
   const blick=sv.blicke.bilder[0];
   if(!blick)throw Error('Erste Aufnahme fehlt');
   // Frühere Momentaufnahme aus anderem Ausbauzustand.
   sv.blicke.bilder.unshift({grund:'anfang',einwohner:0,maerkte:['hof'],werk:false,haeuser:[]});
   m.openAlbum(0); step(30);
   const k=m.hubBtns.find(o=>o.kind==='zeitreise');
   m.card.parts[1].list.find(o=>o.x+m.card.parts[1].x===k.x&&o.y+m.card.parts[1].y===k.y).emit('pointerdown');
   step(12);
 });
 await p.waitForFunction(()=>{step(2,false);return m.bilder.aufgebaut},null,{timeout:80000});
 await bild('Zeitreise');
 // Der helle Kartengrund muss auch unter WebGL auf beiden Seiten des Griffs ankommen.
 assert.ok(await p.evaluate(()=>{
   step(2);
   const mini=document.createElement('canvas');
   const g=mini.getContext('2d'), {width,height}=m.scale;
   mini.width=width;mini.height=height;
   g.drawImage(__game.canvas,0,0,width,height);
   const sheet=m.card.parts[1],z=sheet.getByName('zeit:vergleich');
   return [.06,.94].every(k=>{
     const [r,gr,b]=g.getImageData(sheet.x+z.x+z.width*k,sheet.y+z.y+60,1,1).data;
     return gr>r+10 && b>r+10;
   });
 }), 'Zeitreise ohne Kartengrund');
 const check=await p.evaluate(()=>{
   const sheet=m.card.parts[1],z=sheet.getByName('zeit:vergleich'),griff=sheet.getByName('zeit:griff');
   z.emit('drag',{x:sheet.x+z.x});const links=griff.x;
   z.emit('drag',{x:sheet.x+z.x+z.width});const rechts=griff.x;
   knopf('zeit:1');knopf('zeit:-1');m.closeCard(false);step(2);
   return [rechts-links,z.width,m.textures.exists('mw:vergleich:alt'),m.textures.exists('mw:vergleich:neu')];
 });
 console.log('Zeitreise',check);
 assert.ok(check[0]>460);assert.deepEqual(check.slice(2),[false,false]);
 const platz=await p.evaluate(()=>{
   const l=__town.layout;
   l.stock.push({id:'baum', level:1});
   m.enterBuild({kind:'stock',index:l.stock.length-1});step(4);
   const vorher=JSON.stringify(l);
   if(!m.children.list.find(b=>b.name==='karte:platz'))return ['frei',true];
   knopf('karte:platz');
   return [m.pick.kind,vorher===JSON.stringify(l)];
 });
 console.log('Platzvorschlag',platz);
 assert.equal(platz[1],true);
},profil);
