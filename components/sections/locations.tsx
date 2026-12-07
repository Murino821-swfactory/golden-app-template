"use client";

import type { CSSProperties } from "react";
import { MapPin } from "lucide-react";
import { useContent } from "@/hooks/use-content";
import { mapsHref } from "@/lib/business-sections";
import { DISPLAY_H2 } from "@/components/editorial/ui";

/**
 * Where to find the business (pattern `locations`, founder 2026-12-07): each place with its
 * address, opening hours and a link that opens the address in a map app. Nothing is loaded from a
 * map service with the page — the link is a plain address, so the page stays console-clean and
 * light, and a customer who rewrites the address moves the link with it.
 */
export function LocationsSection() {
  const copy = useContent().locations;
  if (!copy) return null; // zod requires the copy whenever this section is enabled

  return (
    <section id="locations" data-section="locations" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 sm:py-28">
      <div className="flex flex-col items-start gap-4">
        <h2 className={DISPLAY_H2}>{copy.heading}</h2>
        {copy.intro && <p className="max-w-2xl text-muted-foreground sm:text-lg">{copy.intro}</p>}
      </div>
      <ul data-stagger className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {copy.places.map((place, i) => (
          <li
            key={i}
            data-place={i}
            data-reveal
            style={{ "--i": i } as CSSProperties}
            className="editorial-card flex flex-col rounded-2xl border bg-card p-6 sm:p-7"
          >
            <h3 className="text-xl font-medium leading-snug tracking-tight">{place.name}</h3>
            <address className="mt-3 text-sm not-italic text-muted-foreground sm:text-base">{place.address}</address>
            <ul className="mt-5 space-y-1 border-t border-border pt-5 text-sm tabular-nums">
              {place.hours.map((line, j) => (
                <li key={j}>{line}</li>
              ))}
            </ul>
            <a
              href={mapsHref(place.address)}
              target="_blank"
              rel="noopener noreferrer"
              data-place-map
              className="mt-auto inline-flex min-h-11 items-center gap-2 pt-6 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              <MapPin aria-hidden className="size-4" />
              {copy.mapLabel}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
