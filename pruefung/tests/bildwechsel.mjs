import {bildmessung} from './bildmessung.mjs';
// Beide Einzeldateien in getrennten Profilen, nur ein laufender Phaser-Takt.
// Kurze wechselnde Fenster ergänzen die regulären ununterbrochenen Zeitmessungen.
// ALT=http://127.0.0.1:5370/ URL=http://127.0.0.1:5377/ node tests/bildwechsel.mjs
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {vollausbau} from './dauerstadt.mjs';
import {geraete} from './schichtfaelle.mjs';
import {vorbereiten} from './leistungsprobe.mjs';

const cfg=await vollausbau(), fehler=[], werte=[], seiten={};
// DREIFACH=1 startet sofort mit 3×. Sechs Paare mit je 3,2 s Messdauer,
// der Start wechselt nach jedem Paar. Genug Zeit bis zum Ende beider Schichten.
const dreifach=process.env.DREIFACH==='1';
const tempostufen=dreifach?[3]:[1,3], paare=dreifach?6:4, dauer=dreifach?3200:2500;
const sitzungen={};
const browser=await chromium.launch({
  executablePath:process.env.CHROME || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),
  args:['--enable-unsafe-swiftshader']
});
async function laden(name,url){
  assert.ok(url);
  const p=seiten[name]=await browser.newPage({viewport:{width:390,height:812},locale:'de-DE',
    isMobile:true,hasTouch:true,deviceScaleFactor:3,
    userAgent:'Mozilla/5.0 (Linux; Android 16; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'});
  p.on('pageerror',e=>fehler.push(e.message));
  const cdp=await p.context().newCDPSession(p);
  sitzungen[name]=cdp;
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await p.goto(url,{timeout:150000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:150000});
  const setup=await p.evaluate(vorbereiten,{...cfg,maschinen:geraete('gross'),ton:true});
  await p.keyboard.press('Shift');
  await p.waitForFunction(()=>__music.music.now().running && __music.music.now().song);
  await p.evaluate(()=>{
    let seed=210021;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    __save().eventDay=__save().day;__save().eventId='';
    __game.scene.getScene('Menu').scene.start('Game',{quiet:true,back:'Map'});
  });
  await p.waitForFunction(()=>{
    if(!__game.scene.isActive('Game')) return false;
    const s=__game.scene.getScene('Game');
    if(s.talkNow)s.endTalk();
    if(!s.running)s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input)?.emit('pointerdown',s.input.activePointer);
    return s.running;
  },null,{timeout:45000,polling:150});
  const stand=await p.evaluate(()=>{
    const s=__game.scene.getScene('Game');
    __game.loop.sleep();
    return [s.sorters.length,s.stations.length,s.shelves.length,__save().day];
  });
  assert.deepEqual(stand,[3,3,9,60]);
  console.log(JSON.stringify({ort:'Start',name,stand,...setup}));
}
try {
  await laden('alt',process.env.ALT);
  await laden('neu',process.env.URL);
  for(const tempo of tempostufen){
    for(let paar=0;paar<paare;paar++){
      for(const name of (paar%2===0?['alt','neu']:['neu','alt'])){
        const p=seiten[name];
        await p.evaluate(tempo=>{
          const s=__game.scene.getScene('Game'),u=__game.loop;
          if(!s.running||u.running||!__music.music.now().running||document.hidden)throw Error('Schicht, Takt, Ton oder Sichtbarkeit');
          if(s.speed!==tempo)s.toggleSpeed();
          u.resetDelta();
          u.wake();
        },tempo);
        await p.waitForTimeout(600);
        const e=await bildmessung(p,sitzungen[name],'Schicht',dauer);
        await p.evaluate(()=>__game.loop.sleep());
        assert.ok(e.tempo===tempo && e.rest>0 && e.bilder>0 && e.dauer>=dauer/1000);
        werte.push({name,paar,...e});
        console.log(JSON.stringify(werte.at(-1)));
      }
    }
  }
  for(const tempo of tempostufen)for(const name of ['alt','neu']){
    const reihe=werte.filter(e=>e.tempo===tempo&&e.name===name);
    const mittel=k=>+(reihe.reduce((s,e)=>s+e[k],0)/reihe.length).toFixed(2);
    assert.ok(reihe.length===paare && reihe.some(e=>e.verkaeufe));
    console.log(JSON.stringify({ort:'Mittel',name,tempo,fps:mittel('fps'),p95:mittel('p95'),schritt:mittel('cpu'),steal:mittel('steal'),threadMs:mittel('threadMs')}));
  }
  assert.deepEqual(fehler,[]);
  console.log(JSON.stringify({ort:'Fertig',fehler}));
} finally {await browser.close();}
