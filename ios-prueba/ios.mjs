// Safari del iPhone simulado: abre la web de la rama con datos inventados, crea el vídeo y lo devuelve. Uso: node ios.mjs SALIDA (con un simulador arrancado)
import http from 'node:http'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const OUT = process.argv[2], RAIZ = new URL('../', import.meta.url), S = (kg, reps) => ({ kg, reps });
const D = { personas: { p1: { name: 'Prueba', c: 0, av: 'atleta', ts: 1 } }, entrenos: { a: { p: 'p1', date: '2026-12-27', ts: 9e11, name: 'Pecho y espalda', dur: 4320, items: [{ ex: 'press-banca', sets: [S(50, 10), S(60, 8)] }, { ex: 'dominadas', sets: [S(0, 8), S(0, 10)] }] } } };
const FALSO = `(()=>{const D=${JSON.stringify(D)};window.FB={connect:async()=>({collection:n=>({onSnapshot(cb){setTimeout(()=>cb({docs:Object.keys(D[n]||{}).map(id=>({id,data:()=>D[n][id]})),metadata:{fromCache:false}}),0)}}),doc:()=>({set:async()=>{},delete:async()=>{}})})}})()`;
const AUTO = `<script>(async()=>{const di=(p,b)=>fetch('/__'+p,{method:'POST',body:b}),w=ms=>new Promise(r=>setTimeout(r,ms));addEventListener('error',e=>di('log','error '+e.message));const cw=console.warn;console.warn=(...a)=>{di('log','aviso '+a.map(String).join(' '));cw(...a)};
const O=Blob;window.Blob=function(...a){const b=new O(...a);if(b.type==='video/mp4')window.__v=b;return b};Blob.prototype=O.prototype;
const toca=async s=>{for(let i=0;i<100;i++){const e=document.querySelector(s);if(e){e.click();await w(700);return}await w(300)}await di('log','no aparece '+s)};
await di('log','VideoEncoder '+(typeof VideoEncoder)+' '+navigator.userAgent);
for(const s of ['[data-p=p1]','#goEj','[data-sec=his]','[data-w=a]','#dShare'])await toca(s);
const t0=Date.now();while(Date.now()-t0<120000){const b=document.querySelector('#shV');if(!b||!b.disabled)break;await w(300)}
const b=document.querySelector('#shV');await di('log','botón: '+(b?b.textContent:'(sin vídeo)')+' en '+(Date.now()-t0)+' ms · imagen: '+document.querySelector('#shI')?.textContent);
if(window.__v)await di('video',__v);await w(1500);await di('fin','')})()</script>`;
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', png: 'image/png', webp: 'image/webp' }, log = [];
const fin = () => { try { execFileSync('xcrun', ['simctl', 'io', 'booted', 'screenshot', OUT + '/ios.png']); } catch (e) {} fs.writeFileSync(OUT + '/ios.txt', log.join('\n') + '\n'); process.exit(0); };
http.createServer((q, r) => {
  const u = q.url.split('?')[0], c = [];
  if (q.method === 'POST') { q.on('data', d => c.push(d)); q.on('end', () => { r.end(); const b = Buffer.concat(c); if (u === '/__log') { log.push(String(b)); console.log(String(b)); } if (u === '/__video') fs.writeFileSync(OUT + '/ios.mp4', b); if (u === '/__fin') fin(); }); return; }
  let f = u === '/' ? 'index.html' : u.slice(1), b;
  try { b = f === 'firebase.js' ? FALSO : f === 'firebase-config.js' ? 'window.FIREBASE_CONFIG={apiKey:"x"}' : f === 'sw.js' ? null : fs.readFileSync(new URL(f, RAIZ)); } catch (e) {}
  if (!b) { r.writeHead(404); return r.end(); }
  if (f === 'index.html') b = String(b).replace('</body>', () => AUTO + '</body>');
  r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(b);
}).listen(8123, () => execFileSync('xcrun', ['simctl', 'openurl', 'booted', 'http://localhost:8123/']));
setTimeout(() => { log.push('se acabó el tiempo'); fin(); }, 240000);
