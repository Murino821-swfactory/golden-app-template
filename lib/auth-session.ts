/**
 * Is somebody signed in on this site? Asked before Firebase Auth is downloaded, so an anonymous
 * reader of the landing never downloads it (~250 KB) — and answered from where Firebase keeps a
 * session: localStorage, which this template settles on (`lib/firebase.ts`), or IndexedDB, where
 * Firebase puts it by default. tokenwise.sk's customer portal is the same site and the same project
 * and keeps it in IndexedDB, so a customer who opened their saved web from the portal was taken for
 * a stranger and asked to sign in again on "Save this web" (founder, 2026-12-03).
 *
 * Only reading: a visitor with no session gets no store of ours. Opening a database that does not
 * exist would create it, so the opening is called off before it does (`onupgradeneeded`).
 */

/** Firebase Auth's key for a signed-in user: `firebase:authUser:<apiKey>:<app name>`. */
export const FIREBASE_SESSION_PREFIX = "firebase:authUser:";
/** Firebase Auth's own IndexedDB database and store (`indexedDBLocalPersistence`). */
export const FIREBASE_SESSION_DB = "firebaseLocalStorageDb";
export const FIREBASE_SESSION_STORE = "firebaseLocalStorage";
/** A database that does not answer is no session: the landing does not wait for it longer. */
export const SESSION_PROBE_MS = 1_000;

/** Synchronous: a session in localStorage. */
export function sessionInLocalStorage(storage: Pick<Storage, "length" | "key" | "getItem"> | undefined): boolean {
  if (!storage) return false;
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(FIREBASE_SESSION_PREFIX)) continue;
      const value = storage.getItem(key);
      if (value && value !== "null" && value.length > 4) return true;
    }
  } catch {
    // Storage may be blocked (private mode etc.).
  }
  return false;
}

/** A session in Firebase's IndexedDB store; false when there is none, the browser has no IndexedDB, or it does not answer in time. */
export function sessionInIndexedDb(idb: IDBFactory | undefined, timeoutMs: number = SESSION_PROBE_MS): Promise<boolean> {
  if (!idb) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (found: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(found);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    let open: IDBOpenDBRequest;
    try {
      open = idb.open(FIREBASE_SESSION_DB);
    } catch {
      return done(false);
    }
    // No such database: nobody ever signed in here. Calling the opening off leaves none behind.
    open.onupgradeneeded = () => {
      open.transaction?.abort();
      done(false);
    };
    open.onerror = (event) => {
      event.preventDefault();
      done(false);
    };
    open.onblocked = () => done(false);
    open.onsuccess = () => {
      const db = open.result;
      const close = (found: boolean) => {
        db.close();
        done(found);
      };
      if (!db.objectStoreNames.contains(FIREBASE_SESSION_STORE)) return close(false);
      try {
        const keys = db.transaction(FIREBASE_SESSION_STORE, "readonly").objectStore(FIREBASE_SESSION_STORE).getAllKeys();
        keys.onsuccess = () => close(keys.result.some((key) => typeof key === "string" && key.startsWith(FIREBASE_SESSION_PREFIX)));
        keys.onerror = () => close(false);
      } catch {
        close(false);
      }
    };
  });
}

/** A session anywhere Firebase keeps one: localStorage first (synchronous), then IndexedDB. */
export async function hasFirebaseSession(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  let storage: Storage | undefined;
  try {
    storage = window.localStorage;
  } catch {
    storage = undefined;
  }
  if (sessionInLocalStorage(storage)) return true;
  let idb: IDBFactory | undefined;
  try {
    idb = window.indexedDB;
  } catch {
    idb = undefined;
  }
  return sessionInIndexedDb(idb);
}
