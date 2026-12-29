// node tests/pctest.mjs /tmp/PC-Test.html [bericht.json] (HANDY=1 für Touch)
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const url=process.env.PC_URL||pathToFileURL(process.argv[2]||'dist-single/PC-Test.html').href;
const mobil=process.env.HANDY==='1', geraet=mobil?'Handy':'PC';
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),args:['--enable-unsafe-swiftshader']});
try {
  const p=await browser.newPage({locale:'de-DE',...(mobil?{isMobile:true,hasTouch:true,deviceScaleFactor:3}:{}),
    viewport:{width:Number(process.env.BREITE)||(mobil?390:1920),height:Number(process.env.HOEHE)||(mobil?812:1080)}});
  const fehler=[];
  p.on('pageerror',e=>{fehler.push(e.message);console.log(String(e.stack).slice(0,320))});
  await p.addInitScript(()=>{
    window.probespeicher=localStorage;
    localStorage.setItem('milchwerk-save-v2','Kontrollwert');
  });
  await p.goto(url,{timeout:160000});
  const taste=p.locator('#mwProbe button:not(#mwTeilen)');
  await p.waitForFunction(()=>document.querySelector('#mwProbe button')?.disabled===false,null,{timeout:165000});
  assert.equal(await taste.textContent(),'Mit Ton starten',await p.locator('#mwProbe').innerText());
  const neu=await p.locator('#mwGeraet').count()>0;
  if(neu)assert.equal(await p.locator('#mwGeraet').inputValue(),geraet);
  if(process.env.BILDER)await p.screenshot({path:process.env.BILDER+'/'+geraet+'-Start.png',scale:'css'});
  if(mobil)await taste.tap();else await taste.click();
  const interval=setInterval(async()=>{try{console.log(await p.locator('#mwStand').textContent(),await p.evaluate(()=>{
    const s=__game.scene.getScene('Game');
    return [__game.scene.getScenes(true).map(s=>s.scene.key),s.running,s.stats?.served,s.timeLeft,Math.round(__game.loop.actualFps)];
  }))}catch{}},8000);
  try{
    await p.waitForFunction(()=>document.querySelector('#mwProbe button:not(#mwTeilen)')?.textContent==='Erneut testen',null,{timeout:230000});
  }finally{clearInterval(interval);}
  console.log(await p.locator('#mwProbe').innerText());
  if(process.env.BILDER)await p.screenshot({path:process.env.BILDER+'/'+geraet+'-Ende.png',scale:'css'});
  if(neu)assert.equal(await p.locator('#mwGeraet').isVisible(),false);
  assert.equal(await p.locator('#mwProbe tbody tr').count(),8);
  assert.ok(await p.evaluate(()=>{const el=document.querySelector('#mwProbe');return el.scrollWidth<=el.clientWidth}));
  assert.ok(await p.evaluate(()=>probespeicher!==localStorage&&probespeicher.length===1&&probespeicher.getItem('milchwerk-save-v2')==='Kontrollwert'));
  const link=p.locator('#mwProbe a');
  const [download]=await Promise.all([p.waitForEvent('download'),mobil?link.tap():link.click()]);
  if(process.argv[3])await download.saveAs(process.argv[3]);
  const bericht=JSON.parse(readFileSync(await download.path()));
  if(neu)assert.equal(bericht.geraet,geraet);
  assert.equal(download.suggestedFilename(),'Milchwerk-'+geraet+'-'+bericht.version+'.json');
  assert.equal(bericht.werte.length,8);
  assert.deepEqual(bericht.werte.slice(5,7).map(w=>w.name),['Schieben','Zoom']);
  assert.equal(bericht.pruefung,4);
  const leben=bericht.werte.at(-1);
  assert.equal(leben.name,'Stadtleben');
  assert.ok(leben.stadtfiguren>5 && leben.mia && leben.lieferziel==='eisdiele', JSON.stringify(leben));
  assert.ok(['WebGL','Canvas'].includes(bericht.grafik));
  assert.ok((await p.locator('#mwGrafik').textContent()).includes(bericht.grafik));
  assert.ok(bericht.werte.every(w=>w.fps>0&&w.p99>=w.p95&&w.start[0]>0));
  assert.equal(bericht.werte[2].stoesse.reduce((n,x)=>n+x.verkaeufe,0),12);
  assert.deepEqual(fehler,[]);
  console.log('Acht Messfenster, getrennte Spielstände und Download geprüft.');
}finally{await browser.close();}
