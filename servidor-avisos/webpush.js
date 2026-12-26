// Web Push con las funciones de cifrado del propio navegador/Worker: cifrado aes128gcm (RFC 8291) y firma VAPID (RFC 8292).
const te = new TextEncoder();
export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const junta = (...a) => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { r.set(x, i); i += x.length; } return r; };

async function hkdf(sal, ikm, info, n) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, k, n * 8));
}

export async function cifrar(keys, texto) {
  const ua = deB64u(keys.p256dh), auth = deB64u(keys.auth);
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const suya = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: suya }, par.privateKey, 256));
  const ikm = await hkdf(auth, comun, junta(te.encode('WebPush: info\0'), ua, as), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await crypto.subtle.importKey('raw', await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const cif = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cek, junta(te.encode(texto), [2]))); // 2 = último trozo
  return junta(sal, [0, 0, 16, 0], [as.length], as, cif); // tamaño de trozo 4096
}

export async function firmar(privJwk, aud, sub) {
  const k = await crypto.subtle.importKey('jwk', privJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const s = o => b64u(te.encode(JSON.stringify(o)));
  const t = s({ typ: 'JWT', alg: 'ES256' }) + '.' + s({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub });
  return t + '.' + b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(t)));
}
