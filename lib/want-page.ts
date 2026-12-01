/**
 * "Want this page" — a customer's preview, taken into their own Claude (founder, 2026-11-27,
 * decision 7 of the funnel walk; the wizard 2026-11-29: "a CTA button and a popup with a wizard in
 * three steps — what you get, the terms, and the upload into claude.ai").
 *
 * The golden demo opened from a preview link (`?preview=<token>`, `lib/customer-texts.ts`) offers
 * one action, "Want this page". It opens a wizard of three steps (`components/editorial/want-page.tsx`):
 *   1. what the customer gets: the page as a plugin in their own Claude, to keep changing as they like;
 *   2. the terms, agreed in a checkbox;
 *   3. the install: the page is saved with the factory (`POST` to the preview's own address,
 *      factory-web) and `tokenwise.plugin` is downloaded from `/plugin/preview/<token>`, built from
 *      what was saved; a second button opens Claude's plugin page, where the customer adds the file
 *      (Add → Upload plugin). Claude has no documented link into its upload dialog, so that last
 *      click is the customer's.
 *
 * What is saved: the name and the words the page shows — with the visitor's own edits ("Change
 * texts", recorded here as they happen) — and the look on screen: palette, typeface, dark or light,
 * the action's look, and a brand's colours. Pictures are not: a picture the visitor dropped lives
 * only in their browser, and a preview has no storage for files.
 */
import {
  APPEARANCES,
  BRAND_SCHEME_ID,
  BUTTON_STYLE_IDS,
  COLOR_SCHEME_IDS,
  FONT_IDS,
  type Appearance,
  type ButtonStyleId,
  type ColorSchemeId,
  type FontId,
} from "@tokenwise/shared-ui/theming";
import type { PrototypeConfig } from "./prototype-config";

/** Where the customer adds the file: Claude's own plugin page (Customize → Plugins). */
export const CLAUDE_PLUGINS_URL = "https://claude.ai/customize/plugins";
/** The file's name is the plugin's: Claude adds and replaces a plugin by its name (factory-web). */
export const PLUGIN_FILE_NAME = "tokenwise.plugin";
export const TERMS_URL = "https://tokenwise.sk/terms";
export const PRIVACY_URL = "https://tokenwise.sk/privacy";
/** Where a saved preview's plugin is built: the site's own path, beside `/plugin/<slug>`. */
export const PLUGIN_PATH = "/plugin/preview";

export function pluginUrl(token: string): string {
  return `${PLUGIN_PATH}/${encodeURIComponent(token)}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Whitespace as the page shows it: one space, no ends (the factory compares the same way). */
const normalize = (text: string) => text.replace(/\s+/g, " ").trim();

// ── The visitor's edits ("Change texts"), recorded as the caret leaves a line ─────────────────

const changes = new Map<string, string>();

export const textChanges = {
  /**
   * A line left with other words than it started with. `before` is what the line showed when the
   * editing began; an edit of an edited line leads from its first words to the newest, and a line
   * typed back to its first words is no change. An emptied line is no change either: the page gave
   * its words back (`lib/text-edit.ts` `restore`, `EditableText`).
   */
  record(before: string, after: string): void {
    const from = normalize(before);
    const to = normalize(after);
    if (!from || !to) return;
    let origin = from;
    for (const [first, latest] of changes) if (latest === from) origin = first;
    // Back to its first words — typed so, or emptied and given back by the page — is no change.
    if (to === origin) changes.delete(origin);
    else changes.set(origin, to);
  },
  get: (): ReadonlyMap<string, string> => changes,
  clear(): void {
    changes.clear();
  },
};

/**
 * Pure: `words` with every string the visitor retyped replaced by what they wrote. A line is
 * matched by its whole words: a text the page shows inside a longer line (a date beside a name)
 * is not the customer's, and stays.
 */
export function withTextChanges<T>(words: T, edits: ReadonlyMap<string, string>): T {
  if (edits.size === 0) return words;
  const visit = (value: unknown): unknown => {
    if (typeof value === "string") return edits.get(normalize(value)) ?? value;
    if (Array.isArray(value)) return value.map(visit);
    if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, visit(item)]));
    return value;
  };
  return visit(words) as T;
}

// ── The look on screen ─────────────────────────────────────────────────────────────────────

/** What the header's controls write on `<html>` (`lib/look-tour.ts` `lookOf`). */
export interface LookOnScreen {
  scheme?: string;
  font?: string;
  appearance?: string;
  button?: string;
  imageTransparency?: string;
}

/** The look a saved page keeps: the config's own keys (`theme.colorScheme`, `theme.appearance`,
 * `theme.button`, `patterns.landing.font`, `theme.brand.colors`). */
export interface SavedLook {
  scheme?: ColorSchemeId;
  font?: FontId;
  appearance: Appearance;
  button?: ButtonStyleId;
  brand?: { colors: string[] };
}

const oneOf = <T extends string>(ids: readonly T[], value: string | undefined): T | undefined =>
  value !== undefined && (ids as readonly string[]).includes(value) ? (value as T) : undefined;

/**
 * Pure: the look to keep. Only the page's own ids; the picture's transparency is a visitor's
 * control, not a config key. A brand on screen is kept as its colours (`theme.brand.colors`,
 * 2–19), never its pictures, which exist only in this browser.
 */
export function savedLook(screen: LookOnScreen, brand: { colors: readonly string[] } | null): SavedLook {
  const look: SavedLook = { appearance: oneOf(APPEARANCES, screen.appearance) ?? "dark" };
  const scheme = oneOf(COLOR_SCHEME_IDS, screen.scheme);
  const font = oneOf(FONT_IDS, screen.font);
  const button = oneOf(BUTTON_STYLE_IDS, screen.button);
  if (scheme) look.scheme = scheme;
  if (font) look.font = font;
  if (button) look.button = button;
  if (screen.scheme === BRAND_SCHEME_ID && brand) {
    const colors = brand.colors.filter((color) => /^#?[0-9A-Fa-f]{6}$/.test(color)).slice(0, 19);
    if (colors.length >= 2) look.brand = { colors };
  }
  return look;
}

/**
 * Pure: the saved look a preview's answer carries (`look`, once the visitor wanted the page) → the
 * look to put on screen (shared-ui `showLook`), or null. A saved brand's colours are the plugin's;
 * the preview link shows the palette, face, side and action look.
 */
export function lookToShow(value: unknown): Partial<Pick<SavedLook, "scheme" | "font" | "appearance" | "button">> | null {
  if (!isRecord(value)) return null;
  const text = (key: string) => (typeof value[key] === "string" ? (value[key] as string) : undefined);
  const look: Partial<Pick<SavedLook, "scheme" | "font" | "appearance" | "button">> = {};
  const scheme = oneOf(COLOR_SCHEME_IDS, text("scheme"));
  const font = oneOf(FONT_IDS, text("font"));
  const appearance = oneOf(APPEARANCES, text("appearance"));
  const button = oneOf(BUTTON_STYLE_IDS, text("button"));
  if (scheme) look.scheme = scheme;
  if (font) look.font = font;
  if (appearance) look.appearance = appearance;
  if (button) look.button = button;
  return Object.keys(look).length ? look : null;
}

// ── What is sent ───────────────────────────────────────────────────────────────────────────

export interface WantBody {
  appName: string;
  content: Record<string, unknown>;
  look: SavedLook;
}

/**
 * Pure: the page as the visitor wants it — the name and every language's words the preview shows,
 * with the visitor's edits in the language on screen (they edited that page), and the look.
 */
export function wantBody(shown: PrototypeConfig, locale: string, edits: ReadonlyMap<string, string>, look: SavedLook): WantBody {
  const content: Record<string, unknown> = {};
  for (const language of shown.locales) {
    const words = shown.content[language];
    content[language] = language === locale ? withTextChanges(words, edits) : words;
  }
  return { appName: edits.get(normalize(shown.appName)) ?? shown.appName, content, look };
}

/** Pure: the factory's answer to a save → the plugin's address (the site's own path) and how many
 * lines it kept as they were (a link, an e-mail or a phone number is added after adoption). */
export function savedAnswer(value: unknown): { plugin: string; skipped: number } | null {
  if (!isRecord(value) || value.status !== "saved" || typeof value.plugin !== "string") return null;
  if (!value.plugin.startsWith(`${PLUGIN_PATH}/`)) return null;
  const skipped = typeof value.skipped === "number" && Number.isInteger(value.skipped) && value.skipped > 0 ? value.skipped : 0;
  return { plugin: value.plugin, skipped };
}

// ── The wizard ─────────────────────────────────────────────────────────────────────────────

export type WantStep = 1 | 2 | 3;
export type WantStatus = "idle" | "saving" | "saved" | "failed";

export interface WantView {
  step: WantStep;
  back: boolean;
  /** The forward button of steps 1 and 2. */
  next: "continue" | "agree" | null;
  nextEnabled: boolean;
  /** Step 3: the save-and-download button and the button that opens Claude. */
  install: boolean;
  downloadEnabled: boolean;
  note: Exclude<WantStatus, "idle"> | null;
}

/** Pure: the wizard's state table. Step 3 is never shown before the terms are agreed. */
export function wantView(requested: WantStep, agreed: boolean, status: WantStatus): WantView {
  const step: WantStep = requested === 3 && !agreed ? 2 : requested;
  if (step === 1) return { step, back: false, next: "continue", nextEnabled: true, install: false, downloadEnabled: false, note: null };
  if (step === 2) return { step, back: true, next: "agree", nextEnabled: agreed, install: false, downloadEnabled: false, note: null };
  const saving = status === "saving";
  return { step, back: !saving, next: null, nextEnabled: false, install: true, downloadEnabled: !saving, note: status === "idle" ? null : status };
}
