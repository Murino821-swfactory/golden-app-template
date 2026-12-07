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
 * texts", recorded here as they happen) — and the look on screen: palette, typeface, dark or light,
 * the action's look, the hero's film and the cards' pictures the visitor picked ("Change image"),
 * and a brand ("My brand"): its colours, its headline's weight, and — beside the page, as bytes
 * (`lib/save-pictures.ts`) — its picture and logo (founder, 2026-12-02: "obrázok sa neuloží"). The
 * factory keeps the pictures with the web and the saved look names them at the site's own
 * addresses (`/api/saved-web/<token>/<file>`), which a saved web's link puts back on the page.
 * Since 2026-12-03 also the photos of the features section's gallery (`lib/gallery.ts`): uploaded
 * once the visitor is signed in (`SendDeps.upload`) and sent as their stored addresses.
 *
 * A new version (founder, 2026-12-03): the customer who opened their own saved web from the portal,
 * signed in, is not asked again — "Save this web" saves the page at once as a NEW version of that web
 * at a new link (`saveRoute`, `versionBody`, `sendVersion`), the previous one stays under the portal's
 * "Earlier webs", and the customer stays on the page with "Saved ✓" (`versionSave`). The factory
 * decides whose web it is: a web that is not the visitor's sends them to the dialog after all.
 */
import {
  APPEARANCES,
  BUTTON_STYLE_IDS,
  COLOR_SCHEME_IDS,
  FONT_IDS,
  type Appearance,
  type ButtonStyleId,
  type ColorSchemeId,
  type FontId,
} from "@tokenwise/shared-ui/theming";
import { CARD_LOOPS, type CardLoopName } from "./editorial";
import type { SavedGallery } from "./gallery";
import { HERO_FILMS, type HeroFilmName } from "./hero-film";
import { PREVIEW_TOKEN } from "./customer-texts";
import type { PrototypeConfig } from "./prototype-config";
import type { HeroLayout } from "./hero-layout";
import { sanitizeVisualEdits, type VisualEdit } from "./visual-edits";
import type { MapPlace } from "./map-place";
import type { TryPictures } from "./try-pictures";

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
 * `theme.button`, `patterns.landing.font`, `patterns.landing.film`, `theme.brand`), and the cards'
 * pictures by card. A brand's picture and logo travel beside it (`SaveBody.pictures`); the factory
 * writes their addresses into the look it keeps. */
export interface SavedLook {
  scheme?: ColorSchemeId;
  font?: FontId;
  appearance: Appearance;
  button?: ButtonStyleId;
  film?: HeroFilmName;
  /** Each feature card's picture, by card; null where the card wears what it started with. */
  cards?: (CardLoopName | null)[];
  brand?: { colors: string[]; display?: { weight: number } };
  /** The hero's sectors as the visitor arranged them (founder, 2026-12-03; `lib/hero-layout.ts`). */
  hero?: HeroLayout;
  /** Deterministic preview property overrides saved with the page. */
  visual?: VisualEdit[];
  /** The map's place the visitor picked (2026-12-07, `lib/map-place.ts`). */
  map?: MapPlace;
}

/** What `savedLook` reads of a brand put in with "My brand" (`lib/brand-try.ts` `BrandTry`). */
export interface BrandOnScreen {
  colors: readonly string[];
  font: { weight: number } | null;
}

const oneOf = <T extends string>(ids: readonly T[], value: string | undefined): T | undefined =>
  value !== undefined && (ids as readonly string[]).includes(value) ? (value as T) : undefined;

const HEX = /^#?[0-9A-Fa-f]{6}$/;

/**
 * Pure: the look to keep. Only the page's own ids; the picture's transparency is a visitor's
 * control, not a config key. A brand put in with "My brand" is kept with its colours (2–19) and its
 * headline's weight whenever it is on the page — its picture stays on the page under another
 * palette too, so that palette is kept beside it. The film and the cards' pictures are kept only
 * where the visitor changed them, and the hero's sectors only where the visitor arranged them
 * (`heroArrange.toSave()`, nothing for the hero as it opens), and the map's place only where the
 * visitor moved it (`mapPlace.toSave()`).
 */
export function savedLook(screen: LookOnScreen, brand: BrandOnScreen | null, pictures?: TryPictures, hero?: HeroLayout, visual?: readonly VisualEdit[], map?: MapPlace): SavedLook {
  const look: SavedLook = { appearance: oneOf(APPEARANCES, screen.appearance) ?? "dark" };
  const scheme = oneOf(COLOR_SCHEME_IDS, screen.scheme);
  const font = oneOf(FONT_IDS, screen.font);
  const button = oneOf(BUTTON_STYLE_IDS, screen.button);
  if (scheme) look.scheme = scheme;
  if (font) look.font = font;
  if (button) look.button = button;
  const film = pictures?.film ? oneOf(HERO_FILMS, pictures.film) : undefined;
  if (film) look.film = film;
  const indexes = Object.keys(pictures?.cards ?? {}).map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < 12);
  if (pictures && indexes.length) {
    look.cards = Array.from({ length: Math.max(...indexes) + 1 }, (_, i) => oneOf(CARD_LOOPS, pictures.cards[i]) ?? null);
  }
  if (brand) {
    const colors = brand.colors.filter((color) => HEX.test(color)).slice(0, 19);
    if (colors.length >= 2) {
      look.brand = { colors };
      if (brand.font) look.brand.display = { weight: brand.font.weight };
    }
  }
  if (hero) look.hero = hero;
  const visualEdits = sanitizeVisualEdits(visual);
  if (visualEdits.length) look.visual = visualEdits;
  if (map) look.map = map;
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

// ── A saved web's pictures, put back ───────────────────────────────────────────────────────

/** A picture the factory keeps with a saved web: its own folder on this site, a name of its bytes. */
const SAVED_PICTURE = /^\/api\/saved-web\/[A-Za-z0-9_-]{20,64}\/[a-f0-9]{32}\.(webp|png|jpg)$/;

export interface SavedBrand {
  colors: string[];
  appearance: Appearance;
  weight?: number;
  image?: { src: string; frame: boolean };
  logo?: string;
}

/**
 * Pure: the brand a saved web's look carries → the brand to put back on the page ("My brand",
 * `lib/brand-try.ts` `showSavedBrand`), or null. A picture comes only from the saved web's own
 * folder on this site: an address that is anything else is dropped, the brand kept.
 */
export function savedBrandToShow(value: unknown): SavedBrand | null {
  if (!isRecord(value) || !isRecord(value.brand) || !Array.isArray(value.brand.colors)) return null;
  const brand = value.brand;
  const colors = (brand.colors as unknown[]).filter((c): c is string => typeof c === "string" && HEX.test(c)).slice(0, 19);
  if (colors.length < 2) return null;
  const shown: SavedBrand = { colors, appearance: oneOf(APPEARANCES, typeof value.appearance === "string" ? value.appearance : undefined) ?? "dark" };
  const weight = isRecord(brand.display) ? brand.display.weight : undefined;
  if (typeof weight === "number" && Number.isInteger(weight) && weight >= 100 && weight <= 900) shown.weight = weight;
  if (isRecord(brand.image) && typeof brand.image.src === "string" && SAVED_PICTURE.test(brand.image.src)) {
    shown.image = { src: brand.image.src, frame: brand.image.frame !== false };
  }
  if (typeof brand.logo === "string" && SAVED_PICTURE.test(brand.logo)) shown.logo = brand.logo;
  return shown;
}

/** Pure: the hero's film and the cards' pictures a saved look carries, where they are the page's own. */
export function savedPicturesToShow(value: unknown): Partial<TryPictures> | null {
  if (!isRecord(value)) return null;
  const shown: { film?: HeroFilmName; cards?: Record<number, CardLoopName> } = {};
  const film = oneOf(HERO_FILMS, typeof value.film === "string" ? value.film : undefined);
  if (film) shown.film = film;
  if (Array.isArray(value.cards)) {
    const cards: Record<number, CardLoopName> = {};
    value.cards.slice(0, 12).forEach((card, i) => {
      const loop = oneOf(CARD_LOOPS, typeof card === "string" ? card : undefined);
      if (loop) cards[i] = loop;
    });
    if (Object.keys(cards).length) shown.cards = cards;
  }
  return Object.keys(shown).length ? shown : null;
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

/**
 * A brand's picture and logo, as bytes (base64) — the factory keeps them with the web
 * (factory-web saved-web-core.ts `parseSavePictures`: WebP, PNG or JPEG, read off their bytes).
 * `frame: false` is a cut-out key visual, shown without the hero's frame.
 */
export interface SavePictures {
  image?: { data: string; frame: boolean };
  logo?: { data: string };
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
  /** "My brand"'s picture and logo, when the page wears them. */
  pictures?: SavePictures;
}

/** Pure: a save's body. It exists only once the terms are agreed, so `terms` is always true. */
export function saveBody(page: SavedPage, locale: string, preview: string | null, news: boolean, pictures?: SavePictures): SaveBody {
  const sent = pictures && (pictures.image || pictures.logo) ? { pictures } : {};
  return { page, locale, ...(preview ? { preview } : {}), terms: true, news, ...sent };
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
 * where Google signs nobody in. A full account is never refused (factory-web, 2026-12-07): the
 * oldest saved web gives way. */
export type SaveStatus = "idle" | "working" | "blocked" | "escaping" | "failed";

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
 * What a click on the page's own action does is decided by `SaveWeb` (`components/editorial/
 * save-web.tsx`): the dialog, or — for the customer's own web, opened signed in — a new version at
 * once (2026-12-03). With nobody to decide (the component is not mounted), the dialog opens.
 */
let requestHandler: (() => void) | null = null;

export const saveRequest = {
  ask(): void {
    if (requestHandler) requestHandler();
    else saveDialog.open();
  },
  handle(handler: (() => void) | null): void {
    requestHandler = handler;
  },
};

/**
 * The page's "Get started" on the golden demo (hero, closing band): "Save this web", not the
 * template's own sign-in page the link names. The link stays a link — its look's answer to the
 * click plays first (`action-press.ts` holds the click, then lets it through to this), and a page
 * whose scripts never loaded still leads somewhere.
 */
export function openSaveWeb(event: { preventDefault(): void }): void {
  event.preventDefault();
  saveRequest.ask();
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

export interface SendDeps<B = SaveBody> {
  /** The signed-in visitor's Firebase ID token, or null. */
  idToken(): Promise<string | null>;
  /**
   * The gallery's photos, uploaded into the signed-in visitor's own folder: their stored addresses,
   * or null when the page has none. A failed upload fails the save (`lib/gallery.ts` `uploadPhotos`).
   */
  upload?(): Promise<SavedGallery | null>;
  post(idToken: string, body: B): Promise<{ status: number; body: unknown }>;
  /** Opens the customer portal. */
  go(url: string): void;
}

/** The gallery's photos go up once the visitor is signed in; the page then names their addresses. */
async function withUploadedGallery<T extends { page: SavedPage }>(upload: SendDeps["upload"], body: T): Promise<T> {
  const gallery = upload ? await upload() : null;
  return gallery ? { ...body, page: { ...body.page, gallery } } : body;
}

/**
 * The second half: the gallery's photos go up, then the page goes to the factory with the
 * visitor's token, and the portal opens.
 */
export async function sendSave(deps: SendDeps, body: SaveBody): Promise<"saved" | "failed"> {
  try {
    const idToken = await deps.idToken();
    if (!idToken) return "failed";
    const response = await deps.post(idToken, await withUploadedGallery(deps.upload, body));
    const answer = response.status === 200 ? savedAnswer(response.body) : null;
    if (answer) {
      deps.go(answer.portal);
      return "saved";
    }
    return "failed";
  } catch {
    return "failed";
  }
}

// ── A new version of the customer's own web (founder, 2026-12-03) ─────────────────────────

/**
 * Pure: where a click on "Save this web" goes. A signed-in visitor on a saved web's link is, as far
 * as the page can tell, the customer back from the portal: the page is saved at once as a new
 * version. Anything else — nobody signed in, the golden demo itself — asks in the dialog, which
 * holds the terms and the sign-in. Whose web it is, the factory decides (`sendVersion`).
 */
export function saveRoute(signedIn: boolean, preview: string | null): "version" | "dialog" {
  return signedIn && preview ? "version" : "dialog";
}

/**
 * What the factory is sent for a new version (factory-web saved-web.ts, `version: true`): the page
 * as `SaveBody` carries it and the web it is a version of. No agreement and no e-mail answer: the
 * customer gave both when the web was first saved, and the factory keeps them on their record.
 */
export interface VersionBody {
  page: SavedPage;
  locale: string;
  /** The saved web the page was opened from: the new version is a version of it. */
  preview: string;
  version: true;
  pictures?: SavePictures;
}

/** Pure: a new version's body. */
export function versionBody(page: SavedPage, locale: string, preview: string, pictures?: SavePictures): VersionBody {
  const sent = pictures && (pictures.image || pictures.logo) ? { pictures } : {};
  return { page, locale, preview, version: true, ...sent };
}

/** `dialog`: not the visitor's web, or no agreement on record — the dialog asks after all. */
export type VersionOutcome = { status: "saved"; preview: string; portal: string } | { status: "dialog" | "failed" };

/** Pure: the factory's answer to a new version → the new web's token and the portal, both on this site. */
export function versionAnswer(value: unknown): { preview: string; portal: string } | null {
  const saved = savedAnswer(value);
  if (!saved || !isRecord(value) || typeof value.token !== "string" || !PREVIEW_TOKEN.test(value.token)) return null;
  return { preview: value.token, portal: saved.portal };
}

/** A new version: the gallery's photos go up, then the page goes to the factory with the visitor's token. */
export async function sendVersion(deps: Omit<SendDeps<VersionBody>, "go">, body: VersionBody): Promise<VersionOutcome> {
  try {
    const idToken = await deps.idToken();
    if (!idToken) return { status: "failed" };
    const response = await deps.post(idToken, await withUploadedGallery(deps.upload, body));
    const answer = response.status === 200 ? versionAnswer(response.body) : null;
    if (answer) return { status: "saved", ...answer };
    const refusal = isRecord(response.body) ? response.body.status : null;
    if ((response.status === 409 && refusal === "not-yours") || (response.status === 400 && refusal === "terms")) return { status: "dialog" };
    return { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}

/**
 * Pure: the page's own address with the new version's link — what the page then says it is, so a
 * reload shows the newest and the next save is a version of it. A path on this site, never another.
 */
export function withPreview(href: string, token: string): string {
  const url = new URL(href);
  url.searchParams.set("preview", token);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** What the page says while and after it saves a version: the note at the window's foot. */
export type VersionSaveState = { status: "idle" | "working" | "failed" } | { status: "saved"; portal: string };

let versionState: VersionSaveState = { status: "idle" };
const versionListeners = new Set<() => void>();

export const versionSave = {
  get: (): VersionSaveState => versionState,
  set(next: VersionSaveState): void {
    versionState = next;
    versionListeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void): () => void {
    versionListeners.add(listener);
    return () => void versionListeners.delete(listener);
  },
};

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
  // Pictures that are not pictures are dropped; the save is still the visitor's.
  if (body.pictures !== undefined && !picturesKept(body.pictures)) delete body.pictures;
  return body as unknown as SaveBody;
}

function picturesKept(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const data = (v: unknown) => v === undefined || (isRecord(v) && typeof v.data === "string" && v.data.length > 0);
  return data(value.image) && data(value.logo) && (value.image !== undefined || value.logo !== undefined);
}

/**
 * Pure: what is put aside, best first — the whole save, then the same save without its pictures,
 * which a tab's storage (a few MB) may have no room for. A save put aside without them still keeps
 * the words and the look.
 */
export function pendingSaveTexts(body: SaveBody, now: number): string[] {
  const texts = [JSON.stringify({ at: now, body })];
  if (body.pictures) {
    const rest: SaveBody = { ...body };
    delete rest.pictures;
    texts.push(JSON.stringify({ at: now, body: rest }));
  }
  return texts;
}

/** The tab's own storage: it survives the trip to Google and back, and nothing else. */
export const pendingSave = {
  put(body: SaveBody | null): void {
    try {
      if (!body) return void sessionStorage.removeItem(PENDING_SAVE_KEY);
      for (const text of pendingSaveTexts(body, Date.now())) {
        try {
          return void sessionStorage.setItem(PENDING_SAVE_KEY, text);
        } catch {
          // No room for the pictures: the next text is the save without them.
        }
      }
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
