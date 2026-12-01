import { test, expect, type Page } from "@playwright/test";
import { config } from "../lib/prototype-config";
import { CLAUDE_PLUGINS_URL, PRIVACY_URL, TERMS_URL } from "../lib/want-page";
import { uiCopy } from "./ui-copy";

/**
 * "Want this page" (founder, 2026-11-27 and 2026-11-29): a customer's preview offers one action,
 * and a wizard of three steps takes the page into the customer's own Claude — what they get, the
 * terms, and the install: the page is saved with the factory and `tokenwise.plugin` downloads;
 * a second button opens Claude's plugin page.
 *
 * The factory's API (the preview's words, the save, the plugin) is played by `page.route`.
 */

const TOKEN = "Pw7_previewToken-0001x";
const HEADLINE = "Rest well. Book your stay.";
const APP_NAME = "Stillwater Retreat";
const copy = uiCopy.wantPage!;

function customerTexts(extra: Record<string, unknown> = {}) {
  const en = structuredClone(config.content.en);
  en.landing!.headline = HEADLINE;
  return { appName: APP_NAME, content: { en }, ...extra };
}

type Save = { status: number; body: unknown };
const SAVED: Save = { status: 200, body: { status: "saved", plugin: `/plugin/preview/${TOKEN}` } };

/** The factory: the preview's words (GET), the save (POST) and the plugin it builds. */
async function factory(page: Page, { words = customerTexts() as unknown, wordsStatus = 200, save = SAVED } = {}) {
  const posted: Record<string, unknown>[] = [];
  const downloads: string[] = [];
  await page.route("**/api/prototype-preview/**", async (route) => {
    if (route.request().method() === "POST") {
      posted.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill({ status: save.status, contentType: "application/json", body: JSON.stringify(save.body) });
      return;
    }
    await route.fulfill({ status: wordsStatus, contentType: "application/json", body: JSON.stringify(words) });
  });
  await page.route("**/plugin/preview/**", async (route) => {
    downloads.push(new URL(route.request().url()).pathname);
    await route.fulfill({
      status: 200,
      headers: { "Content-Type": "application/octet-stream", "Content-Disposition": 'attachment; filename="tokenwise.plugin"' },
      body: Buffer.from("PK\u0005\u0006" + "\u0000".repeat(18), "binary"),
    });
  });
  return { posted, downloads };
}

const cta = (page: Page) => page.locator("[data-want-page]");
const wizard = (page: Page) => page.locator("[data-want-wizard]");

async function openPreview(page: Page) {
  await page.goto(`./?preview=${TOKEN}`);
  await expect(page.locator("html")).toHaveAttribute("data-customer-texts", "ready");
}

/** From the action to the third step: info, then the terms agreed. */
async function toInstall(page: Page) {
  await cta(page).click();
  await expect(wizard(page)).toHaveAttribute("data-step", "1");
  await wizard(page).locator("[data-want-next]").click();
  await expect(wizard(page)).toHaveAttribute("data-step", "2");
  await wizard(page).locator("[data-want-agree]").check();
  await wizard(page).locator("[data-want-next]").click();
  await expect(wizard(page)).toHaveAttribute("data-step", "3");
}

test.describe("\"Want this page\" on a customer's preview", () => {
  test.skip(config.patterns.landing?.tryIt !== true, "only the golden demo shows a customer's preview");

  test("the golden demo itself does not offer it", async ({ page }) => {
    await factory(page);
    await page.goto("./");
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(cta(page)).toHaveCount(0);
  });

  test("a preview whose words could not be shown does not offer it", async ({ page }) => {
    await factory(page, { words: { status: "unknown" }, wordsStatus: 404 });
    await page.goto(`./?preview=${TOKEN}`);
    await expect(page.locator("html")).toHaveAttribute("data-customer-texts", "failed");
    await expect(cta(page)).toHaveCount(0);
  });

  test("three steps: what the page becomes, the terms, the install into Claude", async ({ page }) => {
    const { posted, downloads } = await factory(page);
    await openPreview(page);
    await expect(cta(page)).toHaveText(copy.cta!);

    await cta(page).click();
    await expect(wizard(page)).toHaveAttribute("data-step", "1");
    await expect(wizard(page)).toContainText(copy.infoLead!);
    await expect(wizard(page).locator("[data-want-back]")).toHaveCount(0);
    await wizard(page).locator("[data-want-next]").click();

    // The terms: no way on before they are agreed; both documents a link away.
    await expect(wizard(page)).toHaveAttribute("data-step", "2");
    await expect(wizard(page).locator("[data-want-next]")).toBeDisabled();
    await expect(wizard(page).locator(`a[href="${TERMS_URL}"]`)).toHaveAttribute("target", "_blank");
    await expect(wizard(page).locator(`a[href="${PRIVACY_URL}"]`)).toHaveAttribute("target", "_blank");
    await wizard(page).locator("[data-want-agree]").check();
    await expect(wizard(page).locator("[data-want-next]")).toBeEnabled();
    await wizard(page).locator("[data-want-next]").click();

    // The install: Claude's plugin page in a new tab; the save, then the file.
    await expect(wizard(page)).toHaveAttribute("data-step", "3");
    const claude = wizard(page).locator("[data-want-claude]");
    await expect(claude).toHaveAttribute("href", CLAUDE_PLUGINS_URL);
    await expect(claude).toHaveAttribute("target", "_blank");
    const download = page.waitForEvent("download");
    await wizard(page).locator("[data-want-download]").click();
    expect((await download).suggestedFilename()).toBe("tokenwise.plugin");
    await expect(wizard(page).locator("[data-want-note]")).toHaveAttribute("data-want-note", "saved");

    expect(posted).toHaveLength(1);
    const body = posted[0]!;
    expect(body.appName).toBe(APP_NAME);
    expect(Object.keys(body.content as object)).toEqual(["en"]);
    expect((body.content as { en: { landing: { headline: string } } }).en.landing.headline).toBe(HEADLINE);
    expect((body.look as { appearance: string }).appearance).toMatch(/^(dark|light)$/);
    expect(downloads).toEqual([`/plugin/preview/${TOKEN}`]);
  });

  test("the words the visitor typed into the page are the ones saved", async ({ page }) => {
    const { posted } = await factory(page);
    await openPreview(page);
    const texts = page.locator("[data-hero-try] button[data-try='texts']");
    await texts.click();
    const headline = page.locator("main h1").first();
    await headline.click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("Sleep well, wake up new");
    await page.keyboard.press("Enter");
    // The same key ends the editing (the dock shows only when no key is on screen).
    await texts.click();
    await expect(page.locator("[contenteditable]")).toHaveCount(0);
    await expect(headline).toHaveText("Sleep well, wake up new");

    await toInstall(page);
    const download = page.waitForEvent("download");
    await wizard(page).locator("[data-want-download]").click();
    await download;
    expect((posted[0]!.content as { en: { landing: { headline: string } } }).en.landing.headline).toBe("Sleep well, wake up new");
  });

  test("a save that fails says so and downloads nothing", async ({ page }) => {
    const { downloads } = await factory(page, { save: { status: 503, body: { status: "unavailable" } } });
    let saved = 0;
    page.on("download", () => saved++);
    await openPreview(page);
    await toInstall(page);
    await wizard(page).locator("[data-want-download]").click();
    await expect(wizard(page).locator("[data-want-note]")).toHaveAttribute("data-want-note", "failed");
    await expect(wizard(page).locator("[data-want-note]")).toContainText(copy.failed!);
    // Pressed again, it tries again.
    await expect(wizard(page).locator("[data-want-download]")).toBeEnabled();
    expect(downloads).toEqual([]);
    expect(saved).toBe(0);
  });

  test("a plugin the factory refuses is never saved to disk as the file", async ({ page }) => {
    await factory(page);
    await page.route("**/plugin/preview/**", (route) => route.fulfill({ status: 429, contentType: "text/plain", body: "Too many downloads." }));
    let saved = 0;
    page.on("download", () => saved++);
    await openPreview(page);
    await toInstall(page);
    await wizard(page).locator("[data-want-download]").click();
    await expect(wizard(page).locator("[data-want-note]")).toHaveAttribute("data-want-note", "failed");
    expect(saved).toBe(0);
  });

  test("a saved look comes back on the preview link, and the tour never paints over it", async ({ page }) => {
    const look = { scheme: "midnight-teal-ocean-mist", font: "outfit", appearance: "light", button: "glass" };
    await factory(page, { words: customerTexts({ look }) });
    await openPreview(page);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-look-saved", "");
    await expect(html).toHaveAttribute("data-scheme", look.scheme);
    await expect(html).toHaveAttribute("data-font", look.font);
    await expect(html).toHaveAttribute("data-appearance", "light");
    await expect(html).toHaveAttribute("data-button", look.button);
  });
});
