import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { browserPopupRedirectResolver, getAuth, initializeAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { AUTH_PERSISTENCE } from "./auth-persistence";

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
 * Auth starts with the order tokenwise.sk's portal uses (`AUTH_PERSISTENCE`: localStorage first), so
 * neither app ever moves the session the other reads (2026-12-03). `browserPopupRedirectResolver` is
 * what `getAuth` would add: on phones and in Safari it prepares the Google window when Auth starts.
 */
export function getAuthInstance(): Auth {
  if (auth) return auth;
  try {
    auth = initializeAuth(getApp(), { persistence: AUTH_PERSISTENCE, popupRedirectResolver: browserPopupRedirectResolver });
  } catch {
    // Started already in this page (a dev server's hot reload): the same instance.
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
 * auth operation, so a browser that blocks localStorage or IndexedDB (some in-app browsers,
 * private modes) keeps the session for this tab instead of failing silently. The order is
 * `AUTH_PERSISTENCE`'s, given when Auth starts — the tab's own store is its last step, so
 * nothing is moved here; this waits until Auth has read it. Runs once; the login page settles
 * it before the tap (`prepareSignIn`), so the tap need not wait.
 */
let persistencePromise: Promise<void> | null = null;
let persistenceReady = false;
export function ensureAuthPersistence(): Promise<void> {
  if (!persistencePromise) {
    persistencePromise = (async () => {
      try {
        await getAuthInstance().authStateReady();
      } catch (err) {
        console.warn("[auth] the stored session could not be read:", err);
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
