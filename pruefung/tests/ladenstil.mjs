// Gleicher Ausschnitt, gleiche Ware und gleiche Neigungen über die Fassungen.
// [URL=…] BILDER=/tmp/markt node tests/ladenstil.mjs [land|lang|port|pc] [hof|alle]
// KUEHL=1 für Frischezeichen mit Kühlware und wechselnden Anzeigeoptionen. SPRACHE=ru GROSS=1 prüft die große Schrift.
// VORN=1 prüft die Markierung aller neun Fächer beim Einräumen, Herausnehmen und Zurückstellen.
// STEMPEL=1 vergleicht ruhende und bewegte Packungen in der Canvas-Ausgabe.
// WEBGL=1 für WebGL. VERGLEICH=1 erlaubt ältere Pakete ohne Glättung für die Vorher-Aufnahme.
import { grafikUrl } from './grafik.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const [format = 'land', laden = 'alle'] = process.argv.slice(2);
const [width, height] = {land:[1280,720],lang:[390,812],port:[720,1280],pc:[1920,1080]}[format];
// ATLAS=1 WEBGL=1 prüft die mobile Pipeline an derselben angehaltenen Szene.
const atlas = !!process.env.ATLAS;
// FLAECHEN=1 prüft die statischen Ladenflächen auf dem dichteren Handybildschirm.
const flaechen = !!process.env.FLAECHEN;
const ordner = process.env.BILDER;
if (ordner) mkdirSync(ordner,{recursive:true});
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL || process.env.AUTOMATIK ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const p = await browser.newPage({ viewport: {width,height}, hasTouch: width < height, locale: 'de-DE', deviceScaleFactor:flaechen?3:1,
  ...(atlas || process.env.AUTOMATIK ? { isMobile:true, userAgent:'Mozilla/5.0 (Linux; Android 16; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' } : {}) });
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
const foto = async name => {
  if(ordner) await p.screenshot({path:ordner+'/'+format+'-'+name+'.png',timeout:90000});
};
try {
  await p.routeWebSocket('**',()=>{});
  await p.goto(grafikUrl(process.env.URL || new URL('../dist-single/index.html', import.meta.url).href,!!process.env.WEBGL),{timeout:150000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length,null,{timeout:150000});
  await foto('menu');
  const start = await p.evaluate(({lang,bigText})=>{
    const sv=window.__save(),g=window.__game;
    g.loop.sleep();
    let t=performance.now(), now=Date.now();
    Date.now=()=>now;
    window.bild=(n=1)=>{
      for(let i=1;i<n;i++){now+=32;g.headlessStep(t+=32,32);}
      now+=32;g.step(t+=32,32);
    };
    Object.assign(sv,{lang,bigText,started:true, day:19,stars:20,level:6,xp:2000,taler:5000,stadt:8000,news:15,
      know:15,seen:15,newSorts:[],wishSeen:true, tutDone:true, sound:0,music:0,hubSeen:true,umgebung:0,
      miles:['hof-sterne'],calm:false,marktOpen:false,eventDay:19,eventId:''});
    sv.story.prolog='gesehen'; sv.story.handover=99;
    sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung','eil','joghurt','gross','ereignis','kh-uhr','kh-hanne','kh-regen','noergler','schnapper','stamm','pfand','kuehl','mittag','angebot','vor','kontrolle','doppel','wache','endspurt','open-dorf','open-bahnhof','pendler'];
    sv.lern.da=[...sv.story.moments];
    sv.erfolge=[...window.__schmuck.erfolgeIds];
    sv.funde.waren=window.__funde.ALBUM_WAREN.map(w=>w.id);
    sv.funde.warenSeen=[...sv.funde.waren];
    sv.sammeln.blatt=window.__sammeln.BLAETTER.map(b=>b.id);
    sv.look.peek=sv.look.told=99;
    sv.schoenSeen=sv.heuteSeen=true;
    sv.upgrades={regal:1,h_leitung:1,m_joghurt:1,m_butter:1,m_kaese:1};
    const keys=g.textures.getTextureKeys().filter(k=>k.startsWith('ware_'));
    for(const key of keys){
      const f=g.textures.getFrame(key);
      if(f.width!==128||f.height!==160) throw Error(key+' falsche Maße');
    }
    const s=g.textures.getFrame('item_vollmilch').source;
    // Entlang des geraden Käserands in der tatsächlich benutzten Textur die Bedeckung
    // bis zur ersten deckenden Stelle aufaddieren. Ein linearer Anstieg ergibt Δ² = 0.
    const c=g.textures.get('ware_kaese').getSourceImage();
    const alpha=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const kante=[];
    for(let x=Math.ceil(c.width*.2);x<c.width*.8;x++){
      let m=0;
      for(let y=0;y<c.height;y++){
        const a=alpha[(y*c.width+x)*4+3];
        m+=1-a/255;
        if(a>=244)break;
      }
      kante.push(m);
    }
    const abweichung=kante.slice(2).reduce((a,y,i)=>a+Math.abs(y-2*kante[i+1]+kante[i]),0)/(kante.length-2);
    return {waren:keys.length,webgl:!!g.renderer.gl,item:[s.width,s.height],abweichung:+abweichung.toFixed(4)};
  },{lang:process.env.SPRACHE || 'de',bigText:!!process.env.GROSS});
  assert.equal(start.waren,64);
  assert.equal(start.webgl,!!process.env.WEBGL);
  console.log(start);
  if(process.env.AUTOMATIK){
    const c=await p.evaluate(()=>__game.canvas.getContext('2d').getContextAttributes());
    console.log('Automatik',c);
  }
  if (!process.env.VERGLEICH) {
    // Deutlicher Abstand zu den alten Konturen (0,20 bis 0,24), Toleranz für andere Bildfilter.
    assert.ok(start.abweichung > 0 && start.abweichung < .12, 'Treppen am Käserand');
    if(start.webgl && width > height) assert.deepEqual(start.item,[128,128]);
  }
  for(const mode of laden==='alle'?['hof','dorf','markt','bio','gross','feinkost','bahnhof']:[laden]){
    const ergebnis=await p.evaluate(([mode,kuehl])=>{
      const g=__game,s=g.scene.getScene('Game'),sv=__save();
      let seed=891;
      Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
      sv.mode=mode;sv.stock={};
      const aktiv=g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor');
      if(aktiv===s)s.scene.restart({});else aktiv.scene.start('Game',{});
      bild(8);
      for(let i=0;i<8;i++){
        if(s.talkNow)s.endTalk();
        const c=s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input);
        if(!c)break;
        c.emit('pointerdown',s.input.activePointer);
        bild(3);
      }
      if(!s.running)throw Error('Keine aktive Schicht '+mode);
      s.orderIn=99;s.deliveryIn=99;
      const quer=g.scale.width>g.scale.height;
      // Auf kurzen Displays passen in den freien Bereich über der Küche zwei Reihen.
      const kurz=!quer && g.scale.height-441<s.highest();
      const y0=quer?303:Math.max(s.highest(),g.scale.height-441);
      const p=s.products;
      const kalt=p.filter(w=>w.group==='kuehl');
      for(let i=0;i<9;i++){
        const reihe=kurz?Math.floor(i/5):Math.floor(i/3);
        const links=quer?[150,296,442]:[172,369,568];
        const unten=quer?[150,296,442]:[172,369,568];
        const x=kurz?156+122*(i%5):(reihe===2?unten:links)[i%3];
        const y=y0+reihe*(kurz?110:99);
        if(kuehl)s.spawn(kalt[i%3],[7,4,2][Math.floor(i/3)],x,y,x,y,0,i===0,i===2,i===4?4:0);
        else s.spawn(p[i],7,x,y,x,y,0);
      }
      s.addOrder({slot:0,kind:'normal',counts:[[p[1],1],[p[3],2]],pay:68,max:45,patience:45,title:'Lieferung',face:'face_0'});
      bild(78);
      s.items.forEach((v,i)=>v.setAngle([-17,-9,12,5,16,-14,8,-11,0][i%9]));
      bild();
      return {id:s.m.id,artikel:s.items.length,regale:s.shelves.length,tonne:s.trashImg.texture.key};
    },[mode,!!process.env.KUEHL]);
    console.log(ergebnis);
    assert.deepEqual(ergebnis,{id:mode,artikel:9,regale:9,tonne:'trash'});
    await foto(mode);
    if(process.env.VORN){
      await p.evaluate(()=>{
        const s=__game.scene.getScene('Game');
        if(s.children.list.some(o=>o.text==='vorn'))throw Error('Regal noch beschriftet');
        const t=s.crateText;
        // Hochkant ist die Zeile seit 0.99.54 bis 27 hoch (Schrift 20,4). Die Ziffern selbst bleiben im 22 hohen Schild.
        if(!t || t.displayWidth>96.01 || t.displayHeight>27.01 || t.x+t.displayWidth/2>s.crate.right)throw Error('Pfandschild');
        const kiste=s.children.getByName('pfandkiste');
        if(!kiste || kiste.getBounds().bottom>t.y-11)throw Error('Pfandzahl muss unter der Kiste liegen');
        if(s.stations.some(st=>s.crate.x-st.rect.right<20))throw Error('Zu wenig Platz vor dem Pfand');
        for(const st of s.stations){
          const schild=s.children.getByName('rezept_'+st.product.id);
          // Seit 0.99.54 steht dort das Bild der Ware, höchstens so hoch wie das Schild (30).
          if(!schild||schild.texture?.key!=='item_'+st.product.id||schild.y!==t.y||schild.displayHeight>30.01||schild.displayWidth>st.rect.width-13||schild.getBounds().top<st.img.getBounds().bottom-1)
            throw Error('Rezeptschild '+st.product.id);
        }
        const kn=s.kh?.knoepfe;
        if(kn?.length!==3)throw Error('Helfer fehlen');
        for(const [i,k] of kn.entries()){
          const b=k.box;
          if(b.x>40||b.x<33||i&&(b.x!==kn[0].box.x||b.y-kn[i-1].box.y<68)||
             !s.kh.trifft(b.x+k.marke.x,b.y+k.marke.y)) throw Error('Helferspalte');
          if(s.items.some(it=>Math.abs(it.x-b.x)<75 && Math.abs(it.y-b.y)<80))
            throw Error('Lieferung verdeckt Helfer');
          if(Math.abs(b.x-s.trashImg.x)<74&&Math.abs(b.y-s.trashImg.y)<81)throw Error('Helfer vor Tonne');
        }
        const vorschau=s.children.list.filter(o=>o.texture?.key?.startsWith('item_') && o.type==='Image');
        for(const bild of vorschau){
          if(Math.abs(bild.displayWidth/bild.displayHeight-.8)>.001)throw Error('Regalvorschau verzerrt');
        }
        for(const fach of s.shelves){
          const pruefe=leer=>{
            if((fach.items.length===0)!==leer || fach.items.some(it=>Math.abs(it.img.displayWidth/it.img.displayHeight-.8)>.001))
              throw Error('Markierung am ersten Platz: '+fach.product.id);
          };
          pruefe(true);
          const pos=s.slotPos(fach,0);
          s.spawn(fach.product,7,pos.x,pos.y,pos.x,pos.y,0);
          const it=s.items.at(-1);
          s.place(it,fach,0,false);
          pruefe(false);
          s.input.emit('dragstart',s.input.activePointer,it);
          pruefe(true);
          s.input.emit('dragend',s.input.activePointer,it);
          pruefe(false);
        }
        bild(20);
      });
      await foto(mode+'-vorn');
    }
    if (atlas) {
      const probe = await p.evaluate(() => {
        const g=__game, gl=g.renderer.gl, s=g.scene.getScene('Game');
        const textur=g.textures.exists('warenatlas') && g.textures.getFrame('warenatlas');
        if(!textur)throw Error('Kein Atlas · '+g.renderer.pipelines.default.name);
        // Fünf Packungen pro Fach, zusätzlich zur normalen Lieferung.
        for(const sh of s.shelves){
          for(let i=sh.items.length;i<5;i++){
            s.spawn(sh.product,7-i,150,300,150,300,0);
            s.place(s.items.at(-1),sh,sh.items.length,false);
          }
        }
        bild(20);
        const original=gl.drawArrays;
        let aufrufe=0;
        gl.drawArrays=function(...args){aufrufe++;return original.apply(this,args);};
        function male(aus){
          __tempo.atlasAus=aus;
          aufrufe=0;
          g.renderer.preRender();g.scene.render(g.renderer);g.renderer.postRender();
          const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
          const daten=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,daten);
          return {daten,aufrufe};
        }
        if(!g.textures.exists('ladenschrift'))throw Error('Schriftatlas fehlt');
        __tempo.raumAus=true;
        const voll=male(false);
        __tempo.raumAus=false;
        __tempo.schriftAus=true;
        const einzeln=male(false);
        __tempo.schriftAus=false;
        const vor=male(true), gesamt=__tempo.raumPixel, jetzt=male(false);
        let textMax=0, textDiff=0, raumMax=0, raumDiff=0;
        for(let i=0;i<einzeln.daten.length;i++){
          const diff=Math.abs(einzeln.daten[i]-jetzt.daten[i]);
          const delta=Math.abs(voll.daten[i]-jetzt.daten[i]);
          raumMax=Math.max(raumMax,delta);
          if(delta)raumDiff++;
          if(diff)textDiff++;
          textMax=Math.max(textMax,diff);
        }

        gl.drawArrays=original;
        let gross=0,klein=0;
        for(let i=0;i<vor.daten.length;i++){
          const diff=Math.abs(vor.daten[i]-jetzt.daten[i]);
          if(diff>3)gross++;
          if(diff)klein++;
        }
        return {pipeline:g.renderer.pipelines.default.name,raumPixel:__tempo.raumPixel-gesamt,raumMax,raumDiff,einzeln:einzeln.aufrufe,textMax,textDiff,vor:vor.aufrufe,jetzt:jetzt.aufrufe,gross,klein,
          kanalzahl:vor.daten.length,fehler:gl.getError(),regal:s.shelves.reduce((n,sh)=>n+sh.items.length,0)};
      });
      console.log('Atlas',JSON.stringify(probe));
      assert.equal(probe.fehler,0);
      assert.equal(probe.regal,45);
      assert.ok(probe.raumPixel>0 && probe.raumPixel<720*1500*.6 && probe.raumMax<=3 && probe.raumDiff<=probe.kanalzahl*.005,'Wand abweichend');

      assert.ok(probe.einzeln>probe.jetzt,'Schriftatlas bringt keine Ersparnis');
      assert.ok(probe.textMax<=3 && probe.textDiff<=probe.kanalzahl*.002,'Schriftbild geändert');

      assert.ok(probe.vor-probe.jetzt>=70,'Zu viele Zeichenaufrufe');
      assert.ok(probe.gross<=probe.kanalzahl*.0001 && probe.klein<=probe.kanalzahl*.002,'Bildabweichung');
    }
    if (!start.webgl && !process.env.VERGLEICH) {
      // Gleicher eingefrorener Frame einmal über den normalen Container und einmal über den Warenzeichner.
      // Mit feinem Zeiger (Rechner) tastet der Warenzeichner seit 0.99.33 absichtlich feiner ab. Für den Vergleich gilt
      // darum überall derselbe Bildfilter, der gewünschte Filter wird mitgeschrieben und einzeln geprüft.
      const probe = await p.evaluate(() => {
        const ctx = __game.renderer.gameContext, filter = new Set();
        Object.defineProperty(ctx, 'imageSmoothingQuality', {configurable:true, get:()=>'low', set:v=>{filter.add(v);}});
        const g = __game, cam = g.scene.getScene('Game').cameras.main;
        function malen(skip) {
          __tempo.skip = skip;
          g.renderer.preRender();
          g.scene.render(g.renderer);
          g.renderer.postRender();
          const c = g.canvas;
          return {liste:cam.renderList.slice(), daten:c.getContext('2d').getImageData(0,0,c.width,c.height).data};
        }
        const a = malen(true), zaehler = __tempo.packungen, davor=__tempo.flaechen, verbund=__tempo.verbunden, b = malen(false);
        delete ctx.imageSmoothingQuality;
        let anders = 0, pos = [];
        for (let i=0; i<a.daten.length; i++) if (a.daten[i]!==b.daten[i]) {if (!anders) pos=[Math.floor(i/4)%g.canvas.width,Math.floor(i/4/g.canvas.width)];anders++;}
        return {anders, pos, filter:[...filter], fein:matchMedia('(pointer: fine)').matches, verbunden:__tempo.verbunden-verbund, packungen:__tempo.packungen-zaehler, flaechen:__tempo.flaechen-davor,
          reihenfolge:a.liste.length===b.liste.length && a.liste.every((x,i)=>x===b.liste[i])};
      });
      console.log('Canvas',probe);
      assert.equal(probe.fein,width>height,'Zeiger');
      assert.deepEqual(probe.filter,probe.fein?['medium']:[],'Filter für bewegte Ware');
      if(flaechen)assert.ok(probe.verbunden===1 && probe.flaechen>=3,'Zu wenige vorbereitete Flächen');
      assert.ok(probe.packungen>0 && probe.reihenfolge && probe.anders===0, 'Warenbild oder Zeichenfolge verändert');
    }
    if(flaechen && !start.webgl){
      const kontrolle=await p.evaluate(()=>{
        if(window.__kopien?.some(c=>c.width || c.height))throw Error('Kopie des vorigen Ladens behalten');
        const g=__game,r=g.renderer,cam=g.scene.getScene('Game').cameras.main;
        const batch=r.batchSprite,x=cam.scrollX,original=__tempo.skip,quellen=new Set();
        function male(skip){
          __tempo.skip=skip;
          r.preRender();g.scene.render(r);r.postRender();
        }
        try{
          r.batchSprite=function(sprite,f,...rest){
            if(f.source.resolution===.5 && sprite.texture.key.startsWith('bg_'))quellen.add(f.source.image);
            return batch.call(this,sprite,f,...rest);
          };
          male(false);
          window.__kopien=Array.from(quellen);
          const davor=__tempo.flaechen, daten=()=>r.gameContext.getImageData(0,0,g.canvas.width,g.canvas.height).data;
          cam.scrollX=.375;
          male(true);
          const a=daten();
          male(false);
          const b=daten();
          if(davor!==__tempo.flaechen||a.some((v,i)=>v!==b[i]))throw Error('Abweichung bei verschobener Kamera');
          return {kopien:quellen.size,bytes:window.__kopien.reduce((n,c)=>n+c.width*c.height*4,0)};
        }finally{
          cam.scrollX=x;
          r.batchSprite=batch;
          male(original);
        }
      });
      console.log('Kamera',kontrolle);
      assert.ok(kontrolle.kopien>=3);
    }
    if(!start.webgl && process.env.STEMPEL){
      const kontrolle=await p.evaluate(kuehl=>{
        const g=__game,s=g.scene.getScene('Game'),cam=s.cameras.main,r=g.renderer,k=r.gameContext;
        const t=__tempo, bild=()=>{
          r.preRender();g.scene.render(r);r.postRender();
        };
        const daten=()=>k.getImageData(0,0,g.canvas.width,g.canvas.height).data;
        const lese=()=>{
          t.stempelAus=true;bild();
          const a=daten(),liste=cam.renderList.slice();
          t.stempelAus=false;
          const davor=t.stempel,bisher=t.schriften;
          bild();
          const b=daten();
          if(liste.length!==cam.renderList.length || liste.some((o,i)=>o!==cam.renderList[i]))throw Error('Reihenfolge der Waren');
          let max=0,diff=0,stark=0,xy=[];
          for(let i=0;i<a.length;i++) if(a[i]!==b[i]){
            const d=Math.abs(a[i]-b[i]);diff++;
            if(d>3)stark++;
            if(d>max){max=d;xy=[Math.floor(i/4)%g.canvas.width,Math.floor(i/(4*g.canvas.width))]}
          }
          // Mittelwert je Kästchen aus 8 × 8 Bildpunkten: Weichere Kanten ändern ihn um höchstens 6 Stufen, schon ein Versatz
          // um einen Viertelpunkt um 11.
          const W=g.canvas.width,H=g.canvas.height;
          let flaeche=0;
          for(let y=0;y+8<=H;y+=8)for(let x=0;x+8<=W;x+=8)for(let c=0;c<3;c++){
            let summe=0;
            for(let j=0;j<8;j++)for(let i=0,n=((y+j)*W+x)*4+c;i<8;i++,n+=4)summe+=a[n]-b[n];
            flaeche=Math.max(flaeche,Math.abs(summe)/64);
          }
          return {max,diff,stark,flaeche:+flaeche.toFixed(2),xy,schilder:t.schriften-bisher,ware:t.stempel-davor};
        };
        for(let i=0;i<6;i++)bild();
        const fest=lese(),it=s.items[0];
        it.life=1;it.drawBadge();
        const frische=lese();
        for(let i=0;i<6;i++)bild();
        it.setPosition(it.x+14.25,it.y-6.5).setAngle(23);
        const bewegt=lese();
        for(let i=0;i<6;i++)bild();
        const neu=lese(),vor=t.bytes;
        if(!kuehl){
          s.items.splice(s.items.indexOf(it),1); it.destroy();
          if(t.bytes>=vor)throw Error('Gelöschte Ware bleibt gespeichert');
        }
        return {fein:matchMedia('(pointer: fine)').matches,fest,frische,bewegt,neu,vor,nach:t.bytes,kanaele:g.canvas.width*g.canvas.height*4};
      },!!process.env.KUEHL);
      console.log('Stempel',JSON.stringify(kontrolle));
      const {fein,fest,frische,bewegt,neu,kanaele}=kontrolle;
      const anzahl=ergebnis.artikel+(process.env.VORN?ergebnis.regale:0);
      assert.equal(frische.ware,anzahl-1,'Geändertes Frischezeichen sofort neu zeichnen');
      assert.deepEqual([fest.ware,bewegt.ware,neu.ware],[anzahl,anzahl-1,anzahl],'Bewegte Ware muss sofort neu gezeichnet werden');
      if(flaechen)assert.ok(fest.schilder>=12,'Feste Regalschilder fehlen');
      for(const z of [fest,frische,bewegt,neu]){
        // Ein zusätzliches Mischen auf transparentem Grund kann Farbkanäle runden. Mit feinem Zeiger wird die ruhende
        // Packung seit 0.99.33 vierfach abgetastet: Ihre Kanten dürfen weicher sein, Lage, Form und Farbe nicht anders.
        if(fein)assert.ok(z.max<=90 && z.diff<=kanaele*.05 && z.stark<=kanaele*.015 && z.flaeche<=7,'Abweichung bei ruhender Ware');
        else assert.ok(z.max<=20 && z.diff<=kanaele*.01 && z.stark<=kanaele*.00025 && z.flaeche<=1.5,'Abweichung bei ruhender Ware');
      }
    }
    if(process.env.KUEHL){
      const ergebnis=await p.evaluate(()=>{
        const g=__game,s=g.scene.getScene('Game'),sv=__save(), sehen=__sehen;
        const werte=new Set();
        for(const quiet of [true,false])for(const cvd of [true,false]){
          Object.assign(sv,{quiet,cvd});sehen.installAccess();
          for(const [life,sour,sick] of [[7,false,0],[4,false,0],[2,false,0],[0,true,0],[0,true,1],[0,true,2]]){
            for(const it of s.items)Object.assign(it,{life,sour,sick});
            sehen.refreshBadges(g);
            for(const it of s.items){
              const {frost:f,badge:b}=it;
              if(!f?.visible||!b.visible)throw Error('Kühlzeichen fehlt bei '+it.product.id);
              werte.add(b.texture.key);
              const klein=b.texture.key.startsWith('fbadge_gq');
              const dx=b.x+(klein?2.64:0)-f.x, dy=b.y+(klein?1.76:-.88)-f.y;
              if(f.y<16 || Math.abs(dy)>2 || dx<(klein?17:24) || dx>(klein?21:28))throw Error('Kühlzeichen sitzt falsch '+[dx,dy]);
              if(it.pack && it.getByName('menge').y+11>f.y-8)throw Error('Mengenangabe überdeckt Flocke');
            }
          }
        }
        Object.assign(sv,{quiet:true,cvd:false});sehen.installAccess();
        s.items.forEach((it,i)=>Object.assign(it,{life:i<3?7:i<6?4:0,sour:i>=6,sick:i%3}));
        sehen.refreshBadges(g);bild();
        return [werte.size,s.items.map(it=>it.product.id)];
      });
      console.log(mode,ergebnis);
      assert.equal(ergebnis[0],14);
      if(mode==='hof')assert.ok(ergebnis[1].includes('butter'));
      await foto(mode+'-sauer');
      const regal=await p.evaluate(()=>{
        const s=__game.scene.getScene('Game'),it=s.items[1],regal=s.shelves.find(sh=>sh.product===it.product);
        s.place(it,regal,0,false);bild(16);
        return it.st==='shelf' && !it.frost.visible && it.badge.visible;
      });
      assert.ok(regal,'Flocke erlischt im gekühlten Regal');
      if(mode==='hof'){
        for(const [w,h] of [[height,width],[width,height]]){
          await p.setViewportSize({width:w,height:h});
          await p.waitForFunction(hoch=>{
            bild();
            return (__game.scale.width<__game.scale.height)===hoch && __game.scene.getScene('Game').running;
          },h>w,{timeout:60000});
          const lage=await p.evaluate(()=>{
            bild(8);
            const s=__game.scene.getScene('Game');
            return [s.items.length,s.items.every(it=>it.frost?.visible&&it.frost.y>16),
              s.shelves.every(f=>f.items.every(it=>!it.frost?.visible)),!!s.children.getByName('pause')?.input?.enabled];
          });
          assert.deepEqual(lage,[8,true,true,true],'Kühlzeichen und Pause nach Drehung');
        }
      }
    }
  }
  await p.evaluate(()=>{
    __game.scene.getScene('Game').scene.start('Shop',{visit:true});bild(25);
  });
  if(flaechen && !start.webgl)assert.ok(await p.evaluate(()=>window.__kopien.every(c=>!c.width&&!c.height)),'Kopien beim Verlassen freigeben');
  if(process.env.STEMPEL && !start.webgl)assert.equal(await p.evaluate(()=>__tempo.bytes),0,'Warenbilder beim Verlassen freigeben');
  await foto('ausbau');
  const kueche=await p.evaluate(()=>{
    const s=__game.scene.getScene('Shop'),pos=s.spots?.['tab:molkerei'];
    if(!pos)return false;
    const b=s.children.list.find(c=>c.type==='Container'&&c.input&&c.x===pos.x&&c.y===pos.y);
    b.emit('pointerdown',s.input.activePointer);
    bild(25);
    return s.tab==='molkerei';
  });
  if(atlas) assert.equal(await p.evaluate(()=>(__game.textures.exists('warenatlas')||__game.textures.exists('ladenschrift'))),false,'Atlas beim Verlassen freigeben');
  if(laden==='hof' && !process.env.VERGLEICH)assert.ok(kueche,'Rezeptkarten fehlen im Hofladen');
  if(kueche)await foto('kueche');
  assert.deepEqual(fehler,[]);
} finally { await browser.close(); }
