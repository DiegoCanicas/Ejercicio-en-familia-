// Guarda la app en el móvil para que abra sin cobertura.
const V = 'entreno-v83';
// Las imágenes van en su propia caja y se conservan entre versiones: así, al actualizar, no se vuelven a bajar cientos de archivos
// justo al abrir la app. Si se cambia una imagen sin cambiarle el nombre, hay que subir este número.
const VI = 'nerve-img-1';
const SHELL = ['./', 'index.html', 'firebase.js', 'firebase-config.js', 'manifest.webmanifest',
  'favicon.png', 'badge.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
  'img/perfiles/atleta.webp', 'img/perfiles/bailarina.webp', 'img/perfiles/fontanero.webp', 'img/perfiles/esqueleto.webp'];
const IMGS = ["img/press-de-banca-con-mancuernas-1.png", "img/press-de-banca-con-mancuernas-2.png", "img/zancadas-caminando-1.png", "img/zancadas-caminando-2.png", "img/press-declinado-en-maquina-1.png", "img/press-declinado-en-maquina-2.png", "img/aperturas-declinadas-con-mancuernas-1.png", "img/aperturas-declinadas-con-mancuernas-2.png", "img/dominadas-al-esternon-gironda-1.png", "img/dominadas-al-esternon-gironda-2.png", "img/curl-arrastrado-drag-curl-1.png", "img/curl-arrastrado-drag-curl-2.png", "img/curl-en-polea-alta-doble-biceps-1.png", "img/curl-en-polea-alta-doble-biceps-2.png", "img/press-jm-con-barra-1.png", "img/press-jm-con-barra-2.png", "img/curl-invertido-con-mancuernas-1.png", "img/curl-invertido-con-mancuernas-2.png", "img/press-militar-sentado-con-barra-1.png", "img/press-militar-sentado-con-barra-2.png", "img/elevacion-de-talones-con-barra-1.png", "img/elevacion-de-talones-con-barra-2.png", "img/sentadilla-sissy-con-peso-1.png", "img/sentadilla-sissy-con-peso-2.png", "img/sentadilla-sumo-con-barra-1.png", "img/sentadilla-sumo-con-barra-2.png", "img/extension-de-triceps-con-barra-1.png", "img/extension-de-triceps-con-barra-2.png", "img/extension-de-triceps-en-polea-con-cuerda-1.png", "img/extension-de-triceps-en-polea-con-cuerda-2.png", "img/extension-de-triceps-en-polea-a-una-mano-1.png", "img/extension-de-triceps-en-polea-a-una-mano-2.png", "img/extension-de-triceps-a-una-mano-con-mancuerna-1.png", "img/extension-de-triceps-a-una-mano-con-mancuerna-2.png", "img/elevaciones-frontales-con-barra-1.png", "img/elevaciones-frontales-con-barra-2.png", "img/pajaros-en-polea-1.png", "img/pajaros-en-polea-2.png", "img/sentadilla-al-cajon-con-barra-1.png", "img/sentadilla-al-cajon-con-barra-2.png", "img/press-de-banca-en-maquina-hammer-1.png", "img/press-de-banca-en-maquina-hammer-2.png"]
  // fotos de ejercicios: [id, cuántas]
  .concat(...[["abdominal-navaja-jackknife",2],["abdominales-completos-sit-up",2],["abdominales-en-v-v-up",2],["abduccion-de-cadera-en-maquina",2],["aduccion-de-cadera-en-maquina",2],["almeja-clamshell",2],["angeles-en-la-pared",2],["aperturas-con-mancuernas",2],["aperturas-de-banda-pull-apart",2],["aperturas-en-maquina-contractor",2],["aperturas-inclinadas-con-mancuernas",2],["arrancada-con-kettlebell",2],["arrancada-snatch",3],["bicho-muerto-dead-bug",2],["buenos-dias-con-barra",2],["cadera-9090",1],["cargada-colgante-hang-clean",2],["cargada-con-kettlebell",2],["cargada-de-potencia-power-clean",3],["cobra",1],["colgarse-de-la-barra",1],["cruce-de-poleas",2],["cruce-de-poleas-desde-abajo",2],["crunch-abdominal",2],["crunch-bicicleta",2],["crunch-declinado",2],["crunch-en-maquina",2],["crunch-en-polea",2],["crunch-inverso",2],["crunch-oblicuo",2],["crunch-tocando-las-puntas",2],["curl-a-una-mano-en-polea",2],["curl-arana-con-barra",2],["curl-con-cuerda-en-polea",2],["curl-concentrado",2],["curl-de-biceps-con-barra",2],["curl-de-biceps-con-barra-z",2],["curl-de-biceps-con-mancuernas",2],["curl-de-biceps-en-maquina",2],["curl-de-biceps-en-trx",2],["curl-de-muneca-sentado-palmas-arriba",2],["curl-en-banco-scott",2],["curl-en-banco-scott-con-mancuerna",2],["curl-en-banco-scott-en-maquina",2],["curl-en-polea",2],["curl-femoral-de-pie",2],["curl-femoral-sentado",2],["curl-femoral-tumbado",2],["curl-inclinado-sentado-con-mancuernas",2],["curl-invertido-con-barra",2],["curl-martillo",2],["curl-martillo-cruzado",2],["curl-martillo-en-polea",2],["curl-nordico",2],["curl-zottman",2],["dominadas",2],["dominadas-agarre-ancho",2],["dominadas-asistidas",2],["dominadas-escapulares",2],["dominadas-negativas",2],["dominadas-supinas",2],["dragon-flag",2],["elevacion-de-piernas-colgado",2],["elevacion-de-piernas-tumbado",2],["elevacion-de-rodillas-colgado",2],["elevacion-de-rodillas-en-paralelas",2],["elevacion-de-talon-a-una-pierna-con-mancuerna",2],["elevacion-de-talones-con-mancuernas",2],["elevacion-de-talones-de-pie",2],["elevacion-de-talones-de-pie-en-maquina",2],["elevacion-de-talones-en-multipower",2],["elevacion-de-talones-sentado",2],["elevacion-frontal-con-disco",2],["elevaciones-frontales",2],["elevaciones-frontales-en-polea",2],["elevaciones-laterales-con-banda",2],["elevaciones-laterales-con-mancuernas",2],["elevaciones-laterales-de-pierna",2],["elevaciones-laterales-en-maquina",2],["elevaciones-laterales-en-polea",2],["encogimientos-con-barra",2],["encogimientos-de-hombros-trapecio",2],["encogimientos-en-multipower",2],["encogimientos-en-polea",2],["escaladores",2],["estiramiento-de-cuadriceps-de-pie",1],["estiramiento-de-gemelos-en-pared",1],["estiramiento-de-pecho-en-marco-de-puerta",1],["estiramiento-de-psoas-zancada-baja",1],["estiramiento-de-triceps-por-encima-de-la-cabeza",1],["extension-de-cuadriceps-en-maquina",2],["extension-de-gemelos-en-maquina",2],["extension-de-triceps-en-maquina",2],["extension-de-triceps-en-polea",2],["extension-de-triceps-en-polea-con-barra",2],["extension-de-triceps-en-polea-cuerpo-inclinado",2],["extension-de-triceps-en-trx",2],["extension-de-triceps-por-encima-de-la-cabeza",2],["face-pull",2],["flexiones",2],["flexiones-agarre-estrecho",2],["flexiones-con-palmada",2],["flexiones-con-rodillas-apoyadas",2],["flexiones-declinadas-pies-elevados",2],["flexiones-diamante",2],["flexiones-en-pino",2],["flexiones-inclinadas-manos-elevadas",2],["flexiones-pike",2],["fondos-de-pecho-asistidos",2],["fondos-de-triceps",2],["fondos-de-triceps-asistidos",2],["fondos-en-banco",2],["fondos-en-maquina-sentado",2],["fondos-en-paralelas",2],["gato-camello",2],["gemelos-en-prensa",2],["giros-rusos",2],["glute-ham-raise",2],["hex-press-con-mancuernas",2],["hip-thrust-con-barra",2],["hip-thrust-en-maquina",2],["hip-thrust-en-multipower",2],["hip-thrust-sin-peso",2],["hiperextension-inversa",2],["hiperextensiones",2],["hollow-rock-balanceo",2],["hombros",2],["inclinaciones-laterales-con-mancuerna",1],["isquios",1],["jalon-al-pecho-agarre-estrecho",2],["jalon-al-pecho-agarre-supino",2],["jalon-al-pecho-con-banda",2],["jalon-al-pecho-en-polea",2],["l-sit-mantener",1],["landmine-180-giros",2],["lanzamientos-de-balon-al-suelo-ball-slams",2],["lenador-en-polea-arriba-a-abajo",2],["mariposa-sentado",1],["muscle-up",3],["pajaro-perro",2],["pajaros-deltoides-posterior",2],["pajaros-en-maquina-contractor-inverso",2],["paseo-del-granjero",2],["pasos-laterales-con-banda",2],["patada-de-gluteo-en-el-suelo",2],["patada-de-gluteo-en-maquina",2],["patada-de-gluteo-en-polea",2],["patada-de-triceps-con-mancuerna",2],["patada-de-triceps-en-polea",2],["patada-lateral-a-cuatro-patas-fire-hydrant",2],["patada-trasera-en-maquina",2],["patadas-alternas-flutter-kicks",2],["pec-deck-mariposa",2],["perro-boca-abajo",1],["peso-muerto",2],["peso-muerto-a-una-pierna",2],["peso-muerto-con-banda",2],["peso-muerto-con-barra-hexagonal",2],["peso-muerto-con-mancuernas",2],["peso-muerto-rumano",2],["peso-muerto-rumano-con-mancuernas",2],["peso-muerto-sumo",2],["pies-a-la-barra-toes-to-bar",2],["pino-mantener",1],["plancha",1],["plancha-invertida",1],["plancha-lateral",1],["postura-de-la-paloma",1],["postura-del-nino",1],["prensa-a-una-pierna",2],["prensa-de-piernas",2],["prensa-horizontal",2],["press-arnold",2],["press-banca",2],["press-con-mancuernas-juntas-squeeze-press",2],["press-de-banca-agarre-ancho",2],["press-de-banca-agarre-estrecho",2],["press-de-banca-en-multipower",2],["press-de-hombro-con-kettlebell",2],["press-de-hombros-con-mancuernas",2],["press-de-hombros-en-maquina",2],["press-de-hombros-sentado-con-mancuernas",2],["press-de-pecho-con-banda",2],["press-de-pecho-en-maquina",2],["press-declinado-con-barra",2],["press-declinado-con-mancuernas",2],["press-en-el-suelo-con-barra",2],["press-en-el-suelo-con-mancuernas",2],["press-frances",2],["press-frances-con-mancuernas",2],["press-inclinado-con-barra",2],["press-inclinado-con-mancuernas",2],["press-inclinado-en-maquina",2],["press-inclinado-en-multipower",2],["press-landmine-a-una-mano",2],["press-militar",2],["press-militar-en-multipower",2],["press-pallof-en-polea",2],["puente-de-gluteo-a-una-pierna",2],["puente-de-gluteo-parcial-con-barra",2],["puente-gluteo",2],["pull-through-en-polea",2],["pullover-con-mancuerna",2],["pullover-en-maquina",2],["pullover-en-polea-alta",2],["push-press",2],["rack-pull-peso-muerto-parcial",2],["remo",2],["remo-al-menton",2],["remo-al-menton-con-mancuernas",2],["remo-al-menton-en-polea",2],["remo-alto-isolateral-en-maquina",2],["remo-con-barra",2],["remo-con-pecho-apoyado-en-banco-inclinado",2],["remo-en-maquina",2],["remo-en-polea-a-una-mano",2],["remo-en-polea-baja-sentado",2],["remo-en-t",2],["remo-en-trx",2],["remo-invertido",2],["remo-meadows",2],["remo-pendlay",2],["remo-renegado-con-mancuernas",2],["rodillas-arriba-skipping",2],["rodillo-de-muneca",2],["rotacion-de-cadera-tumbado",1],["rotaciones-toracicas-en-el-suelo",2],["rueda-abdominal",2],["salto-al-cajon",2],["saltos-de-rana",2],["sentadilla",2],["sentadilla-bulgara",2],["sentadilla-completa-con-barra",2],["sentadilla-con-banda",2],["sentadilla-con-barra-por-encima-de-la-cabeza",2],["sentadilla-con-cinturon-en-maquina",2],["sentadilla-con-mancuernas",2],["sentadilla-con-salto",2],["sentadilla-en-maquina",2],["sentadilla-en-multipower",2],["sentadilla-en-trx",2],["sentadilla-frontal",2],["sentadilla-goblet",2],["sentadilla-goblet-con-kettlebell",2],["sentadilla-hack",2],["sentadilla-hack-en-maquina",2],["sentadilla-isometrica-en-pared",1],["sentadilla-lateral",2],["sentadilla-pendulo-en-maquina",2],["sentadilla-pistol",2],["sentadilla-sin-peso",2],["sentadilla-sumo",2],["sentadilla-sumo-con-kettlebell",2],["sentadilla-sumo-con-mancuerna",2],["sentadilla-zercher",2],["subidas-al-cajon-con-mancuernas",2],["subidas-al-cajon-step-up",2],["superman",2],["swing-con-kettlebell",2],["thruster-con-barra",2],["tijeras-abdominales",2],["tobillo-pared",2],["toques-de-hombro-en-plancha",2],["toques-de-talon",2],["zancada-lateral",2],["zancadas",2],["zancadas-con-barra",2],["zancadas-con-salto",2],["zancadas-inversas",2],["zancadas-inversas-con-barra",2],["zancadas-inversas-sin-peso",2],["zancadas-sin-peso",2]].map(([id, n]) => Array.from({ length: n }, (_, i) => `img/ej/${id}-${i + 1}.webp`)));
async function imagenes() {
  const c = await caches.open(VI), hay = new Set((await c.keys()).map(r => r.url));
  const faltan = IMGS.filter(f => !hay.has(new URL(f, self.location.href).href));
  for (let i = 0; i < faltan.length; i += 6) await Promise.all(faltan.slice(i, i + 6).map(async f => {
    const r = await caches.match(f) || await fetch(f); // lo que guardó la versión anterior se aprovecha
    if (r.ok) await c.put(f, r);
  }).map(p => p.catch(() => {})));
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(async c => {
    await c.addAll(SHELL);
    await imagenes().catch(() => {});
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== VI && k !== 'nerve-videos').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!same && !font) return; // Firebase va por su cuenta
  // HTML y config: primero red (para recibir novedades), si no hay cobertura, copia guardada
  if (same && (r.mode === 'navigate' || /\/(index\.html|firebase-config\.js)?$/.test(u.pathname))) {
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
    return;
  }
  // Lo demás: copia guardada primero
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
    if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
    return res;
  })));
});

// Descanso en la pantalla de bloqueo: la app avisa de cuándo acaba el descanso y aquí se
// mantiene una notificación con el tiempo que queda, aunque el móvil esté bloqueado.
const RTAG = 'descanso';
let restGen = 0;
const clk = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const pause = ms => new Promise(r => setTimeout(r, ms));
const closeRest = () => self.registration.getNotifications().then(ns => ns.forEach(n => n.tag === RTAG && n.close()));
const closeFin = () => self.registration.getNotifications().then(ns => ns.forEach(n => n.tag.startsWith('descanso-fin') && n.close()));
async function restLoop(m, gen) {
  const base = { tag: RTAG, icon: 'icon-192.png', badge: 'badge.png', silent: false, renotify: false, // no silenciosa: Android esconde las silenciosas en la pantalla de bloqueo; renotify false = solo avisa al aparecer
    data: { url: './' } };
  const who = m.who ? ' · ' + m.who : '';
  const limit = Date.now() + 4.5 * 60 * 1000; // el navegador no deja al ayudante trabajar más de unos minutos seguidos
  while (gen === restGen && Date.now() < limit) {
    const now = Date.now();
    if (m.end) {
      const left = (m.end - now) / 1000;
      if (left <= 0) break;
      await self.registration.showNotification('Descanso', {
        ...base, body: 'Quedan ' + clk(Math.ceil(left)) + ' de ' + clk(m.target) + who, timestamp: m.end });
    } else {
      await self.registration.showNotification('Descanso', {
        ...base, body: 'Cronómetro ' + clk((now - m.start) / 1000) + who, timestamp: m.start });
    }
    await pause(1000 - (Date.now() % 1000) + 20);
  }
  if (gen !== restGen) return;
  if (m.end && Date.now() >= m.end - 300) {
    const ws = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    await closeRest();
    if (ws.some(w => w.visibilityState === 'visible' && w.focused)) return; // la app ya está delante: ella misma pita
    // aviso NUEVO (otra etiqueta): Android no suena ni vibra al actualizar una notificación que ya estaba
    return self.registration.showNotification('¡Descanso terminado!', {
      tag: 'descanso-fin-' + Date.now(), icon: 'icon-192.png', badge: 'badge.png', silent: false, requireInteraction: true,
      vibrate: [400, 150, 400, 150, 400], body: 'A por la siguiente serie' + who, data: { url: './' } });
  }
}
self.addEventListener('message', e => {
  const m = e.data || {};
  if (m.type !== 'rest') return;
  const gen = ++restGen;
  if (m.on) e.waitUntil(closeFin().then(() => restLoop(m, gen)));
  else e.waitUntil(closeRest());
});
// Tareas nuevas de casa: el aviso llega del servidor (servidor-avisos/) aunque la app esté cerrada
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(m.title || 'Tareas nuevas', { // siempre se enseña algo: si no, el iPhone quita el permiso
    body: m.body || '', tag: m.tag || 'tareas', icon: 'icon-192.png', badge: 'badge.png', data: { url: './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => 'focus' in x);
    return w ? w.focus() : self.clients.openWindow((e.notification.data && e.notification.data.url) || './');
  }));
});
