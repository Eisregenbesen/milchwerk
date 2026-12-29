// node tests/handyprobe.mjs /tmp/Handytest.html
import {chromium} from 'playwright-core';
import {existsSync,readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
const paket=readFileSync(process.argv[2]||'dist-single/Handytest.html');
const server=createServer((req,res)=>{
  if(req.url!=='/'){res.writeHead(204);res.end();return;}
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});
  res.end(paket);
});
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':'/usr/bin/google-chrome'),
  args:['--enable-unsafe-swiftshader']
});
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/';
  const p=await browser.newPage({viewport:{width:390,height:812},locale:'de-DE',
    isMobile:true,hasTouch:true,deviceScaleFactor:3,
    userAgent:'Mozilla/5.0 (Linux; Android 16; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'});
  const fehler=[];
  p.on('pageerror',e=>fehler.push(e.message));
  // Nur im frischen Browserprofil einen Kontrollwert vor dem Ersatz setzen.
  await p.addInitScript(()=>{
    window.__probeSpeicher=window.localStorage;
    localStorage.setItem('milchwerk-save-v2','Kontrollwert');
  });
  await p.goto(url,{timeout:160000});
  const knopf=p.locator('#mwProbe button');
  await p.waitForFunction(()=>document.querySelector('#mwProbe button')?.disabled===false,null,{timeout:160000});
  assert.equal(await knopf.textContent(),'Mit Ton starten',await p.locator('#mwProbe').innerText()+fehler.join());
  assert.ok(await p.evaluate(()=>localStorage!==__probeSpeicher && __probeSpeicher.length===1));
  await p.locator('#mwProbe select').selectOption('144');
  await knopf.tap();
  await p.waitForFunction(()=>document.querySelector('#mwProbe button')?.textContent==='Erneut testen',null,{timeout:95000});
  console.log(await p.locator('#mwProbe').innerText());
  assert.equal(await p.locator('#mwProbe tbody tr').count(),2);
  assert.equal(await p.evaluate(()=>__save().bildrate),144);
  assert.ok(await p.evaluate(()=>{
    const r=document.querySelector('#mwProbe section').getBoundingClientRect();
    return r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight&&
      __probeSpeicher.length===1&&__probeSpeicher.getItem('milchwerk-save-v2')==='Kontrollwert';
  }));
  assert.deepEqual(fehler,[]);
  console.log('Abmessungen, Speichertrennung und zwei Messfenster geprüft.');
}finally{server.close();await browser.close();}
