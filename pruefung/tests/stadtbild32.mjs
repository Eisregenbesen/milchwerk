// Anzeige am großen Bildschirm, Bedienung und Rätselergebnisse unter Canvas und WebGL.
// URL=http://127.0.0.1:5173/ [WEBGL=1] [BILDER=/tmp] node tests/stadtbild32.mjs
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
const gl=!!process.env.WEBGL;
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),
  args:[gl?'--enable-unsafe-swiftshader':'--disable-webgl']});
const errors=[];
try {
  const width=1920,height=1080;
  const p=await browser.newPage({viewport:{width,height},locale:'de-DE'});
  const shot=async(name,clip)=>{if(process.env.BILDER)await p.screenshot({path:process.env.BILDER+'/'+name+(gl?'-gl':'')+'.png',clip,timeout:90000});};
  p.on('pageerror',e=>{errors.push(e.message);console.log(String(e.stack).slice(0,320))});
  p.setDefaultTimeout(155000);
  await p.goto((process.env.URL||'http://127.0.0.1:5173/')+(gl?'?grafik=webgl':''));
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length);
  await p.evaluate(()=>{
    const sv=__save();
    Object.assign(sv,{started:true,tutDone:true,day:5,lang:'de',stadt:840,hubSeen:true,heuteSeen:true,calm:false,stars:12,music:0,sound:0,umgebung:0});
    sv.story.prolog='gesehen';sv.story.handover=99;
    __town.storyOffer=null;
    __game.scene.getScene('Menu').scene.start('Map',{quiet:true});
  });
  await p.waitForFunction(()=>{
    const s=__game.scene.getScene('Map');
    return s.boden?.aufgebaut&&s.bilder?.aufgebaut;
  });
  await p.evaluate(()=>{
    const s=__game.scene.getScene('Map');
    if(s.festBox)s.endFest();
    s.closeCard(false);
    const v=s.stopAt('hof');
    s.setView(v.x,v.y,1);
  });
  await p.waitForTimeout(3000);
  const bild=await p.evaluate(()=>{
    const g=__game,c=g.canvas,s=g.scene.getScene('Map'),r=c.getBoundingClientRect();
    const o=s.children.list.find(k=>k.list?.some(x=>x.texture?.key==='town_ganz'));
    return {webgl:!!g.renderer.gl,format:[+c.getAttribute('width'),+c.getAttribute('height')],logisch:[c.width,c.height],
      symbol:g.textures.get('town_ganz').getSourceImage().width,
      schrift:s.titleText?.style.resolution,x:r.x+o.x*r.width/c.width,y:r.y+o.y*r.height/c.height};
  });
  console.log(JSON.stringify(bild));
  await shot('Stadt');
  await shot('Karte',{x:Math.floor(bild.x)-75,y:Math.floor(bild.y)-75,width:150,height:150});
  assert.equal(bild.webgl,gl);
  assert.ok(bild.format[0]>=width&&bild.format[1]>=height);
  assert.deepEqual(bild.logisch,[1280,720]);
  assert.ok(bild.symbol>=264&&bild.schrift>=1.5);
  await p.mouse.click(bild.x,bild.y);
  await p.waitForFunction(()=>__game.scene.getScene('Map').card?.id==='uebersicht');
  await p.waitForTimeout(700);
  await shot('Uebersicht');
  await p.evaluate(()=>{
    const g=__game;
    g.loop.sleep();
    let jetzt=Date.now();
    Date.now=()=>jetzt;
    window.bildzeit=performance.now();
    window.schritte=(n=1)=>{
      for(let i=0;i<n;i++){jetzt+=20;window.bildzeit+=20;if(i===n-1)g.step(window.bildzeit,20);else g.headlessStep(window.bildzeit,20);}
    };
    window.zaehle=()=>{
      const obj=__raetsel.szene().children.list;
      const n=k=>obj.filter(o=>o.visible&&o.texture?.key===k&&o.depth===(k==='stern_leer'?302:303)).length;
      return [n('stern_gold')+n('raetsel_gold'),n('stern_leer')];
    };
  });
  for (const anzahl of [3,2,1]) {
    const test=await p.evaluate(anzahl=>{
      const g=__game,r=__raetsel,sv=__save();
      const l={nr:1,mix:0,z:[],t:anzahl===2?r.FREIE_TIPPS+1:0};
      sv.raetsel={...r.freshRaetsel(),tut:7,lauf:l};
      g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor').scene.start('Raetsel',{nr:1,quiet:true});
      schritte(3);
      const s=r.szene();
      // Bewertungsregel und echte Abrechnung mit vorgegebener Zug- und Tippzahl.
      s.zuege=anzahl===1?80:r.parVon(1);
      s.geschafft();
      schritte(5);
      s.input.emit('pointerdown',s.input.activePointer,[]);
      schritte(11);
      return [sv.raetsel.st,zaehle()];
    },anzahl);
    console.log('Vor dem ersten Stern',test);
    assert.deepEqual(test,[String(anzahl),[0,3]]);
    if(anzahl===3)await shot('Startsterne',{x:348,y:207,width:1224,height:810});
    const folge=await p.evaluate(()=>{
      const a=[];
      for(let i=0;i<3;i++){schritte(15);a.push(zaehle());}
      schritte(65);
      return a;
    });
    console.log('Sterne',anzahl,folge);
    assert.deepEqual(folge,[1,2,3].map(i=>[Math.min(i,anzahl),3-Math.min(i,anzahl)]));
    if(anzahl===2)await shot('Sterne',{x:348,y:207,width:1224,height:810});
  }
  const offen=await p.evaluate(()=>{
    const r=__raetsel,sv=__save();
    const d=new Date(),z=n=>String(n).padStart(2,'0');
    Object.assign(sv.raetsel,{tag:`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`,bezahlt:2});
    r.szene().scene.start('Raetsel',{quiet:true});
    schritte(4);
    return [r.szene().pruef().nr,r.szene().hits.find(h=>h.id==='los').on];
  });
  assert.deepEqual(offen,[0,true]);
  const zurueck=await p.evaluate(()=>{
    __raetsel.szene().scene.start('Menu',{quiet:true});
    schritte(3);
    return +__game.canvas.getAttribute('width');
  });
  if(!gl)assert.equal(zurueck,1280);
  assert.deepEqual(errors,[]);
  console.log('Stadt, Übersicht, Sternfolge 1/2/3, freier Start und Rückkehr geprüft.');
}finally{await browser.close();}
