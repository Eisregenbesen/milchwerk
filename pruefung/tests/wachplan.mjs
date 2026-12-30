// Schutz auswählen, Investition abbrechen und kaufen, Wirkung im Laden prüfen.
// URL=http://127.0.0.1:5173/ [BILDER=...] node tests/wachplan.mjs [land|port|lang] [de|en|es|ru]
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
    sv.stadt=120000;
    sv.upgrades.h_leitung=1;
    sv.city.kampf.schutz=2;
    for(const id of ['dorf','markt']) sv.shops[id]={...sv,shops:undefined,city:undefined,plus:undefined,upgrades:{h_leitung:1}};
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

  const tap=async name=>{
    const [x,y]=await p.evaluate(name=>{
      const g=window.__game,r=g.canvas.getBoundingClientRect();
      const knob = (g.scene.isActive('Shop') ? g.scene.getScene('Shop') : b).children.getByName(name);
      if (!knob) throw Error('Knopf fehlt: '+name);
      const m=knob.getWorldTransformMatrix();
      return [r.left+m.tx*r.width/g.scale.width,r.top+m.ty*r.height/g.scale.height];
    },name);
    if(width<height)await p.touchscreen.tap(x,y);
    else await p.mouse.click(x,y);
    await p.evaluate(()=>bild(5));
  };
  await tap('wachhilfe');
  await foto('wachhilfe');
  await tap('wachplan');
  await tap('wachplan:dorf');
  await tap('wachplan:hof');
  await tap('wachplan:plan1');
  assert.equal(await p.evaluate(()=>window.__save().city.kampf.bauziel),'bauernhaus');
  assert.deepEqual(await p.evaluate(()=>window.__save().city.progress),{});
  await foto('viertelschutz');
  const stand = () => p.evaluate(()=>{
    const s = window.__save();
    return [s.plus.wachziel,s.city.kampf.schutz,s.stadt,s.plus.ausbau];
  });
  assert.deepEqual(await stand(),['hof',2,120000,[]]);
  await tap('wachplan:ausbau');
  await foto('ausbau');
  await tap('wachplan:vitrine');
  await foto('kaufen');
  await tap('wachplan:abbrechen');
  assert.deepEqual(await stand(),['hof',2,120000,[]]);
  await tap('wachplan:vitrine');
  await p.waitForTimeout(330);
  await tap('wachplan:kaufen');
  assert.deepEqual(await stand(),['hof',2,60000,['vitrine']]);
  assert.equal(await p.evaluate(()=>!!b.children.getByName('wachplan:vitrine')),false);
  await tap('wachplan:zurueck');
  await tap('sheetClose');
  const schicht = await p.evaluate(()=>{
    window.__save().stock={vollmilch:[9,9,9,9], butter:[9,9,9,9]};
    let seed=891;
    Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
    b.scene.start('Game',{});bild(40);
    const l=window.__game.scene.getScene('Game');
    for(let i=0;i<7&&!l.running;i++){
      const c=l.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
      if(!c)break;
      c.emit('pointerdown',l.input.activePointer);
      bild(3);
    }
    if(!l.running) throw Error('Schicht nicht gestartet');
    const c = window.__save().city;
    const vor = c.kampf.schutz;
    bild(267);
    if(c.progress.bauernhaus) throw Error('Bauhilfe vor Schichtende');
    const o=l.orders.find(Boolean);
    const regal=l.shelves.find(sh=>sh.items.length);
    o.kind='normal';o.pay=100;o.needs=[{product:regal.product,n:1}];o.ready=true;
    l.tryServe(o);
    bild(22);
    l.pause();bild(6);
    l.turn();bild(30);
    if(!l.paused || c.kampf.schutz!==vor || c.progress.bauernhaus) throw Error('Buchung vor Ende der Pause');
    l.pauseBack();bild(5);
    l.endDay(false);
    l.endDay(false);
    return [l.wachart,l.effekt.frische,vor,c.kampf.schutz,l.stats.wachhilfe,c.progress.bauernhaus];
  });
  assert.deepEqual(schicht,['hof',1.08*1.03,2,1,{plan:'bauernhaus',chain:'holz',tier:2},[0,1]]);
  await p.evaluate(()=>bild(215));
  await tap('alles-zeigen');
  await p.evaluate(()=>bild(14));
  await foto('wachbon');
  const bon = await p.evaluate(()=>window.__game.scene.getScene('Shop').children.list
    .filter(o=>o.depth===5002 && o.text).map(o=>o.text));
  // Teil und Gebäude beim Namen: Andere Zeilen mit „ · “ zählen nicht.
  const teil={de:'Balken · Bauernhaus',en:'Beams · Farmhouse',es:'Vigas · Casa de campo',ru:'Брусья · Сельский дом'}[lang];
  assert.ok(bon.includes(teil), 'Wachhilfe fehlt auf dem Bon: '+JSON.stringify(bon));
  // Die Wirkung steht dort in der kurzen Fassung, ein ganzer Satz würde winzig.
  const kurz={de:'Ware 8 % länger frisch',en:'Goods last 8% longer',es:'El género dura 8 % más',ru:'Товар свежее на 8 %'}[lang];
  assert.ok(bon.includes(kurz), 'Ladenschutz fehlt kurz auf dem Bon: '+JSON.stringify(bon));
  assert.deepEqual(fehler,[]);
  console.log('OK · Viertelschutz, Kauf nach Abbruch, Pause und Drehung, einmalige Bauhilfe auf dem Bon',format,lang);
} finally {
  await browser.close();
}
