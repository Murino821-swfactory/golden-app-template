"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { HeroImageControls } from "@/components/sections/hero-image-controls";
import { CopyRewriteControls } from "@/components/sections/copy-rewrite-panel";
import { ProductPreview } from "@/components/sections/product-preview";
import { useAppName, useContent } from "@/hooks/use-content";
import { useHeroImage } from "@/hooks/use-hero-image";
import { insertBrand, useBrandTry } from "@/lib/brand-try";
import { heroArrange, useHeroArrange } from "@/lib/hero-arrange";
import { textEdit } from "@/lib/text-edit";
import { heroArchetype, heroLoop, heroNamePlacement, heroObjectKind } from "@/lib/editorial";
import { heroFilm, nextHeroAsset, type HeroFilmName } from "@/lib/hero-film";
import { tryPictures, useTryPictures } from "@/lib/try-pictures";
import { HERO_TEXT_SHADOW, heroOverlayBackground } from "@/lib/hero-overlay";
import { ICONS } from "@/lib/icons";
import { landingActionHref, landingActionPrefetch } from "@/lib/landing-action";
import { formatPrice, listingCards, type ListingCard } from "@/lib/listings";
import { localePath } from "@/lib/locale-routing";
import { config, type IconId } from "@/lib/prototype-config";
import { openSaveWeb } from "@/lib/save-web";
import { cn } from "@/lib/utils";
import { HeroFilm } from "./hero-film";
import { LightLoop } from "./light-loop";
import { EditableText, TryBar, TryPad, useTextEditing, type TryHint } from "./try-it";
import { HeroGrid } from "./hero-arrange";
import { DisplayText, Eyebrow, TwoTone } from "./ui";

/**
 * The editorial hero (default since 2026-10-26), after the reference landings the founder
 * chose: an eyebrow pill between two hairlines, a display headline set light with one
 * phrase in weight, a two-tone subheadline, one action — and under them the product itself
 * in a lit frame rising from the fold: the sample records the grid will show, else the
 * first offers of the catalogue. Same contract as the shared hero — headline, subheadline
 * and CTA from `prototype.config.json`, exactly one link, `[data-app-name]` once, the
 * creator's hero-image and "Edit texts" controls.
 *
 * PR D (2026-10-26): the frame carries a device switcher (desktop, tablet, phone — the
 * frame narrows and rounds like a device, the content reflows through a container query;
 * no screenshots, no JavaScript morph) and a dated title bar; up to four feature icons
 * float as glass tiles around the headline on a desktop when there is no AI object.
 *
 * The AI hero image keeps both shapes (`lib/hero-image.ts`): `background` fills the hero
 * under the words exactly as the shared hero draws it; `object` is a figure beside the
 * words, lit from behind, with no text over it to keep readable.
 *
 * `overflow-clip`, not `-hidden`: a hidden overflow is a scroll container, and the
 * scroll-driven reveals in `editorial.css` would measure against it instead of the page.
 *
 * T-340/T-368 (after vercel.com's backlit prism, apple.com's local dimming and framer.com's
 * prompt box): with no AI image the headline stands in front of the backlight — a Blender loop
 * of a board of mini-LEDs, whole zones switching on (`LightLoop`, tinted by the palette; placed
 * by `stage.css`) — and a light runs along the frame's edge. An AI image owns the hero, so it
 * gets no light.
 *
 * T-460 (after the cinematic landings of wismeo and PropCheck): a config may name a FILM
 * (`patterns.landing.film`, `lib/hero-film.ts`) — real footage across the first screen instead
 * of the light loop, with the copy above it and the frame rising from the fold. An AI image
 * still owns the hero. With `patterns.landing.tryIt` every visitor gets two buttons under the
 * action — "Change image" (the next film of the library) and "Change texts" (every text of the
 * page becomes editable in place, the caret in the headline; `lib/text-edit.ts`) — so the golden
 * demo, where a visitor from a social network lands, lets them change the page with their own
 * hands. Both stay in the browser: no request, nothing saved. Buttons, not links: the hero keeps
 * its one action. When the hero has its product frame, the buttons are the frame's control pad
 * instead (`TryPad`: picture, words, colour and the look of the action — beside the device
 * switch), the page's one control panel.
 */

const listings = config.patterns.listings;
const DEVICES = ["desktop", "tablet", "phone"] as const;
type Device = (typeof DEVICES)[number];

/** The AI background, as the shared hero draws it: full-bleed, under the words, faded into the page. */
function HeroBackground({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {/* next/image cannot optimise in a static export; this is a plain decorative img. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        data-hero-image
        src={src}
        alt=""
        decoding="async"
        fetchPriority="low"
        onLoad={() => setLoaded(true)}
        className={cn("h-full w-full object-cover transition-opacity duration-700 motion-reduce:transition-none", loaded ? "opacity-100" : "opacity-0")}
      />
      <div className="absolute inset-0" style={{ background: heroOverlayBackground() }} />
    </div>
  );
}

/** The AI object: a figure beside the words, in a pool of the accent — never under the text. */
function HeroObject({ src, frameless = false }: { src: string; frameless?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <figure data-hero-object data-frameless={frameless ? "" : undefined} aria-hidden className="editorial-object editorial-enter relative mx-auto mt-10 w-full max-w-md lg:mt-0 lg:max-w-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        decoding="async"
        fetchPriority="high"
        onLoad={() => setLoaded(true)}
        // A picture rendered on the server (the brand's own, "Insert my brand") can finish loading
        // before React attaches onLoad — then it would stay transparent for good.
        ref={(el) => {
          if (el?.complete && el.naturalWidth > 0) setLoaded(true);
        }}
        className={cn("editorial-object-image w-full transition-opacity duration-700 motion-reduce:transition-none", loaded ? "opacity-100" : "opacity-0")}
      />
    </figure>
  );
}

/** Up to four of the product's own icons as glass tiles floating around the headline —
 * decoration, desktop only, and only when no AI object already gives the hero its object. */
function FloatingTiles({ icons }: { icons: IconId[] }) {
  if (icons.length === 0) return null;
  return (
    <div aria-hidden className="editorial-tiles pointer-events-none absolute inset-0 hidden lg:block">
      {icons.slice(0, 4).map((id, i) => {
        const Icon = ICONS[id];
        return (
          <span key={id} data-floating-tile aria-hidden="true" className="editorial-tile" style={{ "--i": i } as CSSProperties}>
            <Icon className="size-5 text-primary" aria-hidden />
          </span>
        );
      })}
    </div>
  );
}

/** The first offers of the catalogue, drawn the way the cards draw them — without links,
 * so the hero keeps its one action. Not `h3`s: the hero's only heading is the headline. */
function HeroOffers({ cards }: { cards: ListingCard[] }) {
  const t = useTranslations("listings");
  const locale = useLocale();
  return (
    <ul data-hero-offers className="editorial-offers">
      {cards.map((card) => {
        const price = card.price !== undefined && listings?.currency ? formatPrice(card.price, listings.currency, locale) : null;
        return (
          <li key={card.id} data-hero-offer className="editorial-offer rounded-xl p-4 text-left">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">{card.categoryLabel}</p>
            <p data-offer-title className="mt-2 text-sm font-medium leading-snug">{card.title}</p>
            <p className="mt-2 text-base font-medium tabular-nums">
              {price === null ? t("priceOnRequest") : card.pricePeriod === "month" ? t("perMonth", { price }) : price}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function HeroSection() {
  const t = useTranslations("landing");
  const saveT = useTranslations("saveWeb");
  const locale = useLocale();
  const content = useContent();
  const appName = useAppName();
  const landing = content.landing;
  const action = landingActionHref(config.patterns);
  // A route is served per language; an anchor is the same on every document.
  const href = action && action.startsWith("/") ? localePath(locale, action) : action;
  const hero = useHeroImage();
  // The film this config opens on; "Change image" walks the asset database from it (T-460) —
  // the ten business scenes first, then the factory's other films (`HERO_ASSETS`).
  // The visitor's pick is the store's, so "Save this web" keeps it and a saved web puts it back.
  const configuredFilm = heroFilm(config.patterns.landing?.film);
  const picked = useTryPictures().film;
  const picture: HeroFilmName | null = configuredFilm ? (picked ?? configuredFilm) : null;
  const tryIt = config.patterns.landing?.tryIt === true;
  // "Change texts": the page's one editing. The headline and the subheadline are `EditableText`,
  // so their typography is drawn again from the visitor's words; every other line is found in
  // the DOM (`lib/text-edit.ts`).
  const { editing, here, toggle } = useTextEditing("hero");
  const [hint, setHint] = useState<TryHint | null>(null);
  const headline = landing?.headline ?? t("title");
  const subheadline = landing?.subheadline ?? t("subtitle");
  const eyebrow = landing?.eyebrow;
  const [device, setDevice] = useState<Device>("desktop");

  const samples = config.patterns.dataGrid ? (content.dataGrid?.sampleRecords?.length ?? 0) : 0;
  const offers = listings ? listingCards(listings, content.listings).slice(0, 3) : [];
  const kind = heroObjectKind({ samples, offers: offers.length });
  const hasFrame = kind !== "none";
  const name = heroNamePlacement({ hasFrame, customEyebrow: Boolean(eyebrow) });

  // The hero the brief opened on (T-419, honouring the orchestrator's resolveHero pick, T-373):
  // brand, product or light. brand and product fall back to the light backlight below until their
  // renders exist, so the pick changes nothing it draws yet — but the stage carries it, so the
  // choice is honoured and a brand/product scene can key off it the day it lands.
  const archetype = heroArchetype(config.hero);
  // "My brand": a visitor's own picture takes the place of every other one while it is on.
  const tried = useBrandTry();
  const background = !tried?.image && hero.src && hero.placement === "background" ? hero.src : null;
  const object = tried?.image?.url ?? (hero.src && hero.placement === "object" ? hero.src : null);
  const icons = Array.from(new Set((landing?.features ?? []).flatMap((f) => (f.icon ? [f.icon] : []))));
  // The title bar's date, like a dated concept: the month this document was built in.
  const built = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date());
  const deviceLabel: Record<Device, string> = { desktop: t("deviceDesktop"), tablet: t("deviceTablet"), phone: t("devicePhone") };
  const showPicture = picture !== null && !background && !object;
  const changeImage = showPicture
    ? () => {
        tryPictures.setFilm(nextHeroAsset(picture));
        setHint("tryImageHint");
      }
    : undefined;
  const changeTexts = () => {
    heroArrange.stop();
    toggle();
    setHint("tryTextsHint");
  };
  // "Arrange" (founder, 2026-12-03): the hero's sectors are dragged into place (`hero-arrange.tsx`).
  const { arranging } = useHeroArrange();
  const changeArrange = () => {
    if (!arranging) textEdit.stop();
    heroArrange.toggle();
    setHint(arranging ? null : "tryArrangeHint");
  };
  const changeBrand = (files: File[]) => {
    setHint("tryBrandWorking");
    insertBrand(files).then(
      () => setHint("tryBrandHint"),
      () => setHint("tryBrandFailed")
    );
  };

  const logoNode = tried?.logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={tried.logo.url} alt={appName} data-brand-logo="any" className="editorial-enter h-9 w-auto max-w-[70%] object-contain sm:h-11" />
  ) : config.theme.brand?.logo ? (
    // "Insert my brand": the customer's logo opens the hero; the header keeps tokenwise.sk's.
    // Two files when the brand has a light-side variant: CSS shows the one for the side on screen.
    <span className="editorial-enter inline-flex" data-brand-logo-slot>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${config.theme.brand.logo}`} alt={appName} data-brand-logo={config.theme.brand.logoOnLight ? "dark" : "any"} className="h-9 w-auto sm:h-11" />
      {config.theme.brand.logoOnLight ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${config.theme.brand.logoOnLight}`} alt="" aria-hidden data-brand-logo="light" className="h-9 w-auto sm:h-11" />
      ) : null}
    </span>
  ) : (
    <Eyebrow lines={!object} className="editorial-enter" data-app-name={name === "eyebrow" ? "" : undefined}>
      {eyebrow ?? appName}
    </Eyebrow>
  );
  const headlineNode = (
    <EditableText
      as="h1"
      editing={editing}
      text={headline}
      focus={here}
      className="editorial-enter editorial-display max-w-4xl text-balance"
      view={(text) => <DisplayText text={text} />}
    />
  );
  const leadNode = (
    <EditableText
      as="p"
      editing={editing}
      text={subheadline}
      className="editorial-enter max-w-2xl text-balance text-muted-foreground sm:text-lg"
      view={(text) => <TwoTone text={text} />}
    />
  );
  /* One next step, as the contract requires (tests/landing-action.spec.ts); the fold-cut frame
     below is the invitation to scroll. `data-cta`: the action wears the look the visitor chose
     (`html[data-button]`, shared-ui's buttons.css). Its words and nothing else — the arrow left on
     2026-11-25 (founder). On the golden demo the action IS "Save this web", a little larger
     (founder, 2026-12-02: where "Get started" stood); `data-save-web` marks it. */
  const actionNode = href ? (
    <Button
      asChild
      size="lg"
      data-cta
      className={`editorial-pill editorial-enter rounded-full [text-shadow:none] ${tryIt ? "h-14 px-8 text-base font-semibold" : "h-12 px-6 text-sm"}`}
    >
      <Link href={href} prefetch={landingActionPrefetch(action)} onClick={tryIt ? openSaveWeb : undefined} data-save-web={tryIt ? "" : undefined}>
        {tryIt ? saveT("cta") : (content.cta?.label ?? t("cta"))}
      </Link>
    </Button>
  ) : null;
  /* The visitor's own hands (T-460). With a product frame the controls are its control pad
     (below); a hero without a frame keeps them under its action. */
  const tryBarNode =
    tryIt && !hasFrame ? (
      <div data-hero-try className="editorial-enter" style={{ textShadow: "none", "--d": "280ms" } as CSSProperties}>
        <TryBar onImage={changeImage} editing={editing} onTexts={changeTexts} onArrange={changeArrange} arranging={arranging} hint={hint} />
      </div>
    ) : null;
  const objectNode = object ? (
    <HeroObject
      src={object}
      frameless={
        tried?.image
          ? tried.image.frameless
          : Boolean(config.theme.brand?.image && config.theme.brand.image.frame === false && object.endsWith(config.theme.brand.image.src))
      }
    />
  ) : null;
  /* The fold cuts the frame: the mask fades it into the page below. It rises on load and tilts
     flat as the first scroll brings it up (.editorial-frame); the device switcher narrows it to a
     tablet or a phone (data-device). */
  const frameNode = hasFrame ? (
    <div data-device={device} className="editorial-fold editorial-enter relative mt-14 overflow-clip sm:mt-16">
      <div data-hero-frame data-device={device} className="editorial-frame mx-auto w-full rounded-t-3xl">
        <span aria-hidden="true" data-frame-run className="editorial-run" />
        <div className="editorial-frame-bar flex items-center gap-1.5 px-4 py-2">
          <span aria-hidden className="size-2.5 rounded-full bg-muted-foreground/40" />
          <span aria-hidden className="size-2.5 rounded-full bg-muted-foreground/40" />
          <span aria-hidden className="size-2.5 rounded-full bg-muted-foreground/40" />
          <span data-app-name className="ml-2 truncate text-xs font-medium text-muted-foreground">
            {appName}
          </span>
          <span data-frame-meta suppressHydrationWarning className="ml-auto hidden shrink-0 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground sm:inline">
            {built}
          </span>
          <div data-device-tabs role="tablist" aria-label={t("deviceLabel")} className="editorial-device-tabs ml-3 hidden shrink-0 sm:flex">
            {DEVICES.map((d) => (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={device === d}
                onClick={() => setDevice(d)}
                className="editorial-device-tab"
              >
                {deviceLabel[d]}
              </button>
            ))}
          </div>
        </div>
        {/* The page's control pad (founder, 2026-11-18): picture, words, colour, the look of the
            action (2026-11-25), "My brand" (2026-11-27) and "Arrange" (2026-12-03) as touch keys,
            in the same frame as the device switch — everything a visitor can change, in one place.
            Buttons only: the frame still carries no link. */}
        {tryIt && (
          <div data-hero-try>
            <TryPad onImage={changeImage} editing={editing} onTexts={changeTexts} onBrand={changeBrand} onArrange={changeArrange} arranging={arranging} hint={hint} />
          </div>
        )}
        <div className="editorial-frame-screen px-3 pb-3 sm:px-4 sm:pb-4">{kind === "preview" ? <ProductPreview /> : <HeroOffers cards={offers} />}</div>
      </div>
    </div>
  ) : null;
  const readersName =
    name === "hidden" ? (
      <span data-app-name className="sr-only">
        {appName}
      </span>
    ) : null;
  // A film is the hero's picture already: no tiles floating over it.
  const tiles = !object && !showPicture ? <FloatingTiles icons={icons} /> : null;

  return (
    <section
      id="hero"
      data-section="hero"
      data-hero-archetype={archetype}
      data-hero-layout={configuredFilm ? "film" : undefined}
      className="editorial-hero scroll-mt-24 relative isolate w-full overflow-clip"
    >
      {background ? <HeroBackground key={background} src={background} /> : null}
      {/* The backlight (T-368 stage, `stage.css`): a light loop behind the headline — the stage
          board by default, or whichever of the T-350 library `patterns.landing.motion` names; an
          AI image owns the hero, so it gets no light. */}
      {showPicture && <HeroFilm key={picture} name={picture} />}
      {!background && !object && picture === null && (
        <LightLoop name={heroLoop(config.patterns.landing?.motion)} marker="data-hero-light" className="editorial-light-hero" />
      )}

      {tryIt ? (
        // The golden demo's hero in sectors the visitor arranges (founder, 2026-12-03,
        // `hero-arrange.tsx`): the copy, the action, the picture and the control panel are cells of
        // one grid; the frame stands in it too, so it can move like the rest.
        <HeroGrid
          className="editorial-hero-stage mx-auto w-full max-w-6xl px-4 pt-16 sm:pt-24"
          copyStyle={background || showPicture ? { textShadow: HERO_TEXT_SHADOW } : undefined}
          sectors={{
            logo: logoNode,
            headline: headlineNode,
            lead: href ? leadNode : (
              <>
                {leadNode}
                {tryBarNode}
              </>
            ),
            ...(href
              ? {
                  action: (
                    <>
                      {actionNode}
                      {tryBarNode}
                    </>
                  ),
                }
              : {}),
            ...(objectNode ? { picture: objectNode } : {}),
            ...(frameNode ? { frame: frameNode } : {}),
          }}
        >
          {readersName}
          {tiles}
        </HeroGrid>
      ) : (
        <>
          <div
            className={cn(
              "editorial-hero-stage mx-auto w-full max-w-6xl px-4 pt-16 sm:pt-24",
              object && "lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-12"
            )}
          >
            {/* Each child enters in turn on load (.editorial-enter, nth-child delays); the group
                drifts up and fades as the page scrolls away (.editorial-hero-copy). The floating
                tiles come last, so the delays of the four pieces of copy stay where they are. */}
            <div
              className={cn("editorial-hero-copy relative flex flex-col items-center gap-6 text-center", object && "lg:items-start lg:text-left")}
              style={background || showPicture ? { textShadow: HERO_TEXT_SHADOW } : undefined}
            >
              {logoNode}
              {headlineNode}
              {leadNode}
              {actionNode}
              {readersName}
              {tiles}
            </div>
            {objectNode}
          </div>
          {frameNode && <div className="mx-auto w-full max-w-6xl px-4">{frameNode}</div>}
        </>
      )}

      <HeroImageControls hero={hero} />
      <CopyRewriteControls />
    </section>
  );
}
