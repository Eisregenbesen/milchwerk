// Spielstand unmittelbar vor der letzten Rate. Nach build:single mit URL, wahlweise HOCH=1, WEBGL=1 und BILDER=...
import {messe} from './stadtprobe.mjs';
import {grafikUrl} from './grafik.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {URL,BILDER}=process.env, hoch=process.env.HOCH==='1';
await messe(grafikUrl(URL,!!process.env.WEBGL),async p=>{
  const fehler=[];
  p.on('console',msg=>{if(msg.type()==='error')fehler.push(msg.text())});
  const bild=async name=>{
    if(!BILDER)return;
    const data=await p.evaluate(()=>{step(1);return __game.canvas.toDataURL()});
    writeFileSync(BILDER+'/'+name+(hoch?'-hoch':'')+'.png',Buffer.from(data.split(',')[1],'base64'));
  };
  const tippen=async (name,n=40)=>{
    const [x,y]=await p.evaluate(name=>{
      const g=__game,r=g.canvas.getBoundingClientRect();
      const o=name==='Blase'?__story.bubbles()[0].center:(name.startsWith('werk:')?b:m).children.getByName(name);
      if(!o||name!=='Blase'&&!o.input?.enabled)throw Error('Kein Ziel für '+name);
      return [r.left+o.x*r.width/g.scale.width,r.top+o.y*r.height/g.scale.height];
    },name);
    if(hoch)await p.touchscreen.tap(x,y);
    else await p.mouse.click(x,y);
    await p.evaluate(n=>step(n),n);
  };
  const kauf=await p.evaluate(hoch=>{
    window.sv=__save();window.stadt=sv.city;
    sv.story.moments=sv.story.moments.filter(k=>k!=='finale');
    sv.story.cards=sv.story.cards.filter(k=>k!=='finale');
    stadt.fest=false;stadt.feste=[];stadt.werkLevel=1;
    delete stadt.built.milchwerk;stadt.werkBau=2;stadt.goals=Array(7).fill(true);
    stadt.werkProbe={ware:24,auftrag:3,gast:15};
    stadt.progress.milchwerk=__city.building('milchwerk').parts.map(t=>t.n);
    stadt.plans=['milchwerk'];sv.stadt=655000;sv.zahl.bedient=4708;
    sv.calm=true;
    m.scene.start('Bauhof',{back:'Map',quiet:true});step(12,false);
    window.b=__game.scene.getScene('Bauhof');
    const vorher=sv.sahne;
    b.children.getByName('hof:bauen:milchwerk').emit('pointerdown');step(160);
    return [stadt.built.milchwerk,sv.stadt,sv.sahne-vorher,!!b.children.getByName('werk:feier'),
      !hoch||!!b.children.getByName('hof:alle'),!!__game.renderer.gl];
  },hoch);
  console.log('Kauf',kauf);
  assert.deepEqual(kauf,[1,0,10,true,true,!!process.env.WEBGL]);
  await bild('Einladung');
  if(!hoch)await p.evaluate(()=>{sv.calm=false});
  await tippen('werk:feier',5);
  await p.evaluate(()=>{sv.calm=false});
  await p.waitForFunction(()=>{step(6);return __game.scene.isActive('Map')&&!!m.children.getByName('fest:schnitt')},null,{timeout:60000,polling:50});
  const start=await p.evaluate(()=>{
    step(40);
    window.teil=name=>m.children.getByName(name);
    window.stand=()=>[sv.stadt,sv.sahne,stadt.built.milchwerk];
    window.nachKauf=stand();
    return [stadt.fest,m.busy,teil('fest:stadt').text,teil('abend:fenster').alpha,!!teil('fest:weiter')];
  });
  assert.deepEqual(start,[false,true,'Lindenau  ·  4.708 Gäste bedient',0,false]);
  await bild('Bandschnitt');
  await tippen('fest:schnitt',5);
  assert.equal(await p.evaluate(()=>teil('fest:weiter')?.input?.enabled),false);
  const wirkung=await p.evaluate(()=>{
    step(61);
    return [teil('abend:fenster').alpha,teil('abend:feuerwerk').commandBuffer.length>0,teil('fest:wirkung').text,
      teil('fest:weiter').input.enabled,stadt.fest];
  });
  assert.deepEqual(wirkung,[1,true,hoch?'Alle Märkte: +25 % Ertrag und Baustoff':'Alle Märkte: +25 % Ertrag und Baustoff    ·    Ware hält 30 % länger    ·    +10 Sahne',true,false]);
  await bild('Lichter');
  await tippen('fest:weiter');
  const gruppe=await p.evaluate(()=>[__story.chapter.scene,m.busy,stadt.fest,m.children.list.filter(o=>o.who&&o.depth>=6400).length]);
  assert.deepEqual(gruppe,['finale',true,true,10]);
  await bild('Gruppenbild');
  for(const wer of ['graf','jacki','graf']){
    assert.equal(await p.evaluate(()=>__story.bubbles()[0]?.who),wer);
    if(wer==='jacki')await bild('Jacki');
    await tippen('Blase',65);
    if(wer==='jacki'){
      assert.equal(await p.evaluate(()=>m.children.list.find(o=>o.who==='graf'&&o.depth>=6400)?.mood),'kaese');
      await bild('Kaesemeister');
    }
  }
  const pruefe=async()=>{
    const [aktuell,gekauft,rest]=await p.evaluate(()=>{
      const s=JSON.parse(localStorage.getItem('milchwerk-save-v2'));
      return [stand(),nachKauf,[!!m.festBox,m.busy,__story.chapter.scene,s.city.fest,
        s.story.moments.filter(k=>k==='finale').length,s.story.cards.filter(k=>k==='finale').length,
        m.textures.getTextureKeys().filter(k=>k.startsWith('abend:'))]];
    });
    assert.deepEqual(aktuell,gekauft);
    assert.deepEqual(rest,[false,false,'',true,1,1,[]]);
  };
  await pruefe();
  await bild('Stadt');
  for(const lang of ['en','es','ru','de']){
    await p.evaluate(lang=>{
      sv.lang='de';sv.calm=true;sv.bigText=true;sv.zahl.bedient=0;
      m.openCard('werk',false);step(32,false);
      const knopf=m.card.parts[1].list.find(o=>o.list?.some(t=>t.text==='Fest noch einmal'));
      sv.lang=lang;
      knopf.emit('pointerdown');step(8);
      if(lang==='de'&&!teil('fest:stadt').text.includes('Vom Hofladen'))throw Error('Rückblick');
    },lang);
    await tippen('fest:schnitt',12);
    const ruhig=await p.evaluate(()=>{
      const f=teil('abend:feuerwerk'),n=f.commandBuffer.length;step(100);
      const texte=m.festBox.filter(o=>o.type==='Text'&&o.visible);
      return [teil('abend:fenster').alpha,n>0&&n===f.commandBuffer.length,texte.filter(o=>o.text.includes('{')||
        o.getBounds().left<0||o.getBounds().right>__game.scale.width).map(o=>o.text)];
    });
    assert.deepEqual(ruhig,[1,true,[]]);
    if(lang==='ru')await bild('GrossUndRuhig');
    await tippen('fest:weiter');
    await pruefe();
  }
  await p.evaluate(()=>{m.scene.restart({quiet:true});step(8,false)});
  await p.waitForFunction(()=>{step(4,false);return m.boden?.aufgebaut&&m.bilder?.aufgebaut},null,{timeout:90000,polling:50});
  await p.evaluate(()=>step(95));
  await pruefe();
  assert.deepEqual(fehler,[]);
  console.log(hoch?'Touch hoch':'Maus quer',kauf[5]?'WebGL':'Canvas','Kauf, Band, Fenster, Finale, Notizbuch, vier Wiederholungen und Kartenwechsel OK');
},hoch?{viewport:{width:390,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1280,height:720}});
