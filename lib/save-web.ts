/**
 * "Save this web" — the golden demo, kept under the visitor's own account (founder, 2026-12-01:
 * "after the CTA Save this web, or Get started, we open the customer portal straight away through
 * a Google sign-in and save the web's current configuration in the background; the portal's main
 * CTA is the link to the saved version"). No build and no model: the saved web is this page with
 * the visitor's words and look, at its own link.
 *
 * The golden demo — with or without a preview link (`?preview=<token>`, `lib/customer-texts.ts`)
 * — offers one action, "Save this web"; the hero's and the closing band's "Get started" open the
 * same dialog (`components/editorial/save-web.tsx`). The visitor agrees to the terms, signs in
 * with Google on the page, and the page is sent to the factory (`POST /api/saved-web`,
 * factory-web) with their ID token; the answer names the customer portal, which opens with the
 * link to the saved web. It replaced "Want this page" (2026-11-27/29), which took the preview into
 * the visitor's own Claude as a plugin.
 *
 * What is saved: the name and the words the page shows — with the visitor's own edits ("Change
 * texts", recorded here as they happen) — the look on screen: palette, typeface, dark or light,
 * the action's look, and a brand's colours — and, since 2026-12-03, the photos of the features
 * section's gallery (`lib/gallery.ts`): uploaded once the visitor is signed in (`SendDeps.upload`)
 * and sent as their stored addresses. The hero's picture and "My brand"'s pictures are not saved:
 * they live only in the visitor's browser.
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
import type { SavedGallery } from "./gallery";
import type { PrototypeConfig } from "./prototype-config";

export const TERMS_URL = "https://tokenwise.sk/terms";
export const PRIVACY_URL = "https://tokenwise.sk/privacy";
/** Where the page is saved: the site's own API (factory-web `savedWeb`), on the page's origin. */
export const SAVE_API_DEFAULT = "/api/saved-web";

/** The save's address: the site's own API, unless the build names another. */
export function saveApiUrl(): string {
  return process.env.NEXT_PUBLIC_SAVE_API || SAVE_API_DEFAULT;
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

export interface SavedPage {
  appName: string;
  content: Record<string, unknown>;
  look: SavedLook;
  /** The gallery's stored photos (factory-web `saved-web-gallery.ts`); absent: no photos. */
  gallery?: SavedGallery;
}

/**
 * Pure: the page as the visitor wants it — the name and every language's words the page shows,
 * with the visitor's edits in the language on screen (they edited that page), and the look.
 */
export function savedPage(shown: PrototypeConfig, locale: string, edits: ReadonlyMap<string, string>, look: SavedLook): SavedPage {
  const content: Record<string, unknown> = {};
  for (const language of shown.locales) {
    const words = shown.content[language];
    content[language] = language === locale ? withTextChanges(words, edits) : words;
  }
  return { appName: edits.get(normalize(shown.appName)) ?? shown.appName, content, look };
}

/** What the factory is sent (factory-web saved-web-core.ts `parseSaveRequest`). */
export interface SaveBody {
  page: SavedPage;
  /** The language on screen: the saved web's link opens in it. */
  locale: string;
  /** The preview link the page was opened from: that page is then the one kept. */
  preview?: string;
  /** The terms, agreed in the dialog's checkbox — the action does nothing before. */
  terms: true;
  /** E-mails about new features and the web's statistics: the visitor's own tick, never assumed. */
  news: boolean;
}

/** Pure: a save's body. It exists only once the terms are agreed, so `terms` is always true. */
export function saveBody(page: SavedPage, locale: string, preview: string | null, news: boolean): SaveBody {
  return { page, locale, ...(preview ? { preview } : {}), terms: true, news };
}

/** Pure: the factory's answer to a save → the customer portal's address — a path on this site,
 * never another — and how many lines kept the page's own words (a link, an e-mail, a phone). */
export function savedAnswer(value: unknown): { portal: string; skipped: number } | null {
  if (!isRecord(value) || value.status !== "saved" || typeof value.portal !== "string") return null;
  if (!/^\/(?!\/)/.test(value.portal)) return null;
  const skipped = typeof value.skipped === "number" && Number.isInteger(value.skipped) && value.skipped > 0 ? value.skipped : 0;
  return { portal: value.portal, skipped };
}

// ── The dialog ─────────────────────────────────────────────────────────────────────────────

/** `blocked`: the browser kept the Google window shut; `escaping`: an app's built-in browser,
 * where Google signs nobody in; `limit`: the account keeps its ten webs already. */
export type SaveStatus = "idle" | "working" | "blocked" | "escaping" | "limit" | "failed";

export interface SaveView {
  /** A visitor signs in with Google to save; one who is signed in saves. */
  action: "signIn" | "save";
  enabled: boolean;
  busy: boolean;
  note: Exclude<SaveStatus, "idle" | "working"> | null;
}

/** Pure: the dialog's state table. Nothing goes on before the terms are agreed. */
export function saveView(signedIn: boolean, agreed: boolean, status: SaveStatus): SaveView {
  const busy = status === "working";
  return {
    action: signedIn ? "save" : "signIn",
    enabled: agreed && !busy,
    busy,
    note: status === "idle" || status === "working" ? null : status,
  };
}

/** The dialog is opened by its own action and by the page's "Get started" (hero, closing band). */
let dialogOpen = false;
const dialogListeners = new Set<() => void>();
const setDialog = (open: boolean) => {
  if (dialogOpen === open) return;
  dialogOpen = open;
  dialogListeners.forEach((listener) => listener());
};

export const saveDialog = {
  open: () => setDialog(true),
  close: () => setDialog(false),
  get: () => dialogOpen,
  subscribe(listener: () => void): () => void {
    dialogListeners.add(listener);
    return () => void dialogListeners.delete(listener);
  },
};

/**
 * The page's "Get started" on the golden demo (hero, closing band): the dialog, not the template's
 * own sign-in page the link names. The link stays a link — its look's answer to the click plays
 * first (`action-press.ts` holds the click, then lets it through to this), and a page whose
 * scripts never loaded still leads somewhere.
 */
export function openSaveWeb(event: { preventDefault(): void }): void {
  event.preventDefault();
  saveDialog.open();
}

/**
 * tokenwise.sk's project chat opens this page in a new tab and offers "Sign in with Google to
 * save" (founder, 2026-12-02). Its button asks this tab for the dialog with a message rather than
 * loading the page again, which would lose the visitor's edits. Only the page's own site may ask.
 */
export const SAVE_WEB_MESSAGE = "tokenwise:save-web";

export function isSaveWebRequest(data: unknown, origin: string, ownOrigin: string): boolean {
  return origin === ownOrigin && typeof data === "object" && data !== null && (data as { type?: unknown }).type === SAVE_WEB_MESSAGE;
}

// ── The save: sign in, then send ───────────────────────────────────────────────────────────

/** What `signInWithGoogle` answers (`lib/sign-in-policy.ts` `SignInOutcome`). */
type SignIn = "signed-in" | "redirecting" | "escaping" | "cancelled" | "popup-blocked";

export interface SignInDeps {
  signIn(): Promise<SignIn>;
  /** Puts the save aside for a sign-in that leaves the page; `null` takes it back. */
  stash(body: SaveBody | null): void;
}

/**
 * The first half: the Google sign-in. The save is put aside before the window opens, because a
 * browser that blocks the window may sign the visitor in by leaving the page (`redirecting`) — the
 * page comes back signed in and without its memory, and finishes the save from what was put aside.
 * Every other outcome takes it back.
 */
export async function signInToSave(deps: SignInDeps, body: SaveBody): Promise<"signed-in" | "redirecting" | "cancelled" | "blocked" | "escaping"> {
  deps.stash(body);
  let outcome: SignIn;
  try {
    outcome = await deps.signIn();
  } catch (error) {
    deps.stash(null);
    throw error;
  }
  if (outcome === "redirecting") return "redirecting";
  deps.stash(null);
  return outcome === "popup-blocked" ? "blocked" : outcome;
}

export interface SendDeps {
  /** The signed-in visitor's Firebase ID token, or null. */
  idToken(): Promise<string | null>;
  /**
   * The gallery's photos, uploaded into the signed-in visitor's own folder: their stored addresses,
   * or null when the page has none. A failed upload fails the save (`lib/gallery.ts` `uploadPhotos`).
   */
  upload?(): Promise<SavedGallery | null>;
  post(idToken: string, body: SaveBody): Promise<{ status: number; body: unknown }>;
  /** Opens the customer portal. */
  go(url: string): void;
}

/**
 * The second half: the gallery's photos go up, then the page goes to the factory with the
 * visitor's token, and the portal opens.
 */
export async function sendSave(deps: SendDeps, body: SaveBody): Promise<"saved" | "limit" | "failed"> {
  try {
    const idToken = await deps.idToken();
    if (!idToken) return "failed";
    const gallery = deps.upload ? await deps.upload() : null;
    if (gallery) body = { ...body, page: { ...body.page, gallery } };
    const response = await deps.post(idToken, body);
    const answer = response.status === 200 ? savedAnswer(response.body) : null;
    if (answer) {
      deps.go(answer.portal);
      return "saved";
    }
    return response.status === 409 && isRecord(response.body) && response.body.status === "limit" ? "limit" : "failed";
  } catch {
    return "failed";
  }
}

// ── A save put aside for a sign-in that leaves the page ────────────────────────────────────

/** How long a save put aside is still the visitor's wish: the length of a sign-in, not a day. */
export const PENDING_SAVE_MS = 10 * 60_000;
const PENDING_SAVE_KEY = "tokenwise.pendingSave";

/** Pure: what was put aside, if it is a save with the terms agreed and still fresh. */
export function parsePendingSave(text: string | null, now: number): SaveBody | null {
  if (!text) return null;
  let kept: unknown;
  try {
    kept = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(kept) || typeof kept.at !== "number" || now < kept.at || now - kept.at > PENDING_SAVE_MS) return null;
  const body = kept.body;
  if (!isRecord(body) || body.terms !== true || typeof body.locale !== "string" || typeof body.news !== "boolean") return null;
  if (!isRecord(body.page) || typeof body.page.appName !== "string" || !isRecord(body.page.content) || !isRecord(body.page.look)) return null;
  return body as unknown as SaveBody;
}

/** The tab's own storage: it survives the trip to Google and back, and nothing else. */
export const pendingSave = {
  put(body: SaveBody | null): void {
    try {
      if (body) sessionStorage.setItem(PENDING_SAVE_KEY, JSON.stringify({ at: Date.now(), body }));
      else sessionStorage.removeItem(PENDING_SAVE_KEY);
    } catch {
      // Storage may be blocked (private mode): the save then needs the window, not the redirect.
    }
  },
  /** What was put aside, once: reading it takes it. */
  take(): SaveBody | null {
    try {
      const body = parsePendingSave(sessionStorage.getItem(PENDING_SAVE_KEY), Date.now());
      sessionStorage.removeItem(PENDING_SAVE_KEY);
      return body;
    } catch {
      return null;
    }
  },
};
