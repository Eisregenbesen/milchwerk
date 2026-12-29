// Den echten Auszahlungsknopf auf der Karte betätigen, während ein anderer Laden aktiv ist.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {messe} from './stadtprobe.mjs';

const hoch = process.env.HOCH === '1';
await messe(process.env.URL, async p => {
  const {vorschau,texte,xy} = await p.evaluate(() => {
    const s = __save();
    if (s.mode === 'markt') throw Error('Ein anderer Laden muss aktiv sein');
    const markt = s.shops.markt;
    Object.assign(markt, {taler:9000,stars:30});
    markt.upgrades.h_leitung = 1;
    s.sahne = 15;
    s.stadt = 5000;
    m.openPayout('markt',false);
    step(20);
    const texte = [];
    function lies(o) {
      if (o.type === 'Text') texte.push(o.text);
      if (o.list) o.list.forEach(lies);
    }
    m.card.parts.forEach(lies);
    const r = __game.canvas.getBoundingClientRect(), v = m.payBtn;
    return {vorschau:__town.ledger('markt'),texte,
      xy:[r.left+v.x*r.width/__game.scale.width,r.top+v.y*r.height/__game.scale.height]};
  });
  assert.deepEqual(vorschau,{shop:9000,keep:2629,take:6370,give:1274});
  for (const wert of ['9.000','2.630','6.370','+1.274','2.629']) assert(texte.some(t => t.includes(wert)),JSON.stringify(texte));
  if (process.env.BILDER) {
    const daten = await p.evaluate(() => __game.canvas.toDataURL().split(',')[1]);
    writeFileSync(process.env.BILDER+'/kasse-'+(hoch?'hoch':'quer')+'.png',Buffer.from(daten,'base64'));
  }
  if (hoch) await p.touchscreen.tap(...xy);
  else await p.mouse.click(...xy);
  const danach = await p.evaluate(() => {
    step(40,false);
    return [__town.ledger('markt').shop,__save().stadt,__city.src.payout('markt',false)];
  });
  assert.deepEqual(danach,[2630,6274,0]);
  console.log(hoch?'Hochformat':'Querformat','· Supermarktkasse OK');
}, hoch ? {viewport:{width:390,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2} : {viewport:{width:1440,height:810}});
