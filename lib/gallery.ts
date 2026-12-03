/**
 * The gallery of the golden demo's features section (founder, 2026-12-03: "upraviť túto sekciu na
 * galériu, v ktorej môže zákazník vložiť vlastné obrázky"; chosen the same night: the cards stay as
 * the captions of the customer's photos, "Add photos" adds tiles of their own, and the photos are
 * kept with the web by "Save this web").
 *
 * - **A card takes a photo** (`withCardPhoto`): the customer's own picture fills the card above its
 *   words, in place of the stage's light loop; a second one replaces it, and it can be taken away.
 * - **"Add photos" adds tiles** (`withPhotos`) after the cards, up to `GALLERY_MAX_PHOTOS`.
 * - **Until the web is saved a photo lives in this browser** — a `blob:` address of a copy made
 *   smaller here (`lib/gallery-photo.ts`): nothing is sent while the visitor tries the page.
 * - **"Save this web" uploads what is not stored yet** (`toUpload`) into the visitor's own folder of
 *   the demo in Firebase Storage (`uploadPath`, factory-web `storage.rules`: signed in, verified,
 *   images up to 20 MB), and sends the stored addresses (`savedGallery`) with the page. The factory
 *   keeps only addresses of that visitor's own folder (factory-web `saved-web-gallery.ts`).
 * - **A saved web shows them again** (`galleryFromSaved`, `components/editorial/customer-texts.tsx`).
 *
 * Pure except the store's `revokeObjectURL` of a photo nobody shows any more.
 */
import { useSyncExternalStore } from "react";

/** What the pickers offer. HEIC is what an iPhone takes; a browser that cannot read it says so. */
export const GALLERY_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif";
const ACCEPTED = new Set(GALLERY_ACCEPT.split(","));
/** The largest file a visitor may put in — a phone's photo at full size fits. */
export const GALLERY_MAX_INPUT_BYTES = 25 * 1024 * 1024;
/** A photo is kept at this longer edge at most: sharp on a card two columns wide, light to load. */
export const GALLERY_EDGE = 1600;
/** Tiles "Add photos" may add after the cards. */
export const GALLERY_MAX_PHOTOS = 9;
/** Cards a photo may be put in (the factory keeps no more). */
export const GALLERY_MAX_CARDS = 12;
/** Where a stored photo is served: Firebase Storage's download address. */
const STORAGE_ORIGIN = "https://firebasestorage.googleapis.com";

export interface GalleryPhoto {
  /** Stable while the photo is on the page; a stored photo is known by its address. */
  id: string;
  /** `blob:` while it lives in this browser, the stored address once it is saved. */
  url: string;
  /** The copy to upload; null once it is stored. */
  blob: Blob | null;
}

export interface Gallery {
  /** By the card's place in the section. */
  cards: Readonly<Record<number, GalleryPhoto>>;
  /** The tiles after the cards, in the order they were added. */
  photos: readonly GalleryPhoto[];
}

/** What a saved web keeps: each card by its place (null: the card's own picture), then the tiles. */
export interface SavedGallery {
  cards: (string | null)[];
  photos: string[];
}

export const EMPTY_GALLERY: Gallery = Object.freeze({ cards: Object.freeze({}), photos: Object.freeze([]) as readonly GalleryPhoto[] });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// ── What may be put in ─────────────────────────────────────────────────────────────────────

export function acceptsPhoto(file: { type: string; size: number }): boolean {
  return ACCEPTED.has(file.type) && file.size > 0 && file.size <= GALLERY_MAX_INPUT_BYTES;
}

/** The size a photo is kept at: its longer edge at most `edge`, never enlarged, its shape kept. */
export function fitWithin(width: number, height: number, edge: number = GALLERY_EDGE): { width: number; height: number } {
  const scale = Math.min(1, edge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// ── The cards and the tiles ────────────────────────────────────────────────────────────────

export function withCardPhoto(gallery: Gallery, index: number, photo: GalleryPhoto): Gallery {
  if (!Number.isInteger(index) || index < 0 || index >= GALLERY_MAX_CARDS) return gallery;
  return { ...gallery, cards: { ...gallery.cards, [index]: photo } };
}

export function withoutCardPhoto(gallery: Gallery, index: number): Gallery {
  if (!(index in gallery.cards)) return gallery;
  const cards = { ...gallery.cards };
  delete cards[index];
  return { ...gallery, cards };
}

/** The tiles after the cards gain `photos` in order, up to the limit; the rest is `refused`. */
export function withPhotos(gallery: Gallery, photos: readonly GalleryPhoto[]): { gallery: Gallery; refused: number } {
  const room = Math.max(0, GALLERY_MAX_PHOTOS - gallery.photos.length);
  const taken = photos.slice(0, room);
  return { gallery: taken.length ? { ...gallery, photos: [...gallery.photos, ...taken] } : gallery, refused: photos.length - taken.length };
}

export function withoutPhoto(gallery: Gallery, id: string): Gallery {
  return { ...gallery, photos: gallery.photos.filter((photo) => photo.id !== id) };
}

/** Every photo on the page: the cards' in their order, then the tiles. */
export function galleryPhotos(gallery: Gallery): GalleryPhoto[] {
  const cards = Object.keys(gallery.cards)
    .map(Number)
    .sort((a, b) => a - b)
    .map((index) => gallery.cards[index]!);
  return [...cards, ...gallery.photos];
}

// ── Saving ─────────────────────────────────────────────────────────────────────────────────

/** Firebase Storage's own download address over https — nothing else is shown or saved. */
export function isGalleryUrl(url: unknown): url is string {
  if (typeof url !== "string" || !url.startsWith(`${STORAGE_ORIGIN}/`)) return false;
  try {
    const parsed = new URL(url);
    return parsed.origin === STORAGE_ORIGIN && parsed.pathname.startsWith("/v0/b/");
  } catch {
    return false;
  }
}

/** The photos the save uploads: those that live in this browser only. */
export function toUpload(gallery: Gallery): GalleryPhoto[] {
  return galleryPhotos(gallery).filter((photo) => photo.blob !== null && !isGalleryUrl(photo.url));
}

/** The file's name in the visitor's folder: its place among the uploads and its kind. */
export function uploadName(type: string, index: number): string {
  const extension = type === "image/jpeg" ? "jpg" : type === "image/png" ? "png" : "webp";
  return `photo-${index + 1}.${extension}`;
}

/**
 * The visitor's own folder of the demo (factory-web `storage.rules`:
 * `demos/{slug}/users/{uid}/uploads/{uploadId}/{name}` — signed in with a verified address, an
 * image up to 20 MB, never overwritten). `uploadId` is 32 hex characters.
 */
export function uploadPath(slug: string, uid: string, uploadId: string, name: string): string {
  return `demos/${slug}/users/${uid}/uploads/${uploadId}/${name}`;
}

/**
 * What a save sends: every card the page shows by its place — its stored photo or null — and the
 * tiles' stored photos in order. A photo not stored yet is not named; an empty trailing card is no
 * entry. Null when nothing is stored.
 */
export function savedGallery(gallery: Gallery, cardCount: number): SavedGallery | null {
  const cards: (string | null)[] = [];
  for (let index = 0; index < Math.min(cardCount, GALLERY_MAX_CARDS); index++) {
    const url = gallery.cards[index]?.url;
    cards.push(isGalleryUrl(url) ? url : null);
  }
  while (cards.length && cards[cards.length - 1] === null) cards.pop();
  const photos = gallery.photos.map((photo) => photo.url).filter(isGalleryUrl);
  return cards.length || photos.length ? { cards, photos } : null;
}

export interface UploadDeps {
  slug: string;
  /** The signed-in visitor: their own folder is the only one the rules let them write. */
  uid: string;
  /** 32 hex characters, one per upload: an upload never overwrites another. */
  newId(): string;
  /** Stores the file and answers its download address (`firebase/storage`, `lib/gallery-upload.ts`). */
  put(path: string, blob: Blob): Promise<string>;
}

/**
 * The save's upload: every photo that lives in this browser only goes to the visitor's folder, one
 * after another, named by its place among the uploads. Answers each photo's stored address by its
 * id (`galleryStore.uploaded`). An answer that is not a stored address fails the save.
 */
export async function uploadPhotos(gallery: Gallery, deps: UploadDeps): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  for (const [index, photo] of toUpload(gallery).entries()) {
    const blob = photo.blob!;
    const url = await deps.put(uploadPath(deps.slug, deps.uid, deps.newId(), uploadName(blob.type, index)), blob);
    if (!isGalleryUrl(url)) throw new Error("the upload answered no stored address");
    urls.set(photo.id, url);
  }
  return urls;
}

/** A saved web's answer → the gallery on the page; anything that is not a stored address is left out. */
export function galleryFromSaved(value: unknown): Gallery {
  if (!isRecord(value)) return EMPTY_GALLERY;
  const stored = (url: string): GalleryPhoto => ({ id: url, url, blob: null });
  const cards: Record<number, GalleryPhoto> = {};
  if (Array.isArray(value.cards)) {
    value.cards.slice(0, GALLERY_MAX_CARDS).forEach((url, index) => {
      if (isGalleryUrl(url)) cards[index] = stored(url);
    });
  }
  const photos = Array.isArray(value.photos) ? value.photos.filter(isGalleryUrl).slice(0, GALLERY_MAX_PHOTOS).map(stored) : [];
  return { cards, photos };
}

// ── The store the section reads (outside React: the save reads it too) ────────────────────

let current: Gallery = EMPTY_GALLERY;
const listeners = new Set<() => void>();

/** A photo that lived in this browser and is shown nowhere now: its copy is let go. */
function release(before: Gallery, after: Gallery): void {
  const kept = new Set(galleryPhotos(after).map((photo) => photo.url));
  for (const photo of galleryPhotos(before)) {
    if (photo.url.startsWith("blob:") && !kept.has(photo.url) && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(photo.url);
  }
}

function publish(next: Gallery): void {
  if (next === current) return;
  release(current, next);
  current = next;
  for (const listener of listeners) listener();
}

export const galleryStore = {
  get: (): Gallery => current,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  setCard: (index: number, photo: GalleryPhoto) => publish(withCardPhoto(current, index, photo)),
  removeCard: (index: number) => publish(withoutCardPhoto(current, index)),
  /** Adds tiles; answers how many did not fit. */
  add(photos: readonly GalleryPhoto[]): number {
    const { gallery, refused } = withPhotos(current, photos);
    publish(gallery);
    return refused;
  },
  remove: (id: string) => publish(withoutPhoto(current, id)),
  /** The save stored these photos: each keeps its place under its stored address. */
  uploaded(urls: ReadonlyMap<string, string>): void {
    const swap = (photo: GalleryPhoto): GalleryPhoto => {
      const url = urls.get(photo.id);
      return url ? { id: photo.id, url, blob: null } : photo;
    };
    publish({
      cards: Object.fromEntries(Object.entries(current.cards).map(([index, photo]) => [index, swap(photo)])),
      photos: current.photos.map(swap),
    });
  },
  /** A saved web's gallery, put on the page whole. */
  show: (saved: unknown) => publish(galleryFromSaved(saved)),
  clear: () => publish(EMPTY_GALLERY),
};

export function useGallery(): Gallery {
  return useSyncExternalStore(galleryStore.subscribe, galleryStore.get, () => EMPTY_GALLERY);
}
