// Kurze Namen aus milchwerk/src/config/kurz.ts und Ziele aus milchwerk/src/vorhaben.ts, läuft also nur mit dem Quelltext.
// Nur den grafischen Wunschbalken auslassen. Die Ziel-, Preis- und Speicherregeln laufen unverändert.
import { rolldown } from 'rolldown';
const b=await rolldown({input:'tests/kurz.ts',platform:'node',plugins:[{
  name:'ohne-balken',
  resolveId(id){if(id==='./wunschzettel')return '\0balken';},
  load(id){if(id==='\0balken')return 'export function gemerkt(){throw Error("UI")} export function vergiss(){throw Error("UI")}';}
}]});
try {
  const {output}=await b.generate({format:'esm'});
  await import('data:text/javascript;base64,'+Buffer.from(output[0].code).toString('base64'));
} catch(e) { console.error(e.message,e.actual,e.expected);process.exitCode=1; }
finally {await b.close();}
