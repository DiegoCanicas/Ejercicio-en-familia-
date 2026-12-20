// Servidor de recetas de «Entreno en familia» (Cloudflare Worker, plan gratuito).
//
// La app le manda el enlace de un vídeo de cocina y él devuelve la receta escrita:
//   1. Comprueba que quien llama es la app (carnet anónimo de Firebase).
//   2. Instagram / Facebook: pide a Apify el vídeo y la descripción del post.
//      YouTube: Gemini lo ve directamente con el enlace.
//   3. Sube el vídeo a Gemini y le pide la receta (ingredientes, cantidades y pasos) en JSON.
//
// Secretos: GEMINI_KEY, APIFY_TOKEN. Variables: ver wrangler.toml.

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
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method !== 'POST') return out({ ok: true, info: 'Servidor de recetas de Entreno' });
    let b;
    try { b = JSON.parse(await req.text()); } catch (e) { return out({ error: 'json', msg: 'Petición no válida.' }, 400); }
    const uid = await checkUser(String(b.idToken || ''), env.FIREBASE_API_KEY);
    if (!uid) return out({ error: 'auth', msg: 'No se ha podido comprobar que eres de la app.' }, 401);
    const day = new Date().toISOString().slice(0, 10);
    const k = uid + day, n = used.get(k) || 0;
    if (n >= PER_DAY) return out({ error: 'limite', msg: 'Has llegado al máximo de recetas por hoy.' }, 429);
    used.set(k, n + 1);
    try {
      const r = await receta(String(b.url || '').trim(), env);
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
async function subirVideo(env, videoUrl, kind) {
  const v = await fetch(videoUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!v.ok) { console.log('video', v.status); return null; }
  const len = +v.headers.get('content-length') || 0;
  if (len > MAX_BYTES) return null;
  const buf = await v.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_BYTES) return null;
  const def = kind === 'audio' ? 'audio/mp4' : 'video/mp4';
  const mime = (v.headers.get('content-type') || def).split(';')[0];
  const type = /^(video|audio)\//.test(mime) ? mime : def;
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
  return { uri: f.uri, mimeType: f.mimeType || type, name: f.name, kind };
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
  return limpiar(rec);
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
