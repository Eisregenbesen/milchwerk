// Wird vom Generator mit --pc direkt in den Browser eingebettet.
// Kein Zugriff auf Nutzerdaten. Der Bericht enthält nur die Angaben unten.
export async function pcprobe(profil,version) {
  const box=document.querySelector('#mwProbe'),titel=box.querySelector('h1'),text=box.querySelector('p');
  const taste=box.querySelector('button'),wahl=box.querySelector('select'),tabelle=box.querySelector('table');
  const status=document.querySelector('#mwStand');
  const warten=ms=>new Promise(r=>setTimeout(r,ms));
  let unterbrochen=false;
  async function bis(test,ms,hinweis) {
    const ende=performance.now()+ms;
    while(!test()){
      if(unterbrochen)throw Error('Bitte das Fenster im Vordergrund und gleich groß lassen.');
      if(performance.now()>ende)throw Error(hinweis);
      await warten(100);
    }
  }
  function stop(){
    if(window.__game){
      __game.loop.sleep();
      Object.assign(__save(),{music:0,umgebung:0,sound:0});
    }
    status.hidden=true;
    box.hidden=false;
    taste.textContent='Erneut testen';
    taste.disabled=false;
    taste.onclick=()=>location.reload();
  }
  try{
    if(!window.__testSpeicher||window.localStorage!==window.__testSpeicher)throw Error('Kein getrennter Testspeicher verfügbar.');
    await bis(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,
      150000,'Spielstart fehlgeschlagen. Andere Milchwerk-Tabs schließen und erneut versuchen.');
    const hinweis=box.querySelector('#mwGrafik');
    const grund=window.__takt?.grafik||'unbekannt';
    const gpu=!!__game.renderer.gl;
    hinweis.textContent=gpu?'WebGL ist aktiv.':('Canvas ist aktiv. '+(grund==='software'?'Der Browser meldet nur Software-WebGL. ':grund==='fehlt'?'Der Browser stellt kein WebGL bereit. ':'')+
      'Für hohe Bildraten die Grafikbeschleunigung im Browser prüfen und ihn nach einer Änderung neu starten.');
    taste.disabled=false;
    taste.textContent='Mit Ton starten';
    await new Promise(resolve=>{taste.onclick=resolve;});
    taste.disabled=true;
    taste.textContent='Browser-Takt wird gemessen …';
    const g=__game,gl=g.renderer.gl;
    const startformat=[innerWidth,innerHeight,devicePixelRatio];
    document.addEventListener('visibilitychange',()=>{if(document.hidden)unterbrochen=true;});
    window.addEventListener('resize',()=>{if(startformat.join()!==[innerWidth,innerHeight,devicePixelRatio].join())unterbrochen=true;});
    const {einwohner}=vorbereiten(profil);
    __save().bildrate=Number(wahl.value);
    const ziel=wahl.selectedOptions[0].textContent;
    wahl.parentElement.hidden=true;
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
    g.loop.wake();
    const werte=[];
    const aufloesung=()=>[+g.canvas.getAttribute('width'),+g.canvas.getAttribute('height')];
    const grafik=gl?'WebGL':'Canvas';
    const bericht={version,grafik,grund,pruefung:4,fenster:startformat.slice(0,2),pixeldichte:startformat[2],browserHz:hz,
      bildrate:ziel,ton:true,einwohner,sortierer:3,werte};
    const messen=async(name,ort,ms)=>{
      const start=aufloesung();
      const messung=await bildfenster({ort,ms});
      if(unterbrochen||document.hidden||messung.dauer<ms/1000||!isFinite(messung.fps)||!__music.music.now().running)
        throw Error('Bitte das Fenster im Vordergrund und gleich groß lassen. Die Messung wurde verworfen.');
      const e={name,start,ende:aufloesung(),...messung};
      werte.push(e);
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
    box.hidden=true;
    status.hidden=false;
    for(const tempo of [1,3]){
      if(tempo===3)s.toggleSpeed();
      const name='Großmarkt '+tempo+'×';
      status.textContent=(tempo===1?'1':'2')+' / 8 · '+name;
      await warten(2500);
      const e=await messen(name,'Schicht',10000);
      if(!s.running||e.tempo!==tempo||!e.verkaeufe)throw Error('Keine vollständige Schicht gemessen.');
    }
    s.toggleSpeed();
    status.textContent='3 / 8 · Paletten & Verkäufe';
    const last=[];
    let naechster=performance.now()+350;
    const stoss=()=>{
      if(performance.now()<naechster||last.length===6)return;
      naechster=performance.now()+1200;
      last.push(palettenstoss(s));
    };
    const spur=()=>{try{stoss();}catch(e){fehler=e;}};
    let fehler;
    g.events.on('prestep',spur);
    let e;
    try{e=await messen('Paletten & Verkäufe','Schicht',8500);}
    finally{g.events.off('prestep',spur);}
    if(fehler)throw fehler;
    if(last.length!==6||!s.running||last.some(x=>x.verkaeufe!==2))throw Error('Lastprobe unvollständig.');
    e.stoesse=last;
    status.textContent='4 / 8 · Stadtfahrt';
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
    status.textContent='5 / 8 · Übersicht';
    m.openOverview();
    await warten(1300);
    frei(true);
    await messen('Übersicht','Karte',6000);
    frei(true);
    m.closeCard(false);
    for (const [nr,art,y,z] of [[6,'Schieben',900,1],[7,'Zoom',2100,1.08]]) {
      status.textContent=nr+' / 8 · '+art;
      m.setView(1800,y,z);
      await warten(1200);
      frei(false);
      await messen(art,art,6000);
      frei(false);
    }
    // Eigene Zusatzprobe. Die sieben bisherigen Abschnitte bleiben vergleichbar.
    status.textContent='8 / 8 · Stadtleben';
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
    titel.textContent='Deine Bildrate';
    for(const e of werte){
      const row=tabelle.tBodies[0].insertRow();
      for(const wert of [e.name,e.fps.toFixed(1),e.p95.toFixed(1)+' ms',e.p99.toFixed(1)+' ms',e.lang])
        row.insertCell().textContent=String(wert).replace('.',',');
    }
    tabelle.hidden=false;
    box.querySelector('b').textContent='Milchwerk · '+version+' · '+grafik+' · '+startformat.slice(0,2).join(' × ')+' · '+ziel;
    const zielHz=Math.min(hz,__save().bildrate||hz);
    text.textContent='Browser ohne Spiellast ca. '+hz.toLocaleString('de-DE')+' Hz. Für diesen Takt mit deiner Einstellung stehen rund '+
      (1000/zielHz).toFixed(2).replace('.',',')+' ms pro Bild zur Verfügung. 95 % bzw. 99 % der Bildabstände lagen unter dem jeweiligen Wert oder genau darauf. Die letzte Spalte zählt Pausen über 50 ms.';
    const datei=box.querySelector('a');
    datei.href=URL.createObjectURL(new Blob([JSON.stringify(bericht,null,2)],{type:'application/json'}));
    datei.download='Milchwerk-PC-'+version+'.json';
    datei.hidden=false;
    stop();
  } catch(e) {
    titel.textContent='Messung unterbrochen';
    text.textContent=e.message;
    stop();
  }
}
