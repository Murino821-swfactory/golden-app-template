import { test, expect } from "@playwright/test";
import { PICTURE_LIMITS, encodingsFor, pictureEdges, sendsAsIs } from "../lib/save-pictures";

/**
 * "Save this web" keeps the pictures of "My brand" (founder, 2026-12-02: "obrázok sa neuloží"). The
 * page sends them to the factory beside the page, small enough to travel and to be kept: a picture
 * that already fits goes as it is — so a saved picture saved again is the same file — and anything
 * else is drawn again, smaller, in a format every browser shows. The rules are pure.
 */

test.describe("what is sent as it is", () => {
  test("a WebP, PNG or JPEG within its weight and its edge", () => {
    expect(sendsAsIs({ type: "image/webp", size: 400_000, width: 1600, height: 900 }, "image")).toBe(true);
    expect(sendsAsIs({ type: "image/png", size: 300_000, width: 800, height: 400 }, "logo")).toBe(true);
    expect(sendsAsIs({ type: "image/jpeg", size: PICTURE_LIMITS.image.bytes, width: 1920, height: 1080 }, "image")).toBe(true);
  });

  test("never an SVG, a GIF or a picture too heavy or too large", () => {
    expect(sendsAsIs({ type: "image/svg+xml", size: 2_000, width: 100, height: 100 }, "logo")).toBe(false);
    expect(sendsAsIs({ type: "image/gif", size: 2_000, width: 100, height: 100 }, "image")).toBe(false);
    expect(sendsAsIs({ type: "image/png", size: PICTURE_LIMITS.image.bytes + 1, width: 1600, height: 900 }, "image")).toBe(false);
    expect(sendsAsIs({ type: "image/webp", size: 100_000, width: 3000, height: 2000 }, "image")).toBe(false);
    expect(sendsAsIs({ type: "image/png", size: 100_000, width: 1200, height: 300 }, "logo")).toBe(false);
  });

  test("stays under what the factory keeps (saved-web-core.ts: 1.5 MB and 500 kB)", () => {
    expect(PICTURE_LIMITS.image.bytes).toBeLessThan(1_500_000);
    expect(PICTURE_LIMITS.logo.bytes).toBeLessThan(500_000);
  });
});

test.describe("what is drawn again", () => {
  test("at the edge it may have, then a fifth smaller each time, never larger than it was", () => {
    expect(pictureEdges(4000, "image")).toEqual([1920, 1536, 1229, 983, 786]);
    expect(pictureEdges(1000, "image")).toEqual([1000, 800, 640, 512, 410]);
    expect(pictureEdges(2400, "logo")).toEqual([800, 640, 512, 410, 328]);
  });

  test("a picture with see-through parts keeps them; a photo becomes a WebP, else a JPEG", () => {
    expect(encodingsFor(true)).toEqual(["image/webp", "image/png"]);
    expect(encodingsFor(false)).toEqual(["image/webp", "image/jpeg"]);
  });
});
