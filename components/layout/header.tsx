"use client";

import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  DEFAULT_IMAGE_TRANSPARENCY,
  DEFAULT_IMAGE_VEIL,
  Header as SharedHeader,
  type HeaderLabels,
} from "@tokenwise/shared-ui";
import { useAuth } from "@/hooks/use-auth";
import { config, initialButtonStyle } from "@/lib/prototype-config";
import { localePath, routeFromPathname } from "@/lib/locale-routing";
import { headerLinks, TOKENWISE_SITE } from "@/lib/demo-header";
import { saveRequest } from "@/lib/save-web";

/**
 * The prototype's header is `@tokenwise/shared-ui`'s — the same component tokenwise.sk
 * renders, so a change to the header is one change (sw-factory spec
 * 2026-09-25-shared-header-design.md). This file only translates the prototype's world into
 * props: its name, its languages, its sign-in, its copy.
 *
 * The header carries tokenwise.sk's logo (founder decision 2026-09-28). The site's public
 * nav moved to the footer (founder decision 2026-10-26), so no `siteOrigin` is passed here
 * and the package renders no nav, in the bar or in the phone menu. The customer's name is
 * in the footer, the `<title>` and the page (it used to be the logo). The controls —
 * palette, font, appearance (dark or light), the look of the landing's action (2026-11-25),
 * language, cart, the prototype's own sign-in — stay the prototype's.
 *
 * On the golden demo (`tryIt`) the six controls of the page's look — palette, font, dark/light,
 * the action's look, the picture's transparency and veil — are not in the header but in the visual
 * editor's "Look" panel (founder, 2026-12-07: one place, no duplicate; `visual-editor.tsx`, shared-ui
 * `LookControls`). The header keeps the logo, the language, the cart and the sign-in.
 *
 * The cart leads to tokenwise.sk's pricing (`/pricing?buy=1`); tokens are bought in its customer
 * portal (sw-factory decision 2026-10-11-token-pricing.md, §5). On the golden demo the cart asks for
 * "Save this web" and the account menu's "Dashboard" is that portal: the demo is the funnel's middle
 * step, and one path leads to Stripe (founder, 2026-12-03; `lib/demo-header.ts`).
 */

/** Each language named in ITSELF: a visitor on the wrong language has to be able to read
 * the way out of it, and "Slovak" is no help to someone who only reads Slovak. */
const LOCALE_NAMES: Record<string, string> = {
  en: "English",
  sk: "Slovenčina",
  cs: "Čeština",
  de: "Deutsch",
  pl: "Polski",
  hu: "Magyar",
  fr: "Français",
  es: "Español",
};

const LABEL_KEYS = [
  "openMenu",
  "closeMenu",
  "menu",
  "changeColour",
  "colour",
  "changeColourLabel",
  "font",
  "changeFontLabel",
  "appearance",
  "changeAppearanceLabel",
  "appearanceDark",
  "appearanceLight",
  "button",
  "changeButtonLabel",
  "imageTransparency",
  "changeImageTransparencyLabel",
  "imageVeil",
  "changeImageVeilLabel",
  "imageVeilOn",
  "imageVeilOff",
  "language",
  "cart",
  "cartLabel",
  "cartEmpty",
  "signIn",
  "signOut",
  "account",
] as const satisfies readonly (keyof HeaderLabels)[];

/** The header's words, from the bundle of the language on screen. `t.raw`, not `t`: the templates
 * carry `{name}`-style placeholders the package fills in with the palette or font on screen, which
 * only it knows. The editor's "Look" panel reads the same ones. */
export function useHeaderLabels(): Partial<HeaderLabels> {
  const t = useTranslations("common");
  return Object.fromEntries(LABEL_KEYS.map((key) => [key, t.raw(key) as string])) as Partial<HeaderLabels>;
}

/**
 * What each control of the page's look opens on — the same values `app/shell.tsx` puts on <html>.
 * Passing one is what puts its control in the header (or in the editor's "Look" panel).
 */
export function pageLooks() {
  return {
    palette: config.theme.colorScheme,
    // The first-visit face is the one the config names (`patterns.landing.font`, PR A) —
    // the same value `app/shell.tsx` puts on <html>. Passing "inter" here while the
    // document said otherwise left the switcher believing "inter" until hydration
    // finished; a click in that window stepped from the wrong face (PR D).
    font: config.patterns.landing?.font ?? "inter",
    // The side a first visit opens on (founder, 2026-11-25: the visitor's switch).
    appearance: config.theme.appearance,
    // The look the landing's action opens in — <html data-button>.
    button: initialButtonStyle(config),
    // The step the hero's picture opens on — <html data-image-transparency> (founder, 2026-11-25).
    imageTransparency: DEFAULT_IMAGE_TRANSPARENCY,
    // Whether the veil lies over the hero's picture on a first visit — on, the page as it has
    // always been drawn — <html data-image-veil>. A second control beside the transparency,
    // which it never moves (founder, 2026-11-26).
    imageVeil: DEFAULT_IMAGE_VEIL,
  } as const;
}

export function Header() {
  const t = useTranslations("common");
  // Sign-in and dashboard in the language on screen: from `/sk/…` they lead to `/sk/login`
  // and `/sk/dashboard`, not to the default locale's.
  const locale = useLocale();
  const route = routeFromPathname(usePathname());
  const { user, loading, signOut } = useAuth();
  const withAuth = config.patterns.authGoogle !== undefined;
  const labels = useHeaderLabels();
  // The golden demo's looks are the editor's (2026-12-07): none of them in the header.
  const looks = config.patterns.landing?.tryIt === true ? {} : pageLooks();

  const links = headerLinks({ tryIt: config.patterns.landing?.tryIt === true, dashboardPath: localePath(locale, "/dashboard") });
  const cart = {
    count: 0,
    onOpen: () => (links.cart === "save-web" ? saveRequest.ask() : window.location.assign(links.cart)),
  };

  return (
    <SharedHeader
      variant="prototype"
      logo={{ href: `${TOKENWISE_SITE}/`, text: "tokenwise", accent: ".sk" }}
      {...looks}
      languages={config.locales.map((id) => ({
        code: id,
        name: LOCALE_NAMES[id] ?? id,
        // Keeps the visitor on the page they were reading rather than sending them home.
        href: localePath(id, route),
        current: id === locale,
      }))}
      user={withAuth ? (loading ? "loading" : user) : undefined}
      signInHref={localePath(locale, "/login")}
      userMenuItems={[{ label: t("dashboard"), href: links.dashboard }]}
      onSignOut={signOut}
      cart={cart}
      labels={labels}
    />
  );
}
