/**
 * The hero asset database (films: T-460, 2026-11-17, after the cinematic landings of wismeo and
 * PropCheck; business scenes: founder, 2026-11-25 as stills, 2026-12-01 as films): the films the
 * editorial hero can lie on instead of the light loop. A film is shown in its own colours — like
 * the AI hero image, it is a picture, not light the palette tints
 * (`components/editorial/hero-film.tsx`, placed by `stage.css`).
 *
 * `HERO_ASSETS` is the database: ONE RECORD PER FILM, and its order is the order "Change image"
 * walks. A record's `name` is its file name under `public/film/`.
 *
 * Every film is told in TWO PARTS (founder, 2026-11-18): it plays to the moment its story pauses
 * and rests there (`hold` — the van has arrived and the door stands open); the visitor's first
 * scroll plays the rest (the van drives away) and the film rests on its last frame.
 *
 * THE FACTORY'S FOOTAGE — the clean generations behind the videos in its assets folder (the
 * finished videos carry burnt-in captions, so they cannot lie under a headline):
 *   tower-dusk    (e617b644… wide, 55e6cf91… phone; the opening film of tokenwise.sk/how-it-works)
 *   tower-night   (65f6a98e… wide, c649205c… phone)
 *   bakery-oven   (77f8273f…, reel "what matters")
 *   bakery-house  (96f969a8…)
 *   rail-yard     (da77f618…, reel v5)
 * Sources of the last three are 9:16 only, so their wide cut is a band of the same shot.
 *
 * THE BUSINESS SCENES — ten businesses a visitor may recognise as their own, so the golden demo
 * reads as THEIR page whatever they do. They were still pictures generated in ChatGPT on
 * 2026-11-25 from one frame of a prompt (a photorealistic 16:9 film still, 35 mm, available
 * light; the upper 40 % calm, because the headline stands there; the subject in the lower half
 * and the central third; no text, no logos). On 2026-12-01 each was given motion in HeyGen Video
 * (image-to-video, 1080p, 8 s, the still as the first frame, one locked-off take): someone
 * arrives and does one thing — the film rests on it — then leaves, and one light changes for
 * good. They are `bright`: lighter and busier than the factory's night footage, so they wear a
 * denser veil (`stage.css`). HeyGen ids: cafe-blue-hour bb936abb…, thermal-pool 2dc022d0…,
 * workshop-dusk 75d413f8…, ice-rink 24fcdb81…, riverside-office 4dc2752d…, depot-sunrise
 * 0f369d77…, hillside-house d942f8e2…, flower-shop 1aaa9a3d…, vineyard-sunset 4b24792c…,
 * mountain-guesthouse 4b951c40… (prompts and the production record: the Notion page "Golden demo —
 * hero filmy z obrázkov" under Tokenwise Marketing Director).
 *
 * Each film ships as a wide film, a 9:16 phone cut and the first frame of both as posters, H.264
 * only, no sound, inside `FILM_BUDGET_BYTES`. The factory's footage is 1280 × 720 and 540 × 960
 * (`scripts/film/encode.sh`, removed 2026-11-22 — git history). The business scenes are VARIANT B
 * (2026-12-01, for the founder to try against full quality, PR #144): 1920 × 1080 cut from the
 * 2008 × 1080 master, unscaled, at 2.5 Mb/s, and a 540 × 960 phone cut at 0.7 Mb/s, two-pass
 * libx264 veryslow, posters WebP quality 80. On emulated weak 4G (1.6 Mb/s, 150 ms) full quality's
 * phone cut froze for 0.5–1.0 s before the film's pause and B's did not; on a 1920 px screen B and
 * the master were hard to tell apart at 1:1. A visitor downloads only the cut their screen gets, of
 * the film on screen. Adding a film = its four files in
 * `public/film/`, one record here and `npm run schema`, because a config may name it.
 *
 * A config names a film with `patterns.landing.film`; a config that names none keeps its light
 * loop and its export carries no film at all (`scripts/prune-film.mjs`). The content call never
 * sets the key — the films are the factory's, not a customer's.
 */
export interface HeroAsset {
  name: string;
  /** What the film shows — for whoever picks one, and for whoever adds the next. */
  scene: string;
  /**
   * Where the film rests until the visitor's first scroll, in seconds — `[wide, phone]`,
   * because the two cuts of a tower film are different takes. Read off the frames: the last
   * moment before the second half of the story starts.
   */
  hold: readonly [number, number];
  /** Lighter and busier than the factory's night footage: it wears the denser veil (`stage.css`). */
  bright?: true;
}

export const HERO_ASSETS = [
  { name: "tower-dusk", scene: "A van arrives at the tower at sunset and a door opens; the van leaves and a floor lights up", hold: [4.2, 4.2] },
  { name: "cafe-blue-hour", scene: "A waiter brings a cup to a terrace table of a corner café at blue hour after rain; he goes back in and the awning lights come on", hold: [3.3, 3.3], bright: true },
  { name: "thermal-pool", scene: "A swimmer crosses a steaming thermal pool at dawn and rests between two loungers; the sun rises and he swims away", hold: [3.5, 3.5], bright: true },
  { name: "workshop-dusk", scene: "A carpenter carries a finished chair from his bench to the open doors of his workshop at dusk; he goes back in and the wall lamps come on", hold: [4.4, 4.4], bright: true },
  { name: "ice-rink", scene: "A hockey player sets a puck on the dot of an empty rink; he shoots, skates off and the arena lights come up", hold: [2.3, 2.3], bright: true },
  { name: "riverside-office", scene: "A kayaker glides past a glass-and-timber office pavilion on a river at dusk; he paddles on and lanterns light the bank", hold: [3.1, 3.1], bright: true },
  { name: "depot-sunrise", scene: "A worker sends off a white van at a small logistics depot at sunrise; the van leaves and sunlight floods the yard", hold: [2.5, 2.5], bright: true },
  { name: "hillside-house", scene: "A woman sets a lantern beside the stone path of a hillside house at twilight; she goes in and the path lights come on", hold: [3.9, 3.9], bright: true },
  { name: "flower-shop", scene: "A florist sets a bucket of sunflowers outside her shop in morning light; she goes in and the shop lamps come on", hold: [3.9, 3.9], bright: true },
  { name: "vineyard-sunset", scene: "A winemaker sets a basket of grapes on the lane between the vines at sunset; he walks back and the winery lanterns come on", hold: [3.4, 3.4], bright: true },
  { name: "mountain-guesthouse", scene: "An innkeeper sets a lantern at the steps of a snowy chalet at blue hour; he goes in, the porch lights come on and snow falls", hold: [3.9, 3.9], bright: true },
  { name: "tower-night", scene: "A helicopter lowers to the roof of the tower at night, takes a crate and flies away", hold: [4.0, 4.0] },
  { name: "bakery-oven", scene: "A baker draws loaves from a wood oven", hold: [2.6, 2.6] },
  { name: "bakery-house", scene: "A bakery at night with its front open, every floor at work", hold: [2.4, 2.4] },
  { name: "rail-yard", scene: "A freight train leaves a rain-wet yard at night", hold: [2.2, 2.2] },
] as const satisfies readonly HeroAsset[];

export type HeroFilmName = (typeof HERO_ASSETS)[number]["name"];
/** Every asset is a film; the name a hero's picture goes by. */
export type HeroAssetName = HeroFilmName;

/** The films, in the database's order — what a config may name. */
export const HERO_FILMS = HERO_ASSETS.map((asset) => asset.name) as [HeroFilmName, ...HeroFilmName[]];

/** One film's record. Pure. */
export function heroAsset(name: HeroFilmName): HeroAsset {
  return HERO_ASSETS.find((asset) => asset.name === name)!;
}

/** The film a config names, or `null` when it names none (or something stale). Pure. */
export function heroFilm(film: string | undefined): HeroFilmName | null {
  return (HERO_FILMS as readonly string[]).includes(film ?? "") ? (film as HeroFilmName) : null;
}

/** The next film of the database, round and round — what "Change image" shows a visitor. Pure. */
export function nextHeroAsset(current: HeroFilmName): HeroFilmName {
  return HERO_ASSETS[(HERO_ASSETS.findIndex((asset) => asset.name === current) + 1) % HERO_ASSETS.length]!.name;
}

/** The second at which this film's first part ends on this screen. Pure. */
export function heroFilmHold(name: HeroFilmName, small: boolean): number {
  return heroAsset(name).hold[small ? 1 : 0];
}

export interface HeroPictureFiles {
  /** The film's first frame, wide — what is painted before the film, and instead of it under reduced motion. */
  poster: string;
  /** The same for a phone (`FILM_SMALL_QUERY`). */
  posterSmall: string;
}

export interface HeroFilmFiles extends HeroPictureFiles {
  /** The 16:9 film a wide screen plays. */
  src: string;
  /** The 9:16 cut a phone plays (`FILM_SMALL_QUERY`). */
  small: string;
}

/** A phone, by the page's own `sm` breakpoint — the same line the light loops draw. */
export const FILM_SMALL_QUERY = "(max-width: 639px)";

/** One film's files under this build's base path. */
export function heroFilmFiles(basePath: string, name: HeroFilmName): HeroFilmFiles {
  const base = `${basePath}/film/${name}`;
  return { src: `${base}.mp4`, small: `${base}-sm.mp4`, poster: `${base}.webp`, posterSmall: `${base}-sm.webp` };
}

/**
 * What one film's four files may weigh together — a guard against a file nobody meant to ship (an
 * unencoded master, a second copy), not a quality target: a business scene in variant B weighs
 * about 3.4 MB. Until 2026-12-01 1 MB (T-460), which rested on "every prototype ships the library"
 * — untrue since `scripts/prune-film.mjs` (2026-11-18).
 */
export const FILM_BUDGET_BYTES = 4_000_000;

/** What one poster may weigh: it is the picture a visitor sees before the film, and instead of it under reduced motion. */
export const POSTER_BUDGET_BYTES = 250_000;
