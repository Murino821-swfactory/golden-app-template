import { test, expect, type Page } from "@playwright/test";
import { COLOR_SCHEME_IDS, PALETTES, type ColorSchemeId } from "@tokenwise/shared-ui/theming";
import { config } from "../lib/prototype-config";
import { formatLabel, uiCopy } from "./ui-copy";
import { GOLDEN, LOOK, TOOLBAR, looks } from "./visual-editor-keys";

/**
 * The golden demo's tour of looks (founder, 2026-11-26: "as the visitor scrolls down the golden
 * demo, every new section changes to a random combination of colour, transparency, font, CTA and
 * dark & light mode; the language stays").
 *
 * When a section arrives from below — its top rises past the middle of the window — while the
 * visitor scrolls by hand, the page puts on another look: another palette, face, look of the
 * action and step of the picture's transparency, and the other side. It is shown, not kept: no
 * storage, a reload opens on the page's own look, and tokenwise.sk (the same origin) never
 * inherits it. Scrolling up, or a jump that is not a scroll by hand, changes nothing; the
 * visitor's own pick ends the tour; under reduced motion there is none. Only the golden demo
 * (`patterns.landing.tryIt`) tours its looks — a customer's prototype never does.
 */

const TRY = config.patterns.landing?.tryIt === true;
const SECTIONS: readonly string[] = config.patterns.landing?.sections ?? [];
const KEYS = ["scheme", "font", "appearance", "button", "imageTransparency"] as const;
type Look = Record<(typeof KEYS)[number], string>;
/** Hydration under a full parallel run can take longer than an assertion's default 5 s. */
const HYDRATED = { timeout: 15_000 };

/** The look on screen, read off `<html>` (dark is the page without the light mark). */
function lookOnScreen(page: Page): Promise<Look> {
  return page.evaluate(() => {
    const d = document.documentElement.dataset;
    return {
      scheme: d.scheme ?? "",
      font: d.font ?? "",
      appearance: d.appearance === "light" ? "light" : "dark",
      button: d.button ?? "",
      imageTransparency: d.imageTransparency ?? "",
    };
  });
}

/** Scroll by hand — the wheel, over the page's margin — until section `id`'s top stands at a
 * third of the window. */
async function wheelTo(page: Page, id: string) {
  const { height } = page.viewportSize()!;
  const top = await page.locator(`[data-section="${id}"]`).evaluate((el) => el.getBoundingClientRect().top);
  await page.mouse.move(4, height / 2);
  await page.mouse.wheel(0, top - height / 3);
}

/** Wait until the page has stopped scrolling and the observers have had their frames. */
async function settle(page: Page) {
  let last = Number.NaN;
  await expect
    .poll(
      async () => {
        const y = await page.evaluate(() => window.scrollY);
        const still = y === last;
        last = y;
        return still;
      },
      { intervals: [150] }
    )
    .toBe(true);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50))))
  );
}

async function changedFrom(page: Page, before: Look): Promise<Look> {
  await expect.poll(async () => (await lookOnScreen(page)).scheme, { timeout: 10_000 }).not.toBe(before.scheme);
  return lookOnScreen(page);
}

/** Scroll by hand to the foot of the page and wait until it stands still there. */
async function wheelToTheEnd(page: Page) {
  const { height } = page.viewportSize()!;
  await page.mouse.move(4, height / 2);
  for (let i = 0; i < 6; i++) {
    const rest = await page.evaluate(() => document.documentElement.scrollHeight - window.scrollY - window.innerHeight);
    if (rest <= 1) break;
    await page.mouse.wheel(0, rest + height);
    await settle(page);
  }
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.scrollY - window.innerHeight)).toBeLessThanOrEqual(1);
  // A pause between two wheel events starts a new gesture (`look-tour.tsx`).
  await page.waitForTimeout(400);
}

/** Counts every palette the page puts on from now on. */
async function countPalettes(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { palettes: number };
    w.palettes = 0;
    new MutationObserver(() => w.palettes++).observe(document.documentElement, { attributeFilter: ["data-scheme"] });
  });
  return () => page.evaluate(() => (window as unknown as { palettes: number }).palettes);
}

function paletteLabel(id: string): string {
  return formatLabel(uiCopy.common.changeColourLabel!, {
    name: PALETTES[id as ColorSchemeId].name,
    position: COLOR_SCHEME_IDS.indexOf(id as ColorSchemeId) + 1,
    total: COLOR_SCHEME_IDS.length,
  });
}

test.describe("the tour of looks — the golden demo", () => {
  test.skip(!TRY, "only the golden demo (tryIt) tours its looks");

  test.beforeEach(async ({ page }) => {
    await page.goto("./");
    // The tour says it is listening once the page has hydrated.
    await expect(page.locator("html")).toHaveAttribute("data-look-tour", "", HYDRATED);
  });

  test("each new section scrolled into by hand shows another look — all five change, the language stays", async ({ page }) => {
    const html = page.locator("html");
    const lang = await html.getAttribute("lang");
    const path = new URL(page.url()).pathname;
    let before = await lookOnScreen(page);
    for (const id of SECTIONS.slice(1, 4)) {
      await wheelTo(page, id);
      const now = await changedFrom(page, before);
      for (const key of KEYS) expect(now[key], `${id}: ${key}`).not.toBe(before[key]);
      before = now;
    }
    await expect(html).toHaveAttribute("lang", lang!);
    expect(new URL(page.url()).pathname).toBe(path);
  });

  test("the look is shown, not kept: the header follows it, storage stays empty, a reload opens on the page's own", async ({ page }) => {
    const own = await lookOnScreen(page);
    await wheelTo(page, SECTIONS[1]!);
    const shown = await changedFrom(page, own);
    // The controls follow it: the header's, or the golden demo's "Look" panel's (2026-12-07), closed.
    const controls = GOLDEN ? page.locator(LOOK) : page.getByRole("banner");
    await expect(controls.locator('[data-shared-control="palette"]')).toHaveAttribute("aria-label", paletteLabel(shown.scheme));
    await expect(controls.locator("[data-image-icon]").first()).toHaveAttribute("data-image-icon", shown.imageTransparency);
    const stored = await page.evaluate((keys) => keys.map((key) => localStorage.getItem(key)), [...KEYS]);
    expect(stored).toEqual(KEYS.map(() => null));
    await page.reload();
    expect(await lookOnScreen(page)).toEqual(own);
  });

  test("scrolling up, or a jump that is not a scroll by hand, leaves the look alone", async ({ page }) => {
    const own = await lookOnScreen(page);
    // A jump — a link to a section, a script — is not the visitor scrolling.
    await page.locator(`[data-section="${SECTIONS[2]}"]`).evaluate((el) => el.scrollIntoView());
    await settle(page);
    expect(await lookOnScreen(page)).toEqual(own);
    // Down into the next section by hand: another look.
    await wheelTo(page, SECTIONS[3]!);
    const shown = await changedFrom(page, own);
    // Back up by hand, past two sections: the look stays.
    await page.mouse.wheel(0, -2 * page.viewportSize()!.height);
    await settle(page);
    expect(await lookOnScreen(page)).toEqual(shown);
  });

  test("the visitor's own pick ends the tour and is kept", async ({ page }) => {
    const html = page.locator("html");
    const own = await lookOnScreen(page);
    await wheelTo(page, SECTIONS[1]!);
    const shown = await changedFrom(page, own);
    await (await looks(page)).locator('[data-shared-control="palette"]').click();
    await expect(html).not.toHaveAttribute("data-look-tour", "");
    const picked = await lookOnScreen(page);
    expect(picked.scheme).not.toBe(shown.scheme);
    expect(await page.evaluate(() => localStorage.getItem("scheme"))).toBe(picked.scheme);
    await wheelTo(page, SECTIONS[2]!);
    await settle(page);
    expect(await lookOnScreen(page)).toEqual(picked);
  });

  test("the veil switch is the visitor's pick too: it ends the tour", async ({ page }) => {
    test.skip(!GOLDEN && page.viewportSize()!.width < 1024, "the bar carries the veil from 1024px; below it the menu's row is the same control");
    const html = page.locator("html");
    const own = await lookOnScreen(page);
    await wheelTo(page, SECTIONS[1]!);
    const shown = await changedFrom(page, own);
    await (await looks(page)).locator('[data-shared-control="veil"]').click();
    await expect(html).not.toHaveAttribute("data-look-tour", "");
    await wheelTo(page, SECTIONS[2]!);
    await settle(page);
    expect(await lookOnScreen(page)).toEqual(shown);
  });

  test("\"My brand\" is the visitor's pick too: the key ends the tour and the brand stays while scrolling", async ({ page }) => {
    test.skip(!(await page.locator(BRAND_KEY).count()), "no \"My brand\" key in this config");
    const html = page.locator("html");
    const own = await lookOnScreen(page);
    await wheelTo(page, SECTIONS[1]!);
    await changedFrom(page, own);
    const picture = await brandBoard(page);
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(BRAND_KEY).click()]);
    await chooser.setFiles(picture);
    await expect(html).toHaveAttribute("data-scheme", "brand", { timeout: 30_000 });
    await expect(html).not.toHaveAttribute("data-look-tour", "");
    await wheelTo(page, SECTIONS[2]!);
    await settle(page);
    await expect(html).toHaveAttribute("data-scheme", "brand");
  });

  test("a brand put on the page any other way ends the tour too", async ({ page }) => {
    test.skip(!(await page.locator(BRAND_KEY).count()), "no \"My brand\" key in this config");
    const html = page.locator("html");
    const own = await lookOnScreen(page);
    await wheelTo(page, SECTIONS[1]!);
    await changedFrom(page, own);
    // The picture lands on the input without a press on the key (a drop, a script).
    await page.setInputFiles(BRAND_INPUT, await brandBoard(page));
    await expect(html).toHaveAttribute("data-scheme", "brand", { timeout: 30_000 });
    const branded = await lookOnScreen(page);
    await wheelTo(page, SECTIONS[2]!);
    await settle(page);
    expect(await lookOnScreen(page)).toEqual(branded);
    await expect(html).not.toHaveAttribute("data-look-tour", "");
  });

  /* Founder, 2026-12-03: "when I come to the end and cannot scroll any further, change only the
     colours". At the foot of the page there is no section left to arrive: each further scroll by
     hand down puts on another palette — and only the palette. */
  test("at the end, each further scroll down by hand changes only the colour; up changes nothing", async ({ page }) => {
    await wheelToTheEnd(page);
    let before = await lookOnScreen(page);
    for (let i = 0; i < 2; i++) {
      await page.mouse.wheel(0, 240);
      const now = await changedFrom(page, before);
      for (const key of KEYS) if (key !== "scheme") expect(now[key], key).toBe(before[key]);
      before = now;
      await page.waitForTimeout(400);
    }
    await page.mouse.wheel(0, -240);
    await settle(page);
    expect(await lookOnScreen(page)).toEqual(before);
  });

  test("at the end, one gesture is one colour: a trackpad's run of wheel events changes it once", async ({ page }) => {
    await wheelToTheEnd(page);
    const before = await lookOnScreen(page);
    const palettes = await countPalettes(page);
    // A trackpad's run sends an event every frame. Sent from the page in one go: Playwright's own
    // wheel waits for each scroll, and under a loaded run its calls drift apart past a gesture's gap.
    await page.evaluate(() => {
      for (let i = 0; i < 8; i++) document.body.dispatchEvent(new WheelEvent("wheel", { deltaY: 60, bubbles: true }));
    });
    await changedFrom(page, before);
    await page.waitForTimeout(400);
    expect(await palettes()).toBe(1);
  });

  test("on a phone, a swipe up at the end changes only the colour", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "a finger on a touch screen");
    await wheelToTheEnd(page);
    const before = await lookOnScreen(page);
    const { width, height } = page.viewportSize()!;
    const cdp = await page.context().newCDPSession(page);
    const at = (y: number) => [{ x: width / 2, y }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(height * 0.7) });
    for (const f of [0.6, 0.5, 0.4]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(height * f) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    const now = await changedFrom(page, before);
    for (const key of KEYS) if (key !== "scheme") expect(now[key], key).toBe(before[key]);
  });

  test("at the end, a scroll inside the open menu is not a scroll of the page: the colour stays", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "the menu opens below 1024px");
    await wheelToTheEnd(page);
    await page.getByRole("banner").getByRole("button", { name: uiCopy.common.openMenu! }).click();
    const menu = page.locator("[data-shared-ui-menu]");
    await expect(menu).toBeVisible();
    const before = await lookOnScreen(page);
    const box = (await menu.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 240);
    await settle(page);
    expect(await lookOnScreen(page)).toEqual(before);
  });

  test("at the end, the visitor's own pick still ends it: a further scroll keeps the picked look", async ({ page }) => {
    await wheelToTheEnd(page);
    await (await looks(page)).locator('[data-shared-control="palette"]').click();
    await expect(page.locator("html")).not.toHaveAttribute("data-look-tour", "");
    const picked = await lookOnScreen(page);
    await page.waitForTimeout(400);
    await page.mouse.wheel(0, 240);
    await settle(page);
    expect(await lookOnScreen(page)).toEqual(picked);
  });
});

// The visual editor's toolbar since 2026-12-07 (PR #156; tests/visual-editor-keys.ts).
const BRAND_KEY = `${TOOLBAR} button[data-try='brand']`;
const BRAND_INPUT = `${TOOLBAR} input[data-try-input='brand']`;

/** A dark brand board drawn in the page (the dark case of `tests/brand-try.spec.ts`), as a file. */
async function brandBoard(page: Page) {
  const base64 = await page.evaluate(async () => {
    await document.fonts.load('600 92px "Inter"');
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1400;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#0B0705";
    c.fillRect(0, 0, 900, 1400);
    c.font = '600 92px "Inter"';
    c.fillStyle = "#F6F5F3";
    c.fillText("Fresh bread made", 70, 300);
    c.fillStyle = "#F85807";
    c.fillText("every morning.", 70, 400);
    c.beginPath();
    c.arc(450, 980, 230, 0, Math.PI * 2);
    c.fill();
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  return { name: "brand.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

test("under reduced motion the golden demo keeps its look while scrolling", async ({ page }) => {
  test.skip(!TRY, "only the golden demo (tryIt) tours its looks");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  // Hydrated: the header's press hold is installed whatever the motion preference.
  await expect(page.locator("html")).toHaveAttribute("data-shared-press", "", HYDRATED);
  const own = await lookOnScreen(page);
  await wheelTo(page, SECTIONS[1]!);
  await settle(page);
  expect(await lookOnScreen(page)).toEqual(own);
  await expect(page.locator("html")).not.toHaveAttribute("data-look-tour", "");
});

test("a customer's prototype has no tour: scrolling by hand never changes its look", async ({ page }) => {
  test.skip(TRY, "the golden demo tours its looks");
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("data-shared-press", "", HYDRATED);
  const own = await lookOnScreen(page);
  await page.mouse.move(4, page.viewportSize()!.height / 2);
  await page.mouse.wheel(0, 2 * page.viewportSize()!.height);
  await settle(page);
  expect(await lookOnScreen(page)).toEqual(own);
  await expect(page.locator("html")).not.toHaveAttribute("data-look-tour", "");
});
