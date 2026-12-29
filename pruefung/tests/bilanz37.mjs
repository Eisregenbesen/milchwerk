// Nach allen drei Kampagnen und beiden Vergleichsreihen. Aufruf siehe README.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=process.env.AUSGABE;
const load=(ordner,datei)=>readFileSync(join(dir,ordner,datei),'utf8').trim();
const rows=(ordner,datei)=>load(ordner,datei+'.jsonl').split('\n').map(l=>JSON.parse(l));
const sum=(a,k)=>a.reduce((n,x)=>n+Number(x[k]||0),0);
const messen=tag=>({n:tag.length,sterne:sum(tag,'sterne'),gaeste:sum(tag,'verkauft'),netto:sum(tag,'netto'),sek:+sum(tag,'sek').toFixed(2),
 zu:sum(tag,'zu'),verlust:tag.filter(x=>x.netto<0).length,pausen:sum(tag,'pausen'),fehler:sum(tag,'fehler'),karten:tag.filter(x=>x.karte).length,
 ausfall:sum(tag,'ausfall'),verpasst:sum(tag,'verpasst')});
const run={};
for(const name of ['normal','lernen','risiko']){
 const r=JSON.parse(load(name,'kampagne.json')),data=rows(name,'verlauf'),tage=data.filter(x=>x.id),orte=data.filter(x=>x.markt);
 assert.equal(r.version,'0.99.37');
 assert.equal(tage.length,r.tage);
 assert.equal(r.bilanz.length,7);
 assert(r.bilanz.at(-1).werk && r.bilanz.at(-1).feste);
 const bau=orte.filter(o=>o.markt==='bahnhof'&&o.gebaut.some(k=>['werk-1','werk-2','milchwerk'].includes(k)));
 assert.deepEqual(bau.map(o=>o.gebaut.at(-1)),['werk-1','werk-2','milchwerk']);
 assert.equal(sum(r.bilanz,'kosten'),sum(orte,'handel')+sum(orte,'bau'));
 for(const t of tage){
   const gek=t.gekauft.reduce((sum,k)=>sum+k[1],0);
   assert.equal(t.vor+t.netto-gek-5*t.anStadt,t.taler);
   if(t.zu&&t.id==='bahnhof'){
     assert.equal(t.stadt,0);
     assert.equal(t.ausfall,Math.floor(Math.max(0,t.netto+t.ausfall)*60/100));
   }else assert.equal(t.ausfall,0);
 }
 const z={...messen(tage),stunden:sum(r.bilanz,'stunden'),extra:sum(tage,'zusatz'),kasse:r.bilanz.at(-1).kasse,
    einwohner:r.bilanz.at(-1).einwohner,etappen:bau.map(o=>o.h)};
 console.log(name,JSON.stringify(z));
 run[name]={...r,tage,z};
}
const alt=rows('m36','tage'),neu=rows('m37','tage');
assert.equal(alt.length,360);assert.equal(neu.length,360);
const plan=ordner=>JSON.parse(load(ordner,'plan.json'));
assert.equal(plan('m36').version,'0.99.36');assert.equal(plan('m37').version,'0.99.37');
assert.deepEqual(plan('m36').profile,plan('m37').profile);
const profile={},ausnahmen=[];
const paar=neu.map((n,i)=>{
 const a=alt[i],s=n.stats;
 assert.deepEqual([a.id,a.seed],[n.id,n.seed]);
 const ort=n.id.split('-')[0];
 const art=ort==='ersterTag'?'ersterTag':n.id.slice(ort.length+1);
 const erwartet=s.closed&&ort==='bahnhof'?Math.floor(Math.max(0,a.netto)*60/100):0;
 if((s.ausfall??0)!==erwartet || a.netto-erwartet!==n.netto || a.stats.stars!==s.stars || a.stats.served!==s.served || a.stats.closed!==s.closed ||
   (s.closed&&ort==='bahnhof'?0:a.stadtDelta)!==n.stadtDelta)ausnahmen.push(n.id+'-'+n.seed);
 const zeile={ort,art,seed:n.seed,alt:a.netto,netto:n.netto,stadtAlt:a.stadtDelta,stadt:n.stadtDelta,ausfall:s.ausfall??0,
   sterne:s.stars,verkauft:s.served,verpasst:s.missed,fehler:s.wrong,zu:s.closed,pleite:s.bankrupt,sek:n.sek};
 (profile[art]??=[]).push(zeile);
 return zeile;
});
console.log('Vergleich',paar.length,'Abweichungen vom erwarteten Ergebnis',ausnahmen.length,ausnahmen.slice(0,5));
for(const [k,v] of Object.entries(profile))console.log(k,v.length,sum(v,'sterne'),sum(v,'zu'),v.filter(r=>r.netto<0).length,sum(v,'pleite'));
assert.deepEqual(ausnahmen,[]);
const dorf=[];
if(existsSync(join(dir,'dorfprobe','dorfprobe.json'))){
 const probe=JSON.parse(load('dorfprobe','dorfprobe.json'));
 assert.equal(probe.length,72);
 for(let i=0;i<3;i++){
   const ohne=probe.filter(x=>x.i===i&&!x.rat),mit=probe.filter(x=>x.i===i&&x.rat);
   assert.equal(ohne.length,12);
   assert.deepEqual(mit.map(x=>x.wert),ohne.map(x=>x.wert));
   for(const a of [ohne,mit]){
     assert.equal(a[0].vor,1000);
     assert.equal(a[0].stadtkasse-a[0].stadt-a[0].anStadt,run.lernen.bilanz[0].kasse);
     let sterne=0;
     for(const [j,t] of a.entries()){
       assert.equal(t.id,'dorf');
       if(j)assert.equal(t.vor,a[j-1].taler);
       assert.equal(t.gesamt,sterne+=t.sterne);
       assert.equal(t.vor+t.netto-t.gekauft.reduce((s,k)=>s+k[1],0)-5*t.anStadt,t.taler);
     }
     dorf.push({reihe:i+1,rat:a[0].rat,...messen(a)});
   }
 }
 for(const rat of [false,true])console.log('Dorf',rat,messen(probe.filter(x=>x.rat===rat)));
}
writeFileSync(join(dir,'auswertung.json'),JSON.stringify({run,paar,ausnahmen,dorf}));
