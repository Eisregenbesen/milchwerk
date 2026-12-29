// node tests/schichtauswertung.mjs /pfad/zu/den/entpackten/Messwerten
// Die Verzeichnisse dürfen je Reihe nummerierte Teile enthalten. Nie addieren,
// bevor alle Kombinationen aus Profil und Startwert genau einmal da sind.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2]||'/tmp/milchwerk';
const lese=p=>readFileSync(join(root,p),'utf8').trim();
const rows=p=>lese(p).split('\n').map(l=>JSON.parse(l));
const key=x=>x.id+'_'+x.seed;
function pruefe(x) {
  const a=x.stats;
  assert.equal(x.netto,a.earned+x.extra-x.abzug);
  assert.equal(x.stadtDelta,a.stadt);
  assert.equal(a.wrong,x.aktionen.fehlgriff??0);
  assert.equal(x.schutzRest,0);
  if(x.verkauf)assert.equal(a.served,x.verkauf.length);
}
function reihe(name) {
  const teile=readdirSync(root).filter(d=>new RegExp('^'+name+'[0-9]*$').test(d)).sort();
  const plan=JSON.parse(lese(teile[0]+'/plan.json'));
  const tage=teile.flatMap(d=>rows(d+'/tage.jsonl'));
  const buch=new Map(tage.map(x=>[key(x),x]));
  assert.equal(tage.length,plan.n*plan.profile.length);
  assert.equal(tage.length,buch.size);
  const geordnet=[];
  for(const p of plan.profile)for(let i=0;i<plan.n;i++){
    const x=buch.get(key({id:p.id,seed:210021+i*73}));
    assert.ok(x,p.id);pruefe(x);geordnet.push(x);
  }
  return geordnet;
}
const haupt=reihe('neu'), basis=reihe('basisvergleich'), zusatz=reihe('zusatz');
const bahn=reihe('zugneu'), alt=reihe('zugalt'), abnahme=reihe('abnahme');
const folge=rows('schlussfolge/serien.jsonl'), frueher=rows('kampagne/serien.jsonl');
const abgleich=x=>[key(x),x.netto,x.stadtDelta,x.stats.served,x.stats.closed,x.stats.wrong,x.stats.stars];
for(const x of folge)pruefe(x);
assert.deepEqual(folge.map(abgleich),frueher.map(abgleich));
for(const x of [...abnahme,...zusatz.filter(x=>x.id.endsWith('-leitung'))])
  assert.deepEqual(abgleich(x),abgleich(haupt.find(y=>key(y)===key(x))));
const teile=x=>x.id.split(/-(.*)/);
const sum=(l,fn)=>l.reduce((s,x)=>s+fn(x),0);
const gesamt=(l,k)=>sum(l,x=>x[k]??x.stats[k]??0);
const mdn=l=>[...l].sort((a,b)=>a-b)[Math.floor(l.length/2)];
function paar(l,typ,vergleich) {
  const r=l.filter(x=>teile(x)[1]===typ).map(x=>{
    const a=l.find(z=>z.seed===x.seed&&z.id===teile(x)[0]+'-'+vergleich);
    assert.ok(a.netto>0);
    return 100*(x.netto/a.netto-1);
  });
  return {n:r.length,median:mdn(r),gleich:r.filter(v=>!v).length};
}
function differenz(vor,nach) {
  return vor.flatMap(x=>{
    const y=nach.find(z=>key(z)===key(x));
    return x.netto===y.netto?[]:[{id:x.id,seed:x.seed,delta:y.netto-x.netto,kunden:y.stats.served-x.stats.served}];
  });
}
const reihen={basis, haupt, zusatz, bahn, alt, abnahme, folge, frueher};
const zaehler=Object.fromEntries(Object.entries(reihen).map(([k,r])=>[k,r.length]));
const ergebnis={zaehler,abweichungen:differenz(basis,haupt),pendler:differenz(alt,bahn),
  tagesvergleich:Object.fromEntries(['frische','service','durchsatz','sparsam','schutz','viertel','invest',
    'karte-hitze','karte-strom','karte-schule','karte-verzug','karte-markt','karte-hitze+strom','karte-markt+schule']
    .map(t=>[t,paar(haupt,t,'leitung')])),
  stadtvergleich:Object.fromEntries(['stadt-auto','stadt-invest','stadt-andrang'].map(t=>[t,paar(zusatz,t,'stadt-team')])),
  uebersicht:{},serien:[]};
for(const [k,l] of Object.entries({haupt,zusatz,bahn})) {
  ergebnis.uebersicht[k]={};
  for(const [name,r] of Object.entries(Object.groupBy(l.filter(x=>!x.id.startsWith('ersterTag-')),x=>teile(x)[1]))){
    const bedient=gesamt(r,'served'),verpasst=gesamt(r,'missed');
    ergebnis.uebersicht[k][name]={n:r.length,bedient,verpasst,quote:bedient/(bedient+verpasst),
      zu:gesamt(r,'closed'),sauer:gesamt(r,'soured'),netto:gesamt(r,'netto'),verlust:r.filter(x=>x.netto<0).length,
      stadt:gesamt(r,'stadtDelta'),amt:gesamt(r,'inspectCut'),sterne:gesamt(r,'stars'),gerettet:gesamt(r,'gerettet')};
  }
}
for(const [serie,r] of Object.entries(Object.groupBy(folge,x=>x.id+'-'+x.i))) {
  const tag=pred=>r.find(pred)?.d??null;
  ergebnis.serien.push({serie,karte:tag(x=>x.karte),leitung:tag(x=>x.leitung),dreissig:tag(x=>x.sterne>=30),
    finanziert:tag(x=>x.stadt+x.abgabe>=3680),tage:r.length,ausgaben:sum(r,x=>sum(x.kauf,k=>k[1]))});
}
const csv=[['Reihe','Profil','Startwert','Tag der Serie','Sekunden','Netto Laden','Stadtanteil','Verdienst','Extras','Abzug','Miete','Ware verloren','Strafen','Unordnung','Amt','Bedient','Kassenkraft','Verpasst','Sauer','Fehler','Sterne','Geschlossen','Wachgeld','Gerettet','Kisten','Einwohner','Trinkgeld laut Formel']];
for(const [k,r] of Object.entries(reihen))for(const x of r){
  const a=x.stats;
  const frueh=/^(hof|dorf|ersterTag)-/.test(x.id)||!!x.d;
  const tip=x.verkauf?sum(x.verkauf,([,preis,auto,rest])=>Math.round(preis*(auto&&!frueh ? .15 : .3)*rest)):'';
  csv.push([k,x.id,x.seed,x.d??'',x.sek,x.netto,x.stadtDelta,a.earned,x.extra,x.abzug,a.rent,a.lost,a.penalty,a.untidy,a.inspectCut,
    a.served,a.kasse,a.missed,a.soured,a.wrong,a.stars,+a.closed,a.wachgeld??0,a.gerettet??0,a.crates??0,x.einwohner??'',tip]);
}
writeFileSync(join(root,'schichten.csv'),'\ufeff'+csv.map(r=>r.map(x=>String(x).replace('.',',')).join(';')).join('\r\n')+'\r\n');
writeFileSync(join(root,'auswertung.json'),JSON.stringify(ergebnis,null,2)+'\n');
console.log(zaehler,'OK');
