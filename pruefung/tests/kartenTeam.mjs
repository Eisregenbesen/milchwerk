// Vom Tisch über die echte GameScene und das Drehen bis zum Bon nach weiteren Einkäufen.
// URL=http://127.0.0.1:5173/ [BILDER=...] node tests/kartenTeam.mjs [land|port|lang] [de|en|es|ru]
import {profile} from './schichtfaelle.mjs';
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
      miles:['hof-sterne'],calm:false,marktOpen:false,eventDay:19,eventId:''});
    sv.story.prolog='gesehen'; sv.story.handover=99;
    sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung','eil','joghurt','gross','ereignis','kh-uhr','kh-hanne','kh-regen','noergler','schnapper','stamm','pfand','kuehl','mittag','angebot','vor','kontrolle','doppel','wache',
      'hand','grossandrang']; // seit 0.99.54: Jacki erklärt beides einmal und hält dafür die Schicht an
    sv.lern.da=[...sv.story.moments];
    sv.erfolge=[...window.__schmuck.erfolgeIds];
    sv.funde.waren=window.__funde.ALBUM_WAREN.map(w=>w.id);
    sv.funde.warenSeen=[...sv.funde.waren];
    sv.sammeln.blatt=window.__sammeln.BLAETTER.map(b=>b.id);
    sv.look.peek=sv.look.told=99;
    sv.schoenSeen=sv.heuteSeen=true;
    sv.city.name='Blütental';
    sv.stars=32; sv.mode='hof';
    window.g=g;window.sv=sv;
    window.l=g.scene.getScene('Game');
    window.shop=g.scene.getScene('Shop');
    window.lade=(id,team)=>{
      Object.assign(sv,{eventDay:sv.day,eventId:id,upgrades:team});
      g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor').scene.start('Game',{});
      bild(40);
      window.weiter=()=>{
        const c=l.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
        if (!c) throw Error('Startknopf fehlt');
        c.emit('pointerdown',l.input.activePointer);
        bild(10);
      };
      for(let i=0;i<5 && !l.tisch && l.startOpen;i++) weiter();
      bild(30);
      return l.tisch?.stand.find(k=>k.an);
    };
  },lang);
  const voll=profile.find(p=>p.id==='marktMax-auto').upgrades;
  for (const [id,team,pct] of [['hitze+strom',{},55],['strom',{h_strom:1},8],
    ['hitze+strom',{h_strom:1},33],['markt+schule',voll,15],['hitze+strom',voll,27]]) {
    const k=await p.evaluate(([id,team])=>lade(id,team),[id,team]);
    assert.equal(k?.id,id);
    assert.ok(new RegExp(pct+'\\s?%').test(k.plus), k.plus);
    if(pct===27) await foto('tisch');
    const ergebnis=await p.evaluate(()=>{
      weiter();bild(30);
      if(!l.running) throw Error('Schicht läuft nicht');
      const vor=l.ereignisGeld();
      l.turn();bild(30);
      return [vor,l.ereignisGeld(),l.stats.kartenPlus,l.stats.karte,window.__karten.zeile(l.stats.karte)[1]];
    });
    assert.deepEqual(ergebnis,[1+pct/100,1+pct/100,pct/100,id,'+'+pct+' %']);
    console.log(id,pct,'%, Tisch, Schicht und Drehung stimmen überein');
  }
  const bon=await p.evaluate(()=>{
    l.endDay(false);bild(210);
    // Ein veränderter Ausbau darf den vergangenen Tag nicht nachträglich verteuern.
    sv.upgrades={};
    shop.children.getByName('alles-zeigen').emit('pointerdown',shop.input.activePointer);
    bild(20);
    const zeilen=[];
    const lies=o=>{
      if(!o.visible)return;
      if(o.type==='Text')zeilen.push(o.text);
      else if(o.type==='Container')o.list.forEach(lies);
    };
    shop.children.list.forEach(lies);
    return zeilen;
  });
  await foto('bon');
  assert.ok(bon.includes('+27 %') && !bon.includes('+55 %'));
  const spezial=await p.evaluate(team=>{
    sv.upgrades=team;
    const m=window.__meister;
    const pruefen=()=>{
      g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor').scene.start('Game',{});
      bild(35);
      // Das feste Ereignis der Prüfung oder Challenge wird nicht als Tageskarte verbucht.
      const basis=(l.event?.geld||0)+(l.event2?.geld||0);
      if(l.ladenTakt.nachKasse!==1.2 || l.ladenTakt.zeit!==1 || l.ladenTakt.kassenMinimum!==0)
        throw Error('Ladentakt am Sondertag');
      if(l.tisch || Math.abs(l.ereignisGeld()-1-basis)>1e-8) throw Error('Sondertag');
      return !!(l.exam||l.chalDate);
    };
    m.sondertag.startPruefung(m.PRUEFUNGEN[0].id);
    const meister=pruefen();
    m.sondertag.endSondertag();
    m.sondertag.startTages(m.tages.tagesPlan(m.today()));
    const challenge=pruefen();
    m.sondertag.endSondertag();
    return [meister,challenge];
  },voll);
  assert.deepEqual(spezial,[true,true]);
  const takt=await p.evaluate(team=>{
    sv.mode='markt';
    sv.miles=['hof-sterne','dorf-sterne','markt-sterne'];
    sv.stars=32;sv.know=sv.seen=15;sv.hard=false;sv.stock={};
    const messen=()=>{
      const t=l.ladenTakt;
      return [l.m.patience,t.zeit,l.stats.handZeit??0,Math.round(t.andrang*100),t.kassenMinimum,t.nachKasse];
    };
    lade('',{});weiter();bild(30);
    const hand=messen();
    l.turn();bild(30);
    const gedreht=messen();
    sv.hard=true;
    lade('',{});
    const schwer=messen();
    sv.hard=false;
    lade('',team);
    return [hand,gedreht,schwer,messen()];
  },voll);
  assert.deepEqual(takt,[[1.25,1.25,25,0,1,1.65],[1.25,1.25,25,0,1,1.65],
    [.7,1,0,0,1,1.65],[1,1,0,24,1,1.65]]);
  console.log('Handarbeit, Drehung, Kniffelig und Vollautomatik · OK');
  assert.deepEqual(fehler,[]);
  console.log('Bon, Meisterprüfung und Tages-Challenge · OK');
} finally { await browser.close(); }
