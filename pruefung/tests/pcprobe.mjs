// Wird vom Generator mit --geraet oder --pc direkt in den Browser eingebettet.
// Kein Zugriff auf Nutzerdaten. Der Bericht enthält nur die Angaben unten.
export async function pcprobe(profil,version) {
  const box=document.querySelector('#mwProbe'),titel=box.querySelector('h1'),text=box.querySelector('p');
  const taste=box.querySelector('button'),wahl=box.querySelector('#mwBildrate'),tabelle=box.querySelector('table');
  const geraet=box.querySelector('#mwGeraet');
  geraet.value=navigator.userAgentData?.mobile || matchMedia('(pointer:coarse)').matches ? 'Handy' : 'PC';
  const status=document.querySelector('#mwStand');
  const warten=ms=>new Promise(r=>setTimeout(r,ms));
  let unterbrochen=false,beendet=false,wach;
  async function bis(test,ms,hinweis) {
    const ende=performance.now()+ms;
    while(!test()){
      if(unterbrochen)throw Error('Bitte das Fenster im Vordergrund und gleich groß lassen.');
      if(performance.now()>ende)throw Error(hinweis);
      await warten(100);
    }
  }
  function stop(){
    beendet=true;
    wach?.release().catch(()=>{});
    if(window.__game){
      __game.loop.sleep();
      Object.assign(__save(),{music:0,umgebung:0,sound:0});
    }
    status.hidden=true;
    box.hidden=false;
    box.scrollTop=0;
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
    hinweis.textContent=(gpu?'WebGL':'Canvas')+' aktiv · Für den Vergleich „Automatisch“ wählen.';
    taste.disabled=false;
    taste.textContent='Mit Ton starten';
    await new Promise(resolve=>{taste.onclick=resolve;});
    taste.disabled=true;
    taste.textContent='Browser-Takt wird gemessen …';
    const g=__game,gl=g.renderer.gl;
    // Manche Mobilbrowser bieten die Bildschirmsperre nur auf HTTPS-Seiten an.
    if(navigator.wakeLock)navigator.wakeLock.request('screen').then(lock=>{
      if(beendet)return lock.release();
      wach=lock;
    }).catch(()=>{});
    const startformat=[innerWidth,innerHeight,devicePixelRatio];
    document.addEventListener('visibilitychange',()=>{if(document.hidden)unterbrochen=true;});
    window.addEventListener('resize',()=>{if(startformat.join()!==[innerWidth,innerHeight,devicePixelRatio].join())unterbrochen=true;});
    const ziel=wahl.selectedOptions[0].textContent;
    box.querySelector('.optionen').hidden=true;
    const runde=await geraeterunde(profil,Number(wahl.value),(nr,name)=>{
      box.hidden=true;
      status.hidden=false;
      status.textContent=nr+' / 8 · '+name;
    },()=>unterbrochen);
    const {werte,browserHz:hz}=runde;
    const grafik=gl?'WebGL':'Canvas';
    const bericht={version,grafik,grund,pruefung:4,fenster:startformat.slice(0,2),pixeldichte:startformat[2],
      bildrate:ziel,ton:true,sortierer:3,...runde,geraet:geraet.value};
    titel.textContent='Deine Bildrate';
    for(const e of werte){
      const row=tabelle.tBodies[0].insertRow();
      for(const wert of [e.name,e.fps.toFixed(1),e.p95.toFixed(1)+' ms',e.p99.toFixed(1)+' ms',e.lang])
        row.insertCell().textContent=String(wert).replace('.',',');
    }
    tabelle.hidden=false;
    box.querySelector('section').classList.add('fertig');
    box.querySelector('b').textContent=geraet.value+' · '+version+' · '+grafik+' · '+startformat.slice(0,2).join(' × ');
    text.textContent='Browser ohne Spiellast ca. '+hz.toLocaleString('de-DE')+' Hz · '+ziel+
      '. Die letzte Spalte zählt Pausen über 50 ms. Speichere die JSON-Datei für den Vergleich.';
    const datei=box.querySelector('a');
    const daten=new Blob([JSON.stringify(bericht,null,2)],{type:'application/json'});
    datei.href=URL.createObjectURL(daten);
    datei.download='Milchwerk-'+geraet.value+'-'+version+'.json';
    datei.textContent='Messbericht speichern (.json)';
    datei.hidden=false;
    // Der Download bleibt auch dann nutzbar, wenn das System keine JSON-Dateien teilt.
    if(geraet.value==='Handy' && navigator.share && navigator.canShare && window.File){
      let files;
      try{
        const dateien=[new File([daten],datei.download,{type:daten.type})];
        if(navigator.canShare({files:dateien}))files=dateien;
      }catch{ /* Manche Dateibetrachter sperren das Teilen. */ }
      if(files){
        const teilen=document.createElement('button');
        teilen.id='mwTeilen';
        teilen.textContent='Datei teilen';
        teilen.onclick=async()=>{
          try{await navigator.share({files});}
          catch(e){if(e.name!=='AbortError')teilen.textContent='Bitte oben als Datei speichern';}
        };
        taste.before(teilen);
      }
    }
    stop();
  } catch(e) {
    titel.textContent='Messung unterbrochen';
    text.textContent=e.message;
    stop();
  }
}
