// Karte, Kassen und Bauhof im Einzeldatei-Build mit vorbereiteten Grenzfällen.
import {messe} from './stadtprobe.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {HOCH,URL,BILDER}=process.env;
await messe(URL,async p=>{
 // Preise und Stadtansicht zusammen prüfen. Bei direktem Setzen eines Teststands
 // bleiben die schon gezeichneten Gebäude bis zum nächsten Kartenbesuch erhalten.
 const neu=async id=>{
   await p.evaluate(id=>{
     sv.calm=true;
     m.scene.restart({quiet:true,focus:id});
     step(4,false);
   },id);
   await p.waitForFunction(()=>{step(3,false);return m.boden?.aufgebaut&&m.bilder?.aufgebaut&&m.card},null,{timeout:160000,polling:50});
   return p.evaluate(id=>{
     step(15);
     return m.hits.find(h=>h.kind==='stop'&&h.id===id).ding.key;
   },id);
 };
 const bild=async name=>{
   if(!BILDER)return;
   const data=await p.evaluate(()=>{step(3);return __game.canvas.toDataURL();});
   writeFileSync(BILDER+'/'+name+(HOCH?'-hoch':'')+'.png',Buffer.from(data.split(',')[1],'base64'));
 };
 await p.evaluate(()=>{
   window.sv=__save();window.c=__city;window.s=sv.city;
   window.texte=()=>m.card.parts[1].list.filter(o=>o.type==='Text').map(t=>t.text);
   window.offen=(id)=>{m.openCard(id,false);step(5,false)};
   window.jacki=()=>m.card.parts[1].list.find(o=>o.name==='jacki:hof');
   delete s.built.milchwerk;s.werkBau=0;s.goals=Array(7).fill(true);
   sv.stadt=528;window.dorf=sv.shops.dorf;delete sv.shops.dorf;
   window.hof=sv.shops.hof;
   delete hof.upgrades.h_leitung;delete hof.upgrades.s_milch;
   s.progress.markt_dorf=c.projectOf('dorf').parts.map(t=>t.n);
   offen('dorf');
 });
 // Seit 0.99.54 schickt Jacki erst zur Leitung, wenn sie zu haben ist. Bis dahin stand hier „Erst alle Helfer und Sortierer kaufen“.
 const ohneTeam=await p.evaluate(()=>texte().join(' '));
 assert.match(ohneTeam,/Jede Schicht füllt die Stadtkasse\. Mit der Leitung kannst du Gewinn/);
 assert.doesNotMatch(ohneTeam,/Sortierer|Stell die Filialleitung/);
 await bild('Team');
 assert.match(await p.evaluate(()=>{hof.upgrades.s_milch=1;offen('dorf');return texte().join(' ')}),/Filialleitung/);
 assert.match(await p.evaluate(()=>{hof.upgrades.h_leitung=1;hof.taler=500;offen('dorf');return texte().join(' ')}),/Spiel am Hof/);
 assert.match(await p.evaluate(()=>{hof.taler=5500;offen('dorf');return texte().join(' ')}),/Gewinn abführen/);
 if(process.env.KARTEN){
   assert.match(await neu('dorf'),/^baustelle_/);
   assert.match(await p.evaluate(()=>texte().join(' ')),/Gewinn abführen/);
 }
 await bild('Jacki');
 const transfer=await p.evaluate(()=>{
    jacki().emit('pointerdown');step(36,false);
    const vor=[hof.taler,sv.stadt];
    if(!m.payBtn?.on)throw Error('Kein Übertrag');
    return [vor,texte().join(' ')];
 });
 assert.deepEqual(transfer[0],[5500,528]);
 assert.match(transfer[1],/5 Taler/);
 await bild('Kassen');
 await p.evaluate(()=>{
    m.closeCard(false);sv.shops.dorf=dorf;sv.stadt=1500000;
    window.plan=c.building('milchwerk');
    s.progress.milchwerk=plan.parts.map(t=>t.n);s.plans=['milchwerk'];
    offen('werk');
 });
 for(const phase of [0,1,2]){
   const lines=await p.evaluate(i=>{s.werkBau=i;offen('werk');return texte().join(' ')},phase);
   assert.match(lines,new RegExp('Etappe '+(phase+1)));
   if(process.env.KARTEN){
     assert.equal(await neu('werk'),'baustelle3_'+(phase+1));
     assert.match(await p.evaluate(()=>texte().join(' ')),new RegExp('Etappe '+(phase+1)));
     await bild('Werk'+(phase+1));
   }
   if(phase===1)await bild('Werk');
 }
 await p.evaluate(()=>{
    m.closeCard(false);s.werkBau=0;sv.calm=true;
    m.scene.start('Bauhof',{back:'Map',quiet:true});step(12,false);
    window.b=__game.scene.getScene('Bauhof');
    window.kaufen=()=>{
      const k=b.children.getByName('hof:bauen:milchwerk');
      if(!k)throw Error('Etappe fehlt');
      k.emit('pointerdown');step(3,false);
    };
 });
 await bild('Plan');
 for(const [stand,geld] of [[1,1200000],[2,700000],[0,0]]){
   const nach=await p.evaluate(()=>{
      kaufen();
      if(!s.built.milchwerk)kaufen();
      step(130,false);
      return [s.werkBau,sv.stadt,!!s.built.milchwerk,!!s.progress.milchwerk];
   });
   assert.deepEqual(nach,[stand,geld,!stand,!!stand]);
   if(stand===1)await bild('Halle');
 }
 console.log('Jackis vier Hinweise, Kassen, Bauetappen, Doppeltipp und einmalige Eröffnung OK');
},HOCH?{viewport:{width:390,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1440,height:810}});
