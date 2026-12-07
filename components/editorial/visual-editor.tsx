"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Image as ImageIcon, LayoutGrid, Palette, PenLine, Stamp } from "lucide-react";
import { LookControls } from "@tokenwise/shared-ui";
import { pageLooks, useHeaderLabels } from "@/components/layout/header";
import { BRAND_ACCEPT, insertBrand } from "@/lib/brand-try";
import { changeCardLoop, initialCardLoop } from "@/lib/editorial";
import { GALLERY_ACCEPT, GALLERY_MAX_PHOTOS, galleryStore } from "@/lib/gallery";
import { heroArrange } from "@/lib/hero-arrange";
import { heroFilm, nextHeroAsset } from "@/lib/hero-film";
import { config } from "@/lib/prototype-config";
import { tryPictures } from "@/lib/try-pictures";
import { saveRequest } from "@/lib/save-web";
import { readPhotos } from "@/lib/gallery-photo";
import { textEdit } from "@/lib/text-edit";
import { editorNote } from "@/lib/editor-note";
import {
  resolveVisualTarget,
  visualEdits,
  visualTargetFor,
  visualTargetKey,
  type VisualEdit,
  type VisualEditStyle,
  type VisualLayout,
  type VisualEditTarget,
} from "@/lib/visual-edits";
import "./visual-editor.css";

type Device = "desktop" | "tablet" | "mobile";
type Kind = "text" | "image" | "section" | "card" | "button" | "layout";

interface Selection {
  target: VisualEditTarget;
  kind: Kind;
  tag: string;
  text: string;
  alt: string;
  href: string;
  src: string;
  fontSize: number;
  fontWeight: number;
  textAlign: "left" | "center" | "right";
  paddingBlock: number;
  paddingInline: number;
  minHeight: number;
  maxWidth: number;
  borderRadius: number;
  objectFit: "cover" | "contain";
  objectPosition: "center" | "top" | "bottom" | "left" | "right";
  color: string;
  backgroundColor: string;
}

const EMPTY_EDITS: VisualEdit[] = [];
const DEVICES: Device[] = ["desktop", "tablet", "mobile"];

function px(value: string, fallback: number): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
}

function SelectionInfo(element: HTMLElement, target: VisualEditTarget): Selection {
  const computed = window.getComputedStyle(element);
  const rootComputed = window.getComputedStyle(document.documentElement);
  const isImage = element instanceof HTMLImageElement;
  const isButton = element instanceof HTMLButtonElement || element instanceof HTMLAnchorElement;
  const isCard = element.matches("[data-card], article");
  const isSection = element === element.closest("[data-section]");
  const tag = element.tagName.toLowerCase();
  const kind: Kind = isImage ? "image" : isButton ? "button" : isCard ? "card"
    : isSection ? "section" : /^(h[1-6]|p|span|strong|em|small|blockquote)$/.test(tag) ? "text" : "layout";
  const align = computed.textAlign === "left" || computed.textAlign === "right" ? computed.textAlign : "center";
  const fit = isImage && element.style.objectFit === "contain" ? "contain" : "cover";
  const position = ["top", "bottom", "left", "right"].includes(computed.objectPosition)
    ? computed.objectPosition as Selection["objectPosition"] : "center";
  return {
    target, kind, tag, text: element.textContent?.trim().slice(0, 500) ?? "",
    alt: isImage ? element.alt : "",
    href: element instanceof HTMLAnchorElement ? element.getAttribute("href") ?? "" : "",
    src: isImage ? element.getAttribute("src") ?? "" : "",
    fontSize: px(computed.fontSize, 20),
    fontWeight: px(computed.fontWeight, 400),
    textAlign: align,
    paddingBlock: px(computed.paddingBlock, 24),
    paddingInline: px(computed.paddingInline, 24),
    minHeight: px(computed.minHeight, 0),
    maxWidth: px(computed.maxWidth, 1200),
    borderRadius: px(computed.borderRadius, 0),
    color: hexColour(computed.color, rootComputed.color),
    backgroundColor: hexColour(computed.backgroundColor, rootComputed.backgroundColor),
    objectFit: fit,
    objectPosition: position,
  };
}

function hexColour(value: string, fallback: string): string {
  const toHex = (input: string): string | null => {
    const match = input.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/);
    if (!match || (match[4] !== undefined && Number(match[4]) === 0)) return null;
    return "#" + match.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, "0")).join("");
  };
  return toHex(value) ?? toHex(fallback) ?? value;
}

function describeSelection(element: HTMLElement): Selection | null {
  const target = visualTargetFor(element);
  return target ? SelectionInfo(element, target) : null;
}

function pickElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  if (target.closest("[data-visual-editor-ui], [data-pattern='map-base'], [role='dialog'], input, select, textarea")) return null;
  const section = target.closest<HTMLElement>("[data-section]");
  if (!section) return null;
  const candidate = target.closest<HTMLElement>("img, button, a, h1, h2, h3, h4, h5, h6, p, span, strong, em, small, blockquote, [data-card], article");
  return candidate && section.contains(candidate) ? candidate : section;
}

export function VisualEditor() {
  const t = useTranslations("visualEditor");
  const tl = useTranslations("landing");
  const [active, setActive] = useState(false);
  // The page's look in one place (founder, 2026-12-07): the header's six controls of the look live
  // in this panel on the golden demo (`components/layout/header.tsx` leaves them out).
  const [lookOpen, setLookOpen] = useState(false);
  const lookId = useId();
  const headerLabels = useHeaderLabels();
  const [device, setDevice] = useState<Device>("desktop");
  const [selection, setSelection] = useState<Selection | null>(null);
  const notice = useSyncExternalStore(editorNote.subscribe, editorNote.get, () => "");
  const setNotice = editorNote.set;
  const [past, setPast] = useState<VisualEdit[][]>([]);
  const [future, setFuture] = useState<VisualEdit[][]>([]);
  const [hrefDraft, setHrefDraft] = useState("");
  const [srcDraft, setSrcDraft] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const brandInput = useRef<HTMLInputElement>(null);
  const edits = useSyncExternalStore(visualEdits.subscribe, visualEdits.get, () => EMPTY_EDITS);
  const gallery = useSyncExternalStore(galleryStore.subscribe, galleryStore.get, galleryStore.get);
  const textState = useSyncExternalStore(textEdit.subscribe, textEdit.get, textEdit.off);
  const arrangeState = useSyncExternalStore(heroArrange.subscribe, heroArrange.get, heroArrange.get);
  const arranging = arrangeState.arranging;
  const selectedEdit = useMemo(
    () => selection ? edits.find((item) => visualTargetKey(item.target) === visualTargetKey(selection.target)) : undefined,
    [edits, selection]
  );
  const style = selectedEdit?.style ?? {};
  const selectedElement = selection ? resolveVisualTarget(selection.target) : null;
  const selectedCard = selectedElement?.closest<HTMLElement>("[data-card]");
  const selectedCardIndex = selectedCard?.dataset.card !== undefined ? Number(selectedCard.dataset.card) : null;
  const selectedGalleryId = selectedElement?.closest<HTMLElement>("[data-gallery-id]")?.dataset.galleryId ?? null;
  const selectionHasCard = selectedCardIndex !== null;
  const canChangeImage =
    selectedCardIndex !== null ||
    (selection?.target.section === "features" && !selectedGalleryId) ||
    ((!selection || selection.target.section === "hero") && Boolean(heroFilm(config.patterns.landing?.film)));

  useEffect(() => {
    visualEdits.apply();
  }, [gallery, edits]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-visual-editor-device", device);
    if (active) root.setAttribute("data-visual-editor-selecting", "");
    else root.removeAttribute("data-visual-editor-selecting");
    return () => {
      root.removeAttribute("data-visual-editor-selecting");
      root.removeAttribute("data-visual-editor-device");
      document.querySelectorAll("[data-visual-selected]").forEach((element) => element.removeAttribute("data-visual-selected"));
    };
  }, [active, device]);

  useEffect(() => {
    const click = (event: MouseEvent) => {
      // Only the visitor's own click selects. A key that presses another element for them — the
      // gallery's hidden file input (`openGalleryPicker`), the header's palette — must act: taken
      // for a selection, its default (the file chooser) was cancelled.
      if (!active || !event.isTrusted) return;
      const element = pickElement(event.target);
      if (!element) return;
      event.preventDefault();
      event.stopPropagation();
      document.querySelectorAll("[data-visual-selected]").forEach((node) => node.removeAttribute("data-visual-selected"));
      element.setAttribute("data-visual-selected", "");
      const next = describeSelection(element);
      setSelection(next);
      setHrefDraft(element instanceof HTMLAnchorElement ? element.getAttribute("href") ?? "" : "");
      setSrcDraft(element instanceof HTMLImageElement ? element.getAttribute("src") ?? "" : "");
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [active]);

  useEffect(() => {
    if (!active) {
      document.querySelectorAll("[data-visual-selected]").forEach((node) => node.removeAttribute("data-visual-selected"));
    }
  }, [active]);

  function commit(next: VisualEdit[]) {
    setPast((items) => [...items.slice(-39), visualEdits.toSave()]);
    setFuture([]);
    visualEdits.show(next);
  }

  function updateStyle(patch: Partial<VisualEditStyle>) {
    if (!selection) return;
    const key = visualTargetKey(selection.target);
    const previous = edits.find((item) => visualTargetKey(item.target) === key);
    const next = edits.filter((item) => visualTargetKey(item.target) !== key);
    next.push({ ...(previous ?? {}), target: selection.target, style: { ...(previous?.style ?? {}), ...patch } });
    commit(next);
  }

  function update(patch: Partial<VisualEdit>) {
    if (!selection) return;
    const key = visualTargetKey(selection.target);
    const previous = edits.find((item) => visualTargetKey(item.target) === key);
    const next = edits.filter((item) => visualTargetKey(item.target) !== key);
    next.push({ ...(previous ?? {}), ...patch, target: selection.target, style: { ...(previous?.style ?? {}), ...(patch.style ?? {}) } });
    commit(next);
  }

  function undo() {
    if (!past.length) return;
    setFuture((items) => [visualEdits.toSave(), ...items].slice(0, 40));
    visualEdits.show(past[past.length - 1]);
    setPast((items) => items.slice(0, -1));
  }

  function redo() {
    if (!future.length) return;
    setPast((items) => [...items, visualEdits.toSave()].slice(-40));
    visualEdits.show(future[0]);
    setFuture((items) => items.slice(1));
  }

  async function uploadImage(file: File | undefined) {
    if (!file || !selection) return;
    const imageTarget = resolveVisualTarget(selection.target);
    const card = imageTarget?.closest<HTMLElement>("[data-card]");
    if (!card || !imageTarget) {
      setNotice(t("uploadCardOnly"));
      return;
    }
    setNotice(t("uploading"));
    const { photos, failed } = await readPhotos([file]);
    if (photos[0]) {
      galleryStore.setCard(Number(card.dataset.card), photos[0]);
      setNotice(t("uploaded"));
    } else {
      setNotice(failed ? t("uploadFailed") : "");
    }
  }

  function selectCard() {
    if (!selection) return;
    const element = resolveVisualTarget(selection.target);
    const card = element?.closest<HTMLElement>("[data-card]");
    if (!card) return;
    document.querySelectorAll("[data-visual-selected]").forEach((node) => node.removeAttribute("data-visual-selected"));
    card.setAttribute("data-visual-selected", "");
    const target = visualTargetFor(card);
    if (target) setSelection(SelectionInfo(card, target));
  }

  function closeEditor() {
    setActive(false);
    setSelection(null);
    document.querySelectorAll("[data-visual-selected]").forEach((node) => node.removeAttribute("data-visual-selected"));
  }

  function editText() {
    if (!selection) return;
    const origin = selection.target.section;
    heroArrange.stop();
    closeEditor();
    textEdit.toggle(origin);
  }

  function togglePageEditor() {
    if (active) {
      closeEditor();
      return;
    }
    textEdit.stop();
    heroArrange.stop();
    setLookOpen(false);
    setActive(true);
  }

  // One panel at a time: the look's stands where the inspector does.
  function toggleLook() {
    if (!lookOpen) closeEditor();
    setLookOpen(!lookOpen);
  }

  useEffect(() => {
    if (!lookOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLookOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lookOpen]);

  function toggleTextEditing() {
    if (textState.editing) {
      textEdit.stop();
      return;
    }
    const origin = selection?.target.section ?? "hero";
    heroArrange.stop();
    closeEditor();
    textEdit.toggle(origin);
    // What the real function does on the visitor's own page (the copy rewrite), as the pad said.
    setNotice(tl("tryTextsHint"));
  }

  function toggleArrange() {
    if (arranging) {
      heroArrange.stop();
      setNotice("");
      return;
    }
    textEdit.stop();
    closeEditor();
    heroArrange.toggle();
    setNotice(tl("tryArrangeHint"));
  }

  function openGalleryPicker(target: number | "tiles") {
    const input = document.querySelector<HTMLInputElement>("[data-gallery-input]");
    if (!input) return;
    if (target === "tiles" && gallery.photos.length >= GALLERY_MAX_PHOTOS) {
      setNotice(tl("galleryFull", { max: GALLERY_MAX_PHOTOS }));
      return;
    }
    input.dataset.target = String(target);
    input.multiple = target === "tiles";
    input.click();
  }

  function changeImage() {
    if (selectedCardIndex !== null) {
      if (gallery.cards[selectedCardIndex]) {
        openGalleryPicker(selectedCardIndex);
        return;
      }
      const pictures = tryPictures.get().cards;
      const current = pictures[selectedCardIndex] ?? initialCardLoop(selectedCardIndex);
      tryPictures.setCards({ ...pictures, [selectedCardIndex]: changeCardLoop(current, selectedCardIndex) });
      setNotice(tl("tryImageHint"));
      return;
    }

    if (selection?.target.section === "features" && !selectedGalleryId) {
      const indexes = Array.from(
        document.querySelectorAll<HTMLElement>("[data-section='features'] [data-card]"),
        (card) => Number(card.dataset.card)
      );
      const pictures = tryPictures.get().cards;
      tryPictures.setCards(Object.fromEntries(
        indexes.map((index) => [index, changeCardLoop(pictures[index] ?? initialCardLoop(index), index)])
      ));
      setNotice(tl("tryImageHint"));
      return;
    }

    const current = tryPictures.get().film ?? heroFilm(config.patterns.landing?.film);
    if (current) {
      tryPictures.setFilm(nextHeroAsset(current));
      setNotice(tl("tryImageHint"));
    }
  }

  async function applyBrand(files: File[]) {
    setNotice(tl("tryBrandWorking"));
    try {
      await insertBrand(files);
      setNotice(tl("tryBrandHint"));
    } catch {
      setNotice(tl("tryBrandFailed"));
    }
  }

  function addPhotos() {
    openGalleryPicker("tiles");
  }

  function removeSelectedPhoto() {
    if (selectedGalleryId) galleryStore.remove(selectedGalleryId);
    else if (selectedCardIndex !== null) galleryStore.removeCard(selectedCardIndex);
  }

  function moveSection(direction: -1 | 1) {
    if (!selection || selection.kind !== "section") return;
    const panels = Array.from(document.querySelectorAll<HTMLElement>("[data-story-panel]"))
      .map((panel) => ({ panel, id: panel.querySelector<HTMLElement>("[data-section]")?.dataset.section }))
      .filter((item): item is { panel: HTMLElement; id: string } => Boolean(item.id));
    const from = panels.findIndex((item) => item.id === selection.target.section);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= panels.length) return;
    const order = panels.map((item) => item.id);
    [order[from], order[to]] = [order[to]!, order[from]!];
    const next = [...edits];
    order.forEach((id, index) => {
      const key = id + ":";
      const existing = next.find((item) => visualTargetKey(item.target) === key);
      const filtered = next.filter((item) => visualTargetKey(item.target) !== key);
      filtered.push({ ...(existing ?? {}), target: { section: id, path: [] }, sectionOrder: index });
      next.splice(0, next.length, ...filtered);
    });
    commit(next);
    setNotice(t("sectionMoved"));
  }

  function reset() {
    if (!selection) return;
    const key = visualTargetKey(selection.target);
    commit(edits.filter((item) => visualTargetKey(item.target) !== key));
    const element = resolveVisualTarget(selection.target);
    if (element) element.removeAttribute("data-visual-selected");
    setSelection(element ? describeSelection(element) : null);
    setNotice(t("resetDone"));
  }

  const range = (label: string, key: keyof VisualEditStyle, min: number, max: number, fallback: number, unit = "px") => (
    <label className="visual-editor-field">
      <span><span>{label}</span><strong>{String(style[key] ?? fallback)}{unit}</strong></span>
      <input
        type="range" min={min} max={max} step={key === "fontWeight" ? 100 : 1}
        value={Number(style[key] ?? fallback)}
        onChange={(event) => { const value = Number(event.currentTarget.value); if (key === "columns") update({ layout: selectedEdit?.layout && selectedEdit.layout !== "default" ? selectedEdit.layout : "grid", style: { ...style, columns: value } }); else updateStyle({ [key]: value } as Partial<VisualEditStyle>); }}
      />
    </label>
  );

  const colour = (label: string, key: "color" | "backgroundColor", fallback: string) => (
    <label className="visual-editor-field">
      <span>{label}</span>
      <input
        type="color"
        value={style[key] ?? fallback}
        onChange={(event) => updateStyle({ [key]: event.currentTarget.value })}
      />
    </label>
  );

  return (
    <>
      <div data-visual-editor-ui data-visual-editor-toolbar className="visual-editor-toolbar" role="toolbar" aria-label={t("panelTitle")}>
        <button type="button" data-try="edit" className={active ? "is-active" : ""} aria-pressed={active} onClick={togglePageEditor}>
          <span aria-hidden>✦</span>{active ? t("selecting") : t("open")}
        </button>
        <button type="button" data-try="image" disabled={!canChangeImage} onClick={changeImage}>
          <ImageIcon aria-hidden className="size-4" />{tl("tryImage")}
        </button>
        <button type="button" data-try="texts" aria-pressed={textState.editing} className={textState.editing ? "is-active" : ""} onClick={toggleTextEditing}>
          <PenLine aria-hidden className="size-4" />{textState.editing ? tl("tryTextsDone") : tl("tryTexts")}
        </button>
        <button type="button" data-try="look" aria-expanded={lookOpen} aria-controls={lookId} className={lookOpen ? "is-active" : ""} onClick={toggleLook}>
          <Palette aria-hidden className="size-4" />{t("look")}
        </button>
        <button type="button" data-try="brand" onClick={() => brandInput.current?.click()}>
          <Stamp aria-hidden className="size-4" />{tl("tryBrand")}
        </button>
        <input ref={brandInput} data-try-input="brand" hidden type="file" accept={BRAND_ACCEPT} multiple aria-label={tl("tryBrand")}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            if (files.length) void applyBrand(files);
          }}
        />
        <button type="button" data-try="arrange" aria-pressed={arranging} className={arranging ? "is-active" : ""} onClick={toggleArrange}>
          <LayoutGrid aria-hidden className="size-4" />{arranging ? tl("tryArrangeDone") : tl("tryArrange")}
        </button>
        <button type="button" data-try="photos" disabled={gallery.photos.length >= GALLERY_MAX_PHOTOS} onClick={addPhotos}>
          <ImageIcon aria-hidden className="size-4" />{tl("galleryAdd")}
        </button>
        <span className="visual-editor-divider" />
        <button type="button" data-try="save" onClick={() => saveRequest.ask()}>{t("save")}</button>
        <button type="button" disabled={!past.length} aria-label={t("undo")} onClick={undo}>↶</button>
        <button type="button" disabled={!future.length} aria-label={t("redo")} onClick={redo}>↷</button>
        <span className="visual-editor-divider" />
        {DEVICES.map((item) => (
          <button key={item} type="button" data-try-device={item} className={device === item ? "is-current" : ""} aria-pressed={device === item} onClick={() => setDevice(item)}>
            {t(item)}
          </button>
        ))}
        {notice && !active && <span data-try-hint className="visual-editor-toolbar-note" role="status">{notice}</span>}
        {active && <button type="button" data-try="done" className="visual-editor-done" onClick={closeEditor}>{t("done")}</button>}
      </div>

      {/* Mounted for the whole page view, hidden while closed: the action's answer to the click
          (`installActionPress`) is installed by `LookControls` and must hold all the time. */}
      <aside id={lookId} data-visual-editor-ui data-visual-editor-look hidden={!lookOpen} className="visual-editor-look" aria-label={t("look")}>
        <div className="visual-editor-panel-head">
          <div><h2>{t("look")}</h2></div>
          <button type="button" aria-label={t("close")} onClick={() => setLookOpen(false)}>×</button>
        </div>
        <LookControls {...pageLooks()} labels={headerLabels} />
      </aside>

      {active && (
        <aside data-visual-editor-ui data-visual-editor-panel className="visual-editor-panel" aria-label={t("panelTitle")}>
          <div className="visual-editor-panel-head">
            <div><p>{t("panelEyebrow")}</p><h2>{selection ? t(selection.kind) : t("panelTitle")}</h2></div>
            <button type="button" aria-label={t("close")} onClick={closeEditor}>×</button>
          </div>
          <input ref={fileInput} hidden type="file" accept={GALLERY_ACCEPT} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void uploadImage(file); }}/>

          {!selection ? (
            <p className="visual-editor-hint">{t("selectHint")}</p>
          ) : (
            <>
              <div className="visual-editor-selection">
                <span>{selection.tag.toUpperCase()}</span>
                <p>{selection.text || selection.alt || selection.href || t("selectedElement")}</p>
              </div>

              {selection.kind === "text" && (
                <section className="visual-editor-group">
                  <h3>{t("text")}</h3>
                  <p className="visual-editor-hint">{t("inlineHint")}</p>
                  <button type="button" className="visual-editor-action" onClick={editText}>{t("editText")}</button>
                  {selectionHasCard && <button type="button" className="visual-editor-reset" onClick={selectCard}>{t("selectCard")}</button>}
                  {range(t("fontSize"), "fontSize", 12, 72, selection.fontSize)}
                  {range(t("fontWeight"), "fontWeight", 100, 900, selection.fontWeight)}
                  <label className="visual-editor-field">
                    <span>{t("alignment")}</span>
                    <select value={style.textAlign ?? selection.textAlign} onChange={(event) => updateStyle({ textAlign: event.currentTarget.value as VisualEditStyle["textAlign"] })}>
                      <option value="left">{t("left")}</option><option value="center">{t("center")}</option><option value="right">{t("right")}</option>
                    </select>
                  </label>
                  {colour(t("textColour"), "color", selection.color)}
                </section>
              )}

              {selection.kind === "image" && (
                <section className="visual-editor-group">
                  <h3>{t("image")}</h3>
                  <button type="button" className="visual-editor-reset" onClick={selectCard}>{t("selectCard")}</button>
                  <label className="visual-editor-field"><span>{t("altText")}</span>
                    <input type="text" maxLength={200} value={selectedEdit?.alt ?? selection.alt} onChange={(event) => update({ alt: event.currentTarget.value })}/>
                  </label>
                  <label className="visual-editor-field"><span>{t("imageUrl")}</span>
                    <input type="url" value={srcDraft} onChange={(event) => setSrcDraft(event.currentTarget.value)} onBlur={() => update({ src: srcDraft })}/>
                  </label>
                  {selectionHasCard && <button type="button" className="visual-editor-action" onClick={() => fileInput.current?.click()}>{t("uploadImage")}</button>}
                  {((selectedCardIndex !== null && gallery.cards[selectedCardIndex]) || selectedGalleryId) && (
                    <button type="button" className="visual-editor-reset" onClick={removeSelectedPhoto}>{tl("galleryRemove")}</button>
                  )}
                  {!selectionHasCard && !selectedGalleryId && <p className="visual-editor-hint">{t("uploadOnlyCards")}</p>}
                  
                  <label className="visual-editor-field"><span>{t("fit")}</span>
                    <select value={style.objectFit ?? selection.objectFit} onChange={(event) => updateStyle({ objectFit: event.currentTarget.value as VisualEditStyle["objectFit"] })}>
                      <option value="cover">{t("cover")}</option><option value="contain">{t("contain")}</option>
                    </select>
                  </label>
                  <label className="visual-editor-field"><span>{t("position")}</span>
                    <select value={style.objectPosition ?? selection.objectPosition} onChange={(event) => updateStyle({ objectPosition: event.currentTarget.value as VisualEditStyle["objectPosition"] })}>
                      {["center", "top", "bottom", "left", "right"].map((item) => <option key={item} value={item}>{t(item)}</option>)}
                    </select>
                  </label>
                  {range(t("overlay"), "imageOverlay", 0, 80, 0, "%")}
                  {range(t("imageScale"), "imageScale", 100, 200, 100, "%")}
                  {range(t("radius"), "borderRadius", 0, 80, selection.borderRadius)}
                  <label className="visual-editor-field"><span>{t("imageRatio")}</span>
                    <select value={style.aspectRatio ?? "auto"} onChange={(event) => updateStyle({ aspectRatio: event.currentTarget.value as VisualEditStyle["aspectRatio"] })}>
                      <option value="auto">{t("auto")}</option><option value="1/1">1:1</option><option value="4/3">4:3</option><option value="3/2">3:2</option><option value="16/9">16:9</option>
                    </select>
                  </label>
                </section>
              )}

              {selection.kind === "section" && (
                <section className="visual-editor-group">
                  <h3>{t("section")}</h3>
                  <div className="visual-editor-order">
                    <button type="button" className="visual-editor-reset" onClick={() => moveSection(-1)}>{t("moveUp")}</button>
                    <button type="button" className="visual-editor-reset" onClick={() => moveSection(1)}>{t("moveDown")}</button>
                  </div>
                  {range(t("height"), "minHeight", 0, 1200, selection.minHeight)}
                  {range(t("maxWidth"), "maxWidth", 240, 1600, selection.maxWidth)}
                  {range(t("verticalPadding"), "paddingBlock", 0, 160, selection.paddingBlock)}
                  {range(t("horizontalPadding"), "paddingInline", 0, 160, selection.paddingInline)}
                  {colour(t("background"), "backgroundColor", selection.backgroundColor)}
                  <label className="visual-editor-field"><span>{t("layout")}</span>
                    <select value={selectedEdit?.layout ?? "default"} onChange={(event) => update({ layout: event.currentTarget.value as VisualLayout })}>
                      <option value="default">{t("defaultLayout")}</option>
                      <option value="grid">{t("grid")}</option>
                      <option value="split">{t("split")}</option>
                      <option value="bento">{t("bento")}</option>
                      <option value="carousel">{t("carousel")}</option>
                      <option value="masonry">{t("masonry")}</option>
                    </select>
                  </label>
                  {range(t("columns"), "columns", 1, 4, style.columns ?? 2, "")}
                </section>
              )}

              {selection.kind === "card" && (
                <section className="visual-editor-group">
                  <h3>{t("card")}</h3>
                  <label className="visual-editor-field"><span>{t("altText")}</span>
                    <input type="text" maxLength={200} value={selectedEdit?.alt ?? ""} onChange={(event) => update({ alt: event.currentTarget.value })}/>
                  </label>
                  <button type="button" className="visual-editor-action" onClick={() => fileInput.current?.click()}>{t("uploadImage")}</button>
                  {selectedCardIndex !== null && gallery.cards[selectedCardIndex] && (
                    <button type="button" className="visual-editor-reset" onClick={removeSelectedPhoto}>{tl("galleryRemove")}</button>
                  )}
                  <label className="visual-editor-field"><span>{t("layout")}</span>
                    <select value={selectedEdit?.layout ?? "default"} onChange={(event) => update({ layout: event.currentTarget.value as VisualLayout })}>
                      <option value="default">{t("defaultLayout")}</option><option value="grid">{t("grid")}</option><option value="split">{t("split")}</option><option value="bento">{t("bento")}</option><option value="carousel">{t("carousel")}</option><option value="masonry">{t("masonry")}</option>
                    </select>
                  </label>
                  {range(t("columns"), "columns", 1, 4, style.columns ?? 2, "")}
                  <label className="visual-editor-field"><span>{t("imageRatio")}</span>
                    <select value={style.aspectRatio ?? "auto"} onChange={(event) => updateStyle({ aspectRatio: event.currentTarget.value as VisualEditStyle["aspectRatio"] })}>
                      <option value="auto">{t("auto")}</option><option value="1/1">1:1</option><option value="4/3">4:3</option><option value="3/2">3:2</option><option value="16/9">16:9</option>
                    </select>
                  </label>
                  {range(t("radius"), "borderRadius", 0, 80, selection.borderRadius)}
                  {range(t("imageScale"), "imageScale", 100, 200, 100, "%")}
                  {range(t("verticalPadding"), "paddingBlock", 0, 80, selection.paddingBlock)}
                  {range(t("horizontalPadding"), "paddingInline", 0, 80, selection.paddingInline)}
                  <label className="visual-editor-field"><span>{t("shadow")}</span>
                    <select value={style.shadow ?? "soft"} onChange={(event) => updateStyle({ shadow: event.currentTarget.value as VisualEditStyle["shadow"] })}>
                      <option value="none">{t("none")}</option><option value="soft">{t("soft")}</option><option value="strong">{t("strong")}</option>
                    </select>
                  </label>
                  {colour(t("background"), "backgroundColor", selection.backgroundColor)}
                </section>
              )}

              {selection.kind === "button" && (
                <section className="visual-editor-group">
                  <h3>{t("button")}</h3>
                  <p className="visual-editor-hint">{t("inlineHint")}</p>
                  <button type="button" className="visual-editor-action" onClick={editText}>{t("editText")}</button>
                  <label className="visual-editor-field"><span>{t("linkTarget")}</span>
                    <input type="text" value={hrefDraft} onChange={(event) => setHrefDraft(event.currentTarget.value)} onBlur={() => update({ href: hrefDraft })}/>
                  </label>
                  {range(t("fontSize"), "fontSize", 12, 32, selection.fontSize)}
                  {colour(t("textColour"), "color", selection.color)}
                  {colour(t("background"), "backgroundColor", selection.backgroundColor)}
                  {range(t("radius"), "borderRadius", 0, 48, selection.borderRadius)}
                  {range(t("horizontalPadding"), "paddingInline", 0, 64, selection.paddingInline)}
                  {range(t("verticalPadding"), "paddingBlock", 0, 64, selection.paddingBlock)}
                </section>
              )}

              {selection.kind === "layout" && (
                <section className="visual-editor-group">
                  <h3>{t("layout")}</h3>
                  <label className="visual-editor-field"><span>{t("layout")}</span>
                    <select value={selectedEdit?.layout ?? "default"} onChange={(event) => update({ layout: event.currentTarget.value as VisualLayout })}>
                      <option value="default">{t("defaultLayout")}</option><option value="grid">{t("grid")}</option><option value="split">{t("split")}</option><option value="bento">{t("bento")}</option><option value="carousel">{t("carousel")}</option><option value="masonry">{t("masonry")}</option>
                    </select>
                  </label>
                  {range(t("columns"), "columns", 1, 4, style.columns ?? 2, "")}
                  {range(t("verticalPadding"), "paddingBlock", 0, 160, selection.paddingBlock)}
                </section>
              )}

              <div className="visual-editor-panel-actions">
                <button type="button" className="visual-editor-reset" onClick={reset}>{t("reset")}</button>
                <button type="button" className="visual-editor-action" onClick={closeEditor}>{t("done")}</button>
              </div>
              {notice && <p className="visual-editor-status" role="status">{notice}</p>}
            </>
          )}
        </aside>
      )}
    </>
  );
}


/** Apply the same whitelisted edits to a generated customer site (no editor UI). */
export function SavedVisualEdits({ edits }: { edits: unknown }) {
  useEffect(() => {
    visualEdits.show(edits);
    return () => visualEdits.clear();
  }, [edits]);
  return null;
}
