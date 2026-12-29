// Zwei Zeichenwege am selben Bild vergleichen. Keine Hochrechnung zu Geräte-FPS.
// Vor jedem Paar schreitet die reguläre Schicht mit allen Verkäufen fort.
export function zeichenprobe(){
  const g=__game, r=g.renderer, s=g.scene.getScene('Game'), gl=r.gl;
  g.loop.sleep();
  const stats=__tempo, daten=[], pixel=new Uint8Array(4), ctx=gl?null:r.gameContext;
  let t=g.loop.lastTime,aufrufe=0;
  const draw=gl?.drawArrays;
  if(gl)gl.drawArrays=function(...args){aufrufe++;draw.apply(this,args);};
  function zeichne(aktiv){
    stats.raumAus=stats.schriftAus=!aktiv;
    const vorher=stats.raumPixel;
    aufrufe=0;
    const t0=performance.now();
    r.preRender();g.scene.render(r);r.postRender();
    // Ein Pixel auslesen, um auch ausstehende Zeichenbefehle abzuwarten.
    if(gl)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    else ctx.getImageData(0,0,1,1);
    return {ms:+(performance.now()-t0).toFixed(2),aufrufe,raum:stats.raumPixel-vorher};
  }
  try{
    const n=gl?20:64;
    for(let i=0;i<n;i++){
      if(i===n/2)s.toggleSpeed();
      for(let j=0;j<(gl?32:10);j++)g.headlessStep(t+=1000/60,1000/60);
      if(!s.running)throw Error('Schicht nicht aktiv');
      // Regulärer Frame für neue Texturen, dann in wechselnder Reihenfolge vergleichen.
      g.step(t+=1000/60,1000/60);
      if(gl)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      else ctx.getImageData(0,0,1,1);
      const a=zeichne(i%2===0), b=zeichne(i%2!==0);
      daten.push({tempo:s.speed,verkauf:s.stats.served,vor:i%2?a:b,nach:i%2?b:a});
    }
  }finally{
    stats.raumAus=stats.schriftAus=false;
    if(gl)gl.drawArrays=draw;
  }
  const reihe=seite=>{
    const werte=daten.map(d=>d[seite].ms).sort((a,b)=>a-b);
    const median=(werte[werte.length/2-1]+werte[werte.length/2])/2;
    return {median:+median.toFixed(2),aufrufe:daten.reduce((a,d)=>a+d[seite].aufrufe,0)/werte.length};
  };
  return {webgl:!!gl,pipeline:r.pipelines?.default?.name,fehler:gl?.getError()??0,
    breite:gl?.drawingBufferWidth??g.canvas.width,hoehe:gl?.drawingBufferHeight??g.canvas.height,
    vor:reihe('vor'),nach:reihe('nach'),paare:daten};
}
