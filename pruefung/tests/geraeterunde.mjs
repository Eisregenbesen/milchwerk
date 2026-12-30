import {vorbereiten,bildfenster,palettenstoss} from './leistungsprobe.mjs';

// Eine vollständige Vergleichsrunde in der App und in der eigenständigen Browserdatei.
// Der Generator bettet diese Funktion samt den drei Spielhelfern unverändert ein.
export async function geraeterunde(profil,grenze,stand,abbruch,abschnitt,startMs=performance.now()) {
  const g=__game;
  const warten=ms=>new Promise(r=>setTimeout(r,ms));
  async function bis(test,ms,hinweis) {
    const ende=performance.now()+ms;
    while(!test()){
      if(abbruch())throw Error('Messung abgebrochen.');
      if(performance.now()>ende)throw Error(hinweis);
      await warten(100);
    }
  }
  const {einwohner}=vorbereiten(profil);
  __save().bildrate=grenze;
  await bis(()=>__music.music.now().running&&__music.music.now().song,10000,'Der Browser hat den Ton nicht gestartet.');
  // Ohne Spielschleife den tatsächlich gelieferten Browser-Takt schätzen.
  g.loop.sleep();
  const takt=[];
  await new Promise(resolve=>{
    function naechstes(t){
      takt.push(t);
      if(t-takt[0]<1800)requestAnimationFrame(naechstes);
      else resolve();
    }
    requestAnimationFrame(naechstes);
  });
  const hz=+(1000*(takt.length-1)/(takt.at(-1)-takt[0])).toFixed(1);
  if(abbruch())throw Error('Messung abgebrochen.');
  g.loop.wake();
  const werte=[];
  const aufloesung=()=>[+g.canvas.getAttribute('width'),+g.canvas.getAttribute('height')];
  const messen=async(name,ort,ms,aufVerkauf=false,vorSchritt)=>{
    if(abbruch())throw Error('Messung abgebrochen.');
    const start=aufloesung();
    const messung=await bildfenster({ort,ms,aufVerkauf,vorSchritt,startMs});
    if(abbruch()||document.hidden||messung.dauer<ms/1000||!isFinite(messung.fps)||!__music.music.now().running)
      throw Error('Bitte das Fenster im Vordergrund und gleich groß lassen. Die Messung wurde verworfen.');
    const e={name,start,ende:aufloesung(),...messung};
    werte.push(e);
    abschnitt?.(e);
    return e;
  };
  let seed=210021;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  __save().eventDay=__save().day;
  __save().eventId='';
  g.scene.getScene('Menu').scene.start('Game',{quiet:true,back:'Map'});
  const s=g.scene.getScene('Game');
  await bis(()=>{
    if(!g.scene.isActive('Game'))return false;
    if(s.talkNow)s.endTalk();
    if(!s.running)s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input)?.emit('pointerdown',s.input.activePointer);
    return s.running;
  },30000,'Großmarkt konnte nicht geöffnet werden.');
  if(s.sorters.length!==3||s.stations.length!==3||s.shelves.length!==9)throw Error('Ausbau unvollständig.');
  for(const tempo of [1,3]){
    if(tempo===3)s.toggleSpeed();
    const name='Großmarkt '+tempo+'×';
    await stand(tempo===1?1:2,name);
    await warten(2500);
    const e=await messen(name,'Schicht',10000,true);
    if(!s.running||e.tempo!==tempo||!e.verkaeufe)throw Error('Keine vollständige Schicht gemessen.');
  }
  s.toggleSpeed();
  await stand(3,'Paletten & Verkäufe');
  const last=[];
  let naechster=performance.now()+350;
  const stoss=()=>{
    const t=performance.now();
    if(t<naechster||last.length===6)return;
    naechster=t+1200;
    const inhalt=palettenstoss(s),dauerMs=performance.now()-t;
    last.push({...inhalt,sek:Math.round(t-startMs)/1000,dauerMs:+dauerMs.toFixed(2)});
    return dauerMs;
  };
  const spur=()=>{try{return stoss();}catch(e){fehler=e;}};
  let fehler;
  const e=await messen('Paletten & Verkäufe','Schicht',8500,false,spur);
  if(fehler)throw fehler;
  if(last.length!==6||!s.running||last.some(x=>x.verkaeufe!==2))throw Error('Lastprobe unvollständig.');
  e.stoesse=last;
  await stand(4,'Stadtfahrt');
  // Ein fertig gespielter Teststand. Durch endFest() öffnete sich sonst das Finale vor der Messfahrt.
  __save().city.fest=true;
  if(!__save().story.moments.includes('finale'))__save().story.moments.push('finale');
  s.scene.start('Map',{quiet:true});
  const m=g.scene.getScene('Map');
  await bis(()=>g.scene.isActive('Map')&&m.boden?.aufgebaut&&m.bilder?.aufgebaut,120000,'Die Stadtkarte wurde nicht geladen.');
  function frei(uebersicht){
    const kapitel=__story.chapter;
    if(m.festBox||kapitel.finale||kapitel.scene||kapitel.postcard||m.busy||
        (uebersicht?m.card?.id!=='uebersicht':m.card))throw Error('Die Stadt ist durch einen Dialog verdeckt.');
  }
  m.closeCard(false);
  m.setView(1800,2000,1);
  await warten(2500);
  frei(false);
  await messen('Stadtfahrt','Fahrt',10000);
  frei(false);
  await stand(5,'Übersicht');
  m.openOverview();
  await warten(1300);
  frei(true);
  await messen('Übersicht','Karte',6000);
  frei(true);
  m.closeCard(false);
  for (const [nr,art,y,z] of [[6,'Schieben',900,1],[7,'Zoom',2100,1.08]]) {
    await stand(nr,art);
    m.setView(1800,y,z);
    await warten(1200);
    frei(false);
    await messen(art,art,6000);
    frei(false);
  }
  // Eigene Zusatzprobe. Die sieben bisherigen Abschnitte bleiben vergleichbar.
  await stand(8,'Stadtleben');
  const sv=__save(), alltag=m.viertelLeben;
  const eis=__town.layout.placed.find(p=>p.id==='eisdiele');
  if (!eis || !alltag) throw Error('Eisdiele für den Stadttest fehlt.');
  __town.clock=()=>new Date(2026,6,15,8,30);
  sv.plus.leben.regen=0;
  for(const id of sv.city.shipped)sv.zahl['andrang_'+id]=1;
  sv.city.crew.milchbote=0;
  sv.city.stock={rohmilch:1};
  sv.city.carry.w_eisdiele=0;
  sv.city.made.eisdiele=0;
  Object.assign(sv.erzaehlt.mia,{phase:3,wahl:1,fortschritt:1,anfang:0});
  alltag.neu();
  m.setView((eis.c+.5)*96,(eis.r+.5)*96,1.3);
  await bis(()=>m.bilder.aufgebaut,60000,'Die Stadtmotive wurden nicht geladen.');
  await warten(1500);
  frei(false);
  const leben=await messen('Stadtleben','Eisdiele',8000);
  leben.stadtfiguren=alltag.alltag.figuren.length;
  leben.mia=!!alltag.alltag.mia?.bild.visible;
  leben.lieferziel=alltag.alltag.tour?.ziel||'';
  frei(false);
  if(profil.sammeln){
    // Drei sichtbare Abholungen über denselben Weg wie ein Tipp auf die
    // Warenblase. Nur der abgetrennte Teststand bekommt fertige Produktion.
    await stand(9,'Einsammeln');
    const ziel=3;
    let bereit=performance.now()+400,anzahl=0,menge=0,ausgelegt=false;
    const holen=()=>{
      const t=performance.now();
      if(anzahl===ziel||t<bereit)return;
      const id='eisdiele';
      if(!ausgelegt){
        sv.city.made[id]=2;
        m.goodsTick();
        ausgelegt=true;
        bereit=t+650;
        return;
      }
      const n=m.collectGoods(id);
      menge+=n;anzahl++;
      ausgelegt=false;
      bereit=t+1250;
      return performance.now()-t;
    };
    const abholung=await messen('Einsammeln','Sammeln',8000,false,holen);
    abholung.abholungen=anzahl;
    abholung.eingelagert=menge;
    if(anzahl!==ziel||menge<ziel)throw Error('Abholungen unvollständig.');
    frei(false);
  }
  return {einwohner,browserHz:hz,werte};
}
