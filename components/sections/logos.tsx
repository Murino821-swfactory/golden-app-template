"use client";

import { useContent } from "@/hooks/use-content";
import { wordmarkStyle, type WordmarkStyle } from "@/lib/business-sections";
import { cn } from "@/lib/utils";
import { DISPLAY_H2 } from "@/components/editorial/ui";

/** Each look is type alone, in the page's own tokens, so "Change colour" and the font follow. */
const WORDMARK_CLASS: Record<WordmarkStyle, string> = {
  caps: "uppercase font-semibold tracking-[0.18em]",
  serif: "font-serif italic text-xl",
  heavy: "font-black tracking-tight text-xl",
  spaced: "uppercase font-light tracking-[0.35em]",
};

/**
 * Partners and clients (pattern `logos`, founder 2026-12-07): a wall of their names set as
 * wordmarks, quiet until pointed at. Names, not pictures: the template has nobody's logo, and the
 * demo's partners are numbered placeholders, never a real company.
 */
export function LogosSection() {
  const copy = useContent().logos;
  if (!copy) return null; // zod requires the copy whenever this section is enabled

  return (
    <section id="logos" data-section="logos" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 sm:py-28">
      <div className="flex flex-col items-start gap-4">
        <h2 className={DISPLAY_H2}>{copy.heading}</h2>
        {copy.intro && <p className="max-w-2xl text-muted-foreground sm:text-lg">{copy.intro}</p>}
      </div>
      <ul className="mt-10 grid grid-cols-2 gap-px overflow-clip rounded-2xl border bg-border sm:grid-cols-3 lg:grid-cols-4">
        {copy.items.map((name, i) => (
          <li
            key={i}
            data-logo={i}
            data-logo-style={wordmarkStyle(i)}
            className="flex min-h-24 items-center justify-center bg-card px-4 py-6 text-center text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className={cn("text-base", WORDMARK_CLASS[wordmarkStyle(i)])}>{name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
