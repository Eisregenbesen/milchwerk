// Nach build:single. Ein echter Karten-, Kauf- und Ladendurchlauf mit gezielt vorbereiteten Grenzfällen.
import {messe} from './stadtprobe.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {HOCH,URL,BILDER}=process.env;
await messe(URL,async p=>{
 const bild=async name=>{
   if(!BILDER)return;
   const data=await p.evaluate(()=>{step(2);return __game.canvas.toDataURL();});
   writeFileSync(BILDER+'/'+name+(HOCH?'-hoch':'')+'.png',Buffer.from(data.split(',')[1],'base64'));
 };
 await p.evaluate(()=>{
   const t=Date.now();window.spielzeit=Date.now;Date.now=()=>t; // Kassen füllen sich sonst auch zwischen zwei Fotos.
   window.sv=__save();window.stadt=sv.city;
   window.text=(name)=>m.card.parts[1].getByName(name)?.text;
   window.druck=(name)=>m.card.parts[1].getByName(name).emit('pointerdown');
   delete stadt.built.milchwerk;stadt.werkBau=1;stadt.goals=Array(7).fill(true);
   const plan=__city.building('milchwerk');
   stadt.progress.milchwerk=plan.parts.map(t=>t.n);stadt.plans=['milchwerk'];
   sv.stadt=420000;sv.calm=true;
   for(const shop of [sv,...Object.values(sv.shops)])shop.tillAt=Date.now();
   sv.shops.hof.tillAt-=3600000;
   sv.shops.dorf.tillAt-=7200000;
   delete sv.shops.bio.upgrades.h_leitung;sv.shops.bio.tillAt-=3600000;
   m.scene.restart({quiet:true,focus:'werk'});step(6,false);
 });
 await p.waitForFunction(()=>{step(3,false);return m.boden?.aufgebaut&&m.bilder?.aufgebaut&&!!m.card},null,{timeout:160000,polling:50});
 const rat=await p.evaluate(()=>{
   step(30,false);return [text('werk:rest'),text('werk:bereit'),sv.stadt];
 });
 console.log('Werk',rat);
 assert.match(rat[0],/Werkhalle.*80.000/);
 assert.match(rat[1],/2\/7/);
 assert.equal(rat[2],420000);
 await bild('Sparstand');
 const liste=await p.evaluate(()=>{
   druck('werk:kassen');step(28,false);
   return ['hof','dorf','bio','gross'].map(id=>[text('werk:betrag:'+id),m.card.parts[1].getByName('werk:holen:'+id).getData('enabled')]);
 });
 console.log('Kassen',liste);
 assert(liste[0][1]&&liste[1][1]&&!liste[2][1]&&!liste[3][1]);
 await bild('Kassen');
 const nach=await p.evaluate(()=>{
   const dorf=sv.shops.dorf.tillAt;
   druck('werk:holen:hof');
   const stand=[sv.stadt,sv.shops.dorf.tillAt===dorf,text('werk:betrag:hof'),m.card.parts[1].getByName('werk:holen:hof').getData('enabled')];
   m.openCard('werk',false);
   return [...stand,text('werk:rest'),text('werk:bereit')];
 });
 const betrag=+liste[0][0].replaceAll('.','');
 assert.deepEqual(nach.slice(0,4),[420000+betrag,true,'0',false]);
 assert.equal(+nach[4].replace(/\D/g,''),80000-betrag);
 assert.match(nach[5],/1\/7/);
 const status=await p.evaluate(()=>{
   for(const lang of ['en','es','ru','de']){
     sv.lang=lang;
     m.openCard('werk',false);
     if(!text('werk:bereit').includes('1/7') || text('werk:rest').includes('{'))throw Error('Übersetzung '+lang);
   }
   m.closeCard(false);
   stadt.werkBau=0;stadt.werkTag=true;sv.stadt+=300000; // Ist die besondere Schicht noch offen, steht hier ihr Knopf (tests/bautag.mjs).
   m.scene.start('Bauhof',{back:'Map',quiet:true});step(12,false);
   window.b=__game.scene.getScene('Bauhof');
   b.children.getByName('hof:bauen:milchwerk').emit('pointerdown');
   stadt.werkTag=true;b.refresh();step(2,false);
   const stand=[b.children.getByName('werk:rest')?.text,b.children.getByName('werk:bereit')?.text];
   // Animationen wieder laufen lassen, ohne die Kartenzeit nachzuholen.
   const pause=spielzeit()-Date.now();Date.now=()=>spielzeit()-pause;step(28,false);
   if(!b.children.list.some(o=>o.depth===7000&&o.list?.some(t=>t.text==='Fundament fertig · 300.000 Stadttaler bezahlt')))throw Error('Zahlung fehlt');
   if(__game.scale.width < 1000 && !b.children.getByName('hof:alle'))throw Error('Alle Pläne fehlt');
   return stand;
 });
 // Seit 0.99.54 darf im Bauhof hochkant der Name der Etappe fehlen, dafür ist der Rest groß genug.
 assert(status[0]===nach[4]||HOCH&&nach[4].endsWith(' · '+status[0]),JSON.stringify([status[0],nach[4]]));
 assert.equal(status[1],nach[5]);
 await bild('Fundament');
 await p.evaluate(()=>step(125,false));
 await bild('Bauhof');
 await p.evaluate(()=>{b.children.getByName('werk:kassen').emit('pointerdown');step(70)});
 await p.waitForFunction(()=>{step(8);return __game.scene.isActive('Map')&&m.card?.parts[1].getByName('werk:holen:dorf')!=null},null,{timeout:90000,polling:80});
 const genug=await p.evaluate(()=>{
   m.closeCard(false);sv.stadt=500000;m.openCard('werk',false);
   return [!!text('werk:rest'),!!m.card.parts[1].getByName('werk:kassen')];
 });
 assert.deepEqual(genug,[false,false]);
 console.log('Kassenliste, Freigabe und Rückweg OK');
 await p.evaluate(()=>{
   m.closeCard(false);
   Object.assign(sv,{mode:'markt',day:2,stars:0,know:15,seen:15,news:15,upgrades:{},taler:500,sahne:0,stock:{},eventDay:2,eventId:'',bigText:__game.scale.width<1000});
   sv.story.moments.push('open-markt','open-dorf');
   m.scene.start('Shop',{visit:true});step(34,false);
   window.shop=__game.scene.getScene('Shop');
   window.reserve=saldo=>{
     sv.taler=saldo;
     shop.tafel.auffrischen();
     const hinweis=shop.children.getByName('miete:reserve');
     return hinweis?.text??'';
   };
   shop.tafel.waehlen('u:kombo');
 });
 const kauf=await p.evaluate(()=>{
   const preis=shop.tafel.angebote.laden.find(a=>a.key==='u:kombo').preis;
   return [shop.wahl,preis,reserve(preis-1),reserve(preis+260),reserve(preis+259),reserve(preis+200)];
 });
 console.log('Miete',kauf);
 assert.deepEqual(kauf,['u:kombo',300,'','','Danach 259 · Miete 260','Danach 200 · Miete 260']);
 await bild('Miete');
 const punkt=await p.evaluate(()=>{
   const pos=shop.spots.kauf,r=__game.canvas.getBoundingClientRect();
   return [r.left+pos.x*r.width/__game.scale.width,r.top+pos.y*r.height/__game.scale.height];
 });
 if(HOCH)await p.touchscreen.tap(...punkt);
 else await p.mouse.click(...punkt);
 const bezahlt=await p.evaluate(()=>{
   step(12,false);
   return [sv.taler,sv.upgrades.kombo];
 });
 assert.deepEqual(bezahlt,[200,1]);
 console.log('Kauf ohne Zwangsdialog OK');
 await p.evaluate(()=>{
   Object.assign(sv,{mode:'dorf',day:5,stars:10,stock:{},taler:531,upgrades:{},eventDay:5,eventId:'',wishSeen:true});
   shop.scene.start('Game',{});step(10,false);
   window.s=__game.scene.getScene('Game');
   for(let i=0;i<8&&s.startOpen;i++){
     const btn=s.children.list.find(o=>o.type==='Container' && o.depth===4002 && o.input);
     if(!btn)break;
     btn.emit('pointerdown',__game.input.activePointer);
   }
   if(!s.running)throw Error('Start '+s.startOpen+' '+s.talkNow);
   s.deliver=()=>false;
   for(const o of s.orders)if(o)s.closeOrder(o,0);
   s.orderIn=s.stammIn=s.vorIn=s.testIn=s.deliveryIn=s.outageAt=s.inspectAt=s.visitAt=s.tickIn=99999;
   s.wishes=[];s.visitState=3;s.timeLeft=70;s.offer=null;
   for(const it of s.items)it.destroy();s.items=[];
   for(const sh of s.shelves){for(const it of sh.items)it.destroy();sh.items=[];s.refreshShelf(sh)}
   step(98,false);
   window.artikel=(index,x)=>{
     const y=s.scale.width>1000?415:s.scale.height-322;
     s.spawn(s.products[index],6,x,y,x,y,0,false,false,0);
     const it=s.items.at(-1);s.tweens.killTweensOf(it);it.setScale(1).setPosition(x,y);it.st='pile';return it;
   };
   window.auftrag=(slot,anzahl,art='normal',index=0)=>{
     const o=s.addOrder({slot,kind:art,counts:[[s.products[index],anzahl]],pay:10,max:22,patience:4.7,title:'Bestellung',face:'face_3'});
     s.tweens.killTweensOf(o.box);o.box.setAlpha(1).setY(o.box.y+30);return o;
   };
   s.hearts=1;s.refreshHearts();
   window.test=()=>{s.updateOrders(.27);return !!s.zeig?.ruf};
 });
 const bedingungen=await p.evaluate(()=>{
   const result=[];
   window.n=auftrag(0,1);
   result.push(test());
   window.it=artikel(0,253);
   artikel(1,370);
   n.needs[0].n=2;result.push(test());n.needs[0].n=1;
   n.kind='bio';result.push(test());n.kind='pendler';result.push(test());n.kind='normal';
   it.pack=3;result.push(test());it.pack=0;
   it.sour=true;result.push(test());it.sour=false;
   s.sorters.push({group:it.product.group});result.push(test());s.sorters.pop();
   const fach=s.stockOf(it.product),cap=fach.cap;fach.cap=0;result.push(test());fach.cap=cap;
   s.hearts=2;result.push(test());s.hearts=1;
   n.patience=12;result.push(test());n.patience=5;
   const eilig=auftrag(1,2);eilig.patience=1.5;result.push(test());s.closeOrder(eilig,0);
   n.patience=12;step(45,false);n.patience=5;
   s.timeLeft=2;result.push(test());s.timeLeft=70;
   s.tryServe(n);result.push(test());s.zeigWeg();
   s.hand=[it];it.st='drag';result.push(test());it.st='pile';
   // Die Hand behält auch die zuletzt losgelassene Ware.
   sv.taler+=100;
   result.push(test());return result;
 });
 assert.deepEqual(bedingungen,[...Array(14).fill(false),true]);
 await bild('Ruf');
 const ruf=await p.evaluate(()=>{
   const speicher=JSON.parse(localStorage.getItem('milchwerk-save-v2'));
   const state=[s.zeig.ruf===it,s.running,!!s.talkNow,speicher.story.moments.includes('rufgriff'),speicher.taler,sv.taler];
   it.st='drag';s.zeigPflege();
   if(!test()||!s.zeig.rahmen.every(g=>g.active))throw Error('Ziel beim Ziehen verschwunden');
   s.place(it,s.stockOf(it.product),0,true);step(4,false);
   return [...state,n.ready,!s.zeig];
 });
 console.log('Ruf',ruf);
 assert.deepEqual(ruf,[true,true,false,true,531,631,true,true]);
 const erneut=await p.evaluate(()=>{
   s.closeOrder(n,0);auftrag(1,1,'normal',1);
   const wieder=test();s.tryServe(s.orders[1]);
   const manuell=!!s.zeig?.schein.length;
   s.scene.restart({});step(10,false);
   return [wieder,manuell,s.rufHilfe];
 });
 assert.deepEqual(erneut,[false,true,false]);
 console.log('Ruf-Hilfe einmalig, richtige Ware, manuelle Hilfe, Speichern und Neustart OK');
},HOCH?{viewport:{width:390,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1440,height:810}});
