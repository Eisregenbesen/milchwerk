// Vergleich pro Bild in derselben Szene. Gleicher Takt, volle Auflösung.
import {messe,blick} from './stadtprobe.mjs';
import assert from 'node:assert/strict';
await messe(process.env.URL||new URL('../dist-single/index.html',import.meta.url).href+(process.env.WEBGL?'?grafik=webgl':''),async p=>{
 const gl=!!process.env.WEBGL;
 console.log('Start',await p.evaluate(()=>[__story.chapter,!!__game.renderer.gl,m.world.cacheStat]));
 for(const [x,y,z,karte=false] of [[1800,660,.8,true],[1800,2000,1],[2770,2830,.4],[1200,1610,1.35]]){
  await blick(p,x,y,z,karte);
  const daten=await p.evaluate(gl=>{
   const g=__game,r=g.renderer,k=r.gameContext,cam=m.cameras.main;
   const w=Number(g.canvas.getAttribute('width')),h=Number(g.canvas.getAttribute('height'));
   if(!!r.gl!==gl||__story.chapter.finale||m.festBox)throw Error('Grafikmodus oder Spielfeld');
   function zeichne(alt) {
    const rueck=[];
    let pixel=0,vorher=0,zahl=0;
    for(const o of m.bilder.schatten.list){
     if(!o.willRender(cam))continue;
     const f=o.frame;
     const faktor=Math.abs(o.scaleX*o.scaleY)*m.view.z*m.view.z*w*h/(1280*720);
     vorher+=faktor*f.realWidth*f.realHeight;pixel+=faktor*f.cutWidth*f.cutHeight;
     if(!f.trimmed)continue;
     zahl++;
     if(!alt)continue;
     const name='vorher_'+f.name;
     const normal=f.texture.has(name)?f.texture.get(name):f.texture.add(name,0,f.cutX-f.x,f.cutY-f.y,f.realWidth,f.realHeight);
     rueck.push([o,f]);o.frame=normal;
    }
    __tempo.skip=alt;
    r.preRender();g.scene.render(r);r.postRender();
    __tempo.skip=false;
    for(const [o,f] of rueck)o.frame=f;
    return {zahl,pixel:Math.round(pixel),vorher:Math.round(vorher),liste:cam.renderList.slice(),
     rgba:gl?null:k.getImageData(0,0,w,h).data};
   }
   const ergebnis=[];
   for(let i=0;i<3;i++){
    if(i===2)m.setView(1880,770,.85);
    if(gl)step(4,false);else for(let j=0;j<4;j++)step();
    const b=zeichne(false),a=zeichne(true);
    let diff=0,max=0,stark=0;
    if(!gl)for(let k=0;k<a.rgba.length;k++)if(a.rgba[k]!==b.rgba[k]){
     const d=Math.abs(a.rgba[k]-b.rgba[k]);
     diff++;max=Math.max(max,d);
     if(d>2)stark++;
    }
    ergebnis.push({diff,max,stark,zahl:b.zahl,pixel:b.pixel,vorher:b.vorher,
     gleich:a.liste.length===b.liste.length&&a.liste.every((o,j)=>o===b.liste[j])});
   }
   return {ergebnis,stat:m.world.cacheStat};
  },gl);
  console.log(x,y,z,karte,JSON.stringify(daten));
  // Reine Rundung beim Mischen. In Chrome 159 liegen einzelne von 13 Millionen Farbwerten um 3 Stufen daneben, beim Stand
  // 0.99.43 (dort stand hier höchstens 2) genauso. Darum dürfen höchstens 20 Werte die 2 überschreiten, keiner die 4.
  assert.ok(daten.ergebnis.every(a=>a.gleich && a.max<=4 && a.stark<=20 && a.diff<500));
  assert.ok(daten.ergebnis.some(a=>a.zahl && a.pixel<a.vorher));
  if(!gl)assert.ok(daten.stat.gespart>0);
 }
 console.log('ALLES OK');
});
