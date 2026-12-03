"use client";
/**
 * The hero's arranging on the golden demo (founder, 2026-12-03): whether the visitor is arranging
 * the sectors, the layout they arranged (null: the hero as it opens) and which sectors the page has.
 * A store outside React, as `try-pictures.ts` is, because "Save this web" reads the layout when it
 * saves (`toSave`) and a saved web's link puts one back (`show`, `customer-texts.tsx`). Shown, not
 * kept: a reload brings the hero back as it opens. The rules are `lib/hero-layout.ts`.
 */
import { useSyncExternalStore } from "react";
import { fitLayout, heroLayoutToSave, parseSavedHeroLayout, type HeroLayout, type HeroSector } from "./hero-layout";

export interface HeroArrangeState {
  arranging: boolean;
  /** The visitor's layout; null while the hero is as it opens. */
  custom: HeroLayout | null;
  /** The sectors the hero has (the picture comes with "My brand", the panel with a frame). */
  present: readonly HeroSector[];
}

const NONE: HeroArrangeState = { arranging: false, custom: null, present: [] };
let current: HeroArrangeState = NONE;
const listeners = new Set<() => void>();

function publish(next: HeroArrangeState): void {
  current = next;
  for (const listener of listeners) listener();
}

export const heroArrange = {
  get: (): HeroArrangeState => current,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  toggle(): void {
    publish({ ...current, arranging: !current.arranging });
  },
  stop(): void {
    if (current.arranging) publish({ ...current, arranging: false });
  },
  /** The visitor's layout; null puts the hero back as it opens. */
  set(layout: HeroLayout | null): void {
    publish({ ...current, custom: layout });
  },
  setPresent(present: readonly HeroSector[]): void {
    if (present.length === current.present.length && present.every((id, i) => current.present[i] === id)) return;
    publish({ ...current, present: [...present] });
  },
  /** A saved web's layout, put back; nothing when it is not sound. */
  show(saved: unknown): boolean {
    const layout = parseSavedHeroLayout(saved);
    if (layout) publish({ ...current, custom: layout });
    return layout !== null;
  },
  /** What "Save this web" keeps: nothing for the hero as it opens. */
  toSave(): HeroLayout | undefined {
    if (!current.custom || current.present.length === 0) return undefined;
    return heroLayoutToSave(fitLayout(current.custom, current.present), current.present);
  },
  /** For the tests: the hero as it opens. */
  reset(): void {
    publish(NONE);
  },
};

export function useHeroArrange(): HeroArrangeState {
  return useSyncExternalStore(heroArrange.subscribe, heroArrange.get, () => NONE);
}
