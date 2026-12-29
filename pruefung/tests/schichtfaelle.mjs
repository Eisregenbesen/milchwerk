// Gleiche Stände für die Kontrollläufe im Browser und die schnelle Simulation in Node.
import { RANGES } from '../src/config.ts';
// Einzelprofile der späteren Läden hatten bisher die drei Geräte automatisch.
// Für echte Kaufserien bleibt das Startprofil leer.
export const geraete = mode=>Object.fromEntries(RANGES[mode].machines.map(m=>['m_'+m.id,1]));
const regal = { s_milch: 1, s_drinks: 1, s_kuehl: 1 };
const helfer = { h_kasse: 3, h_molkerei: 1, h_strom: 1, h_pfand: 1, h_korb: 2, h_dispo: 1 };
const voll = { ...regal, ...helfer, s_kuehl_kuehl: 1 };
for (const g of Object.keys(regal)) for (const [k,v] of Object.entries({ tempo: 4, arm: 2, mhd: 3, puffer: 3 })) voll[g+'_'+k] = v;
const basis = { glocke: 2, regal: 1, kombo: 1, kuehl: 1, laster: 1 };
const ausbau = { glocke: 5, regal: 1, kombo: 3, kuehl: 4, laster: 4 };
const phasen = {
  start: { mode: 'hof', day: 1, stars: 0, know: 1, xp: 0, level: 0, sahne: 0, taler: 0 },
  mitte: { mode: 'hof', day: 9, stars: 12, know: 7, xp: 640, level: 3, sahne: 0, taler: 3000 },
  hof: { mode: 'hof', day: 26, stars: 32, know: 15, xp: 2200, level: 6, sahne: 5, taler: 3000 },
  markt: { mode: 'markt', day: 1, stars: 0, know: 15, xp: 0, level: 0, sahne: 10, taler: 1500 },
  marktMax: { mode: 'markt', day: 26, stars: 32, know: 15, xp: 2200, level: 6, sahne: 15, taler: 9000 },
  bahnhof: { mode: 'bahnhof', day: 26, stars: 32, know: 15, xp: 2200, level: 6, sahne: 35, taler: 135000 },
};
export const profile = [];
function fall(id, phase, drag, upgrades={}, schutz=false) {
  profile.push({ id, ...phasen[phase], phase, drag, serve: drag > 0.6 ? 0.35 : 0.22, upgrades: phase==='start'?upgrades:{...upgrades,...geraete(phasen[phase].mode)}, schutz });
}
fall('anfang','start',1.2);
fall('mitte','mitte',0.85,basis);
fall('hof','hof',0.85,basis);
fall('markt','markt',0.85);
fall('marktMax','marktMax',0.85,ausbau);
fall('bahnhof','bahnhof',0.85,ausbau);
fall('anfang-passiv','start',0);
fall('anfang-flink','start',0.45);
fall('mitte-passiv','mitte',0,basis);
fall('mitte-sortierer','mitte',0,{ ...basis,...regal });
fall('mitte-kasse','mitte',0,{ ...basis,...regal,h_kasse:1 });
fall('mitte-flink','mitte',0.45,basis);
fall('hof-wache','hof',0.85,basis,true);
fall('hof-flink','hof',0.45,basis);
fall('hof-auto','hof',0,{ ...basis,...voll });
fall('hof-auto-wache','hof',0,{ ...basis,...voll },true);
fall('markt-leer','markt',0);
fall('markt-flink','markt',0.45);
fall('marktMax-passiv','marktMax',0,ausbau);
fall('marktMax-flink','marktMax',0.45,ausbau);
fall('marktMax-auto','marktMax',0,{ ...ausbau,...voll });
fall('marktMax-auto-wache','marktMax',0,{ ...ausbau,...voll },true);
fall('bahnhof-auto','bahnhof',0,{ ...ausbau,...voll });
fall('bahnhof-auto-wache','bahnhof',0,{ ...ausbau,...voll },true);
