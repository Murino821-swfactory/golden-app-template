import { test, expect, type Page } from "@playwright/test";
import { config } from "../lib/prototype-config";
import { editorKey } from "./visual-editor-keys";

/**
 * The hero's sectors on the golden demo (founder, 2026-12-03: "rozdeľ mi hero sekciu na jednotlivé
 * sektory, ktoré sú samostatne ovládateľné, ťahom myšou ich vieš premiestňovať"; chosen: a grid the
 * sectors snap to, hide and put back, a phone stacks them in the same order, "Save this web" keeps
 * the layout). The rules are `tests/hero-layout-logic.spec.ts`; here the page: the "Arrange" key
 * (the control pad's until 2026-12-07, the visual editor's toolbar's since), the mouse, the
 * keyboard, hiding, the dock, and a saved layout coming back. The golden demo's hero has no product
 * frame since 2026-12-07, so it has no `frame` sector either.
 */

const TRY = config.patterns.landing?.tryIt === true;
const TOKEN = "Pw7_previewToken-0001x";

const hero = (page: Page) => page.locator("[data-section='hero']");
const sector = (page: Page, id: string) => hero(page).locator(`[data-hero-sector='${id}']`);
const arrangeKey = (page: Page) => editorKey(page, "arrange");
const dock = (page: Page) => page.locator("[data-hero-arrange-dock]");
const html = (page: Page) => page.locator("html");

async function box(page: Page, id: string) {
  const b = await sector(page, id).boundingBox();
  if (!b) throw new Error(`no box for ${id}`);
  return b;
}

async function startArranging(page: Page) {
  await page.goto("./");
  await arrangeKey(page).click();
  await expect(html(page)).toHaveAttribute("data-hero-arranging", "");
}

/** A drag by the mouse: from the sector's middle until its top left corner lies on `to`. */
async function drag(page: Page, id: string, to: { x: number; y: number }) {
  const from = await box(page, id);
  const start = { x: from.x + Math.min(40, from.width / 2), y: from.y + Math.min(20, from.height / 2) };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + (to.x - from.x), start.y + (to.y - from.y), { steps: 12 });
  await page.mouse.up();
}

test.describe("the hero in sectors", () => {
  test.skip(!TRY, "the golden demo only: a customer's page has no sectors to arrange");

  test("the copy and the action are sectors of one grid; at rest nothing of the arranging shows", async ({ page }) => {
    await page.goto("./");
    const ids = await hero(page).locator("[data-hero-sector]").evaluateAll((els) => els.map((el) => el.getAttribute("data-hero-sector")));
    expect(ids).toEqual(["logo", "headline", "lead", "action"]);
    await expect(sector(page, "headline").locator("h1")).toHaveCount(1);
    await expect(sector(page, "action").locator("[data-save-web]")).toHaveCount(1);
    await expect(hero(page).locator("[data-hero-frame]")).toHaveCount(0);
    await expect(hero(page).locator("[data-hero-tools], [data-hero-guide]")).toHaveCount(0);
    await expect(dock(page)).toHaveCount(0);
    // Read top to bottom as it was before it had sectors.
    const ys = await Promise.all(ids.map((id) => box(page, id!).then((b) => b.y)));
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
  });

  test("on a phone the sectors stack in their order and there is no Arrange key", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "the phone");
    await page.goto("./");
    await expect(arrangeKey(page)).toBeHidden();
    const ids = ["logo", "headline", "lead", "action"];
    const ys = await Promise.all(ids.map((id) => box(page, id).then((b) => b.y)));
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
  });
});

test.describe("arranging the hero with the mouse", () => {
  test.skip(!TRY, "the golden demo only");
  test.beforeEach(({}, info) => test.skip(info.project.name === "mobile", "a mouse and a wide window"));

  test("Arrange shows the twelve columns, a handle on every sector, Hide on the four that may go, and the dock", async ({ page }) => {
    await startArranging(page);
    await expect(arrangeKey(page)).toHaveAttribute("aria-pressed", "true");
    await expect(hero(page).locator("[data-hero-guide]")).toHaveCount(12);
    for (const id of ["logo", "headline", "lead", "action"]) await expect(sector(page, id).locator("[data-hero-grip]")).toHaveCount(1);
    for (const id of ["logo", "headline", "lead"]) await expect(sector(page, id).locator("[data-hero-hide]")).toHaveCount(1);
    // "Save this web", the funnel's way on, always stays.
    await expect(sector(page, "action").locator("[data-hero-hide]")).toHaveCount(0);
    await expect(dock(page)).toBeVisible();
    await expect(dock(page).locator("[data-hero-reset]")).toBeDisabled();
    await dock(page).locator("[data-hero-arrange-done]").click();
    await expect(html(page)).not.toHaveAttribute("data-hero-arranging", "");
    await expect(hero(page).locator("[data-hero-tools], [data-hero-guide]")).toHaveCount(0);
  });

  test("a sector dragged onto another takes its place and snaps to a column; Reset puts the hero back", async ({ page }) => {
    await startArranging(page);
    const headline = await box(page, "headline");
    await drag(page, "action", { x: headline.x, y: headline.y });
    // The action now stands before the headline.
    expect((await box(page, "action")).y).toBeLessThan((await box(page, "headline")).y);
    // Its left edge lies on a column of the grid.
    const lefts = await hero(page).locator("[data-hero-guide]").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().left));
    const left = (await box(page, "action")).x;
    expect(lefts.some((x) => Math.abs(x - left) <= 1)).toBe(true);
    // The drop did not press the action: no dialog.
    await expect(page.locator("[data-save-dialog]")).toBeHidden();
    const reset = dock(page).locator("[data-hero-reset]");
    await expect(reset).toBeEnabled();
    await reset.click();
    expect((await box(page, "action")).y).toBeGreaterThan((await box(page, "lead")).y);
    await expect(reset).toBeDisabled();
  });

  test("while arranging a press on the action moves nothing and opens nothing; after Done it saves again", async ({ page }) => {
    await startArranging(page);
    await sector(page, "action").locator("[data-save-web]").click();
    await expect(page.locator("[data-save-dialog]")).toBeHidden();
    await dock(page).locator("[data-hero-arrange-done]").click();
    await sector(page, "action").locator("[data-save-web]").click();
    await expect(page.locator("[data-save-dialog]")).toBeVisible();
  });

  test("a hidden sector gives its room up and keeps its words for readers; Show puts it back", async ({ page }) => {
    await startArranging(page);
    await sector(page, "headline").locator("[data-hero-hide]").click();
    await expect(sector(page, "headline")).toHaveAttribute("data-hero-hidden", "");
    // The page keeps its one h1 for screen readers and search, it only takes no room.
    await expect(hero(page).locator("h1")).toHaveCount(1);
    expect((await box(page, "headline")).height).toBeLessThanOrEqual(1);
    const show = dock(page).locator("[data-hero-show='headline']");
    await expect(show).toBeVisible();
    await show.click();
    await expect(sector(page, "headline")).not.toHaveAttribute("data-hero-hidden", "");
    expect((await box(page, "headline")).y).toBeLessThan((await box(page, "lead")).y);
  });

  test("the keyboard moves the sector whose handle has the focus", async ({ page }) => {
    await startArranging(page);
    await sector(page, "lead").locator("[data-hero-grip]").focus();
    await page.keyboard.press("ArrowUp");
    expect((await box(page, "lead")).y).toBeLessThan((await box(page, "headline")).y);
    await expect(sector(page, "lead").locator("[data-hero-grip]")).toBeFocused();
  });

  test("Escape ends the arranging, and so does Change texts", async ({ page }) => {
    await startArranging(page);
    await page.keyboard.press("Escape");
    await expect(html(page)).not.toHaveAttribute("data-hero-arranging", "");
    await arrangeKey(page).click();
    await expect(html(page)).toHaveAttribute("data-hero-arranging", "");
    await editorKey(page, "texts").click();
    await expect(html(page)).not.toHaveAttribute("data-hero-arranging", "");
    await expect(html(page)).toHaveAttribute("data-try-editing", "");
  });

  test("the layout stays in this browser until it is saved: a reload brings the hero back", async ({ page }) => {
    await startArranging(page);
    const headline = await box(page, "headline");
    await drag(page, "action", { x: headline.x, y: headline.y });
    expect((await box(page, "action")).y).toBeLessThan((await box(page, "headline")).y);
    await page.reload();
    expect((await box(page, "action")).y).toBeGreaterThan((await box(page, "lead")).y);
  });
});

test.describe("a saved web's layout", () => {
  test.skip(!TRY, "the golden demo only");

  // Saved before 2026-12-07, a layout names the product frame's sector too: the hero now has none,
  // and the rest of the layout still comes back.
  test("comes back on the saved web's link", async ({ page }, info) => {
    test.skip(info.project.name === "mobile", "the grid: a phone stacks the sectors in the same order anyway");
    const hero = {
      places: {
        logo: { col: 4, row: 1, w: 6, h: 1 },
        action: { col: 5, row: 2, w: 4, h: 1 },
        headline: { col: 2, row: 3, w: 10, h: 1 },
        lead: { col: 3, row: 4, w: 8, h: 1 },
        frame: { col: 1, row: 5, w: 12, h: 1 },
      },
      hidden: ["logo"],
    };
    const words = { appName: config.appName, content: { en: config.content.en }, look: { appearance: "dark", hero } };
    await page.route("**/api/prototype-preview/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(words) }));
    await page.goto(`./?preview=${TOKEN}`);
    await expect(html(page)).toHaveAttribute("data-customer-texts", "ready");
    await expect(sector(page, "logo")).toHaveAttribute("data-hero-hidden", "");
    expect((await box(page, "action")).y).toBeLessThan((await box(page, "headline")).y);
  });
});
