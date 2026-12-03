"use client";
/**
 * The gallery's photos, read in the visitor's browser (`lib/gallery.ts`): a photo the visitor puts
 * in is drawn again at `GALLERY_EDGE` at most and kept as WebP (JPEG where the browser cannot write
 * WebP), turned the way the camera held it. Nothing is sent: the copy lives at a `blob:` address
 * until "Save this web" uploads it. A phone's 12-megapixel photo becomes a few hundred kilobytes.
 */
import { acceptsPhoto, fitWithin, type GalleryPhoto } from "@/lib/gallery";

const QUALITY = 0.85;
let made = 0;

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close(): void }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    // Some browsers read a picture (HEIC in Safari) only through an <img>.
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url) };
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }
}

function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  const as = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));
  return as("image/webp").then(async (webp) => {
    // A browser that cannot write WebP answers PNG: JPEG is smaller for a photo.
    if (webp && webp.type === "image/webp") return webp;
    const jpeg = await as("image/jpeg");
    if (!jpeg) throw new Error("the photo could not be written");
    return jpeg;
  });
}

/** One photo, made ready for the page. Throws for a file the gallery does not take or cannot read. */
export async function readPhoto(file: File): Promise<GalleryPhoto> {
  if (!acceptsPhoto(file)) throw new Error("not a photo the gallery takes");
  const picture = await decode(file);
  try {
    const size = fitWithin(picture.width, picture.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.imageSmoothingQuality = "high";
    context.drawImage(picture.source, 0, 0, size.width, size.height);
    const blob = await encode(canvas);
    return { id: `local-${Date.now().toString(36)}-${++made}`, url: URL.createObjectURL(blob), blob };
  } finally {
    picture.close();
  }
}

/** Several photos, in the order they were picked; `failed` counts those that could not be read. */
export async function readPhotos(files: readonly File[]): Promise<{ photos: GalleryPhoto[]; failed: number }> {
  const photos: GalleryPhoto[] = [];
  let failed = 0;
  for (const file of files) {
    try {
      photos.push(await readPhoto(file));
    } catch {
      failed++;
    }
  }
  return { photos, failed };
}
