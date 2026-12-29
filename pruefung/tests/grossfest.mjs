// Echte Tasten der Stadtkarte, Plan über den Kartenwechsel erhalten. Isoliertes Profil.
// URL=http://127.0.0.1:5173/ node tests/grossfest.mjs [land|port|lang] [de|en|es|ru]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { vollausbau } from './dauerstadt.mjs';

const fmt = process.argv[2] || 'land', lang = process.argv[3] || 'de';
const [width,height] = ({land:[1280,720],port:[720,1280],lang:[390,812]})[fmt];
const {city} = await vollausbau();
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),
  args: [process.env.WEBGL?'--enable-unsafe-swiftshader':'--disable-webgl'],
});
const p = await browser.newPage({viewport:{width,height},hasTouch:width<height,locale:'de-DE'});
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.stack?.slice(0,800)); });
const foto = async name => {
  if(!process.env.BILDER)return;
  mkdirSync(process.env.BILDER,{recursive:true});
  await p.screenshot({path:process.env.BILDER+'/'+fmt+'-'+lang+'-'+name+'.png'});
};
try {
  await p.routeWebSocket('**', () => {});
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/',{timeout:180000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:180000});
  await p.evaluate(({city,lang})=>{
    const sv=__save(),g=__game;
    g.loop.sleep();
    let t=performance.now(),jetzt=Date.now();
    Date.now=()=>jetzt;
    window.bild=(n=1)=>{
      for(let i=1;i<n;i++){jetzt+=32;g.headlessStep(t+=32,32);}
      jetzt+=32;g.step(t+=32,32);
    };
    const shop=()=>({day:60,stars:60,level:6,xp:50000,taler:250000,news:15,seen:15,newSorts:[],stock:{},upgrades:{},
      streak:0,tillAt:Date.now(),totalEarned:900000,regular:null,eventId:'',eventDay:60});
    const mode='gross';
    Object.assign(sv,{...shop(),mode,started:true,lang,know:15,stadt:8000000,wishSeen:true,tutDone:true,music:0,sound:0,umgebung:0,
      hubSeen:true,calm:false,marktOpen:true,schoenSeen:true,heuteSeen:true,miles:city.shipped.map(id=>id+'-sterne'),
      shops:Object.fromEntries(city.shipped.filter(id=>id!==mode).map(id=>[id,shop()]))});
    Object.assign(sv.city,city,{name:'Lindenau',werkLevel:10,fest:true,crew:{}});
    Object.assign(sv.city.kampf,{seen:true,stage:51,best:50,auto:false,fast:false,schutz:3});
    sv.city.board[13]={chain:'holz',tier:2};
    Object.assign(sv.city.stock,{rohmilch:24,brot:12});
    for (const [id,n] of __city.festItems()) sv.city.stock[id]=n+5;
    sv.story.prolog='gesehen';sv.story.handover=99;
    sv.erfolge=[...__schmuck.erfolgeIds];sv.look.peek=sv.look.told=99;
    sv.funde.waren=__funde.ALBUM_WAREN.map(w=>w.id);sv.funde.warenSeen=[...sv.funde.waren];
    sv.sammeln.blatt=__sammeln.BLAETTER.map(b=>b.id);
    sv.plus.leben.kapitel=4;sv.extra.urkunde=99;
    __town.storyOffer=null;
    window.stadt=g.scene.getScene('Map');
    g.scene.getScene('Menu').scene.start('Map',{quiet:true});
    bild(4);
  },{city,lang});
  const bereit = async () => p.waitForFunction(()=>{bild(6);return stadt.boden&&stadt.bereit()&&stadt.bilder.aufgebaut&&!document.getElementById('start')?.getClientRects().length},null,{timeout:120000,polling:150});
  await bereit();
  const tap = async (id,kind='grossfest') => {
    const {x,y}=await p.evaluate(({id,kind})=>{
      const g=__game, k=stadt.hubBtns.find(b=>b.kind===kind&&b.id===id);
      if(!k?.on)throw new Error('Taste nicht bereit '+id+' '+JSON.stringify(stadt.hubBtns));
      const c=g.canvas.getBoundingClientRect();
      return {x:c.left+k.x*c.width/g.scale.width,y:c.top+k.y*c.height/g.scale.height};
    },{id,kind});
    if(width<height)await p.touchscreen.tap(x,y);
    else await p.mouse.click(x,y);
    await p.evaluate(()=>bild(18));
  };
  await p.evaluate(()=>{bild(90);stadt.openHub('wuensche');bild(20);});
  await tap('tafel');
  await bereit();
  await foto('platz');
  await tap('dorf');
  await tap('tausch0');
  await tap('balken');
  await foto('balken');
  assert.equal(await p.evaluate(()=>__save().city.board[13]),null);
  assert.equal(await p.evaluate(()=>stadt.hubBtns.find(b=>b.id==='start').on),false);
  await tap('liefern');
  await tap('hof','korb');
  await tap('hof','korb');
  assert.equal(await p.evaluate(()=>__save().city.tally.delivered.hof),2);
  await p.evaluate(()=>{
    __city.src.onWachSieg();
    stadt.closeCard(false);
    stadt.openGrossfest();
    bild(24);
  });
  assert.equal(await p.evaluate(()=>stadt.hubBtns.find(b=>b.id==='start').on),false);
  await tap('liefern');
  await tap('dorf','korb');
  assert.equal(await p.evaluate(()=>__save().city.tally.delivered.dorf),1);
  await p.evaluate(()=>{
    stadt.closeCard(false);
    stadt.openGrossfest();
    bild(24);
  });
  await bereit();
  await foto('plan');
  const vorher=await p.evaluate(()=>__save().stadt);
  await tap('start');
  await bereit();
  const fest=await p.evaluate(()=>{
    bild(64);
    const s=__save();
    return {taler:s.stadt,plan:s.plus.leben.plan,letztes:s.plus.leben.letztes,runde:s.plus.leben.runde,anzahl:s.city.tally.feste,
      bilder:[...stadt.viertelLeben.leute.keys()]};
  });
  assert.equal(vorher-fest.taler,100000);
  const geschrieben=await p.evaluate(()=>JSON.parse(localStorage.getItem('milchwerk-save-v2')));
  assert.equal(geschrieben.plus.leben.runde,1);
  assert.equal(geschrieben.plus.leben.plan,null);
  assert.deepEqual(geschrieben.plus.leben.letztes,fest.letztes);
  assert.deepEqual(['kaffee','kaese','proviant'].map(k=>geschrieben.city.stock[k]),[5,5,5]);
  assert.equal(fest.anzahl,1);
  assert.equal(fest.runde,1);
  assert.equal(fest.plan,null);
  assert.deepEqual(fest.letztes.gaeste,['hof','dorf']);
  assert.deepEqual(fest.letztes.reihe,['langeTafel','buehne','eis']);
  for (const id of ['buehne','langeTafel','eis','gast','ilse','jacki','eskorte','patrouille']) assert.ok(fest.bilder.includes(id),id+' fehlt · '+fest.bilder);
  await p.evaluate(()=>{stadt.endFest();bild(10);});
  assert.equal(await p.evaluate(()=>!!stadt.viertelLeben.tour),true);
  await p.evaluate(()=>bild(160));
  await foto('fahrt');
  await p.evaluate(()=>bild(230));
  assert.equal(await p.evaluate(()=>!!stadt.viertelLeben.tour),false);
  await foto('rundfahrt');
  assert.deepEqual(fehler,[]);
  console.log('Großes Stadtfest, '+fmt+' '+lang+' · OK');
} finally { await browser.close(); }
