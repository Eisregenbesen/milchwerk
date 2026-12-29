// Mit frischem Browserprofil. Den Build lokal ausliefern und URL=http://127.0.0.1:5175/ node tests/tabs.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const url = process.env.URL || 'http://127.0.0.1:5175/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome'),
  args: [process.env.CANVAS ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
});
const errors = [];
const context = await browser.newContext({ locale: 'de-DE', viewport: { width: 390, height: 812 }, hasTouch: true, isMobile: true });
const neu = async () => {
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url, {timeout: 90000});
  return page;
};
const bereit = page => page.waitForFunction(() => window.__game?.scene.isActive('Menu')
  && !document.getElementById('start')?.getClientRects().length, null, { timeout: 120000 });
const daten = page => page.evaluate(() => JSON.parse(localStorage.getItem('milchwerk-save-v2')));
const schutz = page => page.locator('#spielstand-schutz');
const speichern = (page, sterne) => page.evaluate(n => {
  Object.assign(window.__save(), { started: true, tutDone: true, stars: n, musicStyle: 'gemuetlich' });
  window.__sichern.slotSave(1);
}, sterne);
const fremd = page => page.evaluate(() => {
  // Auch eine Schreibanforderung vor dem Empfang des storage-Ereignisses muss scheitern.
  window.__save().musicStyle = 'techno';
  window.__sichern.slotSave(1);
  return window.__sichern.importSlot(1, window.__save());
});
try {
  const a = await neu();
  await bereit(a);
  const b = await neu();
  await schutz(b).waitFor();
  assert.match(await schutz(b).innerText(), /schon geöffnet/);
  assert.equal(await b.evaluate(() => !!window.__game), false);
  await speichern(a, 2);
  assert.equal(await fremd(b), false);
  assert.equal((await daten(a)).stars, 2);
  assert.equal((await daten(a)).musicStyle, 'gemuetlich');
  console.log('ok    Zweiter Tab gesperrt, auch ein direkter Schreibversuch ändert nichts');
  await a.close();
  await b.getByRole('button', { name: 'Spielstand neu laden' }).click();
  await bereit(b);
  assert.equal(await b.evaluate(() => window.__save().stars), 2);
  await speichern(b, 3);
  assert.equal((await daten(b)).stars, 3);
  console.log('ok    Nach Schließen und Neuladen spielt der zweite Tab am aktuellen Stand weiter');

  // Auch ohne Web Locks (ältere Browser) schützt der Abgleich der gespeicherten Fassung.
  await context.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  const c = await neu();
  await bereit(c);
  await speichern(b, 5);
  await schutz(c).waitFor();
  assert.match(await schutz(c).innerText(), /Spielstand geändert/);
  assert.equal(await fremd(c), false);
  assert.equal((await daten(c)).stars, 5);
  assert.equal((await daten(c)).musicStyle, 'gemuetlich');
  assert.equal(await c.evaluate(() => window.__game.isPaused), true);
  await c.getByRole('button', { name: 'Sicherungscode anzeigen' }).click();
  await c.locator('#spielstand-schutz textarea').waitFor();
  const kopie = await c.evaluate(async () => window.__sichern.readBackup(document.querySelector('#spielstand-schutz textarea').value));
  assert.ok(kopie.ok && kopie.save.stars === 3);
  console.log('ok    Fremde Änderung hält alten Tab an. Sicherungscode bewahrt lokale Kopie separat');
  await c.close();
  await b.reload({ timeout: 90000 });
  await bereit(b);
  assert.equal(await b.evaluate(() => window.__save().stars), 5);
  assert.deepEqual(errors, []);
  console.log('ALLES OK');
} finally { await browser.close(); }
