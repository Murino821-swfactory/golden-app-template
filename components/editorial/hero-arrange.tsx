"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { EyeOff, GripVertical, LayoutGrid } from "lucide-react";
import { heroArrange, useHeroArrange } from "@/lib/hero-arrange";
import {
  HERO_COLUMNS,
  HERO_SECTORS,
  HIDABLE_SECTORS,
  defaultLayout,
  fitLayout,
  heroRowTemplate,
  hideSector,
  moveSector,
  nudgeSector,
  readingOrder,
  sameLayout,
  sectorAlign,
  showSector,
  snapTarget,
  type GridGeometry,
  type HeroLayout,
  type HeroSector,
} from "@/lib/hero-layout";
import { textEdit } from "@/lib/text-edit";
import { cn } from "@/lib/utils";

/**
 * The golden demo's hero in sectors (founder, 2026-12-03: "rozdeľ mi hero sekciu na jednotlivé
 * sektory, ktoré sú samostatne ovládateľné, ťahom myšou ich vieš premiestňovať"). Every sector —
 * the logo, the headline, the lead, the action, the picture, the control panel — stands in a cell
 * of one grid of twelve columns (`lib/hero-layout.ts`), from 768px; below, they stack in the same
 * order. The pad's "Arrange" key (`TryPad`) turns the arranging on:
 *
 * - the twelve columns show, every sector carries a handle with its name, and the four that may go
 *   a "Hide"; the dock at the window's foot brings a hidden sector back, puts the hero back as it
 *   opened and ends the arranging;
 * - the mouse (or a finger on a tablet) drags a sector by any part of it; a ghost follows the
 *   pointer, the others make room as it goes, and on letting go the sector snaps to the cell
 *   nearest its top left corner. The arrows move the sector whose handle has the focus;
 * - nothing in a sector acts while it is arranged (the action opens no dialog), except the pad's
 *   keys and the frame's device switch; Escape, "Done", "Arrange" again or "Change texts" end it.
 *
 * The layout stays in this browser — a reload brings the hero back — until "Save this web" keeps
 * it with the look (`heroArrange.toSave()`); a saved web's link puts it back.
 */

interface Drag {
  id: HeroSector;
  x: number;
  y: number;
  width: number;
  height: number;
  preview: HeroLayout;
}

interface Pending {
  id: HeroSector;
  pointerId: number;
  startX: number;
  startY: number;
  rect: DOMRect;
  geometry: GridGeometry;
  base: HeroLayout;
}

const COPY: readonly HeroSector[] = ["logo", "headline", "lead", "action"];
/** The hero's own entrance, one sector after another as the copy entered before (`editorial.css`). */
const ENTER_MS = [80, 160, 200, 240, 280, 320];

/** The grid as it stands when the drag begins: each column's left edge, each of the layout's rows. */
function measure(grid: HTMLElement, spacer: number | null): GridGeometry {
  const style = getComputedStyle(grid);
  const rect = grid.getBoundingClientRect();
  const tracks = (value: string) => value.split(" ").map(parseFloat).filter(Number.isFinite);
  const columnGap = parseFloat(style.columnGap) || 0;
  const rowGap = parseFloat(style.rowGap) || 0;
  let left = rect.left + parseFloat(style.borderLeftWidth || "0") + parseFloat(style.paddingLeft || "0");
  const columns = tracks(style.gridTemplateColumns).map((width) => {
    const column = { left, width };
    left += width + columnGap;
    return column;
  });
  let top = rect.top + parseFloat(style.borderTopWidth || "0") + parseFloat(style.paddingTop || "0");
  const rows: { top: number; height: number }[] = [];
  tracks(style.gridTemplateRows).forEach((height, i) => {
    if (spacer === null || i + 1 !== spacer) rows.push({ top, height });
    top += height + rowGap;
  });
  return { columns, rows };
}

export function HeroGrid({
  sectors,
  copyStyle,
  className,
  children,
}: {
  /** What stands in each sector the hero has; a sector without content is not on the page. */
  sectors: Partial<Record<HeroSector, ReactNode>>;
  /** The copy's halo over a picture (`HERO_TEXT_SHADOW`). */
  copyStyle?: CSSProperties;
  className?: string;
  /** Not sectors: the app's name for readers, the floating tiles. */
  children?: ReactNode;
}) {
  const t = useTranslations("landing");
  const { arranging, custom } = useHeroArrange();
  const editing = useSyncExternalStore(textEdit.subscribe, () => textEdit.get().editing, () => false);
  const present = useMemo(() => HERO_SECTORS.filter((id) => sectors[id] !== undefined && sectors[id] !== null), [sectors]);
  const presentKey = present.join(" ");
  useEffect(() => heroArrange.setPresent(present), [presentKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const layout = useMemo(() => (custom ? fitLayout(custom, present) : defaultLayout(present)), [custom, presentKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const atRest = sameLayout(layout, defaultLayout(present), present);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const pending = useRef<Pending | null>(null);
  const swallowClick = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);

  const shown = drag?.preview ?? layout;
  const rows = heroRowTemplate(shown, present);
  const order = readingOrder(shown, present);
  const name = (id: HeroSector) => t(`heroSectors.${id}`);

  // "Change texts" and the arranging are one at a time.
  useEffect(() => {
    if (editing) heroArrange.stop();
  }, [editing]);

  // While arranging: the root says so, a press inside a sector acts on nothing, Escape ends it.
  useEffect(() => {
    if (!arranging) return;
    const root = document.documentElement;
    root.setAttribute("data-hero-arranging", "");
    const block = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !gridRef.current?.contains(target) || !target.closest("[data-hero-sector]")) return;
      if (!swallowClick.current && target.closest("[data-hero-tools], [data-try-bar], [data-device-tabs]")) return;
      swallowClick.current = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (dragRef.current) {
        pending.current = null;
        dragRef.current = null;
        setDrag(null);
      } else heroArrange.stop();
    };
    window.addEventListener("click", block, true);
    window.addEventListener("keydown", onKey);
    return () => {
      root.removeAttribute("data-hero-arranging");
      window.removeEventListener("click", block, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [arranging]);

  // Leaving the page ends the arranging.
  useEffect(() => () => heroArrange.stop(), []);

  // A press on a sector starts a drag once the pointer has moved a little; only then is the pointer
  // captured, so a press that does not move stays a press on what is under it (the pad's keys, the
  // device switch). The moves and the letting go are heard on the window.
  const onPointerDown = (id: HeroSector) => (event: PointerEvent<HTMLDivElement>) => {
    if (!arranging || event.button !== 0 || !gridRef.current || pending.current) return;
    if (event.target instanceof Element && event.target.closest("[data-hero-hide], [data-try='arrange']")) return;
    // No text is selected and no link or picture is dragged by the browser itself.
    if (!(event.target instanceof Element && event.target.closest("button"))) event.preventDefault();
    const sectorElement = event.currentTarget;
    const base = layout;
    const p: Pending = {
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rect: sectorElement.getBoundingClientRect(),
      geometry: measure(gridRef.current, heroRowTemplate(base, present).spacer),
      base,
    };
    pending.current = p;

    const finish = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      if (pending.current === p) pending.current = null;
    };
    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== p.pointerId || pending.current !== p) return finish();
      const dx = e.clientX - p.startX;
      const dy = e.clientY - p.startY;
      if (!dragRef.current && Math.hypot(dx, dy) < 4) return;
      if (!dragRef.current && sectorElement.isConnected) {
        try {
          sectorElement.setPointerCapture(p.pointerId);
        } catch {
          // A pointer that is gone cannot be captured; the window still hears it.
        }
      }
      const corner = { x: p.rect.left + dx, y: p.rect.top + dy };
      const next: Drag = {
        id: p.id,
        x: corner.x,
        y: corner.y,
        width: p.rect.width,
        height: p.rect.height,
        preview: moveSector(p.base, p.id, snapTarget(corner, p.geometry), present),
      };
      dragRef.current = next;
      setDrag(next);
    };
    const up = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== p.pointerId) return;
      finish();
      const done = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!done) return;
      // The click that ends a drag is not a press on what lay under it.
      swallowClick.current = true;
      window.setTimeout(() => (swallowClick.current = false), 0);
      heroArrange.set(sameLayout(done.preview, defaultLayout(present), present) ? null : done.preview);
    };
    const cancel = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== p.pointerId) return;
      finish();
      dragRef.current = null;
      setDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  };

  const commit = (next: HeroLayout) => heroArrange.set(sameLayout(next, defaultLayout(present), present) ? null : next);

  const onGripKey = (id: HeroSector) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const direction = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const)[event.key as "ArrowLeft"];
    if (!direction) return;
    event.preventDefault();
    commit(nudgeSector(layout, id, direction, present));
  };

  const hiddenHere = present.filter((id) => shown.hidden.includes(id));

  return (
    <>
      <div
        ref={gridRef}
        data-hero-grid
        data-arranging={arranging ? "" : undefined}
        className={cn("relative", className)}
        style={{ "--hero-rows": rows.template } as CSSProperties}
      >
        {arranging &&
          Array.from({ length: HERO_COLUMNS }, (_, i) => (
            <span key={`guide-${i}`} aria-hidden data-hero-guide className="editorial-hero-guide" style={{ "--hero-col": i + 1 } as CSSProperties} />
          ))}
        {present.map((id) => {
          const place = shown.places[id]!;
          const hidden = shown.hidden.includes(id);
          const align = sectorAlign(place);
          const index = order.indexOf(id);
          const copy = COPY.includes(id);
          return (
            <div
              key={id}
              data-hero-sector={id}
              data-row={place.row}
              data-hero-hidden={hidden ? "" : undefined}
              data-dragging={drag?.id === id ? "" : undefined}
              data-align={align}
              aria-hidden={hidden && id === "picture" ? true : undefined}
              className={cn("editorial-hero-sector", copy && "editorial-hero-copy")}
              style={
                {
                  "--hero-col": place.col,
                  "--hero-w": place.w,
                  "--hero-row": rows.cssRow(place.row),
                  "--hero-h": rows.cssSpan(place),
                  "--hero-order": index < 0 ? order.length + HERO_SECTORS.indexOf(id) : index,
                  "--hero-d": `${ENTER_MS[Math.max(0, index)] ?? 320}ms`,
                  ...(copy ? copyStyle : undefined),
                } as CSSProperties
              }
              onPointerDown={onPointerDown(id)}
            >
              {sectors[id]}
              {arranging && !hidden && (
                <div data-hero-tools data-try-key className="editorial-hero-tools" style={{ textShadow: "none" }}>
                  <button
                    type="button"
                    data-hero-grip
                    className="editorial-hero-tool"
                    aria-label={t("tryArrangeMove", { name: name(id) })}
                    aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
                    onKeyDown={onGripKey(id)}
                  >
                    <GripVertical aria-hidden className="size-4" />
                    <span>{name(id)}</span>
                  </button>
                  {HIDABLE_SECTORS.includes(id) && (
                    <button
                      type="button"
                      data-hero-hide
                      className="editorial-hero-tool"
                      aria-label={t("tryArrangeHide", { name: name(id) })}
                      onClick={() => commit(hideSector(layout, id, present))}
                    >
                      <EyeOff aria-hidden className="size-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {children}
      </div>
      {arranging &&
        typeof document !== "undefined" &&
        createPortal(
          <div data-hero-arrange-dock data-try-dock role="group" aria-label={t("tryArrange")} className="editorial-dock editorial-arrange-dock">
            <LayoutGrid aria-hidden className="size-4 shrink-0" />
            <p>{t("tryArrangeDock")}</p>
            {hiddenHere.map((id) => (
              <button key={id} type="button" data-hero-show={id} className="editorial-dock-step" onClick={() => commit(showSector(layout, id, present))}>
                {t("tryArrangeShow", { name: name(id) })}
              </button>
            ))}
            <button type="button" data-hero-reset className="editorial-dock-step" disabled={atRest} onClick={() => heroArrange.set(null)}>
              {t("tryArrangeReset")}
            </button>
            <button type="button" data-hero-arrange-done className="editorial-dock-done" onClick={heroArrange.stop}>
              {t("tryArrangeDone")}
            </button>
          </div>,
          document.body
        )}
      {drag &&
        createPortal(
          <div
            aria-hidden
            data-hero-ghost
            className="editorial-hero-ghost"
            style={{ left: drag.x, top: drag.y, width: drag.width, height: drag.height }}
          >
            <span>{name(drag.id)}</span>
          </div>,
          document.body
        )}
    </>
  );
}
