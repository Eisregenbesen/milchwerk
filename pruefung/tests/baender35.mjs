import {chromium} from 'playwright-core';
import {vollausbau} from './dauerstadt.mjs';
import {geraete} from './schichtfaelle.mjs';
import {vorbereiten} from './leistungsprobe.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const {URL, BILDER,HOCH}=process.env;
const {city}=await vollausbau();
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--disable-webgl']});
try {
 const p=await b.newPage({viewport:HOCH?{width:390,height:812}:{width:1280,height:720},locale:'de-DE'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(URL,{timeout:160000});
 await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:150000});
 await p.evaluate(vorbereiten,{city,ton:false,maschinen:geraete('gross')});
 const img=await p.evaluate(()=>{
   const g=__game, s=__save(),menu=g.scene.getScene('Menu');
   g.loop.sleep();let zeit=performance.now();
   window.step=(draw=false)=>{zeit+=34;if(draw)g.step(zeit,34);else g.headlessStep(zeit,34)};
   const start=()=>menu.scene.start('Game',{quiet:true});
   __meister.open(menu,start);
   menu.children.getByName('meister:plus').emit('pointerdown');
   window.brett=menu.children.getByName('ehrenbaender');
   for(let i=0;i<18;i++)step();step(true);
   return g.canvas.toDataURL();
 });
 if(BILDER)writeFileSync(BILDER+'/Baender'+(HOCH?'-hoch':'')+'.png',Buffer.from(img.split(',')[1],'base64'));
 const check=await p.evaluate(()=>{
   const g=__game,s=__save(),game=g.scene.getScene('Game');
   brett.getByName('band:handwerk').emit('pointerdown');
   step();step();
   const begin=()=>{
     for(let i=0;i<4;i++)game.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input)?.emit('pointerdown',g.input.activePointer);
     if(!game.running)throw Error('Keine Schicht '+game.exam);
   };
   begin();
   if(game.exam!=='handwerk')throw Error('Falscher Prüfungstag '+game.exam);
   if(!game.orders.some(o=>o?.who==='handwerk'))game.spawnOrder();
   const o=game.orders.find(o=>o?.who==='handwerk');
   if (!o)throw Error('Sonderauftrag fehlt');
   const stueck=o.needs.reduce((sum,n)=>sum+n.n,0);
   // Zwei gleich große Regalbestände. Die Herkunft der Ware entscheidet.
   for(const n of o.needs) {
      const sh=game.stockOf(n.product);
      for(let i=0;i<n.n;i++){
        game.spawn(n.product,8,0,0,200,200,0);const it=game.items.pop();game.tweens.killTweensOf(it);
        it.st='shelf';it.shelf=sh;sh.items.push(it);
      }
      game.fachGeaendert(sh);
   }
   game.updateOrders(0);
   if(o.ready)throw Error('Handelsware wurde akzeptiert');
   for(const n of o.needs) {
     const sh=game.stockOf(n.product);
     sh.items.forEach(it=>it.homemade=true);game.fachGeaendert(sh);
   }
   game.updateOrders(0);
   if(!o.ready)throw Error('Küchenware abgelehnt');
   game.tryServe(o);
   // Seit 0.99.54: Mit voller Automatik zählt auch eine Prüfung nur mit genug eigenen Griffen. Der Verkauf eben war der erste.
   const griffe=[game.stats.griffe,game.stats.griffZiel];
   while(game.stats.griffe<game.stats.griffZiel)game.griff();
   game.endDay(false);
   const exam=game.stats.exam;
   const band=s.zahl.ehrenband_handwerk;
   __meister.sondertag.startPruefung('solo');
   game.scene.restart({quiet:true});step();step();begin();
   const kasse=game.kasseIn;game.updateHelpers(15);
   return {stueck,griffe,band,exam,solo:game.exam,sortierer:game.sorters.length,aus:kasse===game.kasseIn};
 });
 console.log(check);
 assert.equal(check.stueck,6);assert.ok(check.griffe[0]>=1&&check.griffe[1]>=10,'Ziel für eigene Griffe im Prüfungstag');assert.equal(check.band,1);assert.ok(check.exam.neu&&!check.exam.pokal);
 assert.equal(check.solo,'solo');assert.equal(check.sortierer,0);assert.ok(check.aus);assert.deepEqual(errors,[]);
}finally{await b.close()}
