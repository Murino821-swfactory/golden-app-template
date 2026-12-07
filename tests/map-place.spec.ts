import { test, expect, type Page } from "@playwright/test";
import { config } from "../lib/prototype-config";
import { uiCopy } from "./ui-copy";

/**
 * The map's place on the golden demo (founder, 2026-12-07): it opens on Bratislava's Old Town, the
 * visitor moves the map to their own place and keeps it, and a saved web's link puts that place
 * back. The rules are `tests/map-place-logic.spec.ts`; CARTO is played by an offline style, as in
 * `tests/map-load.spec.ts`, so the map loads without the network.
 */
test.use({ launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

const style = {
  version: 8,
  sources: {},
  layers: [{ id: "bg", type: "background", paint: { "background-color": "#102030" } }],
};
const TOKEN = "Pw7_previewToken-0002x";
const map = uiCopy.map!;

async function showMap(page: Page, url = "./") {
  await page.route(/basemaps\.cartocdn\.com/, (route) =>
    route.request().url().endsWith("style.json")
      ? route.fulfill({ contentType: "application/json", body: JSON.stringify(style) })
      : route.abort()
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  const section = page.locator('[data-section="listings"]');
  await section.getByRole("button", { name: uiCopy.listings!.showMap! }).click();
  const region = section.locator('[data-pattern="map-base"]');
  await expect(region.locator(".maplibregl-canvas").or(region.getByText(map.loadError!, { exact: true })).first()).toBeAttached();
  test.skip((await region.locator(".maplibregl-canvas").count()) === 0, "no WebGL in this browser");
  await expect(region.locator('[data-slot="skeleton"]')).toHaveCount(0, { timeout: 20_000 });
  return region;
}

const placeOf = async (region: ReturnType<Page["locator"]>) => {
  const [lat, lng] = (await region.getAttribute("data-map-place"))!.split(",").map(Number);
  return { lat: lat!, lng: lng! };
};

test.describe("the map's place on the golden demo", () => {
  test.skip(config.patterns.landing?.tryIt !== true || !config.patterns.mapBase, "the golden demo's map");

  test("opens on Bratislava's Old Town; the visitor moves it to their place and the pins go along", async ({ page }) => {
    const region = await showMap(page);
    const start = await placeOf(region);
    expect(start).toEqual({ lat: config.patterns.mapBase!.center.lat, lng: config.patterns.mapBase!.center.lng });
    const pins = region.locator(".maplibregl-marker");
    await expect(pins).toHaveCount(config.patterns.listings!.items.filter((item) => item.location).length);

    await region.getByRole("button", { name: map.changePlace! }).click();
    await expect(region.getByText(map.placeHint!)).toBeVisible();
    await expect(region.locator("[data-map-place-pin]")).toBeVisible();
    // One finger (a plain drag) moves the map while a place is picked: drag it to the west — on the
    // map's middle, clear of the editor's toolbar at the window's foot.
    await region.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const box = (await region.locator(".maplibregl-canvas").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 200, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await region.getByRole("button", { name: map.usePlace! }).click();

    await expect(region.getByText(map.placeHint!)).toHaveCount(0);
    await expect(region.locator('[data-slot="skeleton"]')).toHaveCount(0, { timeout: 20_000 });
    const moved = await placeOf(region);
    expect(moved.lng).toBeLessThan(start.lng);
    await expect(region.locator(".maplibregl-marker")).toHaveCount(await pins.count());
    await expect(region.getByRole("button", { name: map.changePlace! })).toBeVisible();
  });

  test("cancel leaves the place as it was", async ({ page }) => {
    const region = await showMap(page);
    const start = await placeOf(region);
    await region.getByRole("button", { name: map.changePlace! }).click();
    await region.getByRole("button", { name: map.cancelPlace! }).click();
    await expect(region.locator("[data-map-place-pin]")).toHaveCount(0);
    expect(await placeOf(region)).toEqual(start);
  });

  test("a saved web's link puts the saved place back", async ({ page }) => {
    const place = { lat: 48.7164, lng: 21.2611, zoom: 14 };
    await page.route("**/api/prototype-preview/**", (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify({ appName: config.appName, content: { en: config.content.en }, look: { appearance: "dark", map: place } }) })
    );
    const region = await showMap(page, `./?preview=${TOKEN}`);
    await expect(page.locator("html")).toHaveAttribute("data-customer-texts", "ready");
    expect(await placeOf(region)).toEqual({ lat: place.lat, lng: place.lng });
  });
});

test("a customer's own map offers no change of place", async ({ page }) => {
  test.skip(config.patterns.landing?.tryIt === true || !config.patterns.mapBase || !config.patterns.listings?.items.some((i) => i.location), "a customer's page with a map");
  const region = await showMap(page);
  await expect(region.getByRole("button", { name: map.changePlace! })).toHaveCount(0);
});
