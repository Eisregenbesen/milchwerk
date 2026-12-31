// Dieselbe Schicht und dieselben Messpunkte in Playwright und auf dem Telefon.
// Beide Funktionen laufen ohne importierte Variablen direkt im Spielkontext.
export function vorbereiten({city,maschinen,ton}) {
  const sv=__save(),u={h_leitung:1};
  for(const h of __costs.HELPERS)u['h_'+h.id]=h.max;
  for(const a of __costs.UPGRADES)u[a.id]=a.max;
  for(const g of __costs.GROUPS){
    u['s_'+g.id]=1;
    for(const a of __costs.SORTER_PARTS)if(!a.only||a.only===g.id)u['s_'+g.id+'_'+a.id]=a.max;
  }
  const shop=()=>({day:60,stars:60,level:6,xp:50000,taler:250000,news:15,seen:15,newSorts:[],stock:{},upgrades:{...u,...maschinen},
    streak:0,tillAt:Date.now(),totalEarned:900000,regular:null,eventId:'',eventDay:60});
  const mode='gross';
  Object.assign(sv,{...shop(),mode,started:true,lang:'de',know:15,stadt:8000000,wishSeen:true,tutDone:true,...(ton?{}:{music:0,sound:0,umgebung:0}),
    hubSeen:true,calm:false,marktOpen:true,schoenSeen:true,heuteSeen:true,miles:city.shipped.map(id=>id+'-sterne'),
    shops:Object.fromEntries(city.shipped.filter(id=>id!==mode).map(id=>[id,shop()]))});
  Object.assign(sv.city,city,{name:'Lindenau',werkLevel:10});
  Object.assign(sv.city.kampf,{seen:true,stage:51,best:50,auto:false,fast:false,schutz:3});
  sv.story.prolog='gesehen';sv.story.handover=99;
  sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung','eil','joghurt','gross','ereignis','kh-uhr','kh-hanne','kh-regen','noergler','schnapper','stamm','pfand','kuehl','mittag','angebot','vor','kontrolle','doppel','wache','endspurt',
    'hand','grossandrang','letztes-herz','kontrolle-streng']; // seit 0.99.54: Jedes Mal hält Jacki dafür einmal die Schicht an
  sv.lern.da=[...sv.story.moments];sv.erfolge=[...__schmuck.erfolgeIds];sv.look.peek=sv.look.told=99;
  sv.funde.waren=__funde.ALBUM_WAREN.map(w=>w.id);sv.funde.warenSeen=[...sv.funde.waren];
  sv.sammeln.blatt=__sammeln.BLAETTER.map(b=>b.id);
  __town.storyOffer=null;
  return {mode,webgl:!!__game.renderer.gl,einwohner:__city.cityBonus(sv.city).residents};
}

// Bildabstand bis zum nächsten POST_RENDER. 'cpu' misst die verstrichene Zeit
// von PRE_STEP bis POST_RENDER im Prozess, einschließlich Wartezeiten auf der VM.
export function bildfenster({ort,ms,aufVerkauf=false,vorSchritt,startMs=0}) {
  return new Promise(resolve=>{
    const g=__game,s=g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor'),anfang=performance.now();
    const delta=[],arbeit=[],simulation=[],zeichnen=[], vorab=window.__tempo?.flaechen??0,bedient=s.stats?.served??0;
    let letzter,pre,render,verlaengert=false,begrenztMs=0,zwischenMs=0;
    let schritt,paletteMs=0,kameraMs=0,stadtBilder=0,texte=window.__tempo?.geladen??0;
    const spitzen=[],aktionen=[],rund=x=>+x.toFixed(2);
    const spur=window.__takt?.zeitspur, phasen={}, bildMs={};
    const detailBilder=[0,0,0];
    const treffer=window.__tempo?.regalTreffer??0;
    const mobil=window.__takt?.mobilStat;
    const vorher=mobil?.vorher??0,gespart=mobil?.gespart??0;
    const druckStart=window.__tempo?.druckTreffer??0, neuStart=window.__tempo?.druckNeu??0;
    const pruefStart=mobil?.pruefMs??0;
    let langsam=0,serie=0,laengste=0,warteSpitzen=0,spielSpitzen=0;
    const uploads=window.__tempo?.geladen??0,vertagt=window.__tempo?.textVertagt??0;
    let bildStart,impulsMs,entfernt=0;
    const werte=(name,dauer)=>{
      const p=phasen[name]??={aufrufe:0,gesamtMs:0,maxMs:0};
      p.aufrufe++;p.gesamtMs+=dauer;
      p.maxMs=Math.max(p.maxMs,dauer);
      bildMs[name]=(bildMs[name]??0)+dauer;
    };
    if(spur)spur.wert=werte;
    const weg=()=>{entfernt++;};
    g.textures?.on('removetexture',weg);
    const neu=key=>{if(key.startsWith('karte3d-'))stadtBilder++;};
    g.textures?.on('addtexture',neu);
    const vor=()=>{render=performance.now();};
    // Die ersten fünf Messfenster bleiben mit 0.99.33 vergleichbar.
    // In den beiden Zusatzfenstern gehört auch die Kamerabewegung zur Messzeit.
    const begin=()=>{
      schritt=performance.now();
      // Phasers Zeitstempel stammt aus dem Browser-Callback. Die Differenz
      // zum Schritteintritt ist keine direkte Messung der GPU oder der GC.
      const zeit=g.loop?.now;
      impulsMs=zeit>0 && zeit<=schritt && bildStart>0 && zeit>bildStart ? rund(zeit-bildStart) : undefined;
      bildStart=zeit;
      paletteMs=vorSchritt?.()||0;
      pre=vorSchritt?performance.now():schritt;
      if(ort==='Schieben'){
        const f=2*Math.PI*(pre-anfang)/ms;
        s.setView(1800+1070*Math.sin(f),2100-1200*Math.cos(f),1);
      }else if(ort==='Zoom'){
        const z=1.08+.49*Math.sin(4*Math.PI*(pre-anfang)/ms);
        s.input.emit('wheel',s.mid,[],0,Math.log(s.view.z/z)/.0016,0);
      }
    };
    function fertig(){
      const t=performance.now(),sek=(t-anfang)/1000;
      const geladen=window.__tempo?.geladen??0;
      if(letzter!==undefined){
        const dt=t-letzter,grenze=window.__takt?.anzeige?.grenze;
        const stufe=window.__takt?.kulisse?.stufe(s.scene.key)??0;
        detailBilder[stufe]++;
        if(grenze===60)begrenztMs+=dt;
        if(grenze===90)zwischenMs+=dt;
        // 25 ms liegt genau zwischen einem und zwei 60-Hz-Intervallen.
        // Ein etwas späteres normales Displaybild zählt so noch nicht als Aussetzer.
        if (dt>=25) { langsam++; serie++; if (serie>laengste) laengste=serie; }
        else serie=0;
        delta.push(dt);arbeit.push(t-pre);simulation.push(render-pre);zeichnen.push(t-render);
        // Zeit vor PRE_STEP umfasst auch das Warten auf das nächste Browserbild.
        // Bei Fahrt liegt die Kamerabewegung genau in diesem Intervall.
        // Die vollständigen Bilder aller Lieferungen und Abholungen festhalten,
        // auch wenn sie unter der Schwelle für lange Bildpausen bleiben.
        if (paletteMs>0) {
          const phasenMs={};
          for(const k in bildMs)if(bildMs[k]>0)phasenMs[k]=rund(bildMs[k]);
          aktionen.push({sek:Math.round(schritt-startMs)/1000,abstandMs:rund(dt),vorSchrittMs:rund(schritt-letzter),
            aktionMs:rund(paletteMs),simulationMs:rund(render-pre),zeichnenMs:rund(t-render),
            textUploads:geladen-texte,phasenMs});
        }
        if(dt>50){
          // Vor PRE_STEP kann auch Browserarbeit liegen. Keine Zuordnung
          // zu GPU, Speicherbereinigung oder Betriebssystem ohne eigene Messung.
          if(schritt-letzter>dt/2)warteSpitzen++; else spielSpitzen++;
          const phasenMs={};
          for(const k in bildMs)if(bildMs[k]>0)phasenMs[k]=rund(bildMs[k]);
          spitzen.push({sek:Math.round(t-startMs)/1000,abstandMs:rund(dt),vorSchrittMs:rund(schritt-letzter),
            impulsMs,startversatzMs:impulsMs!==undefined?rund(schritt-bildStart):undefined,phasenMs,entfernt,detail:stufe,
            kameraDarinMs:rund(kameraMs),paletteMs:ort==='Sammeln'?0:rund(paletteMs),...(ort==='Sammeln'?{sammelMs:rund(paletteMs)}:{}),simulationMs:rund(render-pre),
            zeichnenMs:rund(t-render),stadtBilder,textUploads:geladen-texte,grenze});
          spitzen.sort((a,b)=>b.abstandMs-a.abstandMs);
          if(spitzen.length>24)spitzen.pop();
        }
      }
      for(const k in bildMs)bildMs[k]=0;
      entfernt=0;stadtBilder=0;texte=geladen;letzter=t;
      if(ort==='Fahrt'){
        const f=2*Math.PI*sek/(ms/1000);
        const von=performance.now();
        s.setView(1800+1280*Math.sin(f),2100-1440*Math.cos(f),.8+.4*Math.sin(2*f));
        kameraMs=performance.now()-von;
      }
      if(t-anfang<ms&&s.scene.isActive())return;
      // Bei sehr langsamem Software-WebGL vergeht erheblich weniger Spielzeit.
      // Alle Bilder mitzählen, auch wenn der erste Verkauf länger als zehn Sekunden braucht.
      if(aufVerkauf&&s.running&&s.scene.isActive()&&s.stats.served===bedient&&t-anfang<ms+50000){
        verlaengert=true;
        return;
      }
      if(spur?.wert===werte)spur.wert=undefined;
      for(const p of Object.values(phasen)){
        p.gesamtMs=rund(p.gesamtMs);p.maxMs=rund(p.maxMs);
      }
      g.textures?.off('removetexture',weg);
      g.textures?.off('addtexture',neu);
      g.events.off('prerender',vor);g.events.off('prestep',begin);g.events.off('postrender',fertig);
      const q=(a,p)=>+a[Math.floor((a.length-1)*p)]?.toFixed(2);
      delta.sort((a,b)=>a-b);arbeit.sort((a,b)=>a-b);
      simulation.sort((a,b)=>a-b);zeichnen.sort((a,b)=>a-b);
      resolve({verlaengert:verlaengert||undefined,bilder:delta.length,dauer:+sek.toFixed(2),fps:+(1000*delta.length/delta.reduce((a,b)=>a+b,0)).toFixed(2),
        median:q(delta,.5),p95:q(delta,.95),p99:q(delta,.99),max:q(delta,1),lang:delta.filter(x=>x>50).length,cpu:q(arbeit,.5),cpu95:q(arbeit,.95),
        simulation:q(simulation,.5),zeichnen:q(zeichnen,.5),flaechenProBild:+(((window.__tempo?.flaechen??0)-vorab)/(delta.length+1)).toFixed(2),
        anteil833:+(100*arbeit.filter(t=>t<=1000/120).length/arbeit.length).toFixed(2),
        anteil714:+(100*arbeit.filter(t=>t<=1000/140).length/arbeit.length).toFixed(2),
        abSek:Math.round(anfang-startMs)/1000,spitzen,phasen,detailBilder,aktionen:aktionen.length?aktionen:undefined,
        regalTreffer:(window.__tempo?.regalTreffer??0)-treffer,
        mobilGruppen:(mobil?.vorher??0)-vorher,mobilGespart:(mobil?.gespart??0)-gespart,
        ab25ms:langsam,serie25ms:laengste,warteSpitzen,spielSpitzen,
        mobilPruefMs:rund((mobil?.pruefMs??0)-pruefStart),
        druckTreffer:(window.__tempo?.druckTreffer??0)-druckStart,druckNeu:(window.__tempo?.druckNeu??0)-neuStart,
        textUploads:(window.__tempo?.geladen??0)-uploads,textVertagt:(window.__tempo?.textVertagt??0)-vertagt,
        anteilLimit90:rund(100*zwischenMs/delta.reduce((a,b)=>a+b,0)),
        anteilLimit60:+(100*begrenztMs/delta.reduce((a,b)=>a+b,0)).toFixed(2),
        hz:window.__takt?.anzeige?.hz,ziel:window.__takt?.anzeige?.ziel,detail:window.__takt?.kulisse?.stufe(s.scene.key),
        verkaeufe:ort==='Schicht'?s.stats.served-bedient:undefined,tempo:ort==='Schicht'?s.speed:undefined,
        rest:ort==='Schicht'?+s.timeLeft.toFixed(1):undefined});
    }
    g.events.on('prerender',vor);g.events.on('prestep',begin);g.events.on('postrender',fertig);
  });
}

// Gezielte Lastspitze im Wegwerf-Spielstand. Alle Waren und Aufträge gehen
// durch die regulären Methoden. Dieselbe Abfolge im Versionsvergleich und am PC.
export function palettenstoss(s) {
  for(const o of s.orders) if(o) s.closeOrder(o,0);
  const faecher=s.shelves.filter(sh=>!sh.product.ripens)
    .sort((a,b)=>(b.cap-s.used(b))-(a.cap-s.used(a))).slice(0,2);
  const vorher=s.stats.sorted, verkauft=s.stats.served;
  const stapel=faecher.map((sh,i)=>{
    const x=175+i*132,y=290;
    s.spawn(sh.product,7,x,y,x,y,0,false,false,4);
    const pal=s.items.at(-1);
    s.tweens.killTweensOf(pal);
    s.unpack(pal,sh);
    return [sh.product,Math.min(2,Math.floor(s.freshCount(sh)/2))];
  }).filter(([,n])=>n);
  if(stapel.length) {
    for(let slot=0;slot<2;slot++)
      s.addOrder({slot,kind:'normal',counts:stapel,pay:68,max:45,patience:45,title:'Lieferung',face:'face_'+slot});
    s.updateOrders(0);
    for(const o of [...s.orders]) if(o?.ready) s.tryServe(o);
  }
  return {paletten:faecher.length,eingeraeumt:s.stats.sorted-vorher,verkaeufe:s.stats.served-verkauft};
}
