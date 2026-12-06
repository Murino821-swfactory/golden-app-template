"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { editTexts, textEdit } from "@/lib/text-edit";
import { textChanges } from "@/lib/save-web";
import { cn } from "@/lib/utils";

/**
 * The visitor's own hands (T-460): the golden demo is where a visitor from a social network
 * lands, and it lets them change the page themselves — a picture ("Change image") and the words
 * ("Change texts"). A section that offers it renders a `TryBar`. Everything stays in the browser:
 * no request, no cost, nothing saved. Only a config with `patterns.landing.tryIt` shows any of it
 * — a customer's page never does.
 *
 * "Change texts" is ONE editing for the whole page (founder, 2026-11-24): whichever button starts
 * it, every text the page shows can be retyped (`lib/text-edit.ts` finds the lines in the DOM, so
 * no section opts in), and the floating editor's persistent toolbar keeps the "Done" control
 * available. A line whose typography is drawn from its words (the headline's
 * phrase in weight, a two-tone lead) is an `EditableText`, so it is drawn again from what the
 * visitor wrote.
 */

/** The page's one text editing, for a section's button: whether it is on, whether this section's
 * button started it (its first line takes the caret), and the switch. */
export function useTextEditing(section: string) {
  const state = useSyncExternalStore(textEdit.subscribe, textEdit.get, textEdit.off);
  return { editing: state.editing, here: state.editing && state.origin === section, toggle: () => textEdit.toggle(section) };
}

/**
 * Mounted once by the landing page of a config with `tryIt`: while the editing is on it opens
 * every text of the document for typing and brings the dock. Leaving the page ends the editing.
 */
export function TextEditing() {
  const { editing } = useSyncExternalStore(textEdit.subscribe, textEdit.get, textEdit.off);
  useEffect(() => (editing ? editTexts(document.body) : undefined), [editing]);
  useEffect(() => textEdit.stop, []);
  return null;
}

/**
 * A line whose view is drawn from its words. While `editing` it is plain editable text
 * (`contenteditable="plaintext-only"`, one line: Enter ends the editing of that line); otherwise it
 * is drawn by `view` — the section's own typography — from the visitor's words once they wrote
 * some. The two states are two elements (different keys), so React never reconciles the drawn
 * spans into nodes the visitor's typing replaced; what was typed is kept when the caret leaves
 * the line, and an emptied line falls back to the configured text.
 */
export function EditableText({
  as,
  editing,
  text,
  view,
  focus = false,
  className,
}: {
  as: "h1" | "h2" | "h3" | "p";
  editing: boolean;
  text: string;
  view?: (text: string) => ReactNode;
  /** Take the caret when the editing opens (the section's first line). */
  focus?: boolean;
  className?: string;
}) {
  const Tag = as;
  const [own, setOwn] = useState<string | null>(null);
  const value = own ?? text;
  // A stable callback ref: it runs when the editable line mounts, not on every render — a line
  // that took the caret back after each blur could never be left.
  const takeCaret = useCallback(
    (element: HTMLElement | null) => {
      if (element && focus) element.focus();
    },
    [focus]
  );

  if (!editing) return <Tag key="view" className={className}>{view ? view(value) : value}</Tag>;

  return (
    <Tag
      key="edit"
      ref={takeCaret}
      className={cn(className, "editorial-editable")}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      onBlur={(event: FocusEvent<HTMLElement>) => {
        const typed = event.currentTarget.textContent?.trim() || null;
        setOwn(typed);
        // "Save this web" saves the words as the visitor left them; an emptied line shows `text`.
        textChanges.record(text, typed ?? text);
      }}
    >
      {value}
    </Tag>
  );
}
