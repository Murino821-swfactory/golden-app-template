import { test, expect, type Page } from "@playwright/test";
import { initialCardLoop } from "../lib/editorial";
import { GALLERY_EDGE, GALLERY_MAX_PHOTOS } from "../lib/gallery";
import { config, landingPresentation } from "../lib/prototype-config";
import { formatLabel, uiCopy } from "./ui-copy";
import { PANEL, closeEditor, editorHint, editorKey, selectInEditor } from "./visual-editor-keys";

/**
 * The gallery on the golden demo's features section (founder, 2026-12-03): every card takes the
 * customer's own photo above its words, "Add photos" adds tiles after the cards, and all of it
 * happens in this browser until the web is saved — no request while the visitor tries the page.
 * Since 2026-12-07 the keys are the visual editor's (PR #156): a card selected in the editor takes,
 * changes and gives up its photo in the panel; "Add photos" is a key of the toolbar.
 */
const editor = uiCopy.visualEditor!;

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
    const panel = page.locator(PANEL);
    const upload = panel.getByRole("button", { name: editor.uploadImage! });
    const remove = panel.getByRole("button", { name: copy.galleryRemove! });

    // No key on the cards themselves: the first card is selected in the editor, and the panel takes it.
    await expect(cards.locator("button")).toHaveCount(0);
    await selectInEditor(page, cards.nth(0).locator("h3"));
    await panel.getByRole("button", { name: editor.selectCard! }).click();
    await expect(remove).toHaveCount(0);
    await choose(page, () => upload.click(), [await photo(page, "shop.jpg")]);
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
    // With a photo the card can give it up; no other card changed.
    await expect(remove).toHaveCount(1);
    for (let i = 1; i < count; i++) await expect(cards.nth(i).locator("img[data-card-photo]")).toHaveCount(0);

    // Changed: the toolbar's "Change image" on a card with a photo asks for a new photo — the
    // library's picture would stand hidden under it.
    const before = await img.getAttribute("src");
    await choose(page, () => editorKey(page, "image").click(), [await photo(page, "door.jpg", "#a52")]);
    await expect(img).not.toHaveAttribute("src", before!);
    await expect(first.locator("[data-card-light]")).toHaveCount(0);

    // Taken away: the card is as it was, with its own light.
    await remove.click();
    await expect(first.locator("img[data-card-photo]")).toHaveCount(0);
    await expect(first).not.toHaveAttribute("data-photo", /.*/);
    await expect(first.locator("[data-card-light]")).toHaveAttribute("data-loop", initialCardLoop(0)!);
    await closeEditor(page);
    expect(api).toEqual([]);
  });

  test("\"Add photos\" adds tiles after the cards, up to the limit, and a tile can be taken away", async ({ page }) => {
    const features = page.locator('[data-section="features"]');
    const add = editorKey(page, "photos");
    await expect(add).toHaveText(copy.galleryAdd!);
    expect((await add.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const tiles = features.locator("ul[data-gallery] > li[data-gallery-photo]");
    await expect(tiles).toHaveCount(0);

    await choose(page, () => add.click(), [await photo(page, "a.jpg"), await photo(page, "b.jpg", "#36c")]);
    await expect(tiles).toHaveCount(2);
    await expect(tiles.first().locator("img")).toHaveAttribute("src", /^blob:/);
    // The cards stay the cards: the tiles are a list of their own after them.
    await expect(features.locator("[data-bento] > li")).toHaveCount(config.content[config.defaultLocale]!.landing!.features!.length);
    const hint = editorHint(page);
    await expect(hint).toHaveText(copy.galleryHint!);

    // Up to the limit: what does not fit is said, and the key rests until a tile goes.
    const many = await Promise.all(Array.from({ length: GALLERY_MAX_PHOTOS }, (_, i) => photo(page, `p${i}.jpg`)));
    await choose(page, () => add.click(), many);
    await expect(tiles).toHaveCount(GALLERY_MAX_PHOTOS);
    await expect(hint).toHaveText(formatLabel(copy.galleryFull!, { max: GALLERY_MAX_PHOTOS }));
    await expect(add).toBeDisabled();

    // A tile selected in the editor is taken away in the panel.
    await selectInEditor(page, tiles.first().locator("img"));
    await page.locator(PANEL).getByRole("button", { name: copy.galleryRemove! }).click();
    await expect(tiles).toHaveCount(GALLERY_MAX_PHOTOS - 1);
    await closeEditor(page);
    await expect(add).toBeEnabled();

    // The section's contract holds: one heading, and no svg for any of it.
    await expect(features.locator("h2")).toHaveCount(1);
    await expect(features.locator("ul[data-gallery] svg")).toHaveCount(0);
    expect(api).toEqual([]);
  });

  test("a file that is not a photo is said so, and nothing changes", async ({ page }) => {
    const features = page.locator('[data-section="features"]');
    await choose(page, () => editorKey(page, "photos").click(), [
      { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a photo") },
    ]);
    await expect(editorHint(page)).toHaveText(copy.galleryFailed!);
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
