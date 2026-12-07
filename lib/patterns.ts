import type { PatternId } from "./prototype-config";

/**
 * patterns.ts — what each pattern is actually made of, in this repo.
 *
 * This is the template-side half of the rule that a pattern flagged `useInTemplate: true`
 * in `patternRegistry/golden-app-template` must have real code behind it. A flag on a
 * pattern whose component was never ported is a promise the wizard cannot keep: the
 * customer ticks "map", the config enables `mapBase`, and nothing renders — silently,
 * because a missing optional slice looks exactly like a disabled feature.
 *
 * `tests/patterns.spec.ts` asserts every file listed here exists. It proves the code is
 * present, not that it is correct — the smoke suite does that part.
 *
 * The routed pages live under `app/[locale]/`. The identically-named files under
 * `app/(default)/` are one-line re-exports that put the default locale at the bare path
 * (`lib/locale-routing.ts`), so they are not listed separately: there is one module per
 * page and it is the one named here.
 */
export const PATTERN_IMPLEMENTATIONS: Record<PatternId, readonly string[]> = {
  landing: [
    "app/[locale]/page.tsx",
    "components/sections/hero.tsx",
    "components/sections/hero-image-controls.tsx",
    "hooks/use-hero-image.ts",
    "lib/hero-image.ts",
    "lib/hero-overlay.ts",
    "public/hero-image.json",
    "components/sections/features.tsx",
    "components/sections/faq.tsx",
    "lib/icons.ts",
    "components/sections/product-preview.tsx",
    "components/sections/how-it-works.tsx",
    "lib/faq-jsonld.ts",
    // The editorial presentation (default since 2026-10-26): the same sections, laid out as
    // one long page in display typography. Rules in lib/editorial.ts, styles beside them.
    "components/editorial/registry.ts",
    "components/editorial/editorial.css",
    "components/editorial/ui.tsx",
    "components/editorial/hero.tsx",
    "components/editorial/features.tsx",
    "components/editorial/how-it-works.tsx",
    "components/editorial/faq.tsx",
    "components/editorial/cta.tsx",
    "components/editorial/brand-mark.tsx",
    "components/editorial/strip.tsx",
    "lib/editorial.ts",
    "lib/showcase.ts",
    "public/showcase/factory-web.webp",
  ],
  dashboard: ["app/[locale]/dashboard/page.tsx", "components/dashboard/stats.tsx", "lib/kpi.ts"],
  authGoogle: [
    "contexts/auth-context.tsx",
    "components/auth/auth-guard.tsx",
    "app/[locale]/login/page.tsx",
  ],
  cta: ["components/sections/cta.tsx"],
  useCases: ["components/sections/use-cases.tsx"],
  comparison: ["components/sections/comparison.tsx"],
  services: ["components/sections/services.tsx", "lib/business-sections.ts"],
  team: ["components/sections/team.tsx", "lib/business-sections.ts"],
  locations: ["components/sections/locations.tsx", "lib/business-sections.ts"],
  logos: ["components/sections/logos.tsx", "lib/business-sections.ts"],
  contactForm: [
    "components/sections/contact.tsx",
    "lib/owner-contact.ts",
    "hooks/use-owner-role.ts",
    "hooks/use-owner-card.ts",
    "components/owner/owner-card-dialog.tsx",
    "public/owner-contact.json",
    "lib/messages.ts",
    "hooks/use-inbox.ts",
    "app/[locale]/messages/page.tsx",
    "components/owner/owner-links.tsx",
  ],
  dataGrid: [
    "components/patterns/data-grid/index.tsx",
    "components/patterns/data-grid/record-dialog.tsx",
    "components/ui/dialog.tsx",
    "hooks/use-records.ts",
    "lib/records.ts",
    "lib/records-firestore.ts",
    "components/patterns/data-grid/board.tsx",
    "lib/board.ts",
  ],
  listings: [
    "components/sections/listings.tsx",
    "lib/listings.ts",
    "lib/listing-inquiry.ts",
  ],
  blog: [
    "components/sections/blog.tsx",
    "components/blog/article.tsx",
    "app/[locale]/blog/[slug]/page.tsx",
    "lib/blog.ts",
  ],
  mapBase: ["components/patterns/map-base/index.tsx"],
};
