import { test, expect, type Page } from "@playwright/test";
import { CONSENT_KEY } from "../lib/analytics";

/**
 * Google Analytics behind the visitor's consent on the page (founder, 2026-12-07, extension I).
 * Which half runs depends on the build: the template's CI builds without a measurement ID, so a
 * prototype that names none must ask nothing and load nothing; a build with
 * NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID (set for the build and this suite) runs the banner's own
 * cases. Google is never reached: its addresses are answered by the test.
 */

const ID = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID;
const GOOGLE = /googletagmanager\.com|google-analytics\.com/;

/** Every request to Google, answered here with an empty script. */
async function watchGoogle(page: Page): Promise<string[]> {
  const seen: string[] = [];
  await page.route(GOOGLE, (route) => {
    seen.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });
  return seen;
}

const tokenwiseConsent = (analytics: boolean) =>
  JSON.stringify({ essential: true, analytics, timestamp: "2026-12-07T10:00:00.000Z", version: 1 });

const dataLayer = (page: Page) =>
  page.evaluate(() => ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? []).map((entry) => Array.from(entry)));

test.describe("a prototype that does not measure", () => {
  test.skip(!!ID, "this build names a measurement ID");

  test("asks nothing, offers no preferences and loads nothing from Google", async ({ page }) => {
    const seen = await watchGoogle(page);
    await page.goto("./");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("[data-cookie-consent]")).toHaveCount(0);
    await expect(page.locator("[data-cookie-preferences]")).toHaveCount(0);
    expect(seen).toEqual([]);
  });
});

test.describe("a prototype that measures", () => {
  test.skip(!ID, "no measurement ID in this build");

  test("a first visit is asked, and nothing is loaded before the answer", async ({ page }) => {
    // Never in the static HTML: a visitor who answered would see it flash, and a press before the
    // page runs would answer nothing.
    expect(await (await page.request.get("./")).text()).not.toContain("data-cookie-consent");
    const seen = await watchGoogle(page);
    await page.goto("./");
    const banner = page.locator('[data-cookie-consent="ask"]');
    await expect(banner).toBeVisible();
    await expect(banner.locator("[data-cookie-accept]")).toBeVisible();
    await expect(banner.locator("[data-cookie-reject]")).toBeVisible();
    await page.waitForTimeout(500);
    expect(seen).toEqual([]);
  });

  test("a reject is kept in tokenwise.sk's record, loads nothing and is not asked again", async ({ page }) => {
    const seen = await watchGoogle(page);
    await page.goto("./");
    await page.locator("[data-cookie-reject]").click();
    await expect(page.locator("[data-cookie-consent]")).toHaveCount(0);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), CONSENT_KEY);
    expect(stored).toMatchObject({ essential: true, analytics: false, version: 1 });
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.locator("[data-cookie-consent]")).toHaveCount(0);
    expect(seen).toEqual([]);
  });

  test("an accept loads this property's tag, without advertising signals, and the action's click is told", async ({ page }) => {
    const seen = await watchGoogle(page);
    await page.goto("./");
    await page.locator("[data-cookie-accept]").click();
    await expect.poll(() => seen.some((url) => url.includes(`gtag/js?id=${ID}`))).toBe(true);
    const layer = await dataLayer(page);
    expect(layer).toContainEqual(["config", ID, { allow_google_signals: false, allow_ad_personalization_signals: false, cookie_expires: 63072000 }]);
    const action = page.locator('[data-section="hero"] [data-cta]').first();
    if (await action.count()) {
      await action.click();
      await expect.poll(async () => (await dataLayer(page)).some((e) => e[0] === "event" && e[1] === "cta_click")).toBe(true);
    }
  });

  test("an answer given on tokenwise.sk counts here: no question, the tag loads", async ({ page }) => {
    const seen = await watchGoogle(page);
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [CONSENT_KEY, tokenwiseConsent(true)]);
    await page.goto("./");
    await expect.poll(() => seen.some((url) => url.includes("gtag/js"))).toBe(true);
    await expect(page.locator("[data-cookie-consent]")).toHaveCount(0);
  });

  test("the footer's preferences: a withdrawal stops collection and removes Google's cookies", async ({ page, context, baseURL }) => {
    await watchGoogle(page);
    await page.addInitScript(([key, value]) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(key, value);
        sessionStorage.setItem("seeded", "1");
      }
    }, [CONSENT_KEY, tokenwiseConsent(true)]);
    await context.addCookies([{ name: "_ga", value: "GA1.1.123.456", url: baseURL! }, { name: "theme", value: "keep", url: baseURL! }]);
    await page.goto("./");
    await page.locator("[data-cookie-preferences]").click();
    const settings = page.locator('[data-cookie-consent="settings"]');
    await expect(settings).toBeVisible();
    await settings.locator("[data-cookie-withdraw]").click();
    await expect(page.locator("[data-cookie-consent]")).toHaveCount(0);
    const names = (await context.cookies()).map((cookie) => cookie.name);
    expect(names).not.toContain("_ga");
    expect(names).toContain("theme");
    expect(await page.evaluate((id) => Reflect.get(window, `ga-disable-${id}`), ID)).toBe(true);
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), CONSENT_KEY);
    expect(stored).toMatchObject({ analytics: false });
  });
});

test.describe("an answer already given, with or without a measurement ID", () => {
  test("the same stored words are read as the same object, so the page renders once", async ({ page }) => {
    // React's external store compares snapshots by identity: a new object on each read renders
    // without end (React error #185), which a first visit with an answer already given hit.
    await page.addInitScript(() =>
      localStorage.setItem("gdpr_cookie_consent", '{"essential":true,"analytics":true,"timestamp":"2026-12-07T10:00:00.000Z","version":1}')
    );
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("./");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("footer")).toHaveCount(1);
    expect(errors).toEqual([]);
  });
});
