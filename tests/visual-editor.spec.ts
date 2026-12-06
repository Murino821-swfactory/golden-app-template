import { test, expect } from "@playwright/test";

test("Golden Demo exposes the visual editor and responsive preview controls", async ({ page }) => {
  await page.goto("/");
  const toolbar = page.locator(".visual-editor-toolbar");
  await expect(toolbar).toBeVisible();
  await expect(toolbar.getByRole("button", { name: "Edit page" })).toBeVisible();

  await toolbar.getByRole("button", { name: "Edit page" }).click();
  await expect(toolbar.getByRole("button", { name: "Select element" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("complementary", { name: "Select an element" })).toBeVisible();

  const headline = page.locator('[data-section="hero"] h1').first();
  await expect(headline).toBeVisible();
  await headline.click();
  await expect(page.getByRole("heading", { name: "Text", level: 2 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit text" })).toBeVisible();


  await toolbar.getByRole("button", { name: "mobile" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-visual-editor-device", "mobile");
  await toolbar.getByRole("button", { name: "tablet" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-visual-editor-device", "tablet");
  await toolbar.getByRole("button", { name: "desktop" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-visual-editor-device", "desktop");

  await toolbar.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("complementary", { name: "Visual properties" })).toHaveCount(0);
});
