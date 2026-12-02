"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useContent } from "@/hooks/use-content";
import { landingActionHref, landingActionPrefetch } from "@/lib/landing-action";
import { localePath } from "@/lib/locale-routing";
import { config } from "@/lib/prototype-config";
import { openSaveWeb } from "@/lib/save-web";
import { BrandMark } from "./brand-mark";
import { LightLoop } from "./light-loop";
import { DISPLAY_H2 } from "./ui";

/**
 * The closing band, then the brand block "Built by TOKENWISE" (`brand-mark.tsx`) whole
 * above the footer — the reference landings end on their own letters the same way. Label
 * and destination of the band's action come from the `cta` pattern, as in the shared section.
 * Behind the band's words light ribbons sweep in a wave across the whole band (T-340's
 * `closing-light`, a Blender loop tinted by the palette; the founder's pick over the T-368 orb, T-374).
 */
export function CtaSection() {
  const t = useTranslations("cta");
  const saveT = useTranslations("saveWeb");
  const tryIt = config.patterns.landing?.tryIt === true;
  const locale = useLocale();
  const copy = useContent().cta;
  const action = landingActionHref(config.patterns);
  // A route is served per language; an anchor is the same on every document.
  const href = action && action.startsWith("/") ? localePath(locale, action) : action;

  return (
    <section id="cta" data-section="cta" data-stagger className="editorial-closing scroll-mt-24 relative mx-auto w-full max-w-6xl overflow-clip px-4 pb-6 pt-20 sm:pt-28">
      <div data-reveal className="editorial-band relative overflow-clip rounded-3xl px-6 py-14 text-center sm:px-12 sm:py-20">
        <LightLoop name="closing-light" marker="data-closing-light" className="editorial-light-band" />
        <h2 className={`${DISPLAY_H2} mx-auto`}>{copy?.title ?? t("title")}</h2>
        <p className="mx-auto mt-3 max-w-2xl text-balance text-muted-foreground sm:text-lg">{copy?.subtitle ?? t("subtitle")}</p>
        {href && (
          // The golden demo's closing action is "Save this web" too, as large as the hero's (2026-12-02).
          <Button asChild size="lg" data-cta className={`editorial-pill mt-8 rounded-full ${tryIt ? "h-14 px-8 text-base font-semibold" : "h-12 px-6 text-sm"}`}>
            <Link href={href} prefetch={landingActionPrefetch(action)} onClick={tryIt ? openSaveWeb : undefined}>
              {tryIt ? saveT("cta") : (copy?.label ?? t("action"))}
            </Link>
          </Button>
        )}
      </div>
      <BrandMark />
    </section>
  );
}
