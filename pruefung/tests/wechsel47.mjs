// Wiederholte echte Schichtstarts. Wachsen Szenenlistener oder bleiben große Flächen im Menü?
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {vollausbau} from './dauerstadt.mjs';
import {geraete} from './schichtfaelle.mjs';
import {vorbereiten,palettenstoss} from './leistungsprobe.mjs';
const {city}=await vollausbau();
const webgl=process.env.WEBGL==='1';
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:[webgl?'--enable-unsafe-swiftshader':'--disable-webgl']});
try {
  const p=await b.newPage({viewport:{width:411,height:891},hasTouch:true,locale:'de-DE'});
  const fehler=[];
  p.on('pageerror',e=>fehler.push(e.message));
  await p.goto((process.env.URL||'http://127.0.0.1:5175/')+(webgl?'?grafik=webgl':''),{timeout:120000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:150000});
  await p.evaluate(vorbereiten,{city,maschinen:geraete('gross')});
  await p.addScriptTag({content:palettenstoss.toString()});
  const result=await p.evaluate(()=>{
    const g=__game;
    g.loop.sleep();
    let t=1000,jetzt=1820000000000,seed=210021;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    Date.now=()=>Math.floor(jetzt);
    const dt=1000/120;
    const schritt=(bild=false)=>{jetzt+=dt;t+=dt;if(bild)g.step(t,dt);else g.headlessStep(t,dt);};
    const messungen=[];
    for(let n=0;n<6;n++){
    __save().eventDay=__save().day;__save().eventId='';
    g.scene.getScene('Menu').scene.start('Game',{quiet:true,back:'Map'});
    const s=g.scene.getScene('Game');
    for(let i=0;i<150;i++){
      schritt();
      if(s.talkNow)s.endTalk();
      if(s.running)break;
      s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input)?.emit('pointerdown',s.input.activePointer);
    }
    if(!s.running||s.sorters.length!==3)throw Error('Großmarkt');
    schritt(true);

    for(let i=0;i<80;i++)schritt();
    palettenstoss(s);
    for(let i=0;i<100;i++)schritt();
    const tex=()=>Object.values(g.textures.list).filter(t=>/^bg_(game|zone|land|shelves|fenster)(@|$)/.test(t.key));
    const mb=()=>tex().reduce((n,t)=>n+t.source[0].width*t.source[0].height/262144,0);
    const laden=mb();
    s.scene.start('Menu',{quiet:true});
    for(let i=0;i<10;i++)schritt();
    if(!g.scene.isActive('Menu'))throw Error('Menü');
    messungen.push({laden,menue:mb(),destroy:s.events.listenerCount('destroy'),vor:s.events.listenerCount('preupdate')});
    }
    return messungen;
  });
  console.table(result);
  assert.deepEqual(fehler,[]);
  if(!process.env.ALT) {
    for(const w of result) {
      assert.ok(w.laden>0);
      assert.equal(w.menue,0);
      assert.equal(w.destroy,result[0].destroy);
      assert.equal(w.vor,result[0].vor);
    }
  }
} finally { await b.close(); }
