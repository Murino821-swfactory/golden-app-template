import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { browserLocalPersistence, browserSessionPersistence, indexedDBLocalPersistence } from "firebase/auth";
import { AUTH_PERSISTENCE } from "../lib/auth-persistence";

/**
 * Founder, 2026-12-03, on the funnel walk: with the portal and his saved web open in two tabs, each
 * page load signed the other tab out. tokenwise.sk's portal and this page are one site and one
 * Firebase project, so they share one session key — but the portal kept it in IndexedDB (Firebase's
 * `getAuth` default) and this page in localStorage, and every page load moved it to its own store,
 * which the other open tab reads as a sign-out. Both apps now keep it in the same order: localStorage
 * first, IndexedDB only where localStorage is missing, then the tab.
 */
test("the session is kept where tokenwise.sk's portal keeps it: localStorage first, then IndexedDB, then the tab", () => {
  expect(AUTH_PERSISTENCE).toHaveLength(3);
  expect(AUTH_PERSISTENCE[0]).toBe(browserLocalPersistence);
  expect(AUTH_PERSISTENCE[1]).toBe(indexedDBLocalPersistence);
  expect(AUTH_PERSISTENCE[2]).toBe(browserSessionPersistence);
});

test("Auth starts with that order, never with getAuth's own (IndexedDB first), and never moves the session after", () => {
  const source = readFileSync(join(__dirname, "..", "lib", "firebase.ts"), "utf8");
  expect(source).toContain("persistence: AUTH_PERSISTENCE");
  // Auth is started by initializeAuth; getAuth is only the fallback for an instance already started.
  expect(source.indexOf("initializeAuth(")).toBeGreaterThan(-1);
  expect(source.indexOf("initializeAuth(")).toBeLessThan(source.indexOf("getAuth("));
  // A setPersistence after the start would move the session again, and the other tab would read it
  // as a sign-out.
  expect(source).not.toContain("setPersistence(");
});
