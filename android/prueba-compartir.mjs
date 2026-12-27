// Abre el APK en un emulador, le pone la web de esta rama con datos inventados y comprueba el menú de compartir.
// Uso: node prueba-compartir.mjs RUTA_APK CARPETA_SALIDA
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const PK = 'com.diegocanicas.entreno', OUT = process.argv[3], RAIZ = new URL('../', import.meta.url), BASE = '/Ejercicio-en-familia-/';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const foto = n => fs.writeFileSync(`${OUT}/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));
const w = s => new Promise(r => setTimeout(r, s * 1000));
let mal = 0; const lineas = [];
const check = (c, m) => { lineas.push((c ? 'OK    ' : 'FALLO ') + m); console.log(lineas.at(-1)); if (!c) mal++; };
const hasta = async (f, s) => { for (let i = 0; i < s; i++) { try { const v = await f(); if (v) return v; } catch (e) {} await w(1); } return null; };
const pantalla = () => { adb('shell', 'uiautomator dump /sdcard/v.xml'); return adb('shell', 'cat /sdcard/v.xml'); };
const menu = () => hasta(() => /Chooser|Resolver/.test(adb('shell', 'dumpsys activity activities').match(/ResumedActivity[^\n]*/g)?.join() || ''), 25);
const S = (kg, reps) => ({ kg, reps });
const D = { personas: { p1: { name: 'Prueba', c: 0, av: 'atleta', ts: 1 } }, entrenos: { a: { p: 'p1', date: '2026-12-27', ts: 9e11, name: 'Pecho y espalda', dur: 4320, items: [{ ex: 'press-banca', sets: [S(50, 10), S(60, 8)] }, { ex: 'dominadas', sets: [S(0, 8), S(0, 10)] }] } } };
const FALSO = `(()=>{const D=${JSON.stringify(D)};window.FB={connect:async()=>({collection:n=>({onSnapshot(cb){setTimeout(()=>cb({docs:Object.keys(D[n]||{}).map(id=>({id,data:()=>D[n][id]})),metadata:{fromCache:false}}),0)}}),doc:()=>({set:async()=>{},delete:async()=>{}})})}})()`;
const TIPO = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', png: 'image/png', webp: 'image/webp', webmanifest: 'application/json' };
try {
  adb('install', '-r', process.argv[2]); adb('shell', `pm grant ${PK} android.permission.POST_NOTIFICATIONS`);
  await hasta(() => /VALIDATED/.test(adb('shell', 'dumpsys connectivity')), 60);
  adb('shell', `am start -W -n ${PK}/.MainActivity`);
  const pid = await hasta(() => adb('shell', 'pidof ' + PK).trim(), 30);
  adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
  const ws = new WebSocket(await hasta(async () => (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.type === 'page')?.webSocketDebuggerUrl, 60));
  await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
  let n = 0; const esp = {};
  const cdp = (method, params = {}) => new Promise(r => { esp[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  ws.onmessage = m => {
    const j = JSON.parse(m.data);
    if (esp[j.id]) return esp[j.id](j);
    if (j.method !== 'Fetch.requestPaused') return;
    const u = new URL(j.params.request.url), id = j.params.requestId;
    let f = u.pathname.startsWith(BASE) ? u.pathname.slice(BASE.length) || 'index.html' : null, b = null;
    if (f === 'firebase.js') b = Buffer.from(FALSO); else if (f === 'firebase-config.js') b = Buffer.from('window.FIREBASE_CONFIG={apiKey:"x"}');
    else if (f && f !== 'sw.js') try { b = fs.readFileSync(new URL(decodeURIComponent(f), RAIZ)); } catch (e) {}
    if (b) cdp('Fetch.fulfillRequest', { requestId: id, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: TIPO[f.split('.').pop()] || 'text/plain' }], body: b.toString('base64') });
    else if (f) cdp('Fetch.failRequest', { requestId: id, errorReason: 'Failed' }); else cdp('Fetch.continueRequest', { requestId: id });
  };
  const js = async expression => { const j = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (j.error || j.result?.exceptionDetails) console.log('js:', JSON.stringify(j).slice(0, 300)); return j.result?.result?.value; };
  await cdp('Page.enable'); await cdp('Network.enable'); await cdp('Network.setBypassServiceWorker', { bypass: true }); await cdp('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await cdp('Network.setCacheDisabled', { cacheDisabled: true });
  // olvidar lo que ya cargó la web publicada (ayudante, copias y datos) y abrir la de la rama; si se cuela la publicada, otra vez
  let falsa = false;
  for (let i = 0; i < 6 && !falsa; i++) {
    await js("(async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k);localStorage.clear();sessionStorage.clear()})()");
    await cdp('Page.navigate', { url: 'https://diegocanicas.github.io' + BASE + '?n=' + i }); await w(4);
    falsa = await hasta(() => js("!!document.querySelector('[data-p=p1]')&&document.querySelectorAll('[data-p]').length===1"), 12);
  }
  check(falsa, 'abre la web de la rama con datos inventados');
  if (!falsa) throw new Error('sin datos inventados: no se hacen capturas');
  const toca = async s => { const ok = await hasta(() => js(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(!e||e.disabled)return false;e.click();return true})()`), 30); await w(1); if (!ok) check(false, 'no aparece ' + s); };
  await toca('[data-p=p1]'); await toca('#goEj'); await toca('[data-sec=his]'); await toca('[data-w=a]'); await js('(()=>{const O=Blob;window.Blob=function(...a){const b=new O(...a);if(b.type==="video/mp4")window.__v=b;return b};Blob.prototype=O.prototype})()'); await toca('#dShare');
  check(await hasta(() => js("!!document.querySelector('#shP canvas')"), 20), 'sale la presentación');
  const t0 = Date.now(), vid = await hasta(() => js("document.querySelector('#shV')?.textContent==='Compartir vídeo'"), 150);
  check(vid, 'el vídeo se crea en el móvil (' + Math.round((Date.now() - t0) / 1000) + ' s) ' + await js("document.querySelector('#shV')?.textContent"));
  if (vid) { const b = await js('new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(",")[1]);f.readAsDataURL(__v)})'); fs.writeFileSync(`${OUT}/android.mp4`, Buffer.from(b, 'base64'));
    await toca('#shV'); check(await menu(), 'se abre el menú de compartir con el vídeo'); await w(4); foto('0-menu-video'); adb('shell', 'input keyevent BACK'); await w(2); }
  check(await js("document.querySelector('#shI').textContent==='Compartir imagen'"), 'el botón es Compartir imagen');
  foto('1-hoja');
  await toca('#shI'); check(await menu(), 'se abre el menú de compartir de Android con la imagen'); await w(3); foto('2-menu-imagen');
  const x = pantalla(); fs.writeFileSync(`${OUT}/menu.txt`, [...x.matchAll(/ (?:text|content-desc)="([^"]+)"/g)].map(m => m[1]).join('\n'));
  // otra app del móvil puede leer la imagen: se manda a la de Mensajes o, si no está, a la que haya
  adb('shell', 'input keyevent BACK'); await w(2);
  check(await js("appView()==='detail'&&!!document.querySelector('#shT')"), 'al volver, Nerve sigue igual');
  await toca('#shT'); check(await menu(), 'se abre el menú con el texto'); await w(3); foto('3-menu-texto');
  adb('shell', 'input keyevent BACK'); await w(2);
  const log = adb('shell', 'logcat -d');
  check(!/Permission Denial[^\n]*entreno\.compartir/.test(log), 'la imagen se deja leer');
  check(!/FATAL EXCEPTION[\s\S]{0,300}com\.diegocanicas/.test(log), 'la app no se cierra');
} catch (e) { check(false, String(e && e.stack || e).slice(0, 600)); }
fs.writeFileSync(`${OUT}/resultado.txt`, lineas.join('\n') + '\n');
process.exit(mal ? 1 : 0);
