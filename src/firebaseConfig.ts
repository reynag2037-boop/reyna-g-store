// ============================================================================
// CONFIGURACIÓN DE FIREBASE — PEGA AQUÍ TUS DATOS DE FIREBASE CONSOLE
// ----------------------------------------------------------------------------
// 1. Entra a https://console.firebase.google.com/
// 2. Crea un proyecto gratis (Plan Spark) -> Agrega una app Web (</>)
// 3. Copia el objeto firebaseConfig y pega tus valores aquí abajo:
// ============================================================================

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyChee7rS7TQ6NYyTVxPRSadV5fpmE1m6Qk',
  authDomain: 'reyna-g-store.firebaseapp.com',
  projectId: 'reyna-g-store',
  storageBucket: 'reyna-g-store.firebasestorage.app',
  messagingSenderId: '476953380517',
  appId: '1:476953380517:web:bce377ed3100aaaff6af4c',
};

// Correos de los administradores autorizados para iniciar sesión en /admin
// (también se permite cualquier usuario cuyo UID exista en la colección "admins" de Firestore):
export const ADMIN_EMAIL = 'reynag2037@gmail.com';
export const ADMIN_EMAILS = ['reynag2037@gmail.com', 'admin@reynag.com'];
