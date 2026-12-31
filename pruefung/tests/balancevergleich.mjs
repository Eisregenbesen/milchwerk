// Node 24. Im entpackten Messpaket mit "node balancevergleich.mjs ." starten.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root=process.argv[2]??'.';
const read=p=>readFileSync(join(root,p),'utf8').trim();
const rows=p=>read(p).split('\n').map(l=>JSON.parse(l));
const key=x=>x.id+'_'+x.seed;
const art=x=>x.id.slice(x.id.indexOf('-')+1);
const markt=x=>x.id.split('-')[0];
const spaet=x=>['markt','bio','gross','feinkost','bahnhof'].includes(markt(x));
const gruppe=(l,p)=>l.filter(x=>art(x)===p && markt(x)!=='ersterTag');
const gruppen=(l,f)=>Object.groupBy(l,f);
const zahl=(x,k)=>x[k]??x.stats[k]??0;
const sum=(l,f)=>l.reduce((s,x)=>s+f(x),0);
const gesamt=(l,k)=>sum(l,x=>Number(zahl(x,k)));
const rund=x=>Math.round(x*10)/10;
const median=l=>{
  const a=[...l].sort((a,b)=>a-b);
  return rund((a[Math.floor((l.length-1)/2)]+a[Math.floor(l.length/2)])/2);
};
const gleich=x=>[x.netto,x.stadtDelta,x.stats.served,x.stats.closed,x.stats.wrong,x.stats.stars];
function pruefe(x) {
  const a=x.stats;
  assert.equal(x.netto,a.earned+x.extra-x.abzug);
  assert.equal(x.stadtDelta,a.stadt);
  assert.equal(a.wrong,x.aktionen.fehlgriff??0);
  assert.equal(x.schutzRest,0);
  if(x.verkauf) assert.equal(a.served,x.verkauf.length);
  if(a.inspect>=0) assert.equal(a.inspectCut,0);
  assert.equal(Object.values(x.posten).reduce((s,n)=>s+n,0),a.earned);
  if(!a.served) assert.deepEqual([a.stars,a.bonus,a.crates??0],[0,0,0]);
}
// Auch die Messpakete des Vergleichs 0.99.22 → 0.99.23 bleiben lesbar.
const aktuell=readdirSync(root).includes('bioneu');
const kueche=readdirSync(root).includes('feinneu');
const flott=readdirSync(join(root,'alt')).includes('feinneu');
const mobil=readdirSync(join(root,'alt')).includes('zughand');
const version=mobil?'0.99.27':flott?'0.99.26':kueche?'0.99.25':aktuell?'0.99.24':'0.99.23';
const basisVersion=mobil?'0.99.26':flott?'0.99.25':kueche?'0.99.24':aktuell?'0.99.23':'0.99.22';
function reihe(name,alt=false) {
  const pfad=alt?'alt':'';
  const dateien=readdirSync(join(root,pfad)).filter(n=>new RegExp('^'+name+'[0-9]*$').test(n)).sort();
  assert.ok(dateien.length,name);
  const plan=JSON.parse(read(join(pfad,dateien[0],'plan.json')));
  const daten=dateien.flatMap(n=>rows(join(pfad,n,'tage.jsonl')));
  const index=new Map(daten.map(x=>[key(x),x]));
  assert.equal(index.size,daten.length,'Doppelter Startwert in '+name);
  assert.equal(index.size,plan.profile.length*plan.n,'Unvollständig in '+name);
  const liste=[];
  const vorher=alt || ['handalt','referenz','bioalt','feinalt'].includes(name);
  assert.equal(plan.version,vorher?basisVersion:version);
  for(const d of dateien){
    const teil=JSON.parse(read(join(pfad,d,'plan.json')));
    assert.deepEqual(teil.profile,plan.profile);
    assert.equal(teil.version,plan.version);
    assert.equal(teil.n,plan.n);
    assert.equal(teil.start,plan.start);
    if(mobil) assert.equal(teil.zug,name==='zug' || name==='zughand','Pendlerprofil in '+name);
  }
  for(const p of plan.profile) for(let j=0;j<plan.n;j++) {
    const k=key({id:p.id,seed:210021+((plan.start??0)+j)*73});
    const x=index.get(k);
    assert.ok(x,k);
    assert.equal(x.stats.karte??'',p.eventId);
    pruefe(x);
    liste.push(x);
  }
  return liste;
}
const vor=reihe(aktuell?'abnahme':'neu',true), jetzt=reihe('abnahme'), altZusatz=reihe('zusatz',true), zusatz=reihe('zusatz');
const altZug=reihe(aktuell?'zug':'zugneu',true), zug=reihe('zug'), team=reihe('team');
const altSerie=rows('alt/schlussfolge/serien.jsonl'), serie=rows('schlussfolge/serien.jsonl');
const altHand=aktuell?reihe('handneu',true):reihe('handalt'), hand=reihe('handneu');
const prueflauf={};
function wiederhole(l,vergleich){
  const nachschlagen=new Map(vergleich.map(x=>[key(x),x]));
  for(const x of l) assert.deepEqual(gleich(x),gleich(nachschlagen.get(key(x))),key(x));
}
for(const [ordner,basis] of [['referenz',vor],['neu',jetzt],['serie',serie]]){
  if(!readdirSync(root).some(n=>new RegExp('^'+ordner+'[0-9]*$').test(n))) continue;
  const l=ordner==='serie'?rows('serie/serien.jsonl'):reihe(ordner);
  wiederhole(l,basis);
  if(flott && ordner==='neu'){
    const original=new Map(basis.map(x=>[key(x),x]));
    for(const x of l)assert.deepEqual(x,original.get(key(x)),key(x));
  }
  prueflauf[ordner==='serie'?'wiederholungSerie':ordner]=l;
}
wiederhole(gruppe(zusatz,'leitung'),jetzt);
for(const l of [altSerie,serie]){
  l.forEach(pruefe);
  for(const x of l.filter(x=>x.id==='passiv'))assert.deepEqual([x.sterne,x.kasse,x.stadt],[0,0,0]);
}
for(const x of [...jetzt,...zusatz,...zug,...team,...hand,...serie]){
  const a=x.stats;
  if(a.inspect<0){
    // Seit 0.99.54: Hof und Dorf 10 % je Mangel bis 30 %, sonst 20 % bis 60 %, vom Tagesgewinn und ohne Talergrenze.
    const mild=/^(hof|dorf|ersterTag)/.test(x.id);
    assert.equal(a.inspectRate,Math.min(mild?30:60,(mild?10:20)*a.inspectIssues));
    if(!a.closed)assert.equal(a.inspectCut,Math.floor(Math.max(0,x.netto+a.inspectCut)*a.inspectRate/100));
  }
  if(art(x)==='bauplan') assert.equal(a.wachhilfe?.plan,'bauernhaus');
  if(art(x).startsWith('stadt-'))assert.equal(x.einwohner,9603);
}
function daten(l) {
  const bedient=gesamt(l,'served'), verpasst=gesamt(l,'missed');
  const amt=l.map(x=>x.stats.inspectCut??0);
  return {n:l.length,bedient,verpasst,quote:bedient+verpasst?rund(bedient*100/(bedient+verpasst)):null,
    zu:gesamt(l,'closed'),minus:l.filter(x=>x.netto<0).length,sauer:gesamt(l,'soured'),sterne:gesamt(l,'stars'),
    netto:gesamt(l,'netto'),mittel:Math.round(gesamt(l,'netto')/l.length),stadt:gesamt(l,'stadtDelta'),
    amt:gesamt(l,'inspectCut'),durchgefallen:l.filter(x=>x.stats.inspect<0).length,max:Math.max(...amt),
    hoechstsatz:l.filter(x=>x.stats.inspectCut>0 && x.stats.inspectRate>=60).length,
    trinkgeldExtra:gesamt(l,'mehrTrinkgeld'),teile:l.filter(x=>x.stats.wachhilfe?.plan).length,minuten:sum(l,x=>x.stats.wachhilfe?.minuten??0)};
}
function je(l,f=art){
  return Object.fromEntries(Object.entries(gruppen(l,f)).map(([k,r])=>[k,daten(r)]));
}
// Bei Verlust in der Referenz ist ein prozentualer Zuwachs irreführend. Rohdifferenzen immer ausgeben.
function vergleich(l,basis,ref=art){
  const suche=new Map(basis.map(x=>[key(x),x]));
  const delta=[],prozent=[];
  for(const x of l){
    const y=suche.get(key({id:markt(x)+'-'+ref(x),seed:x.seed}));
    assert.ok(y,key(x));
    delta.push(x.netto-y.netto);
    if(y.netto>0)prozent.push(100*(x.netto/y.netto-1));
  }
  return {n:delta.length,positiv:prozent.length,medianProzent:prozent.length?median(prozent):null,medianTaler:median(delta),
    mehr:delta.filter(x=>x>0).length,gleich:delta.filter(x=>!x).length};
}
function paare(l,basis,ref=art){
  return Object.fromEntries(Object.entries(gruppen(l,art)).map(([k,r])=>[k,vergleich(r,basis,ref)]));
}
function folge(l){
  return Object.entries(gruppen(l,x=>x.id+'-'+x.i)).map(([name,r])=>{
    const erster=fn=>r.find(fn)?.d??null;
    return {name,tage:r.length,karte:erster(x=>x.karte),leitung:erster(x=>x.leitung),dreissig:erster(x=>x.sterne>=30),
      finanziert:erster(x=>x.stadt+x.abgabe>=3680),ausgaben:sum(r,x=>sum(x.kauf,k=>k[1]))};
  });
}
function stand(l,z,h,serien) {
  const spaete=l.filter(x=>markt(x)!=='ersterTag');
  const zehn=[...spaete.filter(x=>spaet(x)&&['einstieg','normal'].includes(art(x))),...h];
  assert.equal(new Set(zehn.map(key)).size,100);
  return {haupt:je(spaete),zusatz:je(z),alle:daten(l),stadt:daten(z.filter(x=>art(x).startsWith('stadt-'))),
    markt:je(spaete,x=>x.id),hand:je(zehn),jeLaden:je(zehn,x=>x.id),
    mitarbeit:vergleich(gruppe(l,'leitung'),l,()=>'auto'),
    mitarbeitStadt:vergleich(gruppe(z,'stadt-team'),z,()=>'stadt-auto'),
    tag:paare(spaete,l,()=>'leitung'),stadtvergleich:paare(z.filter(x=>art(x).startsWith('stadt-')),z,()=>'stadt-team'),
    einstieg:folge(serien)};
}
const reihen={vor,altZusatz,altZug,altSerie,altHand,jetzt,zusatz,zug,serie,team,hand,...prueflauf};
const ergebnis={anzahl:Object.fromEntries(Object.entries(reihen).map(([k,l])=>[k,l.length])),
  vorher:stand(vor,altZusatz,altHand,altSerie),nachher:stand(jetzt,zusatz,hand,serie),
  veraenderung:paare(jetzt,vor),stadt:paare(zusatz,altZusatz),bahn:paare(zug,altZug),
  team:je(team),stile:paare(team.filter(x=>art(x).startsWith('halb-')),team,()=>'halb-ausgleich')};
if(aktuell){
  const bioalt=kueche?reihe('bioneu',true):reihe('bioalt'),bioneu=reihe('bioneu'),altTeam=reihe('team',true);
  Object.assign(reihen,{altTeam,bioalt,bioneu});
  Object.assign(ergebnis.anzahl,{altTeam:altTeam.length,bioalt:bioalt.length,bioneu:bioneu.length});
  const bio=(a,h,b)=>{
    const l=[...a,...h,...b].filter(x=>/^bio-(normal|einstieg)$/.test(x.id));
    assert.equal(l.length,40);
    assert.equal(new Set(l.map(key)).size,40);
    return je(l);
  };
  ergebnis.biomarkt={vorher:bio(vor,altHand,bioalt),nachher:bio(jetzt,hand,bioneu)};
  if(mobil){
    const altZughand=reihe('zughand',true),zughand=reihe('zughand');
    assert.deepEqual(altZughand.map(key).sort(),zughand.map(key).sort());
    Object.assign(reihen,{altZughand,zughand});
    Object.assign(ergebnis.anzahl,{altZughand:altZughand.length,zughand:zughand.length});
    // Mit eigenem Zufallsstrom bleiben Zugzeiten und Pendlerkörbe vergleichbar,
    // obwohl jetzt weniger zufällige Ware auf den Wagen kommt.
    const bahn=(z,h,n)=>{
      const l=[...z,...h].filter(x=>/^bahnhof-(normal|einstieg)$/.test(x.id));
      assert.equal(l.length,2*n);
      assert.equal(new Set(l.map(key)).size,2*n);
      return Object.fromEntries(Object.entries(gruppen(l,art)).map(([k,f])=>[k,{
        ...daten(f),zuege:gesamt(f,'trainTotal'),geschafft:gesamt(f,'caught'),
        pendlerBedient:sum(f,x=>x.verkauf.filter(v=>v[0]==='pendler').length),
        pendlerVerpasst:sum(f,x=>x.verpasst.filter(v=>v[0]==='pendler').length),
        proMinute:rund(60*gesamt(f,'soured')/gesamt(f,'sek')),
      }]));
    };
    ergebnis.bahnhof={vorher:bahn(altZug,altZughand,20),nachher:bahn(zug,zughand,20)};
    ergebnis.bahnhofFreierLauf={vorher:bahn(vor,altHand,10),nachher:bahn(jetzt,hand,10)};
  }
  if(readdirSync(root).includes('anfang')){
    const anfang=reihe('anfang');
    ergebnis.anzahl.anfang=anfang.length;
    reihen.anfang=anfang;
    ergebnis.ersterTag=Object.fromEntries(Object.entries(gruppen(anfang,art)).map(([k,l])=>[k,{
      ...daten(l),kauf:l.filter(x=>x.netto>=100).length,drei:l.filter(x=>x.stats.stars===3).length,
      median:median(l.map(x=>x.netto)),minimum:Math.min(...l.map(x=>x.netto)),
    }]));
  }
  ergebnis.teamVorher=je(altTeam);
  ergebnis.teamProLaden=je(team,x=>x.id);
  // Bei gleichem Profil und Startwert die tatsächlich gespielten Kontrollfälle paaren.
  for(const [a,b] of [[vor,jetzt],[altZusatz,zusatz],[altZug,zug],[altTeam,team],[altHand,hand],[bioalt,bioneu]])
    assert.deepEqual(a.map(key).sort(),b.map(key).sort());
  if(kueche){
    const feinalt=flott?reihe('feinneu',true):reihe('feinalt'),feinneu=reihe('feinneu');
    Object.assign(reihen,{feinalt,feinneu});
    Object.assign(ergebnis.anzahl,{feinalt:feinalt.length,feinneu:feinneu.length});
    assert.deepEqual(feinalt.map(key).sort(),feinneu.map(key).sort());
    const fein=(a,h,b)=>{
      const l=[...a,...h,...b].filter(x=>/^feinkost-(normal|einstieg)$/.test(x.id));
      assert.equal(l.length,60);
      assert.equal(new Set(l.map(key)).size,60);
      return je(l);
    };
    ergebnis.feinkost={vorher:fein(vor,altHand,feinalt),nachher:fein(jetzt,hand,feinneu)};
    ergebnis.geraete=Object.entries(gruppen(serie,x=>x.id+'-'+x.i)).map(([name,tage])=>({
      name,kaeufe:tage.flatMap(t=>t.kauf.filter(([id])=>id.startsWith('g:')).map(([id,kosten])=>[t.d,id,kosten])),
      hergestellt:gesamt(tage,'made'),verkauft:gesamt(tage,'homemadeSold')}));
    if(readdirSync(root).includes('kuechen')){
      const kuechen=reihe('kuechen');
      reihen.kuechen=kuechen;
      ergebnis.anzahl.kuechen=kuechen.length;
      const gezielt=readdirSync(root).includes('gezielt')?reihe('gezielt'):[];
      if(gezielt.length){
        reihen.gezielt=gezielt;
        ergebnis.anzahl.gezielt=gezielt.length;
        assert.deepEqual(gezielt.map(x=>x.seed),gruppe(kuechen,'kueche0').map(x=>x.seed));
      }
      function kuechenwerte(faelle,referenz){
        const stufen=gruppen(faelle,art);
        assert.equal(gesamt(stufen.kueche0,'made'),0);
        assert.equal(gesamt(stufen.kueche0,'homemadeSold'),0);
        return Object.fromEntries(Object.entries(stufen).map(([k,l])=>[k,{
          ...daten(l),hergestellt:gesamt(l,'made'),verkauft:gesamt(l,'homemadeSold'),
          differenz:vergleich(l,referenz,()=>'kueche0'),
        }]));
      }
      ergebnis.kueche=kuechenwerte([...kuechen,...gezielt],kuechen);
      if(flott){
        const altKuechen=reihe('kuechen',true),altGezielt=reihe('gezielt',true);
        Object.assign(reihen,{altKuechen,altGezielt});
        Object.assign(ergebnis.anzahl,{altKuechen:altKuechen.length,altGezielt:altGezielt.length});
        assert.deepEqual([...altKuechen,...altGezielt].map(key).sort(),[...kuechen,...gezielt].map(key).sort());
        ergebnis.kuecheVorher=kuechenwerte([...altKuechen,...altGezielt],altKuechen);
        wiederhole(gruppe(kuechen,'kueche0'),altKuechen);
      }
      // Der vorhandene Hof mit allen drei Geräten liefert für dieselben Startwerte dieselben Ergebnisse.
      wiederhole(gruppe(jetzt,'normal').filter(x=>markt(x)==='hof').map(x=>({...x,id:'hof-kueche3'})),kuechen);
    }
    const altAnfang=reihe('anfang',true);
    reihen.altAnfang=altAnfang;
    ergebnis.anzahl.altAnfang=altAnfang.length;
    ergebnis.ersterTagVorher=je(altAnfang);
  }
  const a=new Map(vor.map(x=>[key(x),x]));
  const unveraendert=x=>mobil ? !['bio','bahnhof'].includes(markt(x)) || !x.stats.handZeit
    : flott ? !x.aktionen.cook && !a.get(key(x)).aktionen.cook && !(markt(x)==='feinkost' && x.stats.feinZeit)
    : kueche ? markt(x)!=='feinkost' : markt(x)!=='bio' && art(x)!=='frische' && !x.stats.karte?.includes('markt');
  const konstant=jetzt.filter(unveraendert);
  ergebnis.kontrollgruppe={anzahl:konstant.length,abweichungen:konstant.filter(x=>
    !gleich(x).every((n,i)=>n===gleich(a.get(key(x)))[i])).map(key)};
  if(mobil) {
    assert.deepEqual(ergebnis.kontrollgruppe.abweichungen,[]);
    ergebnis.identisch={};
    for (const [k,v] of [['jetzt','vor'],['zusatz','altZusatz'],['team','altTeam'],['zug','altZug'],['hand','altHand'],['feinneu','feinalt'],['anfang','altAnfang'],['kuechen','altKuechen'],['gezielt','altGezielt']]) {
      if(!reihen[k])continue;
      const kontrollen=reihen[k].filter(unveraendert);
      const ref=new Map(reihen[v].map(x=>[key(x),x]));
      for(const x of kontrollen)assert.deepEqual(x,ref.get(key(x)),k+' '+key(x));
      ergebnis.identisch[k]=kontrollen.length;
    }
  }
}
const csv=[['Reihe','Profil','Startwert','Tag','Sekunden','Netto Laden','Stadtanteil','Verdienst','Extras','Abzug','Kontrolle','Abzug Amt','Mängel','Satz %','Schließung %','Bedient','Kassenkraft','Verpasst','Sauer','Fehler','Sterne','Geschlossen','Wachgeld','Bauplan','Teil','Stufe','Produktionsminuten extra','Zuschlag %','Geduld %','Mehr Trinkgeld','Einwohner','Bio Geduld min %','Bio Geduld max %','Feinkost Geduld %','Hergestellt','Hausgemacht verkauft']];
for(const [k,l] of Object.entries(reihen)) for(const x of l){
  const a=x.stats,h=a.wachhilfe;
  csv.push([k,x.id,x.seed,x.d,x.sek,x.netto,x.stadtDelta,a.earned,x.extra,x.abzug,a.inspect,a.inspectCut,a.inspectIssues,a.inspectRate,a.ausfallProzent??'',a.served,a.kasse,a.missed,a.soured,a.wrong,a.stars,+a.closed,a.wachgeld,h?.plan,h?.chain,h?.tier,h?.minuten,a.kartenPlus===undefined?'':Math.round(a.kartenPlus*100),a.handZeit,a.mehrTrinkgeld,x.einwohner,a.bioZeit?.[0],a.bioZeit?.[1],a.feinZeit,a.made,a.homemadeSold]);
}
assert.equal(csv.length-1,Object.values(ergebnis.anzahl).reduce((a,b)=>a+b,0));
writeFileSync(join(root,'schichten.csv'),'\ufeff'+csv.map(r=>r.join(';').replace(/(\d)\.(\d)/g,'$1,$2')).join('\r\n')+'\r\n');
writeFileSync(join(root,'auswertung.json'),JSON.stringify(ergebnis,null,2)+'\n');
console.log(ergebnis.anzahl,csv.length-1,'Schichten geprüft');
