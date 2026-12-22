// Puente entre la web de Entreno y la app de Android.
// Se inyecta antes que el código de la página. La web no cambia: aquí se recogen
// los avisos del descanso que la web manda a su ayudante (sw.js) y se pasan a Android,
// que enseña su propia notificación (solo «Entreno», sin la dirección de la web).
(function () {
  var A = window.EntrenoAndroid;
  if (!A || window.__entrenoPuente) return;
  window.__entrenoPuente = true;

  // App abierta de cero (quitada de recientes): olvidar la pantalla donde se quedó para entrar en perfiles
  try { if (A.inicioLimpio()) localStorage.removeItem('fam-nav'); } catch (e) {}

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
})();
