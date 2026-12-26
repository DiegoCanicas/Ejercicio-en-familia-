// Servidor de avisos de Nerve (Cloudflare Worker + un Durable Object, plan gratuito).
// Cuando alguien apunta tareas de casa, la app manda aquí sus ids. Se espera un par de minutos por si
// apunta más y entonces sale un solo aviso a los demás móviles que los tengan activados.
//
// Todos los móviles usan Web Push, el estándar de los navegadores: iPhone (Apple), Chrome y el APK (Google).
// El texto va cifrado para cada móvil: ni Apple ni Google pueden leerlo.
//
//   GET  /clave                          clave pública con la que se apunta un móvil
//   POST /alta   {idToken,dev,sub,hola}  apunta este móvil (hola = mandarle un aviso de comprobación)
//   POST /baja   {idToken,dev}           lo quita
//   POST /tareas {idToken,dev,ids}       tareas recién apuntadas desde ese móvil
import { DurableObject } from 'cloudflare:workers';
import { cifrar, firmar, b64u } from './webpush.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const MAX_MOVILES = 40, MAX_TAREAS = 50;
// Solo se mandan avisos a los servicios de los navegadores, no a cualquier dirección que llegue
const SERVICIOS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;
const ID = /^[\w-]{1,64}$/;

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const casa = env.AVISOS.get(env.AVISOS.idFromName('casa'));
    const ruta = new URL(req.url).pathname;
    if (req.method === 'GET') return ruta === '/clave' ? out({ clave: await casa.clave() }) : out({ ok: true, info: 'Avisos de Nerve' });
    if (req.method !== 'POST') return out({ error: 'metodo' }, 405);
    const txt = await req.text();
    if (txt.length > 20000) return out({ error: 'grande' }, 413);
    let b;
    try { b = JSON.parse(txt); } catch (e) { return out({ error: 'json' }, 400); }
    if (!b || !ID.test(b.dev || '')) return out({ error: 'dev' }, 400);
    if (!await esDeLaApp(String(b.idToken || ''), env.FIREBASE_API_KEY)) return out({ error: 'auth' }, 401);
    if (ruta === '/alta') {
      const sub = leerSub(b.sub);
      return sub ? out(await casa.alta(b.dev, sub, !!b.hola)) : out({ error: 'sub' }, 400);
    }
    if (ruta === '/baja') return out(await casa.baja(b.dev));
    if (ruta === '/tareas') {
      const ids = (Array.isArray(b.ids) ? b.ids : []).filter(x => typeof x === 'string' && ID.test(x)).slice(0, MAX_TAREAS);
      return ids.length ? out(await casa.tareas(b.dev, ids, b.idToken)) : out({ error: 'ids' }, 400);
    }
    return out({ error: 'ruta' }, 404);
  },
};

export function leerSub(s) {
  try {
    const u = new URL(s.endpoint), { p256dh, auth } = s.keys;
    if (u.protocol !== 'https:' || !SERVICIOS.test(u.hostname) || s.endpoint.length > 1000) return null;
    if (!/^[\w-]{87}$/.test(p256dh) || !/^[\w-]{22}$/.test(auth)) return null;
    return { endpoint: s.endpoint, keys: { p256dh, auth } };
  } catch (e) { return null; }
}

// El carnet (idToken) lo da Firebase a cada móvil al entrar en la app. Google nos dice si es bueno.
async function esDeLaApp(idToken, apiKey) {
  if (!idToken) return false;
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + apiKey, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }),
  });
  if (!r.ok) return false;
  const j = await r.json();
  return !!(j.users && j.users[0] && j.users[0].localId);
}

/** Lo que dice el aviso. tareas: [{t, quien}] en el orden en que se apuntaron */
export function mensaje(tareas) {
  const n = tareas.length, quien = [...new Set(tareas.map(x => x.quien))];
  const uno = quien.length === 1 && quien[0];
  const title = uno ? `${uno} ha añadido ${n === 1 ? 'una tarea' : n + ' tareas'}` : n === 1 ? 'Tarea nueva' : n + ' tareas nuevas';
  let ver = tareas.slice(0, 5).map(x => x.t);
  while (ver.length > 1 && ver.join(', ').length > 140) ver.pop();
  const mas = n - ver.length;
  return { title, body: ver.join(', ') + (mas ? ` y ${mas} más` : ''), tag: 'tareas-' + Date.now() };
}

export class Avisos extends DurableObject {
  // Claves de firma (VAPID): se crean una sola vez y se quedan aquí
  async claves() {
    if (this.k) return this.k;
    return this.k = await this.ctx.blockConcurrencyWhile(async () => {
      let k = await this.ctx.storage.get('claves');
      if (!k) {
        const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
        k = { priv: await crypto.subtle.exportKey('jwk', par.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', par.publicKey)) };
        await this.ctx.storage.put('claves', k);
      }
      return k;
    });
  }

  async clave() { return (await this.claves()).pub; }

  async alta(dev, sub, hola) {
    const otros = await this.ctx.storage.list({ prefix: 'm:' });
    for (const [k, v] of otros) if (k !== 'm:' + dev && v.sub.endpoint === sub.endpoint) { await this.ctx.storage.delete(k); otros.delete(k); }
    if (otros.size >= MAX_MOVILES && !otros.has('m:' + dev)) return { error: 'lleno' };
    await this.ctx.storage.put('m:' + dev, { sub, ts: Date.now() });
    if (!hola) return { ok: true };
    // Google puede tardar unos segundos en reconocer un móvil recién apuntado (contesta 410): se insiste un poco
    let st;
    for (const s of [0, 2, 4, 8]) {
      if (s) await new Promise(r => setTimeout(r, s * 1000));
      st = await this.mandar('m:' + dev, sub, { title: 'Avisos activados', body: 'Aquí te llegarán las tareas nuevas de casa.', tag: 'tareas-hola' });
      if (st >= 200 && st < 300) return { ok: true, estado: st };
    }
    await this.baja(dev); // no hay manera: la app lo dice y prueba con otra dirección
    return { ok: false, estado: st };
  }

  async baja(dev) { await this.ctx.storage.delete('m:' + dev); return { ok: true }; }

  async tareas(dev, ids, idToken) {
    const now = Date.now(), pend = await this.ctx.storage.list({ prefix: 't:' });
    if (pend.size + ids.length > 200) return { error: 'lleno' };
    ids.forEach((id, i) => pend.set('t:' + id, { dev, at: now + i / 1000 }));
    await this.ctx.storage.put(Object.fromEntries(ids.map(id => ['t:' + id, pend.get('t:' + id)])));
    await this.ctx.storage.put('carnet', idToken); // con él se leen las tareas, como haría la app
    const primera = Math.min(...[...pend.values()].map(x => x.at));
    const cuando = Math.max(now + 1000, Math.min(now + this.env.ESPERA * 1000, primera + this.env.TOPE * 1000));
    await this.ctx.storage.setAlarm(cuando);
    return { ok: true, en: Math.round((cuando - now) / 1000) };
  }

  // Ya no se apunta nada más: se miran las tareas y sale el aviso.
  // Si no se puede leer Firebase esto falla y Cloudflare lo reintenta solo unas cuantas veces.
  async alarm() {
    const pend = [...await this.ctx.storage.list({ prefix: 't:' })].map(([k, v]) => ({ id: k.slice(2), ...v })).sort((a, b) => a.at - b.at);
    if (!pend.length) return;
    if (Date.now() - pend[0].at > 3600e3) { await this.olvidar(pend); return; } // el carnet dura una hora
    const docs = await this.leer(pend.map(x => 'tareas/' + x.id));
    const nuevas = pend.map(x => ({ ...x, ...docs['tareas/' + x.id] })).filter(x => x.t && !Number(x.ok)); // las quitadas o ya hechas no avisan
    const gente = nuevas.length ? await this.leer([...new Set(nuevas.map(x => x.by).filter(x => ID.test(x || '')))].map(x => 'personas/' + x)) : {};
    nuevas.forEach(x => { x.quien = (gente['personas/' + x.by] || {}).name || ''; });
    await this.olvidar(pend);
    await Promise.all([...await this.ctx.storage.list({ prefix: 'm:' })].map(([k, m]) => {
      const suyas = nuevas.filter(x => 'm:' + x.dev !== k); // a quien la apunta no le llega
      return suyas.length ? this.mandar(k, m.sub, mensaje(suyas)) : null;
    }));
  }

  // Si mientras tanto se ha vuelto a apuntar la misma tarea, se queda para el siguiente aviso
  async olvidar(pend) {
    for (const x of pend) { const v = await this.ctx.storage.get('t:' + x.id); if (v && v.at === x.at) await this.ctx.storage.delete('t:' + x.id); }
  }

  // Varios documentos de Firestore a la vez: { 'tareas/id': {t, by, ok…} }; los que no existen no salen
  async leer(rutas) {
    if (!rutas.length) return {};
    const base = 'projects/' + this.env.FIREBASE_PROJECT + '/databases/(default)/documents';
    const r = await fetch('https://firestore.googleapis.com/v1/' + base + ':batchGet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await this.ctx.storage.get('carnet') },
      body: JSON.stringify({ documents: rutas.map(x => base + '/' + x), mask: { fieldPaths: ['t', 'by', 'ok', 'name'] } }),
    });
    if (!r.ok) throw new Error('firestore ' + r.status);
    const o = {};
    for (const { found: f } of await r.json()) if (f)
      o[f.name.split('/').slice(-2).join('/')] = Object.fromEntries(Object.entries(f.fields || {}).map(([k, v]) => [k, Object.values(v)[0]]));
    return o;
  }

  async mandar(k, sub, msg) {
    const { priv, pub } = await this.claves(), aud = new URL(sub.endpoint).origin;
    // Apple pide no cambiar la firma más de una vez por hora: se reutiliza seis
    let f = await this.ctx.storage.get('firma:' + aud);
    if (!f || Date.now() > f.hasta) {
      f = { jwt: await firmar(priv, aud, 'https://diegocanicas.github.io/Ejercicio-en-familia-/'), hasta: Date.now() + 6 * 3600e3 };
      await this.ctx.storage.put('firma:' + aud, f);
    }
    const body = await cifrar(sub.keys, JSON.stringify(msg));
    for (let i = 0; ; i++) {
      let st = 0;
      try {
        const r = await fetch(sub.endpoint, { method: 'POST', body, headers: {
          TTL: '43200', Urgency: 'high', 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', Authorization: `vapid t=${f.jwt}, k=${pub}` } });
        st = r.status;
        if (!r.ok) console.log('aviso rechazado', aud, st, (await r.text()).slice(0, 300));
      } catch (e) { console.log('sin respuesta', aud, String(e)); }
      if (st === 404 || st === 410) { // móvil que ya no está (app borrada o permiso quitado)
        const m = await this.ctx.storage.get(k);
        if (m && m.sub.endpoint === sub.endpoint && Date.now() - m.ts > this.env.NUEVO * 1000) await this.ctx.storage.delete(k);
      }
      if (i || (st && st !== 429 && st < 500)) return st;
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}
