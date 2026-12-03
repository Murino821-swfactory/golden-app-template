/**
 * look-tour.ts — the golden demo's tour of looks, its pure half (founder, 2026-11-26: "as the
 * visitor scrolls down the golden demo, every new section changes to a random combination of
 * colour, transparency, font, CTA and dark & light mode; the language stays").
 *
 * From the look on screen, the next one, in which every control changes — so each section shows
 * all five at work: a palette, a face, a look of the action and a step of the picture's
 * transparency drawn at random from the ones not on screen, and the other side. At the end of the
 * page (founder, 2026-12-03: "when I come to the end and cannot scroll any further, change only the
 * colours") a further scroll changes the palette alone (`nextColour`).
 * `components/editorial/look-tour.tsx` decides when; shared-ui's `showLook` puts it on the page
 * without storing it.
 */
import {
  APPEARANCES,
  BUTTON_STYLE_IDS,
  COLOR_SCHEME_IDS,
  FONT_IDS,
  IMAGE_TRANSPARENCY_STEPS,
} from "@tokenwise/shared-ui/theming";
import type { Look } from "@tokenwise/shared-ui";

/** What `<html>` says about each control; any of it may be missing. */
export type LookOnScreen = Partial<Record<keyof Look, string>>;

/** Read off `<html>`, the marks the header's controls read too. Dark is the page without the
 * light mark (`lib/theme-appearance.ts`). */
export function lookOf(html: { dataset: DOMStringMap }): LookOnScreen {
  const { scheme, font, appearance, button, imageTransparency } = html.dataset;
  return { scheme, font, appearance: appearance === "light" ? "light" : "dark", button, imageTransparency };
}

/** One of `ids` other than `current`, drawn at random. */
function other<T extends string>(ids: readonly T[], current: string | undefined, random: () => number): T {
  const rest = ids.filter((id) => id !== current);
  return rest[Math.floor(random() * rest.length)]!;
}

/** A look in which every control shows something other than `now`. */
export function nextLook(now: LookOnScreen, random: () => number = Math.random): Look {
  return {
    scheme: other(COLOR_SCHEME_IDS, now.scheme, random),
    font: other(FONT_IDS, now.font, random),
    appearance: other(APPEARANCES, now.appearance, random),
    button: other(BUTTON_STYLE_IDS, now.button, random),
    imageTransparency: other(IMAGE_TRANSPARENCY_STEPS, now.imageTransparency, random),
  };
}

/** At the end of the page: another palette, drawn at random; every other control stays. */
export function nextColour(now: LookOnScreen, random: () => number = Math.random): Pick<Look, "scheme"> {
  return { scheme: other(COLOR_SCHEME_IDS, now.scheme, random) };
}

/** The window's foot stands at the document's foot — nothing left to scroll down. A pixel short
 * still counts: positions are fractional on a zoomed or high-density screen. */
export function atTheEnd(at: { scrollY: number; innerHeight: number; scrollHeight: number }): boolean {
  return at.scrollY + at.innerHeight >= at.scrollHeight - 1;
}
