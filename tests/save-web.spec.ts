import { test, expect, type Page } from "@playwright/test";
import { config } from "../lib/prototype-config";
import { PRIVACY_URL, TERMS_URL } from "../lib/save-web";
import { uiCopy } from "./ui-copy";

/**
 * "Save this web" (founder, 2026-12-01): the golden demo offers one action from the first moment,
 * with or without a preview link; the page's "Get started" opens the same dialog. The visitor
 * agrees to the terms and signs in with Google on the page; the page is then saved with the
 * factory and the customer portal opens.
 *
 * What a page test can see is here: the action, the dialog, the terms, that nothing is asked of
 * the factory or of Firebase before the visitor acts. The sign-in and the save themselves need a
 * Google account — their rules are `tests/save-web-logic.spec.ts`, with the factory and the
 * sign-in injected. The factory's preview API is played by `page.route`.
 */

const TOKEN = "Pw7_previewToken-0001x";
const HEADLINE = "Rest well. Book your stay.";
const APP_NAME = "Stillwater Retreat";
const copy = uiCopy.saveWeb!;
// An AuthEventType string that exists only inside the Firebase Auth SDK (tests/sign-in.spec.ts).
const FIREBASE_AUTH_MARKER = "reauthViaRedirect";

function customerTexts(extra: Record<string, unknown> = {}) {
  const en = structuredClone(config.content.en);
  en.landing!.headline = HEADLINE;
  return { appName: APP_NAME, content: { en }, ...extra };
}

/** The factory: the preview's words (GET). Every request to the save's API is counted. */
async function factory(page: Page, { words = customerTexts() as unknown, wordsStatus = 200 } = {}) {
  const saves: string[] = [];
  await page.route("**/api/prototype-preview/**", (route) => route.fulfill({ status: wordsStatus, contentType: "application/json", body: JSON.stringify(words) }));
  await page.route("**/api/saved-web**", async (route) => {
    saves.push(route.request().method());
    await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ status: "signed-out" }) });
  });
  return { saves };
}

function watchFirebaseAuth(page: Page) {
  const seen = { firebaseAuth: false };
  page.on("response", async (response) => {
    if (!response.url().includes("/_next/static/") || !response.url().endsWith(".js")) return;
    try {
      if ((await response.text()).includes(FIREBASE_AUTH_MARKER)) seen.firebaseAuth = true;
    } catch {
      // A response the browser already dropped is not the SDK arriving.
    }
  });
  return seen;
}

/** The hero's action: on the golden demo it is "Save this web" (founder, 2026-12-02). */
const cta = (page: Page) => page.locator("[data-section='hero'] [data-save-web]");
const dialog = (page: Page) => page.locator("[data-save-dialog]");
const action = (page: Page) => dialog(page).locator("[data-save-action]");

async function openDemo(page: Page) {
  await page.goto("./");
  await expect(page.locator("main h1").first()).toBeVisible();
}

test.describe("\"Save this web\" on the golden demo", () => {
  test.skip(config.patterns.landing?.tryIt !== true, "only the golden demo is saved from the page");

  test("the golden demo offers it where \"Get started\" stood — the hero's action, larger — and nowhere else (founder, 2026-12-02)", async ({ page }) => {
    await factory(page);
    await openDemo(page);
    await expect(cta(page)).toBeVisible();
    await expect(cta(page)).toHaveText(copy.cta!);
    // It is the hero's own action, not a button floating over the page.
    await expect(page.locator("[data-section='hero'] a[data-cta]")).toHaveAttribute("data-save-web", "");
    await expect(page.locator("[data-save-web-float]")).toHaveCount(0);
    // A little larger than an ordinary prototype's action (h-12, 14px).
    const box = (await cta(page).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(56);
    expect(await cta(page).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    // The closing band's action says the same.
    await expect(page.locator("[data-section='cta'] a[data-cta]")).toHaveText(copy.cta!);
  });

  test("a customer's preview offers it too, and so does a preview whose words could not be shown", async ({ page }) => {
    await factory(page);
    await page.goto(`./?preview=${TOKEN}`);
    await expect(page.locator("html")).toHaveAttribute("data-customer-texts", "ready");
    await expect(cta(page)).toHaveText(copy.cta!);

    await page.unroute("**/api/prototype-preview/**");
    await page.route("**/api/prototype-preview/**", (route) => route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ status: "unknown" }) }));
    await page.goto(`./?preview=${TOKEN}`);
    await expect(page.locator("html")).toHaveAttribute("data-customer-texts", "failed");
    await expect(cta(page)).toBeVisible();
  });

  test("the dialog says what is kept; nothing goes on before the terms are agreed", async ({ page }) => {
    await factory(page);
    await openDemo(page);
    await cta(page).click();
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page)).toContainText(copy.keepsPage!);
    await expect(dialog(page)).toContainText(copy.keepsPictures!);

    // A visitor signs in with Google to save. Both documents are a link away, in a new tab.
    await expect(action(page)).toHaveText(copy.signIn!);
    await expect(action(page)).toBeDisabled();
    await expect(dialog(page).locator(`a[href="${TERMS_URL}"]`)).toHaveAttribute("target", "_blank");
    await expect(dialog(page).locator(`a[href="${PRIVACY_URL}"]`)).toHaveAttribute("target", "_blank");
    await dialog(page).locator("[data-save-agree]").check();
    await expect(action(page)).toBeEnabled();
    await dialog(page).locator("[data-save-agree]").uncheck();
    await expect(action(page)).toBeDisabled();
  });

  // Founder, 2026-12-07 (a screenshot of a refused save on a phone): the dialog's note stood under the
  // visual editor's toolbar, so a save that did not go through looked like nothing happened.
  test("the dialog stands above the editor's toolbar: its action and its note are never covered", async ({ page }) => {
    await page.setViewportSize({ width: 430, height: 932 });
    await factory(page);
    await openDemo(page);
    await expect(page.locator("[data-visual-editor-toolbar]")).toHaveCount(1);
    await cta(page).click();
    await expect(dialog(page)).toBeVisible();
    for (const part of [action(page), dialog(page).locator("[role='status']")]) {
      const box = (await part.boundingBox())!;
      const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      // What is painted on top there. A modal dialog turns hit testing off behind it (pointer-events:
      // none), which would hide a toolbar painted over it from `elementFromPoint`; on for the look.
      const onTop = await page.evaluate(({ x, y }) => {
        const all = document.createElement("style");
        all.textContent = "* { pointer-events: auto !important; }";
        document.head.append(all);
        const top = document.elementFromPoint(x, y);
        all.remove();
        return top?.closest("[data-save-dialog]") ? "dialog" : (top?.outerHTML.slice(0, 80) ?? "nothing");
      }, centre);
      expect(onTop).toBe("dialog");
    }
  });

  test("e-mails about new features are the visitor's own tick, never one made for them", async ({ page }) => {
    await factory(page);
    await openDemo(page);
    await cta(page).click();
    const news = dialog(page).locator("[data-save-news]");
    await expect(news).not.toBeChecked();
    await expect(dialog(page)).toContainText(copy.news!);
    // Agreeing to the terms does not tick it.
    await dialog(page).locator("[data-save-agree]").check();
    await expect(news).not.toBeChecked();
  });

  test("the hero's action and the closing band's open the dialog, not the template's sign-in page", async ({ page }) => {
    await factory(page);
    await openDemo(page);
    const start = page.url();
    for (const section of ["hero", "cta"]) {
      const link = page.locator(`[data-section="${section}"] a[data-cta]`);
      await link.scrollIntoViewIfNeeded();
      await link.click();
      await expect(dialog(page)).toBeVisible();
      // The template's own sign-in page is not where the demo's action leads any more.
      expect(page.url()).toBe(start);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toBeHidden();
    }
  });

  test("a visitor sent out of an app's built-in browser to sign in goes on in the dialog", async ({ page }) => {
    await factory(page);
    // `escapeInAppBrowser` reopens the page in the phone's real browser with this mark.
    await page.goto(`./?preview=${TOKEN}&startLogin=1`);
    await expect(dialog(page)).toBeVisible();
    // The mark is spent: a reload does not open the dialog again, and the preview link is kept.
    expect(new URL(page.url()).searchParams.get("startLogin")).toBeNull();
    expect(new URL(page.url()).searchParams.get("preview")).toBe(TOKEN);
  });

  test("nothing is asked of the factory, and Firebase is not downloaded, before the visitor acts", async ({ page }) => {
    const { saves } = await factory(page);
    const seen = watchFirebaseAuth(page);
    await openDemo(page);
    await page.waitForLoadState("networkidle");
    expect(seen.firebaseAuth).toBe(false);
    // Opening the dialog is the act: the sign-in is made ready ahead of the tap that needs it.
    await cta(page).click();
    await expect.poll(() => seen.firebaseAuth, { timeout: 15_000 }).toBe(true);
    await dialog(page).locator("[data-save-agree]").check();
    expect(saves).toEqual([]);
  });

  test("the header's sign-in figure opens the dialog too, not the template's sign-in page", async ({ page }) => {
    await factory(page);
    await openDemo(page);
    const start = page.url();
    const figure = page.locator("header a[data-shared-control='user']");
    await expect(figure).toBeVisible();
    await figure.click();
    await expect(dialog(page)).toBeVisible();
    expect(page.url()).toBe(start);
  });

  test("the header's cart opens the dialog too: tokens are bought in the portal, after the save (founder, 2026-12-03)", async ({ page }) => {
    await factory(page);
    await page.route(/tokenwise\.sk\/pricing/, (route) => route.abort());
    await openDemo(page);
    const start = page.url();
    await page.locator("header [data-shared-control='cart'] button").click();
    await expect(dialog(page)).toBeVisible();
    expect(page.url()).toBe(start);
  });

  test("tokenwise.sk's chat, on this site, can ask an open demo for the dialog", async ({ page }) => {
    await factory(page);
    await openDemo(page);
    // The chat asks long after the page has loaded; here the page may still be hydrating, so ask until it listens.
    await expect(async () => {
      await page.evaluate(() => window.postMessage({ type: "tokenwise:save-web" }, window.location.origin));
      await expect(dialog(page)).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
  });

  test("a saved look comes back on the saved web's link, and the tour never paints over it", async ({ page }) => {
    const look = { scheme: "midnight-teal-ocean-mist", font: "outfit", appearance: "light", button: "glass" };
    await factory(page, { words: customerTexts({ look }) });
    await page.goto(`./?preview=${TOKEN}`);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-customer-texts", "ready");
    await expect(html).toHaveAttribute("data-look-saved", "");
    await expect(html).toHaveAttribute("data-scheme", look.scheme);
    await expect(html).toHaveAttribute("data-font", look.font);
    await expect(html).toHaveAttribute("data-appearance", "light");
    await expect(html).toHaveAttribute("data-button", look.button);
  });

  test("a saved brand comes back with its colours, its picture and its logo (founder, 2026-12-02)", async ({ page }) => {
    const image = `/api/saved-web/${TOKEN}/${"a".repeat(32)}.png`;
    const logo = `/api/saved-web/${TOKEN}/${"b".repeat(32)}.png`;
    const look = {
      appearance: "dark",
      font: "montserrat",
      button: "glass",
      brand: { colors: ["#040501", "#f5f5f4", "#789513", "#4e5d0b"], display: { weight: 700 }, image: { src: image, frame: false }, logo },
    };
    await factory(page, { words: customerTexts({ look }) });
    // After the factory's own routes: the newest route answers first.
    const served: string[] = [];
    await page.route("**/api/saved-web/**", (route) => {
      served.push(new URL(route.request().url()).pathname);
      return route.fulfill({ status: 200, contentType: "image/png", body: ONE_PIXEL_PNG });
    });
    await page.goto(`./?preview=${TOKEN}`);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-customer-texts", "ready");
    await expect(html).toHaveAttribute("data-look-saved", "");
    await expect(html).toHaveAttribute("data-scheme", "brand");
    await expect(html).toHaveAttribute("data-font", "montserrat");
    await expect(html).toHaveAttribute("data-button", "glass");
    await expect(html).toHaveAttribute("data-brand-display", "");
    const hero = page.locator("[data-section='hero']");
    await expect(hero.locator("[data-hero-object] img")).toHaveAttribute("src", image);
    await expect(hero.locator("[data-hero-object]")).toHaveAttribute("data-frameless", "");
    await expect(hero.locator("[data-brand-logo]")).toHaveAttribute("src", logo);
    await expect.poll(() => served.sort()).toEqual([image, logo].sort());
  });

  test("the hero's film and the cards' pictures the visitor picked come back too", async ({ page }) => {
    await factory(page, { words: customerTexts({ look: { appearance: "dark", film: "flower-shop", cards: [null, "pulse-ring"] } }) });
    await page.goto(`./?preview=${TOKEN}`);
    await expect(page.locator("html")).toHaveAttribute("data-customer-texts", "ready");
    await expect(page.locator("[data-section='hero'] [data-hero-film]")).toHaveAttribute("data-hero-film", "flower-shop");
    const cards = page.locator("[data-section='features'] [data-bento] > li");
    // The first card wears what it starts with; the second the picture the visitor gave it.
    await expect(cards.nth(1).locator("[data-card-light]")).toHaveAttribute("data-loop", "pulse-ring");
    await expect(cards.nth(0).locator("[data-card-light]")).toHaveAttribute("data-loop", "stage-slab");
  });

  test("the gallery's photos come back on the saved web's link, each in its place", async ({ page }) => {
    // Firebase Storage's download addresses, as the factory answers them (2026-12-03).
    const stored = (name: string) =>
      `https://firebasestorage.googleapis.com/v0/b/sw-factory-d4ac5.firebasestorage.app/o/demos%2Fgolden%2Fusers%2Fu1%2Fuploads%2F${"a".repeat(32)}%2F${name}?alt=media&token=0f8fad5b-d9cb-469f-a165-70867728950e`;
    const jpeg = Buffer.from(
      "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
      "base64"
    );
    await page.route("https://firebasestorage.googleapis.com/**", (route) => route.fulfill({ status: 200, contentType: "image/jpeg", body: jpeg }));
    const gallery = { cards: [null, stored("photo-1.webp")], photos: [stored("photo-2.webp"), stored("photo-3.webp")] };
    await factory(page, { words: customerTexts({ gallery }) });
    await page.goto(`./?preview=${TOKEN}`);
    await expect(page.locator("html")).toHaveAttribute("data-customer-texts", "ready");
    const cards = page.locator("[data-section='features'] [data-bento] > li");
    await expect(cards.nth(0).locator("img[data-card-photo]")).toHaveCount(0);
    await expect(cards.nth(1).locator("img[data-card-photo]")).toHaveAttribute("src", stored("photo-1.webp"));
    const tiles = page.locator("[data-section='features'] ul[data-gallery] > li[data-gallery-photo] img");
    await expect(tiles).toHaveCount(2);
    await expect(tiles.nth(0)).toHaveAttribute("src", stored("photo-2.webp"));
    await expect(tiles.nth(1)).toHaveAttribute("src", stored("photo-3.webp"));
  });
});

/** A 1×1 transparent PNG: what the saved web's picture route answers here. */
const ONE_PIXEL_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

test("a customer's own page offers no such action", async ({ page }) => {
  test.skip(config.patterns.landing?.tryIt === true, "the golden demo is the page that is saved");
  await page.goto("./");
  await expect(page.locator("[data-save-web]")).toHaveCount(0);
});
