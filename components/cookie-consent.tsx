"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  MEASUREMENT_ID,
  TRACKED_CLICKS,
  bannerView,
  eventForClick,
  saveConsent,
  savedConsent,
  startAnalytics,
  stopAnalytics,
  subscribeConsent,
  trackEvent,
} from "@/lib/analytics";

/** Whether the footer opened the preferences: one flag for the page view, nothing stored. */
let preferencesOpen = false;
const openListeners = new Set<() => void>();
function setPreferencesOpen(open: boolean): void {
  preferencesOpen = open;
  for (const listener of openListeners) listener();
}
const subscribeOpen = (listener: () => void) => {
  openListeners.add(listener);
  return () => openListeners.delete(listener);
};

// Unknown until the page runs in the browser: the static HTML never carries the banner, so a visitor
// who already answered sees no flash of it, and nobody presses a button before it can answer.
const serverConsent = () => undefined;
const serverOpen = () => false;

/**
 * The consent banner and Google Analytics behind it (founder, 2026-12-07, extension I), mounted by
 * the shell on every page. Without a measurement ID it renders nothing and loads nothing. A first
 * visit is asked; an accept loads gtag.js and starts telling the clicks `eventForClick` knows; a
 * reject or a withdrawal keeps everything off. The answer is tokenwise.sk's own record, so on the
 * golden demo a visitor who answered tokenwise.sk's banner is not asked again.
 */
export function CookieConsent() {
  const t = useTranslations("cookies");
  const consent = useSyncExternalStore(subscribeConsent, savedConsent, serverConsent);
  const open = useSyncExternalStore(subscribeOpen, () => preferencesOpen, serverOpen);
  const view = consent === undefined ? "hidden" : bannerView({ measurementId: MEASUREMENT_ID, consent, open });

  useEffect(() => {
    if (!MEASUREMENT_ID) return;
    if (consent?.analytics) startAnalytics();
    else if (consent) stopAnalytics();
  }, [consent]);

  useEffect(() => {
    if (!MEASUREMENT_ID) return;
    const onClick = (event: MouseEvent) => {
      const element = event.target instanceof Element ? event.target.closest(TRACKED_CLICKS) : null;
      if (!element) return;
      const attrs = Object.fromEntries(Array.from(element.attributes, (a) => [a.name, a.value]));
      const section = element.closest("[data-section]")?.getAttribute("data-section") ?? undefined;
      const told = eventForClick({ attrs, section });
      if (told) trackEvent(told.name, told.params);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (view === "hidden") return null;
  const answer = (analytics: boolean) => {
    saveConsent(analytics);
    setPreferencesOpen(false);
  };

  // Above the golden demo's editor toolbar (z 90, at the window's foot) while it is mounted: an
  // answer must never be hidden under the keys.
  return (
    <section
      role="region"
      aria-label={t("region")}
      data-cookie-consent={view}
      className="fixed inset-x-3 bottom-3 z-[95] mx-auto max-w-md rounded-2xl border bg-card p-5 text-card-foreground shadow-2xl sm:left-4 sm:right-auto sm:mx-0 [html[data-visual-editor-device]_&]:bottom-[var(--visual-editor-panel-bottom)]"
    >
      <p className="text-sm leading-relaxed">{t("description")}</p>
      {view === "settings" && consent && (
        <p className="mt-3 text-xs text-muted-foreground" data-cookie-state>
          {consent.analytics ? t("enabled") : t("disabled")} {t("notice")}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {view === "settings" && consent?.analytics ? (
          <button type="button" data-cookie-withdraw onClick={() => answer(false)} className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-medium hover:bg-muted">
            {t("withdraw")}
          </button>
        ) : (
          <>
            <button type="button" data-cookie-accept onClick={() => answer(true)} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90">
              {t("accept")}
            </button>
            <button type="button" data-cookie-reject onClick={() => answer(false)} className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-medium hover:bg-muted">
              {t("reject")}
            </button>
          </>
        )}
        {view === "settings" && (
          <button type="button" onClick={() => setPreferencesOpen(false)} className="inline-flex min-h-11 items-center px-3 text-sm text-muted-foreground hover:text-foreground">
            {t("close")}
          </button>
        )}
      </div>
    </section>
  );
}

/** The footer's "Cookie preferences": opens the banner again. Only where there is something to choose. */
export function CookiePreferences({ className }: { className?: string }) {
  const t = useTranslations("cookies");
  if (!MEASUREMENT_ID) return null;
  return (
    <button type="button" data-cookie-preferences onClick={() => setPreferencesOpen(true)} className={className}>
      {t("preferences")}
    </button>
  );
}
