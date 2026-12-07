import { test, expect } from "@playwright/test";
import { config, contentFor } from "../lib/prototype-config";
import { BUSINESS_SECTIONS, initials, mapsHref } from "../lib/business-sections";
import { localePath } from "../lib/locale-routing";

/**
 * The four business sections on the page (founder, 2026-12-07): services, team, places and
 * partners — every word the config's (or a customer's), in every presentation the config picks.
 */

const sections: readonly string[] = config.patterns.landing?.sections ?? [];
const locale = config.defaultLocale;
const copy = contentFor(config, locale);
const other = config.locales.find((l) => l !== config.defaultLocale);

/** `#<id>` puts a story chapter on stage too (components/sections/landing-story.tsx). */
const open = (id: string, path = "./") => `${path}#${id}`;

test.describe("services", () => {
  test.skip(!sections.includes("services"), "no services in this config");

  test("a card per service with what it includes, and one link to the contact form", async ({ page }) => {
    await page.goto(open("services"));
    const section = page.locator('[data-section="services"]');
    await expect(section.getByRole("heading", { level: 2 })).toHaveText(copy.services!.heading);
    const cards = section.locator("[data-service]");
    await expect(cards).toHaveCount(copy.services!.items.length);
    for (const [i, item] of copy.services!.items.entries()) {
      await expect(cards.nth(i).getByRole("heading", { level: 3 })).toHaveText(item.title);
      await expect(cards.nth(i)).toContainText(item.summary);
      await expect(cards.nth(i).locator("ul > li")).toHaveText(item.includes);
    }
    const ask = section.locator("[data-services-ask]");
    if (sections.includes("contact")) {
      await expect(ask).toHaveText(copy.services!.askLabel);
      await expect(ask).toHaveAttribute("href", "#contact");
    } else {
      await expect(ask).toHaveCount(0);
    }
  });
});

test.describe("team", () => {
  test.skip(!sections.includes("team"), "no team in this config");

  test("a card per person: a monogram nobody reads aloud, the name, the role and one line", async ({ page }) => {
    await page.goto(open("team"));
    const section = page.locator('[data-section="team"]');
    await expect(section.getByRole("heading", { level: 2 })).toHaveText(copy.team!.heading);
    const cards = section.locator("[data-member]");
    await expect(cards).toHaveCount(copy.team!.members.length);
    for (const [i, member] of copy.team!.members.entries()) {
      const card = cards.nth(i);
      await expect(card.locator("[data-monogram]")).toHaveText(initials(member.name));
      await expect(card.locator("[data-monogram]")).toHaveAttribute("aria-hidden", "true");
      await expect(card.getByRole("heading", { level: 3 })).toHaveText(member.name);
      await expect(card).toContainText(member.role);
      await expect(card).toContainText(member.bio);
    }
    await expect(section.locator("img")).toHaveCount(0);
  });
});

test.describe("locations", () => {
  test.skip(!sections.includes("locations"), "no places in this config");

  test("each place with its address and hours opens in a map app, and the page asks no map service", async ({ page }) => {
    const mapRequests: string[] = [];
    page.on("request", (request) => {
      if (/google\.com\/maps|tile|maplibre/i.test(request.url())) mapRequests.push(request.url());
    });
    await page.goto(open("locations"));
    const section = page.locator('[data-section="locations"]');
    await expect(section.getByRole("heading", { level: 2 })).toHaveText(copy.locations!.heading);
    const cards = section.locator("[data-place]");
    await expect(cards).toHaveCount(copy.locations!.places.length);
    for (const [i, place] of copy.locations!.places.entries()) {
      const card = cards.nth(i);
      await expect(card.getByRole("heading", { level: 3 })).toHaveText(place.name);
      await expect(card.locator("address")).toHaveText(place.address);
      await expect(card.locator("ul > li")).toHaveText(place.hours);
      const link = card.locator("[data-place-map]");
      await expect(link).toHaveText(copy.locations!.mapLabel);
      await expect(link).toHaveAttribute("href", mapsHref(place.address));
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noopener/);
    }
    expect(mapRequests).toEqual([]);
  });
});

test.describe("logos", () => {
  test.skip(!sections.includes("logos"), "no partners in this config");

  test("a wall of the partners' names as wordmarks, in more than one look", async ({ page }) => {
    await page.goto(open("logos"));
    const section = page.locator('[data-section="logos"]');
    await expect(section.getByRole("heading", { level: 2 })).toHaveText(copy.logos!.heading);
    const marks = section.locator("[data-logo]");
    await expect(marks).toHaveText(copy.logos!.items);
    const looks = await marks.evaluateAll((items) => items.map((item) => item.getAttribute("data-logo-style")));
    expect(new Set(looks).size).toBeGreaterThan(1);
    await expect(section.locator("img")).toHaveCount(0);
  });
});

test.describe("the business sections in another language", () => {
  test.skip(!other || !BUSINESS_SECTIONS.some((id) => sections.includes(id)), "one language, or none of the sections");

  test("each heading is the language's own", async ({ page }) => {
    const theirs = contentFor(config, other!);
    await page.goto(`.${localePath(other!, "/")}`);
    for (const id of BUSINESS_SECTIONS) {
      if (!sections.includes(id)) continue;
      const section = page.locator(`[data-section="${id}"]`);
      await section.scrollIntoViewIfNeeded();
      await expect(section.getByRole("heading", { level: 2 }), id).toHaveText(theirs[id]!.heading);
    }
  });
});
