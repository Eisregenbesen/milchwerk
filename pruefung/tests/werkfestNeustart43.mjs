// Neuladen während des Jubels, beim zweiten Anlauf überspringen, erneut laden.
import assert from 'node:assert/strict';
import {messe} from './stadtprobe.mjs';
await messe(process.env.URL,async p=>{
 const test=await p.evaluate(()=>{
 const sv=__save();sv.story.moments=sv.story.moments.filter(k=>k!=='finale');sv.story.cards=sv.story.cards.filter(k=>k!=='finale');
 sv.city.fest=false;sv.city.feste=[];sv.city.built.milchwerk=1;sv.city.werkBau=0;sv.calm=false;sv.lang='de';sv.zahl.bedient=4708;
 __town.changed();m.fest();step(40);m.children.getByName('fest:schnitt').emit('pointerdown');step(50);
 return [sv.sahne,JSON.parse(localStorage.getItem('milchwerk-save-v2')).city.fest,!!m.children.getByName('abend:feuerwerk')];
 });
 console.log('Mitten im Feuerwerk',test);assert.deepEqual(test.slice(1),[false,true]);
 const laden=async()=>{
 await p.reload({timeout:90000});
 await p.waitForFunction(()=>window.__game?.scene.isActive('Map')&&!document.querySelector('#start')?.getClientRects().length,null,{timeout:85000});
 await p.evaluate(()=>{window.m=__game.scene.getScene('Map')});
 await p.waitForFunction(()=>m.scene.isActive()&&m.boden?.aufgebaut&&m.bilder?.aufgebaut,null,{timeout:85000});
 };
 await laden();
 await p.waitForFunction(()=>!!m.children.getByName('fest:schnitt'),null,{timeout:15000});
 console.log('Neustart',await p.evaluate(()=>[__save().city.fest,__save().sahne,m.children.getByName('fest:stadt').text]));
 const tippe=async skip=>{
 const pos=await p.evaluate(skip=>{const r=__game.canvas.getBoundingClientRect(),o=skip?__story.bubbles()[0].skipAt():m.festGo;return [r.left+o.x*r.width/__game.scale.width,r.top+o.y*r.height/__game.scale.height]},skip);
 await p.mouse.click(...pos);};
 await tippe(false);
 await p.waitForFunction(()=>!!m.children.getByName('fest:weiter')?.input.enabled);
 await tippe(false);await p.waitForFunction(()=>__story.chapter.scene==='finale'&&!!__story.bubbles()[0]?.skipAt());
 await p.waitForTimeout(600);await tippe(true);await p.waitForFunction(()=>!__story.chapter.scene&&!m.busy);
 assert.deepEqual(await p.evaluate(()=>[__save().story.cards.includes('finale'),m.textures.getTextureKeys().filter(k=>k.startsWith('abend:'))]),[true,[]]);
 await laden();await p.waitForTimeout(1600);
 const ende=await p.evaluate(()=>[__save().sahne,__save().city.fest,__save().story.cards.filter(k=>k==='finale').length,!!m.festBox,__story.chapter.finale,!!m.graf]);
 console.log('Nach zweitem Neuladen',ende);assert.deepEqual(ende,[test[0],true,1,false,false,true]);
},{viewport:{width:1280,height:720}});
