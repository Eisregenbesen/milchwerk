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
  sv.story.moments=['tag1','kauf','helfer','sortierer','sortierer-greift','ordnung','eil','joghurt','gross','ereignis','kh-uhr','kh-hanne','kh-regen','noergler','schnapper','stamm','pfand','kuehl','mittag','angebot','vor','kontrolle','doppel','wache','endspurt'];
  sv.lern.da=[...sv.story.moments];sv.erfolge=[...__schmuck.erfolgeIds];sv.look.peek=sv.look.told=99;
  sv.funde.waren=__funde.ALBUM_WAREN.map(w=>w.id);sv.funde.warenSeen=[...sv.funde.waren];
  sv.sammeln.blatt=__sammeln.BLAETTER.map(b=>b.id);
  __town.storyOffer=null;
  return {mode,webgl:!!__game.renderer.gl,einwohner:__city.cityBonus(sv.city).residents};
}

// Bildabstand bis zum nächsten POST_RENDER. 'cpu' misst die verstrichene Zeit
// von PRE_STEP bis POST_RENDER im Prozess, einschließlich Wartezeiten auf der VM.
export function bildfenster({ort,ms,aufVerkauf=false}) {
  return new Promise(resolve=>{
    const g=__game,s=g.scene.getScenes(true).find(s=>s.scene.key!=='Cursor'),anfang=performance.now();
    const delta=[],arbeit=[],simulation=[],zeichnen=[], vorab=window.__tempo?.flaechen??0,bedient=s.stats?.served??0;
    let letzter,pre,render,verlaengert=false;
    const vor=()=>{render=performance.now();};
    // Die ersten fünf Messfenster bleiben mit 0.99.33 vergleichbar.
    // In den beiden Zusatzfenstern gehört auch die Kamerabewegung zur Messzeit.
    const begin=()=>{
      pre=performance.now();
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
      if(letzter!==undefined){delta.push(t-letzter);arbeit.push(t-pre);simulation.push(render-pre);zeichnen.push(t-render);}
      letzter=t;
      if(ort==='Fahrt'){
        const f=2*Math.PI*sek/(ms/1000);
        s.setView(1800+1280*Math.sin(f),2100-1440*Math.cos(f),.8+.4*Math.sin(2*f));
      }
      if(t-anfang<ms&&s.scene.isActive())return;
      // Bei sehr langsamem Software-WebGL vergeht erheblich weniger Spielzeit.
      // Alle Bilder mitzählen, auch wenn der erste Verkauf länger als zehn Sekunden braucht.
      if(aufVerkauf&&s.running&&s.scene.isActive()&&s.stats.served===bedient&&t-anfang<ms+50000){
        verlaengert=true;
        return;
      }
      g.events.off('prerender',vor);g.events.off('prestep',begin);g.events.off('postrender',fertig);
      const q=(a,p)=>+a[Math.floor((a.length-1)*p)]?.toFixed(2);
      delta.sort((a,b)=>a-b);arbeit.sort((a,b)=>a-b);
      simulation.sort((a,b)=>a-b);zeichnen.sort((a,b)=>a-b);
      resolve({verlaengert:verlaengert||undefined,bilder:delta.length,dauer:+sek.toFixed(2),fps:+(1000*delta.length/delta.reduce((a,b)=>a+b,0)).toFixed(2),
        median:q(delta,.5),p95:q(delta,.95),p99:q(delta,.99),max:q(delta,1),lang:delta.filter(x=>x>50).length,cpu:q(arbeit,.5),cpu95:q(arbeit,.95),
        simulation:q(simulation,.5),zeichnen:q(zeichnen,.5),flaechenProBild:+(((window.__tempo?.flaechen??0)-vorab)/(delta.length+1)).toFixed(2),
        anteil833:+(100*arbeit.filter(t=>t<=1000/120).length/arbeit.length).toFixed(2),
        anteil714:+(100*arbeit.filter(t=>t<=1000/140).length/arbeit.length).toFixed(2),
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
