/**
 * The hero's sectors (founder, 2026-12-03: "rozdeľ mi hero sekciu na jednotlivé sektory, ktoré sú
 * samostatne ovládateľné, ťahom myšou ich vieš premiestňovať"; chosen the same night: a grid the
 * sectors snap to, each sector can be hidden and the layout put back, on a phone they stack in the
 * same order, and "Save this web" keeps the layout). Golden demo only (`tryIt`).
 *
 * Pure rules, no DOM: the page (`components/editorial/hero-arrange.tsx`) measures the grid and
 * hands the numbers in. The hero is a grid of twelve columns; every sector stands in one rectangle
 * of it — `col` and `w` in columns, `row` and `h` in rows, all counted from 1. Rows are as high as
 * what stands in them, so a sector is one row high except the picture, which is four (it stands
 * beside the copy).
 *
 * - **A drop** (`moveSector`) keeps the sector's left edge where it was dropped. Where there is room
 *   beside the others it takes that room, up to its own width and never below its least width;
 *   where there is not, it takes its own width there, and whatever it covers steps aside in its
 *   own rows when its whole width fits there (the picture and the copy swap sides) or is pushed
 *   down — so a sector dropped on another goes before it. Rows left empty close up.
 * - **Hidden** sectors give their room up and keep their place, so showing one puts it back there.
 *   The action ("Save this web", the funnel's way on) and the control panel (it carries the page's
 *   keys, the way back included) cannot be hidden.
 * - **The control panel's row stands at the fold**: an empty flexible row goes before it
 *   (`heroRowTemplate`), so the copy keeps the top of the first screen and the panel its foot, as
 *   the hero stood before it had sectors.
 */

export const HERO_SECTORS = ["logo", "headline", "lead", "action", "picture", "frame"] as const;
export type HeroSector = (typeof HERO_SECTORS)[number];

export const HERO_COLUMNS = 12;
export const HERO_MAX_ROWS = 12;
export const HIDABLE_SECTORS: readonly HeroSector[] = ["logo", "headline", "lead", "picture"];

/** A sector's rectangle of the grid, counted from 1. */
export interface Place {
  col: number;
  row: number;
  w: number;
  h: number;
}

export interface HeroLayout {
  places: Partial<Record<HeroSector, Place>>;
  hidden: readonly HeroSector[];
}

/** Each sector's own width, its height and the least width it may be narrowed to. */
export const SECTOR_SIZE: Readonly<Record<HeroSector, { w: number; h: number; min: number }>> = {
  logo: { w: 6, h: 1, min: 2 },
  headline: { w: 10, h: 1, min: 4 },
  lead: { w: 8, h: 1, min: 3 },
  action: { w: 4, h: 1, min: 2 },
  picture: { w: 5, h: 4, min: 3 },
  frame: { w: 12, h: 1, min: 6 },
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const overlaps = (p: Place, q: Place) => p.col < q.col + q.w && q.col < p.col + p.w && p.row < q.row + q.h && q.row < p.row + p.h;

/** The sectors the page has, are placed and are not hidden — in reading order. */
export function readingOrder(layout: HeroLayout, present: readonly HeroSector[]): HeroSector[] {
  return HERO_SECTORS.filter((id) => present.includes(id) && layout.places[id] && !layout.hidden.includes(id)).sort((a, b) => {
    const p = layout.places[a]!;
    const q = layout.places[b]!;
    return p.row - q.row || p.col - q.col;
  });
}

/** How many rows the shown sectors take. */
export function rowCount(layout: HeroLayout, present: readonly HeroSector[]): number {
  return readingOrder(layout, present).reduce((rows, id) => Math.max(rows, layout.places[id]!.row + layout.places[id]!.h - 1), 0);
}

/** The hero as it stood before it had sectors: centred copy one sector a row, or the copy on the
 * left with the picture beside it; the control panel last, the whole width. */
export function defaultLayout(present: readonly HeroSector[]): HeroLayout {
  const has = (id: HeroSector) => present.includes(id);
  const beside = has("picture");
  const copy: [HeroSector, Place][] = beside
    ? [
        ["logo", { col: 1, row: 1, w: 7, h: 1 }],
        ["headline", { col: 1, row: 2, w: 7, h: 1 }],
        ["lead", { col: 1, row: 3, w: 7, h: 1 }],
        ["action", { col: 1, row: 4, w: 4, h: 1 }],
      ]
    : [
        ["logo", { col: 4, row: 1, w: 6, h: 1 }],
        ["headline", { col: 2, row: 2, w: 10, h: 1 }],
        ["lead", { col: 3, row: 3, w: 8, h: 1 }],
        ["action", { col: 5, row: 4, w: 4, h: 1 }],
      ];
  const places: Partial<Record<HeroSector, Place>> = {};
  for (const [id, place] of copy) if (has(id)) places[id] = place;
  if (beside) places.picture = { col: 8, row: 1, w: 5, h: 4 };
  if (has("frame")) places.frame = { col: 1, row: 5, w: 12, h: 1 };
  return closeUp({ places, hidden: [] }, present);
}

/** Rows no shown sector covers close up; a hidden sector's row follows the row after it. */
function closeUp(layout: HeroLayout, present: readonly HeroSector[]): HeroLayout {
  const shown = readingOrder(layout, present);
  const covered = new Set<number>();
  for (const id of shown) {
    const p = layout.places[id]!;
    for (let r = p.row; r < p.row + p.h; r++) covered.add(r);
  }
  const kept = [...covered].sort((a, b) => a - b);
  const to = (row: number) => kept.filter((r) => r < row).length + 1;
  const places: Partial<Record<HeroSector, Place>> = {};
  for (const id of HERO_SECTORS) {
    const p = layout.places[id];
    if (p) places[id] = { ...p, row: to(p.row) };
  }
  return { places, hidden: layout.hidden };
}

/**
 * A sector in the way steps aside within its own rows — to the free columns nearest where it stood,
 * only when its whole width fits there (a narrowed headline is not what anybody dropped).
 */
function stepAside(p: Place, done: readonly Place[]): Place | null {
  const free = Array.from({ length: HERO_COLUMNS + 1 }, (_, c) => c >= 1);
  for (const q of done) if (q.row < p.row + p.h && p.row < q.row + q.h) for (let c = q.col; c < q.col + q.w; c++) free[c] = false;
  let best: Place | null = null;
  for (let a = 1; a <= HERO_COLUMNS; a++) {
    if (!free[a] || free[a - 1]) continue;
    let b = a;
    while (b < HERO_COLUMNS && free[b + 1]) b++;
    if (b - a + 1 < p.w) continue;
    const col = clamp(p.col, a, b - p.w + 1);
    if (!best || Math.abs(col - p.col) < Math.abs(best.col - p.col)) best = { ...p, col };
  }
  return best;
}

/**
 * The others, in reading order, make way for the fixed sectors and for each one already settled:
 * a sector in the way steps aside in its own rows when its whole width fits there, else it is
 * pushed down below whatever it would cover. Nothing ever moves up, so it ends.
 */
function settle(layout: HeroLayout, present: readonly HeroSector[], fixed: readonly HeroSector[]): HeroLayout {
  const places = { ...layout.places };
  const done: Place[] = fixed.map((id) => places[id]!);
  for (const id of readingOrder(layout, present)) {
    if (fixed.includes(id)) continue;
    let p = { ...places[id]! };
    if (done.some((q) => overlaps(p, q))) p = stepAside(p, done) ?? p;
    for (let hit = done.filter((q) => overlaps(p, q)); hit.length; hit = done.filter((q) => overlaps(p, q))) {
      p = { ...p, row: Math.max(...hit.map((q) => q.row + q.h)) };
    }
    places[id] = p;
    done.push(p);
  }
  return { places, hidden: layout.hidden };
}

/** Columns that stand free across `rows` rows from `row`, the sector `except` left out. */
function freeColumns(layout: HeroLayout, present: readonly HeroSector[], except: HeroSector | null, row: number, rows: number): boolean[] {
  const free = Array.from({ length: HERO_COLUMNS + 1 }, (_, c) => c >= 1);
  for (const id of readingOrder(layout, present)) {
    if (id === except) continue;
    const p = layout.places[id]!;
    if (p.row < row + rows && row < p.row + p.h) for (let c = p.col; c < p.col + p.w; c++) free[c] = false;
  }
  return free;
}

/** Where a sector dropped at `target` stands: in the room there, or — with no room — over the
 * others at its own width (`push`). */
function placeAt(layout: HeroLayout, present: readonly HeroSector[], id: HeroSector, target: { col: number; row: number }, h: number): { place: Place; push: boolean } {
  const size = SECTOR_SIZE[id];
  const col = clamp(target.col, 1, HERO_COLUMNS);
  const row = Math.max(1, target.row);
  const free = freeColumns(layout, present, id, row, h);
  if (free[col]) {
    let a = col;
    let b = col;
    while (a > 1 && free[a - 1]) a--;
    while (b < HERO_COLUMNS && free[b + 1]) b++;
    const room = b - col + 1;
    if (room >= size.min) return { place: { col, row, w: Math.min(size.w, room), h }, push: false };
    if (b - a + 1 >= size.min) return { place: { col: b - size.min + 1, row, w: size.min, h }, push: false };
  }
  const w = Math.max(size.min, Math.min(size.w, HERO_COLUMNS - col + 1));
  return { place: { col: Math.min(col, HERO_COLUMNS - w + 1), row, w, h }, push: true };
}

/** A shown sector dropped at `target` (its left edge's column, its top's row). */
export function moveSector(layout: HeroLayout, id: HeroSector, target: { col: number; row: number }, present: readonly HeroSector[]): HeroLayout {
  const current = layout.places[id];
  if (!current || !present.includes(id) || layout.hidden.includes(id)) return layout;
  const rows = rowCount(layout, present);
  const { place } = placeAt(layout, present, id, { col: target.col, row: Math.min(target.row, rows + 1) }, current.h);
  const moved: HeroLayout = { places: { ...layout.places, [id]: place }, hidden: layout.hidden };
  return closeUp(settle(moved, present, [id]), present);
}

/** The keyboard: a column left or right; up goes before the row above, down after the row below. */
export function nudgeSector(layout: HeroLayout, id: HeroSector, direction: "left" | "right" | "up" | "down", present: readonly HeroSector[]): HeroLayout {
  const p = layout.places[id];
  if (!p || !present.includes(id) || layout.hidden.includes(id)) return layout;
  if (direction === "left") return p.col > 1 ? moveSector(layout, id, { col: p.col - 1, row: p.row }, present) : layout;
  if (direction === "right") return p.col + p.w - 1 < HERO_COLUMNS ? moveSector(layout, id, { col: p.col + 1, row: p.row }, present) : layout;
  if (direction === "up") return p.row > 1 ? moveSector(layout, id, { col: p.col, row: p.row - 1 }, present) : layout;
  // Alone in its rows, the sector has to land past the next row: landing on it would only push
  // the next row's sectors down into the rows it leaves, and the rows would close up as they were.
  const alone = readingOrder(layout, present).every((other) => {
    if (other === id) return true;
    const q = layout.places[other]!;
    return !(q.row < p.row + p.h && p.row < q.row + q.h);
  });
  const row = p.row + p.h + (alone ? 1 : 0);
  return row <= rowCount(layout, present) + 1 ? moveSector(layout, id, { col: p.col, row }, present) : layout;
}

export function hideSector(layout: HeroLayout, id: HeroSector, present: readonly HeroSector[]): HeroLayout {
  if (!HIDABLE_SECTORS.includes(id) || layout.hidden.includes(id) || !layout.places[id]) return layout;
  return closeUp({ places: layout.places, hidden: [...layout.hidden, id] }, present);
}

/** Back where it stood: whatever stands there now is pushed down. */
export function showSector(layout: HeroLayout, id: HeroSector, present: readonly HeroSector[]): HeroLayout {
  if (!layout.hidden.includes(id)) return layout;
  const shown: HeroLayout = { places: layout.places, hidden: layout.hidden.filter((h) => h !== id) };
  return closeUp(settle(shown, present, [id]), present);
}

/**
 * The layout for the sectors the page has now (a picture put in or taken away, a saved layout
 * brought back): overlaps settle, a sector without a place finds the first room of its own size
 * above the control panel — else it goes in just above the panel — and empty rows close up.
 */
export function fitLayout(layout: HeroLayout, present: readonly HeroSector[]): HeroLayout {
  let next = settle({ places: { ...layout.places }, hidden: layout.hidden.filter((id) => present.includes(id)) }, present, []);
  for (const id of present) {
    if (next.places[id]) continue;
    const size = SECTOR_SIZE[id];
    const frame = next.places.frame && present.includes("frame") && !next.hidden.includes("frame") ? next.places.frame.row : rowCount(next, present) + 1;
    let spot: Place | null = null;
    for (let row = 1; row + size.h <= frame && !spot; row++) {
      const free = freeColumns(next, present, null, row, size.h);
      for (let col = 1; col + size.w - 1 <= HERO_COLUMNS && !spot; col++) {
        if (free.slice(col, col + size.w).every(Boolean)) spot = { col, row, w: size.w, h: size.h };
      }
    }
    const place = spot ?? { col: Math.floor((HERO_COLUMNS - size.w) / 2) + 1, row: frame, w: size.w, h: size.h };
    next = settle({ places: { ...next.places, [id]: place }, hidden: next.hidden }, present, [id]);
  }
  return closeUp(next, present);
}

/** The same sectors in the same places, the same ones hidden — of the sectors the page has. */
export function sameLayout(a: HeroLayout, b: HeroLayout, present: readonly HeroSector[]): boolean {
  return present.every((id) => {
    const p = a.places[id];
    const q = b.places[id];
    const placed = (!p && !q) || (!!p && !!q && p.col === q.col && p.row === q.row && p.w === q.w && p.h === q.h);
    return placed && a.hidden.includes(id) === b.hidden.includes(id);
  });
}

/** Words follow the edge their sector touches: the left edge alone → start, the right alone → end. */
export function sectorAlign(place: Place): "start" | "center" | "end" {
  const left = place.col === 1;
  const right = place.col + place.w - 1 === HERO_COLUMNS;
  if (left && !right) return "start";
  if (right && !left) return "end";
  return "center";
}

/**
 * The grid's rows: one `auto` row per row of the layout, and an empty flexible row before the
 * control panel's (not when it stands on top), which takes whatever height the first screen has
 * left — the copy at the top, the panel at the fold. `cssRow` and `cssSpan` turn a layout's rows
 * into the grid's.
 */
export function heroRowTemplate(layout: HeroLayout, present: readonly HeroSector[]) {
  const rows = Math.max(1, rowCount(layout, present));
  const frame = present.includes("frame") && !layout.hidden.includes("frame") ? layout.places.frame : undefined;
  const spacer = frame && frame.row > 1 ? frame.row : null;
  const tracks = Array.from({ length: rows }, () => "auto");
  if (spacer !== null) tracks.splice(spacer - 1, 0, "minmax(0, 1fr)");
  const cssRow = (row: number) => (spacer !== null && row >= spacer ? row + 1 : row);
  const cssSpan = (place: Place) => cssRow(place.row + place.h - 1) - cssRow(place.row) + 1;
  return { template: tracks.join(" "), spacer, cssRow, cssSpan };
}

/** What the page measured: each column's left edge and width, each row's top and height (the
 * layout's rows, the spacer left out), in the window's pixels. */
export interface GridGeometry {
  columns: readonly { left: number; width: number }[];
  rows: readonly { top: number; height: number }[];
}

/** A dragged sector's top left corner → the grid cell it snaps to: the nearest column's left edge,
 * the nearest row's top; below the last row is a new row. */
export function snapTarget(point: { x: number; y: number }, geometry: GridGeometry): { col: number; row: number } {
  const nearest = (values: number[], value: number) =>
    values.reduce((best, v, i) => (Math.abs(v - value) < Math.abs(values[best]! - value) ? i : best), 0);
  const col = geometry.columns.length ? nearest(geometry.columns.map((c) => c.left), point.x) + 1 : 1;
  const last = geometry.rows[geometry.rows.length - 1];
  const tops = [...geometry.rows.map((r) => r.top), ...(last ? [last.top + last.height] : [])];
  const row = tops.length ? nearest(tops, point.y) + 1 : 1;
  return { col: clamp(col, 1, HERO_COLUMNS), row };
}

/** What "Save this web" sends: nothing for the hero as it opens; else the places of the page's
 * sectors and which of them are hidden. */
export function heroLayoutToSave(layout: HeroLayout, present: readonly HeroSector[]): HeroLayout | undefined {
  if (sameLayout(layout, defaultLayout(present), present)) return undefined;
  const places: Partial<Record<HeroSector, Place>> = {};
  for (const id of HERO_SECTORS) {
    const p = layout.places[id];
    if (p && present.includes(id)) places[id] = { col: p.col, row: p.row, w: p.w, h: p.h };
  }
  return { places, hidden: layout.hidden.filter((id) => present.includes(id)) };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const whole = (value: unknown, low: number, high: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= low && value <= high;

/**
 * A saved layout as it comes back (factory-web keeps it with the saved web's look), or null when
 * any of it is not sound: each rectangle inside the twelve columns and the rows, whole numbers, the
 * picture up to four rows high and every other sector one; only the four hidable sectors hidden.
 * Unknown sectors are left out. Overlaps are settled by `fitLayout` when it is put on the page.
 */
export function parseSavedHeroLayout(value: unknown): HeroLayout | null {
  if (!isRecord(value) || !isRecord(value.places) || !Array.isArray(value.hidden)) return null;
  const places: Partial<Record<HeroSector, Place>> = {};
  for (const id of HERO_SECTORS) {
    if (!Object.hasOwn(value.places, id)) continue;
    const p = value.places[id];
    if (!isRecord(p)) return null;
    const { col, row, w, h } = p;
    if (!whole(col, 1, HERO_COLUMNS) || !whole(w, 1, HERO_COLUMNS) || !whole(row, 1, HERO_MAX_ROWS)) return null;
    if (!whole(h, 1, id === "picture" ? SECTOR_SIZE.picture.h : 1) || col + w - 1 > HERO_COLUMNS) return null;
    places[id] = { col, row, w, h };
  }
  if (Object.keys(places).length === 0) return null;
  const hidden: HeroSector[] = [];
  for (const id of value.hidden) {
    if (typeof id !== "string" || !(HIDABLE_SECTORS as readonly string[]).includes(id) || hidden.includes(id as HeroSector)) return null;
    hidden.push(id as HeroSector);
  }
  return { places, hidden };
}
