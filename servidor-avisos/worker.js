// Servidor de avisos de «Entreno en familia» (Cloudflare Worker, plan gratuito).
// Cuando alguien empieza un entrenamiento, la app llama aquí y este servidor manda
// un aviso (Firebase Cloud Messaging) a los demás móviles de la familia.
//
// Configuración en Cloudflare (Settings → Variables and Secrets):
//   SA       (secreto)  JSON completo de la cuenta de servicio de Firebase
//   API_KEY  (variable) apiKey de firebase-config.js (para comprobar que quien llama es la app)
//
// Los móviles apuntados están en Firestore, colección «avisos»: { t: señal FCM, plat, ts }.

const SCOPES = 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore';
let cached = { tok: '', exp: 0 };
const recent = new Map(); // freno: el mismo usuario no puede mandar más de un aviso por minuto

export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
    const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return out({ ok: true, info: 'Servidor de avisos de Entreno' });
    let b;
    try { b = JSON.parse(await req.text()); } catch (e) { return out({ error: 'json' }, 400); }
    const uid = await checkUser(String(b.idToken || ''), env.API_KEY);
    if (!uid) return out({ error: 'auth' }, 401);
    const now = Date.now();
    if (now - (recent.get(uid) || 0) < 60000) return out({ ok: true, skipped: 'reciente' });
    recent.set(uid, now);
    const who = String(b.who || '').trim().slice(0, 40) || 'Alguien';
    const msg = {
      title: '💪 ' + who + ' ha empezado a entrenar',
      body: String(b.what || '').trim().slice(0, 80) || '¡Ánimo! Abre la app para verlo.',
      tag: 'familia-' + now,
    };
    const sa = JSON.parse(env.SA);
    const tok = await googleToken(sa);
    const devs = (await listDevices(sa.project_id, tok)).filter(d => d.id !== b.from && d.t);
    const res = await Promise.all(devs.map(d => send(sa.project_id, tok, d, msg)));
    return out({ ok: true, sent: res.filter(Boolean).length, total: devs.length });
  },
};

// El carnet (idToken) lo da Firebase a cada móvil al entrar en la app. Google nos dice si es bueno.
async function checkUser(idToken, apiKey) {
  if (!idToken || !apiKey) return null;
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + apiKey, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  return (j.users && j.users[0] && j.users[0].localId) || null;
}

// Permiso de Google para mandar avisos y leer Firestore, firmado con la cuenta de servicio.
async function googleToken(sa) {
  if (cached.tok && Date.now() < cached.exp) return cached.tok;
  const b64 = s => btoa(s).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const iat = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = b64(JSON.stringify({ iss: sa.client_email, scope: SCOPES, aud: sa.token_uri, iat, exp: iat + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + body)));
  const jwt = head + '.' + body + '.' + b64(String.fromCharCode(...sig));
  const r = await fetch(sa.token_uri, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt,
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('token: ' + JSON.stringify(j));
  cached = { tok: j.access_token, exp: Date.now() + (j.expires_in - 120) * 1000 };
  return cached.tok;
}

const FS = p => 'https://firestore.googleapis.com/v1/projects/' + p + '/databases/(default)/documents';

async function listDevices(project, tok) {
  const r = await fetch(FS(project) + '/avisos?pageSize=300', { headers: { Authorization: 'Bearer ' + tok } });
  const j = await r.json();
  return (j.documents || []).map(d => ({
    name: d.name, id: d.name.split('/').pop(),
    t: d.fields && d.fields.t && d.fields.t.stringValue,
  }));
}

// Mensaje de solo datos: en la web lo enseña sw.js y en el APK la parte nativa.
async function send(project, tok, dev, msg) {
  const r = await fetch('https://fcm.googleapis.com/v1/projects/' + project + '/messages:send', {
    method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: {
      token: dev.t,
      data: { kind: 'familia', ...msg },
      android: { priority: 'high', ttl: '3600s' },
      webpush: { headers: { Urgency: 'high', TTL: '3600' } },
    } }),
  });
  if (r.ok) return true;
  const t = await r.text();
  // móvil que ya no existe (app borrada, avisos quitados): se borra de la lista
  if (r.status === 404 || /UNREGISTERED|registration-token-not-registered/.test(t))
    await fetch('https://firestore.googleapis.com/v1/' + dev.name, { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } });
  return false;
}
