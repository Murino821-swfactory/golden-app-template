import { browserLocalPersistence, browserSessionPersistence, indexedDBLocalPersistence, type Persistence } from "firebase/auth";

/**
 * Where the Firebase session is kept, in order (founder's funnel walk, 2026-12-03).
 *
 * tokenwise.sk's customer portal (factory-web) and the golden demo on tokenwise.sk/demo/golden are
 * one site and one Firebase project, so they share one session key. When they kept it in different
 * stores — the portal in IndexedDB (`getAuth`'s default), this page in localStorage — every page
 * load moved the session to its own store, and the other open tab read the move as a sign-out: the
 * portal fell to its sign-in page, the saved web offered "Sign in with Google" again.
 *
 * So both apps start Auth with this same order (factory-web `lib/auth-persistence.ts` is its copy):
 * localStorage first, IndexedDB only where localStorage is missing, the tab last. A session an older
 * page left in IndexedDB is moved to localStorage once, and stays there. Never `setPersistence`
 * after the start: that is a move too.
 */
export const AUTH_PERSISTENCE: Persistence[] = [browserLocalPersistence, indexedDBLocalPersistence, browserSessionPersistence];
