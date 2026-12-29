// Browserfotos mit denselben Warenwinkeln. Jeder Lauf in einem isolierten Teststand.
import {chromium} from 'playwright-core';
import {vollausbau} from './dauerstadt.mjs';
import {geraete} from './schichtfaelle.mjs';
import {vorbereiten} from './leistungsprobe.mjs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const {city}=await vollausbau(),ordner=process.env.BILDER||'/tmp';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium', args:['--disable-webgl']});
try {
 const pos=[];
 for (const [name,url] of [['vorher',process.env.ALT],['nachher',process.env.URL]]){
  if (!url)continue;
  const p=await browser.newPage({viewport:{width:2515,height:1331},locale:'de-DE'});
  const fehler=[];p.on('pageerror',e=>fehler.push(e.message));
  await p.goto(url,{timeout:150000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:150000});
  await p.evaluate(vorbereiten,{city,maschinen:geraete('gross'),ton:false});
  const result=await p.evaluate(()=>{
   const g=__game;g.loop.sleep();
   let seed=210021,now=Date.now(),t=performance.now();Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   Date.now=()=>now;
   const tick=()=>{now+=32;t+=32;g.headlessStep(t,32)};
   __save().eventDay=__save().day;__save().eventId='';
   g.scene.getScene('Menu').scene.start('Game',{quiet:true,back:'Map'});
   for(let j=0;j<35;j++)tick();
   const s=g.scene.getScene('Game');
   for(let j=0;j<10&&!s.running;j++){
    if(s.talkNow)s.endTalk();
    s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input)?.emit('pointerdown',s.input.activePointer);
    tick();
   }
   if(!s.running)throw Error('Markt geschlossen');
   for(let j=0;j<28;j++)tick(); // Die Tageskarten müssen erst ganz abgeräumt sein.
   const y=Math.round((s.highest()+s.lowest())/2);
   for(const o of s.items)o.setVisible(false);
   const id=['vollmilch','butter','kaese','joghurt'];
   const produkte=s.shelves.map(sh=>sh.product);
   const neu=id.map((k,i)=>{
    const x=140+110*i;
    s.spawn(produkte.find(a=>a.id===k)||produkte[i],7,x,y,x,y,0);
    const it=s.items.at(-1);
    s.tweens.killTweensOf(it);
    it.setPosition(x,y).setDepth(1100).setAngle([13,-12,10,-11][i]).setScale(1.15);
    it.st='pile';
    return it;
   });
   const r=g.renderer;
   const draw=()=>{r.preRender();g.scene.render(r);r.postRender()};
   for(let j=0;j<7;j++)draw();
   const a=g.canvas.getBoundingClientRect(),f=a.width/g.scale.width;
   window.bewege=()=>{neu[0].setAngle(-7);draw();};
   return {grafik:__takt.grafik,stempel:__tempo.stempel,orte:neu.map(o=>[o.product.id,o.x,o.y,o.scaleX,o.input.hitArea.width]),
    clip:{x:Math.floor(a.x+72*f),y:Math.floor(a.y+(y-64)*f),width:Math.ceil(460*f),height:Math.ceil(128*f)}};
  });
  assert.ok(result.stempel>0);
  pos.push(result.orte);
  console.log(name,result);
  await p.screenshot({clip:result.clip,path:join(ordner,'Ware-'+name+'.png'),timeout:120000});
  await p.evaluate(()=>bewege());
  await p.screenshot({clip:result.clip,path:join(ordner,'Bewegt-'+name+'.png'),timeout:120000});
  assert.deepEqual(fehler,[]);
  await p.close();
 }
 if(pos.length===2)assert.deepEqual(pos[1],pos[0]);
 console.log('ALLES OK');
}finally{await browser.close()}
