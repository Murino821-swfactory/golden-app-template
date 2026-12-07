"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Wordmark, type LogoProps } from "../brand/Wordmark";
import { CartButton, type CartProps } from "../cart/CartButton";
import { AppearanceSwitcher } from "../switchers/AppearanceSwitcher";
import { ButtonSwitcher } from "../switchers/ButtonSwitcher";
import { FontSwitcher } from "../switchers/FontSwitcher";
import { ImageTransparencySwitcher } from "../switchers/ImageTransparencySwitcher";
import { ImageVeilSwitcher } from "../switchers/ImageVeilSwitcher";
import { LanguageSwitcher, type LanguageLink } from "../switchers/LanguageSwitcher";
import { PaletteSwitcher } from "../switchers/PaletteSwitcher";
import { installActionPress } from "../theming/action-press";
import type { ButtonStyleId } from "../theming/button-styles";
import type { Appearance, ColorSchemeId } from "../theming/color-schemes";
import type { FontId } from "../theming/font-families";
import type { ImageTransparency } from "../theming/image-transparency";
import type { ImageVeil } from "../theming/image-veil";
import { UserMenu, type HeaderUser, type UserMenuItem } from "../user-menu/UserMenu";
import { VERSION } from "../version";
import { DEFAULT_LABELS, type HeaderLabels } from "./labels";
import { MenuPanel } from "./MenuPanel";
import { navFor, type HeaderVariant } from "./nav";

export interface HeaderProps {
  /** Picks the nav (see nav.ts). `prototype` is tokenwise.sk's public nav on `siteOrigin`. */
  variant: HeaderVariant;
  logo: LogoProps;
  /** `sticky` pushes content; `fixed` and `absolute` overlay it. `absolute` is fully
   * transparent — for a landing hero. */
  position?: "sticky" | "fixed" | "absolute";
  /** Adds Contact to the landing/public nav. */
  onContact?: () => void;
  /** Where tokenwise.sk lives, for a host served from elsewhere (a prototype on
   * apps.tokenwise.sk): the `prototype` nav is tokenwise.sk's, made absolute to it. */
  siteOrigin?: string;
  /** The palette the host renders first. Absent: no palette switcher (tokenwise.sk, wave 1). */
  palette?: ColorSchemeId;
  /** The font the host renders first — the same id it puts on `<html data-font>`. Absent (0.14.0):
   * no font switcher here — a host that keeps its looks elsewhere (`LookControls`). */
  font?: FontId;
  /** The side the host renders first — what it themes `<html>` with (the `.dark` class, or
   * `data-appearance="light"`). Absent: no dark/light switch — a host with one fixed look. */
  appearance?: Appearance;
  /** The look of the page's action the host renders first — the same id it puts on
   * `<html data-button>`, with `<ThemeBootstrap buttons />` and `buttons.css` imported. The
   * header then also plays the look's answer to a click on the action (`action-press.ts`).
   * Absent: no button switcher, and the action is left alone. */
  button?: ButtonStyleId;
  /** How transparent the page's picture is on a first visit — the same step the host puts on
   * `<html data-image-transparency>`, with `<ThemeBootstrap imageTransparency />` and its own
   * rules keyed by that attribute. Absent: no control — a host with no picture to fade. */
  imageTransparency?: ImageTransparency;
  /** Whether the veil lies over the page's picture on a first visit — the same state the host
   * puts on `<html data-image-veil>`, with `<ThemeBootstrap imageVeil />` and its own rules keyed
   * by that attribute. A control of its own, beside the transparency's: neither moves the other.
   * Absent: no control — a host with no veil over its picture. */
  imageVeil?: ImageVeil;
  /** Fewer than two: no language switcher. */
  languages?: readonly LanguageLink[];
  /** Absent: the host has no accounts and the header shows no user control at all (a
   * prototype without Google sign-in). `null` is signed out. */
  user?: HeaderUser | null | "loading";
  signInHref?: string;
  userMenuItems?: readonly UserMenuItem[];
  onSignOut?: () => void | Promise<void>;
  /** Wave 1: count 0 and no `onOpen` — a click says the cart is empty. */
  cart?: CartProps;
  labels?: Partial<HeaderLabels>;
}

const NAV_LINK =
  "hidden min-h-11 items-center px-2 text-[12px] tracking-[0.05em] text-[var(--shared-ink-muted)] transition-colors hover:text-[var(--shared-accent)] lg:flex";

/**
 * The one header of tokenwise.sk and of every prototype.
 *
 *   ≥1024px  [logo]  nav…  [◎ colour] [Aa] [☾] [▭ button] [▨ image] [◇ veil] [◍ language] [cart] [user]
 *   <1024px  [logo…]                                                   [◎] [cart] [user] [☰]
 *
 * Every control right of the nav is an icon and nothing else [founder decision 2026-09-28]:
 * a colour wheel, "Aa" in the face on screen, a moon or a sun for the side on screen, the
 * action in the look on screen, a picture as transparent as the page's and a globe for the
 * language [all four 2026-11-25], a layer over a layer, struck through while the picture's veil
 * is off [2026-11-26], the cart, the figure. Their names live in `aria-label`, and the font, the
 * appearance, the look, the picture's transparency, its veil and the languages are spelled out
 * in the menu below 1024px. Colour, font, appearance, look, transparency and veil step on a
 * click; the globe opens a popup with the languages to choose from.
 *
 * Translucent over the page (the host's background at 88% with a backdrop blur), no bottom
 * rule — as tokenwise.sk's header was before it moved here. Every colour and typeface is a
 * `--shared-*` variable the host maps onto its own tokens; the package reads nothing else.
 */
export function Header({
  variant,
  logo,
  position = "sticky",
  onContact,
  siteOrigin,
  palette,
  font,
  appearance,
  button,
  imageTransparency,
  imageVeil,
  languages = [],
  user,
  signInHref,
  userMenuItems = [],
  onSignOut,
  cart = { count: 0 },
  labels: labelOverrides,
}: HeaderProps) {
  const labels: HeaderLabels = { ...DEFAULT_LABELS, ...labelOverrides };
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const closeMenu = useCallback(() => setMenuOpen(false), [setMenuOpen]);
  // A host with looks gets their answer to the click from the same place as their control.
  const looks = button !== undefined;
  useEffect(() => (looks ? installActionPress() : undefined), [looks]);
  const items = navFor(variant, { hasContact: Boolean(onContact), contactLabel: labels.contact, siteOrigin });

  const positionClass =
    position === "fixed"
      ? "fixed left-0 right-0"
      : position === "absolute"
        ? "absolute left-0 right-0"
        : "sticky";

  return (
    <header
      data-shared-ui={VERSION}
      className={`${positionClass} top-0 z-30 flex items-center justify-between gap-3 py-4 text-[var(--shared-ink)] backdrop-blur-sm`}
      style={{
        background:
          position === "absolute"
            ? undefined
            : "color-mix(in srgb, var(--shared-bg) 88%, transparent)",
        paddingLeft: "var(--shared-gutter)",
        paddingRight: "var(--shared-gutter)",
      }}
    >
      <Wordmark {...logo} />

      <div className="flex shrink-0 items-center gap-1">
        {items.length > 0 && (
          <nav
            aria-label={labels.nav}
            className="hidden items-center gap-1 lg:flex"
            style={{ fontFamily: "var(--shared-font-mono)" }}
          >
            {items.map((item) =>
              item.action === "contact" ? (
                <button key={item.label} type="button" onClick={onContact} className={NAV_LINK}>
                  {item.label}
                </button>
              ) : (
                <Link key={item.label} href={item.href!} className={NAV_LINK}>
                  {item.label}
                </Link>
              )
            )}
          </nav>
        )}

        {palette && <PaletteSwitcher defaultScheme={palette} labels={labels} />}

        {/* Nav, font, appearance and language sit in the bar from 1024px and in the menu
            below it. Measured on tokenwise.sk (2026-09-25): the full row overflows by 213px
            at 640 and 113px at 768, and fits from 900 — so the bar/menu swap is `lg`, not
            `sm`. */}
        {font && (
          <div className="hidden lg:flex">
            <FontSwitcher defaultFont={font} labels={labels} />
          </div>
        )}
        {appearance && (
          <div className="hidden lg:flex">
            <AppearanceSwitcher defaultAppearance={appearance} labels={labels} />
          </div>
        )}
        {/* Rendered at every width and shown from 1024px: a host's own key may press it (the
            golden demo's control pad does), as it presses the palette button. */}
        {button && (
          <div className="hidden lg:flex">
            <ButtonSwitcher defaultStyle={button} labels={labels} />
          </div>
        )}
        {imageTransparency && (
          <div className="hidden lg:flex">
            <ImageTransparencySwitcher defaultStep={imageTransparency} labels={labels} />
          </div>
        )}
        {imageVeil && (
          <div className="hidden lg:flex">
            <ImageVeilSwitcher defaultState={imageVeil} labels={labels} />
          </div>
        )}
        <div className="hidden lg:flex">
          <LanguageSwitcher languages={languages} labels={labels} />
        </div>

        <CartButton cart={cart} labels={labels} />
        {user !== undefined && (
          <UserMenu
            user={user}
            signInHref={signInHref ?? "/login"}
            items={userMenuItems}
            onSignOut={onSignOut ?? (() => {})}
            labels={labels}
          />
        )}

        <button
          ref={toggleRef}
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label={labels.openMenu}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          className="flex h-11 w-11 items-center justify-center text-[var(--shared-ink-muted)] transition-colors hover:text-[var(--shared-accent)] lg:hidden"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden focusable="false">
            <path d="M2 5h16M2 10h16M2 15h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
          </svg>
        </button>
      </div>

      {menuOpen && (
        <MenuPanel
          id={menuId}
          logo={logo}
          items={items}
          onContact={onContact}
          defaultFont={font}
          defaultAppearance={appearance}
          defaultButton={button}
          defaultImageTransparency={imageTransparency}
          defaultImageVeil={imageVeil}
          languages={languages}
          labels={labels}
          toggleRef={toggleRef}
          onClose={closeMenu}
        />
      )}
    </header>
  );
}
