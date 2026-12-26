// Prueba el asistente desplegado con peticiones de verdad y datos inventados (ver «asistente» en recetas.yml).
// Uso: node probar-asistente.mjs URL FIREBASE_API_KEY < casos.json   casos = {ctx, casos:[{msgs:[…]}]}
import { readFileSync } from 'node:fs';
const [url, key] = process.argv.slice(2);
const { ctx, casos } = JSON.parse(readFileSync(0, 'utf8'));
const { idToken } = await (await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + key, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}' })).json();
const res = [];
for (const c of casos) {
  const t0 = Date.now();
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken, asistente: { msgs: c.msgs, ctx } }) });
  res.push({ pide: c.msgs.at(-1).t, estado: r.status, seg: (Date.now() - t0) / 1000, ...(await r.json().catch(() => ({}))) });
  await new Promise(x => setTimeout(x, 4500)); // el plan gratis limita las peticiones por minuto
}
console.log(JSON.stringify(res, null, 1));
