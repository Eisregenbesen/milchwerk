// Reproduzierbare Arbeitsmenge im echten Großmarkt, kein FPS-Test. URL, WEBGL=1, MOBIL=1 und BASIS=1 optional.
// Dieselbe Schicht läuft zweimal, mit und ohne Sparbetrieb. Beide müssen in Zufallsfolge, Verkäufen, sortierter Ware
// und gestarteten Animationen genau gleich sein. Feste Zahlen dafür hängen von der Umgebung ab: Dieselbe Datei 0.99.51,
// an der sie aufgeschrieben wurden, ergibt in Chrome 159 eine andere Zufallsfolge.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {grafikUrl} from './grafik.mjs';
import {vollausbau} from './dauerstadt.mjs';
import {geraete} from './schichtfaelle.mjs';
import {vorbereiten,palettenstoss} from './leistungsprobe.mjs';
const {city}=await vollausbau();
const mobil=process.env.MOBIL==='1';
const basis=process.env.BASIS==='1';
const webgl=mobil||process.env.WEBGL==='1';
const b=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),args:[webgl?'--enable-unsafe-swiftshader':'--disable-webgl']});
const fehler=[];
async function lauf(basis) {
  const p=await b.newPage({viewport:{width:411,height:891},hasTouch:true,locale:'de-DE',
    ...(mobil?{isMobile:true,userAgent:'Mozilla/5.0 (Linux; Android 16; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'}:{})});
  p.on('pageerror',e=>fehler.push(e.message));
  await p.goto(grafikUrl(process.env.URL||new URL('../dist-single/index.html',import.meta.url).href,webgl),{timeout:120000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:150000});
  await p.evaluate(vorbereiten,{city,maschinen:geraete('gross')});
  if(basis)await p.evaluate(()=>{__tempo.sparbetrieb.aktiv=false;});
  await p.addScriptTag({content:palettenstoss.toString()});
  const result=await p.evaluate(mobil=>{
    const g=__game;
    g.loop.sleep();
    let t=1000,jetzt=1820000000000,seed=210021;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    Date.now=()=>Math.floor(jetzt);
    const dt=1000/120;
    const schritt=(bild=false)=>{jetzt+=dt;t+=dt;if(bild)g.step(t,dt);else g.headlessStep(t,dt);};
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
    if (mobil) {
      // Rendern mitten in der Schicht. Ein Einzelauftrag verwendet den
      // Regalaufdruck auch als Bild außerhalb des Schriftatlas.
      const pl=g.renderer.pipelines.default,stat=__takt.mobilStat;
      const vorher=stat.vorher,gespart=stat.gespart;
      if (stat.buendeln) throw Error('Zusätzliche Geometrieprüfung im normalen Spiel');
      for(let i=0;i<1500;i++)schritt();
      s.toggleSpeed();
      for(let i=0;i<1500;i++){schritt();if(i%500===499)schritt(true);}
      s.toggleSpeed();
      const treffer=__tempo.sparbetrieb.bonTreffer;
      palettenstoss(s);
      for(let i=0;i<39;i++)schritt();
      schritt(true);
      const direkt=stat.gespart-gespart, nachPalette=seed;
      stat.buendeln=true; stat.messen=true; schritt(true);
      const geteilt=__tempo.druckTreffer;
      const fehlend=s.shelves.filter(sh=>!sh.aufdruck.frame.source.glTexture?.webGLTexture).length;
      const anzahl=(art)=>Object.keys(g.textures.list).filter(k=>k.startsWith(art)).length;
      const druck=anzahl('ladendruck-'), bonus=anzahl('ladenbonus-');
      const huellen=s.huellen.length;
      const frei=s.huellen.every(o=>!o.displayList&&!o.input&&!o.parentContainer);
      s.scene.start('Menu',{quiet:true});
      for(let i=0;i<8;i++)schritt();
      const rest=anzahl('ladendruck-')+anzahl('ladenbonus-')+s.huellen.length;
      return {arbeit:__tempo.sparbetrieb,mehr:__tempo.sparbetrieb.bonTreffer-treffer,direkt,geteilt,druck,bonus,huellen,frei,rest,aktiv:stat.aktiv,pipeline:pl.name,fehler:g.renderer.gl.getError(),fehlend,seed:nachPalette,
        vorher:stat.vorher-vorher,gespart:stat.gespart-gespart,vertagt:__tempo.textVertagt};
    }
    let z={};
    const zaehle=(o,k,name=k)=>{
      const f=o[k]; if(typeof f!=='function')throw Error(k);
      o[k]=function(...args){z[name]=(z[name]||0)+1;return f.apply(this,args);};
    };
    for(const k of ['fillText','measureText','getImageData'])zaehle(CanvasRenderingContext2D.prototype,k);
    if(g.renderer.gl)for(const k of ['texImage2D','texSubImage2D','createTexture','deleteTexture','drawArrays'])zaehle(g.renderer.gl,k);
    zaehle(s.tweens,'add','tweens');
    zaehle(s.tweens,'killTweensOf','suchen');
    zaehle(s.time,'delayedCall','timer');
    const treffer=__tempo.regalTreffer;
    for(const k of ['drawHud','geduld','zeigPflege','updateSorters','updateOrders','zeigPosten','step','pruefeZettel','tryServe','place','fachZahl'])zaehle(s,k);
    const phasen=[];
    for(const tempo of [1,3]){
      if(tempo===3)s.toggleSpeed();
      z={};
      const start=performance.now();
      for(let i=0;i<1500;i++)schritt();
      phasen.push({tempo,ms:Math.round(performance.now()-start),...z});
    }
    s.toggleSpeed();
    const stoss=[],werte={};
    for(let i=0;i<6;i++){
      for(let j=0;j<(i?143:41);j++)schritt();
      z={};
      const t=performance.now();
      stoss.push(palettenstoss(s));
      schritt(true);
      z.ms=+(performance.now()-t).toFixed(2);
      for(const [k,v] of Object.entries(z))werte[k]=(werte[k]||0)+v;
    }
    for(let j=0;j<175;j++)schritt();
    const verwaist = s.tweens.getTweens().filter(t=>t.targets?.some(o=>o?.type==='Image'&&!o.scene)&&t.data?.some(d=>d.repeat===-1)).length;
    return {arbeit:__tempo.sparbetrieb,verwaist,seed,regalTreffer:__tempo.regalTreffer-treffer,webgl:!!g.renderer.gl,phasen,werte,stoss,verkauft:s.stats.served,sortiert:s.stats.sorted,zeit:s.timeLeft};
  },mobil);
  await p.close();
  console.log(basis?'Vergleich':'Sparbetrieb',JSON.stringify(result));
  return result;
}
try {
  const result=await lauf(basis);
  // Ältere Pakete (ALT) kennen den Sparbetrieb nicht, dort gibt es keinen Gegenlauf.
  const gegen=process.env.ALT?null:await lauf(!basis);
  if(!process.env.ALT) {
    assert.equal(result.arbeit.aktiv,!basis);
    if(basis) assert.equal(result.arbeit.paletten,0);
    else assert(result.arbeit.paletten>=(mobil?2:12));
  }
  if(mobil){
    // Acht Beträge, sieben Bilder: Kombo 1 und 2 geben beide +1 und stehen seit 0.99.54 in derselben kleinsten lesbaren Schrift.
    assert.equal(result.arbeit.vorbereitet,basis?0:7);
    if(!basis)assert(result.mehr>0 && result.arbeit.gemeinsam>0);
    assert.equal(result.direkt,0);
    assert.ok(result.aktiv&&result.geteilt>0&&result.druck>0&&result.druck<=32);
    assert.equal(result.huellen,8);
    assert(result.frei && result.bonus>0 && result.bonus<=12);
    assert.equal(result.rest,0);
    assert.equal(result.pipeline,'MobilePipeline');
    assert.equal(result.fehler,0);
    assert.equal(result.fehlend,0);
    if(gegen)assert.equal(result.seed,gegen.seed,'Zufallsfolge mit und ohne Sparbetrieb');
    assert(result.vertagt>0&&result.gespart>0&&result.gespart<result.vorher);
    assert.deepEqual(fehler,[]);
  }else{
    assert.equal(result.webgl,webgl);
    assert.ok(result.stoss.every(x=>x.verkaeufe===2&&x.paletten===2));
    assert.deepEqual(fehler,[]);
    if(!process.env.ALT) {
      assert.equal(result.verwaist,0,'Daueranimationen auf bereits entfernten Bildern');
      assert.ok(result.phasen[0].zeigPosten<100 && result.phasen[1].zeigPosten<500);
      const tweens=r=>[...r.phasen.map(p=>p.tweens),r.werte.tweens];
      const schicht=r=>({tweens:tweens(r),seed:r.seed,verkauft:r.verkauft,sortiert:r.sortiert,zeit:r.zeit,stoss:r.stoss});
      assert.deepEqual(schicht(result),schicht(gegen),'Schicht mit und ohne Sparbetrieb');
      // Rund ein Zehntel Luft über dem höchsten gemessenen Wert (877 bis 913, 2699 bis 2793, 396 bis 472).
      const [einfach,dreifach]=tweens(result);
      assert.ok(einfach<1000 && dreifach<3050,'Zu viele neue Animationen '+tweens(result));
      // Es muss auch wirklich gearbeitet worden sein (61 bis 62 Verkäufe, 278 bis 282 Stück).
      assert.ok(result.verkauft>=55 && result.sortiert>=250 && result.zeit>0,'Zu wenig Arbeit in der Schicht');
      if(webgl)assert.ok(result.werte.texImage2D<95);
      assert.ok(result.regalTreffer>0);
      assert.ok(result.werte.tweens<500);
      if(webgl)assert.ok(result.werte.createTexture<95);
    }
  }
} finally { await b.close(); }
