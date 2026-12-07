/**
 * The four business sections (founder, 2026-12-07, golden template extension C): `services`,
 * `team`, `locations` and `logos`. Like `useCases`, each is a pattern and a landing section at
 * once with nothing to configure — every word is copy (`content.<locale>.<id>`), so the visitor
 * rewrites all of it with "Change texts" and "Save this web" keeps it. Pure rules only; the
 * components are `components/sections/{services,team,locations,logos}.tsx`.
 *
 * What the template never makes up, for the same reason pricing and testimonials stay locked:
 * prices, real people, real companies, real addresses, phone numbers. The demo's people are
 * first names, its partners are numbered, its places name the visitor's own town; a place opens
 * in a map app by the address as written, never by coordinates nobody gave.
 */

export const BUSINESS_SECTIONS = ["services", "team", "locations", "logos"] as const;
export type BusinessSectionId = (typeof BUSINESS_SECTIONS)[number];

/** A member's monogram: the first letter of the first and of the last word, in capitals. */
export function initials(name: string): string {
  const words = name.trim().split(/[\s-]+/u).filter(Boolean);
  if (words.length === 0) return "";
  const first = Array.from(words[0]!)[0] ?? "";
  const last = words.length > 1 ? Array.from(words[words.length - 1]!)[0] ?? "" : "";
  return (first + last).toLocaleUpperCase();
}

/** Google Maps' documented search link (Maps URLs, `api=1`): it opens the map app on a phone. */
export function mapsHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/** How a partner's name is set until its logo is added: a few typographic looks, by its place. */
export const WORDMARK_STYLES = ["caps", "serif", "heavy", "spaced"] as const;
export type WordmarkStyle = (typeof WORDMARK_STYLES)[number];

export function wordmarkStyle(index: number): WordmarkStyle {
  const n = WORDMARK_STYLES.length;
  return WORDMARK_STYLES[((index % n) + n) % n]!;
}
