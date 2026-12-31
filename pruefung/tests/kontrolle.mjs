// URL=http://127.0.0.1:5173/ [BILDER=...] node tests/kontrolle.mjs [land|port|lang]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { rolldown } from 'rolldown';

// Reine Regeln. Die Farbreihenfolge und die Sammelgrenze gelten für jedes Fach einzeln.
const paket=await rolldown({input:'src/config/kontrolle.ts'});
const {output}=await paket.generate({format:'esm'});
await paket.close();
const { kontrollBefund, kontrollStufe }=await import('data:text/javascript;base64,'+Buffer.from(output[0].code).toString('base64'));
const ware=(life,st='shelf')=>({life,sour:life===0,st});
const fach=(...alter)=>({items:alter.map(t=>ware(t))});
assert.equal(kontrollBefund([fach(2,1,4,3,7,5)],[],[]).maengel,0);
assert.deepEqual(kontrollBefund([fach(0,1,3,5)],[],[]),{maengel:1,sauer:1,unsortiert:0,gehalten:false});
assert.deepEqual(kontrollBefund([fach(7,4,0,1),fach(7,3)],[ware(0,'drag')],[ware(0)]),
  {maengel:4,sauer:2,unsortiert:2,gehalten:true});
assert.equal(kontrollBefund([],[],[ware(0,'drag')]).gehalten,true);
// Seit 0.99.54 hängt der Satz am Markt und es gibt keine Talergrenze mehr: Hof und Dorf 10 % je Mangel bis 30 %, sonst 20 % bis 60 %.
for (const markt of ['hof','dorf','markt','bio','gross','feinkost','bahnhof']) for (const n of [0,1,2,3,4,10]) {
  const stufe=kontrollStufe(n,markt);
  const je=markt==='hof'||markt==='dorf'?10:20;
  assert.equal(stufe.inspectRate,je*Math.min(n,3));
  assert.equal(stufe.inspectIssues,n);
  assert.equal('inspectCap' in stufe,false);
}

const fmt=process.argv[2]||'land';
const [width,height]=({land:[1280,720],port:[720,1280],lang:[390,812]})[fmt];
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),
  args:[process.env.WEBGL?'--enable-unsafe-swiftshader':'--disable-webgl'],
});
const p=await browser.newPage({viewport:{width,height},hasTouch:height>width});
const fehler=[];
p.on('pageerror',e=>{fehler.push(e.message);console.error(e.stack?.slice(0,500));});
const foto=async name=>{
  if(!process.env.BILDER)return;
  mkdirSync(process.env.BILDER,{recursive:true});
  await p.screenshot({path:process.env.BILDER+'/'+fmt+'-'+name+'.png',timeout:90000});
};
try {
  await p.routeWebSocket('**',()=>{});
  await p.goto(process.env.URL||'http://127.0.0.1:5173/',{timeout:180000});
  await p.waitForFunction(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:180000});
  await p.evaluate(()=>{
    const g=__game,sv=__save(),s=g.scene.getScene('Game');
    g.loop.sleep();
    let t=performance.now(),now=Date.now();
    Date.now=()=>now;
    window.bild=(n=1)=>{
      for(let i=1;i<n;i++){now+=40;g.headlessStep(t+=40,40);}
      now+=40;g.step(t+=40,40);
    };
    Object.assign(sv,{started:true,day:26,stars:32,level:6,xp:2200,taler:350000,stadt:8000,news:15,know:15,seen:15,
      newSorts:[],wishSeen:true,tutDone:true,sound:0,music:0,hubSeen:true,umgebung:0,calm:true,eventDay:26,eventId:''});
    sv.story.prolog='gesehen';sv.story.handover=99;
    sv.lern.da=__lernen.LEKTIONEN.map(l=>l.id);
    sv.story.moments=[...sv.lern.da,'tag1','kauf','helfer','sortierer','sortierer-greift','wache','kontrolle-streng','letztes-herz'];
    sv.erfolge=[...__schmuck.erfolgeIds];sv.look.peek=sv.look.told=99;
    sv.funde.waren=__funde.ALBUM_WAREN.map(w=>w.id);sv.funde.warenSeen=[...sv.funde.waren];
    sv.sammeln.blatt=__sammeln.BLAETTER.map(b=>b.id);
    sv.schoenSeen=sv.heuteSeen=true;
    const init=JSON.stringify(sv);
    window.s=s;
    window.laden=(lang,mode)=>{
      Object.assign(sv,JSON.parse(init),{lang,mode});
      const ware={hof:'vollmilch',markt:'hmilch',bahnhof:'frischmilch',bio:'heumilch'}[mode];
      sv.miles=[mode+'-sterne'];
      sv.stock={[ware]:[7,2,4,8]};
      g.scene.getScene(g.scene.isActive('Menu')?'Menu':'Shop').scene.start('Game',{});
      bild(6);
      for(let i=0;i<8&&s.startOpen;i++)s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input)?.emit('pointerdown',g.input.activePointer);
      if(!s.running)throw Error('Schicht nicht gestartet '+s.startOpen+' '+s.talkNow);
      s.orderIn=s.vorIn=s.deliveryIn=s.testIn=s.tickIn=9999;
      s.event=s.event2=null;s.visitAt=Infinity;
      s.inspectAt=90-s.timeLeft+10;
      const fach=s.shelves.find(q=>q.product.id===ware);
      s.sourLook(fach.items[3]);
      s.refreshShelf(fach);
      bild(10);
      return { vorschau:s.inspectInfo.text, breite:s.inspectInfo.displayWidth };
    };
  });
  for (const [lang,markt,aktion,satz,umsatz] of [
    ['de','hof','sortieren',10,1029],
    ['en','markt','lassen',40,20009],
    ['es','bio','wegwerfen',0,123],
    ['ru','bahnhof','halten',60,100000],
  ]) {
    const hinweis=await p.evaluate(([lang,markt])=>laden(lang,markt),[lang,markt]);
    assert.match(hinweis.vorschau,markt==='hof'?/−20/:/−40/);
    assert.doesNotMatch(hinweis.vorschau,/max|máx|до /);
    assert.ok(hinweis.breite<=(width<height?451:333));
    await foto(lang+'-warnung');
    const ergebnis=await p.evaluate(({aktion,umsatz})=>{
      const fach=s.shelves.find(q=>q.items.length);
      if(aktion==='sortieren'||aktion==='wegwerfen') {
        fach.items.sort((a,b)=>a.life-b.life);
        if(aktion==='wegwerfen')fach.items.shift().destroy();
        s.relayout(fach);
      } else if(aktion==='halten'){
        const ware=fach.items.pop();
        ware.st='drag';s.hand=[ware];
        s.sourLook(fach.items[2]);
      }
      bild(8);
      const vorschau=s.inspectInfo.text;
      s.inspectLeft=.01;
      bild(2);
      const wartet=s.stats.inspect===0;
      if(wartet)bild(125);
      const a=s.stats;
      const bonus=a.earned;
      s.earn(umsatz);
      const urteil=s.inspectInfo.text;
      const vorher=__save().taler;
      // Das Urteil ist endgültig, auch wenn am Abend inzwischen aufgeräumt wurde.
      for(const q of s.shelves)q.items=q.items.filter(i=>!i.sour);
      s.hand=[];
      s.endDay();
      return {satz:a.inspectRate,grenze:a.inspectCap,abzug:a.inspectCut,inspect:a.inspect,bonus,wartet,urteil,vorschau,morgen:s.dayStart.taler,vorher,
        differenz:__save().taler-vorher,rest:a.bonus+Math.max(a.seal,0)+Math.max(a.contract||0,0)+Math.max(a.ripePrize||0,0)-a.rent-a.untidy-a.penalty};
    },{aktion,umsatz});
    assert.equal(ergebnis.satz,satz);
    assert.equal(ergebnis.grenze,undefined);
    // Vom echten Tagesgewinn nach Bonus, Miete und Strafen, nie vom Ersparten.
    const gewinn=ergebnis.vorher+ergebnis.rest-ergebnis.morgen;
    assert.equal(ergebnis.abzug,Math.floor(Math.max(0,gewinn)*satz/100));
    assert.ok(ergebnis.abzug<=Math.max(0,gewinn)*.6);
    if(satz)assert.ok(ergebnis.abzug>0,'der Abzug ist spürbar');
    assert.equal(ergebnis.bonus>0,satz===0);
    assert.equal(ergebnis.inspect,satz?-1:1);
    assert.equal(ergebnis.wartet,aktion==='halten');
    assert.equal(ergebnis.differenz,ergebnis.rest-ergebnis.abzug);
    if(satz)assert.ok(ergebnis.vorschau.includes('−'+satz));
    const bon=await p.evaluate(()=>{
      bild(130);
      const shop=__game.scene.getScene('Shop');
      shop.feier.zeigeAlles();
      bild(12);
      return shop.children.list.filter(o=>o.type==='Text'&&o.depth>=5000).map(o=>o.text);
    });
    if(satz){
      assert.ok(bon.includes('−'+ergebnis.abzug));
      assert.ok(bon.includes(ergebnis.urteil));
    }
    await foto(lang+'-bon');
    console.log(fmt,lang,markt,ergebnis.vorschau,ergebnis.abzug);
  }
  // Eine Drehung baut den Laden neu auf. Kombo, Tafel und danach das Schild der Kontrolle stehen sofort wieder da.
  const gedreht=await p.evaluate(()=>{
    laden('de','hof');
    const kombo=()=>[s.comboText.text,s.comboText.visible];
    const drehen=()=>{s.turn();bild(3);};
    s.combo=5;s.comboLeft=s.comboWindow=600;
    bild(2);
    const vorher=kombo();
    drehen();
    const mitTafel={kombo:kombo(),tafel:!!s.inspectBox?.visible,satz:s.inspectInfo.text};
    s.inspectLeft=.01;
    bild(150);
    const schild=()=>s.kontrollschild?.visible?s.kontrollschild.list.at(-1).text:'';
    const danach=[kombo(),schild()];
    drehen();
    return {vorher,mitTafel,danach,nochmal:[kombo(),schild()]};
  });
  assert.deepEqual(gedreht.vorher,['Kombo ×5',true]);
  assert.deepEqual(gedreht.mitTafel.kombo,gedreht.vorher,'Kombo nach der Drehung');
  assert.ok(gedreht.mitTafel.tafel&&gedreht.mitTafel.satz,'Kontroll-Tafel nach der Drehung');
  assert.deepEqual(gedreht.danach[0],gedreht.vorher);
  assert.match(gedreht.danach[1],/−20/);
  assert.deepEqual(gedreht.nochmal,gedreht.danach,'Kombo und Schild nach der zweiten Drehung');
  assert.deepEqual(await p.evaluate(()=>[...__i18n.missing].filter(k=>/Kontrolle|Mängel|Sauer \{|Amt|Tonne ·|Alles in Ordnung/.test(k))),[]);
  assert.deepEqual(await p.evaluate(()=>__i18n.checkTable().filter(k=>/Kontrolle|Mängel|Sauer \{|Amt|Tonne ·|Alles in Ordnung/.test(k))),[]);
  assert.deepEqual(fehler,[]);
} finally { await browser.close(); }
