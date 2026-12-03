import { test, expect } from "@playwright/test";
import {
  HERO_COLUMNS,
  HERO_SECTORS,
  HIDABLE_SECTORS,
  defaultLayout,
  fitLayout,
  heroLayoutToSave,
  hideSector,
  moveSector,
  nudgeSector,
  parseSavedHeroLayout,
  readingOrder,
  rowCount,
  sameLayout,
  sectorAlign,
  showSector,
  snapTarget,
  heroRowTemplate,
  type HeroLayout,
  type HeroSector,
  type Place,
} from "../lib/hero-layout";

/**
 * The hero's sectors (founder, 2026-12-03: "rozdeľ mi hero sekciu na jednotlivé sektory, ktoré sú
 * samostatne ovládateľné, ťahom myšou ich vieš premiestňovať"; chosen the same night: a grid the
 * sectors snap to, each sector can be hidden and the layout reset, on a phone they stack in the
 * same order, and "Save this web" keeps the layout). Pure rules — no browser.
 */

const ALL: HeroSector[] = ["logo", "headline", "lead", "action", "frame"];
const WITH_PICTURE: HeroSector[] = [...ALL, "picture"];

const at = (layout: HeroLayout, id: HeroSector): Place => layout.places[id]!;

/** No two shown sectors share a cell, and every one stays inside the twelve columns. */
function expectSound(layout: HeroLayout, present: HeroSector[]) {
  const shown = present.filter((id) => !layout.hidden.includes(id));
  for (const id of shown) {
    const p = at(layout, id);
    expect(p.col, id).toBeGreaterThanOrEqual(1);
    expect(p.col + p.w - 1, id).toBeLessThanOrEqual(HERO_COLUMNS);
    expect(p.row, id).toBeGreaterThanOrEqual(1);
  }
  for (const a of shown)
    for (const b of shown) {
      if (a >= b) continue;
      const p = at(layout, a);
      const q = at(layout, b);
      const cols = p.col < q.col + q.w && q.col < p.col + p.w;
      const rows = p.row < q.row + q.h && q.row < p.row + p.h;
      expect(cols && rows, `${a} and ${b} overlap`).toBe(false);
    }
  // No empty row is left behind: every row up to the last is covered by a shown sector.
  const covered = new Set(shown.flatMap((id) => Array.from({ length: at(layout, id).h }, (_, i) => at(layout, id).row + i)));
  for (let row = 1; row <= rowCount(layout, present); row++) expect(covered.has(row), `row ${row} is empty`).toBe(true);
}

test.describe("the hero's sectors at rest", () => {
  test("six sectors, four of which may be hidden — the action and the control panel always stay", () => {
    expect([...HERO_SECTORS]).toEqual(["logo", "headline", "lead", "action", "picture", "frame"]);
    expect([...HIDABLE_SECTORS]).toEqual(["logo", "headline", "lead", "picture"]);
  });

  test("the default is the hero as it was: centred copy, one sector a row, the control panel last", () => {
    const layout = defaultLayout(ALL);
    expect(layout.hidden).toEqual([]);
    expect(readingOrder(layout, ALL)).toEqual(["logo", "headline", "lead", "action", "frame"]);
    expect(at(layout, "frame")).toEqual({ col: 1, row: 5, w: 12, h: 1 });
    for (const id of ["logo", "headline", "lead", "action"] as const) expect(sectorAlign(at(layout, id)), id).toBe("center");
    expectSound(layout, ALL);
  });

  test("with a picture the copy stands on the left and the picture beside it, as the object hero did", () => {
    const layout = defaultLayout(WITH_PICTURE);
    expect(at(layout, "picture")).toEqual({ col: 8, row: 1, w: 5, h: 4 });
    for (const id of ["logo", "headline", "lead", "action"] as const) expect(sectorAlign(at(layout, id)), id).toBe("start");
    expectSound(layout, WITH_PICTURE);
  });

  test("a sector touching one edge aligns to it; one touching both or neither is centred", () => {
    expect(sectorAlign({ col: 1, row: 1, w: 6, h: 1 })).toBe("start");
    expect(sectorAlign({ col: 7, row: 1, w: 6, h: 1 })).toBe("end");
    expect(sectorAlign({ col: 1, row: 1, w: 12, h: 1 })).toBe("center");
    expect(sectorAlign({ col: 3, row: 1, w: 8, h: 1 })).toBe("center");
  });
});

test.describe("dragging a sector", () => {
  test("dropped where there is room, it takes the room beside the others and nothing moves", () => {
    const start = defaultLayout(WITH_PICTURE);
    // The action dropped on the free row beside the picture? Its row is already the copy's —
    // drop the lead where the action is: cols 1–7 hold the action only up to col 4.
    const moved = moveSector(start, "lead", { col: 5, row: 4 }, WITH_PICTURE);
    expect(at(moved, "lead")).toMatchObject({ col: 5, w: 3 });
    expect(at(moved, "action")).toEqual(at(start, "action"));
    expect(at(moved, "picture").col).toBe(8);
    expectSound(moved, WITH_PICTURE);
  });

  test("dropped on a sector, it takes that place and pushes the rest down — so it goes before it", () => {
    const moved = moveSector(defaultLayout(ALL), "action", { col: 5, row: 2 }, ALL);
    expect(readingOrder(moved, ALL)).toEqual(["logo", "action", "headline", "lead", "frame"]);
    expectSound(moved, ALL);
  });

  test("dropped on the row after the next, it swaps places with the next one", () => {
    const moved = moveSector(defaultLayout(ALL), "logo", { col: 4, row: 3 }, ALL);
    expect(readingOrder(moved, ALL)).toEqual(["headline", "logo", "lead", "action", "frame"]);
    expectSound(moved, ALL);
  });

  test("its left edge stays where it was dropped; at the right edge it narrows, never below its least width", () => {
    const layout = defaultLayout(ALL);
    const narrowed = moveSector(layout, "headline", { col: 6, row: 6 }, ALL);
    expect(at(narrowed, "headline")).toMatchObject({ col: 6, w: 7 });
    expect(sectorAlign(at(narrowed, "headline"))).toBe("end");
    // Dropped at the last column the headline (at least four wide) slides back until it fits.
    const slid = moveSector(layout, "headline", { col: 12, row: 6 }, ALL);
    expect(at(slid, "headline")).toMatchObject({ col: 9, w: 4 });
    expectSound(slid, ALL);
  });

  test("two sectors side by side: a narrowed headline at the right, the action dropped into the room on its left", () => {
    let layout = moveSector(defaultLayout(ALL), "headline", { col: 6, row: 1 }, ALL);
    expect(at(layout, "headline")).toMatchObject({ col: 6, w: 7 });
    const row = at(layout, "headline").row;
    layout = moveSector(layout, "action", { col: 1, row }, ALL);
    expect(at(layout, "action")).toMatchObject({ col: 1, row, w: 4 });
    expect(at(layout, "headline")).toMatchObject({ col: 6, row });
    expectSound(layout, ALL);
  });

  test("the picture keeps its height of four rows wherever it goes, and the copy can stand beside it", () => {
    let layout = defaultLayout(WITH_PICTURE);
    layout = moveSector(layout, "picture", { col: 1, row: 1 }, WITH_PICTURE);
    expect(at(layout, "picture")).toMatchObject({ col: 1, h: 4 });
    expectSound(layout, WITH_PICTURE);
  });

  test("a sector in the way steps aside in its own rows when its whole width fits there — the picture and the copy swap sides", () => {
    const start = defaultLayout(WITH_PICTURE);
    const swapped = moveSector(start, "picture", { col: 1, row: 1 }, WITH_PICTURE);
    expect(at(swapped, "picture")).toEqual({ col: 1, row: 1, w: 5, h: 4 });
    for (const id of ["logo", "headline", "lead", "action"] as const) {
      expect(at(swapped, id).col, id).toBe(6);
      expect(at(swapped, id).row, id).toBe(at(start, id).row);
      expect(at(swapped, id).w, id).toBe(at(start, id).w);
    }
    // The panel is too wide to step aside: it goes below.
    expect(at(swapped, "frame")).toEqual({ col: 1, row: 5, w: 12, h: 1 });
    expectSound(swapped, WITH_PICTURE);
  });

  test("the control panel may move up; it stays at least half the width", () => {
    const layout = moveSector(defaultLayout(ALL), "frame", { col: 7, row: 1 }, ALL);
    expect(at(layout, "frame")).toMatchObject({ col: 7, row: 1, w: 6 });
    expectSound(layout, ALL);
  });

  test("a drop at the same place changes nothing; an unknown or hidden sector does not move", () => {
    const layout = defaultLayout(ALL);
    expect(sameLayout(moveSector(layout, "lead", { col: 3, row: 3 }, ALL), layout, ALL)).toBe(true);
    const hidden = hideSector(layout, "lead", ALL);
    expect(moveSector(hidden, "lead", { col: 1, row: 1 }, ALL)).toEqual(hidden);
    expect(moveSector(layout, "picture", { col: 1, row: 1 }, ALL)).toEqual(layout);
  });

  test("whatever the drops, the sectors never overlap and no empty row is left", () => {
    let layout = defaultLayout(WITH_PICTURE);
    const targets: [HeroSector, number, number][] = [
      ["frame", 1, 1], ["headline", 9, 2], ["picture", 4, 3], ["action", 12, 1], ["logo", 1, 7],
      ["lead", 6, 1], ["frame", 3, 9], ["picture", 8, 1], ["headline", 1, 1], ["action", 5, 4],
    ];
    for (const [id, col, row] of targets) {
      layout = moveSector(layout, id, { col, row }, WITH_PICTURE);
      expectSound(layout, WITH_PICTURE);
    }
  });
});

test.describe("the keyboard moves a sector too", () => {
  test("left and right step a column; up and down step past the neighbouring row", () => {
    const layout = defaultLayout(ALL);
    expect(at(nudgeSector(layout, "lead", "left", ALL), "lead").col).toBe(2);
    expect(at(nudgeSector(layout, "lead", "right", ALL), "lead").col).toBe(4);
    expect(readingOrder(nudgeSector(layout, "lead", "up", ALL), ALL)).toEqual(["logo", "lead", "headline", "action", "frame"]);
    expect(readingOrder(nudgeSector(layout, "lead", "down", ALL), ALL)).toEqual(["logo", "headline", "action", "lead", "frame"]);
    // At an edge nothing happens.
    expect(nudgeSector(layout, "logo", "up", ALL)).toEqual(layout);
    expect(nudgeSector(layout, "frame", "down", ALL)).toEqual(layout);
  });
});

test.describe("hiding and showing", () => {
  test("a hidden sector gives its row up; shown again it comes back where it stood", () => {
    const layout = defaultLayout(ALL);
    const hidden = hideSector(layout, "lead", ALL);
    expect(hidden.hidden).toEqual(["lead"]);
    expect(readingOrder(hidden, ALL)).toEqual(["logo", "headline", "action", "frame"]);
    expect(rowCount(hidden, ALL)).toBe(4);
    expectSound(hidden, ALL);
    const back = showSector(hidden, "lead", ALL);
    expect(back.hidden).toEqual([]);
    expect(readingOrder(back, ALL)).toEqual(["logo", "headline", "lead", "action", "frame"]);
    expectSound(back, ALL);
  });

  test("the action and the control panel cannot be hidden", () => {
    const layout = defaultLayout(ALL);
    expect(hideSector(layout, "action", ALL)).toEqual(layout);
    expect(hideSector(layout, "frame", ALL)).toEqual(layout);
  });
});

test.describe("when the page's sectors change", () => {
  test("a picture put in after the layout was arranged finds room without covering a sector", () => {
    const arranged = moveSector(defaultLayout(ALL), "action", { col: 5, row: 2 }, ALL);
    const fitted = fitLayout(arranged, WITH_PICTURE);
    expect(at(fitted, "picture")).toBeDefined();
    expectSound(fitted, WITH_PICTURE);
    // The arranged order of the copy is kept.
    expect(readingOrder(fitted, WITH_PICTURE).filter((id) => id !== "picture")).toEqual(["logo", "action", "headline", "lead", "frame"]);
  });

  test("a sector the page does not have is left out and its rows close up", () => {
    const fitted = fitLayout(defaultLayout(WITH_PICTURE), ALL);
    expect(readingOrder(fitted, ALL)).toEqual(["logo", "headline", "lead", "action", "frame"]);
    expectSound(fitted, ALL);
  });
});

test.describe("the rows of the grid", () => {
  test("the control panel's row stands at the fold: an empty flexible row goes before it", () => {
    const layout = defaultLayout(ALL);
    const rows = heroRowTemplate(layout, ALL);
    expect(rows.template).toBe("auto auto auto auto minmax(0, 1fr) auto");
    expect(rows.cssRow(4)).toBe(4);
    expect(rows.cssRow(5)).toBe(6);
    expect(rows.spacer).toBe(5);
  });

  test("with the control panel on top there is no spacer", () => {
    const layout = moveSector(defaultLayout(ALL), "frame", { col: 1, row: 1 }, ALL);
    const rows = heroRowTemplate(layout, ALL);
    expect(rows.spacer).toBeNull();
    expect(rows.template).toBe("auto auto auto auto auto");
  });
});

test.describe("snapping a dropped sector to the grid", () => {
  // Twelve columns of 70px with 24px between; rows at 0, 60, 200 (the last 300 high).
  const geometry = {
    columns: Array.from({ length: 12 }, (_, i) => ({ left: 100 + i * 94, width: 70 })),
    rows: [
      { top: 50, height: 40 },
      { top: 114, height: 120 },
      { top: 258, height: 300 },
    ],
  };

  test("the nearest column to the sector's left edge, the nearest row to its top", () => {
    expect(snapTarget({ x: 100, y: 50 }, geometry)).toEqual({ col: 1, row: 1 });
    expect(snapTarget({ x: 330, y: 120 }, geometry)).toEqual({ col: 3, row: 2 });
    expect(snapTarget({ x: 2000, y: 250 }, geometry)).toEqual({ col: 12, row: 3 });
    expect(snapTarget({ x: -400, y: -400 }, geometry)).toEqual({ col: 1, row: 1 });
  });

  test("below the last row is a new row", () => {
    expect(snapTarget({ x: 100, y: 560 }, geometry)).toEqual({ col: 1, row: 4 });
  });
});

test.describe("what Save this web keeps", () => {
  test("the default layout is not sent; an arranged one is, with only the page's own sectors", () => {
    expect(heroLayoutToSave(defaultLayout(ALL), ALL)).toBeUndefined();
    const arranged = hideSector(moveSector(defaultLayout(ALL), "action", { col: 5, row: 2 }, ALL), "logo", ALL);
    const saved = heroLayoutToSave(arranged, ALL)!;
    expect(Object.keys(saved.places).sort()).toEqual(["action", "frame", "headline", "lead", "logo"]);
    expect(saved.hidden).toEqual(["logo"]);
    // What is sent comes back as the same layout.
    expect(sameLayout(parseSavedHeroLayout(JSON.parse(JSON.stringify(saved)))!, arranged, ALL)).toBe(true);
  });

  test("a saved layout is read only as far as it is sound", () => {
    expect(parseSavedHeroLayout(null)).toBeNull();
    expect(parseSavedHeroLayout({ places: {} , hidden: [] })).toBeNull();
    expect(parseSavedHeroLayout({ places: { headline: { col: 0, row: 1, w: 4, h: 1 } }, hidden: [] })).toBeNull();
    expect(parseSavedHeroLayout({ places: { headline: { col: 10, row: 1, w: 4, h: 1 } }, hidden: [] })).toBeNull();
    expect(parseSavedHeroLayout({ places: { headline: { col: 1, row: 1, w: 4.5, h: 1 } }, hidden: [] })).toBeNull();
    expect(parseSavedHeroLayout({ places: { headline: { col: 1, row: 99, w: 4, h: 1 } }, hidden: [] })).toBeNull();
    expect(parseSavedHeroLayout({ places: { headline: { col: 1, row: 1, w: 4, h: 1 } }, hidden: ["frame"] })).toBeNull();
    // Unknown sectors are ignored; a sound one is kept.
    expect(parseSavedHeroLayout({ places: { headline: { col: 1, row: 1, w: 4, h: 1 }, banner: { col: 1, row: 2, w: 1, h: 1 } }, hidden: ["lead"] })).toEqual({
      places: { headline: { col: 1, row: 1, w: 4, h: 1 } },
      hidden: ["lead"],
    });
  });
});
