// Echte Schichten mit festem Zeitschritt, echten Verkäufen, Verderb, Ruf, Kontrolle und Feierabendbon.
// URL=http://127.0.0.1:5182/ AUSGABE=/tmp/laden N=2 GRENZE=28 node tests/schichtbilanz.mjs
// Reisen und Folgen (REISE, FOLGE) kaufen je Tag höchstens einen eigenen Ausbau, flinke und normale Spieler nehmen dazu jeden angebotenen
// Großandrang (seit 0.99.54), alle anderen nie. EIGEN=0 oder ANDRANG=0 lässt das weg, zum Vergleich.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { DAY_SECONDS, VERSION } from '../src/config.ts';
import { profile as normal } from './schichtfaelle.mjs';
const erweitert=!!process.env.MATRIX;
const profile=erweitert?(await import('./schichtmatrix.mjs')).auswahl:normal;
const teil=Number(process.env.TEIL??0), teile=Number(process.env.TEILE??1);
assert.ok(profile.length && teil>=0 && teil<teile);

const url = process.env.URL || 'http://127.0.0.1:5182/';
const n = Number(process.env.N || 1);
const start = Number(process.env.START ?? 0);
assert.ok(Number.isInteger(start) && start >= 0);
const grenze = Number(process.env.GRENZE || n*profile.length);
const out = process.env.AUSGABE || '/tmp/laden';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: ['--disable-webgl'],
});
const fehler = [];
try {
  const hoch=(process.env.BON40 || process.env.BON42) && process.env.HOCH==='1';
  const page = await browser.newPage({ viewport:hoch?{width:390,height:812}:{width:1280,height:720}, locale:'de-DE' });
  page.on('pageerror', e => { fehler.push(e.message); console.error(e); });
  await page.routeWebSocket('**', () => {});
  await page.addInitScript({path: fileURLToPath(new URL('testspieler.js', import.meta.url))});
  if(process.env.REISE && process.env.ZWISCHENSTAND) await page.addInitScript(stand=>{
    localStorage.setItem('milchwerk-save-v2',stand);
    const zeit=JSON.parse(stand).city.rampAt;
    Date.now=()=>zeit;
  },readFileSync(process.env.ZWISCHENSTAND,'utf8'));
  else if(process.env.REISE) await page.addInitScript(()=>{Date.now=()=>new Date(2026,6,6,9).getTime()});
  await page.goto(url, {timeout: 180000});
  if(process.env.REISE && process.env.ZWISCHENSTAND){
    // Nach dem Hof startet ein geladener Stand direkt auf der Stadtkarte.
    await page.waitForFunction(()=>['Menu','Map'].some(k=>window.__game?.scene.isActive(k))
      && !document.getElementById('start')?.getClientRects().length,null,{timeout:180000});
    await page.evaluate(()=>{if(__game.scene.isActive('Map'))__game.scene.getScene('Map').scene.start('Menu');});
  }
  await page.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length
    && Object.getPrototypeOf(window.__game.scene.getScene('Game')).__botHooked, null, {timeout:180000});
  // Die laufende Version kommt aus dem Menü der aufgerufenen Datei, auch beim Vergleich mit älteren Builds.
  const version=await page.evaluate(()=>window.__game.scene.getScene('Menu').children.list
    .map(o=>o.text?.match?.(/(?:^|\s)(\d+\.\d+\.\d+)$/)?.[1]).find(Boolean));
  if(process.env.PRUEFEN) assert.equal(version,VERSION);
  console.log('Menü',version??'ohne Versionsanzeige');
  const ort=process.env.ZUSATZ ? await (await import('./dauerstadt.mjs')).vollausbau() : null;
  await page.evaluate(({ort,zug,reise,alltag,stau,eigen,andrang}) => {
    const g = window.__game, sv = window.__save(), s = g.scene.getScene('Game');
    g.loop.stop();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    window.__city.cityClock.now = window.__fest.festClock.now = () => reise?new Date(Date.now()):new Date(2026,6,9,12);
    window.__fest.festClock.born = null;
    const init = JSON.stringify(sv);
    const schritt = () => { jetzt += 40; g.headlessStep(t += 40,40); };
    // Nur Einführungstexte und der nachgelagerte Szenenwechsel entfallen.
    s.talk = () => {};
    s.scene.start = () => {};
    const orig = {};
    let quelle, posten, verkauf, verpasst;
    let stapel;
    if(stau){
      const anlegen=s.addOrder;
      s.addOrder=function(d){
        const offen=this.orders.filter(o=>o&&!o.ready);
        const zeit=Math.round((90-this.timeLeft)*10)/10;
        stapel.push([zeit,d.kind,offen.map(o=>o.kind),d.counts.reduce((sum,[,n])=>sum+n,0)]);
        return anlegen.call(this,d);
      };
    }
    const schliessen=s.closeOrder;
    s.closeOrder=function(o,...rest){
      if(o.patience<=0) verpasst.push([o.kind, o.needs.reduce((sum,n)=>sum+n.n,0), o.max]);
      return schliessen.call(this,o,...rest);
    };
    // Wie die Lieferungen bekommen Pendler für den Paarvergleich einen
    // eigenen Zufallsstrom. Die echte Auswahl der Waren bleibt erhalten.
    let startwert;
    if(zug) {
      const pendler=s.spawnPendler;
      s.spawnPendler=function(t){
        const alt=Math.random;
        let z=startwert+this.trains.indexOf(t)*2003+t.left*103;
        Math.random=()=>((z=(Math.imul(z,1664525)+1013904223)>>>0)/4294967296);
        try{return pendler.call(this,t);}finally{Math.random=alt;}
      };
    }
    const kassieren=s.tryServe;
    s.tryServe=function(o,auto=false){
      const vorher=this.stats.served;
      const wert=[o.kind,o.pay,!!auto,o.patience/o.max];
      const result=kassieren.call(this,o,auto);
      if(this.stats.served>vorher)verkauf.push(wert);
      return result;
    };
    for (const [m,k] of Object.entries({place:'regal',tryServe:'verkauf',collectEmpty:'pfand',bargain:'korb',updateInspection:'amt',waveOver:'zug'})) {
      orig[m] = s[m];
      s[m] = function(...args) {
        const alt = quelle; quelle = k;
        try { return orig[m].apply(this,args); } finally { quelle = alt; }
      };
    }
    const earn = s.earn;
    s.earn = function(n,...args) {
      posten[quelle] = (posten[quelle] || 0) + n;
      return earn.call(this,n,...args);
    };
    window.schritt=schritt;
    // Der erste offene eigene Ausbau im Regal, höchstens einer am Tag. Er darf nie mehr als sechs Zehntel der Kasse kosten: Miete und Ware gehen vor.
    window.eigenerKauf=tafel=>{
      if(!eigen)return [];
      tafel.sortiment();
      const a=Object.values(tafel.angebote).flat().find(o=>o.key.startsWith('u:e_')&&o.offen&&!o.fertig&&o.preis<=sv.taler*.6);
      const vor=sv.taler;
      if(!a||!a.kaufen())return [];
      if(vor-sv.taler!==a.preis)throw Error('Kaufpreis '+a.key);
      return [[a.key,a.preis]];
    };
    const nimmtAndrang=profil=>andrang&&['flink','normal'].includes(profil.art??profil.id);
    window.stunden = h => { jetzt += h * 3600000; };
    window.tag = (profil,seed,d=0) => {
      if(d===0 || d===1) {
        // Der Teamstil des Profils gehört zu plus. Der Einrichtungsstand heißt ebenfalls stil.
        const daten=structuredClone(profil);
        delete daten.stil;
        Object.assign(sv, JSON.parse(init), daten, { started:true, tutDone:true, sound:0, music:0, calm:true,
          seen:profil.know, news:profil.know, wishSeen:true, newSorts:[], stock:{}, hard:!!profil.hard });
        sv.miles = ['hof','dorf','markt','bio','gross','feinkost','bahnhof'].slice(0,profil.sahne/5).map(key=>key+'-sterne');
        if(profil.bauplan){
          // Das Holz für beide Pläne stammt aus dem Hof. Auch die älteren Filialen müssen im Spielstand existieren.
          sv.city.shipped=sv.miles.map(m=>m.split('-')[0]);
          for(const id of sv.city.shipped) if(id!==profil.mode)
            sv.shops[id]={taler:0,stars:32,level:6,upgrades:{},stock:{},tillAt:Date.now()};
          sv.city.plans=['kuhweide','bauernhaus'];
          sv.city.kampf.bauziel='bauernhaus';
        }
        if(profil.vollstadt){
          Object.assign(sv.city,structuredClone(ort.city),{werkLevel:10});
          sv.miles=sv.city.shipped.map(id=>id+'-sterne');
          for(const id of sv.city.shipped)if(id!==sv.mode)sv.shops[id]={
            taler:0,stars:32,level:6,upgrades:{...profil.upgrades},stock:{},tillAt:Date.now()};
          sv.stadt=8000000;
        }
        if(profil.werkSchicht){
          sv.city.werkBau=2;
          sv.city.werkProbe={ware:24,auftrag:3,gast:5};
        }
        sv.story.prolog = 'gesehen';
        sv.lern.da = window.__lernen.LEKTIONEN.filter(l => l.rank <= profil.know).map(l => l.id);
        sv.story.moments = [...sv.lern.da,'tag1','kauf','helfer','sortierer','sortierer-greift','wache'];
        sv.city.kampf.schutz = profil.schutz ? 1 : 0;
        if (profil.stil && sv.plus) {
          sv.plus.stil[profil.mode]=profil.stil;
          sv.plus.wachziel=profil.schutzart===profil.mode ? profil.mode : '';
          if(profil.invest) sv.plus.ausbau=['vitrine','markise','kurse','schauraum','arkaden'];
        }
      }
      if(d){
        sv.lern.da=window.__lernen.LEKTIONEN.filter(l=>l.rank<=sv.know).map(l=>l.id);
        sv.story.moments=[...new Set([...sv.story.moments,...sv.lern.da])];
        sv.seen=sv.news=sv.know;
        if(!alltag){sv.eventDay=sv.day; sv.eventId='';}
        sv.newSorts=[];
      }
      const vor = sv.taler, stadt = sv.stadt;
      window.__botCfg = { alltag, rat:!!window.jackiRat, takt:seed^0x65ce7a, zug:profil.drag, kasse:profil.serve, drag:profil.drag, serve:profil.serve, on:!!profil.drag, gezielt:!!profil.gezielt, fehlgriff:profil.fehlgriff, griffSeed:seed^0x9e3779b9 };
      window.__botStats.acts = {};
      s.__cd = profil.beginn ?? (alltag ? 1+(seed%19)/10 : 0.5);
      startwert=seed;
      let z = seed;
      Math.random = () => ((z = (Math.imul(z,1664525) + 1013904223) >>> 0) / 4294967296);
      quelle = 'sonst'; posten = {}; verkauf=[]; verpasst=[]; stapel=[];
      if (!g.scene.isActive('Game')) g.scene.getScene(d?'Shop':'Menu').scene.start('Game', {});
      else s.scene.restart({});
      for (let i=0;i<5;i++) schritt();
      for (let i=0;i<8 && s.startOpen;i++) {
        const knopf = s.children.list.find(o=>o.type==='Container' && o.depth===4002 && o.input);
        if (!knopf) break;
        if (d<0 && alltag && s.tisch && sv.eventDay!==sv.day) {
          const angebote=s.tisch.karten;
          // Nur angebotene Karten, ohne den Großandrang (nächster Schritt). Die Lernroute spielt häufiger einen ruhigen Tag.
          const aktiv=angebote.filter(k=>k.sicht.id && k.sicht.id!=='grossandrang');
          const reiz=profil.art==='risiko' ? 85 : 35;
          const wahl=aktiv.length && seed%100<reiz ? aktiv[seed%aktiv.length] : angebote.find(k=>!k.sicht.id);
          wahl?.box.emit('pointerdown',g.input.activePointer);
        }
        if (d && nimmtAndrang(profil)) s.tisch?.karten.find(k=>k.sicht.id==='grossandrang')?.box.emit('pointerdown',g.input.activePointer);
        knopf.emit('pointerdown',g.input.activePointer);
      }
      if (!s.running) throw Error(profil.id+' nicht gestartet '+s.startOpen+' '+s.talkNow);
      // Getrennte Zufallsströme des Spiels für Lieferungen, Bestellungen und Abstände, ohne Challenge-Modus.
      s.zSeed = seed;
      s.zFrom('tag',0);
      const dauer = s.timeLeft;
      for (let i=0;i<2800 && !s.ended;i++) schritt();
      if (!s.ended || window.__botErr) throw Error(profil.id+' '+s.talkNow+' '+s.timeLeft+' '+window.__botErr);
      const a = s.stats;
      // Seit 0.99.54 gilt die Vorauswahl nach einer Schließung in jedem Markt und für jede Karte, auch bei „Kniffelig“.
      if(a.marktRuhig && (!a.closed || !a.karte || sv.eventDay!==sv.day || sv.eventId!=='')) {
        throw Error('Vorauswahl beim Wiederholen passt nicht zur gespielten Schicht');
      }
      if(a.marktNetto && (sv.mode!=='markt' || a.stadt!==Math.max(0,Math.round((sv.taler-vor)/10)))) {
        throw Error('Stadtanteil stimmt nicht mit der Änderung der Ladenkasse überein');
      }
      // Den Großandrang spielt nur, wer ihn nehmen soll. Sonst steckt er im Vergleich ohne ihn trotzdem drin.
      if(a.karte==='grossandrang' && !(d && nimmtAndrang(profil))) throw Error('Großandrang gespielt, der nicht vorgesehen war: '+(profil.art??profil.id));
      if(profil.bauplan){
        const teile=sv.city.progress.bauernhaus?.reduce((a,b)=>a+b,0);
        if(teile!==1||a.wachhilfe?.plan!=='bauernhaus') throw Error('Viertelhilfe fehlt oder doppelt: '+profil.id+' '+JSON.stringify(a.wachhilfe));
      }
      if(a.served!==verkauf.length)throw Error('Unvollständige Verkaufsliste');
      if(profil.stil && s.betrieb && s.betrieb.wahl!==profil.stil)throw Error('Falscher Teamstil');
      if (window.__feier.nettoVon(a) !== sv.taler-vor) throw Error('Bon stimmt nicht mit Kassenstand überein');
      const extra = a.bonus + a.goalBonus + Math.max(0,a.seal) + Math.max(0,a.contract||0) + Math.max(0,a.ripePrize||0) + Math.max(0,a.andrangLohn||0);
      const abzug = (a.ausfall??0) + a.lost + a.rent + a.penalty + a.untidy + a.inspectCut + Math.max(0,-(a.andrangLohn||0));
      return {id:profil.id, seed, sek:Math.min(dauer,Math.round((dauer-s.timeLeft)*100)/100), netto:sv.taler-vor, stadtDelta:sv.stadt-stadt,
        extra,abzug,posten,verkauf,verpasst,...(stau?{stapel}:{}),einwohner:window.__city.cityBonus(sv.city).residents,
        cafes:s.cafes?.map(c=>[c.id,c.state]),aktionen:window.__botStats.acts,schutzRest:sv.city.kampf.schutz,stats:a};
    };
  },{ort,stau:!!process.env.STAU42,zug:!!process.env.ZUG,reise:!!process.env.REISE,alltag:!!process.env.ALLTAG,eigen:process.env.EIGEN!=='0',andrang:process.env.ANDRANG!=='0'});
  if(process.env.BON42){
    const profil=profile.find(t=>t.id==='markt-klasse-hand');
    assert(profil,'MATRIX=1 SUPERMARKT=1 SCHULPROBE=1 angeben');
    const info=await page.evaluate(profil=>{
      const start=i=>window.tag({...profil,werkSchicht:true},210021+73*i);
      // Im Hochformat ergeben sich andere Laufwege. Beide Formate brauchen einen echten vorzeitigen Schluss.
      let zu;
      for(let i=1250;i<1270;i++){
        zu=start(i);
        if(zu.stats.closed&&zu.stats.served>0)break;
      }
      const gestoppt=__save().city.werkProbe.gast;
      const t=start(1252),g=__game;
      const stand=__save().city.werkProbe.gast;
      const gespeichert=JSON.parse(localStorage.getItem('milchwerk-save-v2')).city.werkProbe.gast;
      g.scene.stop('Game');
      g.scene.start('Shop',t.stats);
      for(let j=0;j<90;j++)schritt();
      const shop=g.scene.getScene('Shop');
      shop.feier.zeigeAlles();
      for(let j=0;j<15;j++)schritt();
      g.renderer.snapshot(()=>{});
      g.scene.render(g.renderer);
      const texte=shop.children.list.filter(o=>o.type==='Text' && o.depth===5002);
      const zeile=texte.find(o=>o.text==='Generalprobe · Gäste');
      const wert=texte.find(o=>o.text.includes('Baukosten'));
      if(!zeile||!wert)throw Error('Zeile fehlt '+JSON.stringify(texte.map(o=>o.text)));
      return {seed:zu.seed,zu:zu.stats.closed,bedient:zu.stats.served,gestoppt,offen:!t.stats.closed,gaeste:t.stats.served,
        stand,gespeichert,bon:wert.text,abstand:wert.getBounds().left-zeile.getBounds().right};
    },profil);
    console.log(info);
    assert(info.zu && info.bedient>0 && info.gestoppt===5);
    assert(info.offen && info.gaeste>=10 && info.stand===15 && info.gespeichert===15);
    assert.match(info.bon,/−15.000/);
    assert(info.abstand>0);
    assert.deepEqual(fehler,[]);
    await page.screenshot({path:out+'/gaeste-'+(hoch?'hoch':'quer')+'.png'});
  }else if(process.env.BON40){
    const profil=profile.find(t=>t.id===(hoch?'markt-passiv':'markt-gezielt'));
    assert(profil,'MATRIX=1 und SUPERMARKT=1 angeben');
    const info=await page.evaluate(profil=>{
      const t=window.tag(profil,219516),g=__game;
      g.scene.stop('Game');
      g.scene.start('Shop',t.stats);
      for(let j=0;j<90;j++)schritt();
      const shop=g.scene.getScene('Shop');
      shop.feier.zeigeAlles();
      for(let j=0;j<15;j++)schritt();
      g.renderer.snapshot(()=>{});
      g.scene.render(g.renderer);
      const zeilen=shop.children.list.filter(o=>o.type==='Text' && o.depth===5002);
      const zeile=zeilen.find(o=>o.text==='Stadtkasse · 10 % vom Gewinn');
      if(!zeile)throw Error('Stadtanteil fehlt');
      const wert=zeilen.find(o=>o.y===zeile.y && o.x>zeile.x && o.originX===1);
      return {netto:t.netto,stadt:t.stadtDelta,bon:wert.text,abstand:wert.getBounds().left-zeile.getBounds().right};
    },profil);
    assert(hoch ? info.netto<0 : info.netto>0);
    assert.equal(info.stadt,Math.max(0,Math.round(info.netto/10)));
    assert.equal(info.bon,info.stadt?'+'+info.stadt:'0');
    assert(info.abstand>0);
    await page.screenshot({path:out+'/bon-'+(hoch?'hoch':'quer')+'.png'});
    assert.deepEqual(fehler,[]);
    console.log(profil.id,info);
  }else if(process.env.KARTENWIEDERHOLUNG){
    // Nach einer echten Schließung auf demselben Spieltag einmal erneut wählen,
    // dann ohne Eingriff starten. Das Kartenangebot bestimmt das Spiel selbst.
    const faelle=[['markt',false,true,26],['markt',true,false,26],['bio',false,false,26]];
    if(process.env.HITZE40)faelle.push(['bio',false,true,22],['bio',true,false,22]);
    for (const [mode,hard,ruhig,day] of faelle) {
      const fall=profile.find(p=>p.id===mode+'-einstieg');
      assert(fall,'MATRIX=1 ohne Filter verwenden');
      const liste=await page.evaluate(profil=>{
        const s=__game.scene.getScene('Game'),beginn=s.nimmKarte,liste=[];
        s.nimmKarte=function(){
          const stand=this.tisch.stand;
          const wahl=stand.filter(k=>k.an).map(k=>k.id);
          if(liste.length<2)this.tisch.karten[2].box.emit('pointerdown',__game.input.activePointer);
          liste.push({angebot:stand.map(k=>k.id),wahl});
          return beginn.call(this);
        };
        try {
          for(let i=0;i<3;i++){
            const x=window.tag(profil,211234+i,i?2:0).stats;
            Object.assign(liste[i],{zu:x.closed,karte:x.karte,ruhig:!!x.marktRuhig});
          }
          return liste;
        } finally {s.nimmKarte=beginn;}
      },{...fall,day,eventDay:day,hard,drag:0,fehlgriff:0,taler:90000});
      const angebot=liste[0].angebot,wahl=angebot[2];
      assert(wahl);
      if(day===22)assert(wahl.split('+').includes('hitze'));
      for (const [i,t] of liste.entries()){
        assert(t.zu);
        assert.deepEqual(t.angebot,angebot);
        assert.deepEqual(t.wahl,[i && !ruhig?wahl:'']);
        assert.equal(t.karte,i===2 && ruhig?'':wahl);
        assert.equal(t.ruhig,ruhig && i<2);
      }
      console.log(mode,hard?'Kniffelig':'Normal','· Wiederholung OK',liste.map(t=>t.karte||'ruhig'));
    }
    assert.deepEqual(fehler,[]);
  }else if(process.env.REISE){
    const { kampagne } = await import('./kampagne36.mjs');
    await kampagne(page,out,version);
    assert.deepEqual(fehler,[]);
  }else if(process.env.FOLGE){
    const {serien}=await import('./schichtserie.mjs');
    await serien(page,out,n);
    assert.deepEqual(fehler,[]);
  }else{
    const dir = out+'/tage.jsonl';
    writeFileSync(dir, '');
    writeFileSync(out+'/plan.json',JSON.stringify({ version,url,alltag:!!process.env.ALLTAG,n,start,grenze,profile,teil,teile,zug:!!process.env.ZUG,ort:ort?.info,basis:!!process.env.BASIS },null,2));
    let count=0;
    for (let i=0;i<n;i++) for (const profil of profile) {
      if(count>=grenze) break;
      if(count++%teile!==teil) continue;
      const seed = 210021+(i+start)*73;
      const t0 = Date.now();
      const tag = await page.evaluate(([profil,seed]) => window.tag(profil,seed),[profil,seed]);
      const a=tag.stats;
      // Seit 0.99.54: Kontrolle, Schließung und verfehlter Großandrang rechnen vom Tagesgewinn, und nur der höchste Satz zählt.
      {
        const SATZ={hof:0,dorf:20,markt:30,bio:40,gross:50,feinkost:50,bahnhof:60};
        const lohn=a.andrangLohn??0, weg=a.inspectCut+(a.ausfall??0)+Math.max(0,-lohn);
        const gewinn=tag.netto+weg-Math.max(0,lohn);
        const hoch=Math.max(a.inspect<0?a.inspectRate??0:0,a.closed?a.ausfallProzent??0:0,lohn<0||(a.karte==='grossandrang'&&a.stars<3&&!a.closed)?50:0);
        assert.equal(weg,Math.floor(Math.max(0,gewinn)*hoch/100));
        assert.ok(weg<=Math.max(0,gewinn)*.6);
        assert.ok(!(weg>0&&tag.netto<0),'kein Abzug führt in die Miesen');
        if(a.closed&&SATZ[profil.mode]){
          assert.ok([SATZ[profil.mode],SATZ[profil.mode]/2,50].includes(a.ausfallProzent));
          if(profil.mode==='bahnhof')assert.equal(a.stadt,0);
        } else assert.equal(a.ausfall,undefined);
      }
      if(!a.served){
        assert.equal(a.stars,0);
        assert.equal(a.bonus,0);
        assert.equal(a.crates??0,0);
      }
      assert.equal(tag.netto,a.earned+tag.extra-tag.abzug);
      assert.equal(Object.values(tag.posten).reduce((a,b)=>a+b,0), a.earned);
      assert.equal(tag.stadtDelta,a.stadt);
      assert.equal(tag.schutzRest,0);
      if (erweitert) {
        assert.equal(a.karte??'',profil.eventId);
        assert.equal(a.wrong,tag.aktionen.fehlgriff??0);
        if(!process.env.BASIS) assert.equal(a.wachart??'',profil.schutzart??'');
        assert.ok((a.gerettet??0)<=a.served);
        if(process.env.PRUEFEN){
          assert.equal(!!a.wachhilfe, a.wachart===profil.mode && a.stars>0 && !a.closed && !a.bankrupt);
          if(a.wachhilfe && !profil.bauplan) assert.equal(a.wachhilfe.minuten,5);
          if(a.inspect<0){
            const mild=['hof','dorf'].includes(profil.mode);
            assert.equal(a.inspectRate, Math.min(mild?30:60,(mild?10:20)*a.inspectIssues));
            assert.equal(a.inspectCap, undefined);
          } else assert.equal(a.inspectCut,0);
          const spaet = !['hof','dorf'].includes(profil.mode);
          const sortierer=['milch','drinks','kuehl'].filter(id=>profil.upgrades['s_'+id]).length;
          const hilfe=spaet && !profil.hard ? Math.max(0,Math.min(1,(a.rank-5)/6))*(3-sortierer)/3 : 0;
          assert.equal(a.handZeit??0,Math.round(hilfe*25));
          if(['0.99.25','0.99.26','0.99.27','0.99.28','0.99.29'].includes(version))assert.equal(a.feinZeit,profil.mode==='feinkost' && hilfe ? Math.round(30*hilfe) : undefined);
          assert.deepEqual(a.bioZeit,profil.mode==='bio' && hilfe ? [Math.round(10*hilfe),Math.round(30*hilfe)] : undefined);
          // Nur Aufträge, die auch die Kassenkraft auf ihrer aktuellen Stufe bedienen kann.
          const kasse=profil.upgrades.h_kasse??0;
          const arten=['normal','schnell','stamm','eil','noergler','schnapper','wunsch','bio','kenner','pendler'];
          const mehr=spaet && profil.upgrades.h_leitung ? tag.verkauf.reduce((sum,[art,preis,auto,rest])=>{
            const moeglich=kasse>=3 || arten.slice(0,[0,3,10][kasse]).includes(art);
            return sum+(!auto && moeglich?Math.round(preis*.3*rest)-Math.round(preis*.15*rest):0);
          },0) : 0;
          assert.equal(a.mehrTrinkgeld??0,mehr);
        }
      } else assert.equal(a.wachgeld!==undefined,profil.schutz);
      assert.equal(a.closed,tag.sek<DAY_SECONDS);
      assert.deepEqual(fehler,[]);
      appendFileSync(dir, JSON.stringify(tag)+'\n');
      console.log(i,profil.id,tag.netto,a.stadt,a.stars,a.served,tag.sek,Date.now()-t0+'ms');
    }
  }
} finally { await browser.close(); }
