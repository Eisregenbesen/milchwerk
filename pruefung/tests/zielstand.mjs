// Nur den grafischen Wunschbalken auslassen. Die Ziel-, Preis- und Speicherregeln laufen unverändert.
import { rolldown } from 'rolldown';
// Ein anderer Regeltest mit demselben Bündel: node tests/zielstand.mjs tests/eigenes.ts
const b=await rolldown({input:process.argv[2]??'tests/zielstand.ts',platform:'node',plugins:[{
  name:'ohne-balken',
  resolveId(id){if(id==='./wunschzettel')return '\0balken';if(id==='phaser')return '\0phaser';},
  load(id){
    if(id==='\0balken')return 'export function gemerkt(){throw Error("UI")} export function vergiss(){throw Error("UI")}';
    // Wer Phaser nur im Kopf der Datei nennt, bekommt eine leere Hülle. Zeichnen lässt sich damit nichts.
    if(id==='\0phaser')return 'const h=new Proxy(class{},{get:(t,k)=>k in t?t[k]:h});export default h;';
  }
}]});
try {
  const {output}=await b.generate({format:'esm'});
  await import('data:text/javascript;base64,'+Buffer.from(output[0].code).toString('base64'));
} catch(e) { console.error(e.message,e.actual,e.expected);process.exitCode=1; }
finally {await b.close();}
