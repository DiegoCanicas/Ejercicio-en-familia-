// Prueba el asistente desplegado con peticiones de verdad y datos inventados (ver «asistente» en recetas.yml).
// Uso: node probar-asistente.mjs URL FIREBASE_API_KEY < casos.json   casos = {ctx, casos:[{msgs:[…]}]}
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [url, key] = process.argv.slice(2);
const { ctx, casos } = JSON.parse(readFileSync(0, 'utf8'));
const { idToken } = await (await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + key, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}' })).json();
// todas a la vez; el plan gratis admite unas 15 por minuto, así que no pongas más casos
const res = await Promise.all(casos.slice(0, 14).map(async c => {
  const m = c.msgs.at(-1);
  if (m.voz) { // frase leída por espeak y pasada a WAV de 16 kHz, como la manda la app
    execFileSync('espeak-ng', ['-v', 'es', '-s', '150', '-w', `/tmp/${m.id}.a.wav`, m.voz]);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `/tmp/${m.id}.a.wav`, '-ar', '16000', '-ac', '1', `/tmp/${m.id}.wav`]);
    m.wav = readFileSync(`/tmp/${m.id}.wav`).toString('base64');
  }
  const t0 = Date.now();
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken, asistente: { msgs: c.msgs, ctx } }) });
  return { pide: m.voz ? '[voz] ' + m.voz : m.t, estado: r.status, seg: (Date.now() - t0) / 1000, ...(await r.json().catch(() => ({}))) };
}));
console.log(JSON.stringify(res, null, 1));
