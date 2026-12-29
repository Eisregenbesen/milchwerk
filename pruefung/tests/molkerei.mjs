// URL=http://127.0.0.1:5173/ [BILDER=/tmp/kueche] node tests/molkerei.mjs [land|lang|port] [de|en|es|ru]
// Einkäufe auf der regulären Ladentafel, danach die echte Produktion. Isoliertes Browserprofil.
import {chromium} from 'playwright-core';
import {existsSync, mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {MODE_ORDER, RANGES, MODES, nice} from '../src/config.ts';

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
p.on('console', m => { if (m.type() === 'warning' && /texture|missing/i.test(m.text())) fehler.push(m.text().slice(0,200)); });
const foto = async name => {
  if(ordner) await p.screenshot({path:ordner+'/'+format+'-'+lang+'-'+name+'.png',timeout:90000});
  console.log(name);
};
const tippe=async name=>{
  const xy=await p.evaluate(name=>{
    const z=typeof name==='string'?shop.spots[name]:name;
    if(!z) throw Error('Element fehlt · '+name);
    const r=g.canvas.getBoundingClientRect();
    return [r.x+z.x*r.width/g.scale.width,r.y+z.y*r.height/g.scale.height];
  },name);
  if(width<height) await p.touchscreen.tap(...xy);
  else await p.mouse.click(...xy);
  await p.evaluate(()=>bild(20));
};
// Dieselbe Fingerbewegung wie in der ersten Lektion. Jacki liefert die beiden Ziele.
const cdp=width<height && await p.context().newCDPSession(p);
const finger=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[pt]:[]});
const zieheMilch=async()=>{
  const [a,b]=await p.evaluate(()=>{
    const punkt=l.talkPoint('joghurt'),r=g.canvas.getBoundingClientRect();
    return [punkt.from(),punkt.to].map(q=>({x:r.x+q.x*r.width/g.scale.width,y:r.y+q.y*r.height/g.scale.height}));
  });
  if(cdp)await finger('touchStart',a);
  else {await p.mouse.move(a.x,a.y);await p.mouse.down();}
  for(let i=1;i<=5;i++){
    const x=a.x+(b.x-a.x)*i/5,y=a.y+(b.y-a.y)*i/5;
    if(cdp)await finger('touchMove',{x,y});else await p.mouse.move(x,y);
  }
  await p.evaluate(()=>bild());
  assert.ok(await p.evaluate(()=>l.stockOf(l.stations[0].product).glow.commandBuffer.length>0));
  await foto('vorschau');
  if(cdp)await finger('touchEnd');else await p.mouse.up();
  await p.evaluate(()=>bild(2));
};
try {
  await p.routeWebSocket('**',()=>{});
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/',{timeout:150000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length,null,{timeout:150000});
  const uebernahme = await p.evaluate(lang=>{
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
    sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung','eil','gross','ereignis','kh-uhr','kh-hanne','kh-regen','noergler','schnapper','stamm','pfand','kuehl','mittag','angebot','vor','kontrolle','doppel','wache','endspurt'];
    sv.lern.da=[...sv.story.moments,'joghurt'];
    sv.erfolge=[...window.__schmuck.erfolgeIds];
    sv.funde.waren=window.__funde.ALBUM_WAREN.map(w=>w.id);
    sv.funde.warenSeen=[...sv.funde.waren];
    sv.sammeln.blatt=window.__sammeln.BLAETTER.map(b=>b.id);
    sv.look.peek=sv.look.told=99;
    sv.schoenSeen=sv.heuteSeen=true;
    sv.city.name='Blütental';
    sv.stock={};sv.upgrades={};
    const alt=structuredClone(sv);
    delete alt.geraetekauf;
    alt.level=3;
    alt.shops.dorf={...structuredClone(sv),level:6};
    if(!__sichern.importSlot(2,alt)) throw Error('Altstand konnte nicht übernommen werden');
    const nachher=__sichern.slotSave(2);
    nachher.level=6;
    if(!__sichern.importSlot(3,nachher))throw Error('Zweiter Import fehlgeschlagen');
    const erneut=__sichern.slotSave(3);
    window.g=g;
    window.sv=sv;
    window.shop=g.scene.getScene('Shop');
    window.l=g.scene.getScene('Game');
    g.scene.getScene('Menu').scene.start('Shop',{visit:true});
    bild(40);
    return [nachher.upgrades,nachher.shops.dorf.upgrades,erneut.upgrades,erneut.taler];
  },lang);
  assert.deepEqual(uebernahme,[{m_joghurt:1,m_butter:1},{m_sahne:1,m_kuchen:1,m_quark:1},{m_joghurt:1,m_butter:1},5000]);
  console.log('Altstände in zwei Märkten übernommen, keine Gratisgeräte nach erneutem Laden.');
  const pruefe = await p.evaluate(()=>{
    const pruefen=()=>{
      shop.tafel.sortiment();
      const a=shop.tafel.angebote;
      return [a.molkerei.map(u=>u.offen),a.helfer.find(u=>u.key==='h:molkerei').offen,a.molkerei.some(u=>u.kaufen())];
    };
    sv.level=0;sv.taler=0;
    const vorher=pruefen();
    sv.taler=5000;
    const kaufFachZu=shop.tafel.angebote.molkerei[2].kaufen();
    sv.lern.da=sv.lern.da.filter(id=>id!=='joghurt');
    const ohneLektion=pruefen();
    sv.lern.da.push('joghurt');
    sv.level=6;sv.taler=150;
    shop.tafel.sortiment();
    return [vorher,ohneLektion,kaufFachZu];
  });
  assert.deepEqual(pruefe,[[[true,false,false],false,false],[[],false,false],false]);
  await tippe('tab:molkerei');
  assert.equal(await p.evaluate(()=>shop.tab),'molkerei');
  await foto('kueche');
  await tippe('merken');
  assert.equal(await p.evaluate(()=>sv.extra.wunschLaden.hof),'g:joghurt');
  await p.evaluate(()=>{sv.taler=5000;shop.tafel.auffrischen();bild(4);});
  for(const [i,d] of RANGES.hof.machines.entries()){
    if(i)await tippe('g:'+d.id);
    const vorher=await p.evaluate(()=>sv.taler);
    await tippe('kauf');
    const gekauft=await p.evaluate(id=>{
      const b=__story.bubbles().find(b=>b.scene===shop);
      return [sv.taler,sv.upgrades['m_'+id],shop.coachOn,b?.pages.join(' '),
        shop.tafel.angebote.molkerei.find(a=>a.key==='g:'+id).kaufen(),shop.tafel.angebote.helfer.find(a=>a.key==='h:molkerei').offen];
    },d.id);
    console.log(d.id,gekauft);
    const [taler,level,coach,text,nochmal,frei]=gekauft;
    assert.deepEqual([vorher-taler,level,coach,nochmal,frei],[[300,450,650][i],1,'g:'+d.id,false,true]);
    assert.ok(text.includes(String(d.seconds)));
    await foto('kauf-'+d.id);
    for(let n=0;n<6;n++){
      const m=await p.evaluate(()=>__story.bubbles().find(b=>b.scene===shop)?.center);
      if(!m)break;
      await tippe(m);
    }
    assert.equal(await p.evaluate(()=>shop.coachOn),'');
  }
  assert.equal(await p.evaluate(()=>sv.extra.wunschLaden.hof),undefined);
  const stand=await p.evaluate(()=>JSON.parse(localStorage.getItem('milchwerk-save-v2')).upgrades);
  assert.deepEqual(stand,{m_joghurt:1,m_butter:1,m_kaese:1});
  await p.evaluate(()=>{
    let seed=891;
    Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
    shop.scene.start('Game',{});bild(10);
    for(let i=0;i<7 && l.startOpen;i++){
      const c=l.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
      if(!c)break;
      c.emit('pointerdown',l.input.activePointer);
      bild(3);
    }
    l.orderIn=99;
    l.deliveryIn=99;
    for(let i=0;i<3 && !l.talkNow;i++)l.deliver();
    bild(48);
  });
  const stationen=await p.evaluate(()=>[l.stations.map(s=>s.def.id),l.crate.x-l.stations.at(-1).rect.right,l.talkNow]);
  console.log('Stationen und Abstand',stationen);
  assert.deepEqual(stationen[0],['joghurt','butter','kaese']);
  assert.ok(stationen[1]>=20);
  assert.equal(stationen[2],'joghurt');
  await foto('stationen');
  // Die Übung zieht keine Milch aus einer offenen Bestellung ab.
  assert.equal(await p.evaluate(()=>{
    const vorher=l.orders;
    l.orders=[{needs:l.products.map(product=>({product,n:1}))}];
    const greift=l.talkPoint('joghurt')?.from;
    l.orders=vorher;
    return !!greift;
  }),false);
  await zieheMilch();
  assert.deepEqual(await p.evaluate(()=>[l.stations[0].left>0,l.talkNow]),[true,'']);
  // Zwei gleichzeitig gestartete Geräte nach echtem Wechsel der Browserausrichtung.
  await p.evaluate(()=>{
    l.tickIn=99;
    window.lieferung=(produkt,leben=5)=>{
      l.spawn(produkt,leben,280,420,280,420,0);
      return l.items.at(-1);
    };
    const f=l.stockOf(l.stations[0].product);
    for(const n of [2,8])l.place(lieferung(f.product,n),f,f.items.length,false);
    l.cook(lieferung(l.products.find(p=>p.id==='vollmilch')),l.stations[2]);
    bild(8);
  });
  const drehe=async (width,height)=>{
    await p.setViewportSize({width,height});
    await p.waitForFunction(hoch=>{
      bild(1);
      return (g.scale.width<g.scale.height)===hoch && l.running;
    },height>width,{timeout:30000});
  };
  await drehe(height,width);
  await foto('gedreht');
  await drehe(width,height);
  const frisch=await p.evaluate(()=>{
    const hand=l.stations.map(st=>st.vonHand);
    const vor=l.stats.earned;
    const auto=l.stats.auto;
    bild(186);
    l.combo=4;l.comboLeft=l.comboWindow;
    bild(30);
    const [j,,k]=l.stations;
    return {
      hand, fertig:l.stations.every(st=>st.left<=0&&!st.vonHand), made:l.stats.made, grund:l.stats.earned-vor,
      sortiert:l.stats.sorted-auto, auto:l.stats.auto-auto, kombo:l.combo, xp:l.stats.xp,
      joghurt:l.stockOf(j.product).items.map(it=>[it.life,it.homemade]),
      kaese:l.stockOf(k.product).items.filter(it=>it.homemade).length, lose:l.items.filter(it=>it.homemade).length,
    };
  });
  assert.deepEqual(frisch,{hand:[true,false,true],fertig:true,made:2,grund:2,sortiert:2,auto:0,kombo:4,xp:0,
    joghurt:[[2,false],[5,true],[8,false]],kaese:1,lose:0});
  await foto('kaese');
  const verkauf=await p.evaluate(()=>{
    const p=l.stations[2].product;
    const vor=l.stats.earned;
    // 20 Grundpreis, 6 Trinkgeld, 5 für Ordnung. Nur der Artikelwert wird beim Verkauf verdoppelt.
    const o=l.addOrder({slot:0,kind:'normal',counts:[[p,1]],pay:20,title:'Käse',patience:10,max:10,face:'face_1'});
    l.updateOrders(0);l.tryServe(o);
    return [l.stats.homemadeSold,l.stats.earned-vor-31,Math.round(p.price*l.pay()),l.stockOf(p).items.length];
  });
  assert.deepEqual(verkauf,[1,verkauf[2],verkauf[2],0]);
  console.log('Handarbeit nach Drehung, freie Position, Grundtaler, Kombo und Verkauf OK',verkauf);
  const gehilfe=await p.evaluate(()=>{
    sv.calm=true;
    const milch=l.products.find(p=>p.id==='vollmilch');
    lieferung(milch,1);bild(16);
    const vor=l.stats.earned, auto=l.stats.auto;
    const macht=l.molkereiStep();
    bild(5);
    l.turn();bild(5);
    const hand=l.stations.some(st=>st.vonHand);
    bild(232);
    const lose=l.items.filter(it=>it.homemade).length, direkt=l.stats.earned-vor;
    const raeumtEin=l.molkereiStep();
    return [macht,hand,lose,direkt,raeumtEin,l.stats.auto-auto,l.stats.earned-vor];
  });
  assert.deepEqual(gehilfe,[true,false,1,0,true,1,1]);
  console.log('Gehilfe nach Drehung mit reduzierter Bewegung und getrennter Einräumaktion OK');
  const voll=await p.evaluate(()=>{
    const st=l.stations[1], fach=l.stockOf(st.product);
    const milch=l.products.find(p=>p.id==='vollmilch');
    l.cook(lieferung(milch),st);
    while(fach.items.length<fach.cap)l.place(lieferung(st.product,7),fach,fach.items.length,false);
    bild(12);
    const it=fach.items[0];
    l.input.emit('dragstart',l.input.activePointer,it);
    const vor=l.stats.earned;
    bild(205);
    const hand=l.used(fach)-fach.items.length;
    l.input.emit('dragend',l.input.activePointer,it);
    bild(10);
    return [hand,fach.items.length===fach.cap,l.stats.earned-vor,l.items.filter(it=>it.homemade&&it.product===st.product).length];
  });
  assert.deepEqual(voll,[1,true,0,1]);
  console.log('Die Hand behält ihren Platz. Bei vollem Fach bleibt die Sternware am Gerät.');
  const alle=await p.evaluate(modes=>{
    const vorher=sv.taler;
    l.scene.start('Shop',{visit:true});bild(25);
    const preise=[];
    for(const mode of modes){
      sv.mode=mode;sv.taler=1000000;sv.upgrades={};
      shop.tafel.sortiment();
      const liste=shop.tafel.angebote.molkerei;
      const bezahlt=liste.map(a=>{
        const vor=sv.taler;
        if(!a.kaufen()||a.kaufen())throw Error(mode+'/'+a.key+' Kauf fehlgeschlagen');
        return vor-sv.taler;
      });
      preise.push(bezahlt);
    }
    return [preise,[...__i18n.missing],vorher];
  },MODE_ORDER);
  assert.deepEqual(alle[0],MODE_ORDER.map(m=>[300,450,650].map(n=>nice(n*MODES[m].cost))));
  assert.deepEqual(alle[1],[]);
  // Die Anschaffungen jeder Filiale in der jeweiligen echten Schicht prüfen.
  const maerkte=await p.evaluate(ranges=>{
    window.startKueche=()=>{
      if(g.scene.isActive('Shop'))shop.scene.start('Game',{});else l.scene.restart({});
      bild(6);
      for(let i=0;i<7 && l.startOpen;i++){
        const c=l.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
        if(!c)break;
        c.emit('pointerdown',l.input.activePointer);
        bild(3);
      }
      if(!l.running)throw Error('Schicht nicht gestartet, '+l.m.id+' / '+l.talkNow);
      // Keine zweite Lieferung und keine Fremdbestellung während der Prüfung.
      l.tickIn=l.orderIn=l.deliveryIn=99;
      l.tripleNext=true;
    };
    window.produziere=(input,drehen=false)=>{
      const milch=l.products.find(p=>p.id===input);
      const vor=l.stats.earned;
      for(const st of l.stations)l.cook(lieferung(milch),st);
      bild(10);
      if(drehen){l.turn();bild(6);}
      bild(224);
      const fertig=l.stations.filter(st=>l.stockOf(st.product).items.some(it=>it.homemade&&!it.sour));
      if(l.stats.earned-vor!==fertig.length||l.stats.auto!==0||l.stats.made!==fertig.length)throw Error(l.m.id+' Abrechnung');
      return fertig.map(st=>st.def.id);
    };
    const lauf=[];
    for(const [id,r] of Object.entries(ranges)){
      sv.mode=id;sv.stock={};
      sv.upgrades=Object.fromEntries(r.machines.map(d=>['m_'+d.id,1]));
      startKueche();
      lauf.push([id,produziere(r.input[0])]);
    }
    return lauf;
  },RANGES);
  assert.deepEqual(maerkte,Object.entries(RANGES).map(([id,r])=>[id,r.machines.map(d=>d.id)]));
  console.log('Alle 21 Geräte liefern in ihr Fach.');
  const sonder=await p.evaluate(()=>{
    const {sondertag,tages}=window.__meister;
    sv.mode='hof';sv.upgrades={m_butter:1,s_milch:1};sv.stock={};
    const ergebnis=[];
    for(const id of ['hand','ordnung','frisch']){
      sondertag.startPruefung(id);
      startKueche();
      ergebnis.push([l.exam,produziere('vollmilch',true),l.sorters.length]);
      sondertag.endSondertag();
    }
    const original=JSON.stringify([sv.mode,sv.taler,sv.upgrades,sv.xp]);
    const tage=Array.from({length:28},(_,i)=>tages.tagesPlan('2026-02-'+String(i+1).padStart(2,'0')));
    for(const n of [0,2]){
      const plan=tage.find(t=>t.sorters.length===n);
      sondertag.startTages(plan);
      startKueche();
      const anzahl=l.stations.length;
      const ausgabe=produziere('vollmilch',true);
      if(!l.chalDate||!anzahl||ausgabe.length!==anzahl||l.sorters.length!==n)throw Error('Challenge '+plan.date);
      sondertag.endSondertag();
      if(JSON.stringify([sv.mode,sv.taler,sv.upgrades,sv.xp])!==original)throw Error('Rückwirkung auf regulären Stand');
      ergebnis.push([plan.date,ausgabe,n]);
    }
    return [ergebnis,[...__i18n.missing]];
  });
  assert.deepEqual(sonder[0].slice(0,3),[['hand',['butter'],0],['ordnung',['butter'],1],['frisch',['butter'],1]]);
  assert.deepEqual(sonder[1],[]);
  console.log('Prüfungen und Tages-Challenges nach Drehung OK',sonder[0]);
  assert.deepEqual(fehler,[]);
  console.log('OK · sieben Märkte, 21 Gerätekäufe, Übernahme, Ausbautafel, Jacki, Herstellung und Pfandabstand');
} finally { await browser.close(); }
