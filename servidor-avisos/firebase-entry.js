import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';

let ready = null;
function connect(cfg) {
  if (ready) return ready;
  ready = (async () => {
    const app = initializeApp(cfg);
    const fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
    // espera a la sesión guardada; si no hay, entra como anónimo
    await new Promise((res, rej) => {
      const off = onAuthStateChanged(auth, u => {
        if (u) { off(); res(u); }
        else signInAnonymously(auth).catch(e => { off(); rej(e); });
      });
    });
    return {
      // avisos a la familia: carnet del usuario para el servidor de avisos y señal de este móvil (FCM)
      idToken: () => auth.currentUser.getIdToken(),
      async pushToken(vapidKey, reg) {
        if (!(await isSupported())) return null;
        return getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: reg });
      },
      async pushOff() { try { if (await isSupported()) await deleteToken(getMessaging(app)); } catch (e) {} },
      collection(name) {
        return {
          onSnapshot(cb, err) {
            return onSnapshot(collection(fs, name), { includeMetadataChanges: true }, snap => cb({
              docs: snap.docs.map(d => ({ id: d.id, data: () => d.data() })),
              metadata: { fromCache: snap.metadata.fromCache }
            }), err);
          }
        };
      },
      doc(path) {
        const r = doc(fs, path);
        return { set: o => setDoc(r, o), delete: () => deleteDoc(r) };
      }
    };
  })();
  return ready;
}
window.FB = { connect };
