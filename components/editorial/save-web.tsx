"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useShownConfig } from "@/hooks/use-content";
import { clearStartLoginParam, hasStartLoginParam } from "@/lib/auth-browser";
import { brandTry } from "@/lib/brand-try";
import { previewTokenFrom } from "@/lib/customer-texts";
import { getDemoSlug } from "@/lib/demo-slug";
import { galleryStore, savedGallery, toUpload, type SavedGallery } from "@/lib/gallery";
import { localePath } from "@/lib/locale-routing";
import { lookOf } from "@/lib/look-tour";
import { picturesFor } from "@/lib/save-pictures";
import { tryPictures } from "@/lib/try-pictures";
import { heroArrange } from "@/lib/hero-arrange";
import { visualEdits } from "@/lib/visual-edits";
import { mapPlace } from "@/lib/map-place";
import {
  PRIVACY_URL,
  TERMS_URL,
  isSaveWebRequest,
  pendingSave,
  saveApiUrl,
  saveBody,
  saveDialog,
  saveView,
  saveRequest,
  saveRoute,
  savedLook,
  savedPage,
  sendSave,
  sendVersion,
  signInToSave,
  textChanges,
  versionBody,
  versionSave,
  withPreview,
  type SaveBody,
  type SavePictures,
  type SaveStatus,
  type VersionBody,
} from "@/lib/save-web";

/**
 * The gallery's photos (`lib/gallery.ts`): those that live in this browser go up into the visitor's
 * own folder — Storage is loaded only now, for a page that has some — and every photo on the page
 * is named by its stored address. A page with no photos, or a build with no demo slug (no folder
 * to write), sends none.
 */
async function uploadGallery(cardCount: number): Promise<SavedGallery | null> {
  const slug = getDemoSlug();
  if (!slug) return null;
  if (toUpload(galleryStore.get()).length > 0) {
    const upload = await import("@/lib/gallery-upload");
    galleryStore.uploaded(await upload.uploadGallery(galleryStore.get(), slug));
  }
  return savedGallery(galleryStore.get(), cardCount);
}

async function post(idToken: string, body: SaveBody | VersionBody): Promise<{ status: number; body: unknown }> {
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
  const { user, loading, prepareSignIn, signInWithGoogle, getIdToken } = useAuth();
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

  // "My brand"'s picture and logo (founder, 2026-12-02: they are saved with the web) are made
  // ready while the dialog is read: the Google window must open inside the tap, so the tap awaits
  // nothing. `ready` holds them once they are; the save waits for them only after the sign-in.
  const pictures = useRef<Promise<SavePictures> | null>(null);
  const ready = useRef<SavePictures | undefined>(undefined);
  useEffect(() => {
    if (!open) return;
    ready.current = undefined;
    const made = picturesFor(brandTry.get());
    pictures.current = made;
    void made.then((done) => {
      if (pictures.current === made) ready.current = done;
    });
  }, [open]);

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

  // tokenwise.sk's project chat opened this page in a new tab; its "Sign in with Google to save"
  // asks this tab for the dialog rather than loading the page again, which would lose the edits.
  useEffect(() => {
    const ask = (event: MessageEvent) => {
      if (isSaveWebRequest(event.data, event.origin, window.location.origin)) saveRequest.ask();
    };
    window.addEventListener("message", ask);
    return () => window.removeEventListener("message", ask);
  }, []);

  // The header's sign-in figure (a signed-out visitor) leads to the same dialog, not to the
  // template's own sign-in page (founder, 2026-12-02). Caught before Next's link acts on it.
  useEffect(() => {
    if (user) return;
    const figure = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[data-shared-control='user']") : null;
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      saveDialog.open();
    };
    document.addEventListener("click", figure, true);
    return () => document.removeEventListener("click", figure, true);
  }, [user]);

  // The cards a photo may fill: the features the page shows in the language on screen.
  const cardCount = shown.content[locale]?.landing?.features?.length ?? 0;
  const send = useCallback(
    async (body: SaveBody) => {
      setStatus("working");
      const outcome = await sendSave(
        { idToken: () => idToken.current(), upload: () => uploadGallery(cardCount), post, go: (url) => window.location.assign(url) },
        body
      );
      // Saved: the portal is opening, and the action keeps waiting until this page is gone.
      if (outcome !== "saved") setStatus(outcome);
    },
    [cardCount]
  );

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

  // A new version of the customer's own web (founder, 2026-12-03): back from the portal, signed
  // in, the customer is not asked again — the page is saved at once at a new link, the previous one
  // stays under "Earlier webs", and the customer stays here with "Saved ✓". The factory decides
  // whose web it is; a web that is not theirs (or no agreement on record) opens the dialog after all.
  const saveVersion = useEffectEvent(async (preview: string) => {
    if (versionSave.get().status === "working") return;
    versionSave.set({ status: "working" });
    const look = savedLook(lookOf(document.documentElement), brandTry.get(), tryPictures.get(), heroArrange.toSave(), visualEdits.toSave(), mapPlace.toSave());
    const page = savedPage(shown, locale, textChanges.get(), look);
    const sent = await picturesFor(brandTry.get()).catch(() => undefined);
    const outcome = await sendVersion(
      { idToken: () => getIdToken(), upload: () => uploadGallery(cardCount), post },
      versionBody(page, locale, preview, sent)
    );
    if (outcome.status === "dialog") {
      versionSave.set({ status: "idle" });
      saveDialog.open();
    } else if (outcome.status === "saved") {
      window.history.replaceState(null, "", withPreview(window.location.href, outcome.preview));
      versionSave.set({ status: "saved", portal: outcome.portal });
    } else versionSave.set({ status: outcome.status });
  });

  // A click on the page's action: decided once the page knows whether somebody is signed in.
  const asked = useRef(false);
  const decide = useEffectEvent(() => {
    if (loading) {
      asked.current = true;
      return;
    }
    const preview = previewTokenFrom(window.location.search);
    if (saveRoute(user !== null, preview) === "version" && preview) void saveVersion(preview);
    else saveDialog.open();
  });
  useEffect(() => {
    saveRequest.handle(() => decide());
    return () => saveRequest.handle(null);
  }, []);
  useEffect(() => {
    if (loading || !asked.current) return;
    asked.current = false;
    decide();
  }, [loading]);

  const view = saveView(user !== null, agreed, status);

  async function act() {
    if (!view.enabled) return;
    const look = savedLook(lookOf(document.documentElement), brandTry.get(), tryPictures.get(), heroArrange.toSave(), visualEdits.toSave(), mapPlace.toSave());
    const page = savedPage(shown, locale, textChanges.get(), look);
    const preview = previewTokenFrom(window.location.search);
    const body = (sent: SavePictures | undefined) => saveBody(page, locale, preview, news, sent);
    // The pictures, once they are ready: a sign-in never waits for them, a save always does.
    const withPictures = async () => body(ready.current ?? (await pictures.current?.catch(() => undefined)) ?? undefined);
    if (user) {
      setStatus("working");
      return void send(await withPictures());
    }
    setStatus("working");
    try {
      const outcome = await signInToSave({ signIn: signInWithGoogle, stash: pendingSave.put }, body(ready.current));
      if (outcome === "signed-in") {
        if (!signedIn.current) await new Promise<void>((resolve) => (arrived.current = resolve));
        await send(await withPictures());
      } else if (outcome === "cancelled") setStatus("idle");
      // `redirecting`: the page is leaving for Google; the action keeps waiting.
      else if (outcome !== "redirecting") setStatus(outcome);
    } catch {
      setStatus("failed");
    }
  }

  return (
    <>
      {/* The action is the hero's and the closing band's (founder, 2026-12-02: "Save this web"
          where "Get started" stood, a little larger); it floated in the window's upper right
          from 2026-12-01. */}
      <VersionNote />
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
              {view.note === "failed" && t("failed")}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * What a new version's save says (2026-12-03), at the window's foot: saving, then "Saved ✓" with
 * the way back to the portal — the customer stays on the page and goes on changing it — or what
 * went wrong. Nothing while nothing is happening.
 */
function VersionNote() {
  const t = useTranslations("saveWeb");
  const state = useSyncExternalStore(versionSave.subscribe, versionSave.get, () => ({ status: "idle" as const }));
  if (state.status === "idle") return null;
  return (
    <div
      role="status"
      aria-live="polite"
      data-save-version={state.status}
      className="fixed inset-x-4 bottom-6 z-[95] mx-auto flex max-w-xl [html[data-visual-editor-device]_&]:bottom-[var(--visual-editor-panel-bottom)] flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl border border-border bg-card px-5 py-3 text-sm text-card-foreground shadow-lg"
    >
      <span>
        {state.status === "working" && t("versionWorking")}
        {state.status === "saved" && t("versionSaved")}
        {state.status === "failed" && t("failed")}
      </span>
      {state.status === "saved" && (
        <a href={state.portal} data-save-portal className="font-semibold underline underline-offset-2">
          {t("backToPortal")}
        </a>
      )}
      {state.status !== "working" && (
        <button
          type="button"
          onClick={() => versionSave.set({ status: "idle" })}
          aria-label={t("close")}
          className="min-h-9 min-w-9 rounded-full text-muted-foreground hover:text-foreground"
        >
          ×
        </button>
      )}
    </div>
  );
}
