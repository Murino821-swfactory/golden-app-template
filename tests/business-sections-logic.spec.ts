import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import {
  config,
  contentFor,
  modelSelectableSections,
  parsePrototypeConfig,
  parseProductionPrototypeConfig,
} from "../lib/prototype-config";
import { BUSINESS_SECTIONS, WORDMARK_STYLES, initials, mapsHref, wordmarkStyle } from "../lib/business-sections";
import { SECTIONS_ADDED_LATER, withCustomerTexts } from "../lib/customer-texts";
import { sanitizeVisualEdits } from "../lib/visual-edits";
import { llmsText } from "../lib/seo";
import schema from "../prototype.schema.json";

/**
 * Four sections a business web needs (founder, 2026-12-07, golden template extension C): its
 * services, its team, where to find it and who it works with. Each is a pattern and a landing
 * section at once, like `useCases`: nothing to configure, every word in `content.<locale>`, so a
 * customer rewrites all of it with "Change texts" and "Save this web" keeps it.
 */

const composed = () => JSON.parse(readFileSync("fixtures/composed.config.json", "utf8"));
const GOLDEN = config.patterns.landing?.tryIt === true;

test.describe("the four business sections in the config", () => {
  test("are sections a model may choose, published in the schema", () => {
    for (const id of BUSINESS_SECTIONS) {
      expect(modelSelectableSections(), id).toContain(id);
      expect(schema.menu.sections.selectable, id).toContain(id);
      expect(Object.keys(schema.menu.patterns), id).toContain(id);
    }
  });

  test("each pattern and its landing section are enabled together, with copy in every language", () => {
    for (const id of BUSINESS_SECTIONS) {
      const missingPattern = composed();
      delete missingPattern.patterns[id];
      expect(() => parsePrototypeConfig(missingPattern), id).toThrow(/enabled together/);
      const orphan = composed();
      orphan.patterns.landing.sections = orphan.patterns.landing.sections.filter((s: string) => s !== id);
      expect(() => parsePrototypeConfig(orphan), id).toThrow(/enabled together/);
      const missingCopy = composed();
      delete missingCopy.content.en[id];
      expect(() => parsePrototypeConfig(missingCopy), id).toThrow(/has no copy/);
    }
  });

  test("the lists are bounded and no text is blank", () => {
    const cases: Array<[string, (cfg: ReturnType<typeof composed>) => void]> = [
      ["one service", (cfg) => { cfg.content.en.services.items = cfg.content.en.services.items.slice(0, 1); }],
      ["a blank service", (cfg) => { cfg.content.en.services.items[0].title = ""; }],
      ["no team", (cfg) => { cfg.content.en.team.members = []; }],
      ["a member without a role", (cfg) => { cfg.content.en.team.members[0].role = ""; }],
      ["a place without hours", (cfg) => { cfg.content.en.locations.places[0].hours = []; }],
      ["eight lines of hours", (cfg) => { cfg.content.en.locations.places[0].hours = Array(8).fill("Mon 9–17"); }],
      ["two logos", (cfg) => { cfg.content.en.logos.items = cfg.content.en.logos.items.slice(0, 2); }],
      ["a blank logo", (cfg) => { cfg.content.en.logos.items[0] = ""; }],
    ];
    for (const [name, change] of cases) {
      const cfg = composed();
      change(cfg);
      expect(() => parsePrototypeConfig(cfg), name).toThrow();
    }
  });

  test("a published prototype needs each section's heading, intro and items", () => {
    const required: Array<[string, string]> = [
      ["services", "intro"],
      ["team", "intro"],
      ["locations", "intro"],
      ["logos", "intro"],
    ];
    for (const [id, key] of required) {
      const cfg = composed();
      delete cfg.content.en[id][key];
      expect(() => parseProductionPrototypeConfig(cfg), id).toThrow(new RegExp(`content\\.en\\.${id}\\.${key}`));
    }
  });

  test("the schema tells the content call never to invent people, partners, places or prices", () => {
    const describe = (id: string) => JSON.stringify((schema.content as Record<string, unknown>)[id]);
    expect(describe("services")).toMatch(/no invented prices/i);
    expect(describe("team")).toMatch(/never a real person/i);
    expect(describe("locations")).toMatch(/never a real address/i);
    expect(describe("logos")).toMatch(/never a real company/i);
  });
});

test.describe("the business sections' rules", () => {
  test("initials: the first letters of the first and the last word, in capitals", () => {
    expect(initials("Alex Rivera")).toBe("AR");
    expect(initials("ľubica   štefanová")).toBe("ĽŠ");
    expect(initials("Sam")).toBe("S");
    expect(initials("Jean-Luc de la Cruz")).toBe("JC");
    expect(initials("  ")).toBe("");
  });

  test("a place opens in a map app by its address, as words, never as coordinates nobody gave", () => {
    const href = mapsHref("Main Street 1, Springfield");
    expect(href).toBe("https://www.google.com/maps/search/?api=1&query=Main%20Street%201%2C%20Springfield");
    expect(mapsHref("a & b?#c")).toBe("https://www.google.com/maps/search/?api=1&query=a%20%26%20b%3F%23c");
  });

  test("a wordmark's style is one of a few, by its place in the wall", () => {
    expect(WORDMARK_STYLES.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < 12; i++) {
      expect(WORDMARK_STYLES, String(i)).toContain(wordmarkStyle(i));
      expect(wordmarkStyle(i + WORDMARK_STYLES.length), String(i)).toBe(wordmarkStyle(i));
    }
    expect(wordmarkStyle(1)).not.toBe(wordmarkStyle(0));
  });

  test("the visual editor keeps an edit of each business section", () => {
    for (const id of BUSINESS_SECTIONS) {
      const kept = sanitizeVisualEdits([{ target: { section: id, path: [0] }, style: { paddingBlock: 64 } }]);
      expect(kept, id).toHaveLength(1);
    }
  });

  test("llms.txt carries the services, never the team, the places or the partners", () => {
    const cfg = parsePrototypeConfig(composed());
    const text = llmsText(cfg);
    const en = contentFor(cfg, "en");
    for (const item of en.services!.items) expect(text).toContain(item.title);
    for (const member of en.team!.members) expect(text).not.toContain(member.name);
    for (const place of en.locations!.places) expect(text).not.toContain(place.address);
    for (const name of en.logos!.items) expect(text).not.toContain(name);
  });
});

test.describe("the golden demo's business sections", () => {
  test.skip(!GOLDEN, "the golden demo's own sections");

  test("all four, in all eight languages: services after features, team and partners after how it works, places before contact", () => {
    const sections = config.patterns.landing?.sections ?? [];
    for (const id of BUSINESS_SECTIONS) expect(sections, id).toContain(id);
    expect(sections.indexOf("services")).toBe(sections.indexOf("features") + 1);
    expect(sections.indexOf("team")).toBe(sections.indexOf("howItWorks") + 1);
    expect(sections.indexOf("logos")).toBe(sections.indexOf("team") + 1);
    expect(sections.indexOf("contact")).toBe(sections.indexOf("locations") + 1);
    for (const locale of config.locales) {
      const copy = contentFor(config, locale);
      for (const id of BUSINESS_SECTIONS) expect(copy[id], `${locale} ${id}`).toBeTruthy();
    }
    // The demo misses other production copy of its own (contact and dashboard intros); none of
    // what it misses may be these sections'.
    let issues = "";
    try {
      parseProductionPrototypeConfig(JSON.parse(readFileSync("prototype.config.json", "utf8")));
    } catch (error) {
      issues = String(error);
    }
    for (const id of BUSINESS_SECTIONS) expect(issues, id).not.toContain(`.${id}.`);
  });

  test("a translation is a translation: no language reuses the English words", () => {
    const english = contentFor(config, "en");
    for (const locale of config.locales.filter((l) => l !== "en")) {
      const copy = contentFor(config, locale);
      expect(copy.services!.heading, locale).not.toBe(english.services!.heading);
      expect(copy.services!.items[0].summary, locale).not.toBe(english.services!.items[0].summary);
      expect(copy.team!.heading, locale).not.toBe(english.team!.heading);
      expect(copy.team!.members[0].bio, locale).not.toBe(english.team!.members[0].bio);
      expect(copy.locations!.heading, locale).not.toBe(english.locations!.heading);
      expect(copy.logos!.heading, locale).not.toBe(english.logos!.heading);
    }
  });

  test("the demo invents nobody: placeholder people, partners and places a visitor replaces", () => {
    for (const locale of config.locales) {
      const copy = contentFor(config, locale);
      // Partners are numbered placeholders, never a company's name.
      for (const name of copy.logos!.items) expect(name, locale).toMatch(/\d/);
      // No street address of somewhere real: the demo's places name the visitor's own.
      for (const place of copy.locations!.places) expect(place.address, locale).not.toMatch(/\b\d{3}\s?\d{2}\b/);
    }
  });

  test("words written before these sections existed still show: the page leaves them out", () => {
    expect(SECTIONS_ADDED_LATER).toEqual(expect.arrayContaining([...BUSINESS_SECTIONS]));
    const en = structuredClone(config.content.en) as Record<string, unknown>;
    for (const id of BUSINESS_SECTIONS) delete en[id];
    const result = withCustomerTexts(config, { appName: "Anna Reality", content: { en } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const id of BUSINESS_SECTIONS) {
      expect(result.config.patterns[id], id).toBeUndefined();
      expect(result.config.patterns.landing?.sections, id).not.toContain(id);
    }
  });

  test("words with only some of the new sections keep those and leave the rest out", () => {
    const en = structuredClone(config.content.en) as Record<string, unknown>;
    delete en.team;
    delete en.logos;
    const result = withCustomerTexts(config, { content: { en } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.patterns.landing?.sections).toContain("services");
    expect(result.config.patterns.landing?.sections).toContain("locations");
    expect(result.config.patterns.landing?.sections).not.toContain("team");
    expect(result.config.patterns.landing?.sections).not.toContain("logos");
  });

  test("a customer's own services are shown, with the demo's number of them", () => {
    const en = structuredClone(config.content.en);
    en.services!.items[0].title = "Property valuation";
    const result = withCustomerTexts(config, { content: { en } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(contentFor(result.config, "en").services!.items[0].title).toBe("Property valuation");
    const fewer = structuredClone(config.content.en);
    fewer.services!.items = fewer.services!.items.slice(0, 2);
    expect(withCustomerTexts(config, { content: { en: fewer } }).ok).toBe(false);
  });
});
