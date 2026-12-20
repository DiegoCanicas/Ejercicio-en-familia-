// Guarda la app en el móvil para que abra sin cobertura.
const V = 'prueba-v7';
const SHELL = ['./', 'index.html', 'firebase.js', 'firebase-config.js', 'manifest.webmanifest',
  'favicon.png', 'badge.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
const IMGS = [  "img/abduccion-de-cadera-en-maquina-1.png",  "img/abduccion-de-cadera-en-maquina-2.png",  "img/aduccion-de-cadera-en-maquina-1.png",  "img/aduccion-de-cadera-en-maquina-2.png",  "img/aperturas-con-mancuernas-1.png",  "img/aperturas-con-mancuernas-2.png",  "img/aperturas-inclinadas-con-mancuernas-1.png",  "img/aperturas-inclinadas-con-mancuernas-2.png",  "img/buenos-dias-con-barra-1.png",  "img/buenos-dias-con-barra-2.png",  "img/cruce-de-poleas-1.png",  "img/cruce-de-poleas-2.png",  "img/crunch-abdominal-1.png",  "img/crunch-abdominal-2.png",  "img/crunch-en-polea-1.png",  "img/crunch-en-polea-2.png",  "img/curl-concentrado-1.png",  "img/curl-concentrado-2.png",  "img/curl-de-biceps-con-barra-1.png",  "img/curl-de-biceps-con-barra-2.png",  "img/curl-de-biceps-con-mancuernas-1.png",  "img/curl-de-biceps-con-mancuernas-2.png",  "img/curl-en-banco-scott-1.png",  "img/curl-en-banco-scott-2.png",  "img/curl-en-polea-1.png",  "img/curl-en-polea-2.png",  "img/curl-femoral-sentado-1.png",  "img/curl-femoral-sentado-2.png",  "img/curl-femoral-tumbado-1.png",  "img/curl-femoral-tumbado-2.png",  "img/curl-martillo-1.png",  "img/curl-martillo-2.png",  "img/dominadas-1.png",  "img/dominadas-2.png",  "img/dominadas-supinas-1.png",  "img/dominadas-supinas-2.png",  "img/elevacion-de-piernas-tumbado-1.png",  "img/elevacion-de-piernas-tumbado-2.png",  "img/elevacion-de-talones-de-pie-1.png",  "img/elevacion-de-talones-de-pie-2.png",  "img/elevacion-de-talones-sentado-1.png",  "img/elevacion-de-talones-sentado-2.png",  "img/elevaciones-frontales-1.png",  "img/elevaciones-frontales-2.png",  "img/elevaciones-laterales-con-mancuernas-1.png",  "img/elevaciones-laterales-con-mancuernas-2.png",  "img/encogimientos-de-hombros-trapecio-1.png",  "img/encogimientos-de-hombros-trapecio-2.png",  "img/extension-de-cuadriceps-en-maquina-1.png",  "img/extension-de-cuadriceps-en-maquina-2.png",  "img/extension-de-triceps-en-polea-1.png",  "img/extension-de-triceps-en-polea-2.png",  "img/extension-de-triceps-por-encima-de-la-cabeza-1.png",  "img/extension-de-triceps-por-encima-de-la-cabeza-2.png",  "img/flexiones-1.png",  "img/flexiones-2.png",  "img/flexiones-declinadas-pies-elevados-1.png",  "img/flexiones-declinadas-pies-elevados-2.png",  "img/fondos-en-banco-1.png",  "img/fondos-en-banco-2.png",  "img/fondos-en-paralelas-1.png",  "img/fondos-en-paralelas-2.png",  "img/hiperextensiones-1.png",  "img/hiperextensiones-2.png",  "img/jalon-al-pecho-agarre-estrecho-1.png",  "img/jalon-al-pecho-agarre-estrecho-2.png",  "img/jalon-al-pecho-en-polea-1.png",  "img/jalon-al-pecho-en-polea-2.png",  "img/pajaros-deltoides-posterior-1.png",  "img/pajaros-deltoides-posterior-2.png",  "img/patada-de-gluteo-en-polea-1.png",  "img/patada-de-gluteo-en-polea-2.png",  "img/patada-de-triceps-con-mancuerna-1.png",  "img/patada-de-triceps-con-mancuerna-2.png",  "img/peso-muerto-1.png",  "img/peso-muerto-2.png",  "img/peso-muerto-rumano-1.png",  "img/peso-muerto-rumano-2.png",  "img/plancha-lateral-1.png",  "img/plancha-lateral-2.png",  "img/prensa-de-piernas-1.png",  "img/prensa-de-piernas-2.png",  "img/press-banca-1.png",  "img/press-banca-2.png",  "img/press-de-banca-agarre-estrecho-1.png",  "img/press-de-banca-agarre-estrecho-2.png",  "img/press-de-banca-con-mancuernas-1.png",  "img/press-de-banca-con-mancuernas-2.png",  "img/press-de-hombros-con-mancuernas-1.png",  "img/press-de-hombros-con-mancuernas-2.png",  "img/press-de-pecho-en-maquina-1.png",  "img/press-de-pecho-en-maquina-2.png",  "img/press-declinado-con-barra-1.png",  "img/press-declinado-con-barra-2.png",  "img/press-frances-1.png",  "img/press-frances-2.png",  "img/press-inclinado-con-barra-1.png",  "img/press-inclinado-con-barra-2.png",  "img/press-inclinado-con-mancuernas-1.png",  "img/press-inclinado-con-mancuernas-2.png",  "img/press-militar-1.png",  "img/press-militar-2.png",  "img/puente-gluteo-1.png",  "img/puente-gluteo-2.png",  "img/pullover-con-mancuerna-1.png",  "img/pullover-con-mancuerna-2.png",  "img/pullover-en-polea-alta-1.png",  "img/pullover-en-polea-alta-2.png",  "img/remo-1.png",  "img/remo-2.png",  "img/remo-al-menton-1.png",  "img/remo-al-menton-2.png",  "img/remo-con-barra-1.png",  "img/remo-con-barra-2.png",  "img/remo-en-polea-baja-sentado-1.png",  "img/remo-en-polea-baja-sentado-2.png",  "img/remo-en-t-1.png",  "img/remo-en-t-2.png",  "img/remo-invertido-1.png",  "img/remo-invertido-2.png",  "img/rueda-abdominal-1.png",  "img/rueda-abdominal-2.png",  "img/sentadilla-1.png",  "img/sentadilla-2.png",  "img/sentadilla-frontal-1.png",  "img/sentadilla-frontal-2.png",  "img/sentadilla-goblet-1.png",  "img/sentadilla-goblet-2.png",  "img/sentadilla-hack-1.png",  "img/sentadilla-hack-2.png",  "img/sentadilla-sumo-1.png",  "img/sentadilla-sumo-2.png",  "img/subidas-al-cajon-step-up-1.png",  "img/subidas-al-cajon-step-up-2.png",  "img/superman-1.png",  "img/superman-2.png",  "img/zancadas-1.png",  "img/zancadas-2.png",  "img/zancadas-caminando-1.png",  "img/zancadas-caminando-2.png",  "img/zancadas-inversas-1.png",  "img/zancadas-inversas-2.png",  "img/press-de-banca-en-multipower-1.png",  "img/press-de-banca-en-multipower-2.png",  "img/encogimientos-en-multipower-1.png",  "img/encogimientos-en-multipower-2.png",  "img/sentadilla-en-multipower-1.png",  "img/sentadilla-en-multipower-2.png",  "img/press-de-banca-agarre-ancho-1.png",  "img/press-de-banca-agarre-ancho-2.png",  "img/press-declinado-con-mancuernas-1.png",  "img/press-declinado-con-mancuernas-2.png",  "img/press-declinado-en-maquina-1.png",  "img/press-declinado-en-maquina-2.png",  "img/aperturas-declinadas-con-mancuernas-1.png",  "img/aperturas-declinadas-con-mancuernas-2.png",  "img/pec-deck-mariposa-1.png",  "img/pec-deck-mariposa-2.png",  "img/dominadas-al-esternon-gironda-1.png",  "img/dominadas-al-esternon-gironda-2.png",  "img/curl-martillo-cruzado-1.png",  "img/curl-martillo-cruzado-2.png",  "img/curl-arrastrado-drag-curl-1.png",  "img/curl-arrastrado-drag-curl-2.png",  "img/curl-de-biceps-con-barra-z-1.png",  "img/curl-de-biceps-con-barra-z-2.png",  "img/patadas-alternas-flutter-kicks-1.png",  "img/patadas-alternas-flutter-kicks-2.png",  "img/sentadilla-hack-en-maquina-1.png",  "img/sentadilla-hack-en-maquina-2.png",  "img/curl-martillo-en-polea-1.png",  "img/curl-martillo-en-polea-2.png",  "img/curl-en-polea-alta-doble-biceps-1.png",  "img/curl-en-polea-alta-doble-biceps-2.png",  "img/press-jm-con-barra-1.png",  "img/press-jm-con-barra-2.png",  "img/press-inclinado-en-maquina-1.png",  "img/press-inclinado-en-maquina-2.png",  "img/zancadas-con-barra-1.png",  "img/zancadas-con-barra-2.png",  "img/sentadilla-con-barra-por-encima-de-la-cabeza-1.png",  "img/sentadilla-con-barra-por-encima-de-la-cabeza-2.png",  "img/curl-en-banco-scott-con-mancuerna-1.png",  "img/curl-en-banco-scott-con-mancuerna-2.png",  "img/curl-en-banco-scott-en-maquina-1.png",  "img/curl-en-banco-scott-en-maquina-2.png",  "img/curl-invertido-con-mancuernas-1.png",  "img/curl-invertido-con-mancuernas-2.png",  "img/zancadas-inversas-con-barra-1.png",  "img/zancadas-inversas-con-barra-2.png",  "img/press-militar-sentado-con-barra-1.png",  "img/press-militar-sentado-con-barra-2.png",  "img/encogimientos-con-barra-1.png",  "img/encogimientos-con-barra-2.png",  "img/encogimientos-en-polea-1.png",  "img/encogimientos-en-polea-2.png",  "img/inclinaciones-laterales-con-mancuerna-1.png",  "img/inclinaciones-laterales-con-mancuerna-2.png",  "img/elevacion-de-talones-con-barra-1.png",  "img/elevacion-de-talones-con-barra-2.png",  "img/gemelos-en-prensa-1.png",  "img/gemelos-en-prensa-2.png",  "img/curl-femoral-de-pie-1.png",  "img/curl-femoral-de-pie-2.png",  "img/curl-arana-con-barra-1.png",  "img/curl-arana-con-barra-2.png",  "img/sentadilla-sissy-con-peso-1.png",  "img/sentadilla-sissy-con-peso-2.png",  "img/sentadilla-con-mancuernas-1.png",  "img/sentadilla-con-mancuernas-2.png",  "img/sentadilla-sumo-con-barra-1.png",  "img/sentadilla-sumo-con-barra-2.png",  "img/sentadilla-sumo-con-mancuerna-1.png",  "img/sentadilla-sumo-con-mancuerna-2.png",  "img/sentadilla-zercher-1.png",  "img/sentadilla-zercher-2.png",  "img/curl-zottman-1.png",  "img/curl-zottman-2.png",  "img/press-frances-con-mancuernas-1.png",  "img/press-frances-con-mancuernas-2.png",  "img/extension-de-triceps-con-barra-1.png",  "img/extension-de-triceps-con-barra-2.png",  "img/extension-de-triceps-en-maquina-1.png",  "img/extension-de-triceps-en-maquina-2.png",  "img/extension-de-triceps-en-polea-con-cuerda-1.png",  "img/extension-de-triceps-en-polea-con-cuerda-2.png",  "img/extension-de-triceps-en-polea-con-barra-1.png",  "img/extension-de-triceps-en-polea-con-barra-2.png",  "img/extension-de-triceps-en-polea-a-una-mano-1.png",  "img/extension-de-triceps-en-polea-a-una-mano-2.png",  "img/extension-de-triceps-a-una-mano-con-mancuerna-1.png",  "img/extension-de-triceps-a-una-mano-con-mancuerna-2.png",  "img/remo-al-menton-con-mancuernas-1.png",  "img/remo-al-menton-con-mancuernas-2.png",  "img/remo-al-menton-en-polea-1.png",  "img/remo-al-menton-en-polea-2.png",  "img/peso-muerto-con-mancuernas-1.png",  "img/peso-muerto-con-mancuernas-2.png",  "img/jalon-al-pecho-agarre-supino-1.png",  "img/jalon-al-pecho-agarre-supino-2.png",  "img/dominadas-agarre-ancho-1.png",  "img/dominadas-agarre-ancho-2.png",  "img/elevaciones-frontales-con-barra-1.png",  "img/elevaciones-frontales-con-barra-2.png",  "img/elevaciones-frontales-en-polea-1.png",  "img/elevaciones-frontales-en-polea-2.png",  "img/pajaros-en-polea-1.png",  "img/pajaros-en-polea-2.png",  "img/sentadilla-al-cajon-con-barra-1.png",  "img/sentadilla-al-cajon-con-barra-2.png",  "img/subidas-al-cajon-con-mancuernas-1.png",  "img/subidas-al-cajon-con-mancuernas-2.png",  "img/elevacion-de-talones-de-pie-en-maquina-1.png",  "img/elevacion-de-talones-de-pie-en-maquina-2.png",  "img/press-de-banca-en-maquina-hammer-1.png",  "img/press-de-banca-en-maquina-hammer-2.png",  "img/curl-de-biceps-en-maquina-1.png",  "img/curl-de-biceps-en-maquina-2.png"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(async c => {
    await c.addAll(SHELL);
    await c.addAll(IMGS).catch(() => {});
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k.startsWith('prueba-')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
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
  if (m.ios) {
    // iPhone: no deja actualizar la notificación (cada cambio llega como un aviso nuevo),
    // así que solo se avisa al empezar y al terminar
    const hm = t => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    await self.registration.showNotification('Descanso', { ...base,
      body: (m.end ? 'Quedan ' + clk(Math.ceil((m.end - Date.now()) / 1000)) + ' · termina a las ' + hm(m.end) : 'Cronómetro desde las ' + hm(m.start)) + who });
    if (!m.end) return;
    while (gen === restGen && Date.now() < m.end && Date.now() < limit) await pause(Math.min(1000, Math.max(50, m.end - Date.now())));
  }
  while (!m.ios && gen === restGen && Date.now() < limit) {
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
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => 'focus' in x);
    return w ? w.focus() : self.clients.openWindow((e.notification.data && e.notification.data.url) || './');
  }));
});
