"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useShownConfig } from "@/hooks/use-content";
import { usePageSearch } from "@/components/sections/blog";
import { articleHref, blogArticle, blogArticles, blogSectionHref, formatArticleDate } from "@/lib/blog";

/**
 * One article on its own page (`/blog/<slug>`, pattern `blog`): the way back to the blog's section,
 * the date and the reading time, the headline, the lead and the paragraphs, then the other articles.
 * It reads the shown config, so a preview link shows the customer's article here as on the landing;
 * the static HTML and the page's metadata are the build's.
 */
export function BlogArticleView({ slug }: { slug: string }) {
  const t = useTranslations("blog");
  const locale = useLocale();
  const shown = useShownConfig();
  const search = usePageSearch();
  const article = blogArticle(shown, locale, slug);
  if (!article) return null;
  const others = blogArticles(shown, locale).filter((other) => other.slug !== slug);

  return (
    <>
      <article data-blog-article={slug} className="mx-auto w-full max-w-3xl px-4 pb-12 pt-10 sm:pb-16 sm:pt-16">
        <Link
          href={blogSectionHref(locale, search)}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <span aria-hidden>←</span>
          {t("allArticles")}
        </Link>
        <header className="mt-6">
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <time dateTime={article.date}>{formatArticleDate(article.date, locale)}</time>
            <span aria-hidden>·</span>
            <span>{t("minutesRead", { minutes: article.minutes })}</span>
          </p>
          <h1 className="editorial-h2 mt-4 text-balance text-4xl font-light leading-[1.05] tracking-[-0.02em] sm:text-6xl">
            {article.title}
          </h1>
          <p className="mt-6 text-lg text-muted-foreground sm:text-xl">{article.excerpt}</p>
        </header>
        <div data-article-body className="mt-10 space-y-6 text-base leading-relaxed sm:text-lg">
          {article.body.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </article>
      {others.length > 0 && (
        <nav data-more-articles aria-label={t("moreArticles")} className="mx-auto w-full max-w-3xl px-4 pb-20 sm:pb-28">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">{t("moreArticles")}</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {others.map((other) => (
              <li key={other.slug}>
                <Link
                  href={articleHref(locale, other.slug, search)}
                  className="editorial-card flex h-full flex-col rounded-2xl border bg-card p-5"
                >
                  <time dateTime={other.date} className="text-xs text-muted-foreground">
                    {formatArticleDate(other.date, locale)}
                  </time>
                  <span className="mt-2 text-balance font-medium leading-snug">{other.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
