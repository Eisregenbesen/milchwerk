// Zwei Raten bezahlen, Eröffnung mit der Baukasse, besondere Schicht von der Karte aus. Nach build:single mit URL, wahlweise HOCH=1 und BILDER=...
// Seit 0.99.54 senkt die Baukasse die Rate. Die alte Liste „Generalprobe“ steht nur noch da, bis die neue Tafel kommt, und zählt nichts mehr.
import {messe} from './stadtprobe.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {URL,BILDER}=process.env, hoch=process.env.HOCH==='1';
await messe(URL,async p=>{
  const bild=async name=>{
    if(!BILDER)return;
    const data=await p.evaluate(()=>{step(2);return __game.canvas.toDataURL();});
    writeFileSync(BILDER+'/'+name+(hoch?'-hoch':'')+'.png',Buffer.from(data.split(',')[1],'base64'));
  };
  const bezahlt=await p.evaluate(()=>{
    window.sv=__save();window.stadt=sv.city;
    window.teil=name=>m.card.parts[1].getByName(name);
    delete stadt.built.milchwerk;stadt.werkBau=1;stadt.goals=Array(7).fill(true);
    const plan=__city.building('milchwerk');
    stadt.progress.milchwerk=plan.parts.map(t=>t.n);stadt.plans=['milchwerk'];
    sv.stadt=1100000;sv.calm=true;sv.shops.dorf.tillAt=Date.now()-7200000;
    m.scene.start('Bauhof',{back:'Map',quiet:true});step(12,false);
    window.b=__game.scene.getScene('Bauhof');
    b.children.getByName('hof:bauen:milchwerk').emit('pointerdown');step(160);
    return [stadt.werkBau,sv.stadt,[stadt.werkKasse,stadt.werkProbe??null],b.children.getByName('werk:rest')?.text,
      !!b.children.getByName('werk:kassen'),!!b.children.getByName('hof:alle')];
  });
  assert.deepEqual(bezahlt.slice(0,3),[2,600000,[0,null]]);
  assert.match(bezahlt[3],/100.000/);
  assert(bezahlt[4]&&(!hoch||bezahlt[5]));
  await bild('Werkhalle');
  await p.evaluate(()=>{b.children.getByName('werk:probe').emit('pointerdown');step(70,false)});
  await p.waitForFunction(()=>{step(8,false);return __game.scene.isActive('Map')&&m.card?.parts[1].getByName('probe:zahl')!=null},null,{timeout:90000,polling:80});
  await p.evaluate(()=>{
    if(teil('probe:zahl').text!=='Generalprobe 0/3')throw Error('Start');
    if(!teil('probe:ware')||!teil('probe:auftrag')||!teil('probe:gast'))throw Error('Ziele');
    stadt.werkProbe={ware:24,auftrag:2,gast:8};stadt.werkKasse=15000;
    for(const lang of ['en','es','ru','de']){
      sv.lang=lang;
      m.openCard('werk',false);
      if(!teil('probe:zahl').text.includes('1/3')||teil('probe:ware')||!teil('werk:kassen'))throw Error(lang);
      if(m.card.parts[1].list.some(o=>o.type==='Text'&&o.text.includes('{')))throw Error('Platzhalter '+lang);
    }
    m.scene.restart({quiet:true,focus:'werk'});step(6,false);
  });
  await p.waitForFunction(()=>{step(3,false);return m.boden?.aufgebaut&&m.bilder?.aufgebaut&&!!m.card},null,{timeout:160000,polling:50});
  const werte=await p.evaluate(()=>{
    step(90);
    return ['probe:stand:ware','probe:stand:auftrag','probe:stand:gast','werk:rest'].map(k=>teil(k).text);
  });
  assert.deepEqual(werte.slice(0,3),['24/24','2/3','8/15']);
  assert.match(werte[3],/85.000/);
  await bild('Generalprobe');
  const ende=await p.evaluate(()=>{
    const karte=m.card;
    teil('probe:auftrag').emit('pointerdown');step(35,false);
    if(!m.card||m.card===karte||teil('probe:zahl'))throw Error('Stadtaufträge');
    m.openCard('werk',false);
    teil('probe:gast').emit('pointerdown');step(35,false);
    if(!m.card||teil('probe:zahl'))throw Error('Laden');
    stadt.werkProbe={ware:24,auftrag:3,gast:15};stadt.werkKasse=45000;sv.stadt=655000;
    m.openCard('werk',false);step(32,false);
    const fertig=[teil('probe:zahl').text,!!teil('werk:rest')];
    m.closeCard(false);
    m.scene.start('Bauhof',{back:'Map',quiet:true});step(14,false);
    b.children.getByName('hof:bauen:milchwerk').emit('pointerdown');step(12,false);
    return [...fertig,sv.stadt,stadt.built.milchwerk,stadt.werkKasse];
  });
  assert.deepEqual(ende,['Generalprobe 3/3',false,0,1,0]);
  // Besondere Schicht: Von der Karte geht es sofort in den Spieltag. Ohne sie, oder mit Schulden im Markt, zuerst in den Laden.
  const wege=[];
  for(const [markt,bau,starten,taler] of [['hof',0,true,500],['gross',1,true,-50],['gross',1,false,500]]){
    await p.evaluate(([markt,bau,starten,taler])=>{
      const S=__meister.sondertag,g=__game;
      S.endSondertag();
      for(const k of g.scene.getScenes(true))if(!['Map','Cursor'].includes(k.scene.key))g.scene.stop(k.scene.key);
      delete stadt.built.milchwerk;stadt.werkBau=bau;stadt.werkKasse=0;delete stadt.werkTag;
      g.scene.start('Map',{quiet:true});step(8,false);
      m.src.enter(markt);sv.taler=taler;
      if(starten&&S.startBautag()?.mode!==markt)throw Error('Start '+markt);
      __town.play(m,markt);
    },[markt,bau,starten,taler]);
    await p.waitForFunction(()=>{step(4,false);return __game.scene.isActive('Game')||__game.scene.isActive('Shop')},null,{timeout:90000,polling:80});
    wege.push(await p.evaluate(()=>[__game.scene.isActive('Game')?'Game':'Shop',sv.mode,__meister.sondertag.sondertag()?.art??'']));
  }
  assert.deepEqual(wege,[['Game','hof','brot'],['Shop','gross',''],['Shop','gross','']]);
  console.log(hoch?'Hochformat':'Querformat','Bau und Eröffnung OK',bezahlt,werte,ende,wege);
},hoch?{viewport:{width:390,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1440,height:810}});
