"use client";

import type { CSSProperties } from "react";
import { useContent } from "@/hooks/use-content";
import { initials } from "@/lib/business-sections";
import { DISPLAY_H2 } from "@/components/editorial/ui";

/**
 * The team (pattern `team`, founder 2026-12-07): a card per person — a monogram in the palette's
 * accent, the name, the role and one line. No photographs: the template has none of anybody, and
 * a stock face would be a person who is not on the team.
 */
export function TeamSection() {
  const copy = useContent().team;
  if (!copy) return null; // zod requires the copy whenever this section is enabled

  return (
    <section id="team" data-section="team" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 sm:py-28">
      <div className="flex flex-col items-start gap-4">
        <h2 className={DISPLAY_H2}>{copy.heading}</h2>
        {copy.intro && <p className="max-w-2xl text-muted-foreground sm:text-lg">{copy.intro}</p>}
      </div>
      <ul data-stagger className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {copy.members.map((member, i) => (
          <li
            key={i}
            data-member={i}
            data-reveal
            style={{ "--i": i } as CSSProperties}
            className="editorial-card flex flex-col rounded-2xl border bg-card p-6"
          >
            <span
              aria-hidden
              data-monogram
              className="flex size-14 items-center justify-center rounded-full bg-primary/15 text-lg font-semibold tracking-wide text-primary ring-1 ring-primary/30"
            >
              {initials(member.name)}
            </span>
            <h3 className="mt-5 text-lg font-medium leading-snug">{member.name}</h3>
            <p className="mt-1 text-sm text-primary">{member.role}</p>
            <p className="mt-3 text-sm text-muted-foreground">{member.bio}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
