// Datos de conexión con Firebase (no son secretos: la seguridad la ponen las reglas de Firestore).
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyAXSHs5AvTsYtMcKb1yZkemdJjyW7N3IX0",
  authDomain: "entreno-familia.firebaseapp.com",
  projectId: "entreno-familia",
  storageBucket: "entreno-familia.firebasestorage.app",
  messagingSenderId: "928549568982",
  appId: "1:928549568982:web:335bc9bd4e072b84a82477"
};

// Servidor de recetas (Cloudflare Worker, ver servidor-recetas/). Vacío = apartado de recetas sin servidor.
window.RECETAS_URL = "https://entreno-recetas.dcq05-5a.workers.dev";

// Servidor de avisos de tareas nuevas (Cloudflare Worker, ver servidor-avisos/). Vacío = sin avisos.
window.AVISOS_URL = "https://nerve-avisos.dcq05-5a.workers.dev";
