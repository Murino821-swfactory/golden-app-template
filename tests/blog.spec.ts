import { test, expect, type Page } from "@playwright/test";
import { config, contentFor } from "../lib/prototype-config";
import { BLOG_PLACEHOLDER_SLUG, blogArticles, readingMinutes } from "../lib/blog";
import { localePath } from "../lib/locale-routing";
import sample from "../fixtures/customer-texts/sample-real-estate-portfolio.json";
import { readFileSync } from "node:fs";
import { formatLabel, labelPrefix, uiCopy } from "./ui-copy";

/**
 * The blog (founder, 2026-12-03): a section of article cards on the landing and every article on
 * its own page, `/blog/<slug>`, in every language the build serves. The words are the config's —
 * or, on the golden demo opened from a preview link, the customer's, on the article's page too.
 */

const sections: readonly string[] = config.patterns.landing?.sections ?? [];
const BLOG = sections.includes("blog");
const locale = config.defaultLocale;
const articles = blogArticles(config, locale);
const copy = contentFor(config, locale).blog;
const chrome = uiCopy.blog;
const chromeIn = (id: string) =>
  (JSON.parse(readFileSync(`messages/${id}.json`, "utf8")) as Record<string, Record<string, string>>).blog;
const other = config.locales.find((l) => l !== config.defaultLocale);

/** A path of this build as `page.goto` wants it: relative to the base URL. */
const at = (path: string) => `.${path}`;

test.describe("the blog on the landing", () => {
  test.skip(!BLOG, "no blog in this config");

  // `#blog`: under the story presentation only the chapter on stage is in reach, and the hash
  // puts the blog's chapter there (components/sections/landing-story.tsx).
  test("every article as a card, newest first, each a link to its own page", async ({ page }) => {
    await page.goto("./#blog");
    const section = page.locator('[data-section="blog"]');
    await expect(section.getByRole("heading", { level: 2 })).toHaveText(copy!.heading);
    if (copy!.intro) await expect(section).toContainText(copy!.intro);
    const cards = section.locator("[data-article]");
    await expect(cards).toHaveCount(articles.length);
    for (const [i, article] of articles.entries()) {
      const card = cards.nth(i);
      await expect(card.getByRole("heading", { level: 3 })).toHaveText(article.title);
      await expect(card).toContainText(article.excerpt);
      await expect(card.locator("time")).toHaveAttribute("datetime", article.date);
      await expect(card).toContainText(formatLabel(chrome.minutesRead, { minutes: article.minutes }));
      await expect(card.getByRole("link")).toHaveAttribute("href", new RegExp(`/blog/${article.slug}$`));
    }
  });

  test("a click opens the article: its title, every paragraph, the date and the reading time", async ({ page }) => {
    const [first] = articles;
    await page.goto("./#blog");
    await page.locator(`[data-article="${first.slug}"] a`).click();
    await expect(page).toHaveURL(new RegExp(`/blog/${first.slug}$`));
    const article = page.locator("article[data-blog-article]");
    await expect(article.getByRole("heading", { level: 1 })).toHaveText(first.title);
    await expect(article.locator("[data-article-body] p")).toHaveCount(first.body.length);
    for (const [i, paragraph] of first.body.entries()) {
      await expect(article.locator("[data-article-body] p").nth(i)).toHaveText(paragraph);
    }
    await expect(article.locator("time")).toHaveAttribute("datetime", first.date);
    await expect(article).toContainText(formatLabel(chrome.minutesRead, { minutes: readingMinutes(first.body) }));
    await expect(page).toHaveTitle(`${first.title} · ${config.appName}`);
  });

  test("the article's page: one h1, BlogPosting data, and the other articles below it", async ({ page }) => {
    const [first, ...rest] = articles;
    await page.goto(at(localePath(locale, `/blog/${first.slug}`)));
    await expect(page.locator("h1")).toHaveCount(1);
    const ld = await page.locator("script[data-article-jsonld]").textContent();
    expect(JSON.parse(ld ?? "{}")).toMatchObject({ "@type": "BlogPosting", headline: first.title, datePublished: first.date });
    const more = page.locator("[data-more-articles] a");
    await expect(more).toHaveCount(rest.length);
    for (const [i, article] of rest.entries()) await expect(more.nth(i)).toContainText(article.title);
  });

  test("back from an article to the blog's section on the landing", async ({ page }) => {
    const [first] = articles;
    await page.goto(at(localePath(locale, `/blog/${first.slug}`)));
    await page.getByRole("link", { name: chrome.allArticles }).click();
    await expect(page).toHaveURL(/#blog$/);
    await expect(page.locator('[data-section="blog"]')).toBeInViewport();
  });

  test("an article in another language keeps its address and speaks that language", async ({ page }) => {
    test.skip(!other, "one language in this config");
    const [first] = blogArticles(config, other!);
    await page.goto(at(localePath(other!, `/blog/${first.slug}`)));
    await expect(page.locator("html")).toHaveAttribute("lang", other!);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(first.title);
    await expect(page.getByRole("link", { name: chromeIn(other!).allArticles })).toBeVisible();
  });

  test("the language switcher keeps the visitor on the article", async ({ page, isMobile }) => {
    test.skip(!other || isMobile, "one language in this config, or the switcher is in the phone menu");
    const [first] = articles;
    await page.goto(at(localePath(locale, `/blog/${first.slug}`)));
    await page.getByRole("banner").getByRole("button", { name: labelPrefix(`${uiCopy.common.language!}:`) }).click();
    await page.getByRole("banner").getByRole("navigation", { name: uiCopy.common.language! }).locator(`a[hreflang="${other}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/${other}/blog/${first.slug}$`));
  });
});

test.describe("the blog on a preview link", () => {
  test.skip(!BLOG || config.patterns.landing?.tryIt !== true, "only the golden demo takes a customer's texts");
  const TOKEN = "sample-real-estate-portfolio";

  async function answer(page: Page) {
    await page.route("**/api/prototype-preview/**", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(sample) })
    );
  }

  test("the customer's articles on the landing and on the article's page", async ({ page }) => {
    await answer(page);
    const theirs = sample.content.en.blog;
    const [first] = articles;
    await page.goto(`./?preview=${TOKEN}`);
    const card = page.locator(`[data-article="${first.slug}"]`);
    await expect(card.getByRole("heading", { level: 3 })).toHaveText(theirs.articles[first.slug as keyof typeof theirs.articles].title);
    await expect(card.getByRole("link")).toHaveAttribute("href", new RegExp(`/blog/${first.slug}\\?preview=${TOKEN}$`));
    await card.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/blog/${first.slug}\\?preview=${TOKEN}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(theirs.articles[first.slug as keyof typeof theirs.articles].title);
  });
});

test("a build without a blog shows none, and its placeholder page is not an article", async ({ page }) => {
  test.skip(BLOG, "this config has a blog");
  await page.goto("./");
  await expect(page.locator('[data-section="blog"]')).toHaveCount(0);
  await page.goto(at(`/blog/${BLOG_PLACEHOLDER_SLUG}`));
  await expect(page.locator("article[data-blog-article]")).toHaveCount(0);
});
