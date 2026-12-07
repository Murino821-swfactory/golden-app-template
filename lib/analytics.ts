"use client";

/**
 * Google Analytics 4 behind the visitor's consent (founder, 2026-12-07, golden template extension
 * I: "GA4 like tokenwise.sk"). A prototype measures only when its build names a GA4 measurement
 * ID (`NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`, the one its Firebase project's analytics stream has);
 * without one there is nothing to consent to, so nothing is asked and nothing is loaded.
 *
 * The visitor's choice is stored exactly as tokenwise.sk stores it (factory-web
 * `lib/cookie-consent.ts`: key, shape, version, event): the golden demo is tokenwise.sk/demo/golden,
 * the same origin, so one answer serves both. gtag.js is fetched from Google only after an
 * accept, never with the page; a withdrawal turns collection off at once and removes Google's
 * cookies. No advertising signals, no ad personalisation, the two-year cookie GA sets by default.
 */

export const CONSENT_KEY = "gdpr_cookie_consent";
export const CONSENT_EVENT = "cookie-consent-change";
const CONSENT_VERSION = 1;

export type CookieConsent = { essential: true; analytics: boolean; timestamp: string; version: number };

/** Pure: a stored answer, or null — anything not written by this record is no answer at all. */
export function readConsent(raw: string | null): CookieConsent | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const c = value as Partial<CookieConsent>;
  if (c.essential !== true || typeof c.analytics !== "boolean" || c.version !== CONSENT_VERSION) return null;
  if (typeof c.timestamp !== "string" || !Number.isFinite(Date.parse(c.timestamp))) return null;
  return { essential: true, analytics: c.analytics, timestamp: c.timestamp, version: CONSENT_VERSION };
}

/** Pure: the record an answer writes. */
export function consentRecord(analytics: boolean, now: Date = new Date()): CookieConsent {
  return { essential: true, analytics, timestamp: now.toISOString(), version: CONSENT_VERSION };
}

/** Pure: whether the banner asks (a first visit), shows the settings (opened from the footer) or nothing. */
export function bannerView(state: { measurementId: string | undefined; consent: CookieConsent | null; open: boolean }): "hidden" | "ask" | "settings" {
  if (!state.measurementId) return "hidden";
  if (!state.consent) return "ask";
  return state.open ? "settings" : "hidden";
}

/** Pure: Google's tag for this property. */
export function gtagSrc(measurementId: string): string {
  return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
}

/** Pure: the names among `document.cookie` that are Google Analytics' own. */
export function measurementCookieNames(cookies: string): string[] {
  return cookies
    .split(";")
    .map((cookie) => cookie.split("=")[0]!.trim())
    .filter((name) => name === "_ga" || name.startsWith("_ga_") || name === "_gid" || name.startsWith("_gat"));
}

/** Pure: every line that removes a cookie GA may have set host-only or on a parent domain, at the
 * site's root or along the page's path (a demo is served under `/demo/golden`). */
export function cookieDeletions(name: string, hostname: string, pathname: string): string[] {
  const host = hostname.split(".");
  const domains = ["", ...host.map((_, i) => `; Domain=${host.slice(i).join(".")}`)];
  const parts = pathname.split("/").filter(Boolean);
  const paths = ["/", ...parts.map((_, i) => `/${parts.slice(0, i + 1).join("/")}`)];
  return paths.flatMap((path) => domains.map((domain) => `${name}=; Max-Age=0; Path=${path}${domain}`));
}

export type AnalyticsEvent = { name: string; params: Record<string, string> };
export type ClickTarget = { attrs: Record<string, string>; section?: string };

const EVENT_NAME = /^[a-z][a-z0-9_]{0,39}$/;

/** Pure: what a click tells — the landing's action, an e-mail or phone link (never the address or
 * number), or a section's own mark `data-analytics-event`. Anything else tells nothing. */
export function eventForClick(target: ClickTarget): AnalyticsEvent | null {
  const section = target.section ?? "page";
  const own = target.attrs["data-analytics-event"];
  if (own !== undefined) return EVENT_NAME.test(own) ? { name: own, params: { section } } : null;
  if ("data-cta" in target.attrs) return { name: "cta_click", params: { section } };
  const href = target.attrs.href ?? "";
  if (href.startsWith("mailto:")) return { name: "contact_click", params: { method: "email", section } };
  if (href.startsWith("tel:")) return { name: "contact_click", params: { method: "phone", section } };
  return null;
}

/** The selector of everything `eventForClick` may answer for. */
export const TRACKED_CLICKS = '[data-analytics-event], [data-cta], a[href^="mailto:"], a[href^="tel:"]';

// ── In the browser ────────────────────────────────────────────────────────────────────────────

export const MEASUREMENT_ID: string | undefined = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || undefined;

type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };

// A blocked storage still keeps the answer for this page.
let memoryConsent: CookieConsent | null | undefined;
// The same stored words give the same object: React's external store compares snapshots by
// identity, and a new object on every read renders forever (React error #185).
let lastRaw: string | null = null;
let lastConsent: CookieConsent | null = null;

export function savedConsent(): CookieConsent | null {
  if (typeof window === "undefined") return null;
  if (memoryConsent !== undefined) return memoryConsent;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastConsent = readConsent(raw);
  }
  return lastConsent;
}

export function saveConsent(analytics: boolean): void {
  const record = consentRecord(analytics);
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
    memoryConsent = undefined;
  } catch {
    memoryConsent = record;
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT));
}

export function subscribeConsent(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === CONSENT_KEY || event.key === null) onChange();
  };
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

let started = false;

/** Loads gtag.js once, after an accept; again after a withdrawal and a new accept it only turns
 * collection back on. */
export function startAnalytics(measurementId: string | undefined = MEASUREMENT_ID): void {
  if (!measurementId || savedConsent()?.analytics !== true) return;
  const w = window as GtagWindow;
  Reflect.set(window, `ga-disable-${measurementId}`, false);
  if (started) return;
  started = true;
  w.dataLayer ??= [];
  // gtag reads its arguments object, not an array: the function must push `arguments`.
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag("js", new Date());
  w.gtag("config", measurementId, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_expires: 63072000,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = gtagSrc(measurementId);
  script.dataset.analytics = "gtag";
  document.head.append(script);
}

/** Collection off at once, and Google's cookies gone. */
export function stopAnalytics(measurementId: string | undefined = MEASUREMENT_ID): void {
  if (!measurementId) return;
  Reflect.set(window, `ga-disable-${measurementId}`, true);
  for (const name of measurementCookieNames(document.cookie)) {
    for (const line of cookieDeletions(name, window.location.hostname, window.location.pathname)) document.cookie = line;
  }
}

/** Sends an event only while the visitor's consent stands and the tag is on the page. */
export function trackEvent(name: string, params: Record<string, string> = {}): void {
  if (!started || !MEASUREMENT_ID || savedConsent()?.analytics !== true) return;
  (window as GtagWindow).gtag?.("event", name, params);
}
