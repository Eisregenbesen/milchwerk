// URL=http://127.0.0.1:5173/ [BILDER=/tmp/bon] [WEBGL=1] node tests/bonbild.mjs [land|port|handy] [de|en|es|ru]
// Echter Laden mit kontrolliertem Bestand und drei gleichzeitig ausgehängten Bestellungen.
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const [format='land',sprache='de']=process.argv.slice(2);
const [width,height]={land:[1280,720],port:[720,1280],handy:[360,780]}[format];
const dir=process.env.BILDER;
if(dir)mkdirSync(dir,{recursive:true});
const b=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),
  args:[process.env.WEBGL?'--enable-unsafe-swiftshader':'--disable-webgl'],
});
const p=await b.newPage({viewport:{width,height},deviceScaleFactor:format==='handy'?2:1,hasTouch:format!=='land'});
const fehler=[];
p.on('pageerror',e=>{fehler.push(e.message);console.error(e.message);});
const bild=async(name,ganz=false)=>{
  if(!dir)return;
  const clip=ganz?undefined:await p.evaluate(()=>{
    const r=g.canvas.getBoundingClientRect(), k=r.width/g.scale.width;
    const o=s.orders[0],h=o.box.height;
    return {x:r.x+k*(o.box.x-120),y:r.y+k*(o.box.y-h/2-9),width:700*k,height:(h+20)*k};
  });
  await p.screenshot({path:dir+'/'+format+'-'+sprache+'-'+name+'.png',clip,timeout:90000});
};
try {
  await p.routeWebSocket('**',()=>{});
  const url=new URL(process.env.URL||'http://127.0.0.1:5173/');
  if(process.env.WEBGL)url.searchParams.set('grafik','webgl');
  await p.goto(url.href,{timeout:150000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.getElementById('start')?.getClientRects().length,null,{timeout:150000});
  const renderer=await p.evaluate(()=>__game.renderer.type);
  console.log('Grafik',renderer===2?'WebGL':'Canvas');
  assert.equal(renderer,process.env.WEBGL?2:1);
  await p.evaluate(([lang,bigText])=>{
    window.g=__game;
    window.s=g.scene.getScene('Game');
    g.loop.sleep();
    let t=performance.now(),now=Date.now();
    Date.now=()=>now;
    window.schritt=(n=1)=>{
      for(let i=1;i<n;i++){now+=32;g.headlessStep(t+=32,32);}
      now+=32;g.step(t+=32,32);
    };
    const sv=__save();
    Object.assign(sv,{lang,bigText,started:true,day:19,stars:20,level:6,xp:2000,taler:2150,stadt:8000,news:15,know:15,
      seen:15,newSorts:[],wishSeen:true,tutDone:true,sound:0,music:0,hubSeen:true,umgebung:0,miles:['hof-sterne'],
      calm:false,marktOpen:false,eventDay:19,eventId:'',friends:{erna:3},stock:{},upgrades:{}});
    sv.story.prolog='gesehen';sv.story.handover=99;
    sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung','eil','gross','ereignis','kh-uhr','kh-hanne','kh-regen','noergler','schnapper','stamm','pfand','kuehl','mittag','angebot','vor','kontrolle','doppel','wache','endspurt','mischbestellung','joghurt'];
    sv.lern.da=sv.story.moments.slice();
    sv.erfolge=[...__schmuck.erfolgeIds];sv.look.peek=sv.look.told=99;
    sv.schoenSeen=sv.heuteSeen=true;sv.city.name='Blütental';
    g.scene.getScene('Menu').scene.start('Game',{});schritt(8);
    for(let i=0;i<7&&s.startOpen;i++){
      const c=s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
      if(!c)break;
      c.emit('pointerdown',s.input.activePointer);schritt(3);
    }
    if(!s.running)throw Error('Schicht läuft nicht');
    s.orderIn=s.visitAt=s.deliveryIn=s.inspectAt=s.tickIn=999;
    s.offer=null;s.tripleNext=true;
    s.deliver();schritt(45);
    window.regal=(i,leben,bio=false)=>{
      const p=s.products[i],f=s.stockOf(p);
      f.items.forEach(it=>it.destroy());f.items=[];
      for(const n of leben){
        s.spawn(p,n,300,300,300,300,0,false,bio);
        const it=s.items.pop();s.tweens.killTweensOf(it);
        it.st='shelf';it.shelf=f;it.shade.setVisible(false);f.items.push(it);
      }
      s.relayout(f);
    };
    regal(0,[3,7]);regal(1,[6]);regal(3,[4,6,9]);schritt(8);
    const titel={
      de:['Bestellung','EILIG! ×2','Großkunde','Schnäppchen: nur rot','Feinschmecker ×2','Erna: ordentlich','Nur Bio ×2'],
      en:['Order','RUSH! ×2','Bulk buyer','Bargain: red only','Gourmet ×2','Erna: tidy','Organic only ×2'],
      es:['Pedido','¡URGENTE! ×2','Mayorista','Oferta: solo rojo','Gourmet ×2','Erna: en orden','Solo ecológico ×2'],
      ru:['Заказ','СРОЧНО! ×2','Оптовик','Только красные','Гурман ×2','Эрна: по порядку','Только био ×2'],
    }[lang];
    let seed=8147;
    window.zahl=0;window.kosten=[];
    Math.random=()=>{zahl++;return (seed=seed*16807%2147483647)/2147483647;};
    window.leer=()=>{
      for(const o of s.orders)if(o)s.closeOrder(o,0);
      schritt(15);
    };
    window.bon=(slot,kind,posten,titelNr,pay,rest,mehr={})=>{
      const vorher=zahl;
      const o=s.addOrder({slot,kind,counts:posten.map(([i,n])=>[s.products[i],n]),pay,max:60,patience:60*rest,
        title:titel[titelNr],face:'face_'+[3,8,2][slot],...mehr});
      kosten.push(zahl-vorher);
      return o;
    };
    bon(0,'normal',[[0,3],[1,1]],0,32,.75);
    bon(1,'eil',[[2,1]],1,70,.23);
    bon(2,'normal',[[0,1],[1,1],[3,2]],0,114,.52);
    schritt(18);
  },[sprache,format==='handy'||sprache==='ru']);
  const name=await p.evaluate(()=>{
    const fach=s.stockOf(s.orders[1].needs[0].product);
    const bild=s.orders[1].box.list.find(e=>e.type==='Image' && e.texture===fach.aufdruck.texture);
    const f=bild.frame;
    return {uv:[f.u0,f.v0,f.u1,f.v1],breite:bild.width*bild.scaleX,hoehe:bild.height*bild.scaleY};
  });
  console.log('Artikelname',name);
  if(process.env.WEBGL)assert.deepEqual(name.uv,[0,0,1,1],'Einzelbon muss die ganze Textur zeigen');
  assert.ok(name.breite>24 && name.breite<=138.01 && name.hoehe>10);
  await bild('laden',true);await bild('normal');
  const start=await p.evaluate(()=>{
    const posten=s.orders.map(o=>o.needs.map(n=>n.text.text));
    let uploads=0;
    for(const o of s.orders)for(const n of o.needs){
      const update=n.text.updateText;
      n.text.updateText=function(){uploads++;return update.apply(this,arguments);};
    }
    for(let i=0;i<120;i++)s.updateOrders(1/60);
    return {posten,uploads,bereit:s.orders.map(o=>o.ready),zahl};
  });
  console.log('Start',start);
  assert.deepEqual(start.posten,[['2/3','1✓'],['×1'],['1✓','1✓','2✓']]);
  assert.deepEqual(start.bereit,[false,false,true]);
  assert.equal(start.uploads,0);
  await p.evaluate(()=>{
    leer();
    s.offer=s.products[1];
    bon(0,'gross',[[0,3],[1,2],[2,1],[3,3]],2,132,.83);
    bon(1,'gross',Array.from({length:6},(_,i)=>[i,i%3+1]),2,1274,.46);
    bon(2,'gross',Array.from({length:8},(_,i)=>[i,2]),2,19872,.21);
    schritt(16);
  });
  await bild('gross');
  await p.evaluate(()=>{
    leer();
    regal(0,[6,2]);regal(2,[8],true);
    bon(0,'wunsch',[[0,2]],5,101,.66,{who:'erna',wish:'ordnung'});
    bon(1,'schnapper',[[3,2]],3,25,.58);
    bon(2,'bio',[[2,1],[1,2],[5,1]],6,280,.73);
    schritt(15);
  });
  await bild('wunsch');
  const ende=await p.evaluate(()=>({zahl,kosten,texte:s.orders.map(o=>o.needs.map(n=>n.text.text))}));
  console.log('Ende',ende);
  assert.ok(ende.texte[0][0].includes('◀▶'));
  // Referenzmessung vor dem Umbau. Phaser verbraucht für jede Text-UUID 31 Zufallszahlen. Ab vier Sorten ist das Aktionszeichen
  // seit 0.99.54 ein gemalter Punkt statt einer Schrift, deshalb bei den drei großen Bons 31 weniger.
  assert.deepEqual(ende.kosten,[128,97,159,190,252,314,159,97,190]);
  const grenzen=await p.evaluate(()=>{
    const fehler=[];
    let geprueft=0;
    for(let n=1;n<=8;n++){
      leer();
      const posten=Array.from({length:n},(_,i)=>[i,3]);
      const o=bon(0,'gross',posten,2,12345,.66);
      schritt(15);
      for(const bestand of [[],[5,7],[4,6,9]]){
        for(const [i] of posten)regal(i,bestand);
        s.updateOrders(0);
        o.pulse?.pause();o.box.setScale(1).setAngle(0);
        const links=o.box.x-o.box.width/2,rechts=links+o.box.width;
        const bilder=o.needs.map(e=>o.box.list.find(v=>v.texture?.key==='item_'+e.product.id).getBounds());
        if(o.ready!==(bestand.length===3))fehler.push([n,'Erledigt',bestand.length]);
        for(const [i,e] of o.needs.entries()){
          const t=e.text.getBounds(), bild=bilder[i];
          if(Math.abs(bild.width/bild.height-.8)>.001)fehler.push([n,i,'Seitenverhältnis']);
          if(bild.bottom>o.box.y+o.box.height/2-20)fehler.push([n,i,'Wartezeit verdeckt']);
          if(bilder.some((q,j)=>i!==j && bild.right>q.left+.1 && bild.left<q.right-.1 && bild.top<q.bottom-.1 && bild.bottom>q.top+.1))fehler.push([n,i,'Bildüberlappung']);
          if(t.right>rechts-3||bilder[i].left<links+3||t.bottom>o.box.y+o.box.height/2-16)fehler.push([n,i,'Rand']);
          if(e.text.scaleX<.8)fehler.push([n,i,'zu klein',e.text.scaleX]);
          if(bilder.some(q=>t.right>q.left+1&&t.left<q.right-.5&&t.top<q.bottom&&t.bottom>q.top+1))fehler.push([n,i,'Überlappung']);
          geprueft++;
        }
      }
    }
    return {fehler,geprueft};
  });
  console.log('Platz',grenzen.geprueft,grenzen.fehler.slice(0,4));
  await p.evaluate(()=>{
    leer();Object.assign(__save(),{mode:'feinkost',stock:{},seen:15});
    s.scene.restart({});schritt(8);
    for(let i=0;i<7&&s.startOpen;i++){
      const c=s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
      if(!c)break;
      c.emit('pointerdown',s.input.activePointer);schritt(3);
    }
    if(!s.running)throw Error('Feinkost öffnet nicht');
    s.orderIn=s.visitAt=s.deliveryIn=s.inspectAt=s.tickIn=999;
    s.offer=null;
    const kaese=s.products.findIndex(p=>p.ripens);
    if(kaese===-1)throw Error('Kein Käse');
    regal(kaese,[6]);s.stockOf(s.products[kaese]).items[0].ripe=4;
    bon(0,'besuch',[[1,1]],0,123,.32,{who:'hanne',title:'Oma Hanne'});
    bon(1,'kenner',[[kaese,1]],4,123,.66);
    bon(2,'kenner',[[kaese,2],[0,2]],4,123,.74);
    schritt(15);
  });
  await bild('besuch');
  assert.deepEqual(await p.evaluate(()=>s.orders.map(o=>o.ready)),[false,true,false]);
  assert.deepEqual(grenzen.fehler,[]);
  assert.deepEqual(fehler,[]);
} finally {await b.close();}
