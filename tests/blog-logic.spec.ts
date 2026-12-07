import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import {
  config,
  modelSelectableSections,
  parsePrototypeConfig,
  parseProductionPrototypeConfig,
  type PrototypeConfig,
} from "../lib/prototype-config";
import {
  BLOG_PLACEHOLDER_SLUG,
  articleHref,
  articleRoute,
  articleStaticSlugs,
  blogArticle,
  blogArticles,
  blogSectionHref,
  formatArticleDate,
  readingMinutes,
} from "../lib/blog";
import { withCustomerTexts } from "../lib/customer-texts";
import { articleJsonLd, articleMetadata, llmsText, publicSitemap } from "../lib/seo";

/**
 * The blog (founder, 2026-12-03: "add a blog with articles as a new section of the golden demo").
 * The customer's own blog: a section of article cards on the landing, and every article on its own
 * page, `/blog/<slug>`, in every language the build serves. The slugs and dates are structure
 * (`patterns.blog`), the words are copy (`content.<locale>.blog`) — the model writes them for the
 * customer's idea, the visitor rewrites them with "Change texts".
 */

const composed = () => JSON.parse(readFileSync("fixtures/composed.config.json", "utf8"));
const GOLDEN = config.patterns.landing?.tryIt === true;

test.describe("blog config", () => {
  test("is a section a model may choose", () => {
    expect(modelSelectableSections()).toContain("blog");
  });

  test("the pattern and its landing section are enabled together, with copy in every language", () => {
    const missingPattern = composed();
    delete missingPattern.patterns.blog;
    expect(() => parsePrototypeConfig(missingPattern)).toThrow(/enabled together/);
    const orphan = composed();
    orphan.patterns.landing.sections = orphan.patterns.landing.sections.filter((s: string) => s !== "blog");
    expect(() => parsePrototypeConfig(orphan)).toThrow(/enabled together/);
    const missingCopy = composed();
    delete missingCopy.content.en.blog;
    expect(() => parsePrototypeConfig(missingCopy)).toThrow(/has no copy/);
  });

  test("every article has a unique slug, a real date and its words in every language", () => {
    const cases: Array<[(cfg: ReturnType<typeof composed>) => void, RegExp]> = [
      [(cfg) => { cfg.patterns.blog.articles[1].slug = cfg.patterns.blog.articles[0].slug; }, /used twice/],
      [(cfg) => { cfg.patterns.blog.articles[0].slug = "Not A Slug"; }, /slug/],
      [(cfg) => { cfg.patterns.blog.articles[0].date = "3 Dec 2026"; }, /date/],
      [(cfg) => { cfg.patterns.blog.articles[0].date = "2026-02-31"; }, /not a calendar date/],
      [(cfg) => { delete cfg.content.en.blog.articles[cfg.patterns.blog.articles[0].slug]; }, /has no copy/],
      [(cfg) => { cfg.content.en.blog.articles["no-such-article"] = cfg.content.en.blog.articles[cfg.patterns.blog.articles[0].slug]; }, /not in patterns.blog.articles/],
      [(cfg) => { cfg.content.en.blog.articles[cfg.patterns.blog.articles[0].slug].body = []; }, /body/],
      [(cfg) => { cfg.patterns.blog.articles = cfg.patterns.blog.articles.slice(0, 1); }, /articles/],
    ];
    for (const [mutate, message] of cases) {
      const cfg = composed();
      mutate(cfg);
      expect(() => parsePrototypeConfig(cfg), String(message)).toThrow(message);
    }
  });

  test("a constructor slug cannot borrow its words from the prototype chain", () => {
    const cfg = composed();
    const first = cfg.patterns.blog.articles[0].slug;
    cfg.content.en.blog.articles = { ...cfg.content.en.blog.articles };
    delete cfg.content.en.blog.articles[first];
    cfg.patterns.blog.articles[0].slug = "constructor";
    expect(() => parsePrototypeConfig(cfg)).toThrow(/"constructor" has no copy/);
  });

  test("a published prototype needs the heading, the intro and every article", () => {
    const cfg = composed();
    delete cfg.content.en.blog.intro;
    expect(() => parseProductionPrototypeConfig(cfg)).toThrow(/content\.en\.blog\.intro/);
  });
});

test.describe("blog articles", () => {
  const parsed = () => parsePrototypeConfig(composed());

  test("newest first, each with its words, date and reading time", () => {
    const cfg = parsed();
    const articles = blogArticles(cfg, "en");
    expect(articles.map((a) => a.slug)).toEqual(
      [...cfg.patterns.blog!.articles].sort((a, b) => b.date.localeCompare(a.date)).map((a) => a.slug)
    );
    for (const article of articles) {
      const copy = cfg.content.en!.blog!.articles[article.slug];
      expect(article.title).toBe(copy.title);
      expect(article.excerpt).toBe(copy.excerpt);
      expect(article.body).toEqual(copy.body);
      expect(article.minutes).toBeGreaterThanOrEqual(1);
    }
    expect(blogArticle(cfg, "en", articles[0].slug)?.title).toBe(articles[0].title);
    expect(blogArticle(cfg, "en", "no-such-article")).toBeNull();
    expect(blogArticle(cfg, "en", "constructor")).toBeNull();
  });

  test("no blog, no articles", () => {
    const cfg = composed();
    delete cfg.patterns.blog;
    cfg.patterns.landing.sections = cfg.patterns.landing.sections.filter((s: string) => s !== "blog");
    delete cfg.content.en.blog;
    expect(blogArticles(parsePrototypeConfig(cfg), "en")).toEqual([]);
  });

  test("reading time: words at 200 a minute, at least one", () => {
    expect(readingMinutes(["one two three"])).toBe(1);
    expect(readingMinutes([Array(200).fill("word").join(" "), "one more"])).toBe(2);
    expect(readingMinutes([Array(400).fill("word").join(" ")])).toBe(2);
    expect(readingMinutes([])).toBe(1);
  });

  test("a date reads in the language on screen and never moves by a day", () => {
    expect(formatArticleDate("2026-12-03", "en")).toBe("December 3, 2026");
    expect(formatArticleDate("2026-12-03", "sk")).toBe("3. decembra 2026");
    expect(formatArticleDate("2026-01-01", "de")).toBe("1. Januar 2026");
  });

  test("every article has its own page; a build without a blog emits one page that says nothing", () => {
    const cfg = parsed();
    expect(articleStaticSlugs(cfg)).toEqual(cfg.patterns.blog!.articles.map((a) => a.slug));
    const none = composed();
    delete none.patterns.blog;
    none.patterns.landing.sections = none.patterns.landing.sections.filter((s: string) => s !== "blog");
    delete none.content.en.blog;
    // Next 16 refuses an empty generateStaticParams under output: export.
    expect(articleStaticSlugs(parsePrototypeConfig(none))).toEqual([BLOG_PLACEHOLDER_SLUG]);
  });

  test("links: the article's page in the language on screen, the preview link carried along", () => {
    expect(articleRoute("first-steps")).toBe("/blog/first-steps");
    const other = config.locales.find((l) => l !== config.defaultLocale);
    expect(articleHref(config.defaultLocale, "first-steps")).toBe("/blog/first-steps");
    if (other) expect(articleHref(other, "first-steps")).toBe(`/${other}/blog/first-steps`);
    const token = "sample-real-estate-portfolio";
    expect(articleHref(config.defaultLocale, "first-steps", `?preview=${token}&utm_source=x`)).toBe(
      `/blog/first-steps?preview=${token}`
    );
    // Not a preview token: nothing is carried.
    expect(articleHref(config.defaultLocale, "first-steps", "?preview=../x")).toBe("/blog/first-steps");
    expect(blogSectionHref(config.defaultLocale)).toBe("/#blog");
    expect(blogSectionHref(config.defaultLocale, `?preview=${token}`)).toBe(`/?preview=${token}#blog`);
  });
});

test.describe("blog discovery", () => {
  test.skip(!config.patterns.blog, "no blog in this config");
  const ORIGIN = "https://example.test";
  const withOrigin = <T,>(run: () => T): T => {
    const before = process.env.NEXT_PUBLIC_SITE_ORIGIN;
    process.env.NEXT_PUBLIC_SITE_ORIGIN = ORIGIN;
    try {
      return run();
    } finally {
      if (before === undefined) delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
      else process.env.NEXT_PUBLIC_SITE_ORIGIN = before;
    }
  };

  test("the sitemap lists every article in every language", () => {
    const urls = withOrigin(() => publicSitemap()).map((entry) => entry.url);
    for (const { slug } of config.patterns.blog!.articles) {
      for (const locale of config.locales) {
        const prefix = locale === config.defaultLocale ? "" : `/${locale}`;
        expect(urls.some((url) => url.endsWith(`${prefix}/blog/${slug}`)), `${locale} ${slug}`).toBe(true);
      }
    }
  });

  test("an article's metadata: its own title, description, canonical and languages", () => {
    const [first] = blogArticles(config, config.defaultLocale);
    const meta = withOrigin(() => articleMetadata(config.defaultLocale, first.slug));
    expect(meta.title).toBe(`${first.title} · ${config.appName}`);
    expect(meta.description).toBe(first.excerpt);
    expect(String(meta.alternates?.canonical)).toBe(`${ORIGIN}/blog/${first.slug}`);
    if (config.locales.length > 1) {
      expect(Object.keys(meta.alternates?.languages ?? {})).toEqual(expect.arrayContaining([...config.locales, "x-default"]));
    }
    expect(meta.openGraph).toMatchObject({ type: "article", publishedTime: config.patterns.blog!.articles.find((a) => a.slug === first.slug)!.date });
  });

  test("BlogPosting structured data with no invented author, and no way out of the script tag", () => {
    const [first] = blogArticles(config, config.defaultLocale);
    const ld = JSON.parse(withOrigin(() => articleJsonLd(config.defaultLocale, first.slug)) ?? "null");
    expect(ld).toMatchObject({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: first.title,
      description: first.excerpt,
      datePublished: first.date,
      inLanguage: config.defaultLocale,
      url: `${ORIGIN}/blog/${first.slug}`,
    });
    expect(ld).not.toHaveProperty("author");
    const cfg = structuredClone(config) as PrototypeConfig;
    cfg.content[cfg.defaultLocale]!.blog!.articles[first.slug].title = "</script><script>alert(1)</script>";
    expect(articleJsonLd(cfg.defaultLocale, first.slug, cfg)).not.toContain("</script>");
    expect(articleJsonLd(cfg.defaultLocale, "no-such-article")).toBeNull();
  });

  test("llms.txt names every article in every language", () => {
    const text = llmsText();
    for (const locale of config.locales) {
      for (const article of blogArticles(config, locale)) expect(text).toContain(article.title);
    }
  });
});

test.describe("the golden demo's blog", () => {
  test.skip(!GOLDEN, "the golden demo's own blog");

  test("three articles, each in all eight languages, between the offers and the contact form", () => {
    expect(config.patterns.blog?.articles).toHaveLength(3);
    const sections = config.patterns.landing?.sections ?? [];
    expect(sections.indexOf("blog")).toBe(sections.indexOf("listings") + 1);
    // The places stand between the blog and the form since 2026-12-07 (business sections).
    expect(sections.indexOf("contact")).toBeGreaterThan(sections.indexOf("blog"));
    for (const locale of config.locales) {
      const articles = blogArticles(config, locale);
      expect(articles, locale).toHaveLength(3);
      for (const article of articles) expect(article.body.length, `${locale} ${article.slug}`).toBeGreaterThanOrEqual(2);
    }
  });

  test("a translation is a translation: no language reuses the English words", () => {
    const english = blogArticles(config, "en");
    for (const locale of config.locales.filter((l) => l !== "en")) {
      blogArticles(config, locale).forEach((article) => {
        const twin = english.find((a) => a.slug === article.slug)!;
        expect(article.title, `${locale} ${article.slug}`).not.toBe(twin.title);
        expect(article.body[0], `${locale} ${article.slug}`).not.toBe(twin.body[0]);
      });
    }
  });

  test("words written before the blog existed still show: the page leaves the blog out", () => {
    const en = structuredClone(config.content.en) as Record<string, unknown>;
    delete en.blog;
    const result = withCustomerTexts(config, { appName: "Anna Reality", content: { en } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.patterns.blog).toBeUndefined();
    expect(result.config.patterns.landing?.sections).not.toContain("blog");
    expect(result.config.patterns.landing?.sections).toEqual(
      (config.patterns.landing?.sections ?? []).filter((s) => s !== "blog")
    );
  });

  test("words with a blog in one language and none in another are refused, not mixed", () => {
    const en = structuredClone(config.content.en);
    const sk = structuredClone(config.content.sk) as Record<string, unknown>;
    delete sk.blog;
    const result = withCustomerTexts(config, { content: { en, sk } });
    expect(result.ok).toBe(false);
  });

  test("a customer's own articles are shown in the build's structure", () => {
    const en = structuredClone(config.content.en);
    const [first] = config.patterns.blog!.articles;
    en.blog!.articles[first.slug].title = "How to choose your first flat";
    const result = withCustomerTexts(config, { content: { en } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(blogArticle(result.config, "en", first.slug)?.title).toBe("How to choose your first flat");
    expect(result.config.patterns.blog).toEqual(config.patterns.blog);
  });
});
