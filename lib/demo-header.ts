/**
 * Where the header's account menu and cart lead (pure; `components/layout/header.tsx` applies it).
 *
 * The golden demo (`tryIt`) is the funnel's middle step: tokenwise.sk's project chat → this page → "Save this web" →
 * the customer portal, where tokens are bought (founder, 2026-12-03: "zabezpečiť aby k nemu viedla iba jedna cesta a
 * zákazník nám nevypadával z funnelu"). There the signed-in visitor's "Dashboard" is the customer portal — the
 * template's own sample dashboard was a dead end — and the cart asks for "Save this web", the next step, instead of
 * opening tokenwise.sk's token window before the web is saved. A customer's own prototype keeps its dashboard and its
 * cart to tokenwise.sk's pricing. Tests: `tests/demo-header-logic.spec.ts`, `tests/save-web.spec.ts`.
 */

/** Where tokenwise.sk lives. Absolute, because a prototype is never served from it. */
export const TOKENWISE_SITE = "https://tokenwise.sk";

/** The customer portal on tokenwise.sk: the saved webs, the extras and the token window. */
export const PORTAL_URL = `${TOKENWISE_SITE}/dashboard`;

/** tokenwise.sk's pricing, opened on arrival with `?buy=` (it starts a project there since 2026-12-03). */
export const TOKEN_WINDOW_URL = `${TOKENWISE_SITE}/pricing?buy=1`;

export interface HeaderLinks {
  /** The account menu's "Dashboard". */
  dashboard: string;
  /** The cart: "Save this web" on the golden demo, else an address to open. */
  cart: "save-web" | string;
}

export function headerLinks({ tryIt, dashboardPath }: { tryIt: boolean; dashboardPath: string }): HeaderLinks {
  return tryIt ? { dashboard: PORTAL_URL, cart: "save-web" } : { dashboard: dashboardPath, cart: TOKEN_WINDOW_URL };
}
