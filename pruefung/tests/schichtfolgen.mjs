// Originale GameScene mit Schritt, Kunden, Waren, Automatik und Tagesabrechnung in Node 24.
// Der Test ersetzt Anzeige, Eingabe und Fluganimation. Die Übergabe einer Lieferung ans Regal
// folgt dem 40-ms-Takt. Eine Ware nimmt während des Flugs noch keinen Zwischenplatz ein.
// Der Testspieler kennt exakte Restzeiten, trifft ohne Fehlgriffe und benutzt keine Tipp-Helfer.
// Automatische Wahl des ruhigen Tages. Keine Stadtgebäude, Kalendereffekte oder Sahne-Einkäufe.
// Bild-Zufall, Ansteckungsgeometrie und Zug-Nachfrage können vom Browser abweichen.
// Kampagnen übernehmen über Nacht die Lagerbestände. Die Einzelprofile beginnen mit leeren Fächern.
// AUSGABE=/tmp/laden N=20 node tests/schichtfolgen.mjs
// STADTZIEL=3680 prüft zusätzlich, wie viele weitere Schichten bis zum Dorfladen fehlen.
// Für den Gegenlauf zuerst schichtbilanz.mjs mit derselben AUSGABE aufrufen.
import { rolldown } from 'rolldown';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { profile } from './schichtfaelle.mjs';

const out = process.env.AUSGABE || '/tmp/laden', n = Number(process.env.N || 20);
mkdirSync(out,{recursive:true});
globalThis.localStorage = { getItem:()=>null,setItem:()=>{},removeItem:()=>{} };

// Für den Renderer sind hier nur die Spielkoordinaten und der Abschluss des Lieferflugs wichtig.
class Rechteck {
  constructor(...a) { this.setTo(...a); }
  setTo(x,y,width,height) { Object.assign(this,{x,y,width,height,centerX:x+width/2,centerY:y+height/2,right:x+width,bottom:y+height}); }
}
class Bild {
  constructor(scene,x=0,y=0) { Object.assign(this,{scene,x,y,texture:{key:''},text:'',active:true}); }
  setPosition(x,y) { this.x=x;this.y=y;return this; }
  setText(x) { this.text=x;return this; }
  setTexture(key) { this.texture.key=key;return this; }
}
for (const name of 'add setOrigin setColor setRotation setScale setDepth setSize setAngle setVisible setColor setStroke setAlpha setInteractive disableInteractive destroy clear fillStyle fillRoundedRect lineStyle strokeRoundedRect fillCircle setX setY setData lineBetween fillRect clearTint stop'.split(' ')) Bild.prototype[name]=function(){return this;};
const leer=()=>{}, bild=new Bild();
const nichts=new Proxy({}, {get:()=>()=>bild});
const Phaser = {
  Scene:class {}, GameObjects:{Container:Bild}, Geom:{Rectangle:Rechteck}, Scenes:{Events:{}},
  Math:{Between:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),Clamp:(v,a,b)=>Math.max(a,Math.min(v,b))},
  Utils:{Array:{GetRandom:a=>a[Math.floor(Math.random()*a.length)]}},
};
globalThis.__ladenBild = new Proxy({
  Phaser, sfx:nichts, vorab:nichts, plastik:nichts, label:()=>bild, fit:b=>b, furnishFor:()=>({theme:{shelves:{milch:{},drinks:{},kuehl:{}}}}),
  custIndex:f=>Number(f.split('_')[1]), WARE_HD:2, khConfig:{on:true},
  khBelegt:(zone,hoch,x,y)=>x<118 && Math.abs(y-zone.centerY+28)<162, khWarenrand:()=>118, calm:()=>true,
}, { get:(t,k)=>t[k]??leer });

// Aus der echten Szene alle Regelmodule laden. Zeichen- und Audioimporte bleiben im Testprozess stumm.
const echt = new Set(['molkerei','kulisse','config','helpers','state','eigenes','tagesende','story','lernen','karten','sondertag','zufall','fest','ausgaben','art/shop','art/freshBadge','art/figures','i18n']);
const moduleNamen=['scenes/GameScene','molkerei','config','state','config/lehrplan','lernen','ausgaben','helpers','config/ausgaben','sondertag','config/tages','config/city'];
const eingang=new URL('schichtEingang.ts',import.meta.url).pathname;
const paket=await rolldown({
  input:eingang, platform:'node',
  plugins:[{name:'laden-ohne-bilder',
  resolveId(id){if(id===eingang)return id;},
  load(id){if(id===eingang)return moduleNamen.map((m,i)=>"export * as m"+i+" from '../src/"+m+".ts';").join('\n');},
  transform(code,id){
    if (!id.endsWith('/scenes/GameScene.ts')) return;
    return code.replace(/^import (.*?) from '([^']+)';/gsm,(zeile,namen,pfad)=>{
      const key=pfad.slice(3);
      if (echt.has(key)||key.startsWith('config/')) return zeile;
      if (namen.startsWith('* as ')) return 'const '+namen.slice(5)+'=globalThis.__ladenBild.'+namen.slice(5)+';';
      if (namen==='Phaser') return 'const Phaser=globalThis.__ladenBild.Phaser;';
      return 'const '+namen.replaceAll('type ','').replaceAll(' as ',':')+'=globalThis.__ladenBild;';
    })+'\nexport { Item, regalCols, regalW, regalX, fachY };';
  }}],
});
try {
  const {output}=await paket.generate({format:'cjs'});
  const modul={exports:{}};
  const text=output[0].code;
  Function('exports','module','require',text)(modul.exports,modul,createRequire(import.meta.url));
  const laden=file=>modul.exports['m'+moduleNamen.indexOf(file)];
  const {GameScene,Item,regalCols,regalW,regalX,fachY}=laden('scenes/GameScene');
  const state=laden('state'), cfg=laden('config'), {save}=state, {LEKTIONEN}=laden('config/lehrplan');
  const {lektionHeute,lektionDran}=laden('lernen');
  const {hatGeraet,geraetOffen,kaufeGeraet}=laden('molkerei');
  const {ladenPreise}=laden('ausgaben');
  const {HELPERS, buyHelper,buyLead,helperOpen}=laden('helpers');
  const init=JSON.stringify(save);
  const win={__save:()=>save, __game:{scene:{getScene:()=>({__proto__:GameScene.prototype})}}};
  runInNewContext(readFileSync(new URL('testspieler.js',import.meta.url),'utf8'),{window:win,setInterval:f=>{queueMicrotask(f);return 1;},clearInterval:leer});
  await Promise.resolve();
  assert.ok(GameScene.prototype.__botHooked);
  // Kein persönlicher Spielstand. Neue, voneinander unabhängige Momentaufnahmen.
  function vorbereiten(p) {
    Object.assign(save, JSON.parse(init), structuredClone(p), {started:true,tutDone:true,music:0,sound:0,calm:true,
      seen:p.know,news:p.know,wishSeen:true,newSorts:[],stock:{},hard:false});
    save.miles=cfg.MODE_ORDER.slice(0,p.sahne/5).map(key=>key+'-sterne');
    save.lern.da=LEKTIONEN.filter(l=>l.rank<=p.know).map(l=>l.id);
    save.story.prolog='gesehen';
    save.story.moments=[...save.lern.da,'tag1','kauf','helfer','sortierer','sortierer-greift','wache'];
    save.city.kampf.schutz=p.schutz?1:0;
  }
  function tag(profil,seed,pruefen) {
    let z=seed;
    Math.random=()=>((z=(Math.imul(z,1664525)+1013904223)>>>0)/4294967296);
    win.__botCfg={drag:profil.drag,serve:profil.serve,on:!!profil.drag || !!profil.nurKasse,nurKasse:profil.nurKasse};
    win.__botStats.acts={};
    const s = new GameScene(), vor=save.taler, stadt=save.stadt;
    const flug=[];
    const optik='setupDrag buildHead buildSill updateScenery zeigHud drawCard drawMood drawTrainChip drawWishChip drawCafeChip showTrain hideTrain talk zeigPflege wareSeen albumVisit drawCrate refreshTaler refreshShelf relayout sayAt grafPeek grafSneak grafGo drawInspectChip helperPop claw zurKasse react sourWobble';
    for (const k of optik.split(' ')) s[k]=leer;
    Object.assign(s,{
      sys:{settings:{}},events:{once:leer,off(){return this;},on:leer},time:{delayedCall:leer},scene:{start:leer},cameras:{main:nichts},add:nichts,
      tweens:{killTweensOf:leer,add(d) {
        if(d.onComplete&&d.targets instanceof Item&&d.targets.st==='fly'&&(d.duration===420||d.duration===520||d.duration===260)) {
          flug.push({o:d.targets,x:d.x,y:d.y,ende:d.onComplete,rest:d.duration+Math.ceil((d.delay||0)/40)*40+40});
        }
        return bild;
      }},
      buildFx(){this.fxStink=this.fxSteam=this.fxSpark=this.fxPuff=nichts;},
      buildHud(){this.timeText=this.comboText=this.coin=bild;this.goalText=this.stats.goal?bild:null;},
      showInspectBox(){this.inspectBox=this.inspectText=bild;},
      buildKh(){this.kh=save.day>1&&this.khArten().length?{update:leer,laeuft:()=>false,stand:()=>({benutzt:{}})}:null;},
      drawBackground(){
        this.truck=this.trashImg=bild;
        this.drawSorters(bild);
        if(state.know()>=cfg.MACHINE_AT&&this.kann('joghurt')) for(const def of state.range().machines){
          const product=this.products.find(p=>p.id===def.makes);
          if(product&&hatGeraet(def))this.stations.push({def,product,rect:new Rechteck(146+this.stations.length*94,572,94,120),img:bild,left:0});
        }
        if(state.know()>=cfg.PFAND_AT&&this.kann('pfand'))this.crate=new Rechteck(446,572,110,120);
      },
      buildShelves(){
        const cols=regalCols(),cap=Math.min(cfg.BASE_SLOTS+2*state.lvl('regal'),cols*2);
        cfg.GROUPS.forEach((g,gi)=>state.rangeProducts().filter(p=>p.group===g.id).forEach((product,fi)=>{
          if(!this.products.includes(product))return;
          const sh={product,cols,cap,x:regalX(gi),y:fachY(fi),w:regalW(),items:[]};
          this.shelves.push(sh);this.fach.set(product,sh);
          for(const code of (save.stock[product.id]||[]).slice(0,cap)){
            const art=Math.floor(code/100)%10;
            const it=new Item(this,0,0,product,code%100,art===1,art===2);
            Object.assign(it,{ripe:Math.floor(code/1000),st:'shelf',shelf:sh});sh.items.push(it);
          }
        }));
      },
      showStartPanel(){
        const neu=lektionHeute();
        if(neu){lektionDran(neu);save.story.moments.push(neu.id);}
        save.seen=Math.max(save.seen,state.rank());
        save.news=Math.max(save.news,state.know());
        this.begun=this.running=true;
      },
      addOrder(d){
        const needs=Array.from(new Map(d.counts),([product,n])=>({product,n,text:new Bild()}));
        return this.orders[d.slot]={...d,needs,ready:false,pulse:null,box:bild,bar:bild};
      },
    });
    let quelle='sonst'; const posten={};
    for(const [m,k] of Object.entries({place:'regal',tryServe:'verkauf',collectEmpty:'pfand',bargain:'korb',updateInspection:'amt',waveOver:'zug'})){
      const orig=s[m];
      s[m]=function(...args){const alt=quelle;quelle=k;try{return orig.apply(this,args);}finally{quelle=alt;}};
    }
    let imHelfer=false, bedient=0, wachgeld=0, stueckMax=0;
    const helfer=s.updateHelpers, verkauf=s.tryServe;
    s.updateHelpers=function(dt){ imHelfer=true;try{return helfer.call(this,dt);}finally{imHelfer=false;} };
    s.tryServe=function(o,automatisch=false){
      assert.equal(automatisch,imHelfer);
      const vorher=this.stats.served;
      const result=verkauf.call(this,o,automatisch);
      if(this.stats.served>vorher){
        if(imHelfer)bedient++;
        if(profil.schutz)wachgeld+=Math.round(o.pay*15/100);
      }
      return result;
    };
    const earn=s.earn;
    s.earn=function(b,...args){
      if(quelle==='regal'){
        if(save.day>=4)assert.ok(b<=5);
        stueckMax=Math.max(stueckMax,b);
      }
      posten[quelle]=(posten[quelle]||0)+b;
      return earn.call(this,b,...args);
    };
    s.create({});
    assert.equal(s.geschuetzt,!!profil.schutz);
    if(pruefen)return pruefen(s);
    s.zSeed=seed;s.zFrom('tag',0);
    for(let i=0;i<2400&&!s.ended;i++){
      for(let j=flug.length-1;j>=0;j--){
        const f=flug[j];
        if((f.rest-=40)>0)continue;
        flug.splice(j,1);f.o.setPosition(f.x,f.y);f.ende();
      }
      s.step(0.04);
      if(win.__botErr) throw Error(win.__botErr);
    }
    const a=s.stats;
    assert.equal(save.city.kampf.schutz,0);
    const extra=a.bonus+a.goalBonus+Math.max(0,a.seal)+Math.max(0,a.contract||0)+Math.max(0,a.ripePrize||0);
    if (a.inspect < 0) {
      // Seit 0.99.54: Satz je Markt, keine Talergrenze, gerechnet vom Tagesgewinn (Kasse am Abend minus Kasse am Morgen).
      const mild = ['hof', 'dorf'].includes(save.mode);
      assert.equal(a.inspectRate, Math.min(mild ? 30 : 60, (mild ? 10 : 20) * a.inspectIssues));
      assert.equal(a.inspectCap, undefined);
      if (!a.closed) assert.equal(a.inspectCut, Math.floor(Math.max(0, save.taler - vor + a.inspectCut) * a.inspectRate / 100));
    } else assert.equal(a.inspectCut,0);
    const abzug=a.lost+a.rent+a.penalty+a.untidy+a.inspectCut;
    assert.ok(s.ended);
    assert.equal(bedient,a.kasse);
    assert.equal(wachgeld,a.wachgeld??0);
    if(!a.served){
      assert.equal(a.stars,0);
      assert.equal(a.bonus,0);
      assert.equal(a.crates??0,0);
    }
    assert.equal(save.taler-vor,a.earned+extra-abzug);
    assert.equal(Object.values(posten).reduce((a,b)=>a+b,0),a.earned);
    assert.equal(save.stadt-stadt,a.stadt);
    return {id:profil.id,seed,stueckMax,sek:Math.min(cfg.DAY_SECONDS,Math.round((cfg.DAY_SECONDS-s.timeLeft)*100)/100),
      netto:save.taler-vor,stadtDelta:a.stadt,extra,abzug,posten,aktionen:win.__botStats.acts,stats:a};
  }
  // Tatsächliche Kaufpreise und Kaufmethoden. Die Reihenfolge darf nicht vom Zufall eines Tages abhängen.
  const preise={};
  for (const mode of cfg.MODE_ORDER) {
    const preis=up=>ladenPreise(up,mode).weg;
    const min={ ['m_'+cfg.RANGES[mode].machines[0].id]:1,s_milch:1,s_drinks:1,s_kuehl:1,h_leitung:1 };
    for(const h of HELPERS)min['h_'+h.id]=1;
    preise[mode]={glocke:preis({glocke:1}),sortierer:preis({s_milch:1}),drei:preis({s_milch:1,s_drinks:1,s_kuehl:1}),
      kasse:preis({h_kasse:1}), minLeitung:preis(min),voll:ladenPreise({},mode).rest,
      fassade1:laden('config/ausgaben').fassadePreis(0,cfg.MODES[mode].cost),murmel1:laden('config/ausgaben').murmelPreis(0,mode)};
  }
  writeFileSync(out+'/preise.json',JSON.stringify(preise,null,2));
  function einkaufen(){
    const liste=[];
    const plan=['glocke','kombo','regal','kuehl','glocke','h_kasse','s_milch','m_joghurt','h_molkerei','s_drinks','h_strom','h_korb','h_pfand','m_butter','s_kuehl','m_kaese','h_dispo','h_leitung'];
    const benoetigt={};
    for(const k of plan){
      benoetigt[k]=(benoetigt[k]||0)+1;
      if(state.lvl(k)>=benoetigt[k])continue;
      const h=HELPERS.find(o=>'h_'+o.id===k);
      if(h&&!helperOpen(h))continue;
      const vor=save.taler;
      const def=state.range().machines.find(x=>'m_'+x.id===k);
      if(def&&!geraetOffen(def))continue;
      const ok=def?kaufeGeraet(def):k==='h_leitung'?buyLead():h?buyHelper(h):k.startsWith('s_')?state.buySorter(k.slice(2)):state.buy(cfg.UPGRADES.find(o=>o.id===k));
      if(!ok)break;
      liste.push([k,vor-save.taler]);
    }
    return liste;
  }
  const folgen=[], nachspiel=[];
  const stadtziel=Number(process.env.STADTZIEL||0);
  const {payoutOf}=laden('config/city');
  for(const [art,drag] of [['normal',0.85],['flink',0.45],['langsam',1.2],['nichts',0]]){
    const kampagnen=art==='nichts'?1:Math.min(n,6);
    for(let i=0;i<kampagnen;i++){
      const p={...profile[0],drag,serve:drag===0.45?0.22:0.35,id:art};
      vorbereiten(p);
      const verlauf=[];
      for(let d=1;d<=(drag?36:30);d++){
        const t=tag(p,310021+73*i+d*137);
        const plus=save.taler;
        const kauf=drag?einkaufen():[];
        const kosten=ladenPreise(save.upgrades,'hof').weg;
        assert.equal(plus-kauf.reduce((sum,[,preis])=>sum+preis,0),save.taler);
        assert.equal(kosten+save.taler,verlauf.reduce((sum,x)=>sum+x.netto,0)+t.netto);
        verlauf.push({d,sterne:save.stars,stars:t.stats.stars,netto:t.netto,stadt:t.stadtDelta,stadtGesamt:save.stadt,
          stueckMax:t.stueckMax,automatisch:t.stats.kasse,serviert:t.stats.served,sauer:t.stats.soured,amt:t.stats.inspect,abzug:t.abzug,kasse:save.taler,kauf,kosten,
          altbestand:Object.values(save.stock).flat().length,posten:t.posten,bonus:t.extra,level:save.level});
        if(!drag)assert.equal(save.stars,0);
        if(save.stars>=30&&save.upgrades.h_leitung)break;
      }
      const ab=ziel=>verlauf.find(z=>z.sterne>=ziel)?.d??null;
      const leitung=verlauf.find(z=>z.kauf.some(([k])=>k==='h_leitung'))?.d??null;
      folgen.push({art,i,karte:ab(20),dreissig:ab(30),leitung,verlauf});
      if(drag)assert.ok(ab(30)&&leitung);
      else {
        const neu=state.previewSave(save);
        assert.equal(neu.day,31);
        assert.equal(neu.stars,0);
        assert.equal(neu.sahne,0);
        assert.equal(neu.stadt,0);
        assert.equal(neu.taler,0);
      }
      writeFileSync(out+'/kampagnen.json',JSON.stringify(folgen,null,2));
      if(stadtziel>0 && drag){
        // Am Ende der Serie alle vorhandenen Überschüsse anbieten. Die Übertragung
        // erst zum Kauf ausführen, bis dahin bleiben Bestände und Kasse im Laden.
        const stand=()=>{
          const abgabe=payoutOf(save.taler,cfg.MODES.hof.cost).give;
          return {ladentaler:save.taler,stadt:save.stadt,abgabe,fehlt:Math.max(0,stadtziel-save.stadt-abgabe)};
        };
        const tage=[stand()];
        for(let d=verlauf.length+1;tage.at(-1).fehlt&&d<=36;d++){
          tag(p,310021+73*i+d*137);
          tage.push(stand());
        }
        nachspiel.push({art,i,stadtziel,beiStern30:verlauf.length,tage});
        writeFileSync(out+'/dorfladen.json',JSON.stringify(nachspiel,null,2));
      }
      console.log(art,i,ab(20),ab(30),leitung);
    }
  }
  const tage=[];
  for(let i=0;i<n;i++){
    for(const p of profile){
      vorbereiten(p);
      const t=tag(p,210021+i*73);
      tage.push(t);
    }
    writeFileSync(out+'/modell.jsonl',tage.map(t=>JSON.stringify(t)).join('\n')+'\n');
    console.log(tage.length,'Einzelschichten');
  }
  // Gleicher Supermarkt, gleiche Helfer und Lieferungen. Nur das eigene Kassieren kommt hinzu.
  const gemeinsam=[];
  const auto=profile.find(p=>p.id==='marktMax-auto');
  for(const t of tage.filter(t=>t.id===auto.id)){
    const p={...auto,nurKasse:true,serve:0.35};
    vorbereiten(p);
    const hand=tag(p,t.seed);
    assert.ok(Object.keys(hand.aktionen).every(k=>k==='serve'));
    gemeinsam.push({seed:t.seed,auto:t.netto,mitHand:hand.netto,autoVerkauf:t.stats.served,
      mitHandVerkauf:hand.stats.served,selbst:hand.stats.served-hand.stats.kasse});
  }
  writeFileSync(out+'/mitkassieren.json',JSON.stringify(gemeinsam,null,2));
  if(existsSync(out+'/tage.jsonl')){
    const browser=readFileSync(out+'/tage.jsonl','utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l));
    const test=[];
    for(const aktuell of browser){
      const modell=tage.find(t=>t.id===aktuell.id&&t.seed===aktuell.seed);
      if(!modell)continue;
      test.push({id:aktuell.id,seed:aktuell.seed,browser:aktuell.netto,modell:modell.netto,amt:[aktuell.stats.inspect,modell.stats.inspect],verkauf:[aktuell.stats.served,modell.stats.served]});
    }
    writeFileSync(out+'/vergleich.json',JSON.stringify(test,null,2));
    console.log('Identisches Netto bei',test.filter(z=>z.browser===z.modell).length,'von',test.length,'Browserfällen');
  }
  // Gleiche Ware bei vorhandener Kassenkraft: erst selbst tippen, dann die Helferin bedienen lassen.
  for(const ort of cfg.MODE_ORDER)for(const schutz of [false,true]){
    const p={...profile.find(z=>z.id==='marktMax-passiv'),mode:ort,upgrades:{h_kasse:3},schutz};
    vorbereiten(p);
    tag(p,22321,s=>{
      const sh=s.shelves[0], ware=sh.product;
      const bestellung=()=>{
        const it=new Item(s,0,0,ware,4,false,false);
        Object.assign(it,{st:'shelf',shelf:sh});
        sh.items.push(it);
        const o=s.addOrder({kind:'normal',slot:0,pay:100,max:10,patience:5,counts:[[ware,1]],face:'c_01'});
        o.ready=true;
        return o;
      };
      const a=bestellung();
      s.tryServe(a);
      const hand=s.stats.earned;
      assert.equal(hand,100+25+15+(schutz?15:0));
      assert.equal(s.stats.kasse,0);
      GameScene.prototype.tryServe.call(s,a,true);
      assert.equal(s.stats.kasse,0);
      bestellung();
      s.kasseIn=0;
      s.updateHelpers(0.04);
      const hilfe=s.stats.earned-hand;
      assert.equal(hilfe,100+25+(['hof','dorf'].includes(ort)?15:8)+(schutz?15:0));
      assert.equal(s.stats.served,2);
      assert.equal(s.stats.kasse,1);
      assert.equal(s.stats.wachgeld??0,schutz?30:0);
    });
  }
  // Tages-Challenge ohne Verkauf: nur das Ergebnis wandert zurück in den echten Spielstand.
  const p=profile.find(z=>z.id==='marktMax-passiv');
  vorbereiten(p);
  const vorher=structuredClone(save);
  laden('sondertag').startTages(laden('config/tages').tagesPlan('2026-12-24'));
  tag(p,22321,s=>{
    assert.equal(s.chalDate,'2026-12-24');
    s.earn(20);
    s.endDay();
    assert.equal(state.sandboxed(),false);
    assert.equal(save.tages.best.stars,0);
    assert.equal(save.tages.last.served,0);
    for(const k of ['mode','day','taler','stars','sahne','xp','stadt','level','stock','city','upgrades'])assert.deepEqual(save[k],vorher[k]);
  });
  console.log('Kassenkraft, Wachbonus und leere Tages-Challenge geprüft');
} finally { await paket.close(); }
