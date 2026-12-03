import { test, expect } from "@playwright/test";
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
