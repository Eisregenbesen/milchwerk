// URL=http://127.0.0.1:5372/ node tests/bildrate.mjs [land|lang] [de|en|es|ru]
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync} from 'node:fs';
const [format='land',sprache='de']=process.argv.slice(2);
const vp=format==='land'?{width:1280,height:720}:{width:390,height:812};
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),args:['--disable-webgl']});
try {
  const page=await browser.newPage({viewport:vp,locale:'de-DE',hasTouch:format!=='land'});
  const fehler=[];
  page.on('pageerror',e=>fehler.push(e.message));
  const bereit=()=>page.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:150000});
  await page.goto(process.env.URL||'http://127.0.0.1:5372/',{timeout:150000});
  await bereit();
  assert.equal(await page.evaluate(()=>__save().bildrate),0);
  await page.evaluate(({sprache,gross})=>{
    Object.assign(__save(),{lang:sprache,bigText:gross});
    __sehen.settings(__game.scene.getScene('Menu'),{menu:true});
  },{sprache,gross:!!process.env.GROSS});
  async function tipp(name){
    await page.waitForTimeout(475);
    const [x,y]=await page.evaluate(name=>{
      const g=__game,o=g.scene.getScene('Menu').children.getByName(name),r=g.canvas.getBoundingClientRect();
      if(!o||!o.input)throw Error('Kein Knopf '+name);
      return [r.x+o.x*r.width/g.scale.width,r.y+o.y*r.height/g.scale.height];
    },name);
    if(format==='land')await page.mouse.click(x,y);
    else await page.touchscreen.tap(x,y);
    await page.waitForTimeout(180);
  }
  await tipp('sehen');
  for(const fps of [60,120,144,0,120]){
    await tipp('fps-'+fps);
    assert.equal(await page.evaluate(()=>__save().bildrate),fps);
    if (fps===60) {
      const anzeige=await page.evaluate(()=>{
        const s=__game.scene.getScene('Menu');
        const b=s.children.getByName('fps-60');
        return [b.list.find(o=>o.type==='Text')?.text,
          s.children.list.some(o=>o.type==='Text' && o.depth===6002 && /60 FPS|60 кадров/.test(o.text))];
      });
      assert.match(anzeige[0],/60 FPS/);
      assert.equal(anzeige[1],true);
    }
    if(process.env.BILDER && (fps===60||fps===144)){
      mkdirSync(process.env.BILDER,{recursive:true});
      await page.screenshot({path:process.env.BILDER+'/auswahl-'+fps+'-'+format+'-'+sprache+'.png'});
    }
  }
  await tipp('sehen-fertig');
  assert.equal(await page.evaluate(()=>__sehen.isOpen()),false);
  await page.reload({timeout:150000});
  await bereit();
  assert.equal(await page.evaluate(()=>__save().bildrate),120);
  const erg=await page.evaluate(()=>{
    const g=__game;
    g.loop.sleep();
    let t=g.loop.lastTime,n=0;
    g.events.on('postrender',()=>n++);
    const pruefen=[];
    for(const [angebot,wunsch] of [[144,60],[144,120],[144,144],[120,144],[60,120],[144,0]]){
      n=0; __save().bildrate=wunsch;
      for(let i=0;i<angebot;i++)g.loop.step(t+=1000/angebot);
      pruefen.push([angebot,wunsch,n]);
    }
    return pruefen;
  });
  for (const [angebot,wunsch,n] of erg)assert.equal(n,Math.min(angebot,wunsch||angebot));
  assert.deepEqual(fehler,[]);
  console.log('Auswahl, Speichern und Phaser-Schritte',format,sprache,JSON.stringify(erg));
} finally {await browser.close();}
