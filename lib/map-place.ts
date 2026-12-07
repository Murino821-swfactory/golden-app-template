"use client";
/**
 * The map's place on the golden demo (founder, 2026-12-07: "použi default lokalitu Bratislava – Staré
 * Mesto, historické centrum, povol užívateľovi zmeniť lokalitu"). The demo's map opens where its
 * config says — Bratislava's Old Town — and the visitor moves it to their own place ("Change
 * location" on the map, `components/patterns/map-base`); the offers' pins move with it, each keeping
 * its distance and direction from the centre. A store outside React, as `hero-arrange.ts` is, because
 * "Save this web" reads the place when it saves (`toSave`) and a saved web's link puts one back
 * (`show`, `customer-texts.tsx`). factory-web keeps it by the same rule (`preview-want.ts`
 * `wantedMap`). Shown, not kept: a reload opens the map where the config says.
 */
import { useSyncExternalStore } from "react";
import type { MapPoint } from "./listings";

export interface MapPlace {
  lat: number;
  lng: number;
  zoom: number;
}

/** Web Mercator stops short of the poles; MapLibre's zooms. */
const MAX_LAT = 85;
const MIN_ZOOM = 1;
const MAX_ZOOM = 22;

const within = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const rounded = (value: number, places: number) => Math.round(value * 10 ** places) / 10 ** places;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Pure: a place on the map, rounded to a metre and a tenth of a zoom step, or null. */
export function mapPlaceFrom(value: unknown): MapPlace | null {
  if (!isRecord(value)) return null;
  const { lat, lng, zoom } = value;
  if (!within(lat, -MAX_LAT, MAX_LAT) || !within(lng, -180, 180) || !within(zoom, MIN_ZOOM, MAX_ZOOM)) return null;
  return { lat: rounded(lat, 6), lng: rounded(lng, 6), zoom: rounded(zoom, 1) };
}

const cos = (lat: number) => Math.cos((lat * Math.PI) / 180);
const wrap = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;

/**
 * Pure: the pins moved from one centre to another — each keeps its metres north and east of the
 * centre (a degree of longitude is shorter further north), held inside the map.
 */
export function movedPoints(points: readonly MapPoint[], from: { lat: number; lng: number }, to: { lat: number; lng: number }): MapPoint[] {
  if (from.lat === to.lat && from.lng === to.lng) return [...points];
  return points.map((point) => ({
    ...point,
    lat: Math.max(-MAX_LAT, Math.min(MAX_LAT, to.lat + (point.lat - from.lat))),
    lng: wrap(to.lng + ((point.lng - from.lng) * cos(from.lat)) / cos(to.lat)),
  }));
}

let current: MapPlace | null = null;
const listeners = new Set<() => void>();

function publish(next: MapPlace | null): void {
  current = next;
  for (const listener of listeners) listener();
}

export const mapPlace = {
  get: (): MapPlace | null => current,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  /** The place the visitor picked. */
  set(place: MapPlace): void {
    const sound = mapPlaceFrom(place);
    if (sound) publish(sound);
  },
  /** A saved web's place, put back; nothing when it is not one. */
  show(saved: unknown): boolean {
    const place = mapPlaceFrom(saved);
    if (place) publish(place);
    return place !== null;
  },
  /** What "Save this web" keeps: nothing while the map is where the config put it. */
  toSave: (): MapPlace | undefined => current ?? undefined,
  /** For the tests: the map where the config puts it. */
  reset(): void {
    publish(null);
  },
};

export function useMapPlace(): MapPlace | null {
  return useSyncExternalStore(mapPlace.subscribe, mapPlace.get, () => null);
}
