import type { Metadata, MetadataRoute } from "next";
import { config, contentFor, type PrototypeConfig } from "./prototype-config";
import { localeHref } from "./locale-routing";
import { articleRoute, blogArticle, blogArticles } from "./blog";

/** The publisher supplies the real origin (the harness already does). Never infer a
 * customer's host from its app name. Unconfigured local builds keep relative canonicals. */
export function siteOrigin(): string | undefined {
  const value = process.env.NEXT_PUBLIC_SITE_ORIGIN;
  if (!value) return undefined;
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("NEXT_PUBLIC_SITE_ORIGIN must be an http(s) origin, without a path or credentials");
  }
  return url.origin;
}

export function publicUrl(locale: string, route = "/"): string {
  const path = localeHref(locale, route);
  const origin = siteOrigin();
  return origin ? new URL(path, origin).href : path;
}

export function languageAlternates(route = "/"): Record<string, string> | undefined {
  if (config.locales.length < 2) return undefined;
  return Object.fromEntries([
    ...config.locales.map((id) => [id, publicUrl(id, route)]),
    ["x-default", publicUrl(config.defaultLocale, route)],
  ]);
}

export function landingMetadata(locale: string): Metadata {
  const copy = contentFor(config, locale);
  const origin = siteOrigin();
  return {
    ...(origin ? { metadataBase: new URL(origin) } : {}),
    title: config.appName,
    description: copy.description,
    alternates: { canonical: publicUrl(locale), languages: languageAlternates() },
    openGraph: {
      type: "website", title: config.appName, description: copy.description,
      siteName: config.appName, url: publicUrl(locale), locale,
      alternateLocale: config.locales.filter((id) => id !== locale),
    },
    twitter: { card: "summary", title: config.appName, description: copy.description },
  };
}

/**
 * An article's page (the blog, 2026-12-03): its own title, description and canonical, the same
 * article in every other language, and Open Graph as an article with the day it was published.
 * Like the landing's, it is the build's words — a preview's are shown in the browser only.
 */
export function articleMetadata(locale: string, slug: string): Metadata {
  const article = blogArticle(config, locale, slug);
  if (!article) return { robots: { index: false, follow: false } };
  const origin = siteOrigin();
  const route = articleRoute(slug);
  const title = `${article.title} · ${config.appName}`;
  return {
    ...(origin ? { metadataBase: new URL(origin) } : {}),
    title,
    description: article.excerpt,
    alternates: { canonical: publicUrl(locale, route), languages: languageAlternates(route) },
    openGraph: {
      type: "article", title: article.title, description: article.excerpt,
      siteName: config.appName, url: publicUrl(locale, route), locale,
      alternateLocale: config.locales.filter((id) => id !== locale),
      publishedTime: article.date,
    },
    twitter: { card: "summary", title: article.title, description: article.excerpt },
  };
}

/**
 * BlogPosting for search and AI engines: the headline, what it says, the day and the language.
 * No author and no publisher — the template would have to invent them from an app name, and
 * golden rule 3 forbids an identity the customer never gave. `<` is escaped so no words can
 * close the script tag.
 */
export function articleJsonLd(locale: string, slug: string, source: PrototypeConfig = config): string | null {
  const article = blogArticle(source, locale, slug);
  if (!article) return null;
  const url = publicUrl(locale, articleRoute(slug));
  const doc = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.excerpt,
    datePublished: article.date,
    inLanguage: locale,
    wordCount: article.body.join(" ").split(/\s+/).filter(Boolean).length,
    isPartOf: { "@type": "Blog", name: contentFor(source, locale).blog?.heading ?? source.appName },
    ...(siteOrigin() ? { url, mainEntityOfPage: url } : {}),
  };
  return JSON.stringify(doc).replace(/</g, "\\u003c");
}

export const privateMetadata: Metadata = {
  robots: { index: false, follow: false },
  alternates: { canonical: null, languages: {} },
  openGraph: null,
  twitter: null,
};

export function landingJsonLd(locale: string): string {
  const copy = contentFor(config, locale);
  const url = publicUrl(locale);
  const doc = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: config.appName, description: copy.description, inLanguage: config.locales, ...(siteOrigin() ? { url: publicUrl(config.defaultLocale) } : {}) },
      { "@type": "WebPage", name: copy.landing?.headline ?? config.appName, description: copy.description, inLanguage: locale, ...(siteOrigin() ? { url } : {}) },
    ],
  };
  return JSON.stringify(doc).replace(/</g, "\\u003c");
}

export function publicSitemap(): MetadataRoute.Sitemap {
  if (!siteOrigin()) return []; // a preview cannot claim a production domain
  const routes = ["/", ...(config.patterns.blog?.articles ?? []).map(({ slug }) => articleRoute(slug))];
  return routes.flatMap((route) =>
    config.locales.map((locale) => ({
      url: publicUrl(locale, route),
      ...(languageAlternates(route) ? { alternates: { languages: languageAlternates(route) } } : {}),
    }))
  );
}

/** Only text from sections that actually render. No prices, testimonials, private records
 * or model-created company identity — and no `listings`: those offers are illustrative
 * until the owner publishes real ones, and discovery must not present them as facts. For the
 * same reason the team, the places and the partners stay out (the demo's are placeholders, a
 * model's may be too); the services are the business's own description, like its features.
 * llms.txt is discovery content, not an access control. */
export function llmsText(source: PrototypeConfig = config): string {
  const sections = new Set(source.patterns.landing?.sections ?? []);
  const lines = [`# ${source.appName}`, "", `> ${contentFor(source).description}`, "", "## Public pages", ""];
  for (const locale of source.locales) {
    const copy = contentFor(source, locale);
    lines.push(`- [${source.appName} (${locale})](${publicUrl(locale)}): ${copy.description}`, "", `## ${locale}`, "");
    if (sections.has("hero")) lines.push(copy.landing?.headline ?? source.appName, "", copy.landing?.subheadline ?? "", "");
    if (sections.has("features")) for (const feature of copy.landing?.features ?? []) lines.push(`### ${feature.title}`, "", feature.description, "");
    if (sections.has("howItWorks")) for (const step of copy.landing?.howItWorks?.steps ?? []) lines.push(`### ${step.title}`, "", step.description, "");
    if (sections.has("services")) for (const item of copy.services?.items ?? []) lines.push(`### ${item.title}`, "", item.summary, "");
    if (sections.has("useCases")) for (const item of copy.useCases?.items ?? []) lines.push(`### ${item.title}`, "", item.situation, "", item.action, "");
    if (sections.has("comparison") && copy.comparison) for (const row of copy.comparison.rows) lines.push(`### ${row.topic}`, "", `${copy.comparison.beforeLabel}: ${row.before}`, "", `${copy.comparison.afterLabel}: ${row.after}`, "");
    if (sections.has("faq")) for (const item of copy.landing?.faq?.items ?? []) lines.push(`### ${item.question}`, "", item.answer, "");
    if (sections.has("blog")) for (const article of blogArticles(source, locale)) lines.push(`### [${article.title}](${publicUrl(locale, articleRoute(article.slug))})`, "", article.excerpt, "");
  }
  return lines.join("\n").trimEnd() + "\n";
}
