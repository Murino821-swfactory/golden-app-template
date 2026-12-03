"use client";

import Link from "next/link";
import { useSyncExternalStore, type CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useContent, useShownConfig } from "@/hooks/use-content";
import { articleHref, blogArticles, formatArticleDate } from "@/lib/blog";
import { DISPLAY_H2 } from "@/components/editorial/ui";

const noSubscription = () => () => {};
const browserSearch = () => window.location.search;
const noSearch = () => "";

/**
 * The page's query once it is in the browser: a preview link's token goes along to every article,
 * so the article shows the customer's words too. The static HTML links without it. A new query
 * means a new page, so there is nothing to subscribe to.
 */
export function usePageSearch(): string {
  return useSyncExternalStore(noSubscription, browserSearch, noSearch);
}

/**
 * The blog (pattern `blog`, founder 2026-12-03): the business's articles as cards, newest first,
 * each a link to its own page. The whole card answers the click through the title's link (its
 * `::after` covers the card), so the card holds one link and a screen reader hears the title —
 * except while "Change texts" is on, when every line of the card has to take the caret itself.
 */
export function BlogSection() {
  const t = useTranslations("blog");
  const locale = useLocale();
  const copy = useContent().blog;
  const articles = blogArticles(useShownConfig(), locale);
  const search = usePageSearch();
  if (!copy || articles.length === 0) return null; // zod requires the copy whenever this section is enabled

  return (
    <section id="blog" data-section="blog" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 sm:py-28">
      <div className="flex flex-col items-start gap-4">
        <h2 className={DISPLAY_H2}>{copy.heading}</h2>
        {copy.intro && <p className="max-w-2xl text-muted-foreground sm:text-lg">{copy.intro}</p>}
      </div>
      <ul data-stagger className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article, i) => (
          <li
            key={article.slug}
            data-article={article.slug}
            data-reveal
            style={{ "--i": i } as CSSProperties}
            className="editorial-card relative flex flex-col rounded-2xl border bg-card p-6 sm:p-7"
          >
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <time dateTime={article.date}>{formatArticleDate(article.date, locale)}</time>
              <span aria-hidden>·</span>
              <span>{t("minutesRead", { minutes: article.minutes })}</span>
            </p>
            <h3 className="mt-4 text-balance text-xl font-medium leading-snug tracking-tight">
              <Link
                href={articleHref(locale, article.slug, search)}
                className="rounded-sm after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring [html[data-try-editing]_&]:after:hidden"
              >
                {article.title}
              </Link>
            </h3>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">{article.excerpt}</p>
            <span aria-hidden className="mt-auto pt-6 text-sm font-medium text-primary">
              {t("readArticle")}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
