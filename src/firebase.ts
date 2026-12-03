import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, type Firestore } from 'firebase/firestore';

interface FirebaseAppletConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

// Carga opcional de firebase-applet-config.json (compatible con AI Studio y Netlify sin fallar si no existe el archivo)
const appletModules = import.meta.glob('../firebase-applet-config.json', { eager: true });
const rawAppletModule = Object.values(appletModules)[0] as
  | { default?: FirebaseAppletConfig }
  | FirebaseAppletConfig
  | undefined;
const appletConfig: FirebaseAppletConfig =
  rawAppletModule && 'default' in rawAppletModule && rawAppletModule.default
    ? rawAppletModule.default
    : (rawAppletModule as FirebaseAppletConfig | undefined) ?? {};

const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
const envAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
const envStorageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim();
const envMessagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim();
const envAppId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();
const envDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID?.trim();

const useEnvConfig = Boolean(envApiKey && envProjectId && envAppId);

const firebaseConfig = useEnvConfig
  ? {
      apiKey: envApiKey!,
      authDomain: envAuthDomain || `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId!,
      storageBucket: envStorageBucket || `${envProjectId}.firebasestorage.app`,
      messagingSenderId: envMessagingSenderId || '',
      appId: envAppId!,
    }
  : {
      apiKey: appletConfig.apiKey || '',
      authDomain: appletConfig.authDomain || '',
      projectId: appletConfig.projectId || '',
      storageBucket: appletConfig.storageBucket || '',
      messagingSenderId: appletConfig.messagingSenderId || '',
      appId: appletConfig.appId || '',
    };

const databaseId = useEnvConfig
  ? envDatabaseId && envDatabaseId !== '(default)'
    ? envDatabaseId
    : undefined
  : appletConfig.firestoreDatabaseId && appletConfig.firestoreDatabaseId !== '(default)'
    ? appletConfig.firestoreDatabaseId
    : undefined;

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    firebaseConfig.projectId !== 'remixed-project-id'
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
}

export { app, auth, db };

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Verifica tu configuración de Firebase: el cliente está sin conexión.');
    }
  }
}

void testConnection();
