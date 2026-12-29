// AUSGABE=... node tests/bilanz40.mjs nach den Browserläufen aus der README.
// Gemessen werden die tatsächlichen Kassenbewegungen im Spiel, ohne nachträgliche Modellrechnung.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dir=process.env.AUSGABE;
const lese=p=>readFileSync(join(dir,p),'utf8').trim();
const daten=p=>JSON.parse(lese(p));
const zeilen=p=>lese(p).split('\n').map(s=>JSON.parse(s));
const csv=(name,rows)=>writeFileSync(join(dir,name+'.csv'),'\uFEFF'+rows.map(r=>r.join(';')).join('\r\n')+'\r\n');
const summiere=(liste,f)=>liste.reduce((n,x)=>n+Number(f(x)),0);
const probe=!!process.env.PROBE42;
const filialen=probe||!!process.env.FILIALEN41;
const versionen=probe?{alt:'0.99.41',neu:'0.99.42'}:filialen?{alt:'0.99.40',neu:'0.99.41'}:{alt:'0.99.39',neu:'0.99.40'};
const ausgabe={schichten:0,paare:0,gleich:0,einzel:{},gruppen:{},folgen:[],kassen:{},reisen:[]};

function zahlen(liste){
  const k=liste.map(t=>t.netto).sort((a,b)=>a-b);
  const sum=f=>summiere(liste,f);
  const median=(k[Math.floor((k.length-1)/2)]+k[Math.floor(k.length/2)])/2;
  return {tage:k.length,median,netto:sum(t=>t.netto),verlust:sum(t=>t.netto<0),
    zu:sum(t=>t.stats.closed),sterne:sum(t=>t.stats.stars),bedient:sum(t=>t.stats.served),
    verpasst:sum(t=>t.stats.missed),sauer:sum(t=>t.stats.soured),stadt:sum(t=>t.stadtDelta)};
}
function ergebnis(paare) {
  return {alt:zahlen(paare.map(p=>p.alt)),neu:zahlen(paare.map(p=>p.neu)),
    vermiedeneVerluste:summiere(paare,p=>p.alt.netto<0 && p.neu.netto>=0),
    neueVerluste:summiere(paare,p=>p.alt.netto>=0 && p.neu.netto<0),
    besser:summiere(paare,p=>p.neu.netto>p.alt.netto),schlechter:summiere(paare,p=>p.neu.netto<p.alt.netto)};
}
function ohneStadt(t){
  const {stadtDelta,stats:{stadt,marktNetto,...stats},...tag}=t;
  return {...tag,stats};
}
const felder=['Ladengewinn','Früh geschlossen','Sterne','Bedient','Verpasst','Verdorben','Stadtanteil'];
const werte=t=>[t.netto,Number(t.stats.closed),t.stats.stars,t.stats.served,t.stats.missed,t.stats.soured,t.stadtDelta];
const tage=[['Test','Profil','Startwert',...Object.values(versionen).flatMap(v=>felder.map(k=>k+' '+v))]];
const alle=[];
for(const [teil,n] of Object.entries({'':360,probe:48,sonder:130,team:30,hitze:150,blind:90,tempo:40,...(filialen?{klasse:200,extra:45}:{}),...(probe?{neuwerte:120}:{})})){
  const [alt,neu]=Object.entries(versionen).map(([v,version])=>{
    const {version:ist,url,...plan}=daten(v+teil+'/plan.json');
    assert.equal(ist,version);
    const liste=zeilen(v+teil+'/tage.jsonl');
    assert(plan.alltag && plan.zug && plan.n*plan.profile.length===n);
    assert.equal(liste.length,n);
    return {plan,liste};
  });
  assert.deepEqual(alt.plan,neu.plan);
  const paare=alt.liste.map((a,i)=>{
    const b=neu.liste[i],plan=alt.plan,p=plan.profile[i%plan.profile.length];
    assert.equal(a.id,p.id);assert.equal(b.id,a.id);assert.equal(b.seed,a.seed);
    assert.equal(a.seed,210021+73*(plan.start+Math.floor(i/plan.profile.length)));
    const id=a.id+' '+a.seed;
    if(filialen){
      if(probe && p.id!=='markt-klasse-hand')assert.deepEqual(a,b,id);
      if(p.mode==='markt')for(const t of [a,b])assert.equal(t.stadtDelta,Math.max(0,Math.round(t.netto/10)),id);
      if(p.mode!=='markt'||p.eventId!=='schule+hitze'||!p.drag||p.hard)assert.deepEqual(a,b,id);
    }else if(p.mode==='markt'){
      assert(b.stats.marktNetto,id);
      assert.equal(b.stadtDelta,Math.max(0,Math.round(b.netto/10)),id);
      // Außerhalb der Hitzewelle ändert sich nur der Stadtanteil. Das gilt auch
      // bei voller Automatik, ohne Eingabe und auf Kniffelig.
      if(!p.eventId.includes('hitze') || !p.drag || p.hard || a.id==='markt-karte-hitze'){
        assert.deepEqual(ohneStadt(a),ohneStadt(b),id);
      }
    } else assert.deepEqual(a,b,id);
    if(teil==='' && a.netto===b.netto)ausgabe.gleich++;
    tage.push([teil||'alle',a.id,a.seed,...werte(a),...werte(b)]);
    return {alt:a,neu:b,teil};
  });
  alle.push(...paare);
  const gruppen=Object.groupBy(paare,p=>p.alt.id);
  ausgabe.einzel[teil||'alle']={gesamt:ergebnis(paare),profile:Object.fromEntries(Object.entries(gruppen).map(([k,p])=>[k,ergebnis(p)]))};
}
ausgabe.paare=alle.length;
ausgabe.schichten+=alle.length*2;
const gruppen={
  ohne:['langsam-hitze','hitze-ohne'],team:['dispo-hitze','hitze-team'],schule:['dispo-schule+hitze','hitze-schule']
};
for(const [gruppe,ids] of Object.entries(gruppen)){
  const paare=alle.filter(p=>ids.some(k=>'markt-'+k===p.alt.id));
  assert.equal(paare.length,70);
  ausgabe.gruppen[gruppe]=ergebnis(paare);
}
const langsam=alle.filter(p=>Object.values(gruppen).flat().includes(p.alt.id.slice(6)));
assert.equal(langsam.length,210);
ausgabe.gruppen.langsam=ergebnis(langsam);
ausgabe.gruppen.ohneHitze=ergebnis(alle.filter(p=>['markt-hand','markt-dispo-ruhig'].includes(p.alt.id)&&p.teil==='hitze'));

if(filialen){
  const team=alle.filter(p=>['markt-klasse-team','markt-dispo-schule+hitze','markt-hitze-schule'].includes(p.alt.id));
  assert.equal(team.length,170);
  assert.equal(new Set(team.map(p=>p.alt.seed)).size,170);
  ausgabe.gruppen.schuleTeam=ergebnis(team);
  ausgabe.gruppen.schuleNeueFolgen=ergebnis(team.filter(p=>p.teil==='klasse'));
  assert.equal(ausgabe.gruppen.schuleNeueFolgen.alt.tage,100);
  ausgabe.gruppen.schuleHand=ergebnis(alle.filter(p=>p.alt.id==='markt-klasse-hand'));
  if(probe){
    const hand=alle.filter(p=>p.alt.id==='markt-klasse-hand');
    assert.equal(hand.length,220);
    assert.equal(new Set(hand.map(p=>p.alt.seed)).size,220);
    ausgabe.gruppen.handBekannt=ergebnis(hand.filter(p=>p.teil==='klasse'));
    ausgabe.gruppen.handZusatz=ergebnis(hand.filter(p=>p.teil==='neuwerte'));
    assert.equal(ausgabe.gruppen.handZusatz.neu.tage,120);
  }
}

function kasse(liste){
  const sum=f=>summiere(liste,f),automatisch=sum(t=>t.stadt),ueberwiesen=sum(t=>t.anStadt);
  return {schichten:liste.length,netto:sum(t=>t.netto),verlust:sum(t=>t.netto<0),zu:sum(t=>t.zu),
    sauer:sum(t=>t.sauer),automatisch,ueberwiesen,zusammen:automatisch+ueberwiesen,
    beiVerlust:sum(t=>t.netto<0?t.stadt:0)};
}
function pruefeTag(v,t){
  assert.equal(t.taler,t.vor+t.netto-summiere(t.gekauft,k=>k[1])-5*t.anStadt);
  if(v==='neu' && t.id==='markt')assert.equal(t.stadt,Math.max(0,Math.round(t.netto/10)));
}
const buchungen=[['Version','Folge','Nr','Schicht','Karte','Ladengewinn','Automatisch','Überwiesen','Stadtkasse','Sterne','Ladenkasse']];
for(const [v,version] of Object.entries(versionen)){
  const laeufe=[];
  for(const [ordner,seed] of [['serie',782501],['kontrolle',983769],['abschluss',1207943]]){
    const lauf=daten(v+ordner+'/marktserie.json');
    assert.equal(lauf.version,version);
    for(let i=0;i<3;i++){
      const folge=lauf.tage.filter(t=>t.i===i),ende=folge.at(-1);
      assert.equal(folge[0].vor,1500);
      assert(folge.length<=24 && (folge.length===24 || ende.taler<0));
      for(const [j,t] of folge.entries()){
        assert.equal(t.schicht,j+1);assert.equal(t.wert,seed+i*6553+(j+1)*137);
        if(j){
          const vorher=folge[j-1];
          assert.equal(t.vor,vorher.taler);
          assert.equal(t.stadtkasse,vorher.stadtkasse+t.stadt+t.anStadt);
          if(vorher.zu && vorher.karte)assert.equal(t.karte,'');
        }
        pruefeTag(v,t);
        buchungen.push([version,ordner,i+1,t.schicht,t.karte,t.netto,t.stadt,t.anStadt,t.stadtkasse,t.gesamt,t.taler]);
      }
      let nachlauf=null;
      if(!ende.fertig && ende.taler>=0){
        const weiter=daten(v+ordner+'weiter/marktserie.json');
        assert.equal(weiter.version,version);
        assert.deepEqual(weiter.tage.slice(0,24),folge);
        const extra=weiter.tage.slice(24);
        assert(extra.length>=1 && extra.length<=6);
        for(const t of extra)pruefeTag(v,t);
        nachlauf={tage:extra.length,ziel:extra.find(t=>t.fertig)?.schicht??null};
      }
      ausgabe.folgen.push({ordner,version,nr:i+1,sterne:ende.gesamt,taler:ende.taler,ziel:folge.find(t=>t.fertig)?.schicht??null,nachlauf,...kasse(folge)});
      laeufe.push(...folge);
    }
  }
  ausgabe.schichten+=laeufe.length;
  ausgabe.kassen[v]={};
  for(const n of [10,15,20,24]){
    const f=laeufe.filter(t=>t.schicht<=n);
    ausgabe.kassen[v][n]=kasse(f);
  }
  for(const [art,seed] of Object.entries({lernen:440377,langsam:605477,normal:310021,risiko:632017,
    ...(filialen?{normal8:310021,normal24:310021}:{})})){
    const r=daten(v+art+'/kampagne.json'),log=zeilen(v+art+'/verlauf.jsonl');
    assert.equal(r.art,art.replace(/\d+$/,''));
    if(art.startsWith('normal'))assert.equal(r.rhythmus??4,Number(art.slice(6)||4));assert.equal(r.seed,seed);assert.equal(r.version,version);
    const laden=log.filter(t=>t.id),besuche=log.filter(t=>t.markt);
    assert.equal(laden.length,r.tage);
    if(r.abbruch)assert(r.abbruch.taler<0 && laden.at(-1).taler===r.abbruch.taler);
    else assert(r.bilanz.length===7 && r.bilanz.at(-1).werk);
    for(const t of laden)pruefeTag(v,t);
    ausgabe.schichten+=r.tage;
    const markt=r.bilanz.find(t=>t.id==='markt');
    const einnahmen=summiere(laden,t=>t.stadt+t.anStadt)+summiere(besuche,t=>t.woche+t.verkauf+t.kassen+t.auftraege);
    const ausgaben=summiere(besuche,t=>t.bau+t.handel);
    const rest=r.abbruch?.stadtkasse??r.bilanz.at(-1).kasse;
    assert.equal(einnahmen-ausgaben,rest,v+art+' Stadtkasse');
    const davor=laden.filter(t=>['hof','dorf','markt'].includes(t.id));
    const bio=besuche.find(t=>t.gebaut.includes('markt_bio'));
    const halle=besuche.findIndex(t=>t.gebaut.includes('werk-2'));
    const ende=besuche.findIndex(t=>t.gebaut.includes('milchwerk'));
    const eroeffnung=besuche[ende]?.eroeffnung;
    if(probe&&!r.abbruch){
      assert(halle>=0&&ende>halle);
      const start=log.indexOf(besuche[halle]),kauf=log.indexOf(besuche[ende]);
      assert.equal(summiere(besuche.filter(t=>t.gebaut.some(k=>['werk-1','werk-2','milchwerk'].includes(k))),t=>t.bau),800000+besuche[ende].bau);
      if(v==='neu'){
        const {stand:{ware,auftrag,gast},preis}=eroeffnung;
        const bedient=summiere(log.slice(start+1,kauf).filter(t=>t.id&&!t.zu),t=>t.verkauft);
        assert.equal(gast,Math.min(15,bedient));
        assert.equal(preis,700000-15000*Number(ware===24)-15000*Number(auftrag===3)-15000*Number(gast===15));
        assert.equal(besuche[ende].bau,preis);
      }else assert.equal(besuche[ende].bau,700000);
    }
    ausgabe.reisen.push({art,version,stunden:summiere(r.bilanz,t=>t.stunden),schichten:r.tage,ende:r.abbruch?.id??'milchwerk',abbruch:r.abbruch,
      ...(probe&&ende>=0?{eroeffnung:eroeffnung??{preis:besuche[ende].bau},besucheAbHalle:ende-halle,
        stundenAbHalle:besuche[ende].h-besuche[halle].h}:{}),
      biomarkt:bio?{schichten:davor.length,markt:markt.tage,warten:markt.stunden,rest:bio.stadt}:null,
      supermarkt:kasse(laden.filter(t=>t.id==='markt')),laeden:kasse(laden),
      filialen:summiere(besuche,t=>t.kassen),auftraege:summiere(besuche,t=>t.auftraege),einnahmen,ausgaben,rest,
      stadtfest:r.bilanz.at(-1)?.feste||0});
  }
}
if(filialen && existsSync(join(dir,'alt-offline.json')) && existsSync(join(dir,'offline.json'))){
  const regeln=Object.entries(versionen).map(([v,version])=>{
    const t=daten(v==='alt'?'alt-offline.json':'offline.json');
    assert.equal(t.version,version);
    return [...t.verlauf,...t.ausbau,...t.hochbetrieb];
  });
  const vergleich=[['Filialen','Ausbau','Banken','Bankstufe','Straßen','Partner','Milchwerk','Hochbetrieb','Stunden','Abstand','Grundstunden',...Object.values(versionen)]];
  assert.equal(regeln[0].length,regeln[1].length);
  for(const [i,a] of regeln[0].entries()){
    const n=regeln[1][i];
    for(const k of Object.keys(a))if(!['raten','proStunde','kassen','gesamt'].includes(k))assert.deepEqual(a[k],n[k],k);
    assert(n.kassen<=a.kassen);
    assert.equal(a.gesamt-n.gesamt,a.kassen-n.kassen);
    if(a.rhythmus>=a.tillHours+8 || a.q<3)assert.equal(a.kassen,n.kassen);
    vergleich.push([a.q,a.ausbau,a.banken??0,a.stufe??1,+!!a.strassen,+!!a.partner,+!!a.werk,+!!a.hochbetrieb,a.stunden,a.rhythmus,a.tillHours,a.kassen,n.kassen]);
  }
  csv('filialen',vergleich);
}
const kassen=[['Version','Spielweise','Schichten','Ende','Schichten bis Biomarkt','Bauzeit ab Supermarkt (Stunden)','Anteil automatisch (Supermarkt)','Gewinn abgeführt (Supermarkt)','Anteil automatisch (alle)','Gewinn abgeführt (alle)','Filialkassen','Stadtaufträge','Einnahmen','Ausgaben','Rest','Simulierte Wartezeit (Stunden)']];
for(const r of ausgabe.reisen)kassen.push([r.version,r.art,r.schichten,r.ende,r.biomarkt?.schichten,r.biomarkt?.warten,
  r.supermarkt.automatisch,r.supermarkt.ueberwiesen,r.laeden.automatisch,r.laeden.ueberwiesen,r.filialen,r.auftraege,r.einnahmen,r.ausgaben,r.rest,r.stunden]);
ausgabe.zusatz=summiere(ausgabe.folgen,t=>t.nachlauf?.tage??0);
if(probe){
  kassen[0].push('Stadtbesuche ab Werkhalle','Simulierte Stunden ab Werkhalle','Letzte Rate','Stadtwaren','Stadtaufträge','Gäste');
  for(const [i,r] of ausgabe.reisen.entries()){
    const s=r.eroeffnung?.stand;
    kassen[i+1].push(r.besucheAbHalle,r.stundenAbHalle,r.eroeffnung?.preis,s?.ware,s?.auftrag,s?.gast);
  }
}
csv('spielreisen',kassen);
csv('vergleich',tage);
csv('stadtkasse',buchungen);
writeFileSync(join(dir,'bericht.json'),JSON.stringify(ausgabe,null,2)+'\n');
console.log(ausgabe.paare,'Paare,',ausgabe.folgen.length,'Supermarktverläufe und',ausgabe.reisen.length,'Spielreisen,',ausgabe.schichten,'Schichten');
