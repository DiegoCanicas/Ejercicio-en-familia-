// Servidor de recetas de «Entreno en familia» (Cloudflare Worker, plan gratuito).
//
// La app le manda el enlace de un vídeo de cocina y él devuelve la receta escrita:
//   1. Comprueba que quien llama es la app (carnet anónimo de Firebase).
//   2. Instagram / Facebook: pide a Apify el vídeo y la descripción del post.
//      YouTube: Gemini lo ve directamente con el enlace.
//   3. Sube el vídeo a Gemini y le pide la receta (ingredientes, cantidades y pasos) en JSON.
//   (Con modo «ejercicios» saca los ejercicios de un vídeo de entrenamiento: ver ejercicios.js.)
//   4. Segunda verificación: otra pasada comprueba cada cantidad en la voz, la pantalla y la
//      descripción; si no coinciden, el ingrediente vuelve con «duda» en vez de inventárselo.
//
// Secretos: GEMINI_KEY, APIFY_TOKEN. Variables: ver wrangler.toml.

import { ESQUEMA_EJ, promptEj, limpiarEj, guardarCopia, leerCopia, borrarCopia } from './ejercicios.js';

const G = 'https://generativelanguage.googleapis.com';
const MAX_BYTES = 90 * 1024 * 1024;   // vídeos más grandes no caben en la memoria del Worker
const PER_DAY = 30;                    // freno: recetas por usuario y día (por instancia)
const used = new Map();

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const out = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

class Fallo extends Error {
  constructor(code, msg, status = 422, detalle = '') { super(msg); this.code = code; this.status = status; this.detalle = detalle; }
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method !== 'POST') return out({ ok: true, info: 'Servidor de recetas de Entreno' });
    let b;
    try { b = JSON.parse(await req.text()); } catch (e) { return out({ error: 'json', msg: 'Petición no válida.' }, 400); }
    const uid = await checkUser(String(b.idToken || ''), env.FIREBASE_API_KEY);
    if (!uid) return out({ error: 'auth', msg: 'No se ha podido comprobar que eres de la app.' }, 401);
    // copia de un vídeo de ejercicios: verla o borrarla (no gasta cupo)
    if (b.ver || b.borrar) {
      const id = String(b.ver || b.borrar);
      if (!/^[\da-f-]{36}$/.test(id)) return out({ error: 'id', msg: 'Vídeo no válido.' }, 400);
      if (b.borrar) { await borrarCopia(env.VIDEOS, id); return out({ ok: true }); }
      const v = await leerCopia(env.VIDEOS, id);
      if (!v) return out({ error: 'no-esta', msg: 'La copia de este vídeo ya no está.' }, 404);
      ctx.waitUntil(v.listo);
      return new Response(v.body, { headers: { ...CORS, 'Content-Type': v.type, 'Content-Length': String(v.len) } });
    }
    const day = new Date().toISOString().slice(0, 10);
    const k = uid + day, n = used.get(k) || 0;
    if (n >= PER_DAY) return out({ error: 'limite', msg: 'Has llegado al máximo de vídeos por hoy.' }, 429);
    used.set(k, n + 1);
    try {
      const url = String(b.url || '').trim();
      const r = b.modo === 'ejercicios' ? await ejercicios(url, env, b.catalogo) : await receta(url, env);
      return out({ ok: true, ...r });
    } catch (e) {
      if (e instanceof Fallo) return out({ error: e.code, msg: e.message, ...(e.detalle ? { detalle: e.detalle } : {}) }, e.status);
      console.log('error', e && e.stack || e);
      return out({ error: 'interno', msg: 'Algo ha fallado en el servidor. Inténtalo otra vez.' }, 500);
    }
  },
};

// ---------- quién llama ----------
async function checkUser(idToken, apiKey) {
  if (!idToken || !apiKey) return null;
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + apiKey, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  return (j.users && j.users[0] && j.users[0].localId) || null;
}

// ---------- de enlace a receta ----------
export function plataforma(url) {
  let h;
  try { h = new URL(url).hostname.toLowerCase().replace(/^(www|m|mobile|web)\./, ''); } catch (e) { return null; }
  if (/(^|\.)instagram\.com$|^instagr\.am$/.test(h)) return 'instagram';
  if (/(^|\.)facebook\.com$|^fb\.watch$|^fb\.com$/.test(h)) return 'facebook';
  if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) return 'youtube';
  return null;
}

// ---------- de enlace a lista de ejercicios ----------
async function ejercicios(url, env, cat) {
  const plat = plataforma(url);
  if (!plat) throw new Fallo('enlace', 'Ese enlace no es de Instagram, Facebook ni YouTube.');
  const catalogo = (Array.isArray(cat) ? cat : []).map(x => String(x).slice(0, 60)).slice(0, 900);
  const pedir = async (media, caption, dur) => {
    let r;
    try { r = await llamarGemini(env, [...media, { text: promptEj(caption, catalogo) }], ESQUEMA_EJ); }
    catch (e) {
      const det = String(e && e.message || e).slice(0, 300);
      if (/gemini 429/.test(det)) throw new Fallo('gemini-cupo', 'Se ha gastado el cupo gratis de Gemini de hoy. Prueba mañana.', 503, det);
      throw new Fallo('gemini', 'Gemini no ha podido leer el vídeo.', 502, det);
    }
    const l = limpiarEj(r, dur, catalogo);
    if (!r.es_entreno || !l.ejercicios.length) throw new Fallo('no-entreno', 'En ese vídeo no he encontrado ningún ejercicio.');
    return l;
  };
  // YouTube se ve directamente en su reproductor: no hace falta copia
  if (plat === 'youtube') return { plat, entreno: await pedir([{ file_data: { file_uri: url } }], '', 0), copia: '' };
  url = await abrirCompartido(url);
  const post = await apify(plat, url, env);
  if (!post.video) throw new Fallo('sin-video', 'No se ha podido sacar el vídeo de ese post. ¿Es público y es un vídeo?', 422, post.det);
  let buf = null, tipo = '';
  const files = (await Promise.all([
    subirVideo(env, post.video, 'video', (x, t) => { buf = x; tipo = t; }),
    post.audio ? subirVideo(env, post.audio, 'audio') : null,
  ])).filter(Boolean);
  try {
    const v = files.find(f => f.kind === 'video');
    if (!v) throw new Fallo('sin-video', 'No se ha podido leer el vídeo. Puede que sea demasiado largo.', 422, post.det);
    // Gemini mira 1 imagen por segundo; en vídeos cortos se le piden más para acertar con los cambios de ejercicio
    const fps = !v.dur ? 1 : v.dur <= 60 ? 4 : v.dur <= 150 ? 2 : 1;
    const media = files.map(f => ({ file_data: { mime_type: f.mimeType, file_uri: f.uri }, ...(f.kind === 'video' ? { video_metadata: { fps } } : {}) }));
    const entreno = await pedir(media, post.caption, v.dur);
    return { plat, entreno, autor: post.autor || '', dur: v.dur, bytes: buf ? buf.byteLength : 0, copia: await guardarCopia(env.VIDEOS, buf, tipo) };
  } finally {
    for (const f of files) fetch(G + '/v1beta/' + f.name, { method: 'DELETE', headers: { 'x-goog-api-key': env.GEMINI_KEY } }).catch(() => {});
  }
}

async function receta(url, env) {
  const plat = plataforma(url);
  if (!plat) throw new Fallo('enlace', 'Ese enlace no es de Instagram, Facebook ni YouTube.');
  if (plat === 'youtube') {
    const rec = await pedirReceta(env, [{ file_data: { file_uri: url } }], '');
    return { plat, receta: rec };
  }
  url = await abrirCompartido(url);
  const post = await apify(plat, url, env);
  // algunos vídeos vienen con la imagen y el sonido por separado: se mandan los dos
  const files = (await Promise.all([
    post.video ? subirVideo(env, post.video, 'video') : null,
    post.audio ? subirVideo(env, post.audio, 'audio') : null,
  ])).filter(Boolean);
  const parts = files.map(f => ({ file_data: { mime_type: f.mimeType, file_uri: f.uri } }));
  const hayVideo = files.some(f => f.kind === 'video');
  if (!hayVideo && !post.caption) throw new Fallo('sin-video', 'No se ha podido sacar el vídeo ni la descripción de ese post. ¿Es público?', 422, post.det);
  try {
    const rec = await pedirReceta(env, parts, post.caption);
    return { plat, receta: rec, autor: post.autor || '', video: hayVideo };
  } finally {
    for (const f of files) fetch(G + '/v1beta/' + f.name, { method: 'DELETE', headers: { 'x-goog-api-key': env.GEMINI_KEY } }).catch(() => {});
  }
}

// Los enlaces de «Compartir» (instagram.com/share/…, facebook.com/share/…) redirigen al post de verdad.
export let ultimoSalto = '';
export async function abrirCompartido(url) {
  if (!/\/share\/|fb\.watch|instagr\.am/.test(url)) return limpiarEnlace(url);
  const POST = /https?:\/\/(?:www\.)?(?:instagram\.com\/(?:[\w.]+\/)?(?:reel|reels|p|tv)\/[\w-]+|facebook\.com\/(?:reel\/\d+|watch\/?\?v=\d+|[\w.]+\/videos\/[\w.-]+))/;
  const UAS = ['facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'curl/8.5.0',
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'];
  const pasos = [];
  for (const ua of UAS) {
    let u = url;
    for (let i = 0; i < 5; i++) {
      let r;
      try { r = await fetch(u, { redirect: 'manual', headers: { 'User-Agent': ua, 'Accept': 'text/html,*/*', 'Accept-Language': 'es-ES,es;q=0.9' } }); }
      catch (e) { pasos.push(ua.slice(0, 8) + ' error'); break; }
      const loc = r.headers.get('location');
      pasos.push(ua.slice(0, 8) + ' ' + r.status + (loc ? '→' + loc.slice(0, 70) : ''));
      if (loc) {
        const next = new URL(loc, u).toString();
        const m = next.match(POST) || decodeURIComponent(next).match(POST);
        if (m) { ultimoSalto = pasos.join(' | '); return limpiarEnlace(m[0]); }
        if (/login|accounts\//.test(next)) break;
        u = next; continue;
      }
      if (r.status === 200) {
        const html = (await r.text()).slice(0, 600000).replace(/\\\//g, '/');
        const m = html.match(/og:url"? content="([^"]+)"/) || html.match(POST);
        const found = m && (m[1] || m[0]);
        if (found && POST.test(found)) { ultimoSalto = pasos.join(' | '); return limpiarEnlace(found.match(POST)[0]); }
        pasos.push('html ' + html.length + ' ' + ((html.match(/<title[^>]*>([^<]{0,60})/) || [])[1] || ''));
      }
      break;
    }
  }
  ultimoSalto = pasos.join(' | ');
  return limpiarEnlace(url);
}
export function limpiarEnlace(u) {
  try {
    const x = new URL(u);
    // instagram: /reel/CODE/ o /p/CODE/ sin parámetros
    if (/instagram\.com$/.test(x.hostname)) { x.search = ''; x.hash = ''; }
    return x.toString();
  } catch (e) { return u; }
}

// ---------- Apify: vídeo + descripción ----------
export function leerApify(plat, items) {
  const it = (items || []).find(x => x && (plat === 'instagram' ? (x.media || x.content) : (x.downloadUrl || x.caption))) || null;
  if (!it) return null;
  if (plat === 'instagram') {
    const m = it.media || {}, c = it.content || {};
    const kids = Array.isArray(m.items) ? m.items : [];
    const video = m.videoUrl || m.smallVideoUrl || (kids.find(k => k && k.videoUrl) || {}).videoUrl || '';
    return { video, audio: m.audioUrl || '', caption: c.caption || it.caption || '', autor: (it.author && it.author.username) || '' };
  }
  const links = Array.isArray(it.downloadLinks) ? it.downloadLinks : [];
  const isAudio = l => /audio/i.test((l.mimeType || '') + ' ' + (l.quality || ''));
  const sd = links.find(l => l && !isAudio(l) && /sd/i.test(l.quality || ''));
  const aud = links.find(l => l && isAudio(l));
  const video = (it.mediaType !== 'photo' && ((sd && sd.url) || it.downloadUrl)) || '';
  return { video, audio: (aud && aud.url) || '', caption: [it.title, it.caption].filter(Boolean).join('\n'), autor: it.authorName || '' };
}

async function apify(plat, url, env) {
  const actor = plat === 'instagram' ? env.APIFY_INSTAGRAM : env.APIFY_FACEBOOK;
  const input = plat === 'instagram' ? { urls: [url] } : { urls: [{ url }], preferredQuality: 'sd' };
  const r = await fetch('https://api.apify.com/v2/acts/' + actor + '/run-sync-get-dataset-items?timeout=240', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.APIFY_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (r.status === 402) throw new Fallo('apify-cupo', 'Se ha gastado el saldo gratis de Apify de este mes.', 503);
  if (!r.ok) {
    const det = r.status + ' ' + (await r.text()).slice(0, 300);
    console.log('apify', det);
    throw new Fallo('apify', 'El servicio que saca el vídeo no ha respondido. Inténtalo en un rato.', 502, det);
  }
  const items = await r.json();
  const post = leerApify(plat, items);
  const det = 'enlace: ' + url + ' · saltos: ' + ultimoSalto + ' · apify: ' + JSON.stringify(items && items[0] ? { status: items[0].status, success: items[0].success, error: items[0].error, keys: Object.keys(items[0]).slice(0, 15) } : items).slice(0, 400);
  if (!post) throw new Fallo('sin-video', 'No se ha podido abrir ese post. ¿Es público?', 422, det);
  post.det = det;
  return post;
}

// ---------- Gemini ----------
async function subirVideo(env, videoUrl, kind, alBajar) {
  const v = await fetch(videoUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!v.ok) { console.log('video', v.status); return null; }
  const len = +v.headers.get('content-length') || 0;
  if (len > MAX_BYTES) return null;
  const buf = await v.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_BYTES) return null;
  const def = kind === 'audio' ? 'audio/mp4' : 'video/mp4';
  const mime = (v.headers.get('content-type') || def).split(';')[0];
  const type = /^(video|audio)\//.test(mime) ? mime : def;
  if (alBajar) alBajar(buf, type);
  const s = await fetch(G + '/upload/v1beta/files', {
    method: 'POST',
    headers: {
      'x-goog-api-key': env.GEMINI_KEY,
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(buf.byteLength),
      'X-Goog-Upload-Header-Content-Type': type,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ file: { display_name: 'receta-' + kind } }),
  });
  const up = s.headers.get('x-goog-upload-url');
  if (!up) { console.log('upload start', s.status, (await s.text()).slice(0, 300)); throw new Fallo('gemini', 'Gemini no ha aceptado el vídeo.', 502); }
  const u = await fetch(up, {
    method: 'POST',
    headers: { 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' },
    body: buf,
  });
  const j = await u.json();
  let f = j.file;
  if (!f) { console.log('upload', u.status, JSON.stringify(j).slice(0, 300)); throw new Fallo('gemini', 'Gemini no ha aceptado el vídeo.', 502); }
  // Gemini tarda unos segundos en procesar el vídeo
  for (let i = 0; i < 60 && f.state === 'PROCESSING'; i++) {
    await new Promise(r => setTimeout(r, 2000));
    f = await (await fetch(G + '/v1beta/' + f.name, { headers: { 'x-goog-api-key': env.GEMINI_KEY } })).json();
  }
  if (f.state !== 'ACTIVE') { console.log('file state', f.state); return null; }
  return { uri: f.uri, mimeType: f.mimeType || type, name: f.name, kind, dur: parseFloat((f.videoMetadata || {}).videoDuration) || 0 };
}

export const ESQUEMA = {
  type: 'OBJECT',
  properties: {
    es_receta: { type: 'BOOLEAN', description: 'false si el vídeo no explica ninguna receta' },
    titulo: { type: 'STRING' },
    raciones: { type: 'STRING', description: 'p. ej. "4 personas"; vacío si no se dice' },
    tiempo: { type: 'STRING', description: 'tiempo total aproximado, p. ej. "45 min"; vacío si no se dice' },
    ingredientes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          cantidad: { type: 'STRING', description: 'número o fracción, p. ej. "200", "1/2"; vacío si no se dice' },
          unidad: { type: 'STRING', description: 'g, ml, cucharada, taza, unidad…; vacío si no aplica' },
          nombre: { type: 'STRING' },
          nota: { type: 'STRING', description: 'p. ej. "picada", "a temperatura ambiente"; vacío si nada' },
        },
        required: ['nombre'],
        propertyOrdering: ['cantidad', 'unidad', 'nombre', 'nota'],
      },
    },
    pasos: { type: 'ARRAY', items: { type: 'STRING' } },
    notas: { type: 'STRING', description: 'trucos, conservación o dudas (p. ej. cantidades que no se ven claras)' },
  },
  required: ['es_receta', 'titulo', 'ingredientes', 'pasos'],
  propertyOrdering: ['es_receta', 'titulo', 'raciones', 'tiempo', 'ingredientes', 'pasos', 'notas'],
};

export function prompt(caption) {
  return [
    'Eres un ayudante de cocina. Te paso un vídeo de una receta' + (caption ? ' y el texto que el autor escribió debajo del post' : '') + '.',
    'Escribe la receta completa en ESPAÑOL DE ESPAÑA para poder cocinarla sin ver el vídeo.',
    '- MUY IMPORTANTE: aunque el vídeo o la descripción estén en inglés, italiano, portugués u otro idioma, TODO lo que escribas (título, ingredientes, unidades, pasos y notas) tiene que estar traducido al español. Usa los nombres de ingredientes que se usan en España (p. ej. "nata para montar", "maicena", "levadura química").',
    '- Junta TODO: lo que se dice en voz alta, lo que aparece escrito en pantalla y la descripción del post.',
    '- Pon cada ingrediente con su cantidad y unidad. Si una cantidad no se dice ni se ve, deja "cantidad" vacía; no la inventes.',
    '- Pasos cortos, en orden, con temperaturas y tiempos cuando se digan.',
    '- Pasa medidas americanas (cups, oz, lb, tbsp, tsp, °F) a gramos, ml, cucharadas y °C, dejando la original entre paréntesis.',
    '- Si no es una receta, pon es_receta=false y lo demás vacío.',
    caption ? '\nDescripción del post:\n"""\n' + caption.slice(0, 6000) + '\n"""' : '',
  ].join('\n');
}

async function pedirReceta(env, media, caption) {
  const parts = [...media, { text: prompt(caption) }];
  const body = {
    contents: [{ role: 'user', parts }],
    systemInstruction: { parts: [{ text: 'Respondes siempre en español de España, traduciendo cualquier otro idioma.' }] },
    generationConfig: { responseMimeType: 'application/json', responseSchema: ESQUEMA, temperature: 0.2 },
  };
  let r, j;
  for (let i = 0; i < 2; i++) {
    r = await fetch(G + '/v1beta/models/' + env.GEMINI_MODEL + ':generateContent', {
      method: 'POST', headers: { 'x-goog-api-key': env.GEMINI_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    j = await r.json().catch(() => ({}));
    if (r.status !== 503 && r.status !== 500) break;
    await new Promise(res => setTimeout(res, 3000));
  }
  if (r.status === 429) throw new Fallo('gemini-cupo', 'Se ha gastado el cupo gratis de Gemini de hoy. Prueba mañana.', 503);
  if (!r.ok) {
    const det = r.status + ' ' + String((j.error && (j.error.status + ': ' + j.error.message)) || '').slice(0, 300);
    console.log('gemini', det);
    throw new Fallo('gemini', 'Gemini no ha podido leer el vídeo.', 502, det);
  }
  const txt = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text || '').join('') || '';
  let rec;
  try { rec = JSON.parse(txt); } catch (e) { throw new Fallo('gemini', 'Gemini ha devuelto algo raro. Inténtalo otra vez.', 502); }
  if (!rec.es_receta) throw new Fallo('no-receta', 'En ese vídeo no he encontrado ninguna receta.');
  const limpia = limpiar(rec);
  // Segunda verificación: otra pasada, por separado, que mira cada cantidad en la voz,
  // en el texto de pantalla y en la descripción. Si no coinciden, el ingrediente sale con duda.
  try {
    const rev = await llamarGemini(env, [...media, { text: promptVerificar(caption, limpia) }], ESQUEMA_VERIF);
    return cruzar(limpia, rev);
  } catch (e) {
    console.log('verificar', e && e.message || e);
    limpia.notas = [limpia.notas, 'No se ha podido hacer la segunda comprobación de cantidades: revísalas con el vídeo.'].filter(Boolean).join('\n');
    limpia.verificada = false;
    limpia.errorVerificacion = String(e && e.message || e).slice(0, 400);
    return limpia;
  }
}

async function llamarGemini(env, parts, schema) {
  const body = {
    contents: [{ role: 'user', parts }],
    systemInstruction: { parts: [{ text: 'Respondes siempre en español de España.' }] },
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 },
  };
  let r, j;
  for (let i = 0; i < 4; i++) {
    r = await fetch(G + '/v1beta/models/' + env.GEMINI_MODEL + ':generateContent', {
      method: 'POST', headers: { 'x-goog-api-key': env.GEMINI_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    j = await r.json().catch(() => ({}));
    if (r.status !== 503 && r.status !== 500 && r.status !== 429) break;
    if (i < 3) await new Promise(res => setTimeout(res, [3000, 6000, 10000][i])); // Gemini saturado: esperar un poco más cada vez
  }
  if (!r.ok) throw new Error('gemini ' + r.status + ' ' + String((j.error && (j.error.status + ': ' + j.error.message)) || '').slice(0, 300));
  const txt = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text || '').join('') || '';
  return JSON.parse(txt);
}

// ---------- segunda verificación ----------
export const ESQUEMA_VERIF = {
  type: 'OBJECT',
  properties: {
    ingredientes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          n: { type: 'INTEGER', description: 'número del ingrediente en la lista que te paso (empieza en 1)' },
          voz: { type: 'STRING', description: 'cantidad y unidad que se DICE en voz alta, p. ej. "200 g"; vacío si no se dice' },
          pantalla: { type: 'STRING', description: 'cantidad y unidad que se VE ESCRITA en el vídeo; vacío si no aparece' },
          descripcion: { type: 'STRING', description: 'cantidad y unidad que pone la descripción del post; vacío si no viene' },
        },
        required: ['n', 'voz', 'pantalla', 'descripcion'],
        propertyOrdering: ['n', 'voz', 'pantalla', 'descripcion'],
      },
    },
    faltan: { type: 'ARRAY', items: { type: 'STRING' }, description: 'ingredientes que salen en el vídeo o la descripción y NO están en la lista' },
  },
  required: ['ingredientes'],
  propertyOrdering: ['ingredientes', 'faltan'],
};

export function promptVerificar(caption, rec) {
  const lista = rec.ingredientes.map((i, k) => (k + 1) + '. ' + i.nombre + (i.cantidad ? ' — ' + i.cantidad + ' ' + i.unidad : ' — (sin cantidad)')).join('\n');
  return [
    'Eres un revisor. Otra persona ha sacado de este vídeo' + (caption ? ' y de su descripción' : '') + ' esta lista de ingredientes:',
    lista,
    '',
    'Comprueba CADA ingrediente por separado en tres fuentes, sin fiarte de la lista:',
    '- voz: lo que se dice en voz alta.',
    '- pantalla: lo que aparece escrito sobre el vídeo (rótulos, subtítulos, carteles, envases con la cantidad).',
    '- descripcion: el texto del post' + (caption ? '' : ' (aquí no hay, déjalo vacío)') + '.',
    'Copia la cantidad tal cual la encuentres en cada fuente (traducida al español, sin convertir unidades). Si en una fuente no está, deja ese campo vacío. NO inventes ni deduzcas cantidades.',
    'Si ves ingredientes que faltan en la lista, ponlos en "faltan".',
    caption ? '\nDescripción del post:\n"""\n' + caption.slice(0, 6000) + '\n"""' : '',
  ].join('\n');
}

// "1/2" → 0.5, "1,5" → 1.5, "1 1/2" → 1.5, "medio" → 0.5, "200 g" → 200
export function numero(s) {
  s = String(s || '').toLowerCase().replace(',', '.').trim();
  if (!s) return null;
  const pal = { medio: 0.5, media: 0.5, un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, cuarto: 0.25 };
  const vul = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
  // «una taza y media», «2 cucharadas y media», «dos y cuarto»
  let m = s.match(/(\d+|una?|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b[^\d\/]*?\by\s+(medio|media|cuarto)\b/);
  if (m && !/\d\s*\/\s*\d/.test(s)) return (/\d/.test(m[1]) ? +m[1] : pal[m[1]]) + (m[2] === 'cuarto' ? 0.25 : 0.5);
  m = s.match(/(\d+)\s+(?:y\s+)?(\d+)\/(\d+)/);
  if (m) return +m[1] + m[2] / m[3];
  m = s.match(/(\d+)\s+y\s+(medio|media|cuarto)\b/);
  if (m) return +m[1] + (m[2] === 'cuarto' ? 0.25 : 0.5);
  m = s.match(/(\d+)\s+(\d+)\/(\d+)/);
  if (m) return +m[1] + m[2] / m[3];
  m = s.match(/(\d+)\s*(?:y\s*)?([½¼¾⅓⅔])/);
  if (m) return +m[1] + vul[m[2]];
  m = s.match(/(\d+)\/(\d+)/);
  if (m) return m[1] / m[2];
  m = s.match(/[½¼¾⅓⅔]/);
  if (m) return vul[m[0]];
  m = s.match(/\d+(\.\d+)?/);
  if (m) return +m[0];
  m = s.match(/\b(medio|media|una?|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|cuarto)\b/);
  return m ? pal[m[1]] : null;
}

// unidad básica para comparar: "gramos" → g, "cucharadas" → cda…
export function unidadDe(s) {
  s = String(s || '').toLowerCase();
  if (/\b(kg|kilo)/.test(s)) return 'kg';
  if (/\b(mg)\b/.test(s)) return 'mg';
  if (/\b(g|gr|grs|gramos?)\b/.test(s)) return 'g';
  if (/\b(ml|mililitros?)\b/.test(s)) return 'ml';
  if (/\b(cl)\b/.test(s)) return 'cl';
  if (/\b(l|litros?)\b/.test(s)) return 'l';
  if (/cucharadita|\bcdta|\btsp/.test(s)) return 'cdta';
  if (/cuchara|\bcda|\btbsp/.test(s)) return 'cda';
  if (/taza|\bcups?\b/.test(s)) return 'taza';
  if (/\b(oz|onzas?)\b/.test(s)) return 'oz';
  return '';
}

function igual(a, b) {
  const na = numero(a), nb = numero(b);
  if (na == null || nb == null) return na === nb && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  const ua = unidadDe(a), ub = unidadDe(b);
  // unidades distintas (taza / ml, cucharada / g) no se pueden comparar: no es una duda
  if (ua && ub && ua !== ub) return true;
  return Math.abs(na - nb) <= Math.max(na, nb) * 0.05;
}

// Junta la receta con lo que ha encontrado el revisor y marca las dudas.
export function cruzar(rec, rev) {
  const porN = new Map(((rev && rev.ingredientes) || []).map(x => [+x.n, x]));
  let dudas = 0;
  rec.ingredientes = rec.ingredientes.map((ing, k) => {
    const v = porN.get(k + 1);
    if (!v) return ing;
    const fuentes = {};
    for (const f of ['voz', 'pantalla', 'descripcion']) { const x = String(v[f] || '').trim(); if (x && numero(x) != null) fuentes[f] = x; }
    const vals = Object.values(fuentes);
    const nuestra = [ing.cantidad, ing.unidad].filter(Boolean).join(' ');
    let motivo = '';
    if (vals.length > 1 && vals.some(x => !igual(x, vals[0]))) {
      motivo = 'no coinciden: ' + Object.entries(fuentes).map(([f, x]) => ({ voz: 'se dice', pantalla: 'en pantalla', descripcion: 'en la descripción' })[f] + ' ' + x).join(', ');
    } else if (ing.cantidad && vals.length && !igual(nuestra, vals[0])) {
      motivo = 'la primera lectura puso ' + nuestra + ' pero la revisión encuentra ' + vals[0];
    } else if (ing.cantidad && !vals.length) {
      motivo = 'la revisión no encuentra esta cantidad en el vídeo ni en la descripción';
    } else if (!ing.cantidad && vals.length) {
      // la primera pasada no la vio y la revisión sí, en una sola fuente o en varias que coinciden
      // se copia tal cual (ya lleva la unidad): «una pizca», «200 g»
      ing.cantidad = vals[0];
      ing.unidad = '';
      if (vals.length === 1) motivo = 'solo aparece ' + ({ voz: 'dicha en voz alta', pantalla: 'escrita en pantalla', descripcion: 'en la descripción' })[Object.keys(fuentes)[0]];
    }
    const out = { ...ing, fuentes: Object.keys(fuentes) };
    if (motivo) { out.duda = motivo; dudas++; }
    return out;
  });
  const faltan = ((rev && rev.faltan) || []).map(x => String(x).trim()).filter(Boolean);
  if (faltan.length) rec.notas = [rec.notas, 'La revisión cree que también se usa: ' + faltan.join(', ') + '. Compruébalo en el vídeo.'].filter(Boolean).join('\n');
  rec.verificada = true;
  rec.dudas = dudas;
  return rec;
}

export function limpiar(r) {
  const s = v => String(v == null ? '' : v).trim();
  return {
    titulo: s(r.titulo) || 'Receta sin título',
    raciones: s(r.raciones),
    tiempo: s(r.tiempo),
    ingredientes: (r.ingredientes || []).map(i => ({ cantidad: s(i.cantidad), unidad: s(i.unidad), nombre: s(i.nombre), nota: s(i.nota) })).filter(i => i.nombre),
    pasos: (r.pasos || []).map(s).filter(Boolean),
    notas: s(r.notas),
  };
}
