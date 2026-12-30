// Hauptziel, Wechsel, Teilübertrag und Absprung zur Baustelle mit echten Klicks bzw. Touch in einem frischen Profil.
// URL=http://127.0.0.1:5173/ BILDER=... node tests/vorhaben.mjs [land|port|lang] [de|en|es|ru]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const fmt = process.argv[2] || 'land';
const [width, height] = ({ land: [1280,720], lang: [390,812], port: [720,1280] })[fmt];
const pfad = process.env.BILDER;
if (pfad) mkdirSync(pfad, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < height, locale: 'de-DE' });
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
try {
  await p.routeWebSocket('**', () => {});
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/', {timeout: 180000});
  await p.waitForFunction(() => window.__game?.scene.isActive('Menu')
    && !document.getElementById('start')?.getClientRects().length, null, {timeout: 180000});
  await p.evaluate(lang => {
    const g = window.__game, sv = window.__save();
    g.loop.sleep();
    let t = performance.now(), jetzt = Date.now();
    Date.now = () => jetzt;
    window.bild = (n = 1) => {
      for (let i = 1; i < n; i++) { jetzt += 32; g.headlessStep(t += 32, 32); }
      jetzt += 32;
      g.step(t += 32, 32);
    };
    Object.assign(sv, { started: true, day: 18, stars: 12, level: 6, xp: 2000, taler: 5000,
      stadt: 1550, news: 15, know: 15, seen: 15, newSorts: [], wishSeen: true, tutDone: true, sound: 0, music: 0 });
    sv.calm = true; sv.lang = lang;
    sv.erfolge = [...window.__schmuck.erfolgeIds];
    sv.funde.waren = window.__funde.ALBUM_WAREN.map(w => w.id);
    sv.funde.warenSeen = [...sv.funde.waren];
    sv.story.moments = ['tag1', 'kauf', 'helfer', 'sortierer', 'sortierer-greift', 'ordnung', 'eil', 'joghurt', 'gross', 'ereignis', 'kh-uhr', 'kh-hanne', 'kh-regen', 'noergler', 'schnapper', 'stamm', 'pfand', 'kuehl', 'mittag', 'angebot', 'vor', 'kontrolle', 'doppel', 'wache'];
    sv.lern.da = [...sv.story.moments];
    Object.assign(sv,{hubSeen:true,schoenSeen:true,heuteSeen:true,miles:['hof-sterne'],stars:64});
    sv.story.handover=99;
    sv.zahl.startgeld=1; // Oma Hannes Startgeld ist schon ausgegeben
    window.__town.storyOffer = null;
    Object.assign(sv.city.built,{bauernhaus:1,kuhweide:1,wachhaus:1});
    // „Investitionen“ steht erst ab drei Filialleitungen da oder wenn schon etwas gekauft ist.
    sv.plus.ausbau=['vitrine'];
    Object.assign(sv.city.kampf,{schutz:2,seen:true});
    Object.assign(sv.city.picknick,{korb:6,ware:['kakao','joghurt','vollmilch','joghurt','kakao','vollmilch']});
    sv.city.lots.splice(0,3,'kuhweide','bauernhaus','wachhaus');
    sv.city.plans=['bauernhaus','kuhweide'];
    sv.city.shipped=['hof'];
    Object.assign(sv.city.ramp,{holz:6});
    sv.city.board[13]={chain:'holz',tier:2};
    for (const i of [19,20,21,30]) sv.city.board[i]={chain:'holz',tier:1};
    Object.assign(sv,{stadt:2260,taler:2000});
    sv.city.goals[0]=true;
    sv.city.progress.markt_dorf=[1];
    sv.city.plans=['markt_dorf'];
    sv.city.built.bauernhaus=3;
    sv.city.built.schreinerei=1;
    sv.upgrades.h_leitung=1;
    sv.extra.wunschStadt='plan:bank';
    sv.city.name='Milchhausen';
    window.stadt=g.scene.getScene('Map');window.hof=g.scene.getScene('Bauhof');
    g.scene.getScene('Menu').scene.start('Map',{quiet:true});
    bild(4);
  }, process.argv[3] || "de");
  const foto=async name=>{if(pfad)await p.screenshot({path:pfad+'/'+fmt+'-'+name+'.png'});};
  await p.waitForFunction(()=>{bild(6);return stadt.boden&&stadt.bereit()&&!document.getElementById('start')?.getClientRects().length},null,{timeout:180000,polling:150});
  const bild = n => p.evaluate(n => window.bild(n), n);
  const tap = async pos => {
    const {x,y} = await p.evaluate(pos => {
      const g = window.__game;
      const punkt = typeof pos === 'string' ? (g.scene.isActive('Map') ? stadt : hof).children.getByName(pos) : pos;
      if (!punkt) throw Error('Kein Knopf für ' + pos);
      const c = g.canvas.getBoundingClientRect();
      return { x: c.left + punkt.x * c.width / g.scale.width, y: c.top + punkt.y * c.height / g.scale.height };
    }, pos);
    if (width < height) await p.touchscreen.tap(x,y);
    else await p.mouse.click(x,y);
    await bild(16);
  };
  await bild(200);
  assert.equal(await p.evaluate(() => stadt.card?.id), undefined);
  assert.equal(await p.evaluate(() => !!stadt.children.getByName('stadt:wache')), true);
  await foto('stadt');
  const kassen=()=>p.evaluate(()=>[__save().taler,__save().stadt,__save().zahl.abgefuehrt??0]);
  const start=[2000,2260,0];
  await tap(await p.evaluate(()=>stadt.chipAt));
  await foto('ziel');
  await tap('vorhaben-wechsel');
  await foto('wechsel');
  await tap('vorhaben-ziel-wunsch:plan:bank');
  assert.equal(await p.evaluate(()=>__save().plus.key),'wunsch:plan:bank');
  await tap('vorhaben-wechsel');
  await tap('vorhaben-ziel-dorf');
  await tap('vorhaben-wache');
  await tap('wachplan:zurueck');
  await tap('vorhaben-ausbau');
  await tap('wachplan:zurueck');
  await tap('vorhaben-los');
  await foto('betrag');
  await tap('vorhaben-abbrechen');
  assert.deepEqual(await kassen(),start);
  await tap('vorhaben-los');
  await p.evaluate(()=>__save().stadt++);
  await tap('vorhaben-buchen');
  assert.deepEqual(await kassen(),[2000,2261,0]);
  await p.evaluate(()=>__save().stadt--);
  await tap('vorhaben-los');
  await tap('vorhaben-buchen');
  assert.deepEqual(await kassen(),[800,2500,240]);
  await tap('vorhaben-los');
  assert.equal(await p.evaluate(()=>stadt.card?.id),'dorf');
  assert.deepEqual(fehler,[]);
  console.log(fmt,process.argv[3],'Zielwechsel, Wachplan, Investitionen, Abbruch, veralteter Betrag, Übertrag und Baustelle OK');
} finally { await browser.close(); }
