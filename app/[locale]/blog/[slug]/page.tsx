import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogArticleView } from "@/components/blog/article";
import { articleStaticSlugs, blogArticle } from "@/lib/blog";
import { config } from "@/lib/prototype-config";
import { articleJsonLd, articleMetadata } from "@/lib/seo";

/**
 * One article of the blog on its own page (pattern `blog`, founder 2026-12-03): `/blog/<slug>` in
 * the default language, `/<locale>/blog/<slug>` in the others — the slug is the same in every
 * language, so the language switcher keeps the reader on the article.
 *
 * Every article's page is emitted at build time. A build without a blog emits one placeholder
 * (`BLOG_PLACEHOLDER_SLUG`): Next 16 refuses an empty `generateStaticParams` under
 * `output: "export"`, and the placeholder renders the not-found page.
 */
export function generateStaticParams(): Array<{ slug: string }> {
  return articleStaticSlugs(config).map((slug) => ({ slug }));
}

export const dynamicParams = false;

type Params = Promise<{ locale?: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale = config.defaultLocale, slug } = await params;
  return articleMetadata(locale, slug);
}

export default async function BlogArticlePage({ params }: { params: Params }) {
  const { locale = config.defaultLocale, slug } = await params;
  if (!blogArticle(config, locale, slug)) notFound();
  const jsonLd = articleJsonLd(locale, slug);
  return (
    <>
      {jsonLd && <script data-article-jsonld type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
      <BlogArticleView slug={slug} />
    </>
  );
}
