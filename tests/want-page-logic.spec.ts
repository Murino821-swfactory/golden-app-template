import { test, expect } from "@playwright/test";
import { config } from "../lib/prototype-config";
import {
  CLAUDE_PLUGINS_URL,
  lookToShow,
  pluginUrl,
  savedAnswer,
  savedLook,
  textChanges,
  wantBody,
  wantView,
  withTextChanges,
} from "../lib/want-page";

/**
 * "Want this page" (founder, 2026-11-27, decision 7 of the funnel walk; the wizard 2026-11-29):
 * a customer's preview is saved with the words as the visitor left them and the look on screen,
 * and becomes a plugin for the visitor's own Claude. The rules are pure.
 */

test.describe("text changes", () => {
  test.afterEach(() => textChanges.clear());

  test("a retyped line replaces the configured words it came from, whitespace as the page shows it", () => {
    textChanges.record("Rest well.  Book your stay.", " Sleep well. Book a room. ");
    expect(withTextChanges({ landing: { headline: "Rest well. Book your stay." } }, textChanges.get())).toEqual({
      landing: { headline: "Sleep well. Book a room." },
    });
  });

  test("a line edited twice leads from its first words to the newest", () => {
    textChanges.record("Herbal massage", "Hay bath");
    textChanges.record("Hay bath", "Hay bath with oils");
    expect(withTextChanges(["Herbal massage"], textChanges.get())).toEqual(["Hay bath with oils"]);
  });

  test("a line typed back to its first words is no change", () => {
    textChanges.record("Request a stay", "Book now");
    textChanges.record("Book now", "Request a stay");
    expect(textChanges.get().size).toBe(0);
  });

  test("an emptied line is no change: the page gave its words back", () => {
    textChanges.record("Request a stay", "   ");
    expect(textChanges.get().size).toBe(0);
    // Edited, then emptied in the same editing: the page shows the first words again.
    textChanges.record("Request a stay", "Book now");
    textChanges.record("Request a stay", "Request a stay");
    expect(textChanges.get().size).toBe(0);
  });

  test("a line left as it was in a later editing keeps the earlier edit", () => {
    textChanges.record("Request a stay", "Book now");
    // The next editing remembers the line as it then reads.
    textChanges.record("Book now", "Book now");
    expect([...textChanges.get()]).toEqual([["Request a stay", "Book now"]]);
  });

  test("reaches every string in lists and objects, and leaves the rest as it is", () => {
    textChanges.record("Day visit", "Spa day");
    const words = { items: [{ title: "Day visit", price: 40, tags: ["Day visit", "Villa stay"] }], on: true };
    expect(withTextChanges(words, textChanges.get())).toEqual({
      items: [{ title: "Spa day", price: 40, tags: ["Spa day", "Villa stay"] }],
      on: true,
    });
  });
});

test.describe("savedLook", () => {
  test("keeps the palette, face, side and action look on screen", () => {
    expect(
      savedLook({ scheme: "midnight-teal-ocean-mist", font: "outfit", appearance: "light", button: "glass", imageTransparency: "20" }, null)
    ).toEqual({ scheme: "midnight-teal-ocean-mist", font: "outfit", appearance: "light", button: "glass" });
  });

  test("drops what is not one of the page's own ids", () => {
    expect(savedLook({ scheme: "neon-pink", font: "comic", appearance: "dark", button: "wobble" }, null)).toEqual({
      appearance: "dark",
    });
  });

  test("a brand on screen is saved as its colours, never its pictures", () => {
    const brand = { colors: ["#101820", "#f2aa4c", "#ffffff"], appearance: "dark" as const, font: null, image: { url: "blob:x", frameless: false }, logo: null };
    expect(savedLook({ scheme: "brand", appearance: "dark" }, brand)).toEqual({
      appearance: "dark",
      brand: { colors: ["#101820", "#f2aa4c", "#ffffff"] },
    });
    // A brand the page no longer wears is not saved.
    expect(savedLook({ scheme: "midnight-teal-ocean-mist", appearance: "dark" }, brand)).toEqual({
      scheme: "midnight-teal-ocean-mist",
      appearance: "dark",
    });
  });
});

test.describe("lookToShow", () => {
  test("a saved look is put back on a preview link", () => {
    expect(lookToShow({ scheme: "midnight-teal-ocean-mist", font: "outfit", appearance: "light", button: "glass", brand: { colors: ["#000000", "#ffffff"] } })).toEqual({
      scheme: "midnight-teal-ocean-mist",
      font: "outfit",
      appearance: "light",
      button: "glass",
    });
  });

  test("nothing the page does not know is shown", () => {
    expect(lookToShow({ scheme: "neon-pink", appearance: "sepia" })).toBeNull();
    expect(lookToShow("dark")).toBeNull();
    expect(lookToShow(undefined)).toBeNull();
  });
});

test.describe("wantBody", () => {
  // Written against the golden demo's own words; CI's fixtures (scripts/use-config.mjs) are
  // not the demo, and minimal has no landing at all.
  test.skip(config.patterns.landing?.tryIt !== true, "only the golden demo offers Want this page");
  test.afterEach(() => textChanges.clear());

  test("sends the name and every language's words, the visitor's edits in the language on screen", () => {
    const shown = structuredClone(config);
    shown.appName = "Stillwater Retreat";
    shown.locales = ["en", "sk"];
    shown.content = { en: structuredClone(config.content.en), sk: structuredClone(config.content.en) };
    const headline = config.content.en.landing!.headline!;
    textChanges.record(headline, "Rest well. Book your stay.");
    textChanges.record("Stillwater Retreat", "Stillwater Spa");

    const body = wantBody(shown, "en", textChanges.get(), { appearance: "dark" });
    expect(body.appName).toBe("Stillwater Spa");
    expect(Object.keys(body.content)).toEqual(["en", "sk"]);
    expect((body.content.en as typeof config.content.en).landing!.headline).toBe("Rest well. Book your stay.");
    // The other language keeps its words: the visitor edited the English page.
    expect((body.content.sk as typeof config.content.en).landing!.headline).toBe(headline);
    expect(body.look).toEqual({ appearance: "dark" });
  });
});

test.describe("wantView", () => {
  test("step 1 tells what the page becomes and goes on", () => {
    expect(wantView(1, false, "idle")).toMatchObject({ back: false, next: "continue", nextEnabled: true, install: false });
  });

  test("step 2 goes on only once the terms are agreed", () => {
    expect(wantView(2, false, "idle")).toMatchObject({ back: true, next: "agree", nextEnabled: false, install: false });
    expect(wantView(2, true, "idle")).toMatchObject({ back: true, next: "agree", nextEnabled: true });
  });

  test("step 3 saves and downloads, and opens Claude", () => {
    expect(wantView(3, true, "idle")).toMatchObject({ back: true, next: null, install: true, downloadEnabled: true, note: null });
    expect(wantView(3, true, "saving")).toMatchObject({ back: false, downloadEnabled: false, note: "saving" });
    expect(wantView(3, true, "saved")).toMatchObject({ downloadEnabled: true, note: "saved" });
    expect(wantView(3, true, "failed")).toMatchObject({ downloadEnabled: true, note: "failed" });
  });

  test("step 3 is never reached without the terms", () => {
    expect(wantView(3, false, "idle")).toMatchObject({ step: 2, install: false, nextEnabled: false });
  });
});

test.describe("addresses and answers", () => {
  test("the plugin of a saved preview is the site's own path", () => {
    expect(pluginUrl("Pw7_previewToken-0001x")).toBe("/plugin/preview/Pw7_previewToken-0001x");
  });

  test("Claude's plugins page is where the file is added", () => {
    expect(CLAUDE_PLUGINS_URL).toBe("https://claude.ai/customize/plugins");
  });

  test("a saved answer names the plugin and the lines kept as they were", () => {
    expect(savedAnswer({ status: "saved", plugin: "/plugin/preview/abc", skipped: 2 })).toEqual({ plugin: "/plugin/preview/abc", skipped: 2 });
    expect(savedAnswer({ status: "saved", plugin: "/plugin/preview/abc" })).toEqual({ plugin: "/plugin/preview/abc", skipped: 0 });
    expect(savedAnswer({ status: "saved", plugin: "https://evil.example/x" })).toBeNull();
    expect(savedAnswer({ status: "failed" })).toBeNull();
    expect(savedAnswer(null)).toBeNull();
  });
});
