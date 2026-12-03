import { test, expect } from "@playwright/test";
import { browserLocalPersistence, browserSessionPersistence, indexedDBLocalPersistence } from "firebase/auth";
import { AUTH_PERSISTENCE } from "../lib/firebase";
import { headerLinks, PORTAL_URL, TOKEN_WINDOW_URL } from "../lib/demo-header";

/**
 * The golden demo is the funnel's middle step (founder, 2026-12-03: "zabezpečiť aby k nemu viedla iba jedna cesta a
 * zákazník nám nevypadával z funnelu"). On his recording of that night the header led out of it twice: the signed-in
 * visitor's "Dashboard" opened the template's own sample dashboard (1:39), and the cart went to tokenwise.sk's token
 * window, a second way to Stripe before the web was saved. On the demo the account menu leads to the customer portal
 * and the cart asks for "Save this web"; a customer's own prototype keeps both as they were.
 */
test("on the golden demo the account menu's Dashboard is the customer portal on tokenwise.sk", () => {
  expect(PORTAL_URL).toBe("https://tokenwise.sk/dashboard");
  expect(headerLinks({ tryIt: true, dashboardPath: "/sk/dashboard" }).dashboard).toBe(PORTAL_URL);
  expect(headerLinks({ tryIt: false, dashboardPath: "/sk/dashboard" }).dashboard).toBe("/sk/dashboard");
});

test("on the golden demo the cart asks for Save this web; a prototype's cart opens tokenwise.sk's pricing", () => {
  expect(headerLinks({ tryIt: true, dashboardPath: "/dashboard" }).cart).toBe("save-web");
  expect(headerLinks({ tryIt: false, dashboardPath: "/dashboard" }).cart).toBe(TOKEN_WINDOW_URL);
});

/**
 * tokenwise.sk's portal and the golden demo are one origin and one Firebase project. The SDK moves a session it finds
 * lower in its order of stores up into the first one, deleting it where it was — with the demo on its default order
 * (IndexedDB first) and the portal on another, each tab signed the other out (the recording, 3:41–4:09). Both start
 * Auth with localStorage first, where both settle the session at sign-in (factory-web `tests/auth-persistence.spec.ts`
 * plays the two tabs; this repo's CI has no Firebase project to start Auth with).
 */
test("Auth starts with localStorage first, then IndexedDB, then the tab's own storage", () => {
  expect(AUTH_PERSISTENCE).toEqual([browserLocalPersistence, indexedDBLocalPersistence, browserSessionPersistence]);
});
