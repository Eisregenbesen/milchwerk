// Nach npm run build:single. Getrennte, lokale Testdatei für den Browser auf dem Gerät.
// node tests/handytest.mjs /tmp/Handytest.html
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {vollausbau} from './dauerstadt.mjs';
import {geraete} from './schichtfaelle.mjs';
import {pcprobe} from './pcprobe.mjs';
import {vorbereiten,bildfenster,palettenstoss} from './leistungsprobe.mjs';

// node tests/handytest.mjs /tmp/PC-Test.html --pc
const pc=process.argv.includes('--pc');
const quelle=resolve('dist-single/index.html');
const ziel=resolve(process.argv.slice(2).find(a=>a!=='--pc')||(pc?'dist-single/PC-Test.html':'dist-single/Handytest.html'));
if(ziel===quelle) throw Error('Separaten Dateinamen wählen');
const html=readFileSync(quelle,'utf8');
const version=readFileSync('src/config.ts','utf8').match(/const VERSION = '([\d.]+)'/)[1];
const {city}=await vollausbau();
const profil=JSON.stringify({city,maschinen:geraete('gross'),ton:true}).replaceAll('<','\\u003c');

// Vor dem allerersten Skript. Ohne privaten Speicher darf die Spielschleife gar nicht starten.
function testspeicher(){
  const map=new Map();
  const speicher={
    get length(){return map.size},
    key:n=>Array.from(map.keys())[n]??null,
    getItem:k=>map.get(String(k))??null,
    setItem:(k,v)=>map.set(String(k),String(v)),
    removeItem:k=>map.delete(String(k)),
    clear:()=>map.clear()
  };
  Object.defineProperty(window,'localStorage',{value:speicher});
  if(window.localStorage===speicher) window.__testSpeicher=speicher;
}

async function probe(profil){
  const karte=document.querySelector('#mwProbe'),titel=karte.querySelector('h1'),text=karte.querySelector('p');
  const taste=karte.querySelector('button'),tabelle=karte.querySelector('table');
  const warten=ms=>new Promise(r=>setTimeout(r,ms));
  async function bis(test,ms,hinweis){
    const ende=performance.now()+ms;
    while(!test()){
      if(performance.now()>ende) throw Error(hinweis);
      await warten(100);
    }
  }
  function ende(meldung){
    if(window.__game){
      window.__game.loop.sleep();
      Object.assign(window.__save(),{music:0,umgebung:0,sound:0});
    }
    if(meldung){
      titel.textContent='Messung unterbrochen';
      text.textContent=meldung;
    }
    karte.hidden=false;
    taste.textContent='Erneut testen';
    taste.disabled=false;
    taste.onclick=()=>location.reload();
  }
  if(!window.__testSpeicher) return ende('Der Browser konnte keinen getrennten Testspeicher anlegen.');
  try{
    await bis(()=>window.__game?.scene.isActive('Menu')&&!document.querySelector('#start')?.getClientRects().length,
      150000,'Spielstart fehlgeschlagen. Andere Milchwerk-Tabs schließen und erneut versuchen.');
    taste.disabled=false;
    taste.textContent='Mit Ton starten';
    await new Promise(resolve=>{taste.onclick=resolve;});
    taste.disabled=true;
    taste.textContent='Der Großmarkt öffnet …';
    const g=window.__game;
    const startformat=[innerWidth,innerHeight].join(' × ');
    let unterbrochen=false;
    document.addEventListener('visibilitychange',()=>{if(document.hidden) unterbrochen=true;});
    window.addEventListener('resize',()=>{if([innerWidth,innerHeight].join(' × ')!==startformat) unterbrochen=true;});
    const {webgl}=vorbereiten(profil);
    const wahl=karte.querySelector('select');
    __save().bildrate=Number(wahl.value);
    const textWahl=wahl.selectedOptions[0].textContent;
    wahl.parentElement.hidden=true;
    await bis(()=>__music.music.now().running && __music.music.now().song,10000,'Der Browser hat den Ton nicht gestartet.');
    let seed=210021;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    __save().eventDay=__save().day;
    __save().eventId='';
    g.scene.getScene('Menu').scene.start('Game',{quiet:true,back:'Map'});
    const s=g.scene.getScene('Game');
    await bis(()=>{
      if(!g.scene.isActive('Game')) return false;
      if(s.talkNow) s.endTalk();
      if(!s.running) s.children.list.find(o=>o.type==='Container'&&o.depth===4002&&o.input)?.emit('pointerdown',s.input.activePointer);
      return s.running;
    },30000,'Der Großmarkt konnte nicht geöffnet werden.');
    if(s.sorters.length!==3||s.stations.length!==3||s.shelves.length!==9) throw Error('Ausbau unvollständig.');
    karte.hidden=true;
    const werte=[];
    for(const tempo of [1,3]){
      if(tempo===3)s.toggleSpeed();
      await warten(2500);
      const erg=await bildfenster({ort:'Schicht',ms:10000});
      if(unterbrochen || !s.running || erg.tempo!==tempo || !erg.verkaeufe || erg.dauer<10 || !isFinite(erg.fps) || !__music.music.now().running)
        throw Error('Bitte das Gerät ruhig halten und den Tab im Vordergrund lassen.');
      werte.push(erg);
    }
    titel.textContent='Deine Bildrate';
    for(const e of werte){
      const row=tabelle.tBodies[0].insertRow();
      for(const wert of [e.tempo+'×',e.fps.toFixed(1),e.p95.toFixed(1)+' ms',e.verkaeufe])
        row.insertCell().textContent=String(wert).replace('.',',');
    }
    tabelle.hidden=false;
    text.textContent=(webgl?'WebGL':'Canvas')+' · '+startformat+' · '+textWahl+' · Ton an. Die Zeit zeigt, wie weit 95 % der Bilder höchstens auseinanderlagen. Für 144 FPS sind es im Schnitt 6,94 ms pro Bild.';
    ende();
  } catch(e){ende(e.message);}
}

const modul='<script type="module" crossorigin>';
if(html.indexOf('<head>')<0||html.indexOf('<script')<html.indexOf('<head>')||html.split(modul).length!==2||!html.trimEnd().endsWith('</html>')||html.lastIndexOf('</body>')<html.lastIndexOf('</script>'))
  throw Error('Aufbau der Einzeldatei prüfen');
const tafel=`
<style>
#mwProbe{position:fixed;inset:0;display:flex;align-items:safe center;justify-content:center;overflow:auto;
 z-index:2147483646;color:#184644;background:#133e43d9;font:16px/1.45 system-ui,sans-serif;
 padding:max(14px,env(safe-area-inset-top)) 14px max(14px,env(safe-area-inset-bottom));touch-action:pan-y}
#mwProbe[hidden]{display:none}
#mwProbe section{width:min(100%,395px);box-sizing:border-box;padding:21px;border-radius:20px;background:#fff9e9;box-shadow:0 6px 0 #af9268}
#mwProbe b{font-size:.77em;text-transform:uppercase;letter-spacing:.11em;color:#876023}
#mwProbe h1{font-size:1.75em;line-height:1.1;margin:.3em 0 .45em}
#mwProbe table{border-collapse:collapse;width:100%;margin-top:20px;font-variant-numeric:tabular-nums}
#mwProbe td,#mwProbe th{border-bottom:1px dashed #68968f;padding:5px 0;text-align:right}
#mwProbe th{font-size:.81em}
#mwProbe td:first-child,#mwProbe th:first-child{text-align:left}
#mwProbe td:nth-child(2){font-size:1.25em;color:#116054;font-weight:bold}
#mwProbe select{padding:9px;border-radius:8px;font:inherit;color:#154838;background:white;margin:0 0 15px 7px}
#mwProbe button{padding:14px;width:100%;border:0;border-radius:12px;background:#176356;color:white;font:700 1em system-ui;cursor:pointer}
#mwProbe button:disabled{opacity:.7}
#game{pointer-events:none}
#mwProbe .pc{width:min(100%,590px)}
#mwProbe a{display:block;text-align:center;padding:14px;margin-bottom:10px;border-radius:12px;background:#ffdd88;color:#143e42;font-weight:bold}
#mwProbe a[hidden]{display:none}
#mwStand{position:fixed;bottom:4px;left:8px;z-index:2147483645;background:#12353bde;color:white;border-radius:10px;font:600 14px system-ui;padding:5px 12px;pointer-events:none}
</style>
<div id="mwStand" hidden></div>
<aside id="mwProbe"><section class="${pc?'pc':''}">
<b>Milchwerk · ${version} · Gerätetest</b>
${pc?`<h1>Wie flüssig läuft Milchwerk auf deinem PC?</h1>
<table hidden><thead><tr><th>Szene</th><th>FPS</th><th>95 %</th><th>99 %</th><th>&gt; 50 ms</th></tr></thead><tbody></tbody></table>
<p>Drei Sortierer, zwölf Paletten und eine voll ausgebaute Stadt. Anschließend misst der Test Schieben, Zoomen und den Betrieb vor der Eisdiele. Lass ihn rund 90 Sekunden im Vordergrund laufen. Für Vollbild drücke vor dem Start F11.</p>
<p id="mwGrafik" style="padding:10px 12px;border-left:4px solid #e8ad41;background:#f7ecd4;border-radius:4px;font-size:.95em">Grafik wird geprüft …</p>
<p style="font-size:.9em">Der Test nutzt einen eigenen Spielstand im Arbeitsspeicher. Du kannst die Ergebnisse anschließend als Datei speichern. Es wird nichts verschickt.</p>
<a hidden>Messbericht speichern</a>`:`<h1>Wie flüssig läuft der Großmarkt?</h1>
<table hidden><thead><tr><th>Tempo</th><th>FPS</th><th>Zeit (95 %)</th><th>Verkäufe</th></tr></thead><tbody></tbody></table>
<p>Drei Sortierer arbeiten etwa 30 Sekunden lang für dich. Lass das Handy in einer Position und den Tab geöffnet. Dein eigener Spielstand bleibt unberührt. Die Messung bleibt auf diesem Gerät.</p>`}
<label>Bildrate <select><option value="0">Automatisch</option><option value="60">60 FPS</option><option value="120">120 FPS</option><option value="144">144 FPS</option></select></label>
<button disabled>Spiel lädt …</button>
</section></aside>
<script>
${vorbereiten}
${bildfenster}
${pc?palettenstoss:''}
(${pc?pcprobe:probe})(${profil},'${version}');
</script>`;
// Phaser enthält HTML-Fragmente im Modul. Erst nach dem letzten Skript ergänzen.
const ende=html.lastIndexOf('</body>');
const test=html.slice(0,ende).replace('<head>',()=>`<head><script>(${testspeicher})();</script>`)
  .replace('<title>Milchwerk</title>','<title>Milchwerk · Gerätetest</title>')
  .replace(modul,()=>modul+'if(!window.__testSpeicher||window.localStorage!==window.__testSpeicher)throw Error("Kein Testspeicher");\n')
  +tafel+'\n'+html.slice(ende);
writeFileSync(ziel,test,{flag:'w'});
