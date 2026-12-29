// Sammelmarken in der echten Stadt. Auch mit WEBGL=1, MOBIL=1 und BILDER=….
// ALT zeigt optional auf den bisherigen Build für die Vergleichsaufnahme.
import {messe,blick} from './stadtprobe.mjs';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const {MOBIL,WEBGL,URL,ALT,BILDER}=process.env;
const profil=MOBIL?{isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2}:WEBGL?{viewport:{width:2560,height:1271}}:{};
async function test(url,alt){
 await messe(url,async p=>{
   const ausgabe=async name=>{
     if(!BILDER)return;
     const data=await p.evaluate(()=>{step(1);return __game.canvas.toDataURL()});
     writeFileSync(resolve(BILDER,name+'-'+(alt?'vorher':'nachher')+(MOBIL?'-mobil':'')+'.png'),Buffer.from(data.split(',')[1],'base64'));
   };
   const z=await p.evaluate(()=>{
     const c=__town.city.city;c.crew.milchbote=0;c.crew.stadtschreiber=0;c.stock={};
     Object.assign(c.made,{kuhweide:3,baeckerei:400,schreinerei:3,roesterei:4,obstwiese:3,ziegelei:4,gaertnerei:3,glashuette:2,stellwerk:1,stahlwerk:2,betonwerk:2});
     m.buildTags();m.apply();step(1,false);
     return m.tags.filter(t=>['ware','fehlt'].includes(t.kind)).map(t=>[t.id,t.wx,t.wy]);
   });
   assert.ok(z.length>8);
   const nah=async id=>{const [,x,y]=z.find(r=>r[0]===id);await blick(p,x,y,1.2)};
   await nah('baeckerei');await ausgabe('Baeckerei');
   await nah('kuhweide');await ausgabe('Weide');
   const ergebnis=await p.evaluate(()=>{
     const tags=m.tags.filter(t=>['ware','fehlt','waren','blase'].includes(t.kind));
     const motiv=(id)=>tags.find(t=>t.id===id).box.list[0].texture.key;
     const check=m.tags.find(t=>t.id==='kuhweide'&&t.kind==='ware'&&t.box.visible);
     const o=check.box.list[0],y=o.y;
     step(10,false);
     const vorher=o.texture;
     const bild=o.y;
     const anzahl=tags.reduce((s,t)=>s+t.box.list.length,0);
     const namen=tags.map(t=>t.box.list[0].texture.key);
     const result={gl:!!__game.renderer.gl,groesse:[m.scale.width,m.scale.height],anzahl,marken:tags.length,
        bereit:motiv('kuhweide'),voll:motiv('baeckerei'),fehlt:motiv('kaeserei'),huepft:y!==bild,
        kisten:namen.filter(n=>n.includes('kiste')).length};
     m.buildTags();m.apply();
     const t=m.tags.find(t=>t.id==='kuhweide'&&t.kind==='ware'&&t.box.visible);
     result.gespeichert=t.box.list[0].texture===vorher;
     return result;
   });
   console.log(JSON.stringify({alt,...ergebnis}));
   assert.equal(ergebnis.gl,!!WEBGL);
   if(alt)return;
   assert.equal(ergebnis.marken,ergebnis.anzahl);
   assert.ok(ergebnis.gespeichert&&ergebnis.huepft&&ergebnis.kisten>0);
   assert.match(ergebnis.bereit,/bereit_good_rohmilch/);
   assert.match(ergebnis.voll,/voll_good_brot/);
   assert.match(ergebnis.fehlt,/fehlt_good_rohmilch/);
   if(MOBIL)assert.ok(ergebnis.groesse[1]>ergebnis.groesse[0]);
   // Ein zweites Mal mit allen geladenen Randkacheln zeichnen. Zwischen den
   // Aufnahmen stehen Uhr und Welt still. Die Ablage im Bildspeicher muss gleich sein.
   let ausgeblendet=0;
   const orte=[[1800,2000,1.15],[1800,2200,1.56],[2440,2540,1.29],[1200,1610,.8]];
   // Im Hochformat liegt der Rand an anderen Kachelgrenzen. Zusätzlich
   // gezielt einen Ort mit vorgeladener Kachel außerhalb des Bilds prüfen.
   const rand=await p.evaluate(()=>{
     for(const z of [1.32,1.7,.95])for(let x=1300;x<2450;x+=43){
       m.setView(x,2100,z);
       const v=m.boden.gesehen;
       for(const q of m.boden.fein){
         if(q.zuletzt!==m.boden.takt)continue;
         const t=512/q.k;
         if(q.x>v.x+1.02*v.w || q.y>v.y+1.02*v.h || q.x+t<v.x-.02*v.w || q.y+t<v.y-.02*v.h)
           return [x,2100,z];
       }
     }
   });
   if(rand)orte.push(rand);
   for(const pos of orte){
     await blick(p,...pos);
     const r=await p.evaluate(()=>{
       const g=__game,r=g.renderer,gl=r.gl,k=r.gameContext;
       const w=Number(g.canvas.getAttribute('width')),h=Number(g.canvas.getAttribute('height'));
       const bild=()=>{
         r.preRender();g.scene.render(r);r.postRender();
         if(!gl)return k.getImageData(0,0,w,h).data;
         const daten=new Uint8Array(4*w*h);
         gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,daten);
         return daten;
       };
       const a=bild();
       const weg=[];
       for(const q of m.boden.fein)if(q.zuletzt===m.boden.takt){
         for(const im of [q.bild,q.alt])if(im&&!im.visible){weg.push(im);im.visible=true;}
       }
       const b=bild();
       for(const im of weg)im.visible=false;
       let diff=0,max=0;
       for(let i=0;i<a.length;i++)if(a[i]!==b[i]){diff++;max=Math.max(max,Math.abs(a[i]-b[i]));}
       return {w,h,weg:weg.length,diff,max,inhalt:a.some((v,i)=>i%4!==3 && v>0)};
     });
     console.log(JSON.stringify({pos,...r}));assert.ok(r.inhalt);assert.equal(r.diff,0);ausgeblendet+=r.weg;
   }
   await nah('kaeserei');
   const tip=async id=>p.evaluate(id=>{
     const tag=m.tags.find(t=>t.id===id&&t.box.visible&&['ware','fehlt'].includes(t.kind));
     const x=tag.box.x,y=tag.box.y+tag.hit.oy;
     const c=__town.city.city;
     const vor=c.stock.rohmilch||0,angebot=c.made[id]||0;
     m.tap(x,y);
     return {id,blatt:m.card?.id,vor,angebot,stock:c.stock.rohmilch||0,fertig:c.made[id]||0};
   },id);
   const fehl=await tip('kaeserei');console.log(fehl);assert.equal(fehl.blatt,'haus');
   await nah('kuhweide');
   const milch=await tip('kuhweide');console.log(milch);
   // Auch während des Ladens produziert die Weide weiter.
   assert.ok(milch.angebot>=3);
   assert.equal(milch.stock-milch.vor,Math.floor(milch.angebot));
   assert.equal(milch.fertig,milch.angebot-Math.floor(milch.angebot));
   if(process.env.NACHPRODUKTION){
     // Kontrollierter Grenzfall. Ein Stück wird zwischen Aufbau und Tipp fertig.
     const vor=await p.evaluate(()=>{
       const c=__town.city.city;
       c.stock.rohmilch=0;c.made.kuhweide=3;c.carry.w_kuhweide=.99999;
       c.rampAt=Date.now()-1000;
       m.goodsTick();m.buildTags();m.apply();
       return c.made.kuhweide;
     });
     assert.equal(vor,4);
     const mehr=await tip('kuhweide');
     const doppelt=await p.evaluate(()=>m.collectGoods('kuhweide'));
     console.log(JSON.stringify({nachproduktion:mehr,doppelt}));
     assert.equal(mehr.stock-mehr.vor,4);assert.equal(mehr.fertig,0);assert.equal(doppelt,0);
   }
   assert.ok(ausgeblendet>0);
   console.log('Ausgesparte Randkacheln in den Vergleichsbildern',ausgeblendet);
 },profil);
}
if(ALT)await test(ALT,true);
await test(URL,false);
console.log('Sammelmarken und Bildvergleich bestanden.');
