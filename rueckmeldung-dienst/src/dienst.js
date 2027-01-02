// Zwischenstelle für die Rückmeldungen aus Milchwerk: nimmt an, was jemand im Spiel unter „Rückmeldung geben“ abschickt, und
// legt es als Nachricht in einen Discord-Kanal. Läuft als Cloudflare Worker im kostenlosen Tarif.
//
// Warum es sie gibt: Das Spiel ist öffentlich. Stünde die Discord-Adresse (Webhook) darin, könnte jeder sie auslesen und den
// Kanal vollschreiben. Hier liegt sie als Geheimnis DISCORD_WEBHOOK bei Cloudflare und kommt nie heraus.
//
// Gespeichert wird hier nichts. Die IP-Adresse zählt nur für die Bremse gegen Spam und steht nicht in der Nachricht.

/** Von diesen Seiten nimmt die Zwischenstelle etwas an: Webseite, Android-App, iPhone-App. */
export const ERLAUBT = ['https://eisregenbesen.github.io', 'https://localhost', 'capacitor://localhost'];
/** Größer wird keine echte Rückmeldung: 4.000 Zeichen Text, die Angaben und der Sicherungscode des Spielstands. */
export const MAX_BYTES = 400_000;
const MAX_TEXT = 4000;
const MAX_ANGABEN = 2000;
/** Discord erlaubt 4.096 Zeichen je Kasten und 6.000 je Nachricht, samt Überschrift. Darüber hängt der ganze Text als Datei an. */
const MAX_KASTEN = 3600;
/** So lange (Sekunden) wartet die Zwischenstelle höchstens, wenn Discord um Geduld bittet. */
const MAX_WARTEN = 5;
/** So lange (Millisekunden) dürfen alle Versuche zusammen dauern. Mit der letzten Pause bleibt das unter den 20 Sekunden, die das Spiel wartet. */
const FRIST = 14_000;

const ARTEN = {
  'Fehler': { bild: '🐞', farbe: 0xd64545 },
  'Idee': { bild: '💡', farbe: 0xf2c14e },
  'Zu schwer': { bild: '🥵', farbe: 0xe67e22 },
  'Zu leicht': { bild: '😴', farbe: 0x3b7fc4 },
  'Gefällt mir': { bild: '💚', farbe: 0x43a047 },
};

/** Die Discord-Adresse, auch wenn beim Einfügen Leerzeichen oder Anführungszeichen mitkamen. Null, wenn sie fehlt oder keine ist. */
export function webhook(roh) {
  const s = String(roh ?? '').trim().replace(/^["'<]+|["'>]+$/g, '');
  const m = /^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d+)\/([\w-]+)\/?$/.exec(s);
  return m ? `https://discord.com/api/v10/webhooks/${m[1]}/${m[2]}` : null;
}

// Steuerzeichen und unsichtbare Zeichen, die Text umdrehen, haben in einer Nachricht nichts verloren. Umbruch und Tabulator bleiben.
const sauber = (x, max) => (typeof x === 'string' ? x : '')
  .replace(/\r\n?/g, '\n')
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
  .slice(0, max);
/**
 * Nimmt Discords Formatzeichen ihre Wirkung: kein versteckter Link, keine Erwähnung, keine Riesenschrift. Offene Links bleiben, wie
 * sie sind, sonst gehörte der Schrägstrich zur Adresse und der Link ginge ins Leere (etwa `instagram.com/max_muster`).
 */
const roh = (s) => s.replace(/(https?:\/\/(?:[^\s\\`|<>[\]()]|\([^\s\\`|<>[\]()]*\))+)|[\\*_~`|<>[\]()#@]/g, (z, link) => link ?? `\\${z}`);
/** Kürzt auf höchstens `max` Zeichen, ohne ein Zeichen oder einen Schrägstrich davor zu zerteilen. */
function kurz(s, max) {
  const fertig = roh(s);
  if (fertig.length <= max) return { text: fertig, ganz: true };
  let n = 0, out = '';
  for (const z of s) {
    const e = roh(z);
    if (n + e.length > max - 2) break;
    out += e;
    n += e.length;
  }
  return { text: `${out} …`, ganz: false };
}

/** Prüft, was ankam. Null, wenn es keine Rückmeldung ist. */
export function lesen(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d) || d.v !== 1) return null;
  const art = typeof d.art === 'string' && Object.hasOwn(ARTEN, d.art) ? d.art : null;
  const text = sauber(d.text, MAX_TEXT).trim();
  if (!text && !art) return null;
  const code = typeof d.code === 'string' && /^MW[01]-[\w-]+$/.test(d.code) ? d.code : '';
  const version = typeof d.version === 'string' && /^[\w.]{1,16}$/.test(d.version) ? d.version : '?';
  return { art, text, angaben: sauber(d.angaben, MAX_ANGABEN).trim(), code, version };
}

/** Macht daraus die Nachricht für Discord: ein Kasten mit dem Text, darunter die Angaben, der Spielstand als Datei. */
export function nachricht(r) {
  const a = r.art ? ARTEN[r.art] : { bild: '✉️', farbe: 0x8a9aa8 };
  const text = kurz(r.text, MAX_KASTEN);
  const angaben = kurz(r.angaben, 2000);
  const kaesten = [{ title: `${a.bild} ${r.art ?? 'Rückmeldung'} · Version ${r.version}`, description: text.text || '(kein Text)', color: a.farbe }];
  if (angaben.text) kaesten.push({ description: angaben.text, color: a.farbe });
  const dateien = [];
  if (!text.ganz) dateien.push({ name: 'rueckmeldung.txt', inhalt: r.text });
  if (r.code) dateien.push({ name: 'spielstand.txt', inhalt: r.code });
  const f = new FormData();
  f.append('payload_json', JSON.stringify({
    username: 'Milchwerk', embeds: kaesten,
    // Nichts in einer Rückmeldung darf jemanden im Server anpingen.
    allowed_mentions: { parse: [] },
    attachments: dateien.map((x, id) => ({ id, filename: x.name })),
  }));
  dateien.forEach((x, i) => f.append(`files[${i}]`, new Blob([x.inhalt], { type: 'text/plain;charset=utf-8' }), x.name));
  return f;
}

const KENNUNG = { 'User-Agent': 'MilchwerkRueckmeldung (https://github.com/Eisregenbesen/milchwerk, 1.0)' };
const pause = (s) => new Promise((ok) => setTimeout(ok, s * 1000));

/** Schickt an Discord. Bittet Discord kurz um Geduld oder stockt es, kommt noch ein Versuch. */
export async function anDiscord(ziel, r, dauer = FRIST) {
  const frist = AbortSignal.timeout(dauer);
  for (let versuch = 0; ; versuch++) {
    let warten = 1;
    try {
      const a = await fetch(`${ziel}?wait=true`, { method: 'POST', body: nachricht(r), headers: KENNUNG, signal: frist });
      if (a.ok) return 'ok';
      if (a.status === 401 || a.status === 404) return 'einrichtung';
      if (a.status === 429) {
        const g = await a.json().catch(() => null);
        warten = Number(g?.retry_after ?? a.headers.get('Retry-After') ?? 1);
        if (!(warten <= MAX_WARTEN)) return 'discord';
      } else if (a.status < 500) return 'discord';
    } catch { /* keine Verbindung, gleich noch einmal */ }
    if (versuch >= 2 || frist.aborted) return 'discord';
    await pause(Math.max(0.3, warten));
  }
}

/** Zählt gegen Spam: je Absender und für alle zusammen. Fehlt die Bremse in der Einrichtung, geht alles durch. */
export async function zuViel(env, ip) {
  const voll = async (b, key) => (b ? !(await b.limit({ key })).success : false);
  return await voll(env.BREMSE_EINZELN, ip) || await voll(env.BREMSE_ALLE, 'alle');
}

/** Die Seite für Eisi: zeigt im Browser, ob alles verbunden ist. */
export async function seite(env, ip) {
  const ziel = webhook(env.DISCORD_WEBHOOK);
  let zeile = '❌ Die Discord-Adresse fehlt oder ist nicht vollständig. Trag sie bei Cloudflare als Geheimnis DISCORD_WEBHOOK ein.';
  if (ziel) {
    if (await zuViel(env, ip)) zeile = '⏳ Gerade zu viele Aufrufe. Lade die Seite in einer Minute neu.';
    else {
      const a = await fetch(ziel, { headers: KENNUNG }).catch(() => null);
      zeile = a?.ok ? '✅ Alles verbunden. Rückmeldungen aus dem Spiel kommen in Discord an.'
        : a?.status === 401 || a?.status === 404 ? '❌ Discord kennt diese Adresse nicht. Kopier die Webhook-URL noch einmal und trag sie bei Cloudflare neu ein.'
          : '⏳ Discord antwortet gerade nicht. Lade die Seite in ein paar Minuten neu.';
    }
  }
  return new Response(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Milchwerk-Rückmeldung</title><body style="font:20px/1.5 system-ui;max-width:32em;margin:15vh auto;padding:0 1em"><h1>Milchwerk-Rückmeldung</h1><p>${zeile}</p></body></html>`,
  { headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
