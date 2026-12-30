// WEBGL=1 URL=http://127.0.0.1:5175/ node tests/reserven46.mjs
// Zeit fortschalten, die Auswahl der geladenen Stadtteile und WebGL-Ziele direkt prüfen.
import assert from 'node:assert/strict';
import {messe,blick} from './stadtprobe.mjs';
import {grafikUrl} from './grafik.mjs';
await messe(grafikUrl(process.env.URL,!!process.env.WEBGL),async p=>{
  await blick(p,1800,2100,1.08);
  await blick(p,800,550,1.29);
  const daten=await p.evaluate(()=>{
    const r=__game.renderer, gl=r.gl;
    const ziele=gl?[r.maskSource,r.maskTarget,...r.pipelines.UTILITY_PIPELINE.renderTargets]:[];
    const puffer=ziele.map(t=>[t.width,t.height,t.hasDepthBuffer]);
    const b=m.boden;
    function stand(){
      const ausgewaehlt=[],sichtbar=[];
      let reserve=0;
      for(const q of b.fein){
        if(q.zuletzt!==b.takt){reserve++;continue;}
        ausgewaehlt.push(q.id);
        if(!q.bild||q.ist!==q.soll)throw Error('fehlende Kachel '+q.id);
        if(q.bild.visible)sichtbar.push(q.id);
        if(gl){
          const t=q.bild.frame.source.glTexture;
          if(t.wrapS!==gl.CLAMP_TO_EDGE||t.wrapT!==gl.CLAMP_TO_EDGE)throw Error('Kachelrand');
        }
      }
      const texturen=Object.values(__game.textures.list).filter(t=>t.key.startsWith('karte3d-'));
      return {ausgewaehlt,sichtbar,reserve,mib:texturen.reduce((n,t)=>n+t.source[0].width*t.source[0].height,0)/262144};
    }
    const vor=stand();
    step(60,false);
    const kurz=stand();
    step(340,false);
    const nach=stand();
    return {vor,kurz,nach,puffer,fehler:gl?.getError()};
  });
  const {vor,kurz,nach,puffer,fehler}=daten;
  console.log({puffer,reserve:[vor.reserve,kurz.reserve,nach.reserve],MiB:[vor.mib,nach.mib],sichtbar:vor.sichtbar.length});
  assert(vor.sichtbar.length>0);
  assert.deepEqual(kurz.ausgewaehlt,vor.ausgewaehlt);
  assert.equal(kurz.reserve,vor.reserve);
  assert.deepEqual(nach.ausgewaehlt,vor.ausgewaehlt);
  assert.deepEqual(nach.sichtbar,vor.sichtbar);
  if(!process.env.ALT){
    assert(nach.reserve<=4);
    if(process.env.WEBGL){
      assert.equal(fehler,0);
      assert.equal(puffer.length,6);
      assert(puffer.every(([w,h])=>w<=2&&h<=2));
    }
  }
  await blick(p,1800,2100,1.08);
},{viewport:{width:411,height:891},deviceScaleFactor:2.625,isMobile:true,hasTouch:true});
