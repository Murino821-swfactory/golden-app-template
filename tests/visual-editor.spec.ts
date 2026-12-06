import { test, expect } from "@playwright/test";

test("Golden Demo exposes the visual editor and responsive preview controls", async ({ page }) => {
  await page.goto("/");
  const toolbar = page.locator(".visual-editor-toolbar");
  if (!(await toolbar.count())) test.skip(true, "The visual editor is enabled only in the Golden Demo config");
  await expect(toolbar).toBeVisible();
  await expect(toolbar).toHaveCount(1);
  await expect(toolbar.getByRole("button", { name: "Edit page" })).toBeVisible();
  for (const label of ["Change image", "Change texts", "Change colour", "Change button", "My brand", "Arrange", "Add photos", "Save web", "Desktop", "Tablet", "Mobile"]) {
    await expect(toolbar.getByRole("button", { name: label })).toBeVisible();
  }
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
