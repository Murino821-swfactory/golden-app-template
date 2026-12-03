import { test, expect, type Page } from "@playwright/test";
import { initialCardLoop } from "../lib/editorial";
import { GALLERY_EDGE, GALLERY_MAX_PHOTOS } from "../lib/gallery";
import { config, landingPresentation } from "../lib/prototype-config";
import { formatLabel, uiCopy } from "./ui-copy";

/**
 * The gallery on the golden demo's features section (founder, 2026-12-03): every card takes the
 * customer's own photo above its words, "Add photos" adds tiles after the cards, and all of it
 * happens in this browser until the web is saved — no request while the visitor tries the page.
 */

const sections: readonly string[] = config.patterns.landing?.sections ?? [];
const TRY = config.patterns.landing?.tryIt === true && landingPresentation(config) === "editorial" && sections.includes("features");
const copy = uiCopy.landing!;

/** A photo drawn in the page: wider than the gallery keeps, so the copy must come out smaller. */
async function photo(page: Page, name: string, colour = "#2a7"): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const data = await page.evaluate(
    async ({ colour, edge }) => {
      const canvas = document.createElement("canvas");
      canvas.width = edge + 400;
      canvas.height = Math.round((edge + 400) * 0.75);
      const c = canvas.getContext("2d")!;
      c.fillStyle = colour;
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.fillStyle = "#fff";
      c.fillRect(100, 100, 300, 200);
      return canvas.toDataURL("image/jpeg", 0.9).split(",")[1]!;
    },
    { colour, edge: GALLERY_EDGE }
  );
  return { name, mimeType: "image/jpeg", buffer: Buffer.from(data, "base64") };
}

async function choose(page: Page, press: () => Promise<void>, files: { name: string; mimeType: string; buffer: Buffer }[]) {
  const chooser = page.waitForEvent("filechooser");
  await press();
  await (await chooser).setFiles(files);
}

test.describe("the features section is a gallery of the customer's own photos", () => {
  test.skip(!TRY, "only the golden demo lets a visitor put photos in");

  let api: string[];
  test.beforeEach(async ({ page }) => {
    api = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.pathname.includes("/api/") || url.hostname === "firebasestorage.googleapis.com") api.push(req.url());
    });
    await page.goto("./");
  });

  test("every card takes a photo above its words, in place of its light; it can be changed and taken away", async ({ page }) => {
    const features = page.locator('[data-section="features"]');
    const cards = features.locator("[data-bento] > li");
    const count = await cards.count();
    const key = (i: number) => cards.nth(i).locator("button[data-try='photo']");

    // One key in every card, a touch target, each saying which card it fills.
    await expect(cards.locator("button[data-try='photo']")).toHaveCount(count);
    const names = await cards.locator("button[data-try='photo']").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
    expect(new Set(names).size).toBe(count);
    for (let i = 0; i < count; i++) {
      await expect(key(i)).toHaveText(copy.galleryInsert!);
      expect((await key(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    await choose(page, () => key(0).click(), [await photo(page, "shop.jpg")]);
    const first = cards.nth(0);
    const img = first.locator("img[data-card-photo]");
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("src", /^blob:/);
    await expect(img).toHaveAttribute("alt", formatLabel(copy.galleryPhotoAlt!, { n: "01" }));
    // The copy is made smaller in the browser, never sent anywhere.
    const width = await img.evaluate((el: HTMLImageElement) => el.decode().then(() => el.naturalWidth));
    expect(width).toBe(GALLERY_EDGE);
    await expect(first).toHaveAttribute("data-photo", "");
    await expect(first.locator("[data-card-light]")).toHaveCount(0);
    // The photo stands above the card's words: they are its caption.
    const photoBox = (await img.boundingBox())!;
    const titleBox = (await first.locator("h3").boundingBox())!;
    expect(photoBox.y + photoBox.height).toBeLessThanOrEqual(titleBox.y + 1);
    // With a photo the card's keys change it or take it away; the library's picture would be hidden.
    await expect(key(0)).toHaveText(copy.galleryChange!);
    await expect(first.locator("button[data-try='image']")).toHaveCount(0);
    await expect(first.locator("button[data-try='photo-remove']")).toHaveText(copy.galleryRemove!);
    // No other card changed.
    for (let i = 1; i < count; i++) await expect(cards.nth(i).locator("img[data-card-photo]")).toHaveCount(0);

    // Changed: the new photo takes the card.
    const before = await img.getAttribute("src");
    await choose(page, () => key(0).click(), [await photo(page, "door.jpg", "#a52")]);
    await expect(img).not.toHaveAttribute("src", before!);

    // Taken away: the card is as it was, with its own light.
    await first.locator("button[data-try='photo-remove']").click();
    await expect(first.locator("img[data-card-photo]")).toHaveCount(0);
    await expect(first).not.toHaveAttribute("data-photo", /.*/);
    await expect(first.locator("[data-card-light]")).toHaveAttribute("data-loop", initialCardLoop(0)!);
    await expect(key(0)).toHaveText(copy.galleryInsert!);
    expect(api).toEqual([]);
  });

  test("\"Add photos\" adds tiles after the cards, up to the limit, and a tile can be taken away", async ({ page }) => {
    const features = page.locator('[data-section="features"]');
    const add = features.locator("[data-try-bar] button[data-try='photos']");
    await expect(add).toHaveText(copy.galleryAdd!);
    const tiles = features.locator("ul[data-gallery] > li[data-gallery-photo]");
    await expect(tiles).toHaveCount(0);

    await choose(page, () => add.click(), [await photo(page, "a.jpg"), await photo(page, "b.jpg", "#36c")]);
    await expect(tiles).toHaveCount(2);
    await expect(tiles.first().locator("img")).toHaveAttribute("src", /^blob:/);
    // The cards stay the cards: the tiles are a list of their own after them.
    await expect(features.locator("[data-bento] > li")).toHaveCount(config.content[config.defaultLocale]!.landing!.features!.length);
    const hint = features.locator("[data-try-bar] [data-try-hint]");
    await expect(hint).toHaveText(copy.galleryHint!);

    // The list ends on a tile that adds more.
    const more = features.locator("ul[data-gallery] button[data-try='photos']");
    await expect(more).toHaveText(copy.galleryAdd!);
    const many = await Promise.all(Array.from({ length: GALLERY_MAX_PHOTOS }, (_, i) => photo(page, `p${i}.jpg`)));
    await choose(page, () => more.click(), many);
    await expect(tiles).toHaveCount(GALLERY_MAX_PHOTOS);
    await expect(hint).toHaveText(formatLabel(copy.galleryFull!, { max: GALLERY_MAX_PHOTOS }));
    await expect(more).toHaveCount(0);

    await tiles.first().locator("button[data-try='photo-remove']").click();
    await expect(tiles).toHaveCount(GALLERY_MAX_PHOTOS - 1);
    await expect(more).toHaveCount(1);

    // The section's contract holds: one heading, and no svg for any of it.
    await expect(features.locator("h2")).toHaveCount(1);
    await expect(features.locator("[data-try-bar] svg, ul[data-gallery] svg")).toHaveCount(0);
    expect(api).toEqual([]);
  });

  test("a file that is not a photo is said so, and nothing changes", async ({ page }) => {
    const features = page.locator('[data-section="features"]');
    await choose(page, () => features.locator("[data-try-bar] button[data-try='photos']").click(), [
      { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a photo") },
    ]);
    await expect(features.locator("[data-try-bar] [data-try-hint]")).toHaveText(copy.galleryFailed!);
    await expect(features.locator("ul[data-gallery]")).toHaveCount(0);
  });

  test("a photo dropped on a card fills that card; dropped beside the cards it becomes a tile", async ({ page }) => {
    const features = page.locator('[data-section="features"]');
    const cards = features.locator("[data-bento] > li");
    const { buffer } = await photo(page, "drop.jpg");
    const drop = (selector: string) =>
      page.evaluate(
        async ({ selector, data }) => {
          const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
          const transfer = new DataTransfer();
          transfer.items.add(new File([bytes], "drop.jpg", { type: "image/jpeg" }));
          const target = document.querySelector(selector)!;
          target.dispatchEvent(new DragEvent("dragover", { dataTransfer: transfer, bubbles: true, cancelable: true }));
          target.dispatchEvent(new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }));
        },
        { selector, data: buffer.toString("base64") }
      );
    const last = (await cards.count()) - 1;
    await drop(`[data-section="features"] [data-bento] > li:nth-child(${last + 1}) h3`);
    await expect(cards.nth(last).locator("img[data-card-photo]")).toBeVisible();
    await drop(`[data-section="features"] h2`);
    await expect(features.locator("ul[data-gallery] > li[data-gallery-photo]")).toHaveCount(1);
    expect(api).toEqual([]);
  });
});
