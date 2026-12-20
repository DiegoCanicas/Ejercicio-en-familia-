// Datos de conexión con Firebase (no son secretos: la seguridad la ponen las reglas de Firestore).
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyAXSHs5AvTsYtMcKb1yZkemdJjyW7N3IX0",
  authDomain: "entreno-familia.firebaseapp.com",
  projectId: "entreno-familia",
  storageBucket: "entreno-familia.firebasestorage.app",
  messagingSenderId: "928549568982",
  appId: "1:928549568982:web:335bc9bd4e072b84a82477"
};
// Avisos a la familia: dirección del servidor de avisos (servidor-avisos/worker.js) y clave pública
// de «Web Push» de Firebase (Configuración del proyecto → Cloud Messaging). Vacío = avisos apagados.
window.AVISOS = { url: '', vapid: '' };
