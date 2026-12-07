import { test, expect } from "@playwright/test";
import {
  CONSENT_EVENT,
  CONSENT_KEY,
  bannerView,
  consentRecord,
  cookieDeletions,
  eventForClick,
  gtagSrc,
  measurementCookieNames,
  readConsent,
} from "../lib/analytics";

/**
 * Google Analytics 4 on a prototype, behind the visitor's consent (founder, 2026-12-07, golden
 * template extension I: "GA4 like tokenwise.sk"). The choice is stored exactly as tokenwise.sk
 * stores it — the golden demo is tokenwise.sk/demo/golden, the same origin, so a visitor who
 * answered tokenwise.sk's banner is not asked again, and the reverse.
 */

test.describe("the consent record", () => {
  test("is tokenwise.sk's: the same key, event, shape and version", () => {
    expect(CONSENT_KEY).toBe("gdpr_cookie_consent");
    expect(CONSENT_EVENT).toBe("cookie-consent-change");
    // Written by factory-web's lib/cookie-consent.ts `saveConsent(true)`.
    const tokenwise = '{"essential":true,"analytics":true,"timestamp":"2026-12-07T10:00:00.000Z","version":1}';
    expect(readConsent(tokenwise)).toEqual({ essential: true, analytics: true, timestamp: "2026-12-07T10:00:00.000Z", version: 1 });
    expect(consentRecord(false, new Date("2026-12-07T10:00:00.000Z"))).toEqual({
      essential: true, analytics: false, timestamp: "2026-12-07T10:00:00.000Z", version: 1,
    });
  });

  test("anything else is no answer, and the visitor is asked", () => {
    for (const raw of [null, "", "nope", "{}", "[]", '{"essential":true,"analytics":"yes","timestamp":"2026-12-07T10:00:00.000Z","version":1}',
      '{"essential":true,"analytics":true,"timestamp":"2026-12-07T10:00:00.000Z","version":2}',
      '{"essential":true,"analytics":true,"timestamp":"not a date","version":1}',
      '{"essential":false,"analytics":true,"timestamp":"2026-12-07T10:00:00.000Z","version":1}']) {
      expect(readConsent(raw), String(raw)).toBeNull();
    }
  });
});

test.describe("the banner", () => {
  test("a prototype without a measurement ID asks nothing: there is nothing to consent to", () => {
    expect(bannerView({ measurementId: undefined, consent: null, open: false })).toBe("hidden");
    expect(bannerView({ measurementId: "", consent: null, open: true })).toBe("hidden");
  });

  test("a first visit is asked; an answer is kept; the footer's preferences open it again", () => {
    const given = consentRecord(true, new Date("2026-12-07T10:00:00Z"));
    expect(bannerView({ measurementId: "G-ABC123", consent: null, open: false })).toBe("ask");
    expect(bannerView({ measurementId: "G-ABC123", consent: given, open: false })).toBe("hidden");
    expect(bannerView({ measurementId: "G-ABC123", consent: given, open: true })).toBe("settings");
  });
});

test.describe("collection", () => {
  test("gtag.js comes from Google's own address, for this property only", () => {
    expect(gtagSrc("G-ABC123")).toBe("https://www.googletagmanager.com/gtag/js?id=G-ABC123");
    expect(gtagSrc("G-A&B")).toBe("https://www.googletagmanager.com/gtag/js?id=G-A%26B");
  });

  test("a withdrawal removes Google's cookies and nothing else", () => {
    expect(measurementCookieNames("_ga=GA1.1.1; _ga_ABC123=GS1; _gid=GA1; _gat_UA=1; theme=dark; __session=x")).toEqual([
      "_ga", "_ga_ABC123", "_gid", "_gat_UA",
    ]);
    // Host-only or on a parent domain, at the site's root or the demo's own path.
    const deletions = cookieDeletions("_ga", "tokenwise.sk", "/demo/golden/sk");
    expect(deletions).toContain("_ga=; Max-Age=0; Path=/");
    expect(deletions).toContain("_ga=; Max-Age=0; Path=/; Domain=tokenwise.sk");
    expect(deletions).toContain("_ga=; Max-Age=0; Path=/demo/golden; Domain=sk");
    expect(deletions.every((line) => line.startsWith("_ga=; Max-Age=0; Path=/"))).toBe(true);
  });
});

test.describe("what a click tells", () => {
  const el = (attrs: Record<string, string>, section?: string) => ({ attrs, section });

  test("the landing's action, by the section it stands in", () => {
    expect(eventForClick(el({ "data-cta": "" }, "hero"))).toEqual({ name: "cta_click", params: { section: "hero" } });
    expect(eventForClick(el({ "data-cta": "" }))).toEqual({ name: "cta_click", params: { section: "page" } });
  });

  test("an e-mail or a phone link, never the address or number itself", () => {
    expect(eventForClick(el({ href: "mailto:owner@example.com" }, "contact"))).toEqual({ name: "contact_click", params: { method: "email", section: "contact" } });
    expect(eventForClick(el({ href: "tel:+421900000000" }))).toEqual({ name: "contact_click", params: { method: "phone", section: "page" } });
  });

  test("a section's own mark names its event; any other click tells nothing", () => {
    expect(eventForClick(el({ "data-analytics-event": "map_open" }, "locations"))).toEqual({ name: "map_open", params: { section: "locations" } });
    expect(eventForClick(el({ "data-analytics-event": "Bad Name!" }))).toBeNull();
    expect(eventForClick(el({ href: "https://tokenwise.sk/" }, "footer"))).toBeNull();
    expect(eventForClick(el({}))).toBeNull();
  });
});
