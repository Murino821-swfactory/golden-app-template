"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useShownConfig } from "@/hooks/use-content";
import { clearStartLoginParam, hasStartLoginParam } from "@/lib/auth-browser";
import { brandTry } from "@/lib/brand-try";
import { previewTokenFrom } from "@/lib/customer-texts";
import { localePath } from "@/lib/locale-routing";
import { lookOf } from "@/lib/look-tour";
import {
  PRIVACY_URL,
  TERMS_URL,
  pendingSave,
  saveApiUrl,
  saveBody,
  saveDialog,
  saveView,
  savedLook,
  savedPage,
  sendSave,
  signInToSave,
  textChanges,
  type SaveBody,
  type SaveStatus,
} from "@/lib/save-web";

async function post(idToken: string, body: SaveBody): Promise<{ status: number; body: unknown }> {
  const response = await fetch(saveApiUrl(), {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

/**
 * "Save this web" on the golden demo (founder, 2026-12-01): one action, in sight from the first
 * moment — with or without a preview link — and a dialog: what is kept, the terms, and the
 * sign-in with Google that saves the page and opens the customer portal (`lib/save-web.ts`). The
 * page's "Get started" (hero, closing band) opens the same dialog through `saveDialog`. Mounted
 * by the shell for a `tryIt` build: a customer's own page is never saved from the page.
 *
 * Firebase is loaded when the dialog opens, never with the page (`prepareSignIn`): the Google
 * window opens only inside the tap that asks for it, and an anonymous reader of the landing
 * downloads none of it.
 */
export function SaveWeb() {
  const t = useTranslations("saveWeb");
  const auth = useTranslations("auth");
  const locale = useLocale();
  const shown = useShownConfig();
  const { user, prepareSignIn, signInWithGoogle, getIdToken } = useAuth();
  const open = useSyncExternalStore(saveDialog.subscribe, saveDialog.get, () => false);
  const [agreed, setAgreed] = useState(false);
  const [news, setNews] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("idle");
  // The Google window answers before React knows the visitor, and only a signed-in visitor has a
  // token to send: the newest `getIdToken` is read here, and `arrived` is called once it is theirs.
  const idToken = useRef(getIdToken);
  const signedIn = useRef(false);
  const arrived = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (open) void prepareSignIn();
  }, [open, prepareSignIn]);

  // Out of an app's built-in browser, where Google signs nobody in: the sign-in reopened this page
  // in the phone's real browser with `?startLogin=1` (`escapeInAppBrowser`). The visitor was
  // saving, so the dialog is where they go on. Only on the landing: the sign-in page reads the
  // same mark for itself.
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== localePath(locale) || !hasStartLoginParam()) return;
    clearStartLoginParam();
    saveDialog.open();
  }, [pathname, locale]);

  const send = useCallback(async (body: SaveBody) => {
    setStatus("working");
    const outcome = await sendSave({ idToken: () => idToken.current(), post, go: (url) => window.location.assign(url) }, body);
    // Saved: the portal is opening, and the action keeps waiting until this page is gone.
    if (outcome !== "saved") setStatus(outcome);
  }, []);

  useEffect(() => {
    idToken.current = getIdToken;
    signedIn.current = user !== null;
    if (!user) return;
    arrived.current?.();
    arrived.current = null;
    // Back from a sign-in that had to leave the page (a blocked window): the save put aside then
    // is finished now, in the dialog, so the visitor sees what is happening. Taken once — a page
    // that was merely opened signed in finds nothing. The return from Google is the event; the
    // save is its handler, not this render's state.
    const kept = pendingSave.take();
    if (!kept) return;
    saveDialog.open();
    queueMicrotask(() => void send(kept));
  }, [user, getIdToken, send]);

  const view = saveView(user !== null, agreed, status);

  async function act() {
    if (!view.enabled) return;
    const look = savedLook(lookOf(document.documentElement), brandTry.get());
    const body = saveBody(savedPage(shown, locale, textChanges.get(), look), locale, previewTokenFrom(window.location.search), news);
    if (user) return void send(body);
    setStatus("working");
    try {
      const outcome = await signInToSave({ signIn: signInWithGoogle, stash: pendingSave.put }, body);
      if (outcome === "signed-in") {
        if (!signedIn.current) await new Promise<void>((resolve) => (arrived.current = resolve));
        await send(body);
      } else if (outcome === "cancelled") setStatus("idle");
      // `redirecting`: the page is leaving for Google; the action keeps waiting.
      else if (outcome !== "redirecting") setStatus(outcome);
    } catch {
      setStatus("failed");
    }
  }

  return (
    <>
      <button
        type="button"
        data-save-web
        onClick={saveDialog.open}
        // In sight from the first moment and for the whole page, where an action is looked for:
        // the window's upper right, just under the header (its bar is full of the page's controls).
        // A phone's bar has no corner to spare, so there it hangs centred right under the header
        // (76px) and stays 36px tall: the hero's eyebrow starts at 116px. Never at the window's
        // foot: the hero's control pad stands there on the first screen, and the idea chat's
        // launcher in its corner.
        className="save-web-cta fixed left-1/2 top-[4.875rem] z-40 min-h-9 -translate-x-1/2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring sm:left-auto sm:right-4 sm:top-[5.5rem] sm:min-h-11 sm:translate-x-0 sm:px-6 lg:right-6"
      >
        {t("cta")}
      </button>
      <Dialog open={open} onOpenChange={(next) => (next ? saveDialog.open() : saveDialog.close())}>
        <DialogContent closeLabel={t("close")} data-save-dialog>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>

          <div className="mt-5 space-y-3 text-sm leading-relaxed">
            <p className="text-base font-medium text-foreground">{t("keepsLead")}</p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li>{t("keepsPage")}</li>
              <li>{t("keepsLink")}</li>
              <li>{t("keepsPictures")}</li>
            </ul>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
              <input
                type="checkbox"
                data-save-agree
                checked={agreed}
                onChange={(event) => setAgreed(event.currentTarget.checked)}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <span>
                {t.rich("termsAgree", {
                  terms: (words) => (
                    <a href={TERMS_URL} target="_blank" rel="noopener" className="underline underline-offset-2">
                      {words}
                    </a>
                  ),
                  privacy: (words) => (
                    <a href={PRIVACY_URL} target="_blank" rel="noopener" className="underline underline-offset-2">
                      {words}
                    </a>
                  ),
                })}
              </span>
            </label>
            {/* Asked for, never assumed: empty until the visitor ticks it themselves. */}
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
              <input
                type="checkbox"
                data-save-news
                checked={news}
                onChange={(event) => setNews(event.currentTarget.checked)}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <span>{t("news")}</span>
            </label>
          </div>

          <div className="mt-5 space-y-2">
            <button
              type="button"
              data-save-action
              disabled={!view.enabled}
              onClick={act}
              className="min-h-12 w-full rounded-full bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-60"
            >
              {view.busy ? t("working") : view.action === "save" ? t("save") : t("signIn")}
            </button>
            <p role="status" aria-live="polite" data-save-note={view.note ?? undefined} className="min-h-5 text-sm text-muted-foreground">
              {view.note === "blocked" && auth("popupBlocked")}
              {view.note === "escaping" && auth("inAppEscaping")}
              {view.note === "limit" && t("limit")}
              {view.note === "failed" && t("failed")}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
