// Lo lanza .github/workflows/apk-emulador.yml con un emulador en marcha. Uso: node prueba-avisos.mjs RUTA_APK
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const PK = 'com.diegocanicas.entreno', SRV = 'https://nerve-avisos-prueba.dcq05-5a.workers.dev';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const w = s => new Promise(r => setTimeout(r, s * 1000));
let mal = 0;
const check = (c, m) => { console.log(c ? 'OK   ' : 'FALLO', m); if (!c) mal++; };
const hasta = async (f, s) => { for (let i = 0; i < s; i++) { try { const v = await f(); if (v) return v; } catch (e) {} await w(1); } return null; };
const avisos = () => adb('shell', 'dumpsys notification --noredact').split('\n').filter(l => /android\.title=/.test(l)).join('\n');
adb('install', '-r', process.argv[2]);
await hasta(() => /VALIDATED/.test(adb('shell', 'dumpsys connectivity').match(/NetworkAgentInfo[^\n]*/g)?.join('') || ''), 90); // con red
adb('shell', `am start -W -n ${PK}/.MainActivity`);
const pid = await hasta(() => adb('shell', 'pidof ' + PK).trim(), 30);
adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
const dir = await hasta(async () => (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => /diegocanicas/.test(x.url))?.webSocketDebuggerUrl, 60);
const ws = new WebSocket(dir);
await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
console.log(adb('shell', 'dumpsys package com.google.android.webview').match(/versionName=\S+/)?.[0]);
let n = 0; const esp = {};
ws.onmessage = m => { const j = JSON.parse(m.data); if (esp[j.id]) esp[j.id](j); };
const js = expression => new Promise(r => { esp[++n] = j => { if (j.error || j.result?.exceptionDetails) console.log('js:', JSON.stringify(j.error || j.result.exceptionDetails.exception?.description || j.result.exceptionDetails.text).slice(0, 200)); r(j.result?.result?.value); }; ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
await hasta(async () => { if (await js("location.protocol==='https:'")) return true; await js("location.href='https://diegocanicas.github.io/Ejercicio-en-familia-/'"); await w(4); }, 15);
check(await hasta(() => js("!!document.querySelector('[data-p]')"), 60), 'la app abre y salen los perfiles');
if (mal) { console.log(await js("location.href+' '+document.readyState+' '+document.getElementById('view')?.innerHTML.length+' '+(document.getElementById('status')?.textContent)")); console.log(adb('shell', 'logcat -d').split('\n').filter(l => /chromium|CONSOLE/.test(l)).slice(-15).join('\n').slice(0, 3000)); process.exit(1); }
await js(`window.AVISOS_URL='${SRV}'`);
// el permiso sale solo al abrir; hasta aceptarlo la app no habla con ningún servidor de avisos
const permitir = await hasta(() => {
  adb('shell', 'uiautomator dump /sdcard/v.xml');
  return adb('shell', 'cat /sdcard/v.xml').match(/resource-id="[^"]*permission_allow_button"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
}, 30);
check(permitir, 'sale el permiso al abrir');
if (!permitir) process.exit(1);
adb('shell', `input tap ${(+permitir[1] + +permitir[3]) / 2} ${(+permitir[2] + +permitir[4]) / 2}`);
// un emulador recién arrancado tarda un poco en darse de alta en los servicios de Google (AUTHENTICATION_FAILED): la app reintenta al volver a ella
let alta = null;
for (let i = 1; !alta && i <= 12; i++) {
  alta = await hasta(() => js("JSON.parse(localStorage.getItem('fam-avisos')).on"), 20);
  console.log('intento', i, !!alta);
  if (!alta) await js("document.dispatchEvent(new Event('visibilitychange'))");
}
check(alta, 'avisos activados');
if (!alta) console.log(adb('shell', 'logcat -d').split('\n').filter(l => /UP-FCMD|C2mReq|UnifiedPush|Messenger/.test(l)).map(l => l.replace(/[\w-]{60,}/g, '…')).slice(-25).join('\n'));
check(await hasta(() => /Avisos activados/.test(avisos()), 60), 'llega el aviso de comprobación');
// app cerrada por el sistema: proceso muerto
adb('shell', 'input keyevent HOME'); await w(3); adb('shell', 'am kill ' + PK); await w(2);
check(!(() => { try { return adb('shell', 'pidof ' + PK).trim(); } catch (e) { return ''; } })(), 'la app está cerrada');
const cfg = fs.readFileSync(new URL('../firebase-config.js', import.meta.url), 'utf8'), KEY = cfg.match(/apiKey: "([^"]+)"/)[1], PROY = cfg.match(/projectId: "([^"]+)"/)[1];
const post = async (u, o) => (await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) })).json();
const { idToken } = await post('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + KEY, { returnSecureToken: true });
const docs = (await (await fetch(`https://firestore.googleapis.com/v1/projects/${PROY}/databases/(default)/documents/tareas?pageSize=100`, { headers: { Authorization: 'Bearer ' + idToken } })).json()).documents || [];
const ids = docs.filter(d => !Number(Object.values(d.fields.ok || { x: 0 })[0])).slice(0, 2).map(d => d.name.split('/').pop());
console.log('tareas pendientes para probar:', ids.length);
if (ids.length) {
  check((await post(SRV + '/tareas', { dev: 'ci-otro', ids, idToken })).ok, 'tareas mandadas');
  check(await hasta(() => /tareas? nuevas?|ha añadido|Tarea nueva/.test(avisos().replace(/Avisos activados/g, '')), 60), 'llega el aviso con la app cerrada');
}
process.exit(mal ? 1 : 0);
