import { test, expect, type Page } from "@playwright/test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { FONT_FAMILIES, FONT_IDS, fontById, nextFontId } from "@tokenwise/shared-ui/theming";
import sharedUiPackage from "../packages/shared-ui/package.json";
import { config } from "../lib/prototype-config";
import { uiCopy, formatLabel, labelPrefix } from "./ui-copy";
import { GOLDEN, looks } from "./visual-editor-keys";

/**
 * The header is `@tokenwise/shared-ui`'s (sw-factory spec 2026-09-25-shared-header-design.md).
 * These are the acceptance criteria the template can check on its own export: one header
 * and only that one, a 390px bar that fits, a font choice that survives a reload without a
 * flash, and a header that is actually styled.
 */

const ROOT = resolve(__dirname, "..");
// The face a first visit is set in: the one the config names for this prototype (2026-10-26,
// `patterns.landing.font`), Inter when it names none. The cycle, the persistence and the
// fallback below are the same whichever face the page starts on.
const DEFAULT_FONT = config.patterns.landing?.font ?? "inter";
const DEFAULT_POSITION = FONT_IDS.indexOf(DEFAULT_FONT) + 1;
const VERSION = sharedUiPackage.version;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (["node_modules", "packages", ".next", "out", "test-results", "playwright-report"].includes(name)) {
      return [];
    }
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx|jsx)$/.test(name) ? [path] : [];
  });
}

const FONT_NAME = labelPrefix(uiCopy.common.changeFontLabel!.split("{name}")[0]!);

/** The font switcher: the header's, or on the golden demo the editor's "Look" panel's (2026-12-07,
 * founder: one place for the page's look) — the same switcher, the same name. */
async function fontButton(page: Page) {
  return (await looks(page)).getByRole("button", { name: FONT_NAME });
}

// AC 1. Stated as landmarks, not as "no <header> in the source": a <header> inside <main>
// or <article> is a content heading block (the dashboard has one) and is not a banner. The
// criterion is that the page's ONE site header is the package's.
test("site chrome renders no header of its own — only the package does", () => {
  const chrome = [join(ROOT, "app/shell.tsx"), ...sources(join(ROOT, "components/layout"))];
  const offenders = chrome.filter((file) => /<header[\s>]/.test(readFileSync(file, "utf-8")));
  expect(offenders.map((f) => relative(ROOT, f))).toEqual([]);
});

test("every page has exactly one banner, and it is the shared header at this version", async ({ page }) => {
  const routes = ["./", ...(config.patterns.authGoogle ? ["./login", "./dashboard"] : [])];
  for (const route of routes) {
    await page.goto(route);
    await expect(page.getByRole("banner"), route).toHaveCount(1);
    await expect(page.getByRole("banner"), route).toHaveAttribute("data-shared-ui", VERSION);
  }
});

// AC 2
test.describe("at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the bar fits without horizontal scroll and every control is at least 44×44", async ({ page }) => {
    await page.goto("./");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const controls = page.getByRole("banner").locator("button:visible, a:visible");
    const count = await controls.count();
    expect(count).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < count; i++) {
      const box = await controls.nth(i).boundingBox();
      const name = await controls.nth(i).getAttribute("aria-label");
      // The logo is text, not a control: it is allowed to be as wide as the name.
      if (box && name !== null) {
        expect(box.width, `${name} width`).toBeGreaterThanOrEqual(44);
        expect(box.height, `${name} height`).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test("a long logo truncates instead of pushing a control off screen", async ({ page }) => {
    await page.goto("./");
    const logo = page.getByRole("banner").getByRole("link", { name: "tokenwise.sk" });
    await logo.evaluate((el) => {
      el.querySelector("span")!.textContent =
        "An Extremely Long Customer Application Name That Keeps Going And Going";
    });
    await expect(page.getByRole("button", { name: uiCopy.common.openMenu! })).toBeInViewport({ ratio: 1 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("font and languages live in the menu, and Escape returns focus to the toggle", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("banner").getByRole("button", { name: FONT_NAME })).toBeHidden();
    const toggle = page.getByRole("button", { name: uiCopy.common.openMenu! });
    await toggle.click();
    const dialog = page.getByRole("dialog", { name: uiCopy.common.menu! });
    await expect(dialog).toBeVisible();
    // The golden demo's font is the editor's "Look" panel's: its menu keeps the languages.
    if (GOLDEN) await expect(dialog.getByRole("button", { name: FONT_NAME })).toHaveCount(0);
    else await expect(dialog.getByRole("button", { name: FONT_NAME })).toBeVisible();
    if (config.locales.length > 1) {
      await expect(dialog.getByRole("navigation", { name: uiCopy.common.language! })).toBeVisible();
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(toggle).toBeFocused();
  });
});

// AC 3
test.describe("font", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a first visit is set in the configured face — Inter when the config names none", async ({ page }) => {
    await page.goto("./");
    await expect(page.locator("html")).toHaveAttribute("data-font", DEFAULT_FONT);
    const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(family).toContain(fontById(DEFAULT_FONT).name);
  });

  // On the sign-in page, like the palette walk in header.spec.ts: the cycle is the header's, and
  // re-setting the landing in every face is the slow part, not the thing under test (T-384).
  test("one click steps to the next face, the whole cycle wraps", async ({ page }) => {
    // The golden demo's font is on its landing only (the editor's "Look" panel).
    if (GOLDEN) test.slow();
    await page.goto(GOLDEN ? "./" : "login");
    let expected: (typeof FONT_IDS)[number] = DEFAULT_FONT;
    for (let i = 0; i < FONT_IDS.length; i++) {
      await (await fontButton(page)).click();
      expected = nextFontId(expected);
      await expect(page.locator("html")).toHaveAttribute("data-font", expected);
    }
    expect(expected).toBe(DEFAULT_FONT);
  });

  test("its accessible name says which face is on screen and where it sits", async ({ page }) => {
    await page.goto("./");
    await expect(await fontButton(page)).toHaveAttribute("aria-label", formatLabel(uiCopy.common.changeFontLabel!, { name: fontById(DEFAULT_FONT).name, position: DEFAULT_POSITION, total: FONT_IDS.length }));
    await (await fontButton(page)).click();
    const next = FONT_FAMILIES.find((f) => f.id === nextFontId(DEFAULT_FONT))!;
    await expect(await fontButton(page)).toHaveAttribute("aria-label", formatLabel(uiCopy.common.changeFontLabel!, { name: next.name, position: (DEFAULT_POSITION % FONT_IDS.length) + 1, total: FONT_IDS.length }));
  });

  test("the choice survives a reload and is in place before the header is parsed", async ({ page }) => {
    await page.goto("./");
    await (await fontButton(page)).click();
    const next = nextFontId(DEFAULT_FONT);
    await expect(page.locator("html")).toHaveAttribute("data-font", next);

    // Records html[data-font] at the moment the parser inserts the <header> — before
    // React has run at all. A value there proves there is no flash of the default face.
    await page.addInitScript(() => {
      new MutationObserver((records, observer) => {
        for (const r of records) {
          for (const node of r.addedNodes) {
            if (node instanceof HTMLElement && node.tagName === "HEADER") {
              (window as unknown as { __fontAtHeader: string }).__fontAtHeader =
                document.documentElement.dataset.font ?? "";
              observer.disconnect();
            }
          }
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await page.reload();

    await expect(page.locator("html")).toHaveAttribute("data-font", next);
    expect(
      await page.evaluate(() => (window as unknown as { __fontAtHeader: string }).__fontAtHeader)
    ).toBe(next);
  });

  test("an unknown stored font falls back to the default", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("font", "comic-sans"));
    await page.goto("./");
    await expect(page.locator("html")).toHaveAttribute("data-font", DEFAULT_FONT);
  });
});

// AC 7
test("the header is styled, not bare markup (the package's classes were compiled)", async ({ page }) => {
  await page.goto("./");
  const header = page.locator("header[data-shared-ui]");
  expect(await header.evaluate((el) => getComputedStyle(el).backdropFilter)).not.toBe("none");
  expect(await header.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  const logoFont = await page
    .getByRole("banner")
    .getByRole("link", { name: "tokenwise.sk" })
    .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(logoFont).toContain("Big Shoulders");
});

test("the cart is always there and opens tokenwise.sk's pricing; on the golden demo it asks for Save this web", async ({ page }) => {
  // Tokens are bought on tokenwise.sk (sw-factory decision 2026-10-11-token-pricing.md §5). One path leads to Stripe
  // (founder, 2026-12-03): on the golden demo the cart is its next step, "Save this web" (`lib/demo-header.ts`).
  await page.route("https://tokenwise.sk/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>token window</title>" }));
  await page.goto("./");
  const cart = page.getByRole("banner").getByRole("button", { name: formatLabel(uiCopy.common.cartLabel!, { count: 0 }) });
  await expect(cart).toBeVisible();
  await cart.click();
  if (config.patterns.landing?.tryIt === true) {
    await expect(page.locator("[data-save-dialog]")).toBeVisible();
    expect(page.url()).not.toContain("tokenwise.sk/pricing");
  } else {
    await page.waitForURL("https://tokenwise.sk/pricing?buy=1");
  }
});
