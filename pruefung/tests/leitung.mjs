// Marktleitung, Vormerken, geschützte Aufträge und Zugprognose im laufenden Spiel.
// URL=http://127.0.0.1:5173/ [BILDER=...] node tests/leitung.mjs [land|port|lang] [de|en|es|ru]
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
    sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung','eil','joghurt','gross','ereignis','kh-uhr','kh-hanne','kh-regen','noergler','schnapper','stamm','pfand','kuehl','mittag','angebot','vor','kontrolle','doppel','wache'];
    sv.lern.da=[...sv.story.moments];
    sv.erfolge=[...window.__schmuck.erfolgeIds];
    sv.funde.waren=window.__funde.ALBUM_WAREN.map(w=>w.id);
    sv.funde.warenSeen=[...sv.funde.waren];
    sv.sammeln.blatt=window.__sammeln.BLAETTER.map(b=>b.id);
    sv.look.peek=sv.look.told=99;
    sv.schoenSeen=sv.heuteSeen=true;
    sv.city.name='Blütental';
    sv.story.moments.push('open-dorf','open-bahnhof','sortierer-greift','pendler');
    sv.upgrades={h_leitung:1,s_milch:1,s_drinks:1,s_kuehl:1};
    sv.mode='dorf';sv.city.goals[0]=true;
    sv.plus.ausbau=['markise','vitrine','kurse','schauraum'];
    sv.plus.wachziel='dorf';
    sv.city.kampf.schutz=2;
    sv.stock={};
    let seed=891;
    Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
    window.g=g;
    window.sv=sv;
    window.shop=g.scene.getScene('Shop');
    window.l=g.scene.getScene('Game');
    g.scene.getScene('Menu').scene.start('Shop',{visit:true});
    bild(40);
    window.starten=(szene=shop)=>{
      szene.scene.start('Game',{});bild(35);
      for(let i=0;i<7;i++){
        const c=l.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
        if(!c)break;
        c.emit('pointerdown',l.input.activePointer);
        bild(3);
      }
      if(!l.running) throw Error('Schicht nicht gestartet');
      l.orderIn=99;l.deliveryIn=99;
      l.sorters.forEach(so=>so.wait=99);
    };
  },lang);
  const tap=async name=>{
    const xy=await p.evaluate(name=>{
      const o=typeof name==='number'?l.orders[name]?.box:shop.children.getByName(name);
      if(!o?.active) throw Error('Element fehlt · '+name);
      const m=o.getWorldTransformMatrix(),r=g.canvas.getBoundingClientRect();
      return [r.x+m.tx*r.width/g.scale.width,r.y+m.ty*r.height/g.scale.height];
    },name);
    if(width<height) await p.touchscreen.tap(...xy);
    else await p.mouse.click(...xy);
    await p.evaluate(()=>bild(7));
  };
  await foto('besuch');
  await tap('team-oeffnen');
  await tap('leitung-service');
  assert.equal(await p.evaluate(()=>shop.children.getByName('leitung-panel').getData('wahl')),'service');
  await foto('leitung');
  await tap('leitung-zurueck');
  assert.equal(await p.evaluate(()=>sv.plus.stil.dorf),'ausgleich');
  await tap('team-oeffnen');
  await tap('leitung-service');
  await tap('leitung-speichern');
  assert.deepEqual(await p.evaluate(()=>sv.plus.stil.dorf),'service');
  const wahl=await p.evaluate(()=>{
    starten();
    const [produkt,andere]=l.products.filter(v=>v.group==='milch');
    l.addOrder({slot:0,kind:'normal',counts:[[produkt,1]],pay:30,max:10,patience:10,title:'Probe',face:'face_0'});
    l.addOrder({slot:1,kind:'normal',counts:[[andere,1]],pay:30,max:8,patience:8,title:'Probe 2',face:'face_1'});
    l.spawn(produkt,5,120,350,120,350,0);
    l.spawn(andere,5,210,350,210,350,0);
    bild(24);
    window.auswahl=()=>l.urgent(l.sorters.find(s=>s.group==='milch'),'regal').product;
    if (auswahl()!==andere) throw Error('Kürzere Wartezeit nicht bevorzugt');
    return [l.betrieb.wahl,l.wachart,l.orders[0].max,l.orders[0].wachSekunden,l.deliveryGap];
  });
  assert.deepEqual(wahl.slice(0,2),['service','dorf']);
  assert.ok(Math.abs(wahl[2]-11.22)<1e-8 && Math.abs(wahl[3]-1.02)<1e-8 && Math.abs(wahl[4]-9.8)<1e-8);
  await tap(0);
  assert.ok(await p.evaluate(()=>l.betrieb.fokus===l.orders[0]&&l.markierung.active));
  await foto('bestellvorrang');
  await tap(0);
  assert.equal(await p.evaluate(()=>!!l.betrieb.fokus),false);
  await tap(0);
  const drehung=await p.evaluate(()=>{
    if (auswahl()!==l.orders[0].needs[0].product) throw Error('Markierte Karte nicht bevorzugt');
    l.pause();bild(6);
    const vor=l.orders[0].patience;
    l.turn();bild(30);
    const o=l.orders[0];
    const werte=[l.paused,vor===o.patience,l.betrieb.fokus===o,l.markierung.active,o.max,o.wachSekunden,sv.city.kampf.schutz];
    l.pauseBack();bild(5);
    return werte;
  });
  assert.deepEqual(drehung,[true,true,true,true,wahl[2],wahl[3],2]);
  const bon=await p.evaluate(()=>{
    const o=l.orders[0];
    l.sorterStep(l.sorters.find(s=>s.group==='milch'));bild(7);
    if(!o.ready||l.betrieb.fokus) throw Error('Sortierer hat die vorgemerkte Bestellung nicht fertiggestellt');
    o.patience=.51;
    l.tryServe(o);bild(22);
    l.endDay(false);
    return [l.stats.served,l.stats.wachgeld??0,l.stats.gerettet,l.stats.wachart,sv.city.kampf.schutz,!!l.betrieb.fokus];
  });
  assert.deepEqual(bon,[1,0,1,'dorf',1,false]);
  await p.evaluate(()=>bild(215));
  // Hochkant liegt Jackis Erklärung über den Zahlen des Bons: Erst zu Ende tippen, dann ist die Zeile darunter frei.
  for(let k=0;k<6;k++){
    const offen=await p.evaluate(()=>{
      const t=shop.children.list.flatMap(o=>o.list??[]).find(o=>o.name==='jacki-weiter'&&o.text);
      if(!t) return null;
      const m=t.getWorldTransformMatrix(),r=g.canvas.getBoundingClientRect();
      return [r.x+(m.tx+20)*r.width/g.scale.width,r.y+m.ty*r.height/g.scale.height];
    });
    if(!offen) break;
    if(width<height) await p.touchscreen.tap(...offen);
    else await p.mouse.click(...offen);
    await p.evaluate(()=>bild(30));
  }
  await foto('bon');
  const abrechnung=()=>p.evaluate(()=>[sv.taler,sv.stadt,sv.totalEarned,sv.city.kampf.schutz,sv.zahl.tage,sv.day]);
  const vorher=await abrechnung();
  await tap('bon-ziel');
  assert.ok(await p.evaluate(()=>!!shop.children.getByName('vorhaben-zu')?.active));
  await foto('bon-ziel');
  await tap('vorhaben-zu');
  assert.equal(await p.evaluate(()=>!!shop.children.getByName('vorhaben-zu')?.active),false);
  assert.deepEqual(await abrechnung(),vorher);
  await tap('team-oeffnen');
  assert.equal(await p.evaluate(()=>shop.children.getByName('leitung-panel').getData('wahl')),'service');
  await tap('leitung-zurueck');
  const zug=await p.evaluate(()=>{
    sv.mode='bahnhof';sv.plus.wachziel='bahnhof';
    sv.stock={};
    starten();bild(8);
    const karte=(kind,slot)=>l.addOrder({slot,kind,counts:[[l.products[0],1]],pay:30,max:10,patience:10,title:kind,face:'face_0'}).max;
    return [l.betrieb.wahl,l.wachart,l.zugPrognose?.text.text,karte('normal',0),karte('pendler',1),karte('vor',2)];
  });
  console.log(zug);
  assert.deepEqual(zug.slice(0,2),['ausgleich','bahnhof']);
  assert.ok(zug[2]?.length>0);
  assert.ok(Math.abs(zug[3]-10.2)<1e-8 && Math.abs(zug[4]-11.424)<1e-8 && zug[5]===10);
  await foto('fahrplan');
  const lager=await p.evaluate(()=>{
    // Reifung und Kühlung haben mit dem Ausbau jeweils eine eigene Stundengrenze.
    sv.mode='feinkost';sv.plus.wachziel='feinkost';sv.stock={bergkaese:[9]};
    sv.story.moments.push('open-feinkost','kenner','reif');
    starten(l);
    const kaese=l.shelves.find(s=>s.product.id==='bergkaese').items[0];
    const bis=sek=>{while(l.running&&l.timeLeft>90-sek) l.step(.032);};
    bis(9.1);
    const result=[kaese.ripe,kaese.life];
    bis(9.3);
    result.push(kaese.ripe);
    bis(10.2);
    result.push(kaese.ripe,kaese.life);
    bis(10.4);
    return [...result,kaese.life];
  });
  assert.deepEqual(lager,[0,9,1,1,9,8]);
  assert.deepEqual(fehler,[]);
  console.log('Leitung, Schutz und Prognose in '+lang+' · OK');
} finally { await browser.close(); }
