// Aufbau mit denselben Baugrenzen und Feldregeln wie im Spiel. Vom Spielordner aus starten.
import assert from 'node:assert/strict';
import { rolldown } from 'rolldown';
import { resolve } from 'node:path';

export async function vollausbau() {
  const bundle = await rolldown({input:'vollausbau',plugins:[{
    name:'stadtregeln',
    resolveId(id){if(id==='vollausbau') return resolve(import.meta.dirname,'vollausbau.ts');},
    load(id){if(id===resolve(import.meta.dirname,'vollausbau.ts'))return `
      export * from '../src/config/townLayout';
      export {town} from '../src/config/town';
      export {BUILDINGS, building, upgradable, UPGRADE, MARKET_IDS, PLOTS, CREW, WORKS, WORK_PARTS, RUF, PROJECTS} from '../src/config/city';
    `;}
  }]});
  const {output}=await bundle.generate({format:'esm'});
  await bundle.close();
  const c=await import('data:text/javascript;base64,'+Buffer.from(output[0].code).toString('base64'));
  const t=c.town(),open=t.quarters.map(()=>true);
  const plots=t.quarters.map(q=>q.plots.map((_,i)=>i));
  const built={},ids=[];
  for(const d of c.BUILDINGS.filter(d=>d.kind!=='deko')){
    built[d.id]=d.max;
    if(c.placeable(d.id))for(let i=0;i<d.max;i++)ids.push(d.id);
  }
  for(const d of c.PROJECTS)built[d.id]=1;
  ids.sort((a,b)=>c.sizeOf(b)-c.sizeOf(a));
  const town=c.migrate(t,open,ids,[],{});
  assert.equal(town.stock.length,0);
  for(const p of town.placed)if(c.upgradable(c.building(p.id)))p.level=c.UPGRADE.levels;
  const zahl=town.placed.length;
  const deko=c.BUILDINGS.filter(d=>d.kind==='deko'&&d.buy);
  let dekoBought=0;
  while(true){
    const id=deko[dekoBought%deko.length].id;
    const pos=c.freeSpot(t,open,town,id);
    if(!pos)break;
    town.placed.push({...pos,uid:town.uid++,id,level:1});
    built[id]=(built[id]||0)+1;
    dekoBought++;
  }
  assert.equal(c.freeFields(t,open,town),0);
  const city={built,plots,town,goals:open,shipped:c.MARKET_IDS,dekoBought,firstOrders:3,ruf:{level:c.RUF.levels,xp:0},
    crew:Object.fromEntries(c.CREW.map(h=>[h.id,h.prices.length])),
    works:Object.fromEntries(c.WORKS.map(w=>[w.id,c.WORK_PARTS]))};
  const info={viertel:open.length,grundstuecke:plots.flat().length,gebaeudeMitBauhof:zahl,stufe10:town.placed.filter(p=>p.level===10).length,
    deko:dekoBought,gesamt:town.placed.length,belegt:c.occupied(town).size};
  return {city,info};
}
