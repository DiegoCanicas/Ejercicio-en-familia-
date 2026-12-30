// Apartado «Vídeos» de Nerve: de un vídeo de entrenamiento a su lista de ejercicios, cada uno con
// el momento en que empieza y acaba, y una copia del vídeo para poder ver solo ese trozo.
//
// El vídeo no se corta: se guarda una copia entera en Workers KV (plan gratuito: 1 GB en total,
// 25 MB por valor, por eso va en pedazos) y la app reproduce el trozo de cada ejercicio.

const PEDAZO = 20 * 1024 * 1024;
const MAX_COPIA = 60 * 1024 * 1024; // un vídeo más grande se comería demasiado sitio

export const ESQUEMA_EJ = {
  type: 'OBJECT',
  properties: {
    es_entreno: { type: 'BOOLEAN', description: 'false si en el vídeo no se enseña ningún ejercicio físico' },
    titulo: { type: 'STRING', description: 'nombre corto para la rutina, p. ej. "Pierna y glúteo en casa"' },
    ejercicios: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          nombre: { type: 'STRING', description: 'nombre del ejercicio en español de España' },
          catalogo: { type: 'STRING', description: 'el nombre EXACTO de la lista de ejercicios de la app que es el mismo ejercicio; vacío si no hay ninguno igual' },
          tipo: { type: 'STRING', enum: ['fuerza', 'movilidad', 'cardio'] },
          inicio: { type: 'STRING', description: 'MM:SS.d (con décimas) en que empieza a hacerse, p. ej. 00:04.1' },
          fin: { type: 'STRING', description: 'MM:SS.d (con décimas) en que deja de hacerse, p. ej. 00:05.3' },
          series: { type: 'STRING', description: 'p. ej. "3"; vacío si no se dice' },
          reps: { type: 'STRING', description: 'repeticiones o duración por serie, p. ej. "12", "8-10", "30 s", "10 por lado"; vacío si no se dice' },
          nota: { type: 'STRING', description: 'consejo de técnica o material que se diga, en una frase corta; vacío si nada' },
        },
        required: ['nombre', 'catalogo', 'tipo', 'inicio', 'fin', 'series', 'reps', 'nota'],
        propertyOrdering: ['inicio', 'fin', 'nombre', 'catalogo', 'tipo', 'series', 'reps', 'nota'],
      },
    },
    notas: { type: 'STRING', description: 'indicaciones generales: descansos, rondas, calentamiento; vacío si nada' },
  },
  required: ['es_entreno', 'titulo', 'ejercicios'],
  propertyOrdering: ['es_entreno', 'titulo', 'ejercicios', 'notas'],
};

export function promptEj(caption, catalogo) {
  return [
    'Eres entrenador personal. Te paso un vídeo de entrenamiento' + (caption ? ' y el texto que el autor escribió debajo del post' : '') + '.',
    'Saca la lista de ejercicios que se hacen, en el orden en que aparecen, todo escrito en ESPAÑOL DE ESPAÑA aunque el vídeo esté en otro idioma.',
    '- Mira la imagen, los rótulos, la voz y la descripción del post.',
    '- Una entrada por ejercicio. Si el mismo ejercicio sale varias veces (un avance al principio, otra serie, otro plano), ponlo una sola vez con el trozo donde mejor se ve hacerlo.',
    '- inicio y fin: el trozo del vídeo donde se VE hacer ese ejercicio, no donde solo se habla de él. Fíjate en los cambios de plano y de rótulo: el trozo no debe pisar el ejercicio anterior ni el siguiente. Da los tiempos con décimas de segundo: en vídeos rápidos cada ejercicio dura poco más de un segundo.',
    '- Si la descripción nombra un ejercicio que no se ve en el vídeo, inclúyelo con inicio y fin vacíos.',
    '- series y reps: solo si se dicen, se ven escritas o vienen en la descripción. No las inventes. Si se dan para todos los ejercicios a la vez, ponlas en cada uno.',
    '- Si no se enseña ningún ejercicio, pon es_entreno=false y la lista vacía.',
    catalogo.length ? '- catalogo: busca el ejercicio en esta lista de la app y copia el nombre tal cual, solo si es el MISMO movimiento, en la misma postura y con el mismo material. Un nombre parecido no basta: un giro de tronco de pie no es "Rotación de tronco en máquina", ni un pullover de pie con disco es "Pullover con mancuerna". Es mucho peor poner uno equivocado que dejarlo vacío: si dudas, déjalo vacío.\n\nLista de la app:\n' + catalogo.join(' | ') : '- catalogo: déjalo vacío.',
    caption ? '\nDescripción del post:\n"""\n' + caption.slice(0, 6000) + '\n"""' : '',
  ].join('\n');
}

// «01:15» → 75, «0:07.5» → 7.5; null si no es un tiempo
export function segundos(t) {
  const m = String(t == null ? '' : t).trim().match(/^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/);
  return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : null;
}

export function limpiarEj(r, dur, catalogo) {
  const s = v => String(v == null ? '' : v).trim();
  const nombres = new Set(catalogo);
  const lista = (r.ejercicios || []).map(e => {
    let a = segundos(e.inicio), b = segundos(e.fin);
    if (a == null || (dur && a >= dur)) a = b = null;
    else {
      if (b == null || b <= a) b = a + 3;
      if (dur) b = Math.min(b, dur);
    }
    const cat = s(e.catalogo);
    return {
      nombre: s(e.nombre), catalogo: nombres.has(cat) ? cat : '', tipo: { movilidad: 'M', cardio: 'C' }[e.tipo] || 'F',
      ini: a, fin: b, series: s(e.series), reps: s(e.reps), nota: s(e.nota),
    };
  }).filter(e => e.nombre);
  // en el orden del vídeo; los que no se ven, al final
  lista.sort((x, y) => (x.ini == null ? 1e9 : x.ini) - (y.ini == null ? 1e9 : y.ini));
  return { titulo: s(r.titulo) || 'Entreno sin título', ejercicios: lista, notas: s(r.notas) };
}

// ---------- copia del vídeo ----------
export async function guardarCopia(kv, buf, type) {
  if (!kv || !buf || buf.byteLength > MAX_COPIA) return '';
  const id = crypto.randomUUID(), n = Math.ceil(buf.byteLength / PEDAZO);
  try {
    for (let i = 0; i < n; i++) await kv.put(id + '/' + i, buf.slice(i * PEDAZO, (i + 1) * PEDAZO));
    await kv.put(id, JSON.stringify({ n, type, len: buf.byteLength }));
    return id;
  } catch (e) { // sin sitio o sin cupo: la lista sale igual, con el enlace al original
    console.log('copia', e && e.message || e);
    for (let i = 0; i < n; i++) await kv.delete(id + '/' + i).catch(() => {});
    return '';
  }
}

export async function leerCopia(kv, id) {
  const m = kv && await kv.get(id, 'json');
  if (!m) return null;
  const { readable, writable } = new FixedLengthStream(m.len);
  const listo = (async () => {
    for (let i = 0; i < m.n; i++) {
      const st = await kv.get(id + '/' + i, 'stream');
      if (!st) throw new Error('falta un pedazo');
      await st.pipeTo(writable, { preventClose: true });
    }
    await writable.close();
  })().catch(e => writable.abort(e).catch(() => {}));
  return { body: readable, type: m.type, len: m.len, listo };
}

export async function borrarCopia(kv, id) {
  const m = kv && await kv.get(id, 'json');
  if (!m) return;
  await kv.delete(id);
  for (let i = 0; i < m.n; i++) await kv.delete(id + '/' + i);
}
