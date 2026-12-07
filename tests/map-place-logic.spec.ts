import { test, expect } from "@playwright/test";
import { config } from "../lib/prototype-config";
import { savedLook } from "../lib/save-web";
import { mapPlace, mapPlaceFrom, movedPoints } from "../lib/map-place";

/**
 * The map's place (founder, 2026-12-07: "použi default lokalitu Bratislava – Staré Mesto, historické
 * centrum, povol užívateľovi zmeniť lokalitu"). The golden demo's map opens on Bratislava's Old Town;
 * the visitor moves it to their own place and the offers' pins move with it; "Save this web" keeps it
 * (factory-web `preview-want.ts` `wantedMap`, the same rule).
 */

// Bratislava's historic centre: from the castle hill to Hviezdoslavovo námestie and Michalská brána.
const OLD_TOWN = { south: 48.138, north: 48.152, west: 17.095, east: 17.116 };
const inOldTown = (p: { lat: number; lng: number }) =>
  p.lat >= OLD_TOWN.south && p.lat <= OLD_TOWN.north && p.lng >= OLD_TOWN.west && p.lng <= OLD_TOWN.east;

test.describe("the golden demo's map", () => {
  test.skip(config.patterns.landing?.tryIt !== true, "the golden demo's own config");

  test("opens on Bratislava's Old Town, close enough to read its streets", () => {
    const map = config.patterns.mapBase!;
    expect(inOldTown(map.center), JSON.stringify(map.center)).toBe(true);
    expect(map.zoom).toBeGreaterThanOrEqual(14);
  });

  test("every offer with a place stands in the Old Town, so the pins frame it", () => {
    const places = (config.patterns.listings?.items ?? []).flatMap((item) => (item.location ? [item.location] : []));
    expect(places.length).toBeGreaterThan(1);
    for (const place of places) expect(inOldTown(place), JSON.stringify(place)).toBe(true);
  });
});

test.describe("mapPlaceFrom", () => {
  test("a place on the map, rounded to a metre and a tenth of a zoom step", () => {
    expect(mapPlaceFrom({ lat: 48.716385, lng: 21.261075, zoom: 14.5 })).toEqual({ lat: 48.716385, lng: 21.261075, zoom: 14.5 });
    expect(mapPlaceFrom({ lat: 48.14361234567, lng: 17.10901234567, zoom: 15.04321 })).toEqual({ lat: 48.143612, lng: 17.109012, zoom: 15 });
  });

  test("anything else is no place", () => {
    for (const bad of [
      { lat: 86, lng: 17, zoom: 14 },
      { lat: 48, lng: 181, zoom: 14 },
      { lat: 48, lng: 17, zoom: 0.5 },
      { lat: 48, lng: 17, zoom: 23 },
      { lat: Number.NaN, lng: 17, zoom: 14 },
      { lat: "48", lng: 17, zoom: 14 },
      { lat: 48, lng: 17 },
      [48, 17, 14],
      "Bratislava",
      null,
    ]) {
      expect(mapPlaceFrom(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

test.describe("movedPoints", () => {
  const centre = { lat: 48.1436, lng: 17.109 };
  const pins = [
    { id: "a", lat: 48.1452, lng: 17.1102, label: "A" },
    { id: "b", lat: 48.149, lng: 17.099, label: "B" },
  ];

  test("each pin keeps its distance and direction from the centre", () => {
    const kosice = { lat: 48.7164, lng: 21.2611 };
    const moved = movedPoints(pins, centre, kosice);
    expect(moved.map((p) => [p.id, p.label])).toEqual([["a", "A"], ["b", "B"]]);
    for (const [before, after] of pins.map((p, i) => [p, moved[i]!] as const)) {
      expect(after.lat - kosice.lat).toBeCloseTo(before.lat - centre.lat, 9);
      // A degree of longitude is shorter further north: the metres east stay the same.
      const metresEast = (lng: number, lat: number, from: number) => (lng - from) * Math.cos((lat * Math.PI) / 180);
      expect(metresEast(after.lng, kosice.lat, kosice.lng)).toBeCloseTo(metresEast(before.lng, centre.lat, centre.lng), 9);
    }
  });

  test("the same place moves nothing", () => {
    expect(movedPoints(pins, centre, centre)).toEqual(pins);
  });

  test("a pin stays on the map: latitude held inside it, longitude wrapped round", () => {
    const [north] = movedPoints([{ id: "n", lat: 48.2, lng: 17.1, label: "N" }], { lat: 48.1, lng: 17.1 }, { lat: 84.99, lng: 179.99 });
    expect(north!.lat).toBeLessThanOrEqual(85);
    const [east] = movedPoints([{ id: "e", lat: 48.1, lng: 17.2, label: "E" }], { lat: 48.1, lng: 17.1 }, { lat: 48.1, lng: 179.99 });
    expect(east!.lng).toBeGreaterThanOrEqual(-180);
    expect(east!.lng).toBeLessThan(-179);
  });
});

test.describe("the store", () => {
  test.afterEach(() => mapPlace.reset());

  test("nothing to keep until the visitor picks a place; a saved one comes back", () => {
    expect(mapPlace.toSave()).toBeUndefined();
    mapPlace.set({ lat: 48.7164, lng: 21.2611, zoom: 14 });
    expect(mapPlace.toSave()).toEqual({ lat: 48.7164, lng: 21.2611, zoom: 14 });
    mapPlace.reset();
    expect(mapPlace.show({ lat: 49.2231, lng: 18.7394, zoom: 13 })).toBe(true);
    expect(mapPlace.get()).toEqual({ lat: 49.2231, lng: 18.7394, zoom: 13 });
    expect(mapPlace.show("Žilina")).toBe(false);
    expect(mapPlace.get()).toEqual({ lat: 49.2231, lng: 18.7394, zoom: 13 });
  });

  test("\"Save this web\" keeps the place in the look", () => {
    const place = { lat: 48.7164, lng: 21.2611, zoom: 14 };
    expect(savedLook({ appearance: "dark" }, null, undefined, undefined, undefined, place)).toEqual({ appearance: "dark", map: place });
    expect(savedLook({ appearance: "dark" }, null, undefined, undefined, undefined, undefined)).toEqual({ appearance: "dark" });
  });
});
