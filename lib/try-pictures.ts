"use client";
/**
 * The golden demo's pictures the visitor changed with "Change image" (T-460): the hero's film and
 * each feature card's picture. A store outside React — not each section's own state — because
 * "Save this web" reads them when it saves (founder, 2026-12-02: the saved web keeps its
 * pictures), and a saved web's link puts them back (`components/editorial/customer-texts.tsx`).
 *
 * `film: null` is the film the config opens on; a card that is not in `cards` wears what it
 * started with (`initialCardLoop`). Shown, not kept: a reload brings the demo back.
 */
import { useSyncExternalStore } from "react";
import type { CardLoopName } from "./editorial";
import type { HeroFilmName } from "./hero-film";

export interface TryPictures {
  film: HeroFilmName | null;
  cards: Readonly<Record<number, CardLoopName>>;
}

const NONE: TryPictures = { film: null, cards: {} };
let current: TryPictures = NONE;
const listeners = new Set<() => void>();

function publish(next: TryPictures): void {
  current = next;
  for (const listener of listeners) listener();
}

export const tryPictures = {
  get: (): TryPictures => current,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  setFilm(film: HeroFilmName): void {
    publish({ ...current, film });
  },
  setCards(cards: Readonly<Record<number, CardLoopName>>): void {
    publish({ ...current, cards });
  },
  /** A saved web's pictures, put back over whatever the page shows. */
  show(saved: Partial<TryPictures>): void {
    publish({ film: saved.film ?? current.film, cards: saved.cards ? { ...current.cards, ...saved.cards } : current.cards });
  },
  /** For the tests: the demo as it opens. */
  reset(): void {
    publish(NONE);
  },
};

/** The pictures the visitor changed; the server's render is the demo as it opens. */
export function useTryPictures(): TryPictures {
  return useSyncExternalStore(tryPictures.subscribe, tryPictures.get, () => NONE);
}
