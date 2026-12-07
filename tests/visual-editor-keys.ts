import { expect, type Locator, type Page } from "@playwright/test";
import { config } from "../lib/prototype-config";

/**
 * The golden demo's controls since 2026-12-07 (PR #156): one floating toolbar, the visual editor
 * (`components/editorial/visual-editor.tsx`). It replaced the hero's control pad, the two bars
 * under the hero and the features heading, each feature card's own "Change image" key and the
 * dock of "Change texts". Its keys carry the old `data-try` names, so the suites ask for them the
 * same way: `editorKey(page, "texts")`.
 *
 * What a card's own key did, the editor does on a selection: "Edit page", a click on the card,
 * then the toolbar's "Change image" (`selectInEditor`).
 */
export const TOOLBAR = "[data-visual-editor-toolbar]";
export const PANEL = "[data-visual-editor-panel]";
export const LOOK = "[data-visual-editor-look]";

/** The golden demo: the editor is mounted, and the page's look is the editor's (2026-12-07). */
export const GOLDEN = config.patterns.landing?.tryIt === true;

export type EditorKey = "edit" | "image" | "texts" | "look" | "brand" | "arrange" | "photos" | "save" | "done";

export function editorKey(page: Page, key: EditorKey): Locator {
  return page.locator(`${TOOLBAR} button[data-try='${key}']`);
}

/** The line under the keys: what the last key did, or what the real function does on the visitor's own page. */
export function editorHint(page: Page): Locator {
  return page.locator(`${TOOLBAR} [data-try-hint]`);
}

/** "My brand"'s file input (the toolbar's key opens it). */
export function brandInput(page: Page): Locator {
  return page.locator(`${TOOLBAR} input[data-try-input='brand']`);
}

/** Opens the editor ("Edit page") if it is not open, and selects what `target` points at. */
export async function selectInEditor(page: Page, target: Locator): Promise<void> {
  const edit = editorKey(page, "edit");
  if ((await edit.getAttribute("aria-pressed")) !== "true") await edit.click();
  await expect(edit).toHaveAttribute("aria-pressed", "true");
  // On a phone the sticky header covers the top of the window, and the open panel and the toolbar
  // its lower part: a visitor scrolls what they want into the band between and taps it. The test
  // does the same — the element's top just under the header, a real click near its top left
  // corner (Playwright would centre it, under the panel).
  await target.evaluate((el) => {
    const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    window.scrollBy(0, el.getBoundingClientRect().top - header - 12);
  });
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + 6, box.y + 6);
  await expect(page.locator(PANEL)).toBeVisible();
}

/** Closes the editor's selection mode, so a click on the page acts again. */
export async function closeEditor(page: Page): Promise<void> {
  const done = editorKey(page, "done");
  if (await done.count()) await done.click();
  await expect(editorKey(page, "edit")).toHaveAttribute("aria-pressed", "false");
}

/**
 * Where the page's look controls are — colour, font, dark/light, the action's look, the picture's
 * transparency and its veil (`[data-shared-control]`). A customer's prototype (and tokenwise.sk):
 * the header. The golden demo since 2026-12-07 (founder: one place, no duplicate): the toolbar's
 * "Look" panel, opened here if it is not — the landing only, where the editor is mounted.
 */
export async function looks(page: Page): Promise<Locator> {
  if (!GOLDEN) return page.getByRole("banner");
  const key = editorKey(page, "look");
  if ((await key.getAttribute("aria-expanded")) !== "true") await key.click();
  const panel = page.locator(LOOK);
  await expect(panel).toBeVisible();
  return panel;
}

/** Closes the "Look" panel if it is open (the golden demo), so it lies over nothing. */
export async function closeLooks(page: Page): Promise<void> {
  if (!GOLDEN) return;
  if (await page.locator(LOOK).isVisible()) await page.keyboard.press("Escape");
  await expect(page.locator(LOOK)).toBeHidden();
}
