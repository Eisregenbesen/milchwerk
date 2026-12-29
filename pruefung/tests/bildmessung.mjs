// Der Browser meldet für seinen Hauptthread tatsächlich verbrauchte Prozessorzeit.
// Der Linux-Zähler ist ein separater Hinweis auf konkurrierende virtuelle Maschinen.
// Beide Werte werden nur am Rand eines Messfensters erhoben.
import {readFileSync, existsSync} from 'node:fs';
import {bildfenster} from './leistungsprobe.mjs';
function last(){
  if(!existsSync('/proc/stat'))return null;
  const ticks=readFileSync('/proc/stat','utf8').split('\n')[0].trim().split(/\s+/).slice(1,9).map(Number);
  return ticks.length===8?ticks:null;
}
async function thread(cdp){
  const {metrics}=await cdp.send('Performance.getMetrics');
  return metrics.find(m=>m.name==='ThreadTime')?.value;
}
export async function bildmessung(page,cdp,ort,ms){
  const t=last(), a=await thread(cdp);
  const e=await page.evaluate(bildfenster,{ort,ms});
  const b=await thread(cdp), u=last();
  const gesamt=t&&u&&u.reduce((wert,x,i)=>wert+x-t[i],0);
  const steal=gesamt>0?+(100*(u[7]-t[7])/gesamt).toFixed(1):null;
  const threadMs=b>a && e.bilder?+(1000*(b-a)/e.bilder).toFixed(3):null;
  return {...e,steal,threadMs};
}
