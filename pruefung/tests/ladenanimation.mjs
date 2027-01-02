// Einzelverkauf und drei Sortierer, deterministische Schrittuhr in Chromium.
// [URL=…] [BILDER=...] node tests/ladenanimation.mjs [land|port|lang]   (ohne URL die gebaute dist-single)
// Jede verletzte Prüfung und jeder Fehler der Seite beendet den Lauf mit Fehlercode.
import assert from 'node:assert/strict';
import {existsSync, mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';

const [format = 'land'] = process.argv.slice(2);
const alt = !!process.env.ALT;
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
  if(ordner) await p.screenshot({path:ordner+'/'+format+'-'+name+'.png',timeout:90000});
  console.log(name);
};
try {
  await p.routeWebSocket('**',()=>{});
  await p.goto(process.env.URL || new URL('../dist-single/index.html', import.meta.url).href,{timeout:150000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length,null,{timeout:150000});
  await p.evaluate(()=>{
    const sv=window.__save(),g=window.__game;
    g.loop.sleep();
    let t=performance.now(), now=Date.now();
    Date.now=()=>now;
    window.bild=(n=1)=>{
      for(let i=1;i<n;i++){now+=32;g.headlessStep(t+=32,32);}
      now+=32;g.step(t+=32,32);
    };
    Object.assign(sv,{lang:'de',started:true, day:19,stars:20,level:6,xp:2000,taler:5000,stadt:8000,news:15,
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
    sv.upgrades={m_joghurt:1,m_kaese:1,m_butter:1,h_leitung:1,s_milch:1,s_drinks:1,s_kuehl:1};
    sv.mode='hof';sv.city.goals[0]=true;
    window.g=g;
    window.sv=sv;
    window.l=g.scene.getScene('Game');
    let seed=891;
    window.zufall=0;
    Math.random=()=>{window.zufall++;return (seed=seed*16807%2147483647)/2147483647;};
    window.runde=(still)=>{
      sv.calm=still;
      sv.stock={vollmilch:[9,9,9,9]};
      const src=g.scene.isActive('Menu') ? g.scene.getScene('Menu') : l;
      src.scene.start('Game',{});bild(35);
      for(let i=0;i<7;i++){
        const c=l.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
        if(!c)break;
        c.emit('pointerdown',l.input.activePointer);
        bild(3);
      }
      if(!l.running) throw Error('Schicht nicht gestartet');
      l.orderIn=99;l.deliveryIn=99;
      l.sorters.forEach(so=>so.wait=99);
      const fach=l.shelves.find(s=>s.product.id==='vollmilch');
      for(const slot of [0,1,2]) l.addOrder({slot,kind:'normal',counts:[[fach.product,1]],pay:68,max:45,patience:45,title:'Lieferung',face:'face_0'});
      for(const [i,so] of l.sorters.entries()){
        const p=l.products.find(p=>p.group===so.group && p!==fach.product);
        const x=110+135*i,y=g.scale.width>g.scale.height?430:1060;
        l.spawn(p,7,x,y,x,y,0);
      }
      bild(25);
      const obj=l.items[0];
      const vor=[obj.x,obj.y,obj.scaleX,obj.scaleY,obj.angle,obj.input.hitArea.width,obj.input.hitArea.height];
      const ruhend=[obj.img.scaleX,obj.img.scaleY,obj.img.angle,obj.img.y];
      obj.squash(true);bild(4);
      const griff=[obj.img.scaleX,obj.img.scaleY,obj.img.angle,obj.img.y];
      const nach=[obj.x,obj.y,obj.scaleX,obj.scaleY,obj.angle,obj.input.hitArea.width,obj.input.hitArea.height];
      bild(12);
      const ruhe=[obj.img.scaleX,obj.img.scaleY,obj.img.angle,obj.img.y];
      const arbeit=l.sorters.map(so=>l.sorterStep(so));
      bild(21);
      const ersatz=l.orders[1],vorher=sv.taler;
      window.anfang={...window.__belohnung};
      window.ziehung=window.zufall;
      l.tryServe(ersatz);
      const n=window.__belohnung.stueck-anfang.stueck;
      return {vor,nach,griff,ruhend,ruhe,arbeit,n,vorher,jetzt:sv.taler,verkauft:l.stats.served,ziel:l.kasse.goal,richtung:l.kasse.shown,ziehung:window.zufall-ziehung};
    };
    window.probe=()=>{
      const v=l.children.getByName('verkauf');
      return {flug:l.imFlug,bilder:l.children.list.filter(o=>o.name==='flug').length,alpha:v?.alpha,y:v?.y,kasse:l.kasse.shown,
        skala:l.coin.scaleX,gelandet:window.__belohnung.gelandet-anfang.gelandet,zufall:window.zufall-ziehung};
    };
  });
  for (const still of [false,true]) {
    const mod=still?'ruhig':'normal';
    const a=await p.evaluate(still=>runde(still),still);
    console.log(mod,JSON.stringify(a));
    assert.deepEqual(a.arbeit,[true,true,true]);
    assert.deepEqual(a.vor,a.nach);
    assert.deepEqual(a.ruhend,a.ruhe);
    if(!alt) assert.equal(JSON.stringify(a.griff)===JSON.stringify(a.ruhend),still);
    assert.equal(a.verkauft,1);
    assert.equal(a.ziel,a.jetzt);
    assert.ok(a.jetzt>a.vorher);
    assert.equal(a.richtung,still?a.jetzt:a.vorher);
    if(still) assert.equal(a.n,1);
    const start=await p.evaluate(()=>{bild(6);return probe()});
    await foto(mod+'-192');
    const mitte=await p.evaluate(()=>{bild(7);return probe()});
    await foto(mod+'-416');
    const ende=await p.evaluate(()=>{bild(55);return probe()});
    console.log(mod,JSON.stringify({start,mitte,ende}));
    assert.equal(start.gelandet,0);
    assert.equal(mitte.gelandet,0);
    if(!alt){
      assert.ok(mitte.alpha>.75);
      if(still) assert.equal(start.y,mitte.y);
    }
    assert.equal(ende.kasse,a.jetzt);
    assert.equal(ende.gelandet,a.n);
    assert.equal(ende.bilder,0);
    assert.equal(ende.flug,0);
    assert.equal(ende.alpha,undefined);
    const last=await p.evaluate(()=>{
      const kasse=sv.taler;
      const flug=window.__belohnung.stueck;
      const land=window.__belohnung.gelandet;
      const zufall=window.zufall;
      let max=0;
      for(let r=0;r<5;r++){
        for(let i=0;i<12;i++)l.earn(60,{x:130+i*29,y:520});
        max=Math.max(max,l.imFlug);
        bild(65);
      }
      return {max,ertrag:sv.taler-kasse,saldo:l.kasse.shown-sv.taler,rest:l.imFlug,bilder:l.children.list.filter(o=>o.name==='flug').length,
        flug:window.__belohnung.stueck-flug,land:window.__belohnung.gelandet-land,zufall:window.zufall-zufall};
    });
    console.log('Last',mod,JSON.stringify(last));
    assert.ok(last.max<=50);
    assert.equal(last.ertrag,3600);
    assert.equal(last.flug,last.land);
    assert.equal(last.rest+last.bilder,0);
    assert.equal(last.saldo,0);
  }
  if(!alt){
    // Dieselbe laufende Szene, auch wenn die Bildrate einbricht. Die simulierten
    // Messfenster ändern nur Details. Die Web-Audio-Knoten stammen aus dem Spiel.
    const reihe=await p.evaluate(()=>{
      runde(false);
      const k=__takt.kulisse,stufen=[];
      const messung=(fps,n)=>{
        const stand=[sv.taler,l.timeLeft,l.items.length,l.sorters.length];
        for(let i=0;i<n;i++)k.sekunde({fps,ort:'Game',laengstes:40});
        l.updateScenery(0);
        const wetter=l.schaufenster?.wetter;
        wetter?.update(0,.35);
        const danach=[sv.taler,l.timeLeft,l.items.length,l.sorters.length];
        if(JSON.stringify(stand)!==JSON.stringify(danach))throw Error('Grafikregler verändert die Schicht');
        stufen.push([k.stufe('Game'),l.fxPuff.visible,l.fxSteam.visible]);
      };
      // Der Regler wartet im Laden fünf schlechte Sekunden ab (seit 0.99.45) und lässt nach
      // jedem Umschalten zwei aus. Eine Messung weniger ändert noch nichts.
      messung(60,24);messung(35,4);messung(35,1);messung(36,6);messung(36,1);messung(60,9);messung(60,11);
      const alt=AudioContext.prototype.createOscillator;
      const klang=[];
      AudioContext.prototype.createOscillator=function(){
        const o=alt.call(this);
        klang.push(o);
        return o;
      };
      try {
        const s=l.shelves.find(s=>s.product.id==='vollmilch');
        const ablegen=(leben,platz,ton,hand)=>{
          sv.sound=ton;
          l.spawn(s.product,leben,160,480,160,480,0);
          const it=l.items.at(-1);
          klang.length=0;
          l.place(it,s,platz,hand);
          return klang.map(o=>o.type);
        };
        return {stufen,sortierer:l.sorters.length,maschinen:l.stations.length,
          korrekt:ablegen(4,0,.8,true),falsch:ablegen(3,s.items.length,.8,true),
          stumm:ablegen(2,0,0,true),auto:ablegen(2,0,.8,false)};
      } finally { AudioContext.prototype.createOscillator=alt; }
    });
    console.log('Effekte und Ton',JSON.stringify(reihe));
    const voll=[0,true,true],halb=[1,false,true],karg=[2,false,false];
    assert.deepEqual(reihe.stufen,[voll,voll,halb,halb,karg,karg,voll]);
    assert.equal(reihe.sortierer,3);
    assert.equal(reihe.maschinen,3);
    // Seit 0.99.55 wieder der alte helle Ton, auch unordentlich (dann die tiefste Stufe). Die Tonhöhen prüft einraeumen.mjs.
    assert.deepEqual(reihe.korrekt,['triangle']);
    assert.deepEqual(reihe.falsch,['triangle']);
    assert.deepEqual(reihe.stumm,[]);
    assert.deepEqual(reihe.auto,[]);
    const zeiten=await p.evaluate(()=>{
      if(l.speed!==1)throw Error('Unerwartetes Starttempo');
      const aufrufe={step:0,updateScenery:0,drawHud:0,geduld:0};
      for(const name of Object.keys(aufrufe)){
        const original=l[name];
        l[name]=function(...args){aufrufe[name]++;return original.apply(this,args);};
      }
      if(!l.orders.some(Boolean))l.addOrder({slot:0,kind:'normal',counts:[[l.products[0],1]],pay:68,max:45,patience:45,title:'Lieferung',face:'face_0'});
      const o=l.orders.find(Boolean);
      const pruefe=()=>{
        for(const name of Object.keys(aufrufe))aufrufe[name]=0;
        const t=l.timeLeft,rest=o.patience;
        // Neue Gäste können auch erst im zehnten Bild ankommen.
        let zettelbilder=0;
        for(let i=0;i<10;i++){
          bild();
          zettelbilder+=l.orders.filter(Boolean).length;
        }
        return {...aufrufe,tempo:l.speed,zeit:Math.round((t-l.timeLeft)*1000),wartezeit:Math.round((rest-o.patience)*1000),
          zettelbilder};
      };
      const normal=pruefe();
      l.toggleSpeed();
      return [normal,pruefe()];
    });
    console.log('Vorspulen',JSON.stringify(zeiten));
    for (const [i,z] of zeiten.entries()){
      const speed=i===0?1:3;
      assert.deepEqual([z.tempo,z.step,z.zeit,z.wartezeit],[speed,10*speed,320*speed,320*speed]);
      assert.deepEqual([z.updateScenery,z.drawHud,z.geduld],[10,10,z.zettelbilder]);
    }
  }
  assert.deepEqual(fehler,[]);
  console.log('OK · Drei Sortierer, Verkauf, Eingabefläche, reduzierte Bewegung und 120 Buchungen');
}finally{
  await browser.close();
}
