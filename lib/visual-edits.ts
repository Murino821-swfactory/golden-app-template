"use client";

/** Deterministic, typed visual overrides for the Golden Demo. */
export interface VisualEditTarget {
  section: string;
  path: number[];
}
export type VisualLayout = "default" | "grid" | "split" | "bento" | "carousel" | "masonry";
export interface VisualEditStyle {
  fontSize?: number;
  fontWeight?: number;
  textAlign?: "left" | "center" | "right";
  color?: string;
  backgroundColor?: string;
  paddingBlock?: number;
  paddingInline?: number;
  minHeight?: number;
  maxWidth?: number;
  borderRadius?: number;
  shadow?: "none" | "soft" | "strong";
  objectFit?: "cover" | "contain";
  objectPosition?: "center" | "top" | "bottom" | "left" | "right";
  imageOverlay?: number;
  imageScale?: number;
  columns?: number;
  aspectRatio?: "auto" | "1/1" | "4/3" | "3/2" | "16/9";
}
export interface VisualEdit {
  target: VisualEditTarget;
  style?: VisualEditStyle;
  layout?: VisualLayout;
  sectionOrder?: number;
  alt?: string;
  href?: string;
  src?: string;
}

const HEX = /^#[0-9a-f]{6}$/i;
const SECTION_IDS = new Set(["hero", "features", "howItWorks", "useCases", "comparison", "listings", "blog", "pricing", "testimonials", "faq", "contact", "cta"]);
const SECTION = /^[a-z][a-zA-Z0-9-]{0,40}$/;
const LAYOUTS: readonly VisualLayout[] = ["default", "grid", "split", "bento", "carousel", "masonry"];
const bounded = (value: unknown, min: number, max: number): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? Math.round(value) : undefined;

function safeWebPath(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 500) return undefined;
  const candidate = value.trim();
  if (!candidate) return undefined;
  if (candidate.startsWith("/") && !candidate.startsWith("//")) return candidate;
  if (candidate.startsWith("#")) return candidate;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" ? candidate : undefined;
  } catch {
    return undefined;
  }
}

export function sanitizeVisualEdits(value: unknown): VisualEdit[] {
  if (!Array.isArray(value)) return [];
  const result: VisualEdit[] = [];
  for (const raw of value.slice(0, 80)) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    const t = item.target;
    if (!t || typeof t !== "object" || Array.isArray(t)) continue;
    const target = t as Record<string, unknown>;
    if (typeof target.section !== "string" || !SECTION.test(target.section) || !SECTION_IDS.has(target.section) || !Array.isArray(target.path) || target.path.length > 16) continue;
    if (!target.path.every((part) => typeof part === "number" && Number.isInteger(part) && part >= 0 && part <= 100)) continue;

    const rawStyle = item.style && typeof item.style === "object" && !Array.isArray(item.style)
      ? item.style as Record<string, unknown> : {};
    const style: VisualEditStyle = {};
    const numeric: Array<[keyof VisualEditStyle, number, number]> = [
      ["fontSize", 12, 96], ["fontWeight", 100, 900], ["paddingBlock", 0, 160],
      ["paddingInline", 0, 160], ["minHeight", 0, 1400], ["maxWidth", 240, 1600],
      ["borderRadius", 0, 80], ["imageOverlay", 0, 80], ["imageScale", 100, 200], ["columns", 1, 4],
    ];
    for (const [key, min, max] of numeric) {
      const parsed = bounded(rawStyle[key], min, max);
      if (parsed !== undefined) (style as Record<string, unknown>)[key] = parsed;
    }
    if (rawStyle.textAlign === "left" || rawStyle.textAlign === "center" || rawStyle.textAlign === "right") style.textAlign = rawStyle.textAlign;
    if (typeof rawStyle.color === "string" && HEX.test(rawStyle.color)) style.color = rawStyle.color.toLowerCase();
    if (typeof rawStyle.backgroundColor === "string" && HEX.test(rawStyle.backgroundColor)) style.backgroundColor = rawStyle.backgroundColor.toLowerCase();
    if (rawStyle.shadow === "none" || rawStyle.shadow === "soft" || rawStyle.shadow === "strong") style.shadow = rawStyle.shadow;
    if (rawStyle.objectFit === "cover" || rawStyle.objectFit === "contain") style.objectFit = rawStyle.objectFit;
    if (["center", "top", "bottom", "left", "right"].includes(String(rawStyle.objectPosition))) style.objectPosition = rawStyle.objectPosition as VisualEditStyle["objectPosition"];
    if (["auto", "1/1", "4/3", "3/2", "16/9"].includes(String(rawStyle.aspectRatio))) style.aspectRatio = rawStyle.aspectRatio as VisualEditStyle["aspectRatio"];

    const edit: VisualEdit = { target: { section: target.section, path: [...target.path] as number[] } };
    if (Object.keys(style).length) edit.style = style;
    if (typeof item.layout === "string" && (LAYOUTS as readonly string[]).includes(item.layout)) edit.layout = item.layout as VisualLayout;
    const sectionOrder = bounded(item.sectionOrder, 0, 20);
    if (sectionOrder !== undefined) edit.sectionOrder = sectionOrder;
    if (typeof item.alt === "string") edit.alt = item.alt.slice(0, 200);
    const href = safeWebPath(item.href);
    if (href) edit.href = href;
    const src = safeWebPath(item.src);
    if (src) edit.src = src;
    if (edit.style || edit.layout || edit.sectionOrder !== undefined || edit.alt !== undefined || edit.href !== undefined || edit.src !== undefined) result.push(edit);
  }
  return result;
}

export function visualTargetKey(target: VisualEditTarget): string {
  return target.section + ":" + target.path.join(".");
}

export function visualTargetFor(element: Element): VisualEditTarget | null {
  const section = element.closest<HTMLElement>("[data-section]");
  if (!section?.dataset.section) return null;
  const path: number[] = [];
  let current: Element = element;
  while (current !== section) {
    const parent = current.parentElement;
    if (!parent) return null;
    const index = Array.prototype.indexOf.call(parent.children, current) as number;
    if (index < 0) return null;
    path.unshift(index);
    current = parent;
  }
  return { section: section.dataset.section, path };
}

export function resolveVisualTarget(target: VisualEditTarget): HTMLElement | null {
  if (!SECTION.test(target.section) || !SECTION_IDS.has(target.section)) return null;
  const section = Array.from(document.querySelectorAll<HTMLElement>("[data-section]"))
    .find((element) => element.dataset.section === target.section);
  if (!section) return null;
  let current: Element = section;
  for (const index of target.path) {
    const child = current.children.item(index);
    if (!child) return null;
    current = child;
  }
  return current instanceof HTMLElement ? current : null;
}

type Original = { styles: Map<string, string>; attributes: Map<string, string | null> };
const originals = new WeakMap<HTMLElement, Original>();
const touched = new Set<HTMLElement>();
function original(element: HTMLElement): Original {
  let record = originals.get(element);
  if (!record) {
    record = { styles: new Map(), attributes: new Map() };
    originals.set(element, record);
  }
  touched.add(element);
  return record;
}
function setStyle(element: HTMLElement, property: string, value: string) {
  const record = original(element);
  if (!record.styles.has(property)) record.styles.set(property, element.style.getPropertyValue(property));
  element.style.setProperty(property, value);
}
function setAttribute(element: HTMLElement, name: string, value: string) {
  const record = original(element);
  if (!record.attributes.has(name)) record.attributes.set(name, element.getAttribute(name));
  element.setAttribute(name, value);
}
function restore(element: HTMLElement) {
  const record = originals.get(element);
  if (!record) return;
  for (const [property, value] of record.styles) {
    if (value) element.style.setProperty(property, value);
    else element.style.removeProperty(property);
  }
  for (const [name, value] of record.attributes) {
    if (value === null) element.removeAttribute(name);
    else element.setAttribute(name, value);
  }
  originals.delete(element);
  touched.delete(element);
}
function layoutHost(element: HTMLElement): HTMLElement {
  const card = element.closest<HTMLElement>("[data-card]");
  if (card?.parentElement?.matches("[data-bento]")) return card.parentElement;
  return element.matches("[data-bento], .grid") ? element : element.querySelector<HTMLElement>("[data-bento], .grid") ?? element;
}

function applyOne(edit: VisualEdit) {
  const element = resolveVisualTarget(edit.target);
  if (!element) return;
  const style = edit.style ?? {};
  const values: Array<[keyof VisualEditStyle, string, (value: number | string) => string]> = [
    ["fontSize", "font-size", (v) => String(v) + "px"],
    ["fontWeight", "font-weight", String],
    ["textAlign", "text-align", String],
    ["color", "color", String],
    ["backgroundColor", "background-color", String],
    ["paddingBlock", "padding-block", (v) => String(v) + "px"],
    ["paddingInline", "padding-inline", (v) => String(v) + "px"],
    ["minHeight", "min-height", (v) => String(v) + "px"],
    ["maxWidth", "max-width", (v) => String(v) + "px"],
    ["borderRadius", "border-radius", (v) => String(v) + "px"],
    ["objectFit", "object-fit", String],
    ["objectPosition", "object-position", String], ["aspectRatio", "aspect-ratio", String],
  ];
  for (const [key, property, format] of values) {
    const value = style[key];
    if (value !== undefined) setStyle(element, property, format(value as number | string));
  }
  if (style.shadow !== undefined) {
    const shadows = { none: "none", soft: "0 8px 24px rgb(0 0 0 / 16%)", strong: "0 18px 48px rgb(0 0 0 / 28%)" };
    setStyle(element, "box-shadow", shadows[style.shadow]);
  }
  const image = element instanceof HTMLImageElement ? element : element.querySelector<HTMLImageElement>("img[data-card-photo]");
  if (style.imageOverlay !== undefined && image) setStyle(image, "filter", "brightness(" + (100 - style.imageOverlay) + "%)");
  if (style.imageScale !== undefined && image) setStyle(image, "transform", "scale(" + (style.imageScale / 100) + ")");
  if (style.aspectRatio !== undefined && image) setStyle(image, "aspect-ratio", style.aspectRatio === "auto" ? "auto" : style.aspectRatio);
  if (edit.alt !== undefined && image) setAttribute(image, "alt", edit.alt);
  if (edit.src !== undefined && image) setAttribute(image, "src", edit.src);
  if (edit.href !== undefined && element instanceof HTMLAnchorElement) setAttribute(element, "href", edit.href);

  if (edit.sectionOrder !== undefined) {
    const sectionRoot = element.closest<HTMLElement>("[data-section]");
    const panel = sectionRoot?.closest<HTMLElement>("[data-story-panel]");
    const stage = panel?.parentElement;
    if (panel && stage instanceof HTMLElement) {
      setStyle(stage, "display", "flex");
      setStyle(stage, "flex-direction", "column");
      setStyle(panel, "order", String(edit.sectionOrder));
    }
  }

  const host = layoutHost(element);
  if (edit.layout && edit.layout !== "default") {
    const columns = style.columns ?? (edit.layout === "bento" ? 3 : 2);
    if (edit.layout === "carousel") {
      setStyle(host, "display", "flex");
      setStyle(host, "overflow-x", "auto");
      setStyle(host, "gap", "16px");
      for (const child of Array.from(host.children)) if (child instanceof HTMLElement) setStyle(child, "flex", "0 0 80%");
    } else if (edit.layout === "masonry") {
      setStyle(host, "display", "block");
      setStyle(host, "column-count", String(columns));
      setStyle(host, "column-gap", "16px");
      for (const child of Array.from(host.children)) if (child instanceof HTMLElement) setStyle(child, "break-inside", "avoid");
    } else {
      setStyle(host, "display", "grid");
      setStyle(host, "grid-template-columns", "repeat(" + (edit.layout === "split" ? 2 : columns) + ", minmax(0, 1fr))");
      setStyle(host, "gap", "16px");
      if (edit.layout === "bento") {
        Array.from(host.children).forEach((child, index) => {
          if (!(child instanceof HTMLElement)) return;
          const wide = columns > 1 && (index % 5 === 0 || (columns >= 3 && index % 5 === 3));
          if (wide) setStyle(child, "grid-column", "span 2");
        });
      }
    }
  }
}

function applyAll(edits: readonly VisualEdit[]) {
  for (const element of [...touched]) restore(element);
  for (const edit of edits) applyOne(edit);
}
let state: VisualEdit[] = [];
const listeners = new Set<() => void>();
function publish(next: VisualEdit[]) {
  state = sanitizeVisualEdits(next);
  applyAll(state);
  for (const listener of listeners) listener();
}

export const visualEdits = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  update(target: VisualEditTarget, patch: Partial<VisualEdit>) {
    const key = visualTargetKey(target);
    const previous = state.find((item) => visualTargetKey(item.target) === key);
    const next = state.filter((item) => visualTargetKey(item.target) !== key);
    const merged: VisualEdit = {
      ...(previous ?? {}),
      ...patch,
      target,
      style: { ...(previous?.style ?? {}), ...(patch.style ?? {}) },
    };
    next.push(merged);
    publish(next);
  },
  reset(target: VisualEditTarget) {
    const key = visualTargetKey(target);
    publish(state.filter((item) => visualTargetKey(item.target) !== key));
  },
  clear() {
    publish([]);
  },
  toSave(): VisualEdit[] {
    return structuredClone(state);
  },
  show(value: unknown) {
    publish(sanitizeVisualEdits(value));
  },
  apply() {
    applyAll(state);
  },
};
