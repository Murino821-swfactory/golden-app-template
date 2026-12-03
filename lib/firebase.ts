import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  initializeAuth,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  indexedDBLocalPersistence,
  GoogleAuthProvider,
  type Auth,
} from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

function getApp(): FirebaseApp {
  if (app) return app;
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  return app;
}

/** The app itself, for a service loaded only where it is used (Storage: `lib/gallery-upload.ts`). */
export function getFirebaseApp(): FirebaseApp {
  return getApp();
}

/**
 * Where Auth looks for the session, in order: localStorage first, where `ensureAuthPersistence` settles it — the same
 * order as tokenwise.sk's portal (factory-web `lib/firebase.ts`). The SDK moves a session it finds lower in this order up
 * into the first store and deletes it where it was. The golden demo is served from tokenwise.sk and shares the portal's
 * session, so with the SDK's default order (IndexedDB first) each page took the session from the other's store and signed
 * the other tab out (founder's recording, 2026-12-03, 3:41–4:09). `tests/demo-header-logic.spec.ts`.
 */
export const AUTH_PERSISTENCE = [browserLocalPersistence, indexedDBLocalPersistence, browserSessionPersistence];

export function getAuthInstance(): Auth {
  if (auth) return auth;
  try {
    auth = initializeAuth(getApp(), { persistence: AUTH_PERSISTENCE, popupRedirectResolver: browserPopupRedirectResolver });
  } catch {
    // Started already in this page (a Fast Refresh re-evaluation of this module).
    auth = getAuth(getApp());
  }
  return auth;
}

export function getFirestoreInstance(): Firestore {
  if (db) return db;
  db = getFirestore(getApp());
  return db;
}

/**
 * MUST pattern (sw-factory docs/factory/GOOGLE_SIGN_IN.md): settle persistence before any
 * auth operation, so a browser that blocks indexedDB/localStorage (some in-app browsers,
 * private modes) keeps the session for this tab instead of failing silently. Runs once;
 * the login page settles it before the tap (`prepareSignIn`), so the tap need not wait.
 */
let persistencePromise: Promise<void> | null = null;
let persistenceReady = false;
export function ensureAuthPersistence(): Promise<void> {
  if (!persistencePromise) {
    persistencePromise = (async () => {
      const auth = getAuthInstance();
      try {
        await setPersistence(auth, browserLocalPersistence);
      } catch {
        try {
          await setPersistence(auth, browserSessionPersistence);
        } catch (err) {
          console.warn("[auth] no persistent storage; the session lasts this page only:", err);
        }
      }
      persistenceReady = true;
    })();
  }
  return persistencePromise;
}

/** True once `ensureAuthPersistence()` has settled — the sign-in tap then awaits nothing. */
export function isAuthPersistenceReady(): boolean {
  return persistenceReady;
}

import { getDemoSlug } from "./demo-slug";

// Re-export for existing consumers — new code should import from lib/demo-slug directly.
export { getDemoSlug };

export function getCollectionPath(collection: string): string {
  const slug = getDemoSlug();
  return slug ? `demos/${slug}/${collection}` : collection;
}

/** Shared Google Auth provider instance. */
export const googleProvider = new GoogleAuthProvider();
