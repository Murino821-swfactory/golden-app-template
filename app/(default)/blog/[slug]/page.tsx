/** An article in the default locale, at the bare path. See `app/(default)/layout.tsx`. */
export { default, generateMetadata, generateStaticParams } from "../../../[locale]/blog/[slug]/page";

// Route segment config is read from this file itself, never through a re-export.
export const dynamicParams = false;
