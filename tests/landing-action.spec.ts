import { test, expect } from "@playwright/test";
import { config, contentFor } from "../lib/prototype-config";
import { landingActionHref, landingActionPrefetch } from "../lib/landing-action";
import { uiCopy } from "./ui-copy";

test("landing next step follows the configured action, including customer routes", () => {
  expect(landingActionHref({ landing: { sections: ["hero"] }, cta: { href: "/analyze" } })).toBe("/analyze");
  expect(landingActionHref({ landing: { sections: ["hero"] }, authGoogle: {}, cta: { href: "/signup" } })).toBe("/login");
  expect(landingActionHref({ landing: { sections: ["hero"] }, authGoogle: {}, cta: { href: "#signup" } })).toBe("/login");
  expect(landingActionHref({ landing: { sections: ["hero", "contact"] }, contactForm: {} })).toBe("#contact");
  expect(landingActionHref({ landing: { sections: ["hero"] }, authGoogle: {} })).toBe("/login");
  expect(landingActionHref({ landing: { sections: ["hero"] }, dashboard: {} })).toBe("/dashboard");
  expect(landingActionHref({ landing: { sections: ["hero"] }, authGoogle: {}, cta: { href: "/app" } })).toBe("/login");
  expect(landingActionHref({ landing: { sections: ["hero", "features", "cta"] }, cta: { href: "#start" } })).toBe("#chapter-features");
  expect(landingActionHref({ landing: { sections: ["hero", "features"] }, cta: { href: "#features" } })).toBe("#chapter-features");
  expect(landingActionHref({ landing: { sections: ["hero", "features"] }, cta: { href: "#chapter-features" } })).toBe("#chapter-features");
  expect(landingActionHref({ landing: { sections: ["hero", "contact"] }, contactForm: {}, cta: { href: "#start" } })).toBe("#contact");
  expect(landingActionHref({ landing: { sections: ["hero"] }, cta: { href: "#start" } })).toBeNull();
  expect(landingActionHref({ landing: { sections: ["hero"] }, cta: { href: "https://example.com/join" } })).toBe("https://example.com/join");
  // An unused contact pattern does not mean that a contact section is rendered.
  expect(landingActionHref({ landing: { sections: ["hero"] }, contactForm: {} })).toBeNull();
});

test("a landing action fetches its page ahead of the tap only for the sign-in page", () => {
  // Next.js prefetches an on-screen <Link> with the code of the page it opens. Behind the
  // dashboard that is Firebase Auth + Firestore: ~0.7 MB every anonymous visitor of the landing
  // downloaded for a page that sends them on to /login (bizlaunch-cee, continue, fundraising,
  // gitpulse-studio, unbroken — measured 2026-11-15, sw-factory T-438).
  expect(landingActionPrefetch("/login")).toBeUndefined();
  for (const route of ["/dashboard", "/messages", "/studio", "/checkin", "/workspace"]) {
    expect(landingActionPrefetch(route), route).toBe(false);
  }
  // Anchors and other sites are never prefetched by Next.js: nothing to decide.
  expect(landingActionPrefetch("#contact")).toBeUndefined();
  expect(landingActionPrefetch("https://example.com/join")).toBeUndefined();
  expect(landingActionPrefetch(null)).toBeUndefined();
});

test("the hero offers the customer's configured next step", async ({ page }) => {
  test.skip(!config.patterns.landing?.sections.includes("hero"), "no hero in this config");
  await page.goto("./");
  const action = page.locator('[data-section="hero"] a');
  const href = landingActionHref(config.patterns);
  if (!href) {
    await expect(action).toHaveCount(0);
    return;
  }
  await expect(action).toHaveCount(1);
  const renderedHref = await action.getAttribute("href");
  expect(renderedHref).toBe(href.startsWith("/") ? `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${href}` : href);
  // The golden demo's action is "Save this web" (founder, 2026-12-02); a customer's page says its own words.
  if (config.patterns.landing?.tryIt === true) await expect(action).toHaveText(uiCopy.saveWeb!.cta!);
  else if (contentFor(config).cta) await expect(action).toHaveText(contentFor(config).cta!.label);
});

test("landing anchor CTAs have real targets", async ({ page }) => {
  await page.goto("./");
  const missing = await page.locator('[data-section] a[href^="#"]').evaluateAll((links) =>
    links.map((link) => link.getAttribute("href")!).filter((href) => href.length > 1 && !document.getElementById(href.slice(1)))
  );
  expect(missing).toEqual([]);
  if (config.patterns.landing?.sections.includes("contact")) {
    await expect(page.locator("#contact")).toHaveCount(1);
    await page.evaluate(() => { window.location.hash = "contact"; });
    await expect(page.locator("#contact")).toBeInViewport();
  }
});

test("landing route CTA opens an exported page", async ({ page }) => {
  test.skip(!config.patterns.landing?.sections.includes("hero"), "no hero in this config");
  const href = landingActionHref(config.patterns);
  test.skip(!href?.startsWith("/"), "no local route CTA");
  await page.goto("./");
  const target = await page.locator('[data-section="hero"] a').getAttribute("href");
  expect(target).toBeTruthy();
  const response = await page.request.get(new URL(target!, page.url()).href);
  expect(response.status(), `CTA target ${target}`).toBe(200);
});
