// Verifiziert die vollständigen Paarläufe, einschließlich der unveränderten Kontrollgruppen.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dir=process.env.AUSGABE;
const lesen=datei=>readFileSync(join(dir,datei),'utf8').trim();
const daten=datei=>JSON.parse(lesen(datei));
const zeilen=datei=>lesen(datei).split('\n').map(s=>JSON.parse(s));
const summe=(liste,f)=>liste.reduce((n,x)=>n+Number(f(x)),0);
function zahlen(liste){
  const k=liste.map(x=>x.netto).sort((a,b)=>a-b), n=k.length;
  return {tage:n,median:(k[Math.floor((n-1)/2)]+k[Math.floor(n/2)])/2,
    netto:summe(liste,t=>t.netto),verlust:summe(liste,t=>t.netto<0),
    zu:summe(liste,t=>t.stats.closed),sterne:summe(liste,t=>t.stats.stars),
    bedient:summe(liste,t=>t.stats.served),verpasst:summe(liste,t=>t.stats.missed),
    verdorben:summe(liste,t=>t.stats.soured),geduld:summe(liste,t=>!!t.stats.marktZeit),
    kleinereLieferung:summe(liste,t=>!!t.stats.marktKlein),
    ruhigeVorauswahl:summe(liste,t=>!!t.stats.marktRuhig)};
}
function ergebnis(paare) {
  return {alt:zahlen(paare.map(p=>p.alt)),neu:zahlen(paare.map(p=>p.neu)),
    identisch:summe(paare,p=>isDeepStrictEqual(p.alt,p.neu)),
    besser:summe(paare,p=>p.neu.netto>p.alt.netto),schlechter:summe(paare,p=>p.neu.netto<p.alt.netto)};
}
const spalten=['Netto','Verlust','Früh geschlossen','Sterne','Bedient','Verpasst','Verdorben','Stadtanteil'];
function werte(t){
  const s=t.stats;
  return [t.netto,Number(t.netto<0),Number(s.closed),s.stars,s.served,s.missed,s.soured,t.stadtDelta];
}
const csv=[['Test','Profil','Startwert',...spalten.map(k=>k+' 0.99.38'),...spalten.map(k=>k+' 0.99.39')]];
const bericht={};
for(const [teil,n] of Object.entries({'':360,probe:48,sonder:130,team:30})){
  const name=teil||'alle';
  const [{version:a,url:ua,...plan},{version:b,url:ub,...vergleich}]=['alt','neu'].map(v=>daten(v+teil+'/plan.json'));
  assert.equal(a,'0.99.38');assert.equal(b,'0.99.39');
  assert.deepEqual(plan,vergleich);
  assert(plan.alltag && plan.zug && plan.n*plan.profile.length===n);
  const [alt,neu]=['alt','neu'].map(v=>zeilen(v+teil+'/tage.jsonl'));
  assert.equal(alt.length,n);assert.equal(neu.length,n);
  const paare=alt.map((t,i)=>{
    const u=neu[i];
    assert.equal(t.id,plan.profile[i%plan.profile.length].id);
    assert.equal(t.seed,210021+73*(plan.start+Math.floor(i/plan.profile.length)));
    assert.equal(t.id,u.id);assert.equal(t.seed,u.seed);
    if((!teil && t.id!=='markt-einstieg') || /^markt-(passiv|kniffelig|sortierer3)$/.test(t.id))
      assert.deepEqual(t,u,t.id+' '+t.seed);
    assert((u.stats.marktZeit??0)<=8);
    csv.push([name,t.id,t.seed,...werte(t),...werte(u)]);
    return {alt:t,neu:u};
  });
  const gruppen=Object.groupBy(paare,p=>p.alt.id);
  bericht[name]={gesamt:ergebnis(paare),profile:Object.fromEntries(Object.entries(gruppen).map(([k,p])=>[k,ergebnis(p)]))};
}
bericht.folgen=[];
for(const [ordner,seed] of [['serie',782501],['kontrolle',983769],['abschluss',1207943]]){
  for(const [v,version] of [['alt','0.99.38'],['neu','0.99.39']]){
    const lauf=daten(v+ordner+'/marktserie.json');
    assert.equal(lauf.version,version);
    for(let i=0;i<3;i++){
      const tage=lauf.tage.filter(t=>t.i===i),ende=tage.at(-1);
      assert.equal(tage[0].vor,1500);
      assert(tage.length<=24 && (tage.length===24 || ende.taler<0));
      for(const [j,t] of tage.entries()){
        assert.equal(t.schicht,j+1);assert.equal(t.wert,seed+i*6553+(j+1)*137);
        if(j){
          const gestern=tage[j-1];
          assert.equal(t.vor,gestern.taler);
          if(v==='neu' && gestern.zu && gestern.karte) assert.equal(t.karte,'');
        }
        assert.equal(t.taler,t.vor+t.netto-summe(t.gekauft,k=>k[1])-5*t.anStadt);
      }
      bericht.folgen.push({ordner,version,nr:i+1,tage:tage.length,sterne:ende.gesamt,taler:ende.taler,
        ziel:tage.find(t=>t.gesamt>=30)?.schicht??null,verlust:summe(tage,t=>t.netto<0),
        zu:summe(tage,t=>t.zu),verdorben:summe(tage,t=>t.sauer),anStadt:summe(tage,t=>t.anStadt)});
    }
  }
}
bericht.schichten=2*(csv.length-1)+summe(bericht.folgen,t=>t.tage);
for(const [ordner,version] of [['altlernen','0.99.38'],['lernen','0.99.39']]) {
  const reise=daten(ordner+'/kampagne.json');
  assert.equal(reise.version,version);
  assert.equal(reise.seed,440377);
  assert.equal(reise.art,'lernen');
  assert.equal(reise.bilanz.length,7);
  assert(reise.bilanz.at(-1).werk);
  assert.equal(reise.tage,zeilen(ordner+'/verlauf.jsonl').filter(t=>t.id).length);
  bericht[ordner]=reise;
  bericht.schichten+=reise.tage;
}
writeFileSync(join(dir,'vergleich.csv'),'\uFEFF'+csv.map(r=>r.join(';')).join('\r\n')+'\r\n');
writeFileSync(join(dir,'bericht.json'),JSON.stringify(bericht,null,2)+'\n');
console.log(csv.length-1,'Paare,',bericht.folgen.length,'Supermarktverläufe und zwei vollständige Lernreisen,',bericht.schichten,'Schichten');
