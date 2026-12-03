import { test, expect } from "@playwright/test";
import {
  EMPTY_GALLERY,
  GALLERY_MAX_CARDS,
  GALLERY_MAX_INPUT_BYTES,
  GALLERY_MAX_PHOTOS,
  acceptsPhoto,
  fitWithin,
  galleryFromSaved,
  galleryStore,
  isGalleryUrl,
  savedGallery,
  toUpload,
  uploadName,
  uploadPhotos,
  uploadPath,
  withCardPhoto,
  withPhotos,
  withoutCardPhoto,
  withoutPhoto,
  type Gallery,
  type GalleryPhoto,
} from "../lib/gallery";

/**
 * The gallery on the golden demo's features section (founder, 2026-12-03: "upraviť túto sekciu na
 * galériu, v ktorej môže zákazník vložiť vlastné obrázky"): the three cards keep their words as the
 * captions of the customer's own photos, "Add photos" adds tiles of their own, and "Save this web"
 * keeps the photos with the web. The rules are pure.
 */

const STORED = (name: string) =>
  `https://firebasestorage.googleapis.com/v0/b/sw-factory-d4ac5.firebasestorage.app/o/demos%2Fgolden%2Fusers%2Fu1%2Fuploads%2F${"a".repeat(32)}%2F${name}?alt=media&token=0f8fad5b-d9cb-469f-a165-70867728950e`;
const local = (id: string): GalleryPhoto => ({ id, url: `blob:http://localhost/${id}`, blob: new Blob(["x"], { type: "image/webp" }) });
const saved = (name: string): GalleryPhoto => ({ id: STORED(name), url: STORED(name), blob: null });

test.describe("what may be put in", () => {
  test("photos of the usual kinds up to the limit; anything else is refused", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif", "image/heic", "image/heif"]) {
      expect(acceptsPhoto({ type, size: 1024 }), type).toBe(true);
    }
    expect(acceptsPhoto({ type: "image/svg+xml", size: 1024 })).toBe(false);
    expect(acceptsPhoto({ type: "application/pdf", size: 1024 })).toBe(false);
    expect(acceptsPhoto({ type: "image/jpeg", size: 0 })).toBe(false);
    expect(acceptsPhoto({ type: "image/jpeg", size: GALLERY_MAX_INPUT_BYTES })).toBe(true);
    expect(acceptsPhoto({ type: "image/jpeg", size: GALLERY_MAX_INPUT_BYTES + 1 })).toBe(false);
  });

  test("a photo is made smaller to its longer edge, never larger, and keeps its shape", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(5000, 1)).toEqual({ width: 1600, height: 1 });
    expect(fitWithin(1000, 500, 400)).toEqual({ width: 400, height: 200 });
  });
});

test.describe("the cards and the tiles", () => {
  test("a card takes a photo, a second one replaces it, and it can be taken away", () => {
    let gallery = withCardPhoto(EMPTY_GALLERY, 1, local("a"));
    expect(gallery.cards).toEqual({ 1: local("a") });
    gallery = withCardPhoto(gallery, 1, local("b"));
    expect(gallery.cards[1]?.id).toBe("b");
    gallery = withCardPhoto(gallery, 0, local("c"));
    expect(Object.keys(gallery.cards)).toEqual(["0", "1"]);
    gallery = withoutCardPhoto(gallery, 1);
    expect(gallery.cards).toEqual({ 0: local("c") });
    expect(gallery.photos).toEqual([]);
  });

  test("no card past the limit takes a photo", () => {
    expect(withCardPhoto(EMPTY_GALLERY, GALLERY_MAX_CARDS, local("a"))).toBe(EMPTY_GALLERY);
    expect(withCardPhoto(EMPTY_GALLERY, -1, local("a"))).toBe(EMPTY_GALLERY);
  });

  test("added photos become tiles in the order they came, up to the limit — the rest is counted as refused", () => {
    const many = Array.from({ length: GALLERY_MAX_PHOTOS + 2 }, (_, i) => local(`p${i}`));
    const first = withPhotos(EMPTY_GALLERY, many.slice(0, 2));
    expect(first).toEqual({ gallery: { cards: {}, photos: many.slice(0, 2) }, refused: 0 });
    const full = withPhotos(first.gallery, many.slice(2));
    expect(full.gallery.photos.map((p) => p.id)).toEqual(many.slice(0, GALLERY_MAX_PHOTOS).map((p) => p.id));
    expect(full.refused).toBe(2);
    const removed = withoutPhoto(full.gallery, "p3");
    expect(removed.photos.map((p) => p.id)).not.toContain("p3");
    expect(removed.photos).toHaveLength(GALLERY_MAX_PHOTOS - 1);
  });
});

test.describe("saving", () => {
  test("only photos that are not stored yet are uploaded", () => {
    const gallery: Gallery = { cards: { 0: local("a"), 2: saved("photo-1.webp") }, photos: [saved("photo-2.webp"), local("b")] };
    expect(toUpload(gallery).map((p) => p.id)).toEqual(["a", "b"]);
  });

  test("the saved gallery names every card by its place and the tiles in order — stored addresses only", () => {
    const gallery: Gallery = { cards: { 0: saved("photo-1.webp"), 2: saved("photo-2.webp"), 1: local("not-yet") }, photos: [local("x"), saved("photo-3.webp")] };
    expect(savedGallery(gallery, 3)).toEqual({ cards: [STORED("photo-1.webp"), null, STORED("photo-2.webp")], photos: [STORED("photo-3.webp")] });
    // A card the page no longer shows is not saved; a trailing empty card is no entry.
    expect(savedGallery({ cards: { 0: saved("photo-1.webp"), 5: saved("photo-2.webp") }, photos: [] }, 3)).toEqual({ cards: [STORED("photo-1.webp")], photos: [] });
    expect(savedGallery(EMPTY_GALLERY, 3)).toBeNull();
    expect(savedGallery({ cards: { 1: local("a") }, photos: [local("b")] }, 3)).toBeNull();
  });

  test("an upload's place: the visitor's own folder of the demo, one id per upload, a safe name", () => {
    const id = "0123456789abcdef0123456789abcdef";
    expect(uploadPath("golden", "u1", id, uploadName("image/webp", 0))).toBe(`demos/golden/users/u1/uploads/${id}/photo-1.webp`);
    expect(uploadName("image/jpeg", 2)).toBe("photo-3.jpg");
    expect(uploadName("image/png", 0)).toBe("photo-1.png");
  });

  test("a stored address is Firebase Storage's, over https, and nothing else", () => {
    expect(isGalleryUrl(STORED("photo-1.webp"))).toBe(true);
    expect(isGalleryUrl("blob:http://localhost/a")).toBe(false);
    expect(isGalleryUrl("http://firebasestorage.googleapis.com/v0/b/x/o/y")).toBe(false);
    expect(isGalleryUrl("https://evil.example/firebasestorage.googleapis.com/")).toBe(false);
    expect(isGalleryUrl("https://firebasestorage.googleapis.com.evil.example/v0/b/x/o/y")).toBe(false);
    expect(isGalleryUrl(42)).toBe(false);
  });

  test("a saved web's gallery comes back as it was saved; anything else in the answer is left out", () => {
    expect(galleryFromSaved({ cards: [STORED("photo-1.webp"), null, STORED("photo-2.webp")], photos: [STORED("photo-3.webp")] })).toEqual({
      cards: { 0: saved("photo-1.webp"), 2: saved("photo-2.webp") },
      photos: [saved("photo-3.webp")],
    });
    expect(galleryFromSaved({ cards: ["javascript:alert(1)", 7], photos: ["https://evil.example/x.jpg", STORED("photo-1.webp")] })).toEqual({
      cards: {},
      photos: [saved("photo-1.webp")],
    });
    expect(galleryFromSaved(undefined)).toEqual(EMPTY_GALLERY);
    const tooMany = { cards: [], photos: Array.from({ length: GALLERY_MAX_PHOTOS + 3 }, (_, i) => STORED(`photo-${i}.webp`)) };
    expect(galleryFromSaved(tooMany).photos).toHaveLength(GALLERY_MAX_PHOTOS);
  });
});

test.describe("uploadPhotos", () => {
  const ids = ["11111111111111111111111111111111", "22222222222222222222222222222222"];
  const deps = (answer: (path: string) => string) => {
    const put: [string, string][] = [];
    let n = 0;
    return {
      put,
      deps: {
        slug: "golden",
        uid: "u1",
        newId: () => ids[n++]!,
        put: async (path: string, blob: Blob) => (put.push([path, blob.type]), answer(path)),
      },
    };
  };

  test("each photo that lives in this browser goes to the visitor's folder; the answer is its stored address by photo", async () => {
    const gallery: Gallery = { cards: { 1: local("a") }, photos: [saved("photo-9.webp"), local("b")] };
    const { put, deps: d } = deps((path) => STORED(path.split("/").pop()!));
    const urls = await uploadPhotos(gallery, d);
    expect(put).toEqual([
      [`demos/golden/users/u1/uploads/${ids[0]}/photo-1.webp`, "image/webp"],
      [`demos/golden/users/u1/uploads/${ids[1]}/photo-2.webp`, "image/webp"],
    ]);
    expect([...urls]).toEqual([
      ["a", STORED("photo-1.webp")],
      ["b", STORED("photo-2.webp")],
    ]);
  });

  test("an answer that is not a stored address is a failed upload", async () => {
    const { deps: d } = deps(() => "https://evil.example/photo.webp");
    await expect(uploadPhotos({ cards: {}, photos: [local("a")] }, d)).rejects.toThrow();
  });
});

test.describe("the store the section reads", () => {
  test.afterEach(() => galleryStore.clear());

  test("changes are published, and an uploaded photo keeps its place under its stored address", () => {
    let calls = 0;
    const off = galleryStore.subscribe(() => calls++);
    galleryStore.setCard(0, local("a"));
    expect(galleryStore.add([local("b"), local("c")])).toBe(0);
    galleryStore.uploaded(new Map([["a", STORED("photo-1.webp")], ["c", STORED("photo-2.webp")]]));
    expect(galleryStore.get()).toEqual({
      cards: { 0: { id: "a", url: STORED("photo-1.webp"), blob: null } },
      photos: [local("b"), { id: "c", url: STORED("photo-2.webp"), blob: null }],
    });
    galleryStore.remove("b");
    galleryStore.removeCard(0);
    expect(galleryStore.get()).toEqual({ cards: {}, photos: [{ id: "c", url: STORED("photo-2.webp"), blob: null }] });
    off();
    // setCard, add, uploaded, remove, removeCard: five changes, five calls.
    expect(calls).toBe(5);
  });

  test("a saved web's gallery is put on the page whole", () => {
    galleryStore.add([local("x")]);
    galleryStore.show({ cards: [null, STORED("photo-1.webp")], photos: [] });
    expect(galleryStore.get()).toEqual({ cards: { 1: saved("photo-1.webp") }, photos: [] });
  });
});
