// Puente entre la web de Nerve y la app de Android.
// Se inyecta antes que el código de la página. La web no cambia: aquí se recogen
// los avisos del descanso que la web manda a su ayudante (sw.js) y se pasan a Android,
// que enseña su propia notificación (solo «Nerve», sin la dirección de la web).
(function () {
  var A = window.EntrenoAndroid;
  if (!A || window.__entrenoPuente) return;
  window.__entrenoPuente = true;

  // App abierta de cero (quitada de recientes): olvidar la pantalla donde se quedó para entrar en perfiles
  try { if (A.inicioLimpio()) localStorage.removeItem('fam-nav'); } catch (e) {}

  // Arranque: poner el círculo de la carga en el mismo sitio que el de Android y avisar en cuanto la web
  // tenga algo que enseñar. Android retira entonces el suyo y llama a __introYa (la mancuerna se monta).
  var dy = null;
  var mira = new MutationObserver(function () {
    var r = document.documentElement, v = document.getElementById('view');
    if (r && dy === null) { dy = A.centro ? A.centro() : 0; r.style.setProperty('--dy', dy + 'px'); }
    if (v && v.children.length) { mira.disconnect(); setTimeout(function () { try { A.listo(); } catch (e) {} }, 0); }
  });
  mira.observe(document, { childList: true, subtree: true });

  // Botón atrás del móvil: Android llama aquí y la app hace lo mismo que con su propia flecha
  // (cierra la ventana o menú de encima o vuelve a la pantalla anterior), sin depender del historial
  // del visor, que a veces se saltaba pasos y sacaba de la app. Devuelve 'salir' en la pantalla de perfiles.
  window.__entrenoAtras = function () {
    var hecho = false, ps = history.pushState;
    history.pushState = function () { hecho = true; return ps.apply(history, arguments); };
    try { window.dispatchEvent(new PopStateEvent('popstate', { state: null })); } catch (e) {}
    finally { history.pushState = ps; }
    return hecho ? 'ok' : 'salir';
  };

  // Permiso de notificaciones: el de Android
  var waiting = [];
  window.__entrenoPermiso = function (p) { var w = waiting; waiting = []; w.forEach(function (f) { f(p); }); };
  function N() {}
  Object.defineProperty(N, 'permission', { get: function () { return A.permission(); } });
  N.requestPermission = function (cb) {
    return new Promise(function (res) {
      waiting.push(function (p) { if (cb) try { cb(p); } catch (e) {} res(p); });
      A.requestPermission();
    });
  };
  try { Object.defineProperty(window, 'Notification', { value: N, configurable: true, writable: true }); } catch (e) { window.Notification = N; }

  // Mensajes del descanso: van a Android en vez de al ayudante
  if (window.ServiceWorker && ServiceWorker.prototype.postMessage) {
    var post = ServiceWorker.prototype.postMessage;
    ServiceWorker.prototype.postMessage = function (m) {
      if (m && m.type === 'rest') { try { A.rest(JSON.stringify(m)); } catch (e) {} return; }
      return post.apply(this, arguments);
    };
  }

  // Vibración
  navigator.vibrate = function (p) { try { A.vibrate(JSON.stringify(Array.isArray(p) ? p : [p || 0])); } catch (e) {} return true; };

  // Descargas (exportar a Hevy): el visor de Android no sabe guardar enlaces blob:
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var a = this, href = a.href || '';
    if (a.hasAttribute('download') && /^(blob|data):/.test(href)) {
      fetch(href).then(function (r) { return r.blob(); }).then(function (b) {
        var fr = new FileReader();
        fr.onload = function () {
          var s = String(fr.result), i = s.indexOf(',');
          A.save(a.getAttribute('download') || 'archivo', b.type || 'application/octet-stream', s.slice(i + 1));
        };
        fr.readAsDataURL(b);
      });
      return;
    }
    return click.apply(this, arguments);
  };

  // Compartir un entreno: el visor de Android no trae navigator.share; se abre el menú de compartir del móvil
  if (A.compartir) {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: function (o) { return !!o && (!o.files || o.files.length === 1); } });
    Object.defineProperty(navigator, 'share', { configurable: true, value: function (o) {
      var f = o.files && o.files[0], t = [o.text, o.url].filter(Boolean).join('\n');
      if (!f) { A.compartir('', 'text/plain', '', t); return Promise.resolve(); }
      return new Promise(function (res, rej) {
        var fr = new FileReader();
        fr.onerror = function () { rej(fr.error); };
        fr.onload = function () {
          var s = String(fr.result);
          A.compartir(f.name, f.type || 'application/octet-stream', s.slice(s.indexOf(',') + 1), t);
          res();
        };
        fr.readAsDataURL(f);
      });
    } });
  }
})();
