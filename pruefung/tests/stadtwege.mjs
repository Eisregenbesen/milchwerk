// Stadtwege und Materialhilfe mit echten Klicks bzw. Touch in einem frischen Profil.
// URL=http://127.0.0.1:5173/ BILDER=... node tests/stadtwege.mjs [land|port|lang] [de|en|es|ru]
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
    Object.assign(sv.city.kampf,{schutz:2,seen:true});
    Object.assign(sv.city.picknick,{korb:6,ware:['kakao','joghurt','vollmilch','joghurt','kakao','vollmilch']});
    sv.city.lots.splice(0,3,'kuhweide','bauernhaus','wachhaus');
    sv.city.plans=['bauernhaus','kuhweide'];
    sv.city.shipped=['hof'];
    Object.assign(sv.city.ramp,{holz:6});
    sv.city.board[13]={chain:'holz',tier:2};
    for (const i of [19,20,21,30]) sv.city.board[i]={chain:'holz',tier:1};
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
  // Seit 0.99.54 steht unten nur noch, was man ständig braucht (genau prüft das rand.mjs).
  assert.deepEqual(await p.evaluate(() => ['bauhof', 'wache', 'picknick', 'uebersicht'].map(n => !!stadt.children.getByName('stadt:' + n))), [false, false, false, true]);
  await foto('stadt');
  // Korbautomatik unabhängig von der Pause des Helfers, mit echtem Maus- bzw. Touch-Ereignis.
  {
    await p.evaluate(() => {
      Object.assign(__save().city.crew, { stadtschreiber: 3, milchbote: 3, lagermeisterin: 2 });
      stadt.openHub('helfer', false);
      bild(20);
    });
    const korb = () => p.evaluate(() => stadt.hubBtns.find(b => b.kind === 'autoKoerbe' && b.id === 'stadtschreiber'));
    const status = () => p.evaluate(() => [__save().city.basketsOff, __save().city.crewOff.includes('stadtschreiber')]);
    assert.deepEqual(await status(), [false, false]);
    await foto('schreiber-an');
    await tap(await korb());
    assert.deepEqual(await status(), [true, false]);
    await foto('schreiber-aus');
    await tap(await korb());
    assert.deepEqual(await status(), [false, false]);
    await p.evaluate(() => {
      stadt.closeCard(false);
      __save().city.crew = {};
      stadt.hubTab = 'auftraege';
      bild(20);
    });
  }
  await p.evaluate(() => { stadt.openPicknick(); bild(16); }); // der Weg vom Zettel „Heute“
  assert.equal(await p.evaluate(() => stadt.card?.id), 'picknick');
  await foto('picknick');
  await p.evaluate(() => { stadt.closeCard(false); bild(6); });
  await tap(await p.evaluate(() => stadt.hubAt));
  assert.equal(await p.evaluate(() => stadt.card?.id), 'brett');
  await foto('auftraege');
  await tap(await p.evaluate(() => stadt.hubBtns.filter(o => o.kind === 'ware').at(-1)));
  assert.equal(await p.evaluate(() => stadt.card?.id), 'haus');
  await p.evaluate(() => { stadt.closeCard(false); bild(6); });
  // Zum Bauhof geht es über die Übersicht.
  await tap('stadt:uebersicht');
  assert.equal(await p.evaluate(() => stadt.card?.id), 'uebersicht');
  await tap(await p.evaluate(() => stadt.overviewBtns.find(b => b.kind === 'bauhof')));
  assert.equal(await p.evaluate(() => __game.scene.isActive('Bauhof')), true);
  await foto('hof');
  await tap('hof:verbinden');
  assert.equal(await p.evaluate(() => hof.src.city.board.filter(c => c?.tier === 2).length), 3);
  await tap('hof:teil:kuhweide:0');
  assert.equal(await p.evaluate(() => hof.ziel.id), 'kuhweide');
  await tap('hof:liefern');
  assert.deepEqual(await p.evaluate(() => hof.src.city.progress.kuhweide), [1]);
  await tap('hof:liefern');
  assert.deepEqual(await p.evaluate(() => hof.src.city.progress.kuhweide), [2]);
  await tap('hof:holen');
  assert.equal(await p.evaluate(() => hof.src.city.ramp.holz), 5);
  await tap('hof:handel');
  await foto('handel');
  const v = await p.evaluate(() => [hof.src.taler(), hof.src.city.board.filter(Boolean).length]);
  await tap(await p.evaluate(() => hof.tradeBtns.find(b => b.chain === 'holz' && b.tier === 3)));
  assert.deepEqual(await p.evaluate(() => [hof.src.taler(), hof.src.city.board.filter(Boolean).length]), [v[0]-400, v[1]+1]);
  await tap('hof:fertig');
  await tap('hof:liefern');
  assert.deepEqual(await p.evaluate(() => hof.src.city.progress.bauernhaus), [1,0]);
  await tap('hof:liefern');
  await foto('bereit');
  assert.deepEqual(await p.evaluate(() => hof.src.city.progress.bauernhaus), [1,1]);
  await p.evaluate(() => { hof.zumWunsch('plan:schreinerei'); bild(5); });
  assert.equal(await p.evaluate(() => hof.listTab), 'betrieb');
  await foto('liste');
  const neu = await p.evaluate(() => {
    const liste = hof.listScroll;
    const t = liste.taps.find(x => x.id === 'schreinerei');
    return { x: t.x, y: t.y - liste.at() };
  });
  await tap(neu);
  assert.equal(await p.evaluate(() => hof.ziel?.id), 'schreinerei');
  await p.evaluate(() => {
    const s = hof.src.city;
    s.board.fill(null); s.ramp.holz = 0;
    hof.refresh(); bild(4);
  });
  await tap('hof:handel');
  assert.equal(await p.evaluate(() => hof.tradeBtns.length), 4);
  await tap('hof:markt:dorf');
  await bild(42);
  assert.equal(await p.evaluate(() => stadt.card?.id), 'dorf');
  // Gleiche Koordinaten wie Jackis Finger, vom Abholen und Ziehen bis zu beiden Gebäuden.
  await p.evaluate(() => {
    const s = window.__save();
    Object.assign(s.city, { plans: [], progress: {}, built: {}, town: undefined, ramp: { holz: 16 } });
    s.city.board.fill(null); s.story.handover = 4;
    stadt.scene.start('Bauhof', { back: 'Map' }); bild(42);
  });
  const drag = async (von, nach) => {
    const { left, top, ratio } = await p.evaluate(() => {
      const g = window.__game, c = g.canvas.getBoundingClientRect();
      return { left: c.left, top: c.top, ratio: c.width / g.scale.width };
    });
    const pos = q => [left + q.x * ratio, top + q.y * ratio];
    await p.mouse.move(...pos(von)); await p.mouse.down();
    await p.mouse.move(...pos(nach), {steps: 6}); await p.mouse.up();
    await bild(24);
  };
  /** Die Knöpfe der Feier nach dem Bauen (seit 0.99.54), leer ohne Feier. */
  const feier = () => p.evaluate(() => hof.listObjs.filter(o => o.scene && /^feier:/.test(o.name)).map(o => ({ name: o.name, x: o.x, y: o.y })));
  for (const [folge, id, preis] of [[4, 'kuhweide', 200], [9, 'wachhaus', 250]]) {
    const geld = await p.evaluate(() => __save().stadt);
    await p.evaluate(n => { __save().story.handover = n; bild(36); }, folge);
    const schritte = new Set();
    let gefeiert = 0;
    for (let i=0; i<26; i++) {
      const knoepfe = await feier();
      if (knoepfe.length) {
        // Solange Jacki führt, hat die Feier nur „Weiter“, und Jacki schweigt. Danach spricht sie gleich weiter.
        assert.deepEqual([knoepfe.map(k => k.name), await p.evaluate(() => hof.guideNow?.key ?? null), schritte.has(id+':bauen')], [['feier:weiter'], null, true]);
        assert.equal(++gefeiert, 1, id + ' feiert einmal');
        await foto('feier-' + id);
        await bild(20); // in der ersten halben Sekunde nimmt der Knopf noch nichts an
        await tap(knoepfe[0]);
        await bild(24);
        assert.deepEqual(await feier(), [], '„Weiter“ schließt die Feier');
        assert.match(await p.evaluate(() => hof.guide?.open ? hof.guideNow?.key ?? '' : ''), /:zurueck$/, 'Jacki spricht nach „Weiter“ weiter');
        continue;
      }
      const j = await p.evaluate(() => {
        const g = hof.guide;
        return { key: hof.guideNow?.key, from: g?.source, to: g?.target, box: g?.text?.getBounds() };
      });
      if (!j.key || !j.to) { await bild(24); continue; }
      const art = j.key.replace(/:\d+(:\d+)?$/, '');
      if (!schritte.has(art)) {
        console.log('Jacki',art);
        schritte.add(art);
        if (['bauhof:rampe','kuhweide:liefern','kuhweide:auslegen','wachhaus:bauen'].includes(art)) await foto(art.replace(':','-'));
      }
      for (const q of [j.from,j.to].filter(Boolean)) {
        const b = j.box;
        assert.ok(!b || q.x < b.x || q.x > b.x+b.width || q.y < b.y || q.y > b.y+b.height, j.key + ' unter dem Text');
      }
      if (art.endsWith(':zurueck')) break;
      if (j.from) await drag(j.from,j.to);
      else await tap(j.to);
      await bild(25);
    }
    assert.ok(schritte.has(id+':bauen') && schritte.has(id+':liefern') && [...schritte].at(-1).endsWith(':zurueck'), [...schritte].join(', '));
    assert.equal(gefeiert, 1, id + ' wird gefeiert');
    if (folge===4) assert.ok(schritte.has('bauhof:merge') && schritte.has('bauhof:rampe'));
    assert.equal(await p.evaluate(() => __save().stadt), geld - preis);
    assert.equal(await p.evaluate(id => __save().city.built[id], id), 1);
  }
  assert.deepEqual(fehler,[]);
  console.log('ALLES OK',fmt);
} finally { await browser.close(); }
