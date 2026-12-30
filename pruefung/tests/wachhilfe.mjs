// Vom Kampf zum Bauplan und über den geschützten Verkauf zum gemeinsamen Picknick.
// URL=http://127.0.0.1:5173/ [BILDER=...] node tests/wachhilfe.mjs [land|port|lang] [de|en|es|ru]
import assert from 'node:assert/strict';
import {existsSync, mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';

const [format = 'land', lang = 'de'] = process.argv.slice(2);
const [width, height] = {land:[1280,720],port:[720,1280],lang:[390,812]}[format];
const ordner = process.env.BILDER;
if (ordner) mkdirSync(ordner,{recursive:true});
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const p = await browser.newPage({ viewport: {width,height}, hasTouch: width < height });
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
p.on('console', m => { if (m.type() === 'warning' && /texture|missing/i.test(m.text())) console.warn(m.text().slice(0,200)); });
const foto = async name => {
  if(ordner) await p.screenshot({path:ordner+'/'+format+'-'+lang+'-'+name+'.png',timeout:90000});
  console.log(name);
};
try {
  await p.routeWebSocket('**',()=>{});
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/',{timeout:150000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length,null,{timeout:150000});
  await p.evaluate(lang=>{
    const sv=window.__save(),g=window.__game;
    g.loop.sleep();
    let t=performance.now(), now=Date.now();
    Date.now=()=>now;
    window.bild=(n=1)=>{
      for(let i=1;i<n;i++){now+=32;g.headlessStep(t+=32,32);}
      now+=32;g.step(t+=32,32);
    };
    Object.assign(sv,{lang,started:true, day:19,stars:20,level:6,xp:2000,taler:5000,stadt:8000,news:15,
      know:15,seen:15,newSorts:[],wishSeen:true, tutDone:true, sound:0,music:0,hubSeen:true,umgebung:0,
      miles:['hof-sterne'],calm:false,marktOpen:true,eventDay:19,eventId:''});
    sv.story.prolog='gesehen'; sv.story.handover=99;
    sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung','eil','joghurt','gross','ereignis','kh-uhr','kh-hanne','kh-regen','noergler','schnapper','stamm','pfand','kuehl','mittag','angebot','vor','kontrolle','doppel','wache'];
    sv.lern.da=[...sv.story.moments];
    sv.erfolge=[...window.__schmuck.erfolgeIds];
    sv.funde.waren=window.__funde.ALBUM_WAREN.map(w=>w.id);
    sv.funde.warenSeen=[...sv.funde.waren];
    sv.sammeln.blatt=window.__sammeln.BLAETTER.map(b=>b.id);
    sv.look.peek=sv.look.told=99;
    sv.schoenSeen=sv.heuteSeen=true;
    sv.city.name='Blütental';
    sv.city.lots.splice(0,4,'wachhaus','bauernhaus','schmiede','uebungsplatz');
    sv.city.shipped=['hof'];
    Object.assign(sv.city.built,{bauernhaus:2,wachhaus:1,schmiede:1,uebungsplatz:1});
    sv.city.plans=['kuhweide','bauernhaus'];
    sv.city.picknick={korb:5,ware:['kakao','joghurt','vollmilch','erdbeer','vollmilch'],feste:0};
    Object.assign(sv.city.kampf,{seen:true,stage:10,best:9,auto:false,fast:false});
    for (const slot of window.__kampf.SLOT_IDS) window.__kampf.takeItem(sv.city,slot,{p:86,q:3,s:1});
    g.scene.getScene('Menu').scene.start('Battle',{quiet:true});bild(70);
    window.b=window.__battle;
    if (b.children.getByName('wachhilfe').list.some(o=>o.texture?.key==='__MISSING')) throw Error('Wappen fehlt');
  },lang);
  await foto('wache');
  const tap=async name=>{
    const [x,y]=await p.evaluate(name=>{
      const g=window.__game,r=g.canvas.getBoundingClientRect();
      const knob = g.scene.isActive('Game') ? l.children.getByName(name) : g.scene.isActive('Map')
        ? karte.children.getByName(name) ?? karte.card?.parts[1].getByName(name)
        : b.children.getByName(name) ?? b[name]?.box;
      if (!knob) throw Error('Knopf fehlt: '+name);
      const m=knob.getWorldTransformMatrix();
      return [r.left+m.tx*r.width/g.scale.width,r.top+m.ty*r.height/g.scale.height];
    },name);
    if(width<height)await p.touchscreen.tap(x,y);
    else await p.mouse.click(x,y);
    await p.evaluate(()=>bild(5));
  };
  await tap('wachhilfe');
  await tap('bauziel1');
  await foto('hilfe');
  assert.equal(await p.evaluate(()=>window.__save().city.kampf.bauziel),'bauernhaus');
  await tap('sheetClose');
  await tap('bFight');
  const nach=await p.evaluate(()=>{
    for(let i=0;i<60&&!b.banner.length;i++) bild(4);
    bild(9);
    const c=window.__save().city;
    return [c.kampf.best,c.kampf.schutz,c.progress.bauernhaus];
  });
  assert.deepEqual(nach,[10,2,[1,0]]);
  await foto('sieg');
  await p.evaluate(()=>{
    bild(50);
    const sv=window.__save();
    sv.stock={vollmilch:[9,9,9,9], butter:[9,9,9,9]};
    let seed=891;
    Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
    b.scene.start('Game',{});bild(40);
    window.l=window.__game.scene.getScene('Game');
  });
  await foto('morgen');
  await p.evaluate(()=>{
    for(let i=0;i<7;i++){
      const c=l.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
      if(!c)break;
      c.emit('pointerdown',l.input.activePointer);
      bild(3);
    }
    if(!l.running) throw Error('Schicht nicht gestartet');
    bild(267);
    if(!l.geschuetzt||!l.children.getByName('wachspur')) throw Error('Schutz fehlt');
  });
  await foto('lieferung');
  const tageswerte=await p.evaluate(()=>{
    // Die erste Stunde geht bei 6,5 statt bei 5 Sekunden Wärme verloren.
    const erste=l.items.find(it=>it.st==='pile' && !it.sour && it.life>2);
    erste.warm=5.1; bild();
    if(erste.warm < 5) throw Error('Lieferung zu früh warm');
    erste.warm=6.51; bild();
    if(erste.warm !== 0) throw Error('Zeit bis zum Erwärmen zu lang');
    const o=l.orders.find(Boolean);
    const regal=l.shelves.find(sh=>sh.items.length);
    o.kind='normal';o.pay=100;o.needs=[{product:regal.product,n:1}];o.ready=true;
    l.tryServe(o);
    bild(22);
    const verkauft=l.stats.served, bonus=l.stats.wachgeld;
    l.endDay(false);
    const sv=window.__save();
    return [verkauft,bonus,sv.city.kampf.schutz,sv.city.picknick.korb,sv.city.picknick.ware];
  });
  console.log(tageswerte);
  assert.deepEqual(tageswerte.slice(0,4),[1,15,1,6]);
  await p.evaluate(()=>bild(215));
  await foto('bon');
  await p.evaluate(()=>{
    const g=window.__game,sz=g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor');
    sz.scene.start('Map');bild(4);window.karte=g.scene.getScene('Map');
  });
  await p.waitForFunction(()=>{bild(3);return karte.sys.isActive()&&karte.bilder?.dinge.size>0},null,{timeout:120000});
  await p.evaluate(()=>{bild(140);karte.closeCard(false);bild(3)});
  await foto('karte');
  await p.evaluate(()=>{karte.openPicknick();bild(25)}); // der Weg vom Zettel „Heute“
  await foto('korb');
  const vorher=await p.evaluate(()=>window.__save().city.ramp.holz??0);
  await tap('auftischen');
  await p.evaluate(()=>bild(12));
  await foto('picknick');
  assert.deepEqual(await p.evaluate(()=>{
    const c=window.__save().city;
    return [c.picknick.feste,c.picknick.korb,c.picknick.ware.length,c.ramp.holz];
  }),[1,0,0,vorher+2]);
  await tap('picknick-zu');
  assert.equal(await p.evaluate(()=>karte.textures.exists('stadt_picknick')),false);
  // Die zweite geschützte Schicht bewusst abbrechen. Dabei gehen weder Schutz noch Stadtbelohnung verloren.
  const stand = () => p.evaluate(()=>{
    const s=window.__save();
    return [s.city.kampf.schutz,s.city.picknick.korb,s.city.picknick.feste,s.taler,s.day];
  });
  const start = await stand();
  await p.evaluate(()=>{
    karte.scene.start('Game',{});bild(40);
    for(let i=0;i<7;i++){
      const c=l.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
      if(!c)break;
      c.emit('pointerdown',l.input.activePointer);
      bild(3);
    }
    if(!l.running || !l.geschuetzt) throw Error('Zweite geschützte Schicht fehlt');
    bild(15);
  });
  await tap('pause');
  await p.evaluate(()=>bild(10));
  await tap('tag-abbrechen');
  await p.evaluate(()=>bild(10));
  await p.waitForTimeout(420);
  await tap('abbruch-ja');
  await p.evaluate(()=>bild(4));
  assert.equal(await p.evaluate(()=>window.__game.scene.isActive('Game')),false);
  assert.deepEqual(await stand(),start);
  console.log('Abbruch erhält Schutz und Picknick');
  assert.deepEqual(fehler,[]);
  console.log('ALLES OK',format,lang);
}finally{await browser.close()}
