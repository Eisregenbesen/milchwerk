// Vom leeren Hof bis zur Eröffnung des Milchwerks. Für jeden Lauf ein neues Browserprofil.
// REISE=normal URL=http://127.0.0.1:5366/ AUSGABE=/tmp/lauf node tests/schichtbilanz.mjs
// EIGEN=0: ohne eigene Ausbauten. ANDRANG=0: nie Großandrang, sonst nehmen ihn nur flink und normal (beides seit 0.99.54, siehe schichtbilanz.mjs).
// WAGEN=1: nach der Einkaufsliste auch den Lieferwagen und die zweite Stufe von Kühlmatte und Flinken Fingern.
// ENDSPURT=1: am letzten Viertelziel nicht warten, sondern den Endspurt spielen (`endspurtprofil.mjs`, startet diese Reise selbst).
// FRUEH=1: den Hofladen gleich nach dem 20. Stern verlassen, ohne Filialleitung (seit 0.99.54). BIS=dorf: nach diesem Markt aufhören.
import {rolldown} from 'rolldown';
import {resolve} from 'node:path';
import {writeFileSync,appendFileSync} from 'node:fs';
import assert from 'node:assert/strict';

export async function kampagne(page,out,version) {
 const art=process.env.REISE;
 const alltag=!!process.env.ALLTAG;
 const varianten=['lernen','risiko'];
 if(varianten.includes(art)&&!alltag)throw Error('Für diese Route ALLTAG=1 setzen');
 const [drag,fehlgriff]=({normal:[.85,.05],lernen:[1.28,.115],risiko:[.63,.025],langsam:[1.5,.15],flink:[.45,0]})[art];
 const seed=Number(process.env.SAAT??310021);
 const rhythmus=Number(process.env.BESUCH??0);
 assert([0,4,8,24].includes(rhythmus));
 const bundle=await rolldown({input:'karte',plugins:[{
   name:'platz',resolveId(id){if(id==='karte')return resolve('tests/platz36.ts')},
   load(id){if(id===resolve('tests/platz36.ts'))return `
    export {freeSpot,placeStock,landOf,quartersOpen} from '../src/config/townLayout';
    export {town} from '../src/config/town';
    export {startTour,TOUREN,stand,einsammeln} from '../src/genusstour';
    export {bauschritt} from '../src/config/bauschritt';`;}
 }]});
 const {output}=await bundle.generate({format:'iife',name:'aufbau'});
 await bundle.close();
 await page.addScriptTag({content:output[0].code});
 await page.evaluate(({drag,fehlgriff,zwischenstand,art,alltag,wagen})=>{
   const g=__game,sv=__save(),c=__city,src=c.src,karte=__town.source,s=src.city,stadt=aufbau.town();
   if(!zwischenstand&&(sv.stars||sv.taler||sv.stadt||sv.mode!=='hof'||sv.day!==1||sv.miles.length))throw Error('Kein frischer Hof');
   Object.assign(sv,{tutDone:true,started:true,sound:0,music:0,calm:true});
   sv.story.prolog='gesehen';
   g.scene.getScene('Menu').scene.start('Shop',{visit:true});
   for(let j=0;j<10;j++)schritt();
   const tafel=g.scene.getScene('Shop').tafel;
   const plan=['u:glocke','u:kombo','u:regal','u:kuehl','u:glocke','h:kasse','t:milch','g:joghurt','h:molkerei','t:drinks','h:strom','h:korb','h:pfand','g:butter','t:kuehl','g:kaese','h:dispo','leitung'];
   if(art==='lernen')plan.splice(0,plan.length,'u:kuehl','u:regal','h:kasse','u:glocke','t:milch','u:kombo','g:joghurt','h:pfand','t:kuehl','h:korb','h:strom','g:butter','h:molkerei','g:kaese','t:drinks','h:dispo','leitung');
   if(art==='risiko')plan.splice(0,plan.length,'u:kombo','u:kombo','u:glocke','u:regal','t:milch','t:drinks','h:dispo','g:joghurt','u:kuehl','h:kasse','h:molkerei','t:kuehl','h:strom','h:korb','h:pfand','g:butter','g:kaese','leitung');
   if(wagen)plan.push('u:laster','u:laster','u:kuehl','u:kombo');
   const kauf=()=>{
     const soll={},liste=[];
     tafel.sortiment();
     const geraete=tafel.angebote.molkerei.map(o=>o.key);
     for(const wahl of plan){
       const key=wahl.startsWith('g:')?geraete[['g:joghurt','g:butter','g:kaese'].indexOf(wahl)]:wahl;
       if(!key) continue;
       const id=key==='leitung'?'h_leitung':key.replace('u:','').replace('h:','h_').replace('t:','s_').replace('g:','m_');
       soll[id]=(soll[id]||0)+1;
       if(sv.upgrades[id]>=soll[id])continue;
       tafel.sortiment();
       const a=Object.values(tafel.angebote).flat().find(o=>o.key===key);
       if(!a?.offen||a.fertig)continue;
       const vor=sv.taler;
       if(!a.kaufen())break;
       if(vor-sv.taler!==a.preis)throw Error('Kaufpreis '+key);
       liste.push([key,a.preis]);
       if(art==='lernen'&&liste.length>=2)break;
     }
     liste.push(...eigenerKauf(tafel));
     return liste;
   };
   let runde=0;
   window.ladenTag=(id,wert,bisZumMinus=false)=>{
     if(sv.mode!==id)karte.enter(id);
     if(sv.mode!==id)throw Error('Markt noch zu '+id);
     const vor=sv.taler;
     const fort=art==='lernen'?Math.min(1,runde/32):0;
     const zug=drag-fort*.38,fehler=fehlgriff-fort*.065;
     runde++;
     const a=tag({id,drag:zug,fehlgriff:fehler,serve:alltag?zug*.44:drag>.6?.35:.22,gezielt:true,art},wert,-1);
     const schuld=a.stats.bankrupt?window.ausgleichen?.(a.stats)??0:0;
     if(a.stats.bankrupt&&!bisZumMinus)throw Error('Zahlungsunfähig '+id+' '+sv.day+' '+sv.taler);
     const gekauft=a.stats.bankrupt?[]:kauf();
     if(sv.taler!==vor+a.netto+schuld-gekauft.reduce((sum,z)=>sum+z[1],0))throw Error('Ladenkasse');
     const anStadt=a.stats.bankrupt?0:src.payout(id,false);
     return {id,vor,schuld,tag:sv.day,netto:a.netto,stadt:a.stadtDelta,sterne:a.stats.stars,verkauft:a.stats.served,
       karte:a.stats.karte||'',verpasst:a.stats.missed,fehler:a.stats.wrong,pausen:a.aktionen.pause??0,
       ausfall:a.stats.ausfall??0,sauer:a.stats.soured,zu:a.stats.closed,gekauft,anStadt,gesamt:sv.stars,leitung:src.lead(id),fertig:src.done(id),
       taler:sv.taler,stadtkasse:sv.stadt,sek:a.sek};
   };
   const wohnung=[Array(3).fill('bauernhaus'),Array(4).fill('reihenhaus'),['wohnblock'],
     Array(2).fill('wohnblock'),Array(3).fill('wohnblock'),['wohnblock','wohnblock','hochhaus'],['hochhaus','hochhaus','bauernhaus']];
   const stellen=()=>{
     __town.refresh();
     const l=__town.layout,land=aufbau.landOf(stadt,aufbau.quartersOpen(stadt,karte),s.plots);
     for(let i=l.stock.length-1;i>=0;i--){
       const f=aufbau.freeSpot(stadt,land,l,l.stock[i].id);
       if(!f||!aufbau.placeStock(stadt,land,l,i,f.c,f.r))throw Error('Platz '+l.stock[i].id);
     }
     __town.changed();
   };
   let liste=[],viertel=-1;
   window.baue=(q,delta)=>{
     const markt=c.MARKET_IDS[q],projekt=c.goalPlan(q);
     if(!src.done(markt))throw Error('Markt fehlt');
     if(viertel!==q){liste=[...c.GOALS[q].build,...wohnung[q]];viertel=q;}
     const vorher=src.taler(), gebaut=[];
     let eroeffnung;
     let verkauf=0,bau=0,kassen=0,auftraege=0,verbunden=0,handel=0;
     stunden(delta);
     const wochenstand=s.tally.week;
     c.advance(src);
     const woche=src.taler()-vorher;
     if(woche!==0&&s.tally.week===wochenstand)throw Error('Unbekannte Gutschrift');
     for(const id of c.MARKET_IDS)if(src.open(id))kassen+=karte.collect(id);
     const ernte=()=>{
       for(const d of c.BUILDINGS)if(c.madeOf(s,d.id)>0)c.collectMade(src,d.id);
       c.fillOrders(src);
       if(q===1)for(let k=0;k<2;k++)if(!c.wareStatus(s,q).done)c.deliverBasket(src,'dorf');
       if(q===4&&!c.wareStatus(s,q).done){
         const frei=c.MARKET_IDS.filter(id=>!c.basketBlocked(src,id)&&src.lead(id));
         if(frei.length>=3)for(const id of frei.slice(0,3))c.deliverBasket(src,id);
         if(!c.wareStatus(s,q).done)return;
       }
       if(q===6&&!s.tally.feste&&!c.festBlocked(src)) {
         if(!c.startFest(src))throw Error('Fest');
         bau+=c.FEST.taler;
       }
       if(q!==6||s.tally.feste)for(let j=0;j<12;j++){
         const i=s.orders.findIndex(o=>c.canFill(s,o));
         if(i<0)break;
         auftraege+=c.fillOrder(src,i).taler;
       }
       c.checkGoals(src);
     };
     ernte();
     const bauen=d=>{
       if(c.blocked(src,d))throw Error(d.id+' gesperrt');
       s.plans=[d.id];
       for(let j=0;!c.partsDone(s,d);j++){
         if(j>900)throw Error('Bauplan '+d.id);
         const b=aufbau.bauschritt(src,null,c.savedCells(s)),k=b.kiste.chain;
         if(b.art==='liefern'){if(!c.deliver(s,d,b.felder[0]))throw Error('Teil');}
         else if(b.art==='verbinden'){if(!c.merge(s.board,b.felder[0],b.felder[1]))throw Error('Merge');verbunden++;}
         else if(b.art==='holen'){
           const z=c.freeCell(s.board,3*c.BOARD.cols-1);
           if(z<0||!(s.ramp[k]>0))throw Error('Rampe');
           s.board[z]={chain:k,tier:1};s.ramp[k]--;
         }else if(b.art==='voll'){
           // Wie bei der Handarbeit im Bauhof verdichten, nur überschüssige Kisten verkaufen.
           const i=s.board.findIndex((v,i)=>!c.wanted(s,v)&&s.board.some((w,j)=>i!==j&&c.canMerge(v,w)));
           if(i>=0){
             const j=s.board.findIndex((v,j)=>j!==i&&c.canMerge(s.board[i],v));
             c.merge(s.board,i,j);verbunden++;
           }else{
             const pos=s.board.findIndex(v=>!c.wanted(s,v)&&v.chain!==k);
             if(pos<0)throw Error('Kein freier Platz');
             const preis=c.BOARD.sell[s.board[pos].tier-1];s.board[pos]=null;src.addTaler(preis);verkauf+=preis;
           }
         }else if(b.art==='handel'){
           if(c.buyCrate(src,b.kiste)<0)return false;
           handel+=c.tradeCost(b.kiste);
         }else throw Error('Bauhof '+b.art+' '+d.id);
       }
       const preis=c.bauPreis?.(s,d)??d.taler;
       const letzte=d.id==='milchwerk'&&s.werkBau===2, kasse=s.werkKasse;
       if(!c.build(src,d))return false;
       if(letzte)eroeffnung={kasse,preis};
       bau+=preis;
       if(d.id==='milchwerk'&&!karte.werkBuilt()){
         gebaut.push('werk-'+s.werkBau);
         return false;
       }
       gebaut.push(d.id);stellen();ernte();return true;
     };
     while(liste.length&&bauen(c.building(liste[0])))liste.shift();
     const geschafft=!liste.length&&s.goals[q]&&bauen(projekt);
     if(src.taler()!==vorher+woche+kassen+auftraege+verkauf-bau-handel)throw Error('Stadtkasse '+JSON.stringify({vorher,kassen,auftraege,bau,handel,nach:src.taler()}));
     if(geschafft)karte.festDone(q);
     return {markt,vorher,woche,verkauf,kassen,auftraege,bau,handel,verbunden,gebaut,eroeffnung,naechstes:liste[0]??projekt.id,ziel:c.goalStatus(src,q),
       geschafft:!!geschafft,stadt:src.taler(),aufgestellt:s.town?.placed.length,werk:karte.werkBuilt(),feste:s.tally.feste};
   };
 },{drag,fehlgriff,art,alltag,wagen:!!process.env.WAGEN,zwischenstand:!!process.env.ZWISCHENSTAND});
 if(process.env.ZWISCHENSTAND&&process.env.SUPERMARKT){
   // Ab der erspielten Eröffnung. Jede Folge behält Lager, Einkäufe, Schließungen und die Kassen.
   assert.equal(art,'langsam');
   assert(alltag);
   const basis=await page.evaluate(()=>JSON.stringify(__save()));
   const tage=[];
   const nachlauf=process.env.NACHLAUF===undefined?null:Number(process.env.NACHLAUF);
   assert(nachlauf===null || [0,1,2].includes(nachlauf));
   for(let i=0;i<3;i++){
     if(nachlauf!==null && i!==nachlauf)continue;
     await page.evaluate(basis=>{
       Object.assign(__save(),JSON.parse(basis));
       const markt=__save().shops.markt;
       // Seit 0.99.54 kommen die Grundausbauten mit, höchstens bis zur Obergrenze. Sonst ist der Supermarkt leer.
       if(!markt||markt.stars||markt.day!==1||Object.entries(markt.upgrades).some(([id,n])=>!(n<=__costs.MITBRINGEN[id])))throw Error('Kein neuer Supermarkt');
     },basis);
     for(let tag=1;tag<=(nachlauf===null?24:30);tag++){
       const wert=seed+i*6553+tag*137;
       const x=await page.evaluate(wert=>ladenTag('markt',wert,true),wert);
       assert.equal(x.vor,tag===1?JSON.parse(basis).shops.markt.taler:tage.at(-1).taler);
       assert.equal(x.taler,x.vor+x.netto-x.gekauft.reduce((sum,k)=>sum+k[1],0)-5*x.anStadt);
       // Ohne Ausgleich aus der Stadtkasse schreibt das Spiel die Sterne eines Minusstands noch nicht gut.
       assert.equal(x.gesamt,(tag===1?0:tage.at(-1).gesamt)+(x.taler<0?0:x.sterne));
       tage.push({i,schicht:tag,wert,...x});
       if(nachlauf!==null && tag>=24 && x.fertig)break;
       if(x.taler<0)break; // Ohne Zuschuss oder Zurücksetzen keine weitere Schicht.
     }
     writeFileSync(out+'/marktserie.json',JSON.stringify({version,tage}));
     console.log('Supermarkt',i,tage.at(-1).gesamt,'Sterne',tage.at(-1).taler,'Ladentaler');
   }
   return;
 }
 if(process.env.ZWISCHENSTAND&&process.env.DORFTEST){
   // Jeweils dieselben erspielten Kassen und Ausbauten. Den Dorfladen zum ersten Mal betreten.
   const basis=await page.evaluate(()=>JSON.stringify(__save()));
   const reihen=[];
   const ruf=!!process.env.RUFGRIFF;
   for(let i=0;i<3;i++)for(const rat of [false,true]){
     await page.evaluate(([basis,rat,ruf])=>{
       Object.assign(__save(),JSON.parse(basis));
       window.jackiRat=!ruf && rat;
       window.rufFolgen=ruf && rat;
       window.griffZahl=0;
       window.rufProbe=ruf ? {dauer:0,aktionen:0} : null;
       if(__save().shops.dorf?.stars!==0)throw Error('Kein neuer Dorfladen');
     },[basis,rat,ruf]);
     for(let tag=1;tag<=12;tag++){
       const wert=seed+i*6553+tag*137;
       const x=await page.evaluate(([wert,ruf])=>{
         const x=ladenTag('dorf',wert);
         if(ruf)Object.assign(x,{gesehen:__save().story.moments.includes('rufgriff'),griffe:window.griffZahl,...window.rufProbe});
         return x;
       },[wert,ruf]);
       reihen.push({i,rat,wert,...x});
     }
     const ende=reihen.at(-1);
     console.log('Dorf',i,rat,ende.gesamt,ruf ? ['Tipp, Sekunden, Aktionen, Griffe',ende.gesehen,ende.dauer.toFixed(2),ende.aktionen,ende.griffe] : '');
     writeFileSync(out+'/dorfprobe.json',JSON.stringify(reihen));
   }
   return;
 }
 if(process.env.ZWISCHENSTAND&&process.env.WEITERSPIELEN){
   const vor=await page.evaluate(()=>baue(0,0));
   assert(vor.ziel.done&&!vor.geschafft);
   const runden=[];
   for(let i=9;i<=30;i++){
     const a=await page.evaluate(wert=>ladenTag('hof',wert),seed+i*137);
     const x=await page.evaluate(()=>baue(0,0));
     runden.push({a,x});
     if(x.geschafft)break;

   }
   writeFileSync(out+'/hof-aktiv.json',JSON.stringify({vor,runden},null,2));
   assert(runden.at(-1).x.geschafft);
   console.log('Dorfladen nach weiteren Schichten',runden.length,'Stadtkasse',runden.at(-1).x.stadt);
   return;
 }
 if(process.env.ZWISCHENSTAND){
   // Den automatisch erspielten Stand aus der alten Version in einem neuen Browserprofil laden.
   const ergebnis=await page.evaluate(seed=>{
     const sv=__save(),p=sv.touren,c=__city,src=c.src,s=src.city;
     const t=aufbau.TOUREN[0],bilanz=[];
     if(!s.built.baeckerei||p.aktiv||!aufbau.startTour(p,t,s.tally.made,src.open))throw Error('Stand ohne Bäckerei oder Markt');
     src.persist();
     for(const [i,id] of t.maerkte.entries()){
       for(let n=0;n<6;n++){
         const a=ladenTag(id,seed+100*i+n);bilanz.push([id,a.verkauft,a.sterne,a.zu]);
         const z=aufbau.stand(p,t,s.tally.made).stationen[i];
         if(z.ist===z.n)break;
       }
     }
     if(aufbau.einsammeln(p,t,s.tally.made))throw Error('Alte Abholungen mitgezählt');
     stunden(4);c.advance(src);c.collectMade(src,'baeckerei');
     const vor=JSON.stringify([sv.stadt,sv.taler,s.stock]);
     if(!aufbau.einsammeln(p,t,s.tally.made)||aufbau.einsammeln(p,t,s.tally.made))throw Error('Abzeichen '+JSON.stringify([p,bilanz,s.stock]));
     if(vor!==JSON.stringify([sv.stadt,sv.taler,s.stock]))throw Error('Eingriff ins Guthaben');
     src.persist();
     return {bilanz,p};
   },seed);
   assert.equal(ergebnis.p.gewonnen.jan,1);
   writeFileSync(out+'/tour.json',JSON.stringify(ergebnis,null,2));
   console.log('Älterer Stand, gespielte Schichten, Produktion und Abzeichen OK',ergebnis.bilanz);
   return;
 }
 const datei=out+'/verlauf.jsonl';
 writeFileSync(datei,'');
 const log=data=>{appendFileSync(datei,JSON.stringify(data)+'\n');};
 const bilanz=[];
 let tage=0;
 const spurt=process.env.ENDSPURT?await import('./endspurtprofil.mjs'):null;
 await spurt?.vorbereiten(page);
 // Auch eine leere Ladenkasse ist ein Ergebnis. Im Belastungstest endet die
 // Reise dann ausdrücklich ohne Zuschuss, alle anderen Fehler bleiben fatal.
 const bisMinus=process.env.BISMINUS==='1';
 const spiele=(id,wert)=>page.evaluate(([id,wert,stop])=>ladenTag(id,wert,stop),[id,wert,bisMinus]);
 const abbruch=a=>{
   if(a.taler>=0)return false;
   assert(bisMinus);
   writeFileSync(out+'/kampagne.json',JSON.stringify({art,alltag,version,seed,tage,bilanz,abbruch:a},null,2));
   console.log('Ohne Ausgleich beendet',a.id,a.tag,a.karte,a.taler,tage);
   return true;
 };
 for(const [q,id] of ['hof','dorf','markt','bio','gross','feinkost','bahnhof'].entries()){
   const schichten=[],besuche=[];
   for(let d=1;d<=85;d++){
     const a=await spiele(id,seed+q*10007+d*137);
     log(a);schichten.push(a);tage++;
     if(abbruch(a))return;
     if(d===1||d%5===0)console.log(id,d,a.gesamt,a.taler,a.stadtkasse,a.leitung);
     if(a.fertig&&(a.leitung||(q===0&&process.env.FRUEH)))break;
   }
   assert.ok(schichten.at(-1).fertig&&(schichten.at(-1).leitung||(q===0&&process.env.FRUEH)),id+' festgefahren');
   writeFileSync(out+'/'+id+'.json',await page.evaluate(()=>JSON.stringify(__save())));
   if(spurt&&q===6)return spurt.endspurt(page,out,{art,seed,version,reise:tage});
   // In den beiden Alltagsszenarien werden auch in der Bauphase echte Zusatzschichten gespielt.
   // Freie Besuche am selben Zeitpunkt dienen der Prüfung nach Kauf oder Abführung.
   const zusatz=art==='lernen'?1:art==='risiko'?2:0;
   let h=0,delta=0,extra=0;
   for(let besuch=0;besuch<200&&h<=720;besuch++){
     const x=await page.evaluate(([q,delta])=>baue(q,delta),[q,delta]);
     log({...x,h});besuche.push(x);
     if(!h||h%80===0||x.geschafft)console.log(id,'Stadt',h,x.stadt,x.naechstes,x.ziel.residents,x.ziel.ware.have);
     if(x.geschafft)break;
     if(x.gebaut.some(id=>id.startsWith('werk-'))){
       delta=0;continue;
     }
     if(zusatz&&x.ziel.done&&extra<zusatz&&schichten.length<70){
       const a=await spiele(id,seed+q*10007+(schichten.length+1)*137);
       log({...a,zusatz:true});schichten.push(a);tage++;extra++;delta=0;
       if(abbruch(a))return;
     }else{
       extra=0;
       delta=rhythmus || (zusatz ? [4,8,12][Math.floor(h/4)%3] : 4);
       h+=delta;
     }
   }
   const ende=besuche.at(-1);
   assert.ok(ende.geschafft&&ende.ziel.done,JSON.stringify(ende));
   const sum=(liste,k)=>liste.reduce((n,a)=>n+a[k],0);
   bilanz.push({id,tage:schichten.length,sterne:schichten.at(-1).gesamt,ziel:schichten.findIndex(x=>x.fertig)+1,leitung:schichten.findIndex(x=>x.leitung)+1,
     zu:schichten.filter(x=>x.zu).length,verlust:schichten.filter(x=>x.netto<0).length,sek:sum(schichten,'sek'),netto:sum(schichten,'netto'),stunden:h,karten:schichten.filter(r=>r.karte).length,
     ausfall:sum(schichten,'ausfall'),fehlgriffe:sum(schichten,'fehler'),pausen:sum(schichten,'pausen'),
     kassen:sum(besuche,'kassen'),auftraege:sum(besuche,'auftraege'),kosten:sum(besuche,'bau')+sum(besuche,'handel'),
     einwohner:ende.ziel.residents,kasse:ende.stadt,werk:ende.werk,feste:ende.feste,aufgestellt:ende.aufgestellt});
   writeFileSync(out+'/kampagne.json',JSON.stringify({art,alltag,version,seed,tage,bilanz,rhythmus:rhythmus||undefined},null,2));
   await page.evaluate(()=>__city.src.persist());
   writeFileSync(out+'/'+id+'-stadt.json',await page.evaluate(()=>JSON.stringify(__save())));
   if(id===process.env.BIS)return;
 }
 assert.equal(bilanz.at(-1).werk,true);
 console.log('Milchwerk eröffnet',tage);
}
