import {messe} from './stadtprobe.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {URL,BILDER,HOCH,WEBGL,ALT}=process.env;
await messe(URL,async p=>{
 const bild=async name=>{
   if(!BILDER)return;
   const data=await p.evaluate(()=>{step(2);return __game.canvas.toDataURL()});
   writeFileSync(BILDER+'/'+name+(HOCH?'-hoch':'')+(WEBGL?'-gl':'')+(ALT?'-alt':'')+'.png',Buffer.from(data.split(',')[1],'base64'));
 };
 await p.evaluate(()=>{
   window.sv=__save();
   window.tip=key=>{
      const k=m.card?.parts?.[1]?.list?.find(o=>o.name===key);
      if(!k)throw Error('Fehlender Knopf '+key);
      k.emit('pointerdown');step(28,false);
   };
   m.openOverview(false);step(3);
 });
 await bild('Uebersicht');
 if(ALT)return;
 // Seit 0.99.54 ohne eigenen Knopf in der Übersicht: Karte und Zettel rufen das Blatt über ein Ereignis.
 await p.evaluate(()=>{
   if(m.card.parts[1].list.some(o=>o.name==='karte:tour'))throw Error('Tourknopf noch in der Übersicht');
   m.closeCard(false);m.events.emit('tour-zeigen',0);step(28,false);
   if(m.card?.id!=='tour')throw Error('Tourblatt fehlt');
 });
 await bild('Genuss');
 const start=await p.evaluate(()=>{
   tip('genuss:rechts');tip('genuss:start');
   return sv.touren.aktiv;
 });
 assert.equal(start.gast,'mia');
 await bild('Mia');
 assert.equal(await p.evaluate(()=>{
   tip('genuss:stopp');tip('genuss:zurueck');tip('genuss:weiter');
   return m.card.id;
 }),'markt');
 await p.evaluate(()=>{
   m.zeigeTour();step(40,false);
   tip('genuss:halt2');
   m.zeigeTour();step(40,false);
   tip('genuss:stopp');tip('genuss:abbrechen');
   if(sv.touren.aktiv)throw Error('Tour weiter aktiv');
   tip('genuss:rechts');
 });
 await bild('Erna');
 for(const lang of ['en','es','ru','de']){
   await p.evaluate(lang=>{sv.lang=lang;sv.bigText=true;m.zeigeTour(2,'wechsel');step(4,false)},lang);
   if(lang==='ru')await bild('Reise');
 }
 const verdient=await p.evaluate(()=>{
   sv.bigText=false;
   m.zeigeTour(0,'wechsel');tip('genuss:start');
   // Vollständige Stationen für die Belohnungsansicht. Die Schichten werden im Kampagnentest gespielt.
   const a=sv.touren.aktiv;a.werte=[16,2];a.tage=2;
   sv.city.crew.milchbote=0;sv.city.stock.brot=0;sv.city.made.baeckerei=6;
   __city.collectMade(__city.src,'baeckerei');
   m.zeigeTour(0,'wechsel');
   const vor=sv.stadt,brot=sv.city.stock.brot;tip('genuss:holen');
   return [sv.touren.gewonnen.jan,sv.touren.pin,sv.stadt-vor,sv.city.stock.brot-brot,m.abzeichen?.active];
 });
 assert.deepEqual(verdient,[1,'jan',0,0,true]);
 await bild('Abzeichen');
 assert.equal(await p.evaluate(()=>{
   tip('genuss:weiter');tip('genuss:tragen');const aus=!sv.touren.pin&&!m.abzeichen;
   tip('genuss:tragen');tip('genuss:zurueck');
   return aus&&sv.touren.pin==='jan'&&m.card.id==='uebersicht';
 }),true);
 console.log('Tour, Weg, Abbruch, Abholung, vier Sprachen und Abzeichen OK');
},HOCH?{viewport:{width:390,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1440,height:810}});
