// Einstieg des Cloudflare Workers. Darf nur den Worker selbst ausgeben, sonst startet er nicht: alles andere steht in `dienst.js`.
import { ERLAUBT, MAX_BYTES, webhook, lesen, anDiscord, zuViel, seite } from './dienst.js';

export default {
  async fetch(req, env) {
    const von = req.headers.get('Origin');
    const kopf = { 'Vary': 'Origin', 'Cache-Control': 'no-store', ...(ERLAUBT.includes(von) ? { 'Access-Control-Allow-Origin': von } : {}) };
    const antwort = (status, grund) => Response.json(grund ? { ok: false, grund } : { ok: true }, { status, headers: kopf });
    const ip = req.headers.get('CF-Connecting-IP') ?? '?';
    if (req.method === 'GET') return new URL(req.url).pathname === '/' ? seite(env, ip) : new Response('Nicht gefunden', { status: 404 });
    if (!ERLAUBT.includes(von)) return antwort(403, 'herkunft');
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...kopf, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
    }
    if (req.method !== 'POST') return antwort(405, 'methode');
    if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BYTES) return antwort(413, 'zu-gross');
    if (await zuViel(env, ip)) return antwort(429, 'zu-viel');
    const text = await req.text();
    if (text.length > MAX_BYTES) return antwort(413, 'zu-gross');
    let d = null;
    try { d = JSON.parse(text); } catch { /* kein JSON */ }
    const r = lesen(d);
    if (!r) return antwort(400, 'leer');
    const ziel = webhook(env.DISCORD_WEBHOOK);
    if (!ziel) return antwort(503, 'einrichtung');
    const wie = await anDiscord(ziel, r);
    return wie === 'ok' ? antwort(200) : antwort(wie === 'einrichtung' ? 503 : 502, wie);
  },
};
