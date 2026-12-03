import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { config } from "../lib/prototype-config";
import {
  PENDING_SAVE_MS,
  SAVE_WEB_MESSAGE,
  isSaveWebRequest,
  lookToShow,
  openSaveWeb,
  parsePendingSave,
  pendingSaveTexts,
  saveApiUrl,
  saveBody,
  saveDialog,
  saveRequest,
  saveRoute,
  saveView,
  savedAnswer,
  savedLook,
  savedBrandToShow,
  savedPage,
  savedPicturesToShow,
  sendSave,
  sendVersion,
  signInToSave,
  textChanges,
  versionBody,
  withPreview,
  withTextChanges,
  type SaveBody,
} from "../lib/save-web";

/**
 * "Save this web" (founder, 2026-12-01): the golden demo is kept under the visitor's account —
 * the words as they left them and the look on screen — after a sign-in with Google, and the
 * customer portal opens with the link to it. No build and no model. The rules are pure.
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

  test("a brand is saved with its colours and its headline's weight — under another palette too, with that palette", () => {
    const colors = ["#101820", "#f2aa4c", "#ffffff"];
    const brand = { colors, font: { id: "montserrat", name: "Montserrat", weight: 700 } };
    expect(savedLook({ scheme: "brand", appearance: "dark" }, brand)).toEqual({
      appearance: "dark",
      brand: { colors, display: { weight: 700 } },
    });
    // "Change colour" after "My brand": the picture is still on the page, so the brand is kept —
    // and the palette on screen with it.
    expect(savedLook({ scheme: "midnight-teal-ocean-mist", appearance: "dark" }, { colors, font: null })).toEqual({
      scheme: "midnight-teal-ocean-mist",
      appearance: "dark",
      brand: { colors },
    });
    expect(savedLook({ scheme: "brand", appearance: "dark" }, { colors: ["#101820"], font: null })).toEqual({ appearance: "dark" });
  });

  test("the hero's film and the cards' pictures the visitor picked are saved; what they did not touch is not", () => {
    expect(savedLook({ appearance: "dark" }, null, { film: "cafe-blue-hour", cards: { 0: "orbit-tiles", 2: "pulse-ring" } })).toEqual({
      appearance: "dark",
      film: "cafe-blue-hour",
      cards: ["orbit-tiles", null, "pulse-ring"],
    });
    expect(savedLook({ appearance: "dark" }, null, { film: null, cards: {} })).toEqual({ appearance: "dark" });
  });

  test("the hero's sectors as the visitor arranged them are saved with the look (founder, 2026-12-03)", () => {
    const hero = {
      places: { action: { col: 5, row: 1, w: 4, h: 1 }, headline: { col: 2, row: 2, w: 10, h: 1 } },
      hidden: ["lead" as const],
    };
    expect(savedLook({ appearance: "dark" }, null, undefined, hero)).toEqual({ appearance: "dark", hero });
    // The hero as it opens is not sent (`heroArrange.toSave()` answers nothing for it).
    expect(savedLook({ appearance: "dark" }, null, undefined, undefined)).toEqual({ appearance: "dark" });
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

test.describe("a saved web's pictures come back (founder, 2026-12-02)", () => {
  const SRC = `/api/saved-web/${"Pw7_previewToken-0001x"}/${"a".repeat(32)}.webp`;
  const LOGO = SRC.replace(".webp", ".png");
  const COLORS = ["#040501", "#f5f5f4", "#789513", "#4e5d0b"];

  test("a saved brand comes back with its picture, its logo and its headline's weight", () => {
    expect(savedBrandToShow({ appearance: "light", brand: { colors: COLORS, display: { weight: 700 }, image: { src: SRC, frame: false }, logo: LOGO } })).toEqual({
      colors: COLORS,
      appearance: "light",
      weight: 700,
      image: { src: SRC, frame: false },
      logo: LOGO,
    });
    expect(savedBrandToShow({ brand: { colors: COLORS } })).toEqual({ colors: COLORS, appearance: "dark" });
  });

  test("a picture comes only from the saved web's own folder on this site", () => {
    const foreign = { appearance: "dark", brand: { colors: COLORS, image: { src: "https://evil.example/x.webp", frame: true }, logo: "javascript:alert(1)" } };
    expect(savedBrandToShow(foreign)).toEqual({ colors: COLORS, appearance: "dark" });
    for (const src of ["//evil.example/api/saved-web/x/y.webp", `/api/saved-web/short/${"a".repeat(32)}.webp`, SRC.replace(".webp", ".svg"), `${SRC}?x=1`]) {
      expect(savedBrandToShow({ brand: { colors: COLORS, logo: src } })).toEqual({ colors: COLORS, appearance: "dark" });
    }
  });

  test("no brand, or one of fewer than two colours, is nothing to put back", () => {
    expect(savedBrandToShow({ appearance: "dark" })).toBeNull();
    expect(savedBrandToShow({ brand: { colors: ["#000000"] } })).toBeNull();
    expect(savedBrandToShow("brand")).toBeNull();
  });

  test("the hero's film and the cards' pictures come back when they are the page's own", () => {
    expect(savedPicturesToShow({ film: "cafe-blue-hour", cards: ["orbit-tiles", null, "pulse-ring", "a-loop-nobody-made"] })).toEqual({
      film: "cafe-blue-hour",
      cards: { 0: "orbit-tiles", 2: "pulse-ring" },
    });
    expect(savedPicturesToShow({ film: "a-film-nobody-made", cards: "orbit-tiles" })).toBeNull();
    expect(savedPicturesToShow(undefined)).toBeNull();
  });
});

test.describe("savedPage", () => {
  // Written against the golden demo's own words; CI's fixtures (scripts/use-config.mjs) are
  // not the demo, and minimal has no landing at all.
  test.skip(config.patterns.landing?.tryIt !== true, "only the golden demo offers Save this web");
  test.afterEach(() => textChanges.clear());

  test("sends the name and every language's words, the visitor's edits in the language on screen", () => {
    const shown = structuredClone(config);
    shown.appName = "Stillwater Retreat";
    shown.locales = ["en", "sk"];
    shown.content = { en: structuredClone(config.content.en), sk: structuredClone(config.content.en) };
    const headline = config.content.en.landing!.headline!;
    textChanges.record(headline, "Rest well. Book your stay.");
    textChanges.record("Stillwater Retreat", "Stillwater Spa");

    const body = savedPage(shown, "en", textChanges.get(), { appearance: "dark" });
    expect(body.appName).toBe("Stillwater Spa");
    expect(Object.keys(body.content)).toEqual(["en", "sk"]);
    expect((body.content.en as typeof config.content.en).landing!.headline).toBe("Rest well. Book your stay.");
    // The other language keeps its words: the visitor edited the English page.
    expect((body.content.sk as typeof config.content.en).landing!.headline).toBe(headline);
    expect(body.look).toEqual({ appearance: "dark" });
  });
});

const PAGE = { appName: "Stillwater Retreat", content: { en: { landing: { headline: "Rest well." } } }, look: { appearance: "dark" as const } };
const BODY: SaveBody = saveBody(PAGE, "en", null, false);

test.describe("saveBody", () => {
  test("the page, the language on screen, the agreement and the answer about e-mails", () => {
    expect(saveBody(PAGE, "sk", null, true)).toEqual({ page: PAGE, locale: "sk", terms: true, news: true });
  });

  test("a page opened from a preview link names the link, so that page is the one kept", () => {
    expect(saveBody(PAGE, "en", "Pw7_previewToken-0001x", false)).toEqual({ page: PAGE, locale: "en", preview: "Pw7_previewToken-0001x", terms: true, news: false });
  });

  test("the brand's pictures go beside the page, and only when there are some", () => {
    const pictures = { image: { data: "UklGRg==", frame: false }, logo: { data: "iVBORw==" } };
    expect(saveBody(PAGE, "en", null, false, pictures)).toEqual({ page: PAGE, locale: "en", terms: true, news: false, pictures });
    expect(saveBody(PAGE, "en", null, false, {})).toEqual({ page: PAGE, locale: "en", terms: true, news: false });
  });
});

test.describe("saveView", () => {
  test("nothing goes on before the terms are agreed", () => {
    expect(saveView(false, false, "idle")).toEqual({ action: "signIn", enabled: false, busy: false, note: null });
    expect(saveView(true, false, "idle")).toMatchObject({ action: "save", enabled: false });
  });

  test("a visitor signs in with Google to save; a signed-in one saves", () => {
    expect(saveView(false, true, "idle")).toEqual({ action: "signIn", enabled: true, busy: false, note: null });
    expect(saveView(true, true, "idle")).toEqual({ action: "save", enabled: true, busy: false, note: null });
  });

  test("while it is saving the action waits; what went wrong is said and can be tried again", () => {
    expect(saveView(true, true, "working")).toEqual({ action: "save", enabled: false, busy: true, note: null });
    for (const status of ["blocked", "escaping", "limit", "failed"] as const) {
      expect(saveView(false, true, status)).toEqual({ action: "signIn", enabled: true, busy: false, note: status });
    }
  });
});

test.describe("signInToSave", () => {
  const run = async (outcome: "signed-in" | "redirecting" | "escaping" | "cancelled" | "popup-blocked") => {
    const stashed: (SaveBody | null)[] = [];
    const result = await signInToSave({ signIn: async () => outcome, stash: (body) => void stashed.push(body) }, BODY);
    return { result, stashed };
  };

  test("the page is put aside before the Google window opens, and taken back once the visitor is in", async () => {
    expect(await run("signed-in")).toEqual({ result: "signed-in", stashed: [BODY, null] });
  });

  test("a sign-in that leaves the page keeps it aside: the save is finished on the way back", async () => {
    expect(await run("redirecting")).toEqual({ result: "redirecting", stashed: [BODY] });
  });

  test("a closed or blocked window and an app's built-in browser save nothing and say which", async () => {
    expect(await run("cancelled")).toEqual({ result: "cancelled", stashed: [BODY, null] });
    expect(await run("popup-blocked")).toEqual({ result: "blocked", stashed: [BODY, null] });
    expect(await run("escaping")).toEqual({ result: "escaping", stashed: [BODY, null] });
  });

  test("a sign-in that throws puts nothing aside for later", async () => {
    const stashed: (SaveBody | null)[] = [];
    const failing = signInToSave({ signIn: async () => Promise.reject(new Error("auth/network-request-failed")), stash: (body) => void stashed.push(body) }, BODY);
    await expect(failing).rejects.toThrow("auth/network-request-failed");
    expect(stashed).toEqual([BODY, null]);
  });
});

test.describe("sendSave", () => {
  const SAVED = { status: 200, body: { status: "saved", token: "t", path: "/demo/golden/?preview=t", portal: "/dashboard", skipped: 0 } };
  const run = async (answer: { status: number; body: unknown } | Error, token: string | null = "id-token") => {
    const posted: [string, SaveBody][] = [];
    const went: string[] = [];
    const result = await sendSave(
      {
        idToken: async () => token,
        post: async (idToken, body) => {
          posted.push([idToken, body]);
          if (answer instanceof Error) throw answer;
          return answer;
        },
        go: (url) => void went.push(url),
      },
      BODY
    );
    return { result, posted, went };
  };

  test("the page goes to the factory with the visitor's own token, and the portal opens", async () => {
    expect(await run(SAVED)).toEqual({ result: "saved", posted: [["id-token", BODY]], went: ["/dashboard"] });
  });

  test("nobody signed in sends nothing", async () => {
    expect(await run(SAVED, null)).toEqual({ result: "failed", posted: [], went: [] });
  });

  test("an account that keeps its ten webs is told so; any other refusal is a failure to try again", async () => {
    expect((await run({ status: 409, body: { status: "limit", max: 10 } })).result).toBe("limit");
    for (const answer of [{ status: 409, body: { status: "owned" } }, { status: 401, body: { status: "signed-out" } }, { status: 503, body: null }, new Error("offline")]) {
      const { result, went } = await run(answer);
      expect(result).toBe("failed");
      expect(went).toEqual([]);
    }
  });

  test("an answer that would lead off this site opens nothing", async () => {
    const { result, went } = await run({ status: 200, body: { status: "saved", portal: "https://evil.example/dashboard" } });
    expect(result).toBe("failed");
    expect(went).toEqual([]);
  });

  // The gallery (2026-12-03): the photos are uploaded once the visitor is signed in, and the page
  // is sent with their stored addresses.
  const GALLERY = { cards: [null, "https://firebasestorage.googleapis.com/v0/b/b/o/p1?alt=media&token=t"], photos: [] };
  const withUpload = async (upload: () => Promise<typeof GALLERY | null>, token: string | null = "id-token") => {
    const posted: SaveBody[] = [];
    let uploads = 0;
    const result = await sendSave(
      {
        idToken: async () => token,
        upload: () => (uploads++, upload()),
        post: async (_idToken, body) => (posted.push(body), SAVED),
        go: () => undefined,
      },
      BODY
    );
    return { result, posted, uploads };
  };

  test("the gallery's photos go up after the sign-in, and the page carries their stored addresses", async () => {
    const { result, posted } = await withUpload(async () => GALLERY);
    expect(result).toBe("saved");
    expect(posted).toEqual([{ ...BODY, page: { ...BODY.page, gallery: GALLERY } }]);
  });

  test("a page with no photos is sent as it is", async () => {
    expect(await withUpload(async () => null)).toEqual({ result: "saved", posted: [BODY], uploads: 1 });
  });

  test("an upload that fails saves nothing: the visitor tries again", async () => {
    expect(await withUpload(async () => Promise.reject(new Error("storage/unauthorized")))).toEqual({ result: "failed", posted: [], uploads: 1 });
  });

  test("nobody signed in uploads nothing", async () => {
    expect(await withUpload(async () => GALLERY, null)).toEqual({ result: "failed", posted: [], uploads: 0 });
  });
});

test.describe("addresses and answers", () => {
  test("the save is the site's own API unless the build names another", () => {
    expect(saveApiUrl()).toBe("/api/saved-web");
  });

  test("a saved answer names the portal — a path on this site — and the lines kept as they were", () => {
    expect(savedAnswer({ status: "saved", portal: "/dashboard", skipped: 2 })).toEqual({ portal: "/dashboard", skipped: 2 });
    expect(savedAnswer({ status: "saved", portal: "/dashboard" })).toEqual({ portal: "/dashboard", skipped: 0 });
    expect(savedAnswer({ status: "saved", portal: "//evil.example/dashboard" })).toBeNull();
    expect(savedAnswer({ status: "saved", portal: "https://evil.example/x" })).toBeNull();
    expect(savedAnswer({ status: "saved" })).toBeNull();
    expect(savedAnswer({ status: "limit", portal: "/dashboard" })).toBeNull();
    expect(savedAnswer(null)).toBeNull();
  });
});

test.describe("a save put aside for a sign-in that leaves the page", () => {
  const NOW = Date.UTC(2026, 11, 1, 22, 30);
  const kept = (at: number, body: unknown = BODY) => JSON.stringify({ at, body });

  test("is taken back whole within ten minutes", () => {
    expect(PENDING_SAVE_MS).toBe(10 * 60_000);
    expect(parsePendingSave(kept(NOW - 60_000), NOW)).toEqual(BODY);
  });

  test("is forgotten once it is older: a visitor who comes back tomorrow is not saved unasked", () => {
    expect(parsePendingSave(kept(NOW - PENDING_SAVE_MS - 1), NOW)).toBeNull();
    expect(parsePendingSave(kept(NOW + 60_000), NOW)).toBeNull();
  });

  test("is nothing when it is not a save with the terms agreed", () => {
    expect(parsePendingSave(null, NOW)).toBeNull();
    expect(parsePendingSave("not json", NOW)).toBeNull();
    expect(parsePendingSave(kept(NOW, { page: PAGE, locale: "en", terms: false, news: false }), NOW)).toBeNull();
    expect(parsePendingSave(kept(NOW, { locale: "en", terms: true }), NOW)).toBeNull();
  });

  test("keeps its pictures, and is put aside without them when the tab has no room for them", () => {
    const pictures = { image: { data: "UklGRg==", frame: true } };
    const withPictures = saveBody(PAGE, "en", null, false, pictures);
    const texts = pendingSaveTexts(withPictures, NOW);
    // First the whole save, then the same save without its pictures — never the other way round.
    expect(texts.map((text) => parsePendingSave(text, NOW))).toEqual([withPictures, BODY]);
    expect(pendingSaveTexts(BODY, NOW).map((text) => parsePendingSave(text, NOW))).toEqual([BODY]);
  });

  test("a picture put aside that is not one is dropped, the save is kept", () => {
    expect(parsePendingSave(kept(NOW, { ...BODY, pictures: { image: { data: 7 } } }), NOW)).toEqual(BODY);
  });
});

test.describe("the project chat asks for the dialog (founder, 2026-12-02)", () => {
  // tokenwise.sk's chat opened this page in a new tab and offers "Sign in with Google to save":
  // it asks this tab for the dialog instead of loading the page again, which would lose the edits.
  const own = "https://tokenwise.sk";

  test("a request from the page's own site opens the dialog", () => {
    expect(isSaveWebRequest({ type: SAVE_WEB_MESSAGE }, own, own)).toBe(true);
  });

  test("anything else, or a request from another site, is not one", () => {
    expect(isSaveWebRequest({ type: SAVE_WEB_MESSAGE }, "https://evil.example", own)).toBe(false);
    expect(isSaveWebRequest({ type: "other" }, own, own)).toBe(false);
    expect(isSaveWebRequest(SAVE_WEB_MESSAGE, own, own)).toBe(false);
    expect(isSaveWebRequest(null, own, own)).toBe(false);
  });
});

test.describe("the golden demo says how its web is kept (founder, 2026-12-02)", () => {
  test.skip(config.patterns.landing?.tryIt !== true, "only the golden demo offers Save this web");

  test("in every language the hero's lead names the action that keeps the edited web", () => {
    for (const locale of config.locales) {
      const bundle = JSON.parse(readFileSync(resolve(__dirname, `../messages/${locale}.json`), "utf8")) as { saveWeb: { cta: string } };
      const lead = config.content[locale]?.landing?.subheadline ?? "";
      expect(lead, locale).toContain(bundle.saveWeb.cta);
      expect(lead, locale).not.toMatch(/records workflow|AI discovery/);
    }
  });
});

// ── A new version of the customer's own web (founder, 2026-12-03) ──────────────────────────
// "If I went all the way to the customer portal, opened my web, made changes and clicked Save
// this web, it must not ask me to sign in but save a new version straight away." Chosen the same
// day: a new version at a new link, the previous one under "Earlier webs"; the customer stays on
// the page with "Saved ✓".

test.describe("where a click on Save this web goes", () => {
  const TOKEN = "Pw7_previewToken-0001x";

  test("the customer's own web, opened signed in, is saved at once as a new version", () => {
    expect(saveRoute(true, TOKEN)).toBe("version");
  });

  test("a visitor who is not signed in, or a page that is no saved web, asks in the dialog", () => {
    expect(saveRoute(false, TOKEN)).toBe("dialog");
    expect(saveRoute(false, null)).toBe("dialog");
    expect(saveRoute(true, null)).toBe("dialog");
  });

  test("the page's action asks; with nobody to decide, the dialog opens", () => {
    saveRequest.handle(null);
    saveDialog.close();
    openSaveWeb({ preventDefault: () => undefined });
    expect(saveDialog.get()).toBe(true);
    saveDialog.close();
  });

  test("the page's action is decided by its handler, which may open no dialog at all", () => {
    let asked = 0;
    saveRequest.handle(() => void asked++);
    saveDialog.close();
    let prevented = false;
    openSaveWeb({ preventDefault: () => void (prevented = true) });
    expect({ asked, prevented, open: saveDialog.get() }).toEqual({ asked: 1, prevented: true, open: false });
    saveRequest.handle(null);
  });
});

test.describe("versionBody", () => {
  const TOKEN = "Pw7_previewToken-0001x";

  test("the page, the language on screen and the web it is a version of — no agreement asked again, no e-mail answer", () => {
    expect(versionBody(PAGE, "sk", TOKEN)).toEqual({ page: PAGE, locale: "sk", preview: TOKEN, version: true });
  });

  test("the brand's pictures go beside the page, and only when there are some", () => {
    const pictures = { image: { data: "UklGRg==", frame: true } };
    expect(versionBody(PAGE, "en", TOKEN, pictures)).toEqual({ page: PAGE, locale: "en", preview: TOKEN, version: true, pictures });
    expect(versionBody(PAGE, "en", TOKEN, {})).toEqual({ page: PAGE, locale: "en", preview: TOKEN, version: true });
  });
});

test.describe("sendVersion", () => {
  const TOKEN = "Pw7_previewToken-0001x";
  const NEW = "Nw8_newVersionToken-0002y";
  const VERSION = versionBody(PAGE, "en", TOKEN);
  const SAVED = { status: 200, body: { status: "saved", token: NEW, path: `/demo/golden/?preview=${NEW}`, portal: "/dashboard", skipped: 0 } };
  const run = async (answer: { status: number; body: unknown } | Error, token: string | null = "id-token", upload?: () => Promise<unknown>) => {
    const posted: [string, unknown][] = [];
    const result = await sendVersion(
      {
        idToken: async () => token,
        ...(upload ? { upload: upload as () => Promise<null> } : {}),
        post: async (idToken, body) => {
          posted.push([idToken, body]);
          if (answer instanceof Error) throw answer;
          return answer;
        },
      },
      VERSION
    );
    return { result, posted };
  };

  test("the version goes to the factory with the visitor's own token; the answer names the new web and the portal", async () => {
    expect(await run(SAVED)).toEqual({ result: { status: "saved", preview: NEW, portal: "/dashboard" }, posted: [["id-token", VERSION]] });
  });

  test("a web that is not the visitor's, or no agreement on record, is asked in the dialog", async () => {
    expect((await run({ status: 409, body: { status: "not-yours" } })).result).toEqual({ status: "dialog" });
    // A factory that does not know versions yet asks for the agreement: the dialog, as before.
    expect((await run({ status: 400, body: { status: "terms" } })).result).toEqual({ status: "dialog" });
  });

  test("a full account is told so; any other refusal is a failure to try again", async () => {
    expect((await run({ status: 409, body: { status: "limit", max: 10 } })).result).toEqual({ status: "limit" });
    for (const answer of [{ status: 401, body: { status: "signed-out" } }, { status: 503, body: null }, new Error("offline")]) {
      expect((await run(answer)).result).toEqual({ status: "failed" });
    }
  });

  test("an answer that would lead off this site, or names no web, is a failure", async () => {
    expect((await run({ status: 200, body: { ...SAVED.body, portal: "https://evil.example/dashboard" } })).result).toEqual({ status: "failed" });
    expect((await run({ status: 200, body: { ...SAVED.body, token: "../x" } })).result).toEqual({ status: "failed" });
  });

  test("nobody signed in sends nothing", async () => {
    expect(await run(SAVED, null)).toEqual({ result: { status: "failed" }, posted: [] });
  });

  test("the gallery's photos go up first, and the version carries their stored addresses", async () => {
    const gallery = { cards: [null], photos: ["https://firebasestorage.googleapis.com/v0/b/b/o/p1?alt=media&token=t"] };
    const { result, posted } = await run(SAVED, "id-token", async () => gallery);
    expect(result).toEqual({ status: "saved", preview: NEW, portal: "/dashboard" });
    expect(posted).toEqual([["id-token", { ...VERSION, page: { ...VERSION.page, gallery } }]]);
  });

  test("an upload that fails saves nothing", async () => {
    expect(await run(SAVED, "id-token", async () => Promise.reject(new Error("storage/unauthorized")))).toEqual({ result: { status: "failed" }, posted: [] });
  });
});

test.describe("the page's address after a new version", () => {
  test("names the new web, so a reload and the next save start from it", () => {
    expect(withPreview("https://tokenwise.sk/demo/golden/sk?preview=old_token_000000000001&x=1#blog", "Nw8_newVersionToken-0002y")).toBe(
      "/demo/golden/sk?preview=Nw8_newVersionToken-0002y&x=1#blog"
    );
    expect(withPreview("https://tokenwise.sk/demo/golden/", "Nw8_newVersionToken-0002y")).toBe("/demo/golden/?preview=Nw8_newVersionToken-0002y");
  });
});
