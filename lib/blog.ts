/**
 * The blog (founder, 2026-12-03): the business's own articles — a section of cards on the landing
 * and every article on its own page, `/blog/<slug>`, in every language the build serves.
 *
 * The slugs and dates are structure (`patterns.blog`): they do not change with the language, so an
 * article keeps its address when the visitor switches language. The words are copy
 * (`content.<locale>.blog`): the model writes them for the customer's idea, the visitor rewrites
 * them with "Change texts", a preview link shows a customer's own. Everything here is pure.
 */
import { previewTokenFrom } from "./customer-texts";
import { localePath } from "./locale-routing";
import { contentFor, type PrototypeConfig } from "./prototype-config";

/** Where the articles live, under the language's own prefix. */
export const BLOG_ROUTE = "/blog";

/**
 * The one page a build without a blog emits under `/blog/`: Next 16 refuses an empty
 * `generateStaticParams` under `output: "export"` (see `app/[locale]/layout.tsx`), so a build
 * whose config has no articles emits this slug, which renders the not-found page. Nothing links
 * to it, and it is not a valid article slug (a slug has no underscore), so it can never shadow one.
 */
export const BLOG_PLACEHOLDER_SLUG = "_";

/** Words a reader reads in a minute, for the "n min read" line. */
export const WORDS_PER_MINUTE = 200;

export interface BlogArticle {
  slug: string;
  /** YYYY-MM-DD */
  date: string;
  title: string;
  excerpt: string;
  body: string[];
  minutes: number;
}

/** The in-app path of an article, before the language's prefix. */
export function articleRoute(slug: string): string {
  return `${BLOG_ROUTE}/${slug}`;
}

/** Minutes to read the paragraphs: words at `WORDS_PER_MINUTE`, rounded up, never less than one. */
export function readingMinutes(body: readonly string[]): number {
  const words = body.join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/** The articles in the language asked for, newest first; an article without words there is left out. */
export function blogArticles(cfg: PrototypeConfig, locale: string): BlogArticle[] {
  const articles = cfg.patterns.blog?.articles ?? [];
  const copy = contentFor(cfg, locale).blog;
  if (!copy) return [];
  return articles
    .filter(({ slug }) => Object.hasOwn(copy.articles, slug))
    .map(({ slug, date }) => {
      const words = copy.articles[slug];
      return { slug, date, title: words.title, excerpt: words.excerpt, body: words.body, minutes: readingMinutes(words.body) };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** One article in the language asked for, or null when the build has no such article. */
export function blogArticle(cfg: PrototypeConfig, locale: string, slug: string): BlogArticle | null {
  return blogArticles(cfg, locale).find((article) => article.slug === slug) ?? null;
}

/** The slugs the build emits a page for — every article's, or the placeholder when there are none. */
export function articleStaticSlugs(cfg: PrototypeConfig): string[] {
  const slugs = (cfg.patterns.blog?.articles ?? []).map((article) => article.slug);
  return slugs.length > 0 ? slugs : [BLOG_PLACEHOLDER_SLUG];
}

/** `?preview=<token>` when the page was opened from a preview link, so the next page shows the same words. */
function previewQuery(search: string): string {
  const token = previewTokenFrom(search);
  return token ? `?preview=${encodeURIComponent(token)}` : "";
}

/** The link to an article in the language on screen. A preview link's token is carried along —
 * the article then shows the customer's words, not the demo's — and nothing else of the query. */
export function articleHref(locale: string, slug: string, search = ""): string {
  return `${localePath(locale, articleRoute(slug))}${previewQuery(search)}`;
}

/** The link back to the landing's blog section, the preview link's token carried along. */
export function blogSectionHref(locale: string, search = ""): string {
  return `${localePath(locale, "/")}${previewQuery(search)}#blog`;
}

/**
 * The day an article was published, in the language on screen. Read as UTC and formatted as UTC,
 * so the static HTML and the browser agree and no time zone moves it by a day.
 */
export function formatArticleDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}
