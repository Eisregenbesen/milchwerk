import {bildmessung} from './bildmessung.mjs';
// 0.99.21, echte Uhr und reguläre Phaser-Schleife. Getrenntes Profil, keinerlei echten Spielstand laden.
// URL=http://127.0.0.1:5182/ node tests/dauerspiel.mjs 16 > dauer.jsonl
// WEBGL=1 für WebGL. GC=0 ohne erzwungene Bereinigung. TAKT=1 für eine beschleunigte Kontrollserie
// mit echten Spielschritten, aber nur einzelnen gerenderten Bildern pro Schicht. Keine FPS hieraus ableiten.
import { grafikUrl } from './grafik.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { existsSync,readFileSync } from 'node:fs';
import { geraete } from './schichtfaelle.mjs';
import { zeichenprobe } from './zeichenprobe.mjs';
import { bildausgabe } from './bildausgabe.mjs';
import { vorbereiten } from './leistungsprobe.mjs';
import { vollausbau } from './dauerstadt.mjs';

// BILDZEIT=1 für zwei Fenster mit regulärem Rendering im voll ausgebauten Großmarkt.
// TON=1 lässt bei der Zeitmessung alle drei Lautstärken auf dem Standardwert und startet Audio per Tastendruck.
// HANDY=1 für Android-Browser mit Touch und 390 × 812 CSS-Pixeln.
// BILDSCHRITTE=1 prüft getrennt den Durchlass in der laufenden Schicht mit vorgegebenen Zeitstempeln.
const schritte=process.env.BILDSCHRITTE==='1';
const handy=schritte || process.env.HANDY==='1';
const ton = process.env.TON === '1';
// OFFEN hebt nur das Chromium-Limit für einen getrennten Durchsatztest auf.
// Die Zeit und der Phaser-Takt bleiben echt. Keine Aussage zur physischen Anzeige.
// Bei AUTOMATIK=1 bietet Chromium Software-WebGL an, das Spiel wählt den Zeichenweg selbst.
const automatik=process.env.AUTOMATIK==='1';
const offen=process.env.OFFEN==='1';
const bildzeit=process.env.BILDZEIT==='1';
// HEAP=1 TAKT=1 node tests/dauerspiel.mjs 12 > heap.jsonl
// Zusätzliche Momentaufnahmen in einem separaten Testlauf, nicht zur Zeitmessung verwenden.
const heapTest=process.env.HEAP==='1'?await import('./dauerheap.mjs'):null;

const runden=Number(process.argv[2]||16),webgl=!!process.env.WEBGL,gc=process.env.GC!=='0',takt=!!process.env.TAKT;
if(heapTest)assert.ok(takt&&gc&&runden>=5,'Heap-Test benötigt TAKT=1, GC=1 und mindestens fünf Runden');
const cfg=await vollausbau();
const browser=await chromium.launch({executablePath:process.env.CHROME || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),
  args:[...(offen?['--disable-frame-rate-limit','--disable-gpu-vsync']:[]),automatik||webgl?'--enable-unsafe-swiftshader':'--disable-webgl','--enable-precise-memory-info']});
const viewport=handy||takt&&!heapTest?{width:390,height:812}:{width:1280,height:720};
const page=await browser.newPage({viewport,locale:'de-DE',...(handy?{
  isMobile:true,hasTouch:true,deviceScaleFactor:3,
  userAgent:'Mozilla/5.0 (Linux; Android 16; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
}:{})});
const cdp=await page.context().newCDPSession(page), system=await browser.newBrowserCDPSession();
const leer=bildzeit&&!schritte ? await page.evaluate(()=>new Promise(resolve=>{
  requestAnimationFrame(()=>{
    const t0=performance.now();
    let n=0;
    function frame(){
      n++;
      const dauer=performance.now()-t0;
      if(dauer>=1500)resolve(+(1000*n/dauer).toFixed(2));
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
})) : undefined;
const fehler=[];
page.on('pageerror',e=>{fehler.push(e.message);console.error(e.stack?.slice(0,600));});
page.on('crash',()=>{fehler.push('Browserabsturz');console.error('Browserabsturz');});
page.on('console',m=>{if(m.type()==='error') {fehler.push(m.text().slice(0,180));console.error(fehler.at(-1));}});
const wait=ms=>page.waitForTimeout(ms);
let start=performance.now(),runde=0;
function log(ort,obj){console.log(JSON.stringify({ort,runde,s:+((performance.now()-start)/1000).toFixed(1),...obj}));}
// MiB. 'native' ist nur der vom DevTools-Protokoll angegebene eingebettete Heap.
// PSS zählt gemeinsam genutzte Seiten anteilig. Nur bei abgelesen === prozesse ist die Summe vollständig.
// render und gpu sind im PSS enthalten. Niemals den JS-Heap oder diese Teilmengen auf die Summe addieren.
const mb=n=>+(n/1048576).toFixed(2);
async function speicher(ort,bereinigen=false){
  const heap=async()=>{const {usedSize,embedderHeapUsedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage');
    return {js:mb(usedSize),native:mb(embedderHeapUsedSize||0),puffer:mb(backingStorageSize||0)};};
  const vorher=await heap();
  if(bereinigen&&gc)await cdp.send('HeapProfiler.collectGarbage');
  const nachher=await heap(),dom=await cdp.send('Memory.getDOMCounters');
  const proc=(await system.send('SystemInfo.getProcessInfo')).processInfo;
  let pss=0,render=0,gpu=0,abgelesen=0;
  for(const p of proc){
    try{
      const k=+readFileSync('/proc/'+p.id+'/smaps_rollup','utf8').match(/^Pss:\s+(\d+)/m)[1]*1024;
      pss+=k;abgelesen++;
      if(p.type==='renderer')render+=k;
      if(p.type==='GPU')gpu+=k;
    }catch{}
  }
  const stand=await page.evaluate(()=>{
    const g=__game,s=g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor');
    let n=0,pixel=0;
    for(const tex of Object.values(g.textures.list))for(const src of tex.source){pixel+=src.width*src.height;}
    function obj(o){n++;if(o.type==='Container')o.list.forEach(obj);}
    s.children.list.forEach(obj);
    return {szene:s.scene.key,texturen:Object.keys(g.textures.list).length,megapixel:+(pixel/1e6).toFixed(2),objekte:n,
      listener:g.events.eventNames().reduce((n,k)=>n+g.events.listenerCount(k),0),elemente:__save().city.town.placed.length,
      tag:__save().day,profil:JSON.stringify(__save()).length};
  });
  assert.equal(stand.elemente,cfg.info.gesamt);
  log(ort,{...stand,vor:vorher.js,gc:bereinigen&&gc,...nachher,...dom,pss:mb(pss),render:mb(render),gpu:mb(gpu),abgelesen,prozesse:proc.length});
}
async function kontrolle() {
  // Startbild ist bereits weg. Die Spieluhr in festen Schritten treiben. Ressourcen werden asynchron geladen.
  await page.evaluate(()=>{
    const g=__game;
    g.loop.sleep();
    let t=performance.now(),now=Date.now();
    Date.now=()=>now;
    window.vor=(n=1,malen=true)=>{
      for(let i=1;i<=n;i++){
        now+=40;t+=40;
        if(malen&&i===n)g.step(t,40);
        else g.headlessStep(t,40);
      }
    };
  });
  const karte=async()=>{
    await page.evaluate(()=>{
      const s=__game.scene.getScenes(true).find(s=>s.scene.key!=='Cursor');
      s.scene.start('Map',{quiet:true});vor(4,false);
    });
    await page.waitForFunction(()=>{
      const m=__game.scene.getScene('Map');vor(3,false);
      return m.boden?.aufgebaut&&m.bilder?.aufgebaut;
    },null,{polling:150,timeout:300000});
    await page.evaluate(()=>{
      const m=__game.scene.getScene('Map');
      if(m.festBox)m.endFest();
      m.closeCard(false);
      for(const [x,y,z] of [[1700,2200,.65],[1200,1100,1.14],[2450,3000,1],[1800,2000,1]]){
        m.setView(x,y,z);vor(15);
      }
    });
    await wait(350);await page.evaluate(()=>vor(15));
  };
  for(runde=1;runde<=runden;runde++){
    await karte();await speicher('Stadt',true);
    if(heapTest){
      if(runde===1)await heapTest.merken(page,'Map');
      log('Referenzen',await heapTest.pruefen(page));
      if(runde===4)log('Heap',await heapTest.profil(cdp));
    }
    const an=await page.evaluate(()=>{
      const g=__game,sv=__save(),m=g.scene.getScene('Map');
      m.scene.start('Bauhof',{back:'Map'});vor(8);
      const b=g.scene.getScene('Bauhof');b.openTrade();vor(40);
      sv.eventDay=sv.day;sv.eventId='';
      b.scene.start('Game',{});vor(5);
      const s=g.scene.getScene('Game');
      for(let k=0;k<8&&!s.running;k++){
        if(s.talkNow)s.endTalk();
        const c=s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
        if(c)c.emit('pointerdown',s.input.activePointer);
        vor(5);
      }
      if(!s.running)throw Error('Keine aktive Schicht');
      if(s.speed===1)s.toggleSpeed();
      return {tempo:s.speed,sortierer:s.sorters.length,regale:s.shelves.length,tag:sv.day};
    });
    assert.equal(an.sortierer,3);
    log('Öffnung',an);
    for(let i=0;i<14;i++){
      const fertig=await page.evaluate(()=>{
        const s=__game.scene.getScene('Game');
        if(s.talkNow)s.endTalk();
        vor(100);
        return __game.scene.isActive('Shop');
      });
      if(fertig)break;
      if(i===4){
        await speicher('Laden');
        if(heapTest&&runde===1)await heapTest.merken(page,'Game');
      }
    }
    const erg=await page.evaluate(()=>{
      const s=__game.scene.getScene('Game'),a=s.stats;
      if(!__game.scene.isActive('Shop'))throw Error('Abrechnung fehlt '+s.timeLeft);
      vor(30);
      return {bedient:a.served,verpasst:a.missed,geschlossen:a.closed,ende:s.timeLeft,tag:__save().day};
    });
    log('Feierabend',erg);
    assert.ok(erg.tag>an.tag);
    await speicher('Abrechnung');assert.deepEqual(fehler,[]);
    if(heapTest&&runde===1)await heapTest.merken(page,'Shop');
  }
  runde=runden;
  await karte();await speicher('Rückkehr',true);
  if(heapTest){
    log('Referenzen',await heapTest.pruefen(page));
    log('Heap',await heapTest.profil(cdp));
  }
}
async function ort(ziel){
  await page.evaluate(ziel=>{
    const sv=__save(), s=__game.scene.getScenes(true).find(s=>s.scene.key!=='Cursor');
    if(ziel==='Game'){sv.eventDay=sv.day;sv.eventId='';}
    s.scene.start(ziel,{quiet:true,back:'Map'});
  },ziel);
  await page.waitForFunction(z=>{
    if(!__game.scene.isActive(z))return false;
    const s=__game.scene.getScene(z);
    return z!=='Map'||(s.boden?.aufgebaut&&s.bilder?.aufgebaut);
  },ziel,{timeout:150000});
}
async function messen(ort,ms){
  const erg=await bildmessung(page,cdp,ort,ms);
  log(ort,erg);
  return erg;
}
async function oeffnen(){
  await ort('Game');
  await page.waitForFunction(()=>{
    const s=__game.scene.getScene('Game');
    if(s.talkNow)s.endTalk();
    if(!s.running){
      const c=s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
      if(c)c.emit('pointerdown',s.input.activePointer);
    }
    return s.running;
  },null,{timeout:25000,polling:150});
}
async function bildvergleich(){
  await page.evaluate(()=>{
    let seed=210021;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await oeffnen();
  const an=await page.evaluate(()=>{
    const s=__game.scene.getScene('Game');
    return {tempo:s.speed,sortierer:s.sorters.length,regale:s.shelves.length,geraete:s.stations.length,tag:__save().day};
  });
  log('Öffnung',an);assert.equal(an.sortierer,3);assert.equal(an.geraete,3);assert.equal(an.regale,9);assert.equal(an.tempo,1);
  if(handy){
    const eingabe=await page.evaluate(()=>({touch:matchMedia('(pointer:coarse)').matches,
      faktor:devicePixelRatio,w:__game.scale.width,h:__game.scale.height,begrenzt:__game.loop.hasFpsLimit}));
    log('Handy',eingabe);
    assert.ok(eingabe.touch && eingabe.h>eingabe.w && !eingabe.begrenzt);
  }
  if(process.env.ZEICHENPROBE==='1'){
    const z=await page.evaluate(zeichenprobe);
    log('Zeichenvergleich',z);
    assert.ok(z.webgl && z.fehler===0 && z.paare.at(-1).verkauf>0 && z.paare.some(p=>p.nach.raum>0));
    return;
  }
  if(process.env.AUSGABE==='1'){
    assert.ok(handy && !schritte);
    await wait(2500);
    log('Standbild',await page.evaluate(bildausgabe));
    return;
  }
  if(schritte){
    const reihe=await page.evaluate(()=>{
      const g=__game,s=g.scene.getScene('Game'),resultate=[];
      g.loop.sleep();
      let t=g.loop.lastTime, bilder=0;
      const ende=()=>bilder++;
      g.events.on('postrender',ende);
      for(const tempo of [1,3]){
        if(tempo!==s.speed)s.toggleSpeed();
        for(const hz of [60,120,140,144]){
          const rest=s.timeLeft,vorher=s.stats.served;
          bilder=0;
          for(let i=0;i<2*hz;i++) g.loop.step(t+=1000/hz);
          resultate.push({tempo:s.speed,hz,erwartet:2*hz,bilder,
            sek:+(rest-s.timeLeft).toFixed(3),verkauf:s.stats.served-vorher,aktiv:s.running});
        }
      }
      g.events.off('postrender',ende);
      return resultate;
    });
    for(const z of reihe){
      log('Vorgegebener Takt',z);
      assert.equal(z.bilder,z.erwartet);
      assert.ok(z.aktiv && Math.abs(z.sek-2*z.tempo)<.45);
    }
    assert.ok(reihe.reduce((sum,z)=>sum+z.verkauf,0)>0);
    return;
  }
  for(let i=0;i<2;i++){
    if(i)await page.evaluate(()=>__game.scene.getScene('Game').toggleSpeed());
    await wait(2500);
    const erg=await messen('Schicht',10000);
    assert.ok(erg.tempo===(i?3:1) && erg.verkaeufe>0 && erg.rest>0 && erg.dauer>=10);
  }
  await speicher('Laden');
}
try {
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await page.goto(grafikUrl(process.env.URL||'http://127.0.0.1:5182/',webgl&&!automatik),{timeout:180000});
  await page.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:180000});
  const laden=await page.evaluate(vorbereiten,{...cfg,maschinen:geraete('gross'),ton});
  if(ton) {
    await page.keyboard.press('Shift');
    await page.waitForFunction(()=>window.__music.music.now().running && window.__music.music.now().song,null,{timeout:10000});
    const pegel=await page.evaluate(()=>[__save().sound,__save().music,__save().umgebung]);
    assert.ok(pegel.every(v=>v>0));
    laden.pegel=pegel;
  }
  if(!automatik)assert.equal(laden.webgl,webgl);
  start=performance.now();log('Start',{...cfg.info,...laden,viewport,handy,schritte,takt,gc,runden,automatik,offen,leer,browser:browser.version()});
  if(bildzeit||schritte){assert.ok(!takt && runden===1);await bildvergleich();}
  else if(takt)await kontrolle();
  else {
    for(runde=1;runde<=runden;runde++){
      await ort('Map');
      await page.evaluate(()=>{const s=__game.scene.getScene('Map');if(s.festBox)s.endFest();s.closeCard(false);s.setView(1800,2000,1);});
      await wait(2000);
      await messen('Fahrt',12000);
      await page.evaluate(()=>__game.scene.getScene('Map').setView(1800,2000,1));
      await wait(2000);
      await messen('Mitte',7000);
      await speicher('Stadt',true);
      await ort('Bauhof');
      await wait(1200);
      await page.evaluate(()=>__game.scene.getScene('Bauhof').openTrade());
      await wait(1800);
      await oeffnen();
      const an=await page.evaluate(()=>{
        const s=__game.scene.getScene('Game');
        if(s.speed===1)s.toggleSpeed();
        return {tempo:s.speed,sortierer:s.sorters.length,regale:s.shelves.length,geraete:s.stations.length,tag:__save().day};
      });
      log('Öffnung',an);assert.equal(an.sortierer,3);
      await wait(3000);
      await messen('Schicht',22000);
      await speicher('Laden');
      await page.waitForFunction(()=>{
        if(__game.scene.isActive('Shop'))return true;
        const s=__game.scene.getScene('Game');
        if(s.talkNow)s.endTalk();
        return false;
      },null,{timeout:180000,polling:400});
      const ergebnis=await page.evaluate(()=>{
        const s=__game.scene.getScene('Game'),a=s.stats;
        return {bedient:a.served,verpasst:a.missed,geschlossen:a.closed,ende:s.timeLeft,tag:__save().day};
      });
      log('Feierabend',ergebnis);
      await wait(3500);
      await speicher('Abrechnung');
      assert.deepEqual(fehler,[]);
    }
    runde=runden;
    await ort('Map');await wait(3000);await speicher('Rückkehr',true);
  }
  log('Fertig',{fehler});assert.deepEqual(fehler,[]);
} finally { await browser.close(); }
