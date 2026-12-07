"use client";

import type { CSSProperties } from "react";
import { useContent, useShownConfig } from "@/hooks/use-content";
import { DISPLAY_H2 } from "@/components/editorial/ui";

/**
 * Services (pattern `services`, founder 2026-12-07): what the business does, a card per service
 * with what it includes, and one link to the contact form when the page has one. No prices — the
 * template never makes one up (pricing stays locked for that reason).
 */
export function ServicesSection() {
  const copy = useContent().services;
  const sections = useShownConfig().patterns.landing?.sections ?? [];
  if (!copy) return null; // zod requires the copy whenever this section is enabled

  return (
    <section id="services" data-section="services" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 sm:py-28">
      <div className="flex flex-col items-start gap-4">
        <h2 className={DISPLAY_H2}>{copy.heading}</h2>
        {copy.intro && <p className="max-w-2xl text-muted-foreground sm:text-lg">{copy.intro}</p>}
      </div>
      <ul data-stagger className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {copy.items.map((item, i) => (
          <li
            key={i}
            data-service={i}
            data-reveal
            style={{ "--i": i } as CSSProperties}
            className="editorial-card flex flex-col rounded-2xl border bg-card p-6 sm:p-7"
          >
            <span aria-hidden className="text-sm font-medium tabular-nums text-primary">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="mt-4 text-balance text-xl font-medium leading-snug tracking-tight">{item.title}</h3>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">{item.summary}</p>
            <ul className="mt-5 space-y-2 border-t border-border pt-5 text-sm">
              {item.includes.map((line, j) => (
                <li key={j} className="flex gap-2">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {sections.includes("contact") && (
        <a href="#contact" data-services-ask className="mt-8 inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">
          {copy.askLabel}
        </a>
      )}
    </section>
  );
}
