"use client";

import { useEffect } from "react";
import { DEFAULT_LABELS, type HeaderLabels } from "../header/labels";
import { installActionPress } from "../theming/action-press";
import type { ButtonStyleId } from "../theming/button-styles";
import type { Appearance, ColorSchemeId } from "../theming/color-schemes";
import type { FontId } from "../theming/font-families";
import type { ImageTransparency } from "../theming/image-transparency";
import type { ImageVeil } from "../theming/image-veil";
import { AppearanceSwitcher } from "./AppearanceSwitcher";
import { ButtonSwitcher } from "./ButtonSwitcher";
import { FontSwitcher } from "./FontSwitcher";
import { ImageTransparencySwitcher } from "./ImageTransparencySwitcher";
import { ImageVeilSwitcher } from "./ImageVeilSwitcher";
import { PaletteSwitcher } from "./PaletteSwitcher";

/**
 * The page's looks in one place outside the header (0.14.0) — the golden demo's editor keeps them
 * in its toolbar's "Look" panel (founder, 2026-12-07: the same settings in the header and the
 * toolbar were a duplicate). The same switchers the header renders, as full-width rows that spell
 * out what is on screen, in the header's order: colour, font, dark/light, the action's look, the
 * picture's transparency, its veil. Each one is optional, as it is in the header; a host that puts
 * them here leaves them out of `Header`.
 *
 * The same stores and the same `data-shared-control` names as the header's, so a pick is stored
 * and `ThemeBootstrap` brings it back before the first paint, exactly as a pick in the header.
 * With `button`, the action's answer to the click (`installActionPress`) is installed here — mount
 * this for the whole page view, not only while it is seen, or the hold stops when it is hidden.
 */
export function LookControls({
  palette,
  font,
  appearance,
  button,
  imageTransparency,
  imageVeil,
  labels: labelOverrides,
}: {
  palette?: ColorSchemeId;
  font?: FontId;
  appearance?: Appearance;
  button?: ButtonStyleId;
  imageTransparency?: ImageTransparency;
  imageVeil?: ImageVeil;
  labels?: Partial<HeaderLabels>;
}) {
  const labels: HeaderLabels = { ...DEFAULT_LABELS, ...labelOverrides };
  const looks = button !== undefined;
  useEffect(() => (looks ? installActionPress() : undefined), [looks]);
  return (
    <>
      {palette && <PaletteSwitcher defaultScheme={palette} labels={labels} layout="row" />}
      {font && <FontSwitcher defaultFont={font} labels={labels} layout="row" />}
      {appearance && <AppearanceSwitcher defaultAppearance={appearance} labels={labels} layout="row" />}
      {button && <ButtonSwitcher defaultStyle={button} labels={labels} layout="row" />}
      {imageTransparency && <ImageTransparencySwitcher defaultStep={imageTransparency} labels={labels} layout="row" />}
      {imageVeil && <ImageVeilSwitcher defaultState={imageVeil} labels={labels} layout="row" />}
    </>
  );
}
