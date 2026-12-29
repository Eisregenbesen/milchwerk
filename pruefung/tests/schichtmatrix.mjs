// Eingaben für die echte GameScene. Bedingungen innerhalb eines Markts paaren.
// Verschiedene Tageskarten als bereits gewählte Karten, ohne eine neue Ziehung.
import { profile, geraete } from './schichtfaelle.mjs';
import { MODE_ORDER, MODES } from '../src/config.ts';

const ohneGeraete = up=>Object.fromEntries(Object.entries(up).filter(([k])=>!k.startsWith('m_')));
const voll = { ...profile.find(p=>p.id==='marktMax-auto').upgrades, h_leitung:1 };
const ausbau = profile.find(p=>p.id==='marktMax').upgrades;
const zwei = {...ausbau,s_milch:1,s_drinks:1,s_milch_tempo:2,s_drinks_tempo:2};
const matrix = [];
const spieler = {einstieg:[1.5,.15],normal:[.85,.05],flink:[.45,0],auto:[0,0]};
for (const [i,mode] of MODE_ORDER.entries()) {
  function fall(id, person, upgrades=ausbau, karte='', schutzart='', stil='ausgleich', invest=false) {
    const [drag,fehlgriff]=spieler[person];
    matrix.push({id:mode+'-'+id,mode, day:26,stars:32,know:15,xp:2200,level:6,sahne:5*(i+1),
      taler:MODES[mode].cost*3000, drag,fehlgriff,serve:drag > .6 ? .35 : .22,upgrades:{ ...ohneGeraete(upgrades),...geraete(mode) },person,
      schutz:!!schutzart,schutzart,stil,invest,eventId:karte,eventDay:26});
  }
  if(process.env.TEAM){
    // 24 von 49 Schritten. Bei Andrang müssen die drei langsamen Sortierer häufig zwischen Bestellungen wählen.
    const halb={...voll};
    for(const gruppe of ['milch','drinks','kuehl']) {
      const prefix='s_'+gruppe+'_';
      for(const [teil,wert] of Object.entries({tempo:1,arm:1,mhd:2,puffer:0}))halb[prefix+teil]=wert;
    }
    delete halb.s_kuehl_kuehl;
    for(const stil of ['ausgleich','frische','service','durchsatz','sparsam'])
      fall('halb-'+stil,'auto',halb,'markt+schule','',stil);
    fall('bauplan','normal',voll,'',mode);
    matrix.at(-1).bauplan=true;
    continue;
  }
  if(process.env.ZUSATZ){
    // Vergleich mit dem Hauptlauf und zusätzliche Kontrollen für Strom und Stadt.
    for(const karte of ['strom','hitze+strom']){
      fall('ohne-'+karte,'normal',ausbau,karte);
      fall('mit-'+karte,'normal',{...ausbau,h_strom:1},karte);
    }
    fall('leitung','normal',voll);
    fall('stadt-auto','auto',voll);
    fall('stadt-team','normal',voll);
    fall('stadt-invest','normal',voll,'','','ausgleich',true);
    fall('stadt-andrang','normal',voll,'markt+schule');
    continue;
  }
  for(const p of ['einstieg','normal','flink']) fall(p,p);
  fall('duo','normal',zwei);
  fall('auto','auto',voll);
  fall('leitung','normal',voll);
  fall('schutz','normal',voll,'','auftrag');
  if (process.env.BASIS) continue;
  fall('viertel','normal',voll,'',mode);
  fall('viertel-hand','normal',ausbau,'',mode);
  for(const stil of ['frische','service','durchsatz','sparsam'])fall(stil,'normal',voll,'','',stil);
  for (const karte of ['hitze','markt','strom','schule','verzug','markt+schule','hitze+strom']) {
    fall('karte-'+karte,'normal',voll,karte);
    if(['hof','bio','gross','bahnhof'].includes(mode))fall('hand-'+karte,'normal',ausbau,karte);
  }
  fall('invest','normal',voll,'','','ausgleich',true);
  fall('schutz-doppel','normal',voll,'markt+schule','auftrag');
  fall('viertel-doppel','normal',voll,'markt+schule',mode);
}
if(!process.env.ZUSATZ && !process.env.TEAM)for (const person of ['einstieg','normal','flink']) {
  const [drag,fehlgriff] = spieler[person];
  matrix.push({...profile[0],id:'ersterTag-'+person,person,drag,fehlgriff,serve:drag > .6 ? .35 : .22,stil:'ausgleich',eventId:''});
}
for(const p of matrix)if(p.id.includes('-stadt-')){
  p.vollstadt=true; p.sahne=105;
}
// Sensitivitätsprobe. Nach der Anleitung erst umsehen, dann mit verschieden langen Griffen spielen.
// Gleiche Fehlgriffquote und dieselbe Zeit zum Kassieren. Keine Werte aus menschlichen Nutzungsdaten.
const anfang = [1.5,2.5,3.5].map((drag,i)=>({
  ...profile[0],id:'ersterTag-probe'+(i+1),drag,fehlgriff:.15,serve:.7,beginn:5,stil:'ausgleich',eventId:'',
}));
// Küchen separat messen. Normaler Hof mit allen Fächern. Nur Gerätekäufe und ggf. der Gehilfe ändern sich.
const kuechen = process.env.GEZIELT ? [{...matrix.find(p=>p.id==='hof-normal'),id:'hof-nachBedarf',gezielt:true}] : process.env.KUECHEN ? Array.from({length:5},(_,i)=>{
  const hof=matrix.find(p=>p.id==='hof-normal');
  const stufe=Object.fromEntries(Object.entries(geraete('hof')).slice(0,i));
  return {...hof,id:'hof-kueche'+i,upgrades:{...ohneGeraete(hof.upgrades),...stufe,...(i===4?{h_molkerei:1}:{})}};
}) : null;
// Zusätzliche, getrennt ausgewertete Proben. Der Hauptvergleich verwendet weiterhin die gleichen Profile.
function supermarkt() {
  const hand = matrix.find(p=>p.id==='markt-einstieg');
  const fall = (name,daten={})=>({...hand,...daten,id:'markt-'+name});
  const karte=eventId=>fall('langsam-'+eventId,{eventId});
  const sorter=n=>fall('sortierer'+n,{upgrades:{...hand.upgrades,...Object.fromEntries(['milch','drinks','kuehl'].slice(0,n).map(g=>['s_'+g,1]))}});
  const team={...geraete('markt'),glocke:2,regal:1,kuehl:1,kombo:1,s_milch:1,s_drinks:1,s_kuehl:1,
    h_kasse:1,h_strom:1,h_dispo:1,h_pfand:1,h_molkerei:1,h_korb:1,h_leitung:1};
  if (process.env.SCHULPROBE) {
    const doppelt=(id,daten)=>fall('klasse-'+id,{eventId:'schule+hitze',...daten});
    return [doppelt('team',{upgrades:team,gezielt:true,serve:.66}),doppelt('hand',{}),
      doppelt('schule',{upgrades:team,eventId:'schule',gezielt:true,serve:.66}),
      doppelt('kniffelig',{upgrades:team,hard:true}),doppelt('passiv',{upgrades:team,drag:0,fehlgriff:0})];
  }
  if (process.env.HITZEPROBE) {
    const heiss=(id,daten)=>fall('hitze-'+id,{eventId:'hitze',...daten});
    return [heiss('ohne',{}),heiss('team',{upgrades:team,gezielt:true,serve:.66}),
      heiss('schule',{upgrades:team,eventId:'schule+hitze',gezielt:true,serve:.66}),
      heiss('kniffelig',{hard:true}),heiss('passiv',{drag:0,fehlgriff:0}),
      heiss('flink',{drag:.45,fehlgriff:0,serve:.22,person:'flink'}),
      heiss('normal',{drag:.85,fehlgriff:.05,person:'normal'})];
  }
  return [
    fall('hand'),fall('gezielt',{gezielt:true,serve:.66}),
    matrix.find(p=>p.id==='markt-normal'),matrix.find(p=>p.id==='markt-flink'),
    fall('stufe5',{stars:8}),fall('stufe8',{stars:14}),fall('stufe11',{stars:20}),
    sorter(1),sorter(2),sorter(3),karte('hitze'),karte('markt+schule'),karte('verzug'),
    fall('kniffelig',{hard:true}),fall('passiv',{drag:0,fehlgriff:0}),
    ...['','hitze','schule+hitze'].map(eventId=>fall('dispo-'+(eventId||'ruhig'),{upgrades:team,eventId,gezielt:true,serve:.66})),
  ];
}
export const auswahl = (process.env.SUPERMARKT ? supermarkt() : kuechen ?? (process.env.ANFANG ? anfang : matrix)).filter(p=>!process.env.FILTER||new RegExp(process.env.FILTER).test(p.id));
