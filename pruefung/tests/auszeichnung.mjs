// Erster gemischter Zettel im Hof, fehlerfreie Schicht, echter Ausbau und Viertelabschluss.
// URL=http://127.0.0.1:5173/ [BILDER=...] [RUHIG=1] [NACHHOLEN=1] node tests/auszeichnung.mjs [land|lang|port] [de|en|es|ru]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [format = 'land', lang = 'de'] = process.argv.slice(2);
const [width, height] = {land:[1280,720],port:[720,1280],lang:[390,812]}[format];
const alt = !!process.env.ALT, ruhig = !!process.env.RUHIG;
const nachholen = !!process.env.NACHHOLEN;
const ordner = process.env.BILDER;
if (ordner) mkdirSync(ordner,{recursive:true});
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const p = await browser.newPage({ viewport: {width,height}, hasTouch: width < height });
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
const foto = async name => {
  if(ordner) await p.screenshot({path:ordner+'/'+format+'-'+lang+'-'+name+'.png',timeout:90000});
  console.log(name);
};
try {
  await p.routeWebSocket('**',()=>{});
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/',{timeout:150000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length,null,{timeout:150000});
  await p.evaluate(({lang,ruhig,nachholen})=>{
    const sv=window.__save(),g=window.__game;
    g.loop.sleep();
    let t=performance.now(), now=Date.now();
    Date.now=()=>now;
    window.bild=(n=1)=>{
      for(let i=1;i<n;i++){now+=32;g.headlessStep(t+=32,32);}
      now+=32;g.step(t+=32,32);
    };
    Object.assign(sv,{lang,started:true, day:1,stars:0,level:0,xp:0,taler:800,stadt:8000,news:1,
      know:1,seen:1,newSorts:[],wishSeen:true, tutDone:true, sound:0,music:0,hubSeen:true,umgebung:0,
      calm:ruhig,marktOpen:false,eventDay:1,eventId:'',mode:'hof',upgrades:{}});
    sv.story.prolog='gesehen'; sv.story.handover=99;
    sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung'];
    sv.lern.da=[...sv.story.moments];
    sv.erfolge=[...window.__schmuck.erfolgeIds];
    sv.funde.waren=window.__funde.ALBUM_WAREN.map(w=>w.id);
    sv.funde.warenSeen=[...sv.funde.waren];
    sv.sammeln.blatt=window.__sammeln.BLAETTER.map(b=>b.id);
    sv.look.peek=sv.look.told=99;
    sv.schoenSeen=sv.heuteSeen=true;
    sv.city.name='Blütental';
    window.g=g;window.sv=sv;
    window.l=g.scene.getScene('Game');
    window.shop=g.scene.getScene('Shop');
    window.stadt=g.scene.getScene('Map');
    let seed=891;
    Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
    window.laden=()=>{
      g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor').scene.start('Game',{});bild(25);
      for(let i=0;i<8&&!l.running;i++){
        if(l.talkNow)l.endTalk();
        const c=l.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
        if(c)c.emit('pointerdown',l.input.activePointer);
        bild(2);
      }
      if(!l.running) throw Error('Schicht nicht gestartet');
      l.orderIn=l.deliveryIn=99;
    };
    laden();
    if(nachholen){
      // Ein ganzer Tag ohne gemischten Wunsch. Die Hilfe muss am Folgetag noch offen sein.
      l.endDay();bild(200);
      if(sv.day!==2||sv.story.moments.includes('mischbestellung'))throw Error('Zu früh als gelernt markiert');
      laden();
    }
    const [a,b,c]=l.products;
    const title={de:'Bestellung', en:'Order', es:'Pedido', ru:'Заказ'}[lang];
    window.misch=(slot=0)=>l.addOrder({slot,kind:'normal',counts:[[a,1],[b,1]],pay:38,max:45,patience:45,title,face:'face_0'});
    misch();
    for(const [i,ware] of [a,b,c,a].entries()){
      const x=g.scale.width>g.scale.height?110+118*i:125+149*i,y=(g.scale.width>g.scale.height?365:1040)+(i%2)*82;
      l.spawn(ware,i===0?4:8,x,y,x,y,0);
    }
    window.hinweis=()=>{
      const t=l.lernTipp;
      if(!t)return null;
      const pos=t.zettel?.getBounds();
      return {id:t.ware?.product.id, nr:l.items.indexOf(t.ware),leben:t.ware?.life,
        an:!!t.licht?.visible && !!t.fach?.visible, platz:t.frei, sichtbar:pos && pos.left>0&&pos.right<g.scale.width,
        animation:t.licht && l.tweens.isTweening(t.licht)};
    };
    bild(56);
  },{lang,ruhig,nachholen});
  const erster=await p.evaluate(()=>hinweis());
  console.log(erster);
  if(!alt) assert.ok(erster?.an && erster.nr===0 && erster.leben===4 && erster.sichtbar && erster.animation===!ruhig);
  await foto('mischung');
  {
    const wechsel=await p.evaluate(()=>{
      misch(1);misch(2);bild(10);
      const voll=hinweis();
      l.tryServe(l.orders[0]);bild(3);
      const manuell=!!l.zeig&&!hinweis();
      l.zeigWeg();l.closeOrder(l.orders[1],50);l.closeOrder(l.orders[2],50);bild(24);
      return [voll?.platz,!!voll?.an,!!voll?.sichtbar,manuell,!!hinweis()?.sichtbar];
    });
    if (!alt) assert.deepEqual(wechsel,[-1,true,false,true,true]);
  }
  const zweiter=await p.evaluate(()=>{
    l.turn();bild(25);
    const nachDrehung=hinweis();
    const it=l.items[0];
    l.place(it,l.stockOf(it.product),0,true);bild(22);
    return [nachDrehung,hinweis()];
  });
  if(!alt) assert.ok(zweiter[0]?.id===erster.id && zweiter[1]?.an && zweiter[1]?.id!==erster.id);
  await foto('zweite-ware');
  const bereit=await p.evaluate(()=>{
    const it=l.items[0];
    l.place(it,l.stockOf(it.product),0,true);bild(20);
    return [hinweis(),l.orders[0]?.ready];
  });
  assert.equal(bereit[1],true);
  if(!alt)assert.ok(bereit[0]?.sichtbar&&!bereit[0]?.an);
  await foto('bestellung-fertig');
  const bon=await p.evaluate(()=>{
    l.tryServe(l.orders[0]);bild(35);
    const danach=hinweis();
    misch();bild(10);
    const naechste=hinweis();
    l.endDay();bild(24);
    return {danach,naechste,gold:!!l.children.getByName('goldband'),tag:sv.day,verdient:l.stats.earned};
  });
  console.log(bon);
  assert.ok(!bon.danach&&!bon.naechste&&bon.tag===(nachholen?3:2)&&bon.verdient>0);
  assert.equal(bon.gold,!alt);
  await foto('schicht');
  const kauf=await p.evaluate(()=>{
    bild(200);
    const a=shop.tafel.angebote.laden.find(a=>a.key==='u:kombo');
    const vorher=sv.taler;
    const k=shop.spots.kauf;
    const b=shop.children.list.find(o=>o.input && o.x===k.x && o.y===k.y);
    if(shop.wahl!==a.key||!b) throw Error('Erster Ausbau fehlt '+shop.wahl);
    b.emit('pointerdown',shop.input.activePointer);bild(25);
    const aus=shop.children.getByName('ausbauband');
    return [vorher-sv.taler,a.preis,sv.upgrades.kombo,!!aus,!!aus?.input,!!shop.children.list.find(o=>o.text?.startsWith('Perfekte'))];
  });
  console.log(kauf);
  assert.deepEqual(kauf,[kauf[1],kauf[1],1,!alt,false,!alt&&lang==='de']);
  await foto('ausbau');
  const schicht2=await p.evaluate(()=>{
    bild(80);
    if(shop.children.getByName('ausbauband'))throw Error('Auszeichnung hängt fest');
    laden();
    if(l.lernPlatz!==undefined && l.lernPlatz!==-2) throw Error('Tipp ist bereits gelernt');
    Object.assign(l.stats,{served:14,wrong:1,soured:0});
    l.endDay();bild(25);
    return [l.stats.stars,!!l.children.getByName('goldband'),sv.story.moments.filter(id=>id==='mischbestellung').length];
  });
  assert.deepEqual(schicht2,[3,false,alt?0:1]);
  await p.evaluate(()=>{
    bild(200);
    Object.assign(sv,{stars:40,miles:['hof-sterne'],marktOpen:true});
    sv.city.goals=[true,true,true,false,false,false,false];sv.city.feste=[2];
    shop.scene.start('Map',{quiet:true});bild(5);
  });
  await p.waitForFunction(()=>{
    bild(8);
    return !!stadt.festGo && stadt.boden?.aufgebaut && stadt.bilder?.aufgebaut;
  },null,{polling:120,timeout:140000});
  const fest=await p.evaluate(()=>{
    bild(50);
    const kette=stadt.festBox.find(o=>o.type==='Container')?.getByName('viertelkette');
    return [!!kette,kette?.getByName('neues-viertel')?.x,sv.city.feste];
  });
  console.log(fest);
  assert.equal(fest[0],!alt);
  if(!alt)assert.deepEqual(fest.slice(1),[-82,[2]]);
  await foto('viertel');
  const zu=await p.evaluate(()=>{
    const zelt=stadt.festBox.find(o=>o.type==='Container')?.list.find(o=>o.type==='Image');
    const wippt=!!zelt&&stadt.tweens.isTweening(zelt);
    stadt.endFest();bild(6);
    return [!!stadt.festBox,sv.city.feste,wippt,!!zelt&&stadt.tweens.isTweening(zelt)];
  });
  if(alt)assert.deepEqual(zu.slice(0,2),[false,[]]);
  else assert.deepEqual(zu,[false,[],!ruhig,false]);
  // Ein bestehendes Profil ohne den neuen Eintrag sowie ein abgeschlossener Hof bleiben unbehelligt.
  if(!alt) assert.deepEqual(await p.evaluate(()=>{
    sv.story.moments=sv.story.moments.filter(id=>id!=='mischbestellung');
    Object.assign(sv,{day:1,stars:0,miles:[],marktOpen:false,mode:'hof'});
    sv.lern.alt=true;
    laden();misch();bild(6);
    const alt=l.lernPlatz;
    sv.lern.alt=false;sv.miles=['hof-sterne'];sv.stars=20;
    laden();misch();bild(6);
    return [alt,l.lernPlatz];
  }),[-2,-2]);
  assert.deepEqual(fehler,[]);
  console.log('OK · Erster gemischter Zettel, Schicht, Ausbau und Viertel',format,lang,ruhig);
} finally { await browser.close(); }
