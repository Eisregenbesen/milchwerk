// Vom leeren Hof bis zur Finanzierung des Dorfladens mit derselben Einkaufsliste
// wie schichtfolgen.mjs. Ein Laden über alle Tage, nach jeder Schicht echte Käufe.
import { appendFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { profile } from './schichtfaelle.mjs';

export async function serien(page,out,n) {
  await page.evaluate(()=>{
    const g=window.__game, sv=window.__save(), shop=g.scene.getScene('Shop');
    sv.tutDone=true; sv.started=true; sv.sound=sv.music=0; sv.story.prolog='gesehen';
    g.scene.getScene('Menu').scene.start('Shop',{visit:true});
    for(let i=0;i<10;i++)window.schritt();
    // Über die Angebote der echten Ladentafel kaufen, inklusive Preisstufen,
    // Voraussetzungen und der ersten Lieferung der Filialleitung.
    const tafel=shop.tafel;
    if(!tafel)throw Error('Keine Ladentafel');
    window.kaufen=()=>{
      const plan=['u:glocke','u:kombo','u:regal','u:kuehl','u:glocke','h:kasse','t:milch','g:joghurt','h:molkerei','t:drinks','h:strom','h:korb','h:pfand','g:butter','t:kuehl','g:kaese','h:dispo','leitung'];
      const was={},liste=[];
      for(const key of plan){
        was[key]=(was[key]||0)+1;
        const id=key==='leitung'?'h_leitung':key.replace('u:','').replace('h:','h_').replace('t:','s_').replace('g:','m_');
        if(sv.upgrades[id]>=was[key])continue;
        tafel.sortiment();
        const sache=Object.values(tafel.angebote).flat().find(o=>o.key===key);
        if(!sache&&key.startsWith('g:'))continue;
        if(!sache)throw Error(key+' fehlt');
        if(!sache.offen)continue;
        const vorher=sv.taler;
        if(!sache.kaufen())break;
        if(vorher-sv.taler!==sache.preis)throw Error(key+' · falsche Abbuchung');
        liste.push([key,sache.preis]);
      }
      liste.push(...window.eigenerKauf(tafel));
      return liste;
    };
    window.fortschritt=()=>({sterne:sv.stars,karte:sv.miles.includes('hof-sterne'),leitung:!!sv.upgrades.h_leitung,
      stadt:sv.stadt,kasse:sv.taler,abgabe:sv.upgrades.h_leitung?window.__city.payoutOf(sv.taler,1).give:0,
      lager:Object.values(sv.stock).flat().length,level:sv.level});
  });
  const dir=out+'/serien.jsonl';
  writeFileSync(dir,'');
  for(const [id,drag,fehlgriff] of [['normal',.85,.05],['langsam',1.5,.15],['flink',.45,0],['passiv',0,0]]) {
    for(let i=0;i<(drag?n:1);i++){
      const profil={...profile[0],id,drag,fehlgriff,serve:drag>.6 ? .35 : .22};
      let laden=0,stadt=0;
      for(let d=1;d<=(drag?36:30);d++){
        const tag=await page.evaluate(([profil,i,d])=>{
          const t=window.tag(profil,310021+73*i+d*137,d);
          const kauf=profil.drag?window.kaufen():[];
          return {...t,i,d,kauf,...window.fortschritt()};
        },[profil,i,d]);
        laden+=tag.netto-tag.kauf.reduce((sum,z)=>sum+z[1],0);
        stadt+=tag.stadtDelta;
        assert.equal(laden,tag.kasse);
        assert.equal(stadt,tag.stadt);
        assert.equal(tag.netto,tag.stats.earned+tag.extra-tag.abzug);
        assert.equal(tag.stats.wrong,tag.aktionen.fehlgriff??0);
        if(!drag)assert.deepEqual([tag.sterne,laden,stadt],[0,0,0]);
        appendFileSync(dir,JSON.stringify(tag)+'\n');
        console.log(id,i,d,tag.sterne,laden,stadt,tag.abgabe);
        if(tag.sterne>=30&&tag.leitung&&stadt+tag.abgabe>=3680)break;
      }
    }
  }
}
