// Nach build:single. Die echte Stadtkarte mit gefüllter Supermarktkasse in beiden Ausrichtungen.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {messe} from './stadtprobe.mjs';

const hoch=process.env.HOCH==='1';
await messe(process.env.URL,async page=>{
  const werte=await page.evaluate(()=>{
    const s=__save(), markt=s.shops.markt, stunde=3600000;
    delete s.city.rush.markt;
    const st=m.src.market('markt');
    if(st.state!=='laeuft')throw Error('Supermarkt ohne Leitung');
    const basis=Math.round(500*st.efficiency*st.bonus), normal=Math.round(.8*basis);
    const voll=Math.floor(basis*(st.tillHours+2));
    const rate=(voll-normal*st.tillHours)/8;
    const prozent=Math.round(100*rate/normal);
    const zeilen=[];
    const zeige=(h,lang)=>{
      m.closeCard(false);
      s.lang=lang;
      markt.tillAt=Date.now()-h*stunde;
      m.openCard('markt',false);
      step(3,false);
      const texte=[];
      function lies(o){
        if(o.type==='Text')texte.push(o.text);
        if(o.list)o.list.forEach(lies);
      }
      m.card.parts.forEach(lies);
      const zeile=texte.find(t=>t.includes(String(prozent))&&t.includes('%'));
      if(!zeile||zeile.includes('{'))throw Error(JSON.stringify({lang,h,texte,prozent}));
      zeilen.push([lang,h,zeile]);
    };
    for(const lang of ['en','es','ru','de']){
      zeige(1,lang);
      zeige(st.tillHours+3,lang);
    }
    step(30);
    return {normal,voll,prozent,zeilen,h:st.tillHours,rate};
  });
  assert.equal(werte.zeilen.length,8);
  assert.match(werte.zeilen.at(-1)[2],/Reserve/);
  if(process.env.BILDER){
    const daten=await page.evaluate(()=>__game.canvas.toDataURL().split(',')[1]);
    writeFileSync(process.env.BILDER+'/reserve-'+(hoch?'hoch':'quer')+'.png',Buffer.from(daten,'base64'));
  }
  const betraege=await page.evaluate(({h})=>{
    m.closeCard(false);
    const s=__save(), start=s.stadt, stunde=3600000;
    const geld=[1,h+3,24].map(zeit=>{
      s.shops.markt.tillAt=Date.now()-zeit*stunde;
      const n=m.src.collect('markt');
      if(m.src.collect('markt')!==0)throw Error('Doppelt abgeholt');
      return n;
    });
    return {geld,summe:s.stadt-start};
  },werte);
  assert.deepEqual(betraege.geld,[werte.normal,Math.floor(werte.normal*werte.h+3*werte.rate),werte.voll]);
  assert.equal(betraege.summe,betraege.geld.reduce((a,b)=>a+b,0));
  console.log(hoch?'Hochformat':'Querformat','· Kassenbeträge und Reserve OK',werte,betraege);
},hoch?{viewport:{width:390,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1440,height:810}});
