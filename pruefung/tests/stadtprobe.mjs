// Nach build:single. Das Fenster entspricht dem PC-Bericht aus 0.99.32.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {vollausbau} from './dauerstadt.mjs';
import {geraete} from './schichtfaelle.mjs';
import {vorbereiten} from './leistungsprobe.mjs';
const {city}=await vollausbau();
export async function messe(url,f,profil={}){
 const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium', args:process.env.WEBGL?['--enable-unsafe-swiftshader']:['--disable-webgl','--disable-accelerated-2d-canvas']});
 try{
 const p=await b.newPage({viewport:{width:2515,height:1331},locale:'de-DE',...profil});
 const fehler=[];p.on('pageerror',e=>fehler.push(e.message));
 await p.goto(url,{timeout:160000});
 await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:150000});
 await p.evaluate(vorbereiten,{city,maschinen:geraete('gross'),ton:false});
 await p.evaluate(()=>{
   const g=window.__game;g.loop.sleep();
   let seed=210021,now=Date.now(); Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);Date.now=()=>now;
   __save().city.fest=true;__save().story.moments.push('finale');__save().eventDay=__save().day;__save().eventId='';
   window.uhr=performance.now();
   window.step=(n=1,draw=true)=>{for(let i=1;i<=n;i++){now+=16;window.uhr+=16;if(draw&&i===n)g.step(uhr,16);else g.headlessStep(uhr,16);}};
   g.scene.getScene('Menu').scene.start('Map',{quiet:true});step(4,false);
   window.m=g.scene.getScene('Map');
 });
 await p.waitForFunction(()=>{step(3,false);return m.boden?.aufgebaut&&m.bilder?.aufgebaut},null,{timeout:160000,polling:50});
 await p.evaluate(()=>{if(m.festBox)m.endFest();m.closeCard(false);m.setView(1800,2000,1);step(45);});
 await f(p);assert.deepEqual(fehler,[]);
 }finally{await b.close()}
}
export async function blick(p,x,y,z,karte=false) {
 await p.evaluate(([x,y,z])=>{m.closeCard(false);m.setView(x,y,z);step(12,false);},[x,y,z]);
 await p.waitForFunction(()=>{step(3,false);return m.boden?.aufgebaut&&m.bilder?.aufgebaut},null,{timeout:80000,polling:80});
 await p.evaluate(karte=>{if(karte)m.openOverview(false);step(60);},karte);
}
