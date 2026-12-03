"use client";

import { useEffect } from "react";
import { showLook } from "@tokenwise/shared-ui";
import { BRAND_SCHEME_ID } from "@tokenwise/shared-ui/theming";
import { atTheEnd, lookOf, nextColour, nextLook } from "@/lib/look-tour";

/**
 * The golden demo's tour of looks (founder, 2026-11-26: "as the visitor scrolls down the golden
 * demo, every new section changes to a random combination of colour, transparency, font, CTA and
 * dark & light mode; the language stays"). `app/[locale]/page.tsx` mounts it for a `tryIt`
 * config — the golden demo only; a customer's prototype never tours.
 *
 * When a section arrives from below — its top rises past the middle of the window — the page puts
 * on the next look (`nextLook`: all five controls change). Only:
 *   - while the visitor scrolls by hand (a wheel or a finger): a jump — a link to a section, a
 *     script, the browser restoring a position — is not the visitor scrolling;
 *   - once per arrival: the same section arriving again straight after (the new face moved its
 *     edge back under the middle, or the visitor wiggled) does not change the look twice;
 *   - until the visitor picks a look with a header control (the pad's colour and button keys
 *     press those; the picture's veil counts too) or with the pad's "My brand" key: from then on
 *     the page is theirs;
 *   - while the page does not wear a brand: a brand put on any other way ends the tour too, so a
 *     visitor's own palette is never painted over;
 *   - without reduced motion: a page repainting itself while it scrolls is motion.
 * Going up changes nothing.
 *
 * At the end of the page (founder, 2026-12-03: "when I come to the end and cannot scroll any
 * further, change only the colours") no section is left to arrive: each further scroll down by
 * hand puts on another palette (`nextColour`) and nothing else. One gesture is one colour — a
 * wheel gesture begins after a pause of `GESTURE_GAP_MS` (a trackpad's inertia sends an event every
 * frame, a spun wheel's notches come closer than that), and it counts only if the page already
 * stood at its end when it began, so the scroll that brings the page down is not one; a swipe
 * counts once its finger has travelled `SWIPE_PX` up from a touch that began at the end. Only on the
 * page itself: not while a dialog or the menu is open, nor over the header (its language list
 * scrolls on its own). The same rules hold: the visitor's pick or a brand ends it, and under
 * reduced motion there is none.
 *
 * The look is shown, not kept (`showLook` stores nothing): a reload opens on the page's own look,
 * and tokenwise.sk, which shares the origin, never inherits it. `html[data-look-tour]` says the
 * tour is listening.
 */

/** The visitor's own picks of a look: the header's restyling controls (the language is not a
 * look) and the pad's "My brand" key. */
const LOOK_CONTROLS = [
  ...["palette", "font", "appearance", "button", "image", "veil"].map((name) => `[data-shared-control="${name}"]`),
  "[data-try='brand']",
].join(", ");

/** A pause this long between two wheel events starts a new gesture. */
const GESTURE_GAP_MS = 250;
/** How far a finger has to travel up before a swipe at the end counts. */
const SWIPE_PX = 24;
/** An open dialog (Radix's, the menu's) — a scroll in it is not a scroll of the page. */
const OPEN_DIALOG = "[aria-modal='true'], [role='dialog'][data-state='open']";

export function LookTour() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const html = document.documentElement;
    const inside = new WeakMap<Element, boolean>();
    let byHand = false;
    let last: Element | null = null;
    let lastWheel = Number.NEGATIVE_INFINITY;
    let swipeFrom: number | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          const was = inside.get(target);
          inside.set(target, isIntersecting);
          // Into the window's top half from below: the section's own top is still on screen.
          const arrived = was === false && isIntersecting && boundingClientRect.top >= 0;
          if (!arrived || !byHand || target === last) continue;
          if (owned()) return stop();
          last = target;
          showLook(nextLook(lookOf(html)));
        }
      },
      // The window's top half: a section enters it from below when its top passes the middle.
      { rootMargin: "0px 0px -50% 0px" }
    );
    document.querySelectorAll("[data-section]").forEach((section) => observer.observe(section));

    /** A brand, or the look a visitor saved with "Save this web", is never painted over. */
    function owned() {
      return html.dataset.scheme === BRAND_SCHEME_ID || html.hasAttribute("data-look-saved");
    }
    /** The page stands at its foot, and the gesture is on the page, not in a dialog or the header. */
    function atTheFoot(target: EventTarget | null) {
      if (document.querySelector(OPEN_DIALOG)) return false;
      if (target instanceof Element && target.closest("header")) return false;
      return atTheEnd({ scrollY: window.scrollY, innerHeight: window.innerHeight, scrollHeight: html.scrollHeight });
    }
    function recolour() {
      if (owned()) return stop();
      showLook(nextColour(lookOf(html)));
    }
    function wheeled(event: WheelEvent) {
      byHand = true;
      const fresh = event.timeStamp - lastWheel >= GESTURE_GAP_MS;
      lastWheel = event.timeStamp;
      if (fresh && event.deltaY > 0 && atTheFoot(event.target)) recolour();
    }
    function touched(event: TouchEvent) {
      swipeFrom = event.touches.length === 1 && atTheFoot(event.target) ? event.touches[0]!.clientY : null;
    }
    function swiped(event: TouchEvent) {
      byHand = true;
      if (swipeFrom === null || event.touches.length !== 1) return;
      if (swipeFrom - event.touches[0]!.clientY < SWIPE_PX) return;
      swipeFrom = null;
      recolour();
    }
    function picked(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest(LOOK_CONTROLS)) stop();
    }
    function stop() {
      observer.disconnect();
      removeEventListener("wheel", wheeled);
      removeEventListener("touchstart", touched);
      removeEventListener("touchmove", swiped);
      document.removeEventListener("click", picked, true);
      html.removeAttribute("data-look-tour");
    }

    addEventListener("wheel", wheeled, { passive: true });
    addEventListener("touchstart", touched, { passive: true });
    addEventListener("touchmove", swiped, { passive: true });
    document.addEventListener("click", picked, true);
    html.setAttribute("data-look-tour", "");
    return stop;
  }, []);

  return null;
}
