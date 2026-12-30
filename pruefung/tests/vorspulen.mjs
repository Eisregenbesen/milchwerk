// Funktionsvergleich mit fester Uhr, keine Echtzeitmessung.
// URL zeigt auf den neuen Build. Optional ALT für die vorherige Einzeldatei.
// Ohne ALT läuft die Referenz auf demselben Build mit den einzelnen Prüfungen.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {vollausbau} from './dauerstadt.mjs';
import {geraete} from './schichtfaelle.mjs';
import {vorbereiten,palettenstoss} from './leistungsprobe.mjs';

// PALETTEN=1 fügt im gleichen Großmarkt sechs Paare mit Doppelverkauf ein.
const paletten=process.env.PALETTEN==='1';
const cfg=await vollausbau(), fehler=[];
const browser=await chromium.launch({
  executablePath:process.env.CHROME || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),
  args:['--disable-webgl']
});

async function lauf(referenz) {
  const page=await browser.newPage({viewport:{width:390,height:812},locale:'de-DE',
    isMobile:true,hasTouch:true,deviceScaleFactor:3});
  page.on('pageerror',e=>fehler.push(e.message));
  try {
    await page.goto((referenz&&process.env.ALT)||process.env.URL||new URL('../dist-single/index.html',import.meta.url).href,{timeout:180000});
    await page.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:180000});
    const aufbau=await page.evaluate(vorbereiten,{...cfg,maschinen:geraete('gross'),ton:false});
    assert.equal(aufbau.webgl,false);
    if(paletten)await page.addScriptTag({content:palettenstoss.toString()});
    return await page.evaluate(({referenz,eigeneReferenz,paletten})=>{
      const g=__game,stat=__tempo;
      g.loop.sleep();
      let t=performance.now(),now=Date.now(),seed=210021;
      Date.now=()=>now;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const bild=(dt,malen=false)=>{
        now+=dt;t+=dt;
        if(malen)g.step(t,dt);else g.headlessStep(t,dt);
      };
      __save().eventDay=__save().day;__save().eventId='';
      g.scene.getScene('Menu').scene.start('Game',{quiet:true,back:'Map'});
      for(let j=0;j<35;j++)bild(32);
      const s=g.scene.getScene('Game');
      for(let i=0;i<8&&!s.running;i++){
        if(s.talkNow)s.endTalk();
        s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input)?.emit('pointerdown',s.input.activePointer);
        bild(32);
      }
      if(!s.running||s.sorters.length!==3||s.stations.length!==3||s.shelves.length!==9)throw Error('Aufbau');
      if(s.speed!==3)s.toggleSpeed();
      const messung={},verlauf=[],bilder=[];
      for(const k of ['sorterStep','urgent','lacking','molkereiStep','passend','refreshShelf','fachZahl']){
        const alt=s[k];if(!alt)continue;
        messung[k]=0;
        s[k]=function(...args){messung[k]++;return alt.apply(this,args)};
      }
      const stoesse=[];
      if(paletten) {
        if(eigeneReferenz)s.fachGeaendert=sh=>s.relayout(sh);
        messung.anordnungen=messung.bewegungen=messung.stopps=0;
        const relayout=s.relayout;
        s.relayout=function(sh){messung.anordnungen++;return relayout.call(this,sh);};
        const manager=s.tweens,add=manager.add,kill=manager.killTweensOf;
        manager.add=function(config){messung.bewegungen++;return add.call(this,config);};
        manager.killTweensOf=function(...args){messung.stopps++;return kill.apply(this,args);};
      }
      const schritt=s.step;
      s.step=function(dt){
        if(!eigeneReferenz)return schritt.call(this,dt);
        // Seit 0.99.49 lassen Sortierer und Molkerei leere Prüfungen auch im normalen Tempo aus.
        // Die Vergleichsrechnung sieht deshalb nicht nur ohne „mehrfach“, sondern über skip jedes Mal nach.
        const davor=stat.skip;
        this.mehrfach=false;stat.skip=true;
        try { return schritt.call(this,dt); } finally { stat.skip=davor; }
      };
      function pruefeBild(i){
        const r=g.renderer,cam=s.cameras.main,k=r.gameContext;
        function zeichne(skip){
          stat.skip=skip;
          r.preRender();g.scene.render(r);r.postRender();
          return {liste:cam.renderList.slice(),rgba:k.getImageData(0,0,g.canvas.width,g.canvas.height).data};
        }
        // Warenspeicher ausblenden, damit hier nur die bewegten Bilder verglichen werden.
        stat.stempelAus=true;
        const a=zeichne(true),vor=stat.partikel,waren=stat.bewegt,b=zeichne(false);
        stat.stempelAus=false;
        if(a.liste.length!==b.liste.length||a.liste.some((o,j)=>o!==b.liste[j]))throw Error('Zeichenreihenfolge '+i);
        let diff=0,max=0;
        for(let j=0;j<a.rgba.length;j++)if(a.rgba[j]!==b.rgba[j]){
          diff++;max=Math.max(max,Math.abs(a.rgba[j]-b.rgba[j]));
        }
        bilder.push({i,diff,max,partikel:stat.partikel-vor,waren:stat.bewegt-waren});
      }
      const ware=w=>[w.product.id,w.life,w.st,w.sour,w.bio,w.homemade,w.pack,w.ripe];
      const gemalt=stat.gemalt;
      for(let i=0;i<420&&s.running;i++){
        if(i===108||i===135)s.toggleSpeed();
        if(paletten&&i%60===9&&stoesse.length<6)stoesse.push(window.palettenstoss(s));
        bild([16,32,20,43,12,24][i%6]);
        if(paletten&&s.offeneFaecher?.size)throw Error('Fach nach Bild nicht gestellt');
        if(!s.running)break;
        const f=s.shelves.map(sh=>[sh.count.text,sh.count.style.color,sh.items.map(ware)]);
        const order=s.orders.map(o=>o&&[o.kind,o.ready,o.pay,o.needs.map(n=>[n.text.text,n.text.style.color])]);
        verlauf.push(JSON.stringify([s.timeLeft,s.stats.served,s.stats.missed,__save().taler,__save().xp,
          order,f,s.items.map(ware),s.sorters.map(so=>[so.wait,so.takeIn,so.trash]),s.stations.map(st=>st.left)]));
        if(!referenz && i%32===12)pruefeBild(i);
      }
      const zaehler={...messung},schriften=stat.gemalt-gemalt;
      const verkauft=s.stats.served,taler=__save().taler;
      let knapp;
      if(paletten) {
        // Zwei gleichzeitig grüne Zettel, zusammen zu wenig Ware. Kein Bild zwischen den Klicks.
        for(const o of s.orders)if(o)s.closeOrder(o,0);
        const sh=s.shelves.find(x=>s.freshCount(x)>0),n=s.freshCount(sh);
        const bestellung=slot=>s.addOrder({slot,kind:'normal',counts:[[sh.product,n]],pay:68,max:45,patience:45,title:'Lieferung',face:'face_0'});
        const a=bestellung(0),b=bestellung(1);
        s.updateOrders(0);
        if(!a.ready||!b.ready)throw Error('Zwei verkaufsbereite Zettel erwartet');
        s.tryServe(a);
        const stand=__save().taler;
        s.tryServe(b);
        knapp={verkaeufe:s.stats.served-verkauft,extra:__save().taler-stand,offen:s.orders[1]===b&&!b.ready};
      }
      return {messung:zaehler,verlauf,bilder,gesamt:{knapp,stoesse,bilder:verlauf.length,verkauft,taler,schriften}};
    },{referenz,eigeneReferenz:referenz&&!process.env.ALT,paletten});
  } finally {await page.close();}
}
try {
  const a=await lauf(true),b=await lauf(false);
  for(const z of [a,b])console.log(JSON.stringify({messung:z.messung,...z.gesamt,bildervergleich:z.bilder}));
  assert.deepEqual(fehler,[]);
  assert.equal(b.verlauf.length,420);
  assert.ok(b.gesamt.verkauft>=10);
  assert.equal(a.verlauf.length,b.verlauf.length);
  for(const [i,z] of b.verlauf.entries())assert.equal(z,a.verlauf[i],'Abweichung in Bild '+i);
  if(paletten){
    assert.deepEqual(b.gesamt.knapp,{verkaeufe:1,extra:0,offen:true});
    assert.deepEqual(b.gesamt.stoesse,a.gesamt.stoesse);
    assert.equal(b.gesamt.stoesse.length,6);
    assert.ok(b.gesamt.stoesse.every(x=>x.paletten===2&&x.verkaeufe===2));
    for(const k of ['anordnungen','bewegungen','stopps','fachZahl'])assert.ok(b.messung[k]<a.messung[k],k);
  } else assert.ok(b.messung.sorterStep<a.messung.sorterStep && b.messung.passend<a.messung.passend);
  assert.ok(b.bilder.some(z=>z.partikel>0&&z.waren>0));
  assert.ok(b.bilder.every(z=>!z.diff),'Pixel der bewegten Ware oder Partikel verändert');
  console.log('Alle Zustände und Bilder stimmen überein.');
} finally {await browser.close();}
