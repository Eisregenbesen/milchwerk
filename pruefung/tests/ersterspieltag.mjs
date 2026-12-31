// URL=http://127.0.0.1:5173/ [BILDER=/tmp/erster-tag] node tests/ersterspieltag.mjs [land|handy] [de|en|es|ru] [spielen|sparen|kurz|neuladen]
// Neues Profil. Keine Speicher- oder Uhrtricks, nur Klicks und Ziehen. "sparen" lässt nach dem ersten Verkauf die Schicht verstreichen.
// "kurz" prüft alle Übungen und den Beginn der Schicht. "neuladen" prüft den Tagesanfang nach einem Reload.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [format = 'land', lang = 'de', modus = 'spielen'] = process.argv.slice(2);
const touch = format === 'handy';
assert.ok(['land', 'handy'].includes(format) && ['spielen', 'sparen', 'kurz', 'neuladen'].includes(modus));
const sprachwahl = { de: 'Deutsch', en: 'English', es: 'Español', ru: 'Русский' };
assert.ok(sprachwahl[lang]);
const start = { de: 'Spiel starten', en: 'Start game', es: 'Empezar a jugar', ru: 'Начать игру' }[lang];
const weiter = { de: 'Nächster Tag', en: 'Next day', es: 'Día siguiente', ru: 'Следующий день' }[lang];
const url = process.env.URL || 'http://127.0.0.1:5173/';
assert.equal(new URL(url).search, '');
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.WEBGL ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
});
const p = await browser.newPage({
  viewport: touch ? { width: 390, height: 812 } : { width: 1280, height: 720 },
  locale: lang === 'en' ? 'de-DE' : 'en-US', hasTouch: touch, isMobile: touch,
});
const fehler = [];
p.on('pageerror', e => { fehler.push(e.message); console.error(e.message); });
const tag = [format, lang, modus].join('-');
const foto = async name => {
  if (!process.env.BILDER) return;
  mkdirSync(process.env.BILDER, { recursive: true });
  await p.screenshot({ path: process.env.BILDER + '/' + tag + '-' + name + '.png' });
};
const warte = (fn, arg, timeout = 30000) => p.waitForFunction(fn, arg, { timeout, polling: 120 });
const ruhe = ms => p.waitForTimeout(ms);
const menue = async text => {
  await warte(t => window.__game?.scene.isActive('Menu') && !document.querySelector('#start')?.getClientRects().length &&
    __game.scene.getScene('Menu').children.list.some(o => o.input && o.list?.some(x => x.text === t)), text, 120000);
  await ruhe(750);
};
const knopf = (scene, text) => p.evaluate(([sc, t]) => {
  const b = __game.scene.getScene(sc).children.list.find(o => o.visible && o.input && o.list?.some(x => x.text === t));
  return b && { x: b.x, y: b.y };
}, [scene, text]);
const punkt = pts => p.evaluate(pts => {
  const r = __game.canvas.getBoundingClientRect();
  return pts.map(({ x, y }) => ({ x: r.left + r.width * x / __game.scale.width, y: r.top + r.height * y / __game.scale.height }));
}, pts);
const tippe = async ziel => {
  assert.ok(ziel, 'Schaltfläche fehlt');
  const [{ x, y }] = await punkt([ziel]);
  if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
};
// Die Playwright-Touchscreen-API kennt nur tap. Für einen durchgehenden Fingerzug Chromium-Eingaben verwenden.
const cdp = touch && await p.context().newCDPSession(p);
const finger = (type, pt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [pt] : [] });
const ziehe = async (von, nach) => {
  const [a, b] = await punkt([von, nach]);
  if (touch) await finger('touchStart', a);
  else { await p.mouse.move(a.x, a.y); await p.mouse.down(); }
  for (let i = 1; i <= 5; i++) {
    const x = a.x + (b.x - a.x) * i / 5, y = a.y + (b.y - a.y) * i / 5;
    if (touch) await finger('touchMove', { x, y }); else await p.mouse.move(x, y);
  }
  if (touch) await finger('touchEnd'); else await p.mouse.up();
};

async function einstieg() {
  await p.goto(url, { timeout: 120000 });
  await menue(sprachwahl[lang]);
  assert.ok(await p.evaluate(() => !__save().started && !__save().tutDone));
  await foto('00-sprache');
  await tippe(await knopf('Menu', sprachwahl[lang]));
  await menue(start);
  assert.equal(await p.evaluate(() => __save().lang), lang);
  await foto('01-start');
  await tippe(await knopf('Menu', start));
  for (let i = 0; i < 3; i++) {
    await warte(n => __game.scene.isActive('Prolog') && __game.scene.getScene('Prolog').page === n, i);
    await ruhe(500);
    if (i === 2) await foto('02-prolog');
    await tippe(await p.evaluate(() => {
      const s = __game.scene.getScene('Prolog'), t = s.go?.box ?? s.hint;
      return { x: t.x, y: t.y };
    }));
  }
  let uhr;
  for (let i = 1; i <= 6; i++) {
    await warte(n => {
      const s = __game.scene.getScene('Game');
      return __game.scene.isActive('Game') && s.tut === n && s.jacki?.open &&
        (n === 6 || (s.jacki.target && (n !== 4 || s.orders[0]?.ready)));
    }, i);
    await ruhe(520);
    const q = await p.evaluate(() => {
      const s = __game.scene.getScene('Game'), j = s.jacki, sh = s.shelves[0];
      const it = s.tut === 3 ? sh.items[1] : s.items[0];
      return { text: j.text.text, hint: j.hint, pages: j.pages.length, lines: j.text.getWrappedText().length,
        uhr: s.timeLeft, running: s.running, item: it && { x: it.x, y: it.y, sour: it.sour },
        ziel: j.target, rechts: s.slotPos(sh, 1), ende: j.buttonAt(0), served: s.stats.served,
        sichtbar: [...sh.items, ...s.items].every(it => j.hand.depth < it.depth),
        milch: sh.items.map(it => it.life), bon: s.stats.earned };
    });
    console.log(tag, i, q.text, q.hint);
    await foto('03-uebung-' + i);
    uhr ??= q.uhr;
    assert.equal(q.uhr, uhr);
    assert.ok(!q.running && q.pages === 1 && q.lines <= 2, JSON.stringify(q));
    if (i <= 3) assert.ok(q.sichtbar, 'Die Hand verdeckt die Smileys');
    if (i < 6) assert.ok(q.hint.includes((i <= 2 ? i : i - 1) + '/4'));
    if (i === 2) await ziehe(q.item, q.rechts); // Bewusst falsch einräumen, dann Jackis Korrektur folgen.
    else if (i === 4) {
      assert.deepEqual(q.milch, [3, 7]);
      await tippe(q.ziel);
    } else if (i === 6) {
      assert.ok(q.served === 1 && q.bon > 0);
      await tippe(q.ende);
    } else {
      if (i === 5) assert.ok(q.item.sour);
      await ziehe(q.item, q.ziel);
    }
  }
  await warte(t => {
    const s = __game.scene.getScene('Game');
    return !s.tut && s.running && s.timeLeft < t && s.items.some(i => i.st === 'pile');
  }, uhr);
  assert.ok(await p.evaluate(() => {
    const sv = JSON.parse(localStorage.getItem('milchwerk-save-v2'));
    return sv.tutDone && sv.story.moments.includes('tag1') && sv.story.notes.includes('grundlagen');
  }));
  await foto('04-schicht');
  if (modus === 'neuladen') {
    const vorher = await p.evaluate(() => {
      const s = __game.scene.getScene('Game');
      return { morgen: s.dayStart.taler, morgenXP: s.dayStart.xp, kasse: __save().taler, verdient: s.stats.earned };
    });
    assert.ok(vorher.verdient > 0 && vorher.kasse === vorher.morgen + vorher.verdient);
    await p.reload({ timeout: 120000 });
    await warte(() => window.__game?.scene.isActive('Menu') && !document.querySelector('#start')?.getClientRects().length, null, 120000);
    const nachher = await p.evaluate(() => {
      const s = __save();
      return { tag: s.day, taler: s.taler, xp: s.xp, tutDone: s.tutDone, gelernt: s.story.notes.includes('grundlagen') };
    });
    console.log(tag, { vorher, nachher });
    await foto('04-neuladen');
    assert.deepEqual(nachher, { tag: 1, taler: vorher.morgen, xp: vorher.morgenXP, tutDone: true, gelernt: true });
    return;
  }

  // Abbruch nur öffnen. Sowohl die Bestätigung als auch die Pause wieder über den echten Rückweg schließen.
  const durch = async name => {
    await warte(n => __game.scene.getScene('Game').children.getByName(n)?.input?.enabled, name);
    await ruhe(330);
    await tippe(await p.evaluate(n => {
      const o = __game.scene.getScene('Game').children.getByName(n);
      return { x: o.x, y: o.y };
    }, name));
  };
  await durch('pause');
  await durch('tag-abbrechen');
  await ruhe(450);
  await foto('04-zurueck');
  if (touch) await durch('abbruch-zurueck'); else await p.keyboard.press('Escape');
  await warte(() => {
    const s = __game.scene.getScene('Game');
    return s.paused && !s.children.getByName('abbruch-zurueck');
  });
  await ruhe(330);
  if (touch) await durch('einstellungen-fertig'); else await p.keyboard.press('Escape');
  await warte(() => {
    const s = __game.scene.getScene('Game');
    return s.running && !s.paused && !s.tut && s.stats.served === 1;
  });
  const a = await p.evaluate(() => {
    const s = __game.scene.getScene('Game'), it = s.items.find(i => i.st === 'pile');
    return { von: { x: it.x, y: it.y }, nach: s.slotPos(s.shelves.find(sh => sh.product === it.product), 0), n: s.stats.sorted };
  });
  await ziehe(a.von, a.nach);
  await warte(n => __game.scene.getScene('Game').stats.sorted > n, a.n);
  await foto('04-weiter');
}

async function spieltag() {
  const bis = Date.now() + 420000;
  let sortiert = 0;
  while (Date.now() < bis) {
    const a = await p.evaluate(() => {
      if (__game.scene.isActive('Shop')) return { fertig: true };
      const s = __game.scene.getScene('Game');
      if (s.talkBubble?.open) return { tippen: s.talkBubble.center };
      if (!s.running) return;
      const ort = ({ x, y }) => ({ x, y });
      const o = s.orders.find(o => o?.ready);
      if (o) return { tippen: ort(o.box) };
      for (const it of s.items.filter(i => i.st === 'pile')) {
        const sh = s.shelves.find(sh => sh.product === it.product);
        if (it.sour) return { von: ort(it), nach: ort(s.trashImg) };
        if (sh.items.length < sh.cap) {
          const index = sh.items.filter(i => i.life <= it.life).length;
          return { von: ort(it), nach: s.slotPos(sh, index) };
        }
      }
    });
    if (a?.fertig) break;
    if (a?.tippen) await tippe(a.tippen);
    else if (a?.von) { await ziehe(a.von, a.nach); sortiert++; }
    await ruhe(a ? 220 : 300);
  }
  assert.ok(sortiert > 2);
}

async function abend() {
  await warte(() => __game.scene.isActive('Shop') && __game.scene.getScene('Shop').coachOn === 'kauf', null, 420000);
  const morgen = await knopf('Shop', weiter);
  assert.ok(morgen);
  const stand = await p.evaluate(() => {
    const s = __game.scene.getScene('Shop'), { served, stars, missed, soured } = s.stats;
    const kauf = s.spots.kauf;
    const bezahlbar = s.children.list.find(o => o.input && o.x === kauf.x && o.y === kauf.y)?.getData('enabled');
    const preis = s.tafel.angebote.laden.find(a => a.key === s.wahl)?.preis;
    return { served, stars, missed, soured, taler: __save().taler, kauf, bezahlbar, preis };
  });
  console.log(tag, 'Bon', stand);
  if (modus === 'spielen') assert.ok(stand.served > 1);
  if (modus === 'sparen') assert.equal(stand.served, 1);
  assert.equal(stand.bezahlbar, stand.preis <= stand.taler);
  for (let i = 0; i < 5; i++) {
    await ruhe(520);
    const blase = await p.evaluate(() => {
      const b = __story.bubbles().find(b => b.scene.scene.key === 'Shop');
      return b && { mitte: b.center, ziel: b.target, letzte: b.page === b.pages.length - 1, tap: !!b.hint, text: b.text.text };
    });
    assert.ok(blase);
    await foto('05-bon-' + i);
    const wohin = stand.bezahlbar ? stand.kauf : morgen;
    assert.ok(Math.hypot(blase.ziel.x - wohin.x, blase.ziel.y - wohin.y) < 10, JSON.stringify(blase));
    if (blase.letzte) {
      assert.equal(blase.tap, !stand.bezahlbar);
      if (!stand.bezahlbar) assert.ok(blase.text.includes(weiter) && blase.text.includes(String(stand.preis - stand.taler)));
      if (!blase.tap) {
        await tippe(blase.ziel);
        await warte(t => __save().taler < t && !__game.scene.getScene('Shop').coachOn, stand.taler);
      } else await tippe(blase.mitte);
      break;
    }
    await tippe(blase.mitte);
  }
  await ruhe(800);
  await foto('06-ausbau');
  await tippe(morgen);
  await warte(() => __game.scene.getScene('Shop').children.getByName('stil-kauf'));
  const gratis = await p.evaluate(() => {
    const { x, y } = __game.scene.getScene('Shop').children.getByName('stil-kauf');
    return { x, y, taler: __save().taler, matte: __save().stil.matte };
  });
  assert.equal(gratis.matte, !stand.bezahlbar);
  await foto('06-schild');
  await tippe(gratis);
  await warte(() => __game.scene.isActive('Game') && __game.scene.getScene('Game').startOpen);
  await ruhe(600);
  assert.ok(await p.evaluate(() => __save().day === 2 && !__game.scene.getScene('Game').tut));
  assert.ok(await p.evaluate(t => __save().taler === t && __save().stil.laeden.hof.an.schild === 1, gratis.taler));
  assert.equal(await p.evaluate(() => __game.scene.getScene('Game').geliehen), gratis.matte);
  await foto('07-zweiter-morgen');
}
try {
  await einstieg();
  if (modus === 'spielen') await spieltag();
  if (modus === 'spielen' || modus === 'sparen') await abend();
  assert.deepEqual(fehler, []);
  console.log(tag, 'OK');
} catch (e) {
  await foto('fehler');
  throw e;
} finally {
  await browser.close();
}
