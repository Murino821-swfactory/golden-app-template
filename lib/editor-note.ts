"use client";

/**
 * The line beside the visual editor's keys (`[data-try-hint]`, `visual-editor.tsx`): what the last
 * key did, or what the real function does on the visitor's own page. One store, because more than
 * the toolbar writes it — the gallery's file input and a photo dropped on the features section
 * (`features.tsx`) say how it went there, as the bar under the features heading did before
 * 2026-12-07. A translated sentence, or "" for none.
 */
let note = "";
const listeners = new Set<() => void>();

export const editorNote = {
  get: (): string => note,
  set(next: string) {
    if (next === note) return;
    note = next;
    for (const listener of listeners) listener();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
