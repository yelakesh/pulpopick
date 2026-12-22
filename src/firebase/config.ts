import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, browserSessionPersistence, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'
import { clearMarkedCache } from './localCache'

// Credentials come from .env.local (VITE_FIREBASE_*), never from the code.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

// With empty config, initializeApp would fail later with obscure errors; use a placeholder
// key so the UI can load and show a clear "missing configuration" message instead.
const app = initializeApp(isFirebaseConfigured ? firebaseConfig : { apiKey: 'missing', projectId: 'missing' })

// Same persistence as getAuth(), but without its popup support, which loads a remote Google script on
// phones. The app only uses email and password, and the CSP (vite.config.ts) allows no remote scripts.
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] })
// Routes are kept on the phone: they open without network, and what is saved then is sent later.
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
void clearMarkedCache(db)
