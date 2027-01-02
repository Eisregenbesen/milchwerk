// Die Zwischenstelle für die Rückmeldungen (seit 0.99.56, milchwerk-app/web/repo/rueckmeldung-dienst) mit nachgebautem Discord:
// 1. Eine Rückmeldung wird eine Nachricht mit Kasten, Angaben und dem Spielstand als Datei, auch ohne Spielstand und auf Russisch.
// 2. Nichts darin wirkt in Discord: keine Erwähnung, kein versteckter Link, keine Formatierung, keine unsichtbaren Zeichen.
//    Offene Links bleiben heil.
// 3. Lange Texte kommen ganz an (gekürzt im Kasten, vollständig als Datei), Discords Grenzen werden nie überschritten.
// 4. Fremde Seiten, leere, kaputte und riesige Meldungen kommen nicht durch, die Bremse gegen Spam greift.
// 5. Bittet Discord um Geduld, kommt die Meldung im nächsten Versuch an. Dauert es zu lange, sagt die Zwischenstelle es ehrlich.
// 6. Die geheime Discord-Adresse steht in keiner Antwort und in keiner Datei des Ordners.
// 7. Die Seite im Browser sagt, ob alles verbunden ist.
//   node tests/rueckmeldungsdienst.mjs      Endet mit „ALLES OK“. Ohne Browser, ohne Netz.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
// Im Bauplan liegt der Ordner bei der App, im öffentlichen Projekt neben `pruefung/`.
const ORDNER = ['../../milchwerk-app/web/repo/rueckmeldung-dienst', '../../rueckmeldung-dienst'].map((p) => path.join(HIER, p)).find((p) => fs.existsSync(p));
const hol = (f) => import(pathToFileURL(path.join(ORDNER, 'src', f)).href);
const einstieg = await hol('index.js');
const dienst = einstieg.default;
const { ERLAUBT, MAX_BYTES, webhook, lesen, anDiscord } = await hol('dienst.js');

const fails = [];
const check = (ok, what, info = '') => { console.log(ok ? 'ok    ' : 'FEHLER', what, ok ? '' : typeof info === 'string' ? info : JSON.stringify(info)); if (!ok) fails.push(what); };

const GEHEIM = 'https://discord.com/api/webhooks/123456789012345678/abc-DEF_geheim';
const env = { DISCORD_WEBHOOK: GEHEIM };
/** Was das nachgebaute Discord der Reihe nach antwortet (danach immer 200), und was bei ihm ankam. */
let antworten = [];
let post = [];
globalThis.fetch = async (url, o = {}) => {
  if (o.method !== 'POST') { const a = antworten.shift() ?? (() => Response.json({ id: '1' })); return a(); }
  const f = o.body;
  const dateien = {};
  for (const [k, x] of f.entries()) if (k.startsWith('files[')) dateien[x.name] = await x.text();
  post.push({ url, p: JSON.parse(f.get('payload_json')), dateien });
  const a = antworten.shift() ?? (() => Response.json({ id: '1' }));
  return a();
};
const SEITE = ERLAUBT[0];
const ruf = (d, { von = SEITE, e = env, method = 'POST', kopf = {} } = {}) => dienst.fetch(new Request('https://dienst.example/', {
  method, headers: { ...(von ? { Origin: von } : {}), 'CF-Connecting-IP': '203.0.113.7', 'Content-Type': 'application/json', ...kopf },
  ...(method === 'POST' ? { body: typeof d === 'string' ? d : JSON.stringify(d) } : {}),
}), e);
const neu = () => { post = []; antworten = []; };
const laenge = (p) => p.embeds.reduce((n, e) => n + (e.title ?? '').length + (e.description ?? '').length, 0);
const GUT = { v: 1, art: 'Fehler', text: 'Die Kuh hat zu wenig Hüte.', angaben: 'Wo: Stadtkarte\nGerät: App · Android 16', code: 'MW1-abc_DEF-123', version: '0.99.55' };

// Cloudflare startet den Worker nicht, wenn der Einstieg noch etwas anderes ausgibt (gefunden mit workerd).
check(Object.keys(einstieg).join() === 'default', 'der Einstieg gibt nur den Worker aus', Object.keys(einstieg));

// ---------- 1. Eine Rückmeldung kommt an ----------
neu();
let a = await ruf(GUT);
check(a.status === 200 && (await a.json()).ok === true, 'Rückmeldung angenommen', a.status);
check(a.headers.get('Access-Control-Allow-Origin') === SEITE, 'Die Webseite darf die Antwort lesen');
check(post.length === 1 && post[0].url === 'https://discord.com/api/v10/webhooks/123456789012345678/abc-DEF_geheim?wait=true', 'genau eine Nachricht an den Kanal', post.map((x) => x.url));
check(post[0].p.embeds[0].title === '🐞 Fehler · Version 0.99.55' && post[0].p.embeds[0].description === 'Die Kuh hat zu wenig Hüte.', 'Art, Version und Text im Kasten', post[0].p.embeds[0]);
check(post[0].p.embeds[1].description.startsWith('Wo: Stadtkarte\nGerät: App'), 'Angaben darunter', post[0].p.embeds[1]);
check(post[0].dateien['spielstand.txt'] === 'MW1-abc_DEF-123' && post[0].p.attachments.length === 1, 'Spielstand hängt als Datei an', post[0].dateien);
for (const von of ERLAUBT) { neu(); check((await ruf(GUT, { von })).status === 200 && post.length === 1, `angenommen von ${von}`); }
neu();
await ruf({ v: 1, art: null, text: 'Очень красиво!', angaben: '', code: '', version: '0.99.55' });
check(post[0].p.embeds.length === 1 && post[0].p.embeds[0].description === 'Очень красиво\!' && Object.keys(post[0].dateien).length === 0, 'ohne Art, Angaben und Spielstand, auf Russisch', post[0].p);
neu();
check((await ruf({ v: 1, art: 'Gefällt mir', text: '  ', version: '0.99.55' })).status === 200 && post[0].p.embeds[0].description === '(kein Text)', 'nur eine Art reicht');

// ---------- 2. Nichts darin wirkt ----------
neu();
await ruf({ ...GUT, text: '@everyone <@123> [klick](https://boese.example) **laut** `x` # groß \u202Eum\u0000gedreht', code: 'kein Code <script>' });
const t2 = post[0].p.embeds[0].description;
check(JSON.stringify(post[0].p.allowed_mentions) === '{"parse":[]}' && !('content' in post[0].p), 'Erwähnungen sind abgeschaltet');
check(t2.includes('\\@everyone \\<\\@123\\>') && t2.includes('\\[klick\\]\\(https://boese.example\\)') && t2.includes('\\*\\*laut\\*\\*') && t2.includes('\\# groß'), 'Formatzeichen wirken nicht', t2);
check(!/[\u202e\u0000]/.test(t2) && t2.endsWith('umgedreht'), 'unsichtbare Zeichen sind weg');
const LINKS = 'https://instagram.com/max_muster, https://de.wikipedia.org/wiki/Kuh_(Tier) und https://www.tiktok.com/@kuh_jacki#neu';
neu();
await ruf({ ...GUT, text: `${LINKS} _schräg_`, code: '' });
check(post[0].p.embeds[0].description === `${LINKS} \\_schräg\\_`, 'offene Links bleiben heil', post[0].p.embeds[0].description);
neu();
await ruf({ ...GUT, code: 'kein Code <script>' });
check(!('spielstand.txt' in post[0].dateien), 'Was kein Sicherungscode ist, hängt nicht an');
neu();
await ruf({ ...GUT, art: 'Werbung', version: '<@1>'.repeat(9) });
check(post[0].p.embeds[0].title === '✉️ Rückmeldung · Version ?', 'erfundene Art und Version kommen nicht durch', post[0].p.embeds[0].title);

// ---------- 3. Lange Texte ----------
for (const [name, text] of [['Buchstaben', 'x'.repeat(4000)], ['lauter Sternchen', '*'.repeat(4000)], ['Kühe', '🐄'.repeat(2000)]]) {
  neu();
  await ruf({ ...GUT, text, angaben: '(_)'.repeat(600) });
  const p = post[0].p;
  check(p.embeds.every((e) => e.description.length <= 4096) && laenge(p) <= 6000, `${name}: Discords Grenzen eingehalten`, [p.embeds.map((e) => e.description.length), laenge(p)]);
  check(post[0].dateien['rueckmeldung.txt'] === text && p.attachments.length === 2, `${name}: der ganze Text hängt als Datei an`);
  check(!/[\ud800-\udbff]( …)?$/.test(p.embeds[0].description.slice(0, -2)) && !/(^|[^\\])(\\\\)*\\ …$/.test(p.embeds[0].description), `${name}: kein Zeichen zerteilt`);
}

// ---------- 4. Was nicht durchkommt ----------
neu();
for (const [was, d, o, status] of [
  ['fremde Seite', GUT, { von: 'https://boese.example' }, 403],
  ['ohne Herkunft', GUT, { von: null }, 403],
  ['leere Meldung', { v: 1, art: null, text: ' \n ' }, {}, 400],
  ['kein JSON', 'hallo', {}, 400],
  ['eine Liste', [GUT], {}, 400],
  ['andere Fassung', { ...GUT, v: 2 }, {}, 400],
  ['riesig', { ...GUT, code: `MW1-${'a'.repeat(MAX_BYTES)}` }, {}, 413],
  ['ohne Discord-Adresse', GUT, { e: {} }, 503],
  ['falsche Methode', null, { method: 'PUT' }, 405],
]) check((a = await ruf(d, o)).status === status, `abgelehnt: ${was}`, a.status);
check(post.length === 0, 'davon erreicht Discord nichts', post.length);
a = await ruf(null, { method: 'OPTIONS' });
check(a.status === 204 && a.headers.get('Access-Control-Allow-Headers') === 'Content-Type', 'Vorab-Anfrage des Browsers wird beantwortet');
check((await ruf(null, { method: 'OPTIONS', von: 'https://boese.example' })).headers.get('Access-Control-Allow-Origin') === null, 'fremde Seiten bekommen keine Erlaubnis');
const zaehler = (n) => { const m = new Map(); return { limit: async ({ key }) => { m.set(key, (m.get(key) ?? 0) + 1); return { success: m.get(key) <= n }; } }; };
neu();
const bremse = { ...env, BREMSE_EINZELN: zaehler(2), BREMSE_ALLE: zaehler(3) };
const s = [];
for (const ip of ['1', '1', '1', '2', '3']) s.push((await ruf(GUT, { e: bremse, kopf: { 'CF-Connecting-IP': ip } })).status);
check(s.join() === '200,200,429,200,429' && post.length === 3, 'Bremse je Absender und für alle zusammen', s);

// ---------- 5. Discord braucht Geduld ----------
neu();
antworten = [() => Response.json({ retry_after: 0.3 }, { status: 429 }), () => { throw new TypeError('Netz'); }];
check((await ruf(GUT)).status === 200 && post.length === 3, 'nach zwei Fehlversuchen kommt sie doch an', post.length);
check(post[2].dateien['spielstand.txt'] === GUT.code, 'auch dann mit Spielstand');
neu();
antworten = [() => Response.json({ retry_after: 600 }, { status: 429 })];
a = await ruf(GUT);
check(a.status === 502 && (await a.json()).grund === 'discord' && post.length === 1, 'zu lange Wartezeit: ehrlicher Fehler ohne Dauerfeuer', a.status);
neu();
antworten = [() => Response.json({}, { status: 404 })];
a = await ruf(GUT);
check(a.status === 503 && (await a.json()).grund === 'einrichtung' && post.length === 1, 'gelöschter Kanal: kein zweiter Versuch', a.status);

// Discord nimmt an, antwortet aber nie: Die Zwischenstelle gibt selbst auf, statt das Spiel warten zu lassen.
neu();
const echt = globalThis.fetch;
globalThis.fetch = (url, o) => new Promise((_, nein) => { post.push(url); o.signal.addEventListener('abort', () => nein(o.signal.reason)); });
const t0 = Date.now();
// Ohne einen laufenden Takt beendete sich Node, bevor die Frist um ist.
const wach = setInterval(() => {}, 50);
check(await anDiscord(webhook(GEHEIM), lesen(GUT), 400) === 'discord' && Date.now() - t0 < 3000 && post.length === 1, 'hängendes Discord: gibt nach der Frist auf', Date.now() - t0);
clearInterval(wach);
globalThis.fetch = echt;

// ---------- 6. Das Geheimnis bleibt geheim ----------
neu();
const texte = [];
for (const d of [GUT, { v: 1 }]) texte.push(JSON.stringify([...(a = await ruf(d)).headers]) + await a.text());
antworten = [() => Response.json({}, { status: 500 })];
texte.push(await (await ruf(null, { method: 'GET' })).text());
check(!texte.join().includes('geheim') && !texte.join().includes('webhooks/1'), 'steht in keiner Antwort');
const alle = fs.readdirSync(ORDNER, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.parentPath.includes('node_modules')).map((f) => path.join(f.parentPath, f.name));
check(alle.length >= 4 && !alle.some((f) => /webhooks\/\d{10,}/.test(fs.readFileSync(f, 'utf8'))), 'steht in keiner Datei des Ordners', alle.length);
// Auch der Bauplan des Spiels kennt sie nicht (auf GitHub liegt er nicht daneben).
const QUELLE = path.join(HIER, '../src');
if (fs.existsSync(QUELLE)) check(!fs.readdirSync(QUELLE, { recursive: true }).filter((f) => f.endsWith('.ts')).some((f) => /discord(app)?\.com/.test(fs.readFileSync(path.join(QUELLE, f), 'utf8'))), 'steht nirgends im Spiel');
check(webhook(` "${GEHEIM}"\n`)?.endsWith('/abc-DEF_geheim') && webhook('https://discordapp.com/api/v9/webhooks/1/a')?.endsWith('/1/a'), 'Leerzeichen und Anführungszeichen beim Einfügen stören nicht');
check([undefined, '', 'https://discord.com/channels/1/2', 'https://boese.example/api/webhooks/1/a', 'https://discord.com.boese.example/api/webhooks/1/a'].every((x) => webhook(x) === null), 'andere Adressen zählen nicht');

// ---------- 7. Die Seite im Browser ----------
const lies = async (e, ...z) => { neu(); antworten = z; return (await ruf(null, { method: 'GET', von: null, e })).text(); };
check((await lies(env)).includes('✅'), 'verbunden');
check((await lies({})).includes('fehlt'), 'Adresse fehlt');
check((await lies(env, () => Response.json({}, { status: 404 }))).includes('kennt diese Adresse nicht'), 'Adresse falsch');
check((await lies(env, () => { throw new TypeError('Netz'); })).includes('antwortet gerade nicht'), 'Discord nicht erreichbar');

console.log(fails.length ? `FEHLER: ${fails.length}` : 'ALLES OK');
process.exit(fails.length ? 1 : 0);
