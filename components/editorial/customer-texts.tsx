"use client";

import { useEffect } from "react";
import { showLook } from "@tokenwise/shared-ui";
import { showSavedBrand } from "@/lib/brand-try";
import { galleryStore } from "@/lib/gallery";
import { lookToShow, savedBrandToShow, savedPicturesToShow } from "@/lib/save-web";
import { tryPictures } from "@/lib/try-pictures";
import { heroArrange } from "@/lib/hero-arrange";
import { visualEdits } from "@/lib/visual-edits";
import { mapPlace } from "@/lib/map-place";
import {
  CUSTOMER_TEXTS_TIMEOUT_MS,
  customerTexts,
  previewApiUrl,
  previewTokenFrom,
} from "@/lib/customer-texts";

/**
 * Opens a preview link on the golden demo (founder, 2026-11-27): asks the site's API for the
 * words the model wrote for a customer and shows them in the demo's own structure.
 *
 * `html[data-customer-texts]` says where it is: `loading` (set before the first paint by the
 * shell's bootstrap, so the demo's own words never flash first — `app/globals.css` keeps the
 * page unseen), `ready`, or `failed` — a failed request, a timeout or words that may not be
 * shown leave the demo as it is. Mounted by the shell for a `tryIt` build only; renders nothing.
 * A saved web's answer also carries its look and the gallery's photos (2026-12-03), put back here.
 */
export function CustomerTexts() {
  useEffect(() => {
    const token = previewTokenFrom(window.location.search);
    if (!token) return;
    const root = document.documentElement;
    root.setAttribute("data-customer-texts", "loading");
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), CUSTOMER_TEXTS_TIMEOUT_MS);
    const settle = (state: "ready" | "failed") => {
      if (active) root.setAttribute("data-customer-texts", state);
    };

    fetch(previewApiUrl(token), {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((words: unknown) => {
        const shown = customerTexts.show(words).ok;
        // A page the visitor saved ("Save this web") keeps the look they saved, and the tour of
        // looks never paints over it (`look-tour.tsx`). Its brand goes on first — the palette, the
        // picture and the logo — so a face, an action's look or a palette chosen after it wins.
        const saved = shown ? (words as { look?: unknown }).look : undefined;
        const look = lookToShow(saved);
        const brand = savedBrandToShow(saved);
        const pictures = savedPicturesToShow(saved);
        if (active && (look || brand || pictures)) {
          if (brand) showSavedBrand(brand, look?.font);
          if (look) showLook(look);
          if (pictures) tryPictures.show(pictures);
          root.setAttribute("data-look-saved", "");
        }
        // The hero's sectors as the customer arranged them (2026-12-03, `lib/hero-layout.ts`).
        const hero = saved && typeof saved === "object" ? (saved as { hero?: unknown }).hero : undefined;
        if (active && hero !== undefined) heroArrange.show(hero);
        if (active && saved && typeof saved === "object") visualEdits.show((saved as { visual?: unknown }).visual);
        // The map's place the customer picked (2026-12-07, `lib/map-place.ts`).
        if (active && saved && typeof saved === "object") mapPlace.show((saved as { map?: unknown }).map);
        // The gallery's photos the customer saved with the web (`lib/gallery.ts`), in their places.
        const gallery = shown ? (words as { gallery?: unknown }).gallery : undefined;
        if (active && gallery !== undefined) galleryStore.show(gallery);
        settle(shown ? "ready" : "failed");
      })
      .catch(() => settle("failed"))
      .finally(() => window.clearTimeout(timer));

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  return null;
}
