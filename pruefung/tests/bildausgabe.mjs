// Nur für die getrennte Ursachenprüfung der Canvas-Ausgabe. Keine Spiel-FPS.
// Den fertig gezeichneten Großmarkt ohne Spiellogik erneut in Originalgröße ausgeben.
export async function bildausgabe(){
  const g=__game;
  if(g.renderer.gl)throw Error('Diese Diagnose braucht den Canvas-Zeichner.');
  g.loop.sleep();
  const c=g.canvas,k=c.getContext('2d');
  const foto=document.createElement('canvas');
  foto.width=c.width;
  foto.height=c.height;
  foto.getContext('2d',{alpha:false,willReadFrequently:true}).drawImage(c,0,0);
  k.resetTransform();
  const ergebnis=[];
  for(const kopieren of [false,true,true,false]){
    let start,anzahl=0;
    await new Promise(resolve=>{
      function schritt(){
        const jetzt=performance.now();
        if(start===undefined)start=jetzt;
        if(jetzt-start>=4000){
          ergebnis.push({kopieren,bilder:anzahl,proSekunde:+(1000*anzahl/(jetzt-start)).toFixed(2)});
          resolve();
          return;
        }
        if(kopieren){
          k.drawImage(foto,0,0);
          k.fillStyle=anzahl%2?'#ffffff':'#000000';
          k.fillRect(0,0,2,2);
        }
        anzahl++;
        requestAnimationFrame(schritt);
      }
      requestAnimationFrame(schritt);
    });
  }
  return {breite:c.width,hoehe:c.height,faktor:devicePixelRatio,ergebnis};
}
