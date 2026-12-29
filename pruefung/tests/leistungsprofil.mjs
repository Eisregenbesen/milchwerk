// Vergleich mit derselben Chromium-Version in frischen Profilen ohne Spielschalter.
// URL=http://127.0.0.1:5182/ node tests/leistungsprofil.mjs [land|lang] [Bilder pro Szene]
import { grafikUrl } from './grafik.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
const hoch = process.argv[2] === 'lang', bilder = Number(process.argv[3] || 24);
const browser = await chromium.launch({executablePath:process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium':'/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader':'--disable-webgl']});
try {
  const p = await browser.newPage({viewport:hoch?{width:390,height:812}:{width:1280,height:720},hasTouch:hoch});
  const fehler = [];
  p.on('pageerror', e => { console.error(e.message); fehler.push(e.message); });
  await p.addInitScript(() => {
    let seed=25091;
    Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
    window.zaehle={};
    const zaehler=(obj, methoden)=>{
      for(const name of methoden){
        const alt=obj[name];
        obj[name]=function(...args){
          const z=window.zaehle;
          z[name]=(z[name]??0)+1;
          return alt.apply(this,args);
        };
      }
    };
    zaehler(CanvasRenderingContext2D.prototype,['drawImage','fillText','measureText','getImageData','putImageData','fill','stroke']);
    zaehler(WebGLRenderingContext.prototype,['drawArrays','texImage2D','texSubImage2D']);
    const alt=document.createElement;
    document.createElement=function(name,...args){
      if(name==='canvas') window.zaehle.canvas=(window.zaehle.canvas??0)+1;
      return alt.call(this,name,...args);
    };
  });
  await p.goto(grafikUrl(process.env.URL || 'http://127.0.0.1:5173/',!!process.env.WEBGL),{timeout:180000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:210000});
  const log = r => console.log(JSON.stringify(r));
  log(await p.evaluate(()=>{
    const g=window.__game, sv=window.__save();
    if(g.renderer.type!==1 && !g.renderer.gl) throw Error('Unbekannter Renderer');
    g.loop.sleep();
    let t=performance.now(),jetzt=Date.now();
    Date.now=()=>jetzt;
    window.schritt=(render=true)=>{ jetzt+=16; t+=16; if(render) g.step(t,16); else g.headlessStep(t,16); };
    window.vor=(n=1)=>{for(let i=1;i<n;i++) schritt(false);schritt();};
    Object.assign(sv,{lang:'de',started:true, day:19,stars:20,level:6,xp:2000,taler:5000,stadt:8000,news:15,
      know:15,seen:15,newSorts:[],wishSeen:true, tutDone:true, sound:0,music:0,hubSeen:true,umgebung:0,
      miles:['hof-sterne'],calm:false,marktOpen:true,eventDay:19,eventId:'',schoenSeen:true,heuteSeen:true});
    sv.story.prolog='gesehen'; sv.story.handover=99;
    sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung','eil','joghurt','gross','ereignis','kh-uhr','kh-hanne','kh-regen','noergler','schnapper','stamm','pfand','kuehl','mittag','angebot','vor','kontrolle','doppel','wache'];
    sv.lern.da=[...sv.story.moments];
    sv.erfolge=[...window.__schmuck.erfolgeIds];
    sv.funde.waren=window.__funde.ALBUM_WAREN.map(w=>w.id);
    sv.funde.warenSeen=[...sv.funde.waren];
    sv.sammeln.blatt=window.__sammeln.BLAETTER.map(b=>b.id);
    sv.look.peek=sv.look.told=99;
    sv.city.name='Blütental';
    Object.assign(sv.city.built,{bauernhaus:2,wachhaus:1,schmiede:1,uebungsplatz:1});
    sv.city.plans=['kuhweide','bauernhaus'];
    sv.city.lots.splice(0,4,'wachhaus','bauernhaus','schmiede','uebungsplatz');
    sv.city.shipped=['hof'];
    Object.assign(sv.city.kampf,{seen:true,stage:10,best:9,auto:false,fast:false,schutz:2});
    sv.stock={vollmilch:[9,9,9,9], butter:[9,9,9,9]};
    return {ort:'Start',ms:Math.round(t),webgl:!!g.renderer.gl,texturen:Object.keys(g.textures.list).length,...zaehle};
  }));
  if(process.env.WEBGL)assert.ok(await p.evaluate(()=>!!__game.renderer.gl),'WebGL ist nicht verfügbar');
  for (const ort of ['Menu','Shop','Sahne','Tages','Raetsel','Bauhof','Battle','Game','Pause','Map','Stadtmenü','Shop2']){
    const wechsel=await p.evaluate(ort=>{
      const g=__game, sz=g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor');
      window.zaehle={};
      const start=performance.now();
      if(ort==='Pause') sz.pause();
      else if(ort==='Stadtmenü') sz.openMenu(false);
      else if(ort!=='Menu') sz.scene.start(ort==='Shop2'?'Shop':ort,ort.startsWith('Shop')?{visit:true,rank:6,total:12,newSorts:[],stars:3,earned:187,bonus:30}:{quiet:true});
      vor(4);
      return {ms:+(performance.now()-start).toFixed(2),...zaehle};
    },ort);
    if(ort==='Map')await p.waitForFunction(()=>{vor(5);return __game.scene.getScene('Map').bilder?.dinge.size>0},null,{timeout:120000});
    const result=await p.evaluate(({ort,bilder})=>{
      const g=__game,s=g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor');
      if(ort==='Game'){
        for(let i=0;i<7;i++){
          const c=s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
          if(!c)break;
          c.emit('pointerdown',s.input.activePointer);
          vor(4);
        }
        if(!s.running) throw Error('Keine aktive Schicht');
        vor(360);
      }else if(ort==='Battle'){s.bFight.box.emit('pointerdown',s.input.activePointer);vor(10);}
      else vor(175);
      for(let i=0;i<5;i++)schritt();
      const anzahl=Object.keys(g.textures.list).length;
      window.zaehle={};
      let update=0,render=0,t;
      const grenze=()=>{t=performance.now();};
      g.events.on('prerender',grenze);
      const zeiten=[];
      for(let i=0;i<bilder;i++){
        const a=performance.now();t=a;schritt();const b=performance.now();
        zeiten.push(b-a);update+=t-a;render+=b-t;
      }
      g.events.off('prerender',grenze);
      zeiten.sort((a,b)=>a-b);
      return {szene:s.scene.key,texturen:anzahl,update:+(update/bilder).toFixed(3),render:+(render/bilder).toFixed(3),median:+zeiten[Math.floor(bilder/2)].toFixed(3),...zaehle};
    },{ort,bilder});
    const knoepfe=await p.evaluate(()=>{
      let knoepfe=0,ecken=0;
      const ansehen=o=>{
        if(o.type==='NineSlice'&&o.texture?.key.startsWith('knopf_')){
          knoepfe++;ecken+=o.vertices.length;
          if(o.is3Slice && o.height!==o.frame.height)throw Error('Falsche Knopfhöhe');
        }
        if(o.type==='Container')o.list.forEach(ansehen);
      };
      for(const s of __game.scene.getScenes(true))s.children.list.forEach(ansehen);
      return {knoepfe,ecken};
    });
    log({ort,wechsel,...knoepfe,...result});
    assert.equal(result.szene,({Stadtmenü:'Map',Shop2:'Shop',Pause:'Game'})[ort]??ort);
  }
  assert.deepEqual(fehler,[]);
} finally { await browser.close(); }
