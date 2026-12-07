# CLAUDE.md — Golden App Template

Context file for AI agents implementing prototypes. **READ THIS FIRST, DO NOT EXPLORE.**

> **Staleness warning (2026-09-17).** Most of the recipes below were written for the era
> when a Developer agent wrote code into this template per customer. That agent was
> removed in Wave 2 (2026-09-14): a prototype is now **assembled** from
> `prototype.config.json`, and no model writes code here at all. Treat the recipes as
> history until they are rewritten. What is current: the structure table, the config
> contract, the theming section and the commands.

## Quick Reference — Which Files to Edit

| Feature Type | Files to Change |
|-------------|-----------------|
| App name (footer, title) | `prototype.config.json` → `appName` — **never** `messages/en.json`. The header shows tokenwise.sk's logo, not the app name (founder, 2026-09-28) |
| Landing copy (headline, features) | `prototype.config.json` → `content.<locale>.landing` |
| Chrome text (Sign in, Dashboard…) | `messages/<locale>.json` |
| Which sections render | `prototype.config.json` → `patterns.landing.sections` |
| How the landing reads (editorial / story / document), its typeface | `prototype.config.json` → `patterns.landing.presentation` (omit = `editorial`), `patterns.landing.font` (omit = `inter`) — see "The editorial presentation" below |
| Eyebrow pill and manifesto | `prototype.config.json` → `content.<locale>.landing.eyebrow`, `.manifesto` (optional copy the content call writes) |
| Colour palette | `prototype.config.json` → `theme.colorScheme` (and `packages/shared-ui/src/theming/color-schemes.ts` for the thirty-one palettes and the rule; the golden demo opens on `tokenwise`, tokenwise.sk's own, since 2026-12-03) |
| Dark or light — the visitor's switch, and the side a first visit opens on | the header's switch in `packages/shared-ui` (`AppearanceSwitcher`, `appearanceStore`, `cssBlocksForBothAppearances`); `prototype.config.json` → `theme.appearance` (omit = `dark`); `lib/theme-appearance.ts` — see "Dark and light" under "Tailwind Colors" |
| Header (logo, colour, font, dark/light, button look, image transparency, image veil, language, cart, user) | `packages/shared-ui` — **one PR changes tokenwise.sk and every prototype**; bump its version. `components/layout/header.tsx` is only the adapter |
| The look of the landing's action — the CTA button (glow, block, glass, orbit, marker) and its answer to the click | `prototype.config.json` → `theme.button` (omit = glow); the looks in `packages/shared-ui/buttons.css` and `src/theming/button-styles.ts`, the click in `src/theming/action-press.ts`; the action itself is whatever carries `data-cta` — see "The look of the landing's action" below |
| How transparent the hero's picture is (a header button, 0 to 100 % in tens; founder 2026-11-25) | `packages/shared-ui/src/theming/image-transparency.ts` (steps), `ImageTransparencySwitcher.tsx`, `imageTransparencyStore`; the fade itself is `components/editorial/stage.css` (`.editorial-film::before`, keyed by `html[data-image-transparency]`); texts `imageTransparency`, `changeImageTransparencyLabel` in all 8 bundles; tests `tests/image-transparency.spec.ts` |
| "Insert my brand" — the customer's palette, typeface, button look, picture and logo from one image (founder, 2026-11-27) | Config: `prototype.config.json` → `theme.brand` (`colors` 2–19 hex, `image {src, placement, frame}`, `logo`, `logoOnLight`, `display {weight, tracking, emphasis}`; the content call leaves it out) → `cssBlocksForBrand` in `packages/shared-ui` (`html[data-scheme="brand"]`, same rule and AA gate as the built-in palettes), `app/shell.tsx`, `hero.tsx` (logo above the headline — the header keeps tokenwise.sk's), `editorial.css`. The demo's fifth pad key "My brand": `lib/brand-extract.ts` (pure: palette, headline glyphs matched against the ten faces, key visual, cut-out), `lib/brand-try.ts` (in the browser, nothing sent or stored until "Save this web", which keeps the picture and logo too — `showSavedBrand` puts a saved brand back), `try-it.tsx`; texts `landing.tryBrand*` in all 8 bundles; tests `tests/brand-extract.spec.ts`, `tests/brand-try.spec.ts` |
| A customer's texts on the golden demo — a preview link `?preview=<token>` shows the words the model wrote in the demo's own structure, no build (founder, 2026-11-27) | `lib/customer-texts.ts` (pure rules + store, like `brand-try.ts`), `hooks/use-content.ts` (`useShownConfig`, `useContent`, `useEntityFields`, `useAppName`), `components/editorial/customer-texts.tsx` (loader), `components/app-name.tsx`, `app/shell.tsx` (bootstrap + loader, `tryIt` only), `app/globals.css` (unseen while loading, 8 s at most); the words come from `NEXT_PUBLIC_PREVIEW_API` (default `/api/prototype-preview/<token>`, factory-web) — see "A customer's texts on the golden demo"; tests `tests/customer-texts-logic.spec.ts`, `tests/customer-texts.spec.ts` |
| "Save this web" — the golden demo kept under the visitor's account: the action in sight from the first moment, a dialog (what is kept, the terms, e-mails asked for), the Google sign-in on the page, the save and the customer portal; "Get started" opens the same dialog (founder, 2026-12-01; it replaced "Want this page" of 2026-11-27/29). Since 2026-12-02 the hero's and closing band's action IS "Save this web" (larger, no floating button), and the header's sign-in figure and a message from tokenwise.sk's chat (`SAVE_WEB_MESSAGE`) open the dialog too. Since 2026-12-03 the customer's own web, opened signed in, saves a new version at once (`saveRoute`, `sendVersion`, `VersionNote`) | `lib/save-web.ts` (pure: the visitor's edits, the look, what is sent, the dialog's table, the two halves of the save, the save put aside for a redirect), `components/editorial/save-web.tsx` (mounted by `app/shell.tsx`, `tryIt` only), `hero.tsx` and `cta.tsx` (`openSaveWeb` on the action), edits recorded by `lib/text-edit.ts` `restore` and `EditableText`, a saved look back through `customer-texts.tsx` (`data-look-saved`; the tour stops); texts `saveWeb` in all 8 bundles; the save and the portal are factory-web's — see "Save this web"; tests `tests/save-web-logic.spec.ts`, `tests/save-web.spec.ts` |
| The gallery — the features section's cards take the customer's own photos above their words, "Add photos" adds tiles after the cards, "Save this web" keeps the photos (founder, 2026-12-03) | `lib/gallery.ts` (pure: what may be put in, cards and tiles, what a save uploads and sends, a saved web's gallery back; the store), `lib/gallery-photo.ts` (made smaller in the browser, WebP), `lib/gallery-upload.ts` (Firebase Storage, loaded only by the save), `components/editorial/features.tsx`, `save-web.tsx` (`upload`), `customer-texts.tsx` (a saved web's `gallery`), `stage.css`; texts `landing.gallery*`, `saveWeb.keepsPictures` in all 8 bundles; tests `tests/gallery-logic.spec.ts`, `tests/gallery.spec.ts`, `tests/save-web-logic.spec.ts`, `tests/save-web.spec.ts` — see "The gallery" |
| The hero in sectors — on the golden demo the hero's logo, headline, lead, action, picture and control panel are cells of one 12-column grid the visitor arranges with the mouse (pad key "Arrange"): they snap to the grid, step aside or are pushed down, four may be hidden, the layout can be reset; a phone stacks them in the same order; "Save this web" keeps the layout (founder, 2026-12-03) | `lib/hero-layout.ts` (pure: defaults, drop, step aside, push, hide/show, keyboard, rows with the spacer before the panel, snapping, what is saved and read back), `lib/hero-arrange.ts` (the store: arranging, the layout, `toSave`, `show`), `components/editorial/hero-arrange.tsx` (`HeroGrid`: the grid, the drag, the handles, the dock), `hero.tsx` (`tryIt` only — a customer's page keeps the old hero), `try-it.tsx` (`data-try='arrange'`, from 768px), `stage.css` ("The hero in sectors"), `save-web.ts` (`SavedLook.hero`), `customer-texts.tsx` (a saved layout back); texts `landing.tryArrange*`, `landing.heroSectors` in all 8 bundles; factory-web keeps `look.hero` (`preview-want.ts` `wantedHero`); tests `tests/hero-layout-logic.spec.ts`, `tests/hero-arrange.spec.ts` — see "The hero in sectors" |
| The golden demo's controls — the visual editor: one floating toolbar (Edit page, Change image, Change texts, Look, My brand, Arrange, Add photos, Save web, undo/redo, Desktop/Tablet/Mobile), an inspector panel for a selected element and the "Look" panel with the page's six looks (colour, font, dark/light, the action's look, the picture's transparency and veil — not in the golden demo's header, 2026-12-07); edits are bounded data saved with the web as `look.visual` (2026-12-07, it replaced the control pad, the bars, the cards' own keys and the dock) | `components/editorial/visual-editor.tsx` + `.css`, `lib/visual-edits.ts` (pure: sanitize, targets, apply), `lib/editor-note.ts` (the line beside the keys), `patterns.landing.visualEdits` (a generated page's edits); factory-web keeps `look.visual` (`preview-want.ts` `wantedVisual`); texts `visualEditor` in all 8 bundles; tests `tests/visual-editor.spec.ts`, `tests/visual-edits-logic.spec.ts`, the suites through `tests/visual-editor-keys.ts` — see "The visual editor" |
| Whether the veil lies over the hero's picture (a header button right after the transparency's, on/off, first visit on; founder 2026-11-26: "turns the layer used today on and off; it does not touch the transparency") | `packages/shared-ui/src/theming/image-veil.ts`, `ImageVeilSwitcher.tsx`, `imageVeilStore`; the rule is `components/editorial/stage.css` (`html[data-image-veil="off"] … .editorial-film::after`: only the bottom strip's fade from 80 % is left, as the AI hero image's); texts `imageVeil`, `changeImageVeilLabel`, `imageVeilOn`, `imageVeilOff` in all 8 bundles; tests `tests/image-veil.spec.ts`, `packages/shared-ui/test/image-veil.test.ts` |
| Custom section | Create in `components/sections/`, register in `app/[locale]/page.tsx`; an editorial form of a section goes in `components/editorial/` and `EDITORIAL_SECTIONS` |
| Landing CTA destination | `lib/landing-action.ts`: hero and closing CTA use `patterns.cta.href`; otherwise a rendered contact section, enabled auth or dashboard. With no next step they render no action link. On the golden demo (`tryIt`) the action still names `/login` but opens "Save this web" (`openSaveWeb`, 2026-12-01). The action's `<Link>` prefetches only `/login` (`landingActionPrefetch`): Next.js would otherwise download the dashboard's Firebase (~0.7 MB) on the landing for every visitor. `lib/prototype-config.ts` validates hrefs: only the exported `/`, `/login`, `/dashboard`, `/messages` routes, rendered section/chapter anchors, or absolute HTTP(S) URLs. Every section owns its stable section id with a scroll offset; `LandingStory` also owns `chapter-<section>` aliases. |
| AI hero background (buttons, overlay) | `components/sections/hero-image-controls.tsx`, `lib/hero-image.ts`, `lib/hero-overlay.ts` — see "The AI hero image" below; `placement: "object"` draws it beside the words in the editorial hero |
| Grid data (per visitor) | `lib/records.ts` (rules), `lib/records-firestore.ts` (writes), `hooks/use-records.ts` — see "Data: every visitor's own sandbox" |
| Owner card + inbox | `lib/owner-contact.ts`, `hooks/use-owner-role.ts`, `app/[locale]/messages/page.tsx` — see "Owner card and inbox" |
| "Edit texts" (copy rewrite) | `components/sections/copy-rewrite-panel.tsx`, `hooks/use-copy-rewrite.ts`, `lib/copy-rewrite.ts` — see "Copy rewrite" |
| Story chapters, use cases and comparison | `components/sections/landing-story.tsx`, `use-cases.tsx`, `comparison.tsx`; patterns and localized copy in `lib/prototype-config.ts` |
| SEO / GEO | `lib/seo.ts`, `app/robots.ts`, `app/sitemap.ts`, `scripts/build-discovery.ts`; `NEXT_PUBLIC_SITE_ORIGIN` comes from the publisher |
| New landing sections | `components/sections/how-it-works.tsx`, `faq.tsx` (+ `lib/faq-jsonld.ts`), `product-preview.tsx` (in the hero) |
| Light loops (Blender renders behind the hero and the closing band), running frame edge | `public/motion/`, `components/editorial/light-loop.tsx`, `editorial.css` `.editorial-light` / `.editorial-run` — see "The editorial presentation" |
| Which hero backlight loop a prototype wears (T-350 library of 6–8 seamless Blender loops, grey light on black, €0 per project) | `prototype.config.json` → `patterns.landing.motion` — one of `stage-field` (default), `pulse-ring`, `orbit-tiles`, `horizon-sweep`, `data-lines` (`HERO_LOOPS` in `lib/editorial.ts`); finished assets in `public/motion/` — their Blender scenes left the template on 2026-11-22 (git history) |
| The hero film (T-460): real footage across the first screen instead of the backlight; the visitor's "Change image" / "Change texts" buttons | `prototype.config.json` → `patterns.landing.film` (one of the fifteen films of the asset database, `HERO_ASSETS` in `lib/hero-film.ts` — "Change image" walks all of it: the factory's footage and ten business scenes), `patterns.landing.tryIt`; `components/editorial/hero-film.tsx`, `try-it.tsx`, `hero.tsx`, `features.tsx`, `stage.css` (`.editorial-film`, `.editorial-try`, `.editorial-dock`), `lib/text-edit.ts` ("Change texts" on the whole page), `scripts/prune-film.mjs`, `public/film/` — see "The editorial presentation", fifth round. The content call never sets either key |
| The golden demo's tour of looks — each new section scrolled into by hand wears another palette, font, dark/light, action look and picture transparency, never another language (founder 2026-11-26) | `components/editorial/look-tour.tsx` (when), `lib/look-tour.ts` (which look), shared-ui `showLook` (shown, not stored; 0.12.0); mounted by `app/[locale]/page.tsx` for a `tryIt` config only — see "The golden demo's tour of looks" |
| The stage — the editorial page's motion scene (T-368 → T-369): backlight, device card, bright panel, phone files; the close keeps the T-340 ribbons | `components/editorial/stage.css`, `light-loop.tsx`, `lib/editorial.ts`, `public/motion/stage-*`, `closing-light*` — see "The editorial presentation", third and fourth rounds |
| Showcase strip (tokenwise's products, fixed on every prototype) | `lib/showcase.ts`, `components/editorial/strip.tsx`, `public/showcase/` — see "The editorial presentation" |
| Idea chat (floating launcher → a task for the owner) | `components/idea-chat.tsx`, `lib/idea-chat.ts`; texts `ideaChat` in all 8 bundles — see "Idea chat" |
| Offers catalogue (`listings`) | `components/sections/listings.tsx`, `lib/listings.ts`, `lib/listing-inquiry.ts` — see "Listings, required patterns, phone and profile" |
| Blog (`blog`) — article cards on the landing, every article on its own page `/blog/<slug>` in every language (founder, 2026-12-03) | Config: `patterns.blog.articles[] {slug, date}` + `content.<locale>.blog {heading, intro, articles.<slug> {title, excerpt, body[]}}`; `components/sections/blog.tsx`, `components/blog/article.tsx`, `app/[locale]/blog/[slug]/page.tsx` (+ the `(default)` re-export), `lib/blog.ts` (pure), `lib/seo.ts` (`articleMetadata`, `articleJsonLd`, sitemap, llms.txt); texts `blog` in all 8 bundles — see "The blog" |
| Services, team, places and partners (`services`, `team`, `locations`, `logos`) — four business sections, each a pattern and a landing section at once with nothing to configure, every word copy (founder, 2026-12-07) | Config: `patterns.<id>: {}` + `content.<locale>.services {heading, intro, items[] {title, summary, includes[]}, askLabel}`, `.team {heading, intro, members[] {name, role, bio}}`, `.locations {heading, intro, places[] {name, address, hours[]}, mapLabel}`, `.logos {heading, intro, items[]}`; `components/sections/{services,team,locations,logos}.tsx`, `lib/business-sections.ts` (pure: initials, the map link, the wordmarks' looks); no texts in the bundles — see "The business sections" |
| Google Analytics 4 behind the visitor's consent — a banner, "Cookie preferences" in the footer, the clicks that are told (founder, 2026-12-07) | Build env `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` (none = nothing asked, nothing loaded); `lib/analytics.ts` (pure: the consent record shared with tokenwise.sk, the banner's state, what a click tells, the cookies a withdrawal removes; in the browser: gtag.js after an accept only), `components/cookie-consent.tsx` (mounted by `app/shell.tsx`; `CookiePreferences` in the footer), `trackEvent("generate_lead")` in `components/sections/contact.tsx`; texts `cookies` in all 8 bundles — see "Analytics behind consent" |
| Google sign-in (popup in the tap, in-app escape, redirect fallback) | `contexts/auth-context.tsx`, `app/[locale]/login/page.tsx`, `lib/sign-in-policy.ts`, `lib/auth-browser.ts` — see "Google sign-in"; MUST pattern in sw-factory `docs/factory/GOOGLE_SIGN_IN.md` |

## Critical Rules for Fast Implementation

1. **DO NOT read files for context** — everything you need is in this CLAUDE.md
2. **DO NOT run `find`, `grep`, or `ls`** — the structure is documented below
3. **Read a file ONLY when you're about to edit it** — one read, one edit
4. **Batch all changes to a file in ONE Edit call** — no read-edit-read-edit loops

## Test-driven — every change starts with a failing test (founder rule, 2026-10-18)

This template is developed **test-first** (golden product rule 7, sw-factory
`docs/GOLDEN_PRODUCT_RULES.md`):

1. **Red** — write the test for the missing behaviour (a bug fix: a test that reproduces the
   bug) and run it; it must fail for that reason. Pure logic → a browser-free spec
   (`tests/*-logic.spec.ts` pattern) or `packages/*/test`; page behaviour → Playwright.
2. **Green** — the minimum code that makes it pass.
3. **Refactor** — clean up with the suite green.

The PR shows the test next to the code it drives and says it failed before the change.

**Permanent baseline (golden product rule 6):** colour choice, font choice, language choice
and Google sign-in, all from `packages/shared-ui`. Their tests — `tests/header.spec.ts`
(colour, sign-in control), `tests/shared-header.spec.ts` (font), `tests/locale.spec.ts`
(language), `tests/smoke.spec.ts` (sign-in page) — are never skipped, weakened or deleted to
make a change pass; they change only with a founder decision.

## The config splits in two — learn this before editing anything

`prototype.config.json` has two halves, divided by ONE question: *does this value change
when the language changes?*

| | What | Written |
|---|---|---|
| `patterns` | what the prototype **is** — which patterns, which sections, entity field keys and types, map centre | once, whatever the language |
| `content.<locale>` | what it **says** — headline, labels, meta description | once per language |

So an entity's `fields[].key` and `.type` are in `patterns`, and that field's human label
is in `content.<locale>.dataGrid.fieldLabels`. Components get copy from `useContent()` and
merged grid fields from `useEntityFields()` (`hooks/use-content.ts`), both of which read
`useLocale()` — so nothing needs editing when a build ships more than one language.

A pattern is enabled iff its **`patterns`** slice exists. zod then requires the matching
content slice in **every** declared locale, so a language can never be offered and then
render blank.

New customer creation uses `npm run validate:config -- --production` before building.
`parseProductionPrototypeConfig` requires customer text for every rendered section and
pattern in every locale, rejects blank text and unsupported placeholder sections, and
checks records/auth/dashboard dependencies and unique field keys. Copy requirements are
published as `productionValidation`, `menu.sections.requiredCopy` and
`menu.requiredPatternCopy` by `npm run schema`; keep the committed schema in sync.
The usual parser stays compatible with local starter fixtures and archived prototypes.
Field/KPI labels and sample values are JSON own properties (`Object.hasOwn`); inherited
JavaScript properties such as `constructor` never satisfy a required label or sample value.
Tests: `tests/production-copy.spec.ts`; cross-repo decision:
[prototype content delivery](https://github.com/Murino821-swfactory/sw-factory/blob/main/docs/decisions/2026-10-08-prototype-content-delivery.md).

Configs written before the split (copy inside `patterns`, no `locales`/`content`) are
still accepted: `migrateLegacyConfig` lifts them into `content.en`. That adapter exists
only for the window before the harness is deployed — do not write new configs in the old
shape.

## Tech Stack (Golden Stack)

- **Framework:** Next.js 16, App Router, static export (`output: 'export'`)
- **Language:** TypeScript strict
- **Styling:** Tailwind CSS 4 + shadcn/ui + Radix primitives
- **Auth:** Firebase Authentication (Google Sign-In) — already implemented
- **Database:** Cloud Firestore — use `getCollectionPath()` for demo namespacing
- **i18n:** next-intl, **routed** — one document per declared language. The bundles in
  `messages/<locale>.json` are chrome only (Sign in, Dashboard, Loading); the customer's
  own words — app name, headline, features, CTA label — live in `prototype.config.json`.
  Mixing the two is how every prototype ended up with "Golden App" in its header while its
  `<title>` was correct. See "Languages and routing" below for which URL serves which.

## Project Structure (MEMORIZE — DO NOT EXPLORE)

```
app/
  shell.tsx              # The <html> document, in one language — both root layouts render it
  (default)/             # The BARE path: /, /login, /dashboard — the default locale
    layout.tsx           #   root layout #1
    page.tsx             #   one-line re-exports of the [locale] modules
  [locale]/              # The prefixed languages: /sk, /sk/login, /sk/dashboard
    layout.tsx           #   root layout #2 + generateStaticParams
    page.tsx             # Landing page — renders sections from SECTION_REGISTRY
    login/page.tsx       # Login page (already implemented)
    dashboard/page.tsx   # Signed-in page — blocks appear per prototype.config.json
    messages/page.tsx    # The owner's inbox (contact-form messages), owner/founder only
components/
  sections/              # Landing sections: hero, features, howItWorks, pricing, testimonials, faq, contact, cta
                         #   + hero-image-controls.tsx (creator/founder buttons under the hero)
                         #   + product-preview.tsx (sample records drawn in the hero)
  editorial/             # The editorial presentation (default): hero, features, how-it-works, faq, cta,
                         #   ui.tsx (Eyebrow, Numeral, DisplayText, TwoTone, Words), registry.ts, editorial.css
  patterns/data-grid/    # The grid: index.tsx, record-dialog.tsx (add/edit), board.tsx (boardBy view)
  dashboard/stats.tsx    # KPI cards (patterns.dashboard.kpis, or total + this month)
  owner/                 # owner-card-dialog.tsx (edit the public card), owner-links.tsx (dashboard)
  features/              # Pre-built feature components (checkin-toggle, streak-counter, calendar-grid)
  ui/                    # shadcn components (button, card, input, skeleton)
  auth/auth-guard.tsx    # Protects routes, redirects to /login
  layout/                # header.tsx (adapter → @tokenwise/shared-ui), footer.tsx
hooks/
  use-auth.ts            # useAuth() → { user, loading, prepareSignIn, signInWithGoogle → SignInOutcome, signOut, getIdToken }
  use-hero-image.ts      # the hero background + the creator's/founder's controls state
lib/
  editorial.ts           # pure rules of the editorial page: bentoSpan, splitDisplay, heroObjectKind, heroNamePlacement
  firebase.ts            # getCollectionPath(), getFirestoreInstance(), ensureAuthPersistence()
  sign-in-policy.ts      # pure: popupFailureAction, isSameSiteAuthDomain, SignInOutcome
  auth-browser.ts        # in-app browser detection (TikTok, Android WebView) and the escape to Safari/Chrome
  records.ts             # grid rules, pure: sandbox paths, batch ops, validation, filter, sort
  records-firestore.ts   # the only place record ops touch Firestore (batch, first-seed transaction)
  owner-contact.ts       # owner card: parse, links, /api/prototype-owner-contact client
  messages.ts            # inbox: parse a message, which view to show
  kpi.ts, board.ts       # dashboard numbers; records grouped by a select field
  icons.ts               # ICON_IDS → Lucide components
  faq-jsonld.ts          # FAQPage JSON-LD, `<` escaped
  utils.ts               # cn() for className merging
messages/
  en.json + 7 more       # Chrome text, one bundle per id in LOCALES (en sk cs de pl hu fr es)
types/
  index.ts               # User, DemoConfig interfaces
```

## Implementation Recipes

### Recipe 1: Add Interactive Feature to Hero Section

**Files to modify:** `components/sections/hero.tsx`, `messages/en.json`

```tsx
// In hero.tsx — add imports at top:
import { CheckinToggle } from "@/components/features/checkin-toggle";
import { StreakCounter } from "@/components/features/streak-counter";

// In hero.tsx — add JSX after the Button:
{/* PROTOTYPE: Your feature UI here */}
<CheckinToggle
  pillars={["work", "health", "relationships"]}
  onCheckin={(pillar) => console.log(`Checked in: ${pillar}`)}
/>
<StreakCounter currentStreak={7} />
```

### Recipe 2: Add Firestore Data (e.g., Check-ins)

**Files to modify:** `lib/firebase.ts` (add functions), `hooks/use-checkin.ts` (create)

```tsx
// In lib/firebase.ts — add at bottom:
import { doc, setDoc, getDoc, collection, query, where, getDocs, serverTimestamp } from "firebase/firestore";

export async function saveCheckin(userId: string, pillar: string): Promise<void> {
  const path = getCollectionPath("checkins");
  const docId = `${userId}_${pillar}_${new Date().toISOString().slice(0, 10)}`;
  await setDoc(doc(getFirestoreInstance(), path, docId), {
    userId,
    pillar,
    timestamp: serverTimestamp(),
  });
}

export async function getCheckins(userId: string, since: Date): Promise<unknown[]> {
  const path = getCollectionPath("checkins");
  const q = query(
    collection(getFirestoreInstance(), path),
    where("userId", "==", userId),
    where("timestamp", ">=", since)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
```

```tsx
// Create hooks/use-checkin.ts:
"use client";
import { useState, useEffect } from "react";
import { useAuth } from "./use-auth";
import { saveCheckin, getCheckins } from "@/lib/firebase";

export function useCheckin() {
  const { user } = useAuth();
  const [checkins, setCheckins] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const since = new Date();
    since.setDate(since.getDate() - 30);
    getCheckins(user.uid, since).then(setCheckins).finally(() => setLoading(false));
  }, [user]);

  const checkin = async (pillar: string) => {
    if (!user) return;
    await saveCheckin(user.uid, pillar);
    setCheckins((prev) => [...prev, { pillar, timestamp: new Date() }]);
  };

  return { checkins, checkin, loading };
}
```

### Recipe 3: Add New Section

**Files to modify:** `components/sections/new-section.tsx` (create), `app/[locale]/page.tsx`, every `messages/*.json`

1. Create component in `components/sections/`:
```tsx
"use client";
import { useTranslations } from "next-intl";

export function NewSection() {
  const t = useTranslations("newSection");
  return (
    <section data-section="newSection" className="mx-auto max-w-5xl px-4 py-16">
      <h2 className="text-3xl font-semibold">{t("title")}</h2>
    </section>
  );
}
```

2. In `app/[locale]/page.tsx` — add to SECTION_REGISTRY:
```tsx
import { NewSection } from "@/components/sections/new-section";
// In SECTION_REGISTRY:
newSection: NewSection,
```

3. In `lib/prototype-config.ts` — add the id to `SECTION_IDS`. It is a closed enum on
   purpose: a section id nothing renders must fail the build, not render nothing. Then run
   `npm run schema` so the harness asks for the same set (CI fails if you forget).

4. In **every** `messages/*.json` — add the key. `tests/locale.spec.ts` fails if one
   bundle carries a key another does not; a missing key renders the raw key path on a
   customer's page.
```json
"newSection": {
  "title": "New Section Title"
}
```

### Recipe 4: Protect a Page with Auth

**Files to modify:** target page only

```tsx
// Wrap page content with AuthGuard:
import { AuthGuard } from "@/components/auth/auth-guard";

export default function ProtectedPage() {
  return (
    <AuthGuard>
      {/* Your protected content */}
    </AuthGuard>
  );
}
```

### Recipe 5: Update Landing Copy

**Files to modify:** `prototype.config.json` ONLY

`content.<locale>.landing.headline`, `.subheadline`, `.features[]`,
`content.<locale>.cta.label`, and `appName` at the root. The components read the config
through `useContent()` and fall back to `messages/<locale>.json` only when a value is
absent — that fallback is placeholder text for local dev, never something a customer
should see.

## Pre-built Feature Components

These are ready to use — just import and render:

| Component | Import | Props |
|-----------|--------|-------|
| `CheckinToggle` | `@/components/features` | `pillars: string[]`, `checkedToday: string[]`, `onCheckin: (pillar) => void` |
| `StreakCounter` | `@/components/features` | `currentStreak: number`, `label?: string` |
| `CalendarGrid` | `@/components/features` | `checkedDates: Date[]`, `month?: Date` |
| `ProgressRing` | `@/components/features` | `progress: number (0-100)`, `label?: string` |
| `StatCard` | `@/components/features` | `value: string`, `label: string`, `icon?: string` (the template passes no icon — no emoji) |

### Recipe 6: Add Dashboard Page (MOST COMMON)

**Create:** `app/[locale]/dashboard/page.tsx`

```tsx
"use client";

import { AuthGuard } from "@/components/auth/auth-guard";

export default function DashboardPage() {
  return (
    <AuthGuard>
      <div className="mx-auto max-w-2xl space-y-8 p-6">
        <h1 className="text-2xl font-bold text-center">Your Dashboard</h1>
        {/* Your dashboard content here */}
      </div>
    </AuthGuard>
  );
}
```

This is the FASTEST path for a 5-pillar wellness app: create this ONE file, update `messages/en.json` with app-specific copy. Done.

## Available UI Components (shadcn)

Import from `@/components/ui/`:
- `Button` — `<Button variant="default|outline|ghost" size="sm|default|lg">`
- `Card`, `CardHeader`, `CardTitle`, `CardContent`
- `Input` — `<Input placeholder="..." />`
- `Skeleton` — loading placeholder

## Data: every visitor's own sandbox (2026-09-29)

`NEXT_PUBLIC_DEMO_SLUG` namespaces all Firestore under `demos/{slug}/...`. Always use
`getCollectionPath(collection)` (or `lib/records.ts` paths) — never hardcode collection names.
Every signed-in visitor of a prototype works on their OWN records — sw-factory spec
`docs/superpowers/specs/2026-09-29-golden-template-v2-design.md` §4, rules in factory-web:

- Records: `demos/{slug}/users/{uid}/records/{id}` = `{ values (≤ 12 keys), createdAt, updatedAt }`.
  Counter: `demos/{slug}/users/{uid}` = `{ count, last }`. Without a slug (local dev):
  `users/{uid}/…` (`lib/records.ts` `sandboxRoot`).
- A create or delete is ONE batch: the record write plus `count ±1` naming it in `last`
  (`buildCreateOps` / `buildDeleteOps`). The rules require both halves — change the op
  shapes only together with factory-web's rules and their emulator tests.
- `RECORD_LIMIT` = 200 per visitor per prototype; the grid shows a limit notice, and a
  refused create at the cap reads as the limit, not a permission error (`writeErrorKind`).
- A first visit (no counter yet) is seeded with `content.<locale>.dataGrid.sampleRecords`:
  the first sample in a transaction that refuses when the counter exists (two tabs cannot
  seed twice), the rest in batches. A counter at 0 means the visitor deleted every sample —
  they are never re-seeded.
- The prototype's owner cannot read visitors' records; the founder can read them.
- **A visitor may write exactly two things:** their counter `users/{uid}` and
  `users/{uid}/records/{id}`. Nothing else under `users/{uid}` is allowed — a new
  collection there (e.g. `users/{uid}/notes`) passes CI here and is DENIED in production
  until factory-web's rules and their emulator tests add it.

## Languages and routing

A prototype declares `locales` and `defaultLocale` in `prototype.config.json`, and the
build emits one document per language.

| Language | URL |
|---|---|
| `defaultLocale` | the **bare** path — `/`, `/login`, `/dashboard` |
| every other declared locale | prefixed — `/sk`, `/sk/login`, `/sk/dashboard` |

The default locale stays at the bare path because that is the URL the customer is given
(`tokenwise.sk/newapp/<slug>/`), and because the harness reads `out/index.html` and refuses
to publish a build where it is not a real document with this build's `basePath` assets
(`verifyExportBasePath`). A redirect stub at the root would fail that gate. The full
reasoning, including why there are two root layouts and no `app/layout.tsx`, is in
`lib/locale-routing.ts`.

Consequences when editing:

- **Never write a bare `/login` or `/dashboard` href.** Use `localePath(locale, route)`
  from `lib/locale-routing.ts`, or a Slovak visitor silently lands in English.
- `LOCALES` in `lib/prototype-config.ts` may only name ids that have a `messages/*.json`
  bundle. `npm run schema` publishes the list as `menu.locales` and the harness reads it
  from there — the wizard and the harness keep no copy.
- One declared language means no language switcher at all, and no hreflang alternates.
- **The golden demo is in all eight languages (founder, 2026-11-25).** `prototype.config.json`
  declares every id in `LOCALES`, so tokenwise.sk/demo/golden shows the language icon and a
  visitor reads — and tries "Change texts" on — the page in their own language
  (`/demo/golden/sk`, `/de`, …). Its `content.<locale>` blocks are translations of `content.en`:
  change a text there and change it in all eight. zod refuses a missing slice, but nothing
  notices a stale translation.
- `fixtures/full.config.json` and `fixtures/multilingual.config.json` both declare two
  locales, so both CI jobs exercise locale routing.

## The shared header — `packages/shared-ui` (2026-09-25)

This repo is an npm workspace. `packages/shared-ui` is **`@tokenwise/shared-ui`**, the
header tokenwise.sk renders too: logo · Change colour · font (10 faces) · dark/light · button
(5 looks, 0.9.0 — a host opts in, the prototype does) · image transparency (0 to 100 % in tens,
0.10.0 — a host opts in, the prototype does) · image veil (on/off, 0.11.0 — a host opts in, the
prototype does) · language · cart · user; since 0.12.0 also a project's own palette
(`cssBlocksForBrand`, `ThemeBootstrap brand`, "Insert my brand"). Spec and
decision in the **sw-factory** repo
(`docs/superpowers/specs/2026-09-25-shared-header-design.md`,
`docs/decisions/shared-header-package.md`); usage in `packages/shared-ui/README.md`.

- **A prototype's header carries tokenwise.sk's logo (founder decision 2026-09-28)**, linked
  to `https://tokenwise.sk/`. The palette, font, language, cart and sign-in controls stay
  the prototype's. The app's name is in the footer and the `<title>`.
- **On the golden demo (`tryIt`) the cart asks for "Save this web" and the account menu's "Dashboard" is
  tokenwise.sk's customer portal** (founder, 2026-12-03: one path to Stripe, no dead end — the template's
  sample dashboard was one). A customer's prototype keeps its dashboard and its cart to tokenwise.sk's
  pricing. `lib/demo-header.ts`; tests `tests/demo-header-logic.spec.ts`, `tests/save-web.spec.ts`,
  `tests/shared-header.spec.ts`.
- **The site's public nav is in the footer, not the header (founder decision 2026-10-26):**
  `components/layout/footer.tsx` renders `navFor("prototype", { siteOrigin })` (Articles …
  Privacy, Contact → `/?scene=9`), every link absolute to tokenwise.sk, because a prototype
  is served from apps.tokenwise.sk. The adapter `header.tsx` passes no `siteOrigin`, so the
  bar and the phone menu carry no nav. Tests: `tests/header.spec.ts`.
- **The controls are icons, no words (founder decision 2026-09-28, shared-ui 0.3.0):** a
  colour wheel (Change colour), `Aa` in the face on screen (font), a moon or a sun for the
  side on screen (dark/light, 2026-11-25, shared-ui 0.8.0), the cart, the figure
  (Sign in). Their words live only in `aria-label` — so the `changeColourLabel`,
  `changeFontLabel`, `changeAppearanceLabel` (+ `appearanceDark` / `appearanceLight`) and
  `signIn` strings in `messages/*.json` are still load-bearing. Below 1024px the font and the
  dark/light switch are rows of the menu (the bar has no room: the logo needs 122px and four
  44px controls leave it 128px at 360px).
- **The language is an icon too, and a click opens a popup (founder decision 2026-11-25,
  shared-ui 0.7.0):** a globe between `Aa` and the cart (it read `EN ▾` before). Colour and
  font step on a click; the globe opens a popup titled with `common.language` that lists the
  declared languages — links named in themselves, the one on screen ticked, the code beside
  each for the eye only. Escape and a click outside close it, and Escape returns the focus to
  the icon. Below 1024px the bar is unchanged and the same links are in the menu. Tests:
  `tests/language-switcher.spec.ts`, beside the baseline `tests/locale.spec.ts`.
- The package never imports Firebase, next-intl or `@/…` — the adapter
  `components/layout/header.tsx` turns auth, locale routing and `messages/*.json` into props.
- It reads only `--shared-*` CSS variables; `app/globals.css` maps them onto the shadcn
  tokens, so the header follows the palette. `@source "../packages/shared-ui/src"` is what
  makes Tailwind compile its classes — remove it and the header renders unstyled.
- Fonts are self-hosted woff2 in `packages/shared-ui/fonts` (no `next/font`, no Google CDN).
  `<html data-font="inter">` is the first-visit face; `ThemeBootstrap` in `app/shell.tsx`
  applies a returning visitor's palette, appearance (dark or light) and font before the first
  paint.
- Any change under `packages/shared-ui/{src,styles.css,fonts}` must bump its version (CI
  checks); merging to `main` publishes it to npm. Live prototypes never change: the factory's
  `prototypes:refresh` was removed on 2026-11-23, so only new prototypes get a template change.
- New header copy goes into **all 8** `messages/*.json` bundles (`tests/locale.spec.ts`).
- **`showLook(look)` (0.12.0)** puts a look — palette, face, dark/light, the action's look, the
  picture's transparency — on the page and in the header's controls for this view only: the same
  attributes, `.dark` class and events as a click, nothing in localStorage (each store's `show`;
  `select` is `show` plus storing). Tests: `packages/shared-ui/test/show-look.test.ts`.

## The golden demo's tour of looks (2026-11-27)

Founder: "as the visitor scrolls down the golden demo, every new section changes to a random
combination of colour, transparency, font, CTA and dark & light mode; the language stays".
`LookTour` (`components/editorial/look-tour.tsx`) is mounted by `app/[locale]/page.tsx` for a
`tryIt` config only — a customer's prototype never tours.

- **When:** a `[data-section]` arrives from below — its top rises past the middle of the window
  (an IntersectionObserver on the window's top half) — after the visitor has scrolled by hand
  (a `wheel` or a `touchmove`). A jump is not a tour: an anchor link, a script, `scrollIntoView`,
  the browser restoring a position — and so every scroll the Playwright suites make, which is
  why no other suite sees a look change. The section that just changed the look does not change
  it again straight after (a new face can move its edge back under the middle). Going up changes
  nothing.
- **Which look:** `nextLook` (`lib/look-tour.ts`, pure): every control changes — a palette, a
  face, a look of the action and a transparency step drawn at random from the ones not on
  screen, and the other side. Never the language.
- **At the end of the page, only the colour** (founder, 2026-12-03: "when I come to the end and
  cannot scroll any further, change only the colours"): no section is left to arrive, so each
  further scroll down by hand puts on another palette (`nextColour`, pure) and nothing else. One
  gesture is one colour: a wheel gesture begins after a 250 ms pause and counts only if the page
  already stood at its end (`atTheEnd`, pure) — the scroll that brings it down is not one; a swipe
  counts after 24 px up from a touch that began at the end. Not while a dialog or the menu is open,
  nor over the header. The visitor's pick, a brand and reduced motion end it as above.
- **Shown, not kept:** `showLook` stores nothing, so a reload opens on the visitor's own look (or
  the config's first-visit look), and tokenwise.sk — the same origin — never inherits a look
  nobody chose.
- **The visitor's pick ends it:** a click on a header restyling control (`palette`, `font`,
  `appearance`, `button`, `image`, `veil`; the pad's colour and button keys press those) or on
  the pad's "My brand" key (`[data-try='brand']`) stops the tour for the page view, and a header
  pick is stored as always.
- **A brand is never painted over:** a section arriving while the page wears a brand
  (`html[data-scheme="brand"]`, however it was put on) ends the tour instead of changing the look.
- **Reduced motion:** no tour. `html[data-look-tour]` says the tour is listening.
- Tests: `tests/look-tour.spec.ts` (each section by hand, all five change, the language stays; the
  header follows; nothing stored; reload; jumps and scrolling up; the visitor's pick, the veil and
  "My brand"; a brand put on another way; at the end only the colour, one gesture one colour, a
  swipe on a phone, not in the open menu, the pick still ends it; reduced motion; no tour without
  `tryIt`),
  `tests/look-tour-logic.spec.ts`.

## A customer's texts on the golden demo (2026-11-27)

Founder: "Build it now" in tokenwise.sk's chat must not send the visitor away for a build of half
an hour. The model writes only the words — the golden demo's own text slots — and the golden demo
shows them in the visitor's browser, the way "My brand" shows a brand. The structure (sections,
patterns, fields, the offers' numbers, the theme) stays the build's: every customer gets the tested
golden demo with their words in it.

- **What may be shown** — `withCustomerTexts` (`lib/customer-texts.ts`, pure): the golden demo only
  (`tryIt`; a customer's own page never takes words from a link — the `?sections=` lesson in
  `app/[locale]/page.tsx`); only `appName` (1–100 characters) and `content` are taken; the build's
  default language is required and only languages it serves are taken (default first); every value
  of the demo's default-language words is there again, of the same kind, lists keep their lengths
  and no text is blank; then the template's own parser (lengths, enums, cross-references). The
  answer is `{ ok: true, config }` or `{ ok: false, error }` naming the fields.
- **Where the words come from:** a preview link `?preview=<token>` (20–64 URL-safe characters,
  `previewTokenFrom`); `CustomerTexts` (mounted by the shell for a `tryIt` build) asks
  `previewApiUrl(token)` — `NEXT_PUBLIC_PREVIEW_API`, else the site's `/api/prototype-preview` —
  and hands the answer to `customerTexts.show`. Shown, not kept: nothing is stored, a reload asks
  again.
- **Check it on a PC:** `npm run build`, then `PREVIEW_SAMPLE_TEXTS=1 npm run preview` — the local
  server answers `/api/prototype-preview/<token>` from `fixtures/customer-texts/<token>.json` and
  prints each sample's link, e.g. `http://localhost:3000/?preview=sample-real-estate-portfolio`
  (Doorway Estates: the founder's real-estate idea from the funnel walk, as the text call would
  answer it). A sample is the contract example for factory-web's text call too:
  `tests/customer-texts-logic.spec.ts` checks that it passes the rules.
- **No flash:** the shell's `CUSTOMER_TEXTS_BOOTSTRAP` marks `html[data-customer-texts="loading"]`
  before the first paint, and `app/globals.css` keeps `main` and the footer unseen meanwhile (the
  header is tokenwise.sk's). The loader ends in `ready` or `failed` — a failed request, 8 s without
  an answer or words that may not be shown leave the demo as it is — and the same 8 s uncover the
  page by CSS alone if no script ever runs.
- **Read texts through the hooks:** `useContent()`, `useEntityFields()` and `useAppName()` (or
  `<AppName />` in a server component) read `useShownConfig()`. A component that reads
  `config.content` or `config.appName` directly shows the demo's words on a preview. On purpose
  left on the build's: SEO metadata (`lib/seo.ts`) and the owner's inbox.
- **Not yet (separate changes):** the language switcher still offers all eight languages (one
  without the customer's words falls back to the default); a preview's sample records seed the
  golden demo's sandbox on the dashboard. ("Save this web" saves the words, the visitor's edits
  included, the look, since 2026-12-02 the pictures of "Change image" and "My brand", and since
  2026-12-03 the gallery's photos — "The gallery" below.)
- Tests: `tests/customer-texts-logic.spec.ts` (the rules, the token, the API address),
  `tests/customer-texts.spec.ts` (the words and the name on the page, the unseen wait, no request
  without a valid token, a failed or refused answer leaves the demo visible).

## "Save this web" — the golden demo kept under the visitor's account (2026-12-01)

Founder, 2026-12-01: the path from the page to the customer portal has to fit one session. "After the
CTA Save this web, or Get started, we open the customer portal straight away through a Google sign-in and
save the web's current configuration in the background; the portal's main CTA is the link to the saved
version." No build and no model: the saved web is this page with the visitor's words and look, at its own
link. It replaced "Want this page" (2026-11-27/29) — a wizard that took a preview into the visitor's own
Claude as a plugin, offered only on a page opened from a preview link, beside the logo, where the founder
could hardly find it.

`SaveWeb` (`components/editorial/save-web.tsx`, mounted by the shell for a `tryIt` build — a customer's own
page is never saved from the page) holds the dialog. **The action is the page's own (founder, 2026-12-02:
"Save this web" where "Get started" stood, a little larger):** on the golden demo the hero's and the closing
band's action read the bundle's `saveWeb.cta`, stand `h-14` in 16px (a prototype's stay `h-12`, 14px), carry
`data-save-web` (the hero's) and open the dialog (`openSaveWeb` on their `<Link>`; the link still names
`/login`, its look's answer to the click still plays). The button that floated in the window's upper right
(2026-12-01) is gone. Two more ways in: the header's sign-in figure of a signed-out visitor (a capture-phase
click on `a[data-shared-control='user']`, so the template's sign-in page is not where the demo leads), and
a message `{ type: SAVE_WEB_MESSAGE }` from the page's own origin (`isSaveWebRequest`) — tokenwise.sk's
project chat opens the demo in a new tab and its "Sign in with Google to save" asks that tab for the dialog
instead of loading it again, which would lose the edits. The hero's lead (`landing.subheadline`, all eight
languages) says the demo is to be changed and how it is kept, naming the action. The dialog:

- **What we keep** — the texts and the look; that the web gets its own link, which anyone who holds it can
  open; the pictures too — "My brand"'s picture and logo, the ones picked with "Change image"
  (`keepsPictures`, founder 2026-12-02: "obrázok sa neuloží" — until then it said they were not saved)
  and, since 2026-12-03, the gallery's photos.
- **The terms**, in a checkbox with links to tokenwise.sk's Terms and Privacy: the action does nothing
  before it is ticked (`saveView`), and the server refuses a save without it.
- **E-mails about new features and the web's statistics**, in a second checkbox that is empty until the
  visitor ticks it. Never ticked for them: it is the record of a consent.
- **The action** — "Sign in with Google and save", or "Save and open my portal" for a visitor who is signed
  in.

**The customer's own web saves a new version at once (founder, 2026-12-03: "if I went all the way to the
customer portal, opened my web, made changes and clicked Save this web, it must not ask me to sign in but
save a new version straight away"; chosen the same day: a new link, the previous one under the portal's
"Earlier webs", the customer stays on the page with "Saved ✓").** Every way in but the header's figure and
`?startLogin=1` asks `saveRequest`, and `SaveWeb` decides once the page knows whether somebody is signed in
(`loading`): `saveRoute` — signed in on a saved web's link (`?preview=`) is a version, anything else the
dialog. A version sends `versionBody` (the page, the language, `preview`, `version: true`, the brand's
pictures; no terms and no e-mail answer — the customer gave both at the first save and the factory keeps
them) through `sendVersion` (the gallery goes up first, as in `sendSave`). factory-web answers `saved`
with the new web's token → the page's address takes it (`withPreview`, `history.replaceState`), so a reload
shows the newest and the next save is a version of it, and the note at the window's foot (`VersionNote`,
`[data-save-version]`, the store `versionSave`) says `versionSaved` with `backToPortal`; `not-yours` (409)
or `terms` (400, also an older factory) opens the dialog after all; anything else is said in the note
as a failure to try again. Texts `saveWeb.versionWorking`, `versionSaved`, `backToPortal` in all 8 bundles.

**The save has two halves** (`lib/save-web.ts`, both pure with their effects injected):
`signInToSave` puts the save aside (`pendingSave`, the tab's `sessionStorage`, good for ten minutes) and
calls `signInWithGoogle`; `sendSave` sends the page with the visitor's ID token to `saveApiUrl()`
(`NEXT_PUBLIC_SAVE_API`, else the site's `/api/saved-web` — factory-web) and, on
`{status: "saved", portal}`, opens the portal (`portal` must be a path on this site). A blocked window may
sign the visitor in by leaving the page (`redirecting`): the page comes back signed in and without its
memory, finds the save it put aside, and finishes it in the dialog. An app's built-in browser, where Google
signs nobody in, reopens the page in the phone's real browser with `?startLogin=1`: on the landing that
mark opens the dialog, so the visitor goes on where they were (their edits were this browser's and are
gone; a preview link is kept). A closed window is nothing; a blocked
one and an app's built-in browser are said in the dialog with the sign-in page's own sentences
(`auth.popupBlocked`, `auth.inAppEscaping`). A full account is never refused (factory-web, founder
2026-12-07: "ak je limit plný tak prepíše najstaršiu verziu"): the oldest saved web leaves the list, so the
page has no `limit` answer any more.

**Firebase loads when the dialog opens, never with the page** (`prepareSignIn` in an effect on `open`): the
Google window opens only inside the tap that asks for it, and an anonymous reader of the landing still
downloads none of it (`tests/save-web.spec.ts` watches for the SDK, as `tests/sign-in.spec.ts` does).
**Nothing is sent before the visitor is signed in** — the rule for every `/api/*` call of this template.

What is sent (`savedPage`, `saveBody`, pure): the app's name and every language's words the page shows,
with the visitor's edits applied in the language on screen; the look (`savedLook`: palette, face, dark or
light, the action's look — the config's own ids —, the hero's film and each card's picture where the visitor
changed them (`lib/try-pictures.ts`, the store "Change image" writes), and a brand put in with "My brand"
whenever it is on the page: its colours and headline weight, beside it the palette on screen); the language
on screen (the saved web's link opens in it); the preview link the page was opened from, if any (that page
is then the one kept); and the two answers of the dialog. **Edits are recorded as they happen**
(`textChanges`): `lib/text-edit.ts` `restore` records each line's words when the caret leaves it,
`EditableText` on blur; a line is matched to the words by its whole text (`withTextChanges`), an edit of an
edit leads from the first words to the newest, and a line typed back (or emptied, so the page gave its
words back) is no change. A line whose words are not one of the config's strings (a date beside a name) is
the page's, not the customer's, and is not sent. **A saved look comes back:** the saved web's answer
carries `look`, `customer-texts.tsx` shows it (`showLook`, shown, not stored) and marks
`html[data-look-saved]`, and the tour of looks stops on it as on a brand. Texts: `saveWeb` in all 8 bundles.

**The pictures are saved with the web (founder, 2026-12-02).** "My brand"'s picture and logo travel beside
the page as bytes — `SaveBody.pictures` `{image?: {data, frame}, logo?: {data}}`, base64 — made ready by
`lib/save-pictures.ts` while the dialog is read (the Google window opens inside the tap, so the tap awaits
nothing; the save waits for them only after the sign-in). A picture that already fits (WebP, PNG or JPEG,
≤ 1.4 MB / 1920 px; a logo ≤ 480 kB / 800 px) goes as it is, so a saved picture saved again is the same
file; anything else — a large photo, an SVG logo — is drawn again smaller as a WebP (a PNG or JPEG where
the browser draws none), keeping see-through parts. The bytes come from `BrandTry.image.blob` /
`logo.blob`, kept when the brand was put in: tokenwise.sk's CSP (`connect-src 'self'`) refuses fetching a
`blob:` address; a saved web's own picture is fetched back from this site. factory-web keeps them in the
prototypes bucket and writes their addresses into the saved look — `brand.image {src, frame}`,
`brand.logo`, always `/api/saved-web/<token>/<32 hex>.<webp|png|jpg>` — and `savedBrandToShow` takes no
other address. On the saved web's link `customer-texts.tsx` puts back the brand first (`showSavedBrand`:
palette, side, headline weight, picture, logo), then the rest of the look (`showLook`), then the film and
the cards' pictures (`savedPicturesToShow` → `tryPictures.show`). A save put aside for a sign-in that leaves
the page keeps its pictures when the tab has room for them, else it is put aside without them
(`pendingSaveTexts`).

Tests: `tests/save-web-logic.spec.ts` (the edits, the look, the body, the dialog's table, both halves of
the save with the sign-in and the factory injected, the save put aside, where a click goes, a new version's
body, answer and address), `tests/save-web.spec.ts` (the
action on the demo and on a preview, its place, the dialog and the terms, the empty e-mail box, "Get
started", no request and no Firebase before the visitor acts, the saved look, a saved brand's picture and
logo, the saved film and cards' pictures), `tests/save-pictures-logic.spec.ts` (what is sent as it is, what is
drawn again). **The sign-in and the save
are not run in a page test**: they need a Google account, and this repo has no way to play a signed-in
visitor.

## The gallery — the customer's own photos in the features section (2026-12-03)

Founder, 2026-12-03: "upraviť túto sekciu na galériu, v ktorej môže zákazník vložiť vlastné obrázky";
chosen the same night: the cards stay, as the captions of the photos; "Add photos" adds tiles; the
photos are kept by "Save this web". Golden demo only (`tryIt`): a customer's page offers none of it.

- **A card takes a photo** — its key "Insert photo" (`button[data-try='photo']`, one per card beside
  "Change image"). The photo stands above the card's words from edge to edge (`img[data-card-photo]`,
  `li[data-photo]`, 4:3, `stage.css`), in place of the light loop; with a photo the card's keys are
  "Change photo" and "Remove photo" (`data-try='photo-remove'`), and "Change image" goes (its loop
  would be hidden). Taken away, the card is as it was.
- **"Add photos" adds tiles** — the third button under the heading (`[data-try-bar]
  button[data-try='photos']`) and the last tile of the list. The tiles are a list of their own after
  the bento (`ul[data-gallery] > li[data-gallery-photo]`), so `[data-bento] > li` stays the features'
  cards; at most `GALLERY_MAX_PHOTOS` (9), the rest is said (`galleryFull`). No `svg` anywhere in it
  (the section counts its `svg`s).
- **Drop**: a photo dropped on a card fills that card, dropped anywhere else in the section it becomes a
  tile.
- **In the browser until the save** — a photo is drawn again at `GALLERY_EDGE` (1600 px) at most and
  kept as WebP (JPEG where the browser cannot write WebP) at a `blob:` address (`lib/gallery-photo.ts`);
  no request while the visitor tries the page (`tests/gallery.spec.ts` watches `/api/` and Storage).
- **"Save this web" keeps them** — once the visitor is signed in, `sendSave` calls `upload`: Firebase
  Storage is imported then (`lib/gallery-upload.ts`, never with the page), every photo not stored yet
  goes to the visitor's own folder `demos/{slug}/users/{uid}/uploads/{32 hex}/photo-N.webp` (factory-web
  `storage.rules`: the owner writes, verified address, images up to 20 MB, never overwritten), and the
  page is sent with `page.gallery = {cards: (url|null)[], photos: url[]}` — Storage's download
  addresses (`savedGallery`). A failed upload fails the save. factory-web keeps only addresses of the
  caller's own folder (`saved-web-gallery.ts`) and answers them on the saved web's link, where
  `customer-texts.tsx` puts them back (`galleryStore.show`). A save of a saved web uploads nothing new
  and sends the stored addresses again; a photo taken away is not sent (its file stays in Storage).
- **Not carried**: a save finished after a sign-in that left the page (`redirecting`) — the page comes
  back without its photos. On tokenwise.sk the sign-in never leaves the page (`authDomain` is
  `*.firebaseapp.com`, not the page's site, so a blocked window says "tap again"). Nor, yet, into the
  web built at its first free change (factory-web `savedWebConfig`): the template has no config key
  for photos.

## The hero in sectors (2026-12-03)

Founder, 2026-12-03: "rozdeľ mi hero sekciu na jednotlivé sektory, ktoré sú samostatne ovládateľné,
ťahom myšou ich vieš premiestňovať"; chosen the same night: a grid the sectors snap to, Hide and back
plus Reset, a phone stacks them in the same order, "Save this web" keeps the layout. Golden demo only
(`tryIt`): a customer's own page renders the hero as before.

- **The grid** (`HeroGrid`, `components/editorial/hero-arrange.tsx`): from 768px the stage is a grid
  of twelve columns, and each sector — `logo`, `headline`, `lead`, `action`, `picture` (only with an
  AI object or "My brand"'s picture), `frame` (the product frame with the control pad) — is a wrapper
  `[data-hero-sector]` placed by CSS variables (`--hero-col`, `--hero-w`, `--hero-row`, `--hero-h`).
  The copy wrappers carry `.editorial-hero-copy`, so the drift, the halo over a film and the
  light-side ink still apply. An empty `minmax(0, 1fr)` row goes before the panel's row
  (`heroRowTemplate`) and the grid takes the first screen plus the fold (`--hero-fold`), so the copy
  stands at the top and the pad at the fold as before. Below 768px the sectors stack by
  `--hero-order` (reading order) and the panel is pushed to the foot.
- **The rules** (`lib/hero-layout.ts`, pure): defaults reproduce the old hero (centred copy, or the
  copy left with the picture beside it, rows 1–4 of 5 columns); a drop keeps the dropped left edge,
  takes the room there (its own width at most, never below its least width — `SECTOR_SIZE`), else
  its own width over the others — a sector in the way steps aside in its own rows when its whole
  width fits (the picture and the copy swap sides), else is pushed down; empty rows close up. The
  words align to the edge a sector touches (`sectorAlign`). `logo`, `headline`, `lead` and `picture`
  may be hidden (`HIDABLE_SECTORS`) — a hidden sector takes no room but stays in the document (the
  page keeps its h1); `action` and `frame` never: "Save this web" is the funnel's way on, and the
  panel carries the keys.
- **Arranging**: the pad's sixth key "Arrange" (`data-try='arrange'`, hidden below 768px) toggles
  `heroArrange.arranging` → `html[data-hero-arranging]`, twelve column guides (`[data-hero-guide]`),
  a handle per sector (`[data-hero-grip]`, its name; the arrows move it) and Hide (`[data-hero-hide]`),
  and the dock under the header (`[data-hero-arrange-dock]`: Show per hidden sector, `[data-hero-reset]`,
  `[data-hero-arrange-done]`). A press becomes a drag after 4px (the pointer is captured only then,
  so the pad's keys still work); a ghost follows, the others make room live, the drop snaps to the
  cell nearest the sector's top left corner (`snapTarget`, geometry measured once at the start).
  While arranging a click inside a sector acts on nothing (the action opens no dialog) except the
  pad, the device switch and the handles. Escape, Done, the key again or "Change texts" end it.
- **Kept**: in the browser only until "Save this web" — `heroArrange.toSave()` (nothing for the hero
  as it opens) goes into the saved look as `look.hero {places, hidden}`; factory-web validates and
  keeps it, and the saved web's link puts it back (`customer-texts.tsx` → `heroArrange.show`,
  `parseSavedHeroLayout`, `fitLayout`). Not yet carried into the web built at its first change
  (factory-web `savedWebConfig`): the template has no config key for a layout.

## The visual editor — the golden demo's controls (2026-12-07)

PR #156 replaced every try-it control of the golden demo — the hero's control pad (`TryPad`), the
bars under the hero and the features heading (`TryBar`), each feature card's own "Change image" and
"Insert photo" keys and the dock of "Change texts" — with one visual editor
(`components/editorial/visual-editor.tsx`, mounted by `app/[locale]/page.tsx` for a `tryIt` config).
The founder chose it on 2026-12-07, and with it: **the golden demo's hero has no product frame**
(`heroObjectKind({…, tryIt: true})` is `none`; a customer's prototype keeps its frame), because the
editor previews the whole page on a desktop, a tablet and a phone.

- **The toolbar** (`[data-visual-editor-toolbar]`, keys `button[data-try='edit' | 'image' | 'texts' |
  'look' | 'brand' | 'arrange' | 'photos' | 'save' | 'done']`, devices
  `[data-try-device]`): fixed at the window's foot at every width, in line with the idea chat's
  launcher and short of it, never over the sticky header (its colour, menu and sign-in stay
  pressable) nor over the hero's "Save this web" (checked from 390×664 to 1920×1080 and while the
  hero is arranged). A dialog (`components/ui/dialog.tsx`, `z-[100]`) stands above it and above the
  cookie card, and the note of a new version stands above it as the cookie card does (founder,
  2026-12-07: the toolbar covered the save dialog's note on a phone; `tests/save-web.spec.ts`). Keys are 44px touch targets; "Arrange" is hidden below 768px; `<body>` ends with
  room for the toolbar, so the footer's last line scrolls clear of it.
- **The page's look in one place** (founder, 2026-12-07: "duplicita … zjednotíme to na jedno miesto do
  plávajúcej lišty"): on the golden demo the header (`components/layout/header.tsx`, `tryIt`) carries
  the logo, the language, the cart and the sign-in only; colour, font, dark/light, the action's look, the
  picture's transparency and its veil are the "Look" key's panel (`[data-visual-editor-look]`, shared-ui
  `LookControls` 0.14.0: the same switchers as rows, the same stores and `data-shared-control` names, so
  picks are stored and the tour of looks ends on them as before). The panel is mounted for the whole page
  view and hidden while closed — `LookControls` installs the action's answer to the click. Opening it
  closes the inspector and the reverse; the key again, Escape or × close it. A customer's prototype and
  tokenwise.sk keep the six in the header. The golden demo's other pages (sign-in, articles) show no
  look control; the visitor's picks still apply there (`ThemeBootstrap`). The suites reach the
  controls through `looks(page)` (`tests/visual-editor-keys.ts`): the header, or the opened panel.
- **The panel** (`[data-visual-editor-panel]`): "Edit page" turns on selection; a visitor's own click
  on an element of a section selects it (only `isTrusted` clicks — a key that presses the gallery's
  hidden file input or the header's palette must act, not select). The panel stands above the
  toolbar, never over the header. A card selected: the toolbar's "Change image" walks its loop, or asks
  for a new photo when it has one; the panel uploads a photo and takes it away. The features section
  selected: every card's loop changes. A gallery tile selected: the panel takes it away.
- **The line beside the keys** (`[data-try-hint]`, `lib/editor-note.ts`): what the last key did or
  what the real function does on the visitor's page — `tryImageHint`, `tryTextsHint`, the brand's
  and the gallery's outcomes (the gallery's input and a drop on the features section write it too).
- **Edits are data** (`lib/visual-edits.ts`): a landing section and a path of child indexes, a
  whitelist of bounded numbers, hex colours and enums, a layout, a section order, alt, href, src;
  at most 80. "Save this web" sends them as `look.visual`; factory-web keeps them by the same rules
  (`wantedVisual`), except a link or a picture from another site, and the saved web's link puts
  them back (`customer-texts.tsx`). Not yet carried into the web built at its first change.
- Tests: `tests/visual-editor.spec.ts` (the toolbar, the panel, the header, Save this web and the
  launcher left free), `tests/visual-edits-logic.spec.ts`; every suite reaches the keys through
  `tests/visual-editor-keys.ts` (`editorKey`, `editorHint`, `selectInEditor`, `closeEditor`).

## The look of the landing's action (2026-11-25)

Founder: "the CTA button, the same way as the font and the colour" — and, on the first five,
which differed by their corners: "five different visuals and an animation after the click; a
different corner is not enough; the arrows go." A visitor steps through five looks of the
landing's action with one button in the header (shared-ui 0.9.0, `ButtonSwitcher`: an icon drawn
in the look on screen; a row in the menu below 1024px). It works as the palette and the font do:
the look is `html[data-button]`, the pick is stored (`localStorage` `button`) and
`ThemeBootstrap` brings it back before the first paint.

| look | at rest | on the click |
|---|---|---|
| `glow` | a pill of the accent in a pool of its own light | a ripple from where it was pressed |
| `block` | a slab of the accent standing on a hard offset shadow | it is pushed down onto the shadow |
| `glass` | a frosted pane, the page blurred through it | a sheen crosses the pane |
| `orbit` | a dark capsule with a light running round its edge | the edge flares, a ring leaves it |
| `marker` | bare words on a stroke of marker pen | the stroke rises over the words |

- **Where it lives:** all of it is `@tokenwise/shared-ui`'s — `buttons.css` (imported by
  `app/globals.css`) holds every rule, keyed by `html[data-button="<id>"]`, for whatever is
  marked `data-cta` and for the header's icon; `src/theming/button-styles.ts` is the table.
  This repo marks the action and maps two tokens (`--shared-accent-ink`, `--shared-surface`).
- **What wears it:** the landing's action and nothing else — the hero's and the closing band's
  link, in every presentation. Its words and nothing else: the arrow left the editorial action.
  The contact form's submit, the offers' "Ask about this offer" and the app's own buttons keep
  their look.
- **What a look may touch:** surface, edge, depth, weight, motion. Never the action's size, and
  never its `animation` — the hero's action enters with `editorial-enter`, and a look that set
  `animation` would play that entrance again when it let go. A look animates its two
  pseudo-elements and transitions its own properties. No colour of its own — only `--shared-*`
  tokens — so "Change colour" repaints it; the words are held to WCAG AA on every palette, at
  rest and pressed (a wash of the accent under the page's ink is out: on a palette of two
  colours the accent IS the ink, and 6 % of it takes the tightest pairs under AA — the glass
  stands on the card instead and keeps its light off the band the words stand in).
- **The click is held for 260 ms** (`PRESS_HOLD_MS`, `action-press.ts`, installed by the shared
  header when it is given `button`). The action is a link and would leave the page before its
  animation was seen, so a plain click sets `data-pressed`, the look answers, and the same click
  is then let through to Next's `<Link>`. Not held: modifier keys and other mouse buttons, a
  click "Change texts" already took, any click under reduced motion, and a page whose scripts
  have not loaded yet (`html[data-shared-press]` says the hold is on).
- **Motion:** only the orbit moves unasked (its light runs slowly round the edge — that is the
  look); everything else answers the pointer or the click. All of it sits inside
  `prefers-reduced-motion: no-preference`; without it a look switches its states at once and
  the click goes straight through.
- **First visit:** `theme.button` in `prototype.config.json`; a config that names none opens in
  `glow` (`initialButtonStyle`), in every presentation. On the editorial page that is the pill
  in its glow it always was, without the arrow. Under story and document the action used to be
  the small rounded button of the shared sections; it wears the look now too.
- **The golden demo:** the control is a row of the visual editor's "Look" panel (shared-ui
  `LookControls`, 2026-12-07), not the header's; `LookControls` installs the click's answer as the
  header does. Until 2026-12-07 the control pad's fourth key "Change button" pressed the header's
  control.
- Texts: `common.button`, `common.changeButton` (the pad's key), `common.changeButtonLabel` in
  all 8 bundles. Tests: `tests/button-style.spec.ts` (config, cycle, persistence without a
  flash, each look more than a corner, each look's own answer to the click, the hold, reduced
  motion, modifier keys, focus, WCAG AA on every palette, the menu, the pad),
  `packages/shared-ui/test/button-styles.test.ts`.

## The AI hero image (2026-09-25)

The hero can show a Gemini-generated background. The prototype's creator (signed in) may
generate one; the founder any number; both may hide or show it. The server is factory-web
(`prototypeHeroImage`); decision record `docs/decisions/prototype-hero-image.md` in the
**sw-factory** repo.

- Every visitor reads `<basePath>/hero-image.json`. `public/hero-image.json` ships as
  `{"visible":false}` — keep it: on the harness sandbox and in this repo's CI there is no
  function, and a 404 there is a console error that fails the smoke gate on every build.
- **Never call `/api/*` without a signed-in user.** The static server in the sandbox and
  in CI cannot answer it; `useHeroImage` calls `/api/prototype-hero-image` only when
  `user` and `NEXT_PUBLIC_DEMO_SLUG` exist and the base path is `/newapp/…` (the golden
  demo on tokenwise.sk/demo/golden has a slug but no such endpoint).
- The hero `<section>` is full width; its content keeps the old `max-w-5xl` box, so with
  no image it looks as before. The image layer is absolute (moves nothing, CLS 0).
- The image is shown fully visible (founder decision 2026-10-09): no even tint over it,
  only a fade into `var(--background)` across the bottom strip (`HERO_FADE_START`).
  Readability over the image is still not guaranteed (founder decision 2026-09-25): the
  hero copy gets `HERO_TEXT_SHADOW` in the palette's background while an image is shown,
  and a visitor who cannot read the text clicks "Change colour".
- The controls' state table is `heroControlsView` (pure, `tests/hero-image.spec.ts`); new
  copy goes into the `heroImage` block of all 8 `messages/*.json`.

## Owner card and inbox (2026-09-29)

The prototype's owner (verified wizard e-mail — the same definition as the hero image) and
the founder can edit a public contact card and read contact-form messages. The server is
factory-web (`prototypeOwnerContact`, `prototypeContact`).

- Every visitor reads `<basePath>/owner-contact.json`. `public/owner-contact.json` ships as
  `{}` — keep it, for the same reason as `hero-image.json` (no functions in the sandbox or CI).
- `/api/prototype-owner-contact` is called only for a signed-in user on a published prototype
  (`ownerActionsAvailable`: base path `/newapp/…` and a slug) — never from CI.
- All five card fields are optional; a save replaces the whole card. The card's e-mail is
  only displayed. A notification e-mail goes to the wizard address only after its owner
  signed in with it on the prototype (the owner-controls status call records that proof) —
  the wizard is anonymous, so the address alone proves nothing.
- `/messages` lists `demos/{slug}/contactMessages` for the owner; opening one sets `readAt`.
  Entry points: the owner controls in the contact section and `<OwnerLinks />` on the
  dashboard (renders nothing for anyone else).

## Copy rewrite (2026-10-07)

The prototype's creator (verified wizard e-mail) and the founder see an "Edit texts" button
under the hero. In the panel they edit the INSTRUCTIONS for the AI, ask for a preview (the
factory's own content call — the same schema this repo publishes in
`prototype.schema.json`), compare every text with the current one with the tokens, cost and
characters of that one request, and use it: the factory commits the new copy to
`demo/<slug>` and republishes the page (the creator pays 1.1M tokens from their tokenwise wallet; the founder nothing).
Server: factory-web `prototypeCopy`; spec `docs/superpowers/specs/2026-09-30-prototype-copy-rewrite-design.md`
in the **sw-factory** repo.

- `/api/prototype-copy` is called only for a signed-in user on a published prototype
  (`ownerActionsAvailable`) — never from CI, and an anonymous visitor makes no request
  (`tests/copy-rewrite.spec.ts`).
- The panel's state table is `copyPanelView` (pure, tested); the dialog is the shared
  `components/ui/dialog.tsx` (bottom sheet on phones). Texts: `copyRewrite` in all eight
  `messages/*.json`.
- A rewrite changes `content` only. `dataGrid.sampleRecords` are example DATA and are never
  rewritten; `appName`, `patterns`, the theme and the languages never change.

## Idea chat (2026-10-27)

A floating launcher (`[data-idea-launcher]`, bottom right, every page — mounted in
`app/shell.tsx`) opens a chat whose first line is "Want to improve this app? I'm looking
forward to your idea." The visitor writes the idea (and optionally an e-mail), and the
server files it as a task on the OWNER's dashboard: factory-web `prototypeIdea`
(`POST /api/prototype-idea`, site root, anonymous, same honeypot and rate limits as the
contact form) — the founder's board (`tasks`, project `golden-app-template`) for the golden
demo (slug `golden`), the portal project's `issues` for an adopted prototype, else the
owner's inbox on the prototype as a message of `kind: "idea"` (`/messages` shows the badge).

- No request before the visitor sends; without a slug the bot says the chat works on the
  published app and the form is disabled (`ideaChatView`, pure, `tests/idea-chat.spec.ts`).
- The state table is `lib/idea-chat.ts`; the component holds no logic. Texts: `ideaChat`
  in all 8 `messages/*.json`; the inbox badge `inbox.idea`.
- **A standalone product built from this template** (own Firebase project — cv-matcher,
  law-expert) has no demo slug and no `/api` on its host. It builds with
  `NEXT_PUBLIC_PRODUCT_SLUG=<its key>` (`getProductSlug()` in `lib/demo-slug.ts`: the idea's
  `slug`, the strip's own tile left out, `utm_content`) and
  `NEXT_PUBLIC_IDEA_API=https://tokenwise.sk/api/prototype-idea` (`ideaApiUrl`; the function
  answers CORS for any origin, the product's CSP `connect-src` must allow tokenwise.sk).
- The strip never shows the app's own tile (`showcaseFor(slug)`).

## Google sign-in (T-438, 2026-11-15)

The MUST pattern lives in sw-factory `docs/factory/GOOGLE_SIGN_IN.md`; this template is its
reference implementation and every prototype inherits it. Audit T-435 found it failing
"sometimes" for real reasons, so these rules are tested, not advice:

- **The popup opens inside the tap.** A browser blocks `window.open` that comes too long
  after the tap, and on phones and in Safari the Firebase SDK prepares the popup's iframe
  when Auth starts. So `/login` calls `prepareSignIn()` on mount (loads Firebase, `getAuth`,
  persistence) and `signInWithGoogle()` awaits nothing before `signInWithPopup` once that is
  done. The landing page never downloads Firebase Auth for an anonymous visitor — neither
  by itself nor through Next.js prefetching its action: only `/login` is fetched ahead of the
  tap (`landingActionPrefetch`, `lib/landing-action.ts`).
- **A session is looked for where Firebase keeps one** (`lib/auth-session.ts`, 2026-12-03):
  localStorage, which this template settles on, and IndexedDB (`firebaseLocalStorageDb`), where
  Firebase puts it by default — tokenwise.sk's portal does, and the golden demo took its customers
  for strangers. Only reading: a database that does not exist is not created (the opening is
  called off in `onupgradeneeded`), and one that does not answer in 1 s is no session. Tests:
  `tests/sign-in.spec.ts` (a session in IndexedDB loads Auth; an anonymous landing makes no store).
- **One store for the session on tokenwise.sk** (`lib/auth-persistence.ts`, founder's walk 2026-12-03):
  the portal and this page share one session key, and when they kept it in different stores each page
  load moved it to its own and the other open tab read the move as a sign-out (the portal fell to
  its sign-in page, the saved web offered "Sign in with Google" again). Auth starts with
  `initializeAuth(app, { persistence: AUTH_PERSISTENCE, popupRedirectResolver })` — localStorage,
  then IndexedDB, then the tab — the order factory-web's portal starts with too; a session an older
  page left in IndexedDB moves to localStorage once. `ensureAuthPersistence` only waits for
  `authStateReady()`: no `setPersistence`, which would move it again. Tests:
  `tests/auth-persistence-logic.spec.ts`.
- **Redirect only where it can complete.** `signInWithRedirect` returns the visitor signed
  OUT unless `authDomain` is the host that serves the page (Chrome 115+, Firefox 109+,
  Safari 16.1+ partition the SDK's cross-site storage). `popupFailureAction` redirects a
  blocked popup only when `isSameSiteAuthDomain(auth.config.authDomain, location.hostname)`;
  otherwise the page says "tap again" — Firebase is loaded by then, so the second tap works.
  Closing the Google window is a cancel: no error, no redirect.
- **In-app browsers escape first.** Google refuses OAuth inside Facebook / Instagram /
  TikTok / any Android WebView, so `signInWithGoogle()` asks the phone to reopen the page in
  Safari/Chrome before touching Firebase and returns `"escaping"`; the login page shows the
  "open in your browser" note with "Copy link" up front and never treats the request as a
  finished sign-in (it used to bounce the visitor through `/dashboard`).
- `signInWithGoogle()` returns `SignInOutcome` (`signed-in` · `redirecting` · `escaping` ·
  `cancelled` · `popup-blocked`) and throws only real errors. `/login` sends a signed-in
  visitor (back from a redirect, or already signed in) to the dashboard.
- **`authDomain` for prototypes** is `apps.tokenwise.sk` once that host's
  `/__/auth/handler` is a registered OAuth redirect URI — the harness sets it
  (`loadDemoEnv`) and a publish gate checks it. Local dev keeps `<project>.firebaseapp.com`
  (popup only).
- Texts: `auth.inApp*` and `auth.popupBlocked` in all 8 bundles. Tests:
  `tests/sign-in-policy.spec.ts` (policy, UA matrix, escape URLs),
  `tests/sign-in.spec.ts` (Firebase before the tap, landing stays light, in-app flow).

## Firestore rules — owned by factory-web, not here

This repo ships no `firestore.rules` and `firebase.json` has no `"firestore"` key. Rules
for the shared demo tenant (`demos/{slug}/**`) are owned by `factory-web/firestore.rules`:
the owner (`demoOwnerEmail`) plus the founder get `demos/{slug}/{coll}/{docId}` except
`users`, and every signed-in visitor gets their own counter `demos/{slug}/users/{uid}` and
`demos/{slug}/users/{uid}/records/{id}` — nothing else under `users/{uid}`. Never re-add a
copy here. A second copy of the same rule can only drift, and the
weaker one is the one that eventually deploys: this repo previously shipped one that
granted read/write on every prototype's data to any signed-in user of any prototype,
latent only because `deploy:production` is hosting-only here.

## Tailwind Colors (DO NOT HARDCODE)

Every palette ships in every build as `html[data-scheme="<id>"]` rules — a dark one and a light
one (`cssBlocksForBothAppearances()` in `@tokenwise/shared-ui`, rendered by `ThemeBootstrap`), and the header's **Change colour** button
steps to the next one by writing that attribute — so a hardcoded colour is not merely
off-brand, it is the one thing on the page that will not repaint when the visitor clicks.
The choice persists in `localStorage`; `prototype.config.json` still decides what a
first-time visitor sees. A palette has two or more colours (`derivePaletteRoles`): the
darkest is the background and the lightest the text — fifteen pairs, then five palettes of
seven colours (2026-10-26), then ten tonal palettes of twenty (2026-11-08, T-371), and tokenwise.sk's own (2026-12-03). In a pair the text is also the accent
(`primary` = `foreground`), so emphasis comes from weight, underline or a filled surface. A
middle colour is the accent (`primary`, lifted toward white until it reads on a card); of
several middles the most readable is the accent and the next the second accent `--highlight`,
which only decoration paints — the editorial glows, the frame's lit edge and the numerals.
Further middles stay in the data, unpainted. Never set words in `--highlight`: it is not
checked for contrast. In a palette of two or three colours `--highlight` = `--primary`.

A palette of **twenty** colours is tonal (`deriveTonalRoles`): nothing is mixed. Its four
darkest colours are the grounds — page, card, the raised plane (`--popover`, `--secondary`,
`--muted`, `--accent`) and the border — its four lightest the inks — words, `--card-foreground`,
the raised plane's words, `--muted-foreground` — and the twelve between are the lights: the most
readable on a card is `--primary`, the next `--highlight`, and all twelve are `--accent-1` …
`--accent-12` — the hue circle walked from the accent in strides of five, so neighbouring cards
differ as much as the palette allows — each lifted until it reads on a card. `stage.css` hands
them to the bento cards (1–6) and the steps (7–10) as their own accent, with fallbacks to the
page's accents, so a pair's or a seven-colour palette's page paints exactly as before. Eleven such
palettes ship (cycle positions 21–31), designed in-house, pinned in `tests/color-schemes.spec.ts`; the
last, `tokenwise`, is read off tokenwise.sk's brand picture (the night sky, the wordmark's warm white,
its orange full stop as the accent and the light trail's pinks, violets and blues) and is the golden
demo's first look (founder, 2026-12-03).

Retired ids (`red`, `blue`, `yellow`, `green`) are translated by the config parser, and
`fixtures/full.config.json` keeps `"blue"` on purpose as the CI proof that they still build.

**Dark and light — the visitor's switch (founder 2026-11-25: the dark-only rule is dropped).**
The header carries a dark/light switch beside colour and font (`AppearanceSwitcher` in
`packages/shared-ui`: a moon or a sun in the bar from 1024px, a row of the menu below), the
choice persists in `localStorage` (`appearance`) and `ThemeBootstrap` applies it before the first
paint. `theme.appearance` (`"dark"` default | `"light"`) is only the side a FIRST visit opens on
— like `theme.colorScheme` and `patterns.landing.font`. (Until 2026-11-25 it was a build-time
paid add-on, T-400, and a build shipped one variant.) The same deterministic rule derives the
light counterpart of every palette by MIRRORING it (`derivePaletteRoles(colors, "light")`,
`rolesFor(id, "light")`): the lightest colour is the page, the darkest the words, grounds
and inks swap ends, every pull reverses, still WCAG AA on every surface. Every build ships both:
the dark rules as `html[data-scheme="x"]`, the light ones as
`html[data-appearance="light"][data-scheme="x"]`. No component hard-codes a colour — flipping
the token layer flips the whole site. One contract, three writers (`lib/theme-appearance.ts` for
the first visit, the switch's `appearanceStore`, the bootstrap script): dark is shadcn's `.dark`
class and no light mark; light is `data-appearance="light"` and no `.dark`. Under the light mark
the Blender light loops that are light across a section (made for a dark ground: the hero's
backlight, the closing ribbons) stand down (`editorial.css`); a card's picture changes sides
instead — the same render turned over and laid on the card as ink (`multiply`, held at 70 %,
`stage.css`), so a card's "Change image" shows on both sides — and a hero film's
veil lies denser with the second line in full ink (`stage.css`). A new rule that only suits one
side is keyed by `[data-appearance="light"]`, never by a colour. Tests:
`tests/appearance.spec.ts` (the switch, both sides, persistence, no flash, the phone menu),
`packages/shared-ui/test/appearance.test.ts` (both variants ship, the bootstrap),
`tests/color-schemes.spec.ts` (contrast over all palettes in light).

Feature icons are Lucide ids from `ICON_IDS` (`lib/prototype-config.ts`, drawn by `lib/icons.ts`),
never emoji — an emoji does not repaint either. A config's emoji icon is dropped at parse time.

Use semantic tokens — they adapt to the customer's palette:
- `bg-background`, `text-foreground` — main surface
- `bg-primary`, `text-primary-foreground` — accent
- `bg-card`, `text-card-foreground` — cards
- `bg-muted`, `text-muted-foreground` — secondary text
- `border`, `ring` — borders and focus rings

## Commands

```bash
npm run dev              # Dev server
npm run build            # Production build (must pass)
npm run typecheck        # Type check
npm run test:e2e         # Playwright tests (must pass)
npm run test:packages    # shared-ui package tests (must pass)
```

## Summary: Fastest Path

1. Read this CLAUDE.md completely
2. Identify which 2-3 files need changes based on the spec
3. Write the failing test first and run it red (see "Test-driven" above)
4. For each file: read → make ALL changes → move to next file
5. Run the affected tests green, then `npm run build` once at the end
6. Done — no exploration, no extra reads, no refactoring

## OTH-117 — landing stories and discovery (2026-10-03)

`patterns.landing.presentation` was `story` by default until 2026-10-26; since then a config
that names none reads as `editorial` (next section), and `story` must be named. Under
`story`, desktop with a fine pointer, at least 1024×700 and no reduced-motion preference
gets a sticky stage driven by native scrolling. Chapter buttons support keyboard navigation;
`#contact` reveals its chapter. The header height is measured, not assumed. Long
chapters can scroll within their panel. Mobile, short viewports, reduced motion,
print and no JavaScript retain the same server-rendered document.

New `useCases` and `comparison` patterns each require their matching landing section
and content slice in every locale. Their schemas describe when to choose them and
forbid invented customer results or competitor claims. The exported menu is still
consumed dynamically by the assembly harness; there is no second pattern registry.
Pricing and testimonials remain locked.

`NEXT_PUBLIC_SITE_ORIGIN` must be the real HTTP(S) origin without a path. The harness
already supplies it for prototypes; factory-web supplies `https://tokenwise.sk` for
`/demo/golden`. `NEXT_PUBLIC_BASE_PATH` remains separate. Canonical, localized OG/Twitter,
hreflang including x-default, WebSite/WebPage JSON-LD, sitemap and generated llms.txt
use the configured content. FAQ keeps its existing FAQPage JSON-LD. Login, dashboard
and inbox receive noindex/nofollow and clear inherited public-page canonical/social
metadata. Discovery excludes private sample records and unrendered sections. An
unconfigured local build has relative URLs and an empty sitemap, rather than a made-up
production host. No Organization, prices or ratings are fabricated from an app name.

The root robots.txt controls an origin: the demo's subdirectory robots.txt is an export
artifact, not an independent crawler policy. On tokenwise.sk the host robots allows all
public paths. A custom deployment must publish these files at its own appropriate root.

Validation: `npm run schema`, `npm run typecheck`, `npm run lint`,
`npm run test:packages`, and the existing Playwright matrix plus story/pattern/SEO tests.

Prototype export browser gates read chrome, login and contact labels from the configured
default locale bundle. They must not require English controls on a Slovak-first export.
The synthetic real-provider reading-diary acceptance uses Slovak as its default language.

## The editorial presentation — the default landing (2026-10-26)

Founder decision (sw-factory `docs/decisions/2026-10-26-premium-prototype-design.md`, after
the landings of mdx.so and its Indoobit case study): every new prototype opens as one long
page in display typography. `patterns.landing.presentation` omitted or `editorial` →
`app/[locale]/page.tsx` spreads `EDITORIAL_SECTIONS` (`components/editorial/registry.ts`)
over `SECTION_REGISTRY`; `story` and `document` keep the shared sections. Same ids, same
copy contract, same `data-section` markers — the suites that read the page keep holding.

- **Hero** (`components/editorial/hero.tsx`): eyebrow pill between hairlines
  (`content.<locale>.landing.eyebrow`, the app's name when there is none), `h1` set light with
  ONE phrase in weight (`DisplayText` → `splitDisplay`: the first clause before a dash,
  colon or full stop, else the last two words — the rendered text is the configured string,
  character for character), two-tone subheadline, one pill action, and the product itself
  in a lit frame cut by the fold: the grid's sample records (`ProductPreview`), else the
  first three offers of `listings`, else no frame (`heroObjectKind`). `[data-app-name]`
  appears exactly once — in the frame's title bar, in the eyebrow, or visually hidden
  (`heroNamePlacement`). The frame never carries a link: the hero keeps its one action.
- **Features**: a bento (`bentoSpan`: the first card wide except in a row of three) with
  faint numerals; then the manifesto (`landing.manifesto { lead ≤ 90, body ≤ 280 }`) split
  into `[data-word]` spans that light up on scroll. Still one `h2` and one `svg` per icon.
- **How it works**: a glowing SVG line (`[data-glow-line]`) drawn by scroll through the
  numbered steps; a vertical hairline on a phone. **FAQ**: `details` cards with a plus that
  becomes a cross. **Closing**: the band, then the wordmark (`appName`, `aria-hidden`, sized
  by its length) whole above the footer.
- **Font**: `patterns.landing.font` (one of `FONT_IDS`) is the first-visit face
  (`app/shell.tsx` `data-font`); the content call picks it by the idea's character (the
  schema's description says how); Inter when absent. The header's font button cycles from
  it and the choice persists as before.
- **Colour**: every glow, hairline and gradient in `components/editorial/editorial.css` is a
  `color-mix()` of palette tokens — `tests/editorial.spec.ts` greps the folder for a hex or
  rgb() colour and fails on one. "Change colour" repaints the whole page.
- **Motion**: all CSS, no library — a load sequence (opacity + blur, no translate: the
  hero-image gate compares boxes), then scroll-driven `animation-timeline` behind
  `@supports (animation-timeline: view()) and (animation-range: …)` and
  `prefers-reduced-motion`. Without support or with reduced motion everything is at its
  finished state. Decorative wrappers use `overflow: clip`, never `hidden` (a scroll
  container would become the timeline's root). No `scroll-behavior: smooth`.
  **Apple round (T-340, 2026-11-06, values read from apple.com's own CSS):** two curves only,
  `--editorial-ease` (0.4, 0, 0.6, 1) for UI state and `--editorial-ease-out` (0.33, 1, 0.68,
  1) for arrivals (the test counts exactly two `cubic-bezier(` in `editorial.css`). Groups
  (`data-stagger` on the bento, the steps, the FAQ list, the closing section) arrive in turn:
  the group's `view()` timeline flips the registered `--editorial-seen` 0 → 1 and a container
  style query turns it into a timed transition of its `[data-reveal]` children — opacity
  0.28 s + `translate` 0.32 s, delays 0.08 / 0.16 / 0.2 s by `--i` (`translate`, so a card's
  hover `transform` keeps its own transition). The footer's index (`data-index`) uses Apple's
  `link-in`: 4 px from above, 0.32 s, 0.28 s + 20 ms per link. `animation-play-state` driven
  by an animated custom property does NOT work (Chromium ignores it) — keep the style-query
  form. **Display**: the manifesto sits sticky in `[data-manifesto-pin]` (200svh, the
  `--manifesto` timeline) and its words light up across the pin with a passing glow
  (`--words`). **Performance**: on ≥ 1024 × 720 How it works pins (`[data-steps-pin]` →
  `[data-steps-stage]` sticky), `--editorial-step` steps through `editorial-steps-3|4` and a
  style query lights one step, dims the rest (0.3) and the line draws up to it. The hero's
  load sequence uses the same stagger (0.32 s; 80 / 160 / 200 / 240 ms).
- **AI hero image**: `hero-image.json` may carry `placement: "object"`; the editorial hero
  then draws it as a figure beside the words (`[data-hero-object]`), with the words left
  aligned and no text over the image. Without it — every image before 2026-10-26 — it is the
  background exactly as the shared hero draws it. The server (factory-web) decides.
- **Second round (PR D, 2026-10-26)**: the page closes on **"Built by TOKENWISE"**
  (`components/editorial/brand-mark.tsx`: one link to tokenwise.sk with `utm_content=<slug>`,
  the kicker is chrome `footer.builtBy`, the nine letters are decoration in
  `--shared-font-display`) — the app's name is no longer set as a wordmark. The **showcase
  strip** (`strip.tsx`, inside features; founder 2026-10-27, replaced the product's own
  concept tiles): two rows of tokenwise's nine live products looping in opposite directions —
  a FIXED element on every prototype, an advertisement for the factory's other work.
  `lib/showcase.ts` lists them, `public/showcase/<key>.webp` (640 × 400) ships the pictures,
  the kinds are chrome (`showcase.kinds` in all 8 bundles); the tiles are links tagged
  `utm_medium=showcase`, the first copy of a row accessible, the echo `aria-hidden`; no `svg`.
  The **device switcher** on
  the hero frame (`data-device`: desktop / tablet / phone; chrome `landing.device*`; the frame
  narrows and rounds, the offers reflow through a container query; hidden under 640 px) and a
  dated title bar. **Floating icon tiles** (`[data-floating-tile]`, up to four feature icons,
  desktop only, only without an AI object). **Tone**: `patterns.landing.tone` `light`
  (default) | `bold` (uppercase heavy headline; `data-tone` on the page root; the content call
  picks it for loud ideas). The header adapter passes the configured font as the switcher's
  default (`components/layout/header.tsx`).
- **Third round — light loops (T-340, 2026-11-05)**, after framer.com, vercel.com, linear.app and
  apple.com's MacBook Pro display page: two seamless 8 s loops rendered in **Blender** into
  `public/motion/<name>.{webm,mp4,webp}` (`lib/editorial.ts` `MOTION_LOOPS`/`motionLoop`, budget
  `MOTION_BUDGET_BYTES` per loop; the scenes and the encoder left the template on 2026-11-22, the
  files are finished assets). The round's own loops (`hero-light`, an eclipse; `closing-light`,
  ribbons) left with T-369 — the loops are the stage's (fourth round); the hero's renders only
  when no AI image owns the hero. `LightLoop` (`components/editorial/light-loop.tsx`):
  `preload="none"`, plays only on screen and only without reduced motion (the WebP still
  otherwise), decoration only; a phone (`MOTION_SMALL_QUERY`, the `sm` breakpoint) gets the
  half-width `<name>-sm` files, swapped in before the first byte loads — Chromium does not honour
  `media` on a video's `<source>`, so the component does it. The renders are grey light on black:
  `.editorial-light` screens them onto the page and a `color`-blended layer of
  `var(--highlight, var(--primary))` gives them the palette's hue — "Change colour" relights them,
  no colour is encoded. The hero frame gets a **running edge** (`[data-frame-run]`, after Framer's
  prompt box): an arc of light travels round its border (conic gradient + `@property` angle),
  hidden under reduced motion. A replaced loop must keep the budget test green (three files per
  loop inside the budget, each phone file at most 60 % of its full one); the scenes and the
  encoder to start from are in git history.
- **Fourth round — the stage (T-368 → T-369, 2026-11-07/08)**, after the founder read the pattern
  catalogue of framer / apple / lovable / vercel / linear and asked for Apple's quality: things
  appearing in turn, light against dark, a lot of motion, video, scenes rendered in Blender. Three
  proposals were built behind a build-time switch and previewed on the PC (`stage`, `beam`,
  `glass`; history at c6a24a2); the founder chose **stage**, and T-369 made it the editorial page
  itself — the switch, the other two scenes and their loops left the repository (no prototype
  ships light it never shows). `components/editorial/stage.css` holds every rule, all under
  `[data-presentation="editorial"]` and loaded after `editorial.css`, whose light rules it
  refines: the **backlight** (`stage-field`, Apple's local dimming — whole zones switching on
  behind the headline), the frame's **screen turning on** after it rises (`editorial-screen-on`),
  cards **flaring like dimming zones** as they arrive (`--editorial-seen` starts
  `editorial-zone-on` / `editorial-numeral-on`), the manifesto on a **bright panel**
  (`.editorial-bright`: the palette turned over — ink becomes paper, the accent pulled toward the
  old paper for contrast; full bleed by `box-shadow` + `clip-path`, never by width; the token
  stash lives on the page root because a custom property may not read itself), the **device in
  the first card** (`stage-slab`, `data-card-light`; under the words on a phone, on the far side
  from 640px). The close keeps T-340's **light ribbons** across the whole band (`closing-light`,
  `.editorial-light-band` in `editorial.css`; T-374, the founder's pick over the stage's orb).
  Tests: `tests/editorial-stage.spec.ts`.
- **Fifth round — the film and the visitor's own hands (T-460, 2026-11-17/18)**, after the
  cinematic landings of wismeo and PropCheck, for the founder's goal: tokenwise.sk/demo/golden is
  where a visitor from a social network lands, so it must read as THEIR new page and let them
  change it with their own hands.
  **The film.** A config that names one (`patterns.landing.film`, one of `HERO_FILMS` in
  `lib/hero-film.ts`) opens on real footage instead of the backlight: `HeroFilm`
  (`components/editorial/hero-film.tsx`) lays it across the first screen under the words — in its
  own colours, like the AI hero image, under a veil of `var(--background)` that follows "Change
  colour" (the header's veil button takes it off, 2026-11-26) — and `[data-hero-layout="film"]` gives the stage the first screen's height (whenever the
  config names a film, also while an AI image owns the hero, so nothing moves). The first frame is
  a `<picture>` in the static HTML (a phone gets its 9:16 cut before any script runs); the video
  lies over it and shows once it is playing (`data-film-on`). **It is told in two parts**
  (founder, 2026-11-18): it plays to `heroFilmHold(name, small)` and rests there (the van has
  stopped, the door stands open), the visitor's first scroll plays the rest (the van drives away)
  and it rests on its last frame — never a loop; `data-film-part` is `1` or `2`; a page opened
  already scrolled plays straight through. Under reduced motion or Save-Data the poster stays and
  the film is never downloaded. Precedence: AI image, then film, then light loop; no floating
  tiles over a film. The library is the factory's own HeyGen footage: five films from the clean
  generations behind the videos in its assets folder, because the finished videos carry burnt-in
  captions — `tower-dusk`, `tower-night`, `bakery-oven`, `bakery-house`, `rail-yard` (sources kept
  in `~/Video/golden-hero-films/` and `~/Video/how-it-works-video/assets/films/` on the founder's
  PC) — and ten business scenes (next paragraph); what each shows and its HeyGen id: the header of
  `lib/hero-film.ts`. Each is a wide film, a 9:16 phone cut and two posters, H.264 only, no sound,
  inside `FILM_BUDGET_BYTES`; the factory's five are 1280 × 720 and 540 × 960 (adding one = encode
  it the same way — the encoder left on 2026-11-22 and is in git history —, a record in
  `HERO_ASSETS` with its `hold`, `npm run schema`). The 1 MB budget of T-460 rested on "every
  prototype ships the library", which stopped being true when `prune-film.mjs` arrived the next
  day; it was never a founder decision. `scripts/prune-film.mjs` (npm
  `postbuild`) removes `out/film` from every export whose config shows no film, so a customer's
  prototype ships none.
  **The asset database (founder, 2026-11-25: "Change image must draw on a database of assets";
  2026-12-01: every still scene became a film).** `HERO_ASSETS` in `lib/hero-film.ts` is ONE
  RECORD PER FILM — `name` (its file name under `public/film/`), `scene` (what it shows), `hold`
  and, for a business scene, `bright` — and its order is the order "Change image" walks: the
  opening film, the ten business scenes, then the factory's other films. `HERO_FILMS` (what a
  config may name) is read off it. The business scenes are ten businesses a visitor may recognise
  as their own — `cafe-blue-hour`, `thermal-pool`, `workshop-dusk`, `ice-rink`,
  `riverside-office`, `depot-sunrise`, `hillside-house`, `flower-shop`, `vineyard-sunset`,
  `mountain-guesthouse`. They were still pictures generated in ChatGPT on 2026-11-25 from one
  prompt frame (the upper 40 % calm for the headline, the subject in the lower half, no text, no
  logos) and on 2026-12-01 were given motion in HeyGen Video (image-to-video, the still as the
  first frame, one locked-off 8 s take): someone arrives and does one thing — the film rests on it
  — then leaves, and one light changes for good. Their phone cut is centred on the action, not on
  the old still's subject. **They ship at full quality (founder, 2026-12-01, after comparing the
  page with HeyGen's masters: "maximum quality"):** nothing is scaled — 1920 × 1080 cut from the
  2008 × 1080 master (CRF 19), a native 608 × 1080 phone cut (CRF 23), posters of the same sizes
  (WebP 80); about 9–13 MB per film's four files, of which a visitor downloads one cut and its
  poster, of the film on screen only. They are told in two parts like every film; `bright` marks them
  `data-hero-bright`, and `stage.css` lays a denser veil behind the copy, because they are lighter
  than the night footage and the subheadline has to stay readable. Tests:
  `tests/hero-film.spec.ts` (the database, the files and nothing else in `public/film/`, the
  budget, the holds, the veil), `tests/image-veil.spec.ts`.
  **Try-it** (`patterns.landing.tryIt: true`, the golden demo only — the content call never sets
  it): `components/editorial/try-it.tsx`. `TryBar` is two buttons for every visitor, under the
  hero's action and under the features heading: "Change image" (hero: the next asset of the
  database, `nextHeroAsset`, with the line `tryImageHint` — the factory's footage; features:
  every card's next loop, `CARD_LOOPS` / `changeCardLoop` in
  `lib/editorial.ts`) and "Change texts" (every text of the page — see below). **Every feature
  card also carries its own "Change image" key** (founder, 2026-11-25: every card's picture
  changes like the first card's): a plain card gains a picture, a card that has one takes the
  next. At rest only the first card wears one (`initialCardLoop`), so the page opens as every
  prototype does and no visitor downloads a loop they did not ask for; a card with a picture is
  `li[data-lit]` (`stage.css`), and on the demo its words wear a halo of the card's ground
  (`.editorial-card-try`). The key is marked `data-try-key`, so it stays a key while the texts
  are edited (`KEYS` in `lib/text-edit.ts`). **In the hero the controls are the product frame's
  control pad** (`TryPad`, founder 2026-11-18: "the page's control panel" — replaced on 2026-12-07 by
  the visual editor, see "The visual editor"): four touch keys under
  the frame's title bar — picture, words, colour and, since 2026-11-25, the look of the page's
  action (see "The look of the landing's action") (the colour key presses the shared header's
  palette button, `[data-shared-control="palette"]`, so the palette keeps its one store) — beside
  the frame's own device switch, everything a visitor can change in one place; since 2026-11-27 a
  fifth key, "My brand", takes the visitor's own picture (and a logo on a transparent background)
  and reads, in the browser, its palette, the headline's face and weight among the ten, the
  action's look (orbit on a dark brand, glow on a light one) and its key visual, cut out — a photo
  is shown whole and leaves the page a clean side; no request, nothing stored, a reload brings the
  demo back; a frame that carries
  the pad stands flat (no tilt) and the film layout ends the stage high enough for the pad to
  stand in the first screen. A hero without a frame keeps the two buttons under its action.
  **"Change texts" opens the whole page (founder, 2026-11-24: "any text that is shown on the whole
  landing page").** It is ONE editing, whichever button starts it (`textEdit` in `lib/text-edit.ts`,
  a store both buttons read through `useTextEditing`), and it is read off the DOM, not off a list
  of sections: `editTexts(document.body)` finds every rendered run of words and makes the box that
  lays it out a line (`contenteditable="plaintext-only"`, `data-try-text`) — the eyebrow, the
  actions, the product frame, cards, questions and their answers (closed `<details>` open for the
  editing), offers, the form's labels, the header's logo, the footer. **No section opts in: a new
  section is editable the day it renders.** What stays a control is one selector, `CONTROLS`: the
  try-it keys and the dock, the header's tools (`[data-shared-control]`), dialogs, the map, form
  fields. While the editing is on a line is words — a press on a link or a button puts the caret
  in it and acts on nothing (listeners on `window`, capture phase, above React's root), Enter and
  Escape end the line, an emptied line gets its words back. The lines are React's: when the caret
  leaves one, `restore` puts the page's own nodes back where the typing removed them, carrying the
  visitor's words — otherwise React would write a changed label into a node nobody sees, or crash
  removing one that is no longer a child. The headline, the subheadline and the features' lines
  stay `EditableText` (two elements with different keys), because their typography is drawn from
  the words. `TextEditing` (mounted by `app/[locale]/page.tsx` for a `tryIt` config) runs the
  editing and shows the dock — what to do and "Done", fixed to the foot of the window whenever no
  "Change texts" key is on screen. All of it stays in the visitor's browser: no request, no cost,
  nothing saved, gone on reload; the hint under the buttons says what the real functions do on
  the visitor's own page (the AI hero image, the copy rewrite). Buttons, not links, and no icons
  in features (its `svg`s are counted). Texts: `landing.try*` in all 8 `messages/*.json`.
  Tests: `tests/try-texts.spec.ts` (every text, links and buttons, the page's own nodes, the dock), `tests/hero-film.spec.ts`; the backlight tests of `editorial-motion.spec.ts` /
  `editorial-stage.spec.ts` skip under a film and keep running on the fixtures, none of which
  names one. **Not yet built (tasks T-461 … T-463):** the device switcher moving from the frame
  into the header, a map on the landing centred on the visitor's place, and the demo's action
  leading into tokenwise.sk's project chat with the visitor's campaign.
- **Tests**: `tests/editorial.spec.ts` (page + pure rules + schema + no-hex grep), `tests/editorial-v2.spec.ts` (brand block, strip, devices, tiles, tone), `tests/editorial-motion.spec.ts` (light loops, running edge, budget);
  `fixtures/composed.config.json` names `story`, so `tests/landing-story.spec.ts` keeps
  exercising the stage in CI; `default`, `full`, `minimal` and `multilingual` build editorial.
  `tests/shared-header.spec.ts` reads the configured font as the first-visit face.

## The blog (2026-12-03)

Founder: "add a blog with articles as a new section of the golden demo" — the customer's own blog,
each article on its own page. Pattern `blog`, section `blog` (enabled together, like `listings`).

- **Structure and words.** `patterns.blog.articles[]` holds each article's `slug` (lowercase words
  joined by hyphens, the last segment of `/blog/<slug>`, the same in every language — so the
  language switcher keeps the reader on the article) and `date` (a real calendar day). The words
  are `content.<locale>.blog`: `heading`, `intro`, and per slug `title`, `excerpt`, `body[]` (2–8
  paragraphs). zod refuses a duplicate slug, a slug or date that is not one, and an article without
  its words in a declared language (`blogStructureIssues`, `blogCopyIssues`, `Object.hasOwn`).
- **The landing** (`components/sections/blog.tsx`, every presentation): cards newest first, the
  date and the reading time (`readingMinutes`, 200 words a minute), one link per card — the
  title's, whose `::after` covers the card, except under `html[data-try-editing]`, where every
  line must take the caret.
- **The article's page** (`app/[locale]/blog/[slug]/page.tsx`; `app/(default)/blog/[slug]/` re-exports
  it): back to `#blog`, date and reading time, `h1`, the excerpt as the lead, the paragraphs, then
  the other articles. `generateStaticParams` emits every slug; a build without a blog emits only
  `BLOG_PLACEHOLDER_SLUG` (`_`), which renders the not-found page — Next 16 refuses an empty list
  under `output: "export"`.
- **Discovery** (`lib/seo.ts`): each article has its own title (`<title> · <appName>`), description
  (the excerpt), canonical and hreflang alternates, Open Graph `article` with `publishedTime`, and
  `BlogPosting` JSON-LD — no author or publisher, which the template would have to invent. The
  sitemap lists every article in every language; llms.txt names each one.
- **Previews and saved webs.** The cards and the article read `useShownConfig()`, so a preview link
  shows the customer's articles, and the links carry `?preview=<token>` (`articleHref`,
  `blogSectionHref`) so the article page shows them too. The customer's words keep the demo's
  slugs, dates and paragraph counts (lists keep their lengths). Words written before the blog
  existed have no `blog` slice: `withCustomerTexts` then leaves the section out for them
  (`SECTIONS_ADDED_LATER`) instead of refusing every word or mixing the demo's in.
- **The golden demo** carries three articles (`article-1` … `article-3`: neutral slugs, because a
  customer's words take them over) between the offers and the contact form, in all eight
  languages. Texts: `blog` (`readArticle`, `minutesRead`, `allArticles`, `moreArticles`) in all 8
  bundles. Tests: `tests/blog-logic.spec.ts` (schema, order, reading time, dates, links, sitemap,
  metadata, JSON-LD, llms.txt, the demo's translations, previews written before the blog),
  `tests/blog.spec.ts` (the cards, the click, the article, back to the section, another language,
  the switcher, a preview link, a build without a blog).

## The business sections (2026-12-07)

Founder, 2026-12-07 (golden template extension C, chosen from an outside proposal): services, team,
places and partners. Each is a pattern and a landing section enabled together, like `useCases`:
`patterns.<id>` is `{}` and every word is `content.<locale>.<id>`, so "Change texts" reaches all of
it and "Save this web" keeps it. Structure a visitor could not rewrite — a price, an opening time
as data, coordinates — is deliberately absent.

- **Nothing is made up** (the reason pricing and testimonials stay locked): no prices on services;
  the team has monograms, never a photograph, and names only people the idea names (a first name as
  a placeholder otherwise); places name the address the idea gives, never a street, number or
  postal code it does not, and open in a map app by those words (`mapsHref`, Google Maps URLs) —
  nothing is loaded from a map service with the page; partners are names set as wordmarks
  (`wordmarkStyle`), numbered placeholders on the demo, never a real company. The schema's
  descriptions tell the content call the same.
- **Discovery:** llms.txt carries the services (the business's own description, like features);
  the team, the places and the partners stay out of it and out of JSON-LD.
- **Services** link once to `#contact` when the page renders the contact section (`askLabel`).
- **The golden demo:** services after features, team and partners after how it works, places
  before the contact form, in all eight languages. Words saved before 2026-12-07 have none of
  their slices: `SECTIONS_ADDED_LATER` leaves each missing section out on its own.
- **The visual editor** takes edits of every section `SECTION_IDS` names (`lib/visual-edits.ts`
  reads that list; it kept a copy that missed new sections). factory-web keeps a list of its own
  (`preview-want.ts`) that must name the four for their edits to be saved.
- Tests: `tests/business-sections-logic.spec.ts`, `tests/business-sections.spec.ts`.

## Analytics behind consent (2026-12-07)

Founder, 2026-12-07 (golden template extension I, chosen from an outside proposal: "GA4 like
tokenwise.sk"). A prototype measures with Google Analytics 4 only when its build names a
measurement ID — `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`, its Firebase project's analytics stream —
and only after the visitor accepts. Without the ID nothing is asked and nothing is loaded (the
template's CI builds without one).

- **One answer for tokenwise.sk and the demo:** the choice is stored exactly as factory-web's
  `lib/cookie-consent.ts` stores it (`gdpr_cookie_consent`, `{essential, analytics, timestamp,
  version: 1}`, event `cookie-consent-change`). tokenwise.sk/demo/golden is the same origin, so a
  visitor who answered tokenwise.sk's banner is not asked again, and the reverse. Change the record
  only together with factory-web's.
- **Nothing before the answer:** the banner is never in the static HTML (the store's server
  snapshot is "unknown"), so nobody sees it flash and no tap lands before the page can answer;
  gtag.js comes from googletagmanager.com only after an accept, configured without Google signals
  or ad personalisation. A reject or a withdrawal sets `ga-disable-<id>` and removes `_ga*`, `_gid`,
  `_gat*` on every path and parent domain (`cookieDeletions`). The consent snapshot is the same
  object for the same stored words — React's external store renders without end otherwise
  (error #185).
- **Where it stands:** a card at the window's foot, above the golden demo's editor toolbar while
  the editor is mounted (`z-[95]`, `--visual-editor-panel-bottom`). "Cookie preferences" in the
  footer opens it again (withdraw, or accept/reject).
- **What is told** (`eventForClick`, one capture listener): the landing's action (`cta_click`,
  by its section), an e-mail or phone link (`contact_click`, the method, never the address), a
  section's own mark `data-analytics-event="<name>"`; and a sent contact form (`generate_lead`).
  Page views are GA's own (enhanced measurement follows client navigation).
- **On tokenwise.sk/demo/golden:** factory-web's staging script must pass the measurement ID for
  the demo to measure; until it does, the demo asks nothing.
- Tests: `tests/analytics-logic.spec.ts`, `tests/analytics.spec.ts` (each half by the build:
  `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` set for the build and the suite runs the banner's cases).

## Listings, required patterns, phone and profile (2026-10-09)

Founder decision for the Realitná únia SR presentation; the patterns are generic, not
real-estate specific. Record: sw-factory `docs/decisions/2026-10-09-listings-pattern.md`.

- **`listings` (phase A)** — a public catalogue of offers: `patterns.listings` holds
  categories (keys), up to four numeric attributes with optional units, an ISO currency and
  3–12 items (id, category, price, `pricePeriod`, status, attribute values, optional
  location); `content.<locale>.listings` holds heading, intro, the illustrative `notice`,
  labels and each item's title/summary/highlights, plus `inquireLabel`. The offers are
  ILLUSTRATIVE and static (no Firestore, no rules change); an owner-managed catalogue
  with photos is phase B. The pattern and the `listings` landing section are enabled
  together. Offers are kept out of llms.txt and JSON-LD — discovery must not present
  example offers as facts.
- **Map:** when `mapBase` is enabled, offers with a location are pinned on it (dashboard)
  and, on the landing, on a map mounted only after "Show on map": loading third-party tiles
  on page load would put a network dependency into every prototype's console-clean smoke
  gate. **The golden demo's map opens on Bratislava's Old Town** (`patterns.mapBase.center` on
  Hlavné námestie, zoom 15, its three offers in the historic centre; founder 2026-12-07), and on
  the golden demo (`tryIt`) "Change location" (`[data-map-place-change]`) lets the visitor move it
  to their own place: a pin marks the centre (`[data-map-place-pin]`), one finger moves the map
  meanwhile, "Use this place" keeps it. The offers' pins move with it, each keeping its metres
  north and east of the centre (`movedPoints`). `lib/map-place.ts` (pure rules + the store
  `mapPlace`), `components/patterns/map-base` (`data-map-place` says the place shown); "Save this
  web" keeps it as `look.map {lat, lng, zoom}` and a saved web's link puts it back
  (`customer-texts.tsx`); factory-web keeps it by the same rule (`preview-want.ts` `wantedMap`).
  No place search: nothing is asked of a geocoding service. tokenwise.sk's own CSP must list CARTO
  (`connect-src`), as this repo's `firebase.json` does — the demo is served under factory-web's
  headers. Texts `map.changePlace`, `placeHint`, `usePlace`, `cancelPlace` in all 8 bundles; tests
  `tests/map-place-logic.spec.ts`, `tests/map-place.spec.ts`. The map is optional (founder 2026-10-10): the model picks it only when place is
  part of the idea; without it, offers carry no location. Its texts — the template's and
  MapLibre's own controls — come from `map` in all 8 `messages/*.json`; one finger scrolls
  the page past it (`cooperativeGestures`); a style that never loads shows `map.loadError`.
- **Required patterns:** `parseProductionPrototypeConfig` refuses a composition without
  `listings`, `dashboard` and `authGoogle` (`PRODUCTION_REQUIRED_PATTERNS`,
  published as `menu.requiredPatterns`; each purpose says "ALWAYS enable"). The harness is
  unchanged: its bounded repair receives the validator's message. A presentation-only
  config (landing + cta — the factory's brief fallback) is exempt (`isPresentationOnly`),
  or a rejected answer would leave no publishable prototype at all.
- **Contact form:** `patterns.contactForm.phone` = `hidden` (default) | `optional` |
  `required`. "Ask about this offer" on a card selects it (`lib/listing-inquiry.ts`) and the
  form sends `listingId` + `listingTitle`. factory-web `prototypeContact` validates and
  stores both, and the owner's inbox and e-mail show them.
- **Profile:** the owner card gains `headline`, `bio`, `serviceArea` and `website`
  (https only, checked on the server and again at render). The owner types them; no model
  writes the card. factory-web must be deployed first — an older server refuses a card
  with these fields.
