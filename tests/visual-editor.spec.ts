import { test, expect, type Locator } from "@playwright/test";
import { config } from "../lib/prototype-config";

const TRY = config.patterns.landing?.tryIt === true;

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box!;
}

// The CI of PR #156 found the toolbar fixed over the header below 1024px: the header's colour,
// menu and sign-in could not be pressed on a phone (header.spec.ts, shared-header.spec.ts).
for (const width of [390, 768, 1023, 1440]) {
  test(`at ${width}px the editor's toolbar and panel leave the header free`, async ({ page }) => {
    test.skip(!TRY, "The visual editor is enabled only in the Golden Demo config");
    await page.setViewportSize({ width, height: 844 });
    await page.goto("./");
    const toolbar = page.locator("[data-visual-editor-toolbar]");
    const header = page.getByRole("banner");
    expect(overlaps(await boxOf(toolbar), await boxOf(header))).toBe(false);

    await toolbar.locator("[data-try='edit']").click();
    const panel = page.locator("[data-visual-editor-panel]");
    await expect(panel).toBeVisible();
    expect(overlaps(await boxOf(panel), await boxOf(header))).toBe(false);
    expect(overlaps(await boxOf(panel), await boxOf(toolbar))).toBe(false);
    // The header still answers while the editor is open.
    if (width < 1024) {
      await page.getByRole("button", { name: "Open menu" }).click();
      await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    } else {
      // The language is the header's own on the golden demo (the looks are the editor's).
      await header.getByRole("button", { name: /^Language:/ }).click();
      await expect(header.getByRole("navigation", { name: "Language" })).toBeVisible();
    }
  });
}

// The funnel's one way on, "Save this web", stands low in the first screen — at its foot on a phone
// and on a laptop's 720px: the toolbar must not lie over it, nor over the idea chat's launcher.
for (const [width, height] of [[390, 664], [390, 844], [768, 1024], [1280, 720], [1366, 768], [1440, 900], [1920, 1080]] as const) {
  test(`at ${width}×${height} the toolbar leaves the hero's Save this web and the idea chat's launcher free`, async ({ page }) => {
    test.skip(!TRY, "The visual editor is enabled only in the Golden Demo config");
    await page.setViewportSize({ width, height });
    await page.goto("./");
    const action = page.locator("[data-save-web]");
    // The hero's copy enters on load (`editorial-enter`): measure where it comes to rest.
    await expect(action).toHaveCSS("opacity", "1");
    const toolbar = await boxOf(page.locator("[data-visual-editor-toolbar]"));
    expect(overlaps(toolbar, await boxOf(action))).toBe(false);
    expect(overlaps(toolbar, await boxOf(page.locator("[data-idea-launcher]")))).toBe(false);
    expect(toolbar.y + toolbar.height).toBeLessThanOrEqual(height);
    expect(toolbar.x).toBeGreaterThanOrEqual(0);
    // While the hero is arranged its sectors carry handles and stand a little lower: the action is
    // still free to be dragged (tests/hero-arrange.spec.ts).
    if (width >= 768) {
      await page.locator("[data-visual-editor-toolbar] button[data-try='arrange']").click();
      await expect(page.locator("html")).toHaveAttribute("data-hero-arranging", "");
      expect(overlaps(await boxOf(page.locator("[data-visual-editor-toolbar]")), await boxOf(page.locator("[data-hero-sector='action']")))).toBe(false);
    }
  });
}

// One place for the page's look (founder, 2026-12-07: "duplicita v týchto nastaveniach … zjednotíme to
// na jedno miesto do plávajúcej lišty"): on the golden demo the header keeps the logo, the
// language, the cart and the sign-in; colour, font, dark/light, the action's look, the picture's
// transparency and its veil are the toolbar's "Look" key and its panel. A customer's prototype and
// tokenwise.sk keep them in the header.
const LOOK_CONTROLS = ["palette", "font", "appearance", "button", "image", "veil"];
for (const width of [390, 1280]) {
  test(`at ${width}px the page's look lives in one place: the toolbar's Look panel, not the header`, async ({ page }) => {
    test.skip(!TRY, "The visual editor is enabled only in the Golden Demo config");
    await page.setViewportSize({ width, height: 844 });
    await page.goto("./");
    const header = page.getByRole("banner");
    for (const name of LOOK_CONTROLS) await expect(header.locator(`[data-shared-control="${name}"]`)).toHaveCount(0);
    for (const name of ["language", "cart", "user"]) await expect(header.locator(`[data-shared-control="${name}"]`)).toHaveCount(1);
    if (width < 1024) {
      // Nor in the phone's menu: the menu keeps the languages.
      await header.getByRole("button", { name: "Open menu" }).click();
      const menu = page.getByRole("dialog", { name: "Menu" });
      await expect(menu).toBeVisible();
      for (const name of LOOK_CONTROLS) await expect(menu.locator(`[data-shared-control="${name}"]`)).toHaveCount(0);
      await page.keyboard.press("Escape");
    }

    const toolbar = page.locator("[data-visual-editor-toolbar]");
    await expect(toolbar.locator("button[data-try='colour'], button[data-try='button']")).toHaveCount(0);
    const key = toolbar.locator("button[data-try='look']");
    await expect(key).toHaveText("Look");
    expect((await key.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(key).toHaveAttribute("aria-expanded", "false");
    await key.click();
    await expect(key).toHaveAttribute("aria-expanded", "true");
    const panel = page.locator("[data-visual-editor-look]");
    await expect(panel).toBeVisible();
    expect(await panel.locator("[data-shared-control]").evaluateAll((els) => els.map((el) => el.getAttribute("data-shared-control")))).toEqual(LOOK_CONTROLS);
    // Free of the header and of the toolbar.
    expect(overlaps(await boxOf(panel), await boxOf(header))).toBe(false);
    expect(overlaps(await boxOf(panel), await boxOf(toolbar))).toBe(false);
    // Each row steps its own look, as the header's control did.
    const html = page.locator("html");
    const scheme = await html.getAttribute("data-scheme");
    await panel.locator('[data-shared-control="palette"]').click();
    await expect(html).not.toHaveAttribute("data-scheme", scheme!);
    const font = await html.getAttribute("data-font");
    await panel.locator('[data-shared-control="font"]').click();
    await expect(html).not.toHaveAttribute("data-font", font!);
    const look = await html.getAttribute("data-button");
    await panel.locator('[data-shared-control="button"]').click();
    await expect(html).not.toHaveAttribute("data-button", look!);
    // The key again, or Escape, closes it.
    await key.click();
    await expect(panel).toBeHidden();
    await key.click();
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(key).toHaveAttribute("aria-expanded", "false");
  });
}

test("Golden Demo exposes the visual editor and responsive preview controls", async ({ page }) => {
  await page.goto("/");
  const toolbar = page.locator(".visual-editor-toolbar");
  if (!(await toolbar.count())) test.skip(true, "The visual editor is enabled only in the Golden Demo config");
  await expect(toolbar).toBeVisible();
  await expect(toolbar).toHaveCount(1);
  await expect(toolbar.getByRole("button", { name: "Edit page" })).toBeVisible();
  for (const label of ["Change image", "Change texts", "Look", "My brand", "Add photos", "Save web", "Desktop", "Tablet", "Mobile"]) {
    await expect(toolbar.getByRole("button", { name: label })).toBeVisible();
  }
  // "Arrange" drags the hero's sectors with a mouse on a wide window: not on a phone (2026-12-03).
  if (page.viewportSize()!.width >= 768) await expect(toolbar.getByRole("button", { name: "Arrange" })).toBeVisible();
  else await expect(toolbar.getByRole("button", { name: "Arrange" })).toBeHidden();
  await expect(page.locator("[data-try-pad], [data-hero-try], [data-try-bar], [data-try-dock]")).toHaveCount(0);

  await toolbar.getByRole("button", { name: "Edit page" }).click();
  await expect(toolbar.getByRole("button", { name: "Select element" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("complementary", { name: "Select an element" })).toBeVisible();

  const headline = page.locator('[data-section="hero"] h1').first();
  await expect(headline).toBeVisible();
  await headline.click();
  await expect(page.getByRole("heading", { name: "Text", level: 2 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit text" })).toBeVisible();


  await toolbar.getByRole("button", { name: "Mobile" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-visual-editor-device", "mobile");
  await toolbar.getByRole("button", { name: "Tablet" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-visual-editor-device", "tablet");
  await toolbar.getByRole("button", { name: "Desktop" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-visual-editor-device", "desktop");

  await toolbar.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("complementary", { name: "Select an element" })).toHaveCount(0);

  await toolbar.getByRole("button", { name: "Change texts" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-try-editing", "");
  await toolbar.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-try-editing", "");
});
