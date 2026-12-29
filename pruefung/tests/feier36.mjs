// Eingesetzte Bonwerte isolieren die Sternanimation von der Tageswertung.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--disable-webgl']});
try {
 const p=await b.newPage({viewport:{width:1280,height:720},locale:'de-DE'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.URL||new URL('../dist-single/index.html',import.meta.url).href,{timeout:160000});
 await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:160000});
 const werte=await p.evaluate(()=>{
   const g=__game,sv=__save(),s=g.scene.getScene('Game'),shop=g.scene.getScene('Shop');
   g.loop.sleep();
   const wieder=Date.now;let jetzt=Date.now(),now=performance.now();Date.now=()=>jetzt;
   const step=(n=1)=>{while(n--){jetzt+=20;g.headlessStep(now+=20,20)}};
   Object.assign(sv,{started:true,mode:'hof',tutDone:true,calm:false,stars:23,day:24,level:6,xp:2000,taler:5000,
     know:15,seen:15,news:15,newSorts:[],sound:0,music:0,wishSeen:true});
   sv.story.prolog='gesehen';
   g.scene.getScene('Menu').scene.start('Game',{});step(3);
   const bon={...s.stats,stars:3,served:18,earned:100,total:23,visit:false,done:false,closed:false,bankrupt:false};
   s.scene.start('Shop',bon);step(2);
   const test=(abbruch)=>{
     const f=shop.feier,folge=[];
     for(let i=0;i<240;i++){
       const n=Number(f.punkte.text.match(/\d+/)[0]);
       if(folge.at(-1)!==n)folge.push(n);
       if(i===abbruch)f.ueberspringen();
       step();
     }
     if(f.laeuft||f.sterne.length!==3||f.sterne.some(z=>!z.bild.visible||z.bild.y!==z.y||z.bild.alpha!==1||
       Math.abs(z.bild.scaleX-z.k)>.001||Math.abs(z.bild.scaleY-z.k)>.001))throw Error('Endlage '+abbruch+' '+folge);
     return folge;
   };
   const ganz=test(-1);
   shop.scene.restart({...bon});step(2);
   const kurz=test(36);
   sv.calm=true;shop.scene.restart({...bon});step(2);
   const ruhig=test(-1);
   if(__fahrt.an())throw Error('Bewegung aktiv');
   Date.now=wieder;return {ganz,kurz,ruhig};
 });
 console.log(werte);
 assert.deepEqual(werte,{ganz:[20,21,22,23],kurz:[20,21,23],ruhig:[20,21,22,23]});
 await p.evaluate(()=>{
   const g=__game,shop=g.scene.getScene('Shop');
   __save().calm=false;g.loop.wake();
   __fahrt.hinein(shop,'hof','Game',()=>{window.zu=__fahrt.zu();shop.scene.start('Game',{})});
   if(!__fahrt.laeuft())throw Error('Keine Tür');
 });
 await p.waitForFunction(()=>window.zu&&__game.scene.isActive('Game')&&!__fahrt.laeuft()&&!document.getElementById('fahrt'),null,{timeout:45000});
 assert.deepEqual(errors,[]);
 console.log('Sterne, Abkürzung, weniger Bewegung und Übergang in die Spielszene OK');
}finally{await b.close()}
