// Prueba de verdad: apunta un Chrome en el servidor de avisos de pruebas y espera a que le lleguen los avisos por los
// servicios de Google. Solo LEE la lista de tareas de casa (no apunta nada) y no escribe su texto en el registro.
// Uso: xvfb-run node chrome.mjs URL_DEL_SERVIDOR
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const URL_AV = process.argv[2], ROOT = path.resolve(import.meta.dirname, '../..');
const cfg = fs.readFileSync(ROOT + '/firebase-config.js', 'utf8'), KEY = cfg.match(/apiKey: "([^"]+)"/)[1], PROY = cfg.match(/projectId: "([^"]+)"/)[1];
const real = !/-prueba\./.test(URL_AV); // en el de verdad no se tocan las tareas: solo el aviso de comprobación
const T = { '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<title>x</title>'); }
  fs.readFile(ROOT + u, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(u)] || 'text/plain' }); r.end(e ? '' : b); });
});
await new Promise(r => srv.listen(8099, r));
const post = async (u, o, h = {}) => { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(o) }); return { st: r.status, j: await r.json() }; };
const { idToken } = (await post('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + KEY, { returnSecureToken: true })).j;
let clave;
for (let i = 0; !clave && i < 20; i++) { // recién creado, el servidor tarda un poco en contestar
  try { clave = (await (await fetch(URL_AV + '/clave')).json()).clave; } catch (e) {}
  if (!clave) await new Promise(r => setTimeout(r, 5000));
}
console.log('clave', !!clave);
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync('/tmp/ch-'), { channel: 'chrome', headless: false, ignoreDefaultArgs: ['--disable-background-networking', '--disable-component-extensions-with-background-pages', '--disable-sync'] });
await ctx.grantPermissions(['notifications'], { origin: 'http://localhost:8099' });
const pg = await ctx.newPage();
await pg.goto('http://localhost:8099/');
const sub = await pg.evaluate(async clave => {
  await navigator.serviceWorker.register('/sw.js');
  const r = await navigator.serviceWorker.ready;
  for (let i = 0; ; i++) try { return (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave })).toJSON(); }
  catch (e) { if (i > 8) throw e; await new Promise(x => setTimeout(x, 3000)); }
}, clave);
const llega = async (cual, ms = 60000) => {
  for (const fin = Date.now() + ms; Date.now() < fin;) {
    const n = await pg.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => [n.title, n.body]));
    const x = n.find(x => cual.test(x[0]));
    if (x) return x;
    await new Promise(r => setTimeout(r, 1000));
  }
  return null;
};
let mal = 0;
const check = (c, m) => { console.log(c ? 'OK   ' : 'FALLO', m); if (!c) mal++; };
const dev = 'ci-' + Date.now();
check((await post(URL_AV + '/alta', { dev, sub, idToken: 'malo' })).st === 401, 'sin carnet no se puede');
const t0 = Date.now();
const a = await post(URL_AV + '/alta', { dev, sub, idToken, hola: true });
check(a.j.ok, 'alta en ' + Math.round((Date.now() - t0) / 1000) + ' s ' + JSON.stringify(a));
check(await llega(/^Avisos activados$/), 'llega el aviso de comprobación');
if (!real) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROY}/databases/(default)/documents/tareas?pageSize=100`, { headers: { Authorization: 'Bearer ' + idToken } });
  const ids = ((await r.json()).documents || []).filter(d => !Number(Object.values(d.fields.ok || { x: 0 })[0])).slice(0, 2).map(d => d.name.split('/').pop());
  console.log('tareas pendientes para probar:', ids.length);
  if (ids.length) {
    const p = await post(URL_AV + '/tareas', { dev: 'ci-otro', ids, idToken });
    check(p.j.ok, 'tareas ' + JSON.stringify(p));
    const n = await llega(ids.length > 1 ? /2 tareas/ : /una tarea|Tarea nueva/);
    check(n && n[1].length > 0, 'llega un solo aviso con las tareas');
  }
}
check((await post(URL_AV + '/baja', { dev, idToken })).j.ok, 'baja');
await ctx.close(); srv.close();
process.exit(mal ? 1 : 0);
