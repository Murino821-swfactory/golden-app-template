/**
 * "Save this web" keeps "My brand"'s picture and logo (founder, 2026-12-02: "obrázok sa neuloží").
 * This module turns them into what the save carries (`SavePictures`, `lib/save-web.ts`): bytes in
 * base64, small enough to travel and to be kept (factory-web saved-web-core.ts keeps a picture up to
 * 1.5 MB and a logo up to 500 kB, by their own bytes: WebP, PNG or JPEG).
 *
 * A picture that already fits goes as it is — so a saved web's picture, saved again, is the same
 * file. Anything else (a large photo, an SVG logo) is drawn again, smaller, as a WebP — a PNG or a
 * JPEG where the browser draws no WebP — keeping see-through parts where it has them.
 *
 * The bytes come from the brand itself (`BrandTry.image.blob`, kept when it was put in), never from
 * fetching a `blob:` address, which tokenwise.sk's Content-Security-Policy (`connect-src 'self'`)
 * refuses. A saved web's picture is on this site, so it can be fetched back.
 */
import type { BrandTry } from "./brand-try";
import type { SavePictures } from "./save-web";

export type PictureKind = "image" | "logo";

/** Under the factory's limits, so a picture drawn here is never refused there. */
export const PICTURE_LIMITS: Record<PictureKind, { bytes: number; edge: number }> = {
  image: { bytes: 1_400_000, edge: 1920 },
  logo: { bytes: 480_000, edge: 800 },
};

const SENDABLE = ["image/webp", "image/png", "image/jpeg"];

/** Pure: whether a picture may be sent as it is. */
export function sendsAsIs(picture: { type: string; size: number; width: number; height: number }, kind: PictureKind): boolean {
  const limit = PICTURE_LIMITS[kind];
  return SENDABLE.includes(picture.type) && picture.size > 0 && picture.size <= limit.bytes && Math.max(picture.width, picture.height) <= limit.edge;
}

/** Pure: the long edges to draw a picture at — the largest it may have, then a fifth smaller each time. */
export function pictureEdges(longEdge: number, kind: PictureKind): number[] {
  const first = Math.min(Math.round(longEdge), PICTURE_LIMITS[kind].edge);
  return Array.from({ length: 5 }, (_, i) => Math.round(first * 0.8 ** i));
}

/** Pure: the formats to draw in, best first; a picture with see-through parts keeps them. */
export function encodingsFor(alpha: boolean): string[] {
  return alpha ? ["image/webp", "image/png"] : ["image/webp", "image/jpeg"];
}

// ── In the browser ─────────────────────────────────────────────────────────────────────────

async function sourceOf(picture: { url: string; blob?: Blob }): Promise<Blob | null> {
  if (picture.blob) return picture.blob;
  // A saved web's picture, put back from its address on this site.
  if (!picture.url.startsWith("/")) return null;
  const response = await fetch(picture.url, { cache: "force-cache" });
  return response.ok ? response.blob() : null;
}

interface Drawable {
  image: CanvasImageSource;
  width: number;
  height: number;
  close(): void;
}

/** The picture, ready to draw. An SVG logo is no bitmap to Chromium: it is drawn through an image. */
async function drawable(source: Blob): Promise<Drawable> {
  try {
    const bitmap = await createImageBitmap(source);
    return { image: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(source);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
    // An SVG without a size of its own is drawn at the logo's edge.
    return { image, width: image.naturalWidth || 800, height: image.naturalHeight || 800, close: () => URL.revokeObjectURL(url) };
  }
}

function encode(picture: Drawable, edge: number, type: string): Promise<Blob | null> {
  const scale = Math.min(1, edge / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  canvas.getContext("2d")!.drawImage(picture.image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.86));
}

/** The picture as it may be sent, or null when it cannot be made small enough. */
async function prepared(source: Blob, kind: PictureKind, alpha: boolean): Promise<Blob | null> {
  const picture = await drawable(source);
  try {
    if (sendsAsIs({ type: source.type, size: source.size, width: picture.width, height: picture.height }, kind)) return source;
    for (const edge of pictureEdges(Math.max(picture.width, picture.height), kind)) {
      for (const type of encodingsFor(alpha)) {
        const blob = await encode(picture, edge, type);
        // A browser that draws no WebP answers a PNG: it is sent if it fits.
        if (blob && SENDABLE.includes(blob.type) && blob.size > 0 && blob.size <= PICTURE_LIMITS[kind].bytes) return blob;
      }
    }
    return null;
  } finally {
    picture.close();
  }
}

function base64Of(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * The brand's picture and logo as the save carries them; a picture that cannot be read or made
 * small enough is left out, never the whole save.
 */
export async function picturesFor(brand: BrandTry | null): Promise<SavePictures> {
  const pictures: SavePictures = {};
  if (!brand) return pictures;
  const one = async (picture: { url: string; blob?: Blob }, kind: PictureKind, alpha: boolean): Promise<string | null> => {
    try {
      const source = await sourceOf(picture);
      const blob = source ? await prepared(source, kind, alpha) : null;
      return blob ? await base64Of(blob) : null;
    } catch {
      return null;
    }
  };
  const [image, logo] = await Promise.all([
    brand.image ? one(brand.image, "image", brand.image.frameless) : null,
    brand.logo ? one(brand.logo, "logo", true) : null,
  ]);
  if (image && brand.image) pictures.image = { data: image, frame: !brand.image.frameless };
  if (logo) pictures.logo = { data: logo };
  return pictures;
}
