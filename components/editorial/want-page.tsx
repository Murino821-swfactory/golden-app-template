"use client";

import { useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { brandTry } from "@/lib/brand-try";
import { customerTexts, previewApiUrl, previewTokenFrom } from "@/lib/customer-texts";
import { lookOf } from "@/lib/look-tour";
import {
  CLAUDE_PLUGINS_URL,
  PLUGIN_FILE_NAME,
  PRIVACY_URL,
  TERMS_URL,
  savedAnswer,
  savedLook,
  textChanges,
  wantBody,
  wantView,
  type WantStatus,
  type WantStep,
} from "@/lib/want-page";
import { cn } from "@/lib/utils";

const STEPS: readonly WantStep[] = [1, 2, 3];
const STEP_LABEL = { 1: "stepInfo", 2: "stepTerms", 3: "stepInstall" } as const;

/**
 * "Want this page" on a customer's preview (founder, 2026-11-27 and 2026-11-29): one action over
 * the golden demo opened from a preview link, and a wizard of three steps — what the customer
 * gets, the terms, and the install into their own Claude (`lib/want-page.ts`). It shows only while
 * the page wears a customer's words (`customerTexts`), so the golden demo itself never offers it.
 * Mounted by the shell for a `tryIt` build.
 */
export function WantPage() {
  const t = useTranslations("wantPage");
  const locale = useLocale();
  const shown = useSyncExternalStore(customerTexts.subscribe, customerTexts.get, () => null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<WantStep>(1);
  const [agreed, setAgreed] = useState(false);
  const [status, setStatus] = useState<WantStatus>("idle");
  const [skipped, setSkipped] = useState(0);
  if (!shown) return null;

  const view = wantView(step, agreed, status);

  async function install() {
    const token = previewTokenFrom(window.location.search);
    if (!token || !shown) return;
    setStatus("saving");
    try {
      const look = savedLook(lookOf(document.documentElement), brandTry.get());
      const response = await fetch(previewApiUrl(token), {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(wantBody(shown, locale, textChanges.get(), look)),
      });
      const answer = response.ok ? savedAnswer(await response.json()) : null;
      if (!answer) throw new Error(String(response.status));
      setSkipped(answer.skipped);
      // The plugin is built from what was just saved. Fetched first, so a refusal (a limit, a
      // build that failed) is said here instead of being saved to disk as `tokenwise.plugin`.
      const plugin = await fetch(answer.plugin, { cache: "no-store" });
      if (!plugin.ok) throw new Error(String(plugin.status));
      const file = URL.createObjectURL(await plugin.blob());
      const link = document.createElement("a");
      link.href = file;
      link.download = PLUGIN_FILE_NAME;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(file), 60_000);
      setStatus("saved");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <>
      <button
        type="button"
        data-want-page
        onClick={() => {
          setStep(1);
          setOpen(true);
        }}
        // Never at the window's foot: the hero's control pad stands there on the first screen, and
        // the idea chat's launcher in its corner. From 640px it sits in the header's band beside
        // tokenwise.sk's logo (122px), where the bar is empty; a phone's bar has no room, so there
        // it hangs just under the header (76px), above the hero's eyebrow.
        className="want-page-cta fixed left-1/2 top-20 z-40 min-h-9 -translate-x-1/2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring sm:left-[10.5rem] sm:top-3.5 sm:min-h-11 sm:translate-x-0 sm:px-5"
      >
        {t("cta")}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t("close")} data-want-wizard data-step={view.step}>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>

          <ol className="mt-4 grid grid-cols-3 gap-2 text-xs" aria-label={t("stepsLabel")}>
            {STEPS.map((n) => (
              <li
                key={n}
                data-want-step={n}
                aria-current={n === view.step ? "step" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1.5",
                  n === view.step ? "border-primary text-foreground" : "border-border text-muted-foreground"
                )}
              >
                <span className="font-semibold tabular-nums">{n < view.step ? <Check className="size-3.5" aria-hidden /> : n}</span>
                <span className="truncate">{t(STEP_LABEL[n])}</span>
              </li>
            ))}
          </ol>

          <div className="mt-5 space-y-3 text-sm leading-relaxed" data-want-body>
            {view.step === 1 && (
              <>
                <p className="text-base font-medium text-foreground">{t("infoLead")}</p>
                <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                  <li>{t("infoPlugin")}</li>
                  <li>{t("infoAsk")}</li>
                  <li>{t("infoFree")}</li>
                </ul>
              </>
            )}
            {view.step === 2 && (
              <>
                <p className="text-base font-medium text-foreground">{t("termsLead")}</p>
                <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                  <li>{t("termsSaved")}</li>
                  <li>{t("termsPublic")}</li>
                  <li>{t("termsPictures")}</li>
                </ul>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
                  <input
                    type="checkbox"
                    data-want-agree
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
              </>
            )}
            {view.install && (
              <>
                <ol className="list-decimal space-y-1.5 pl-5">
                  <li>{t("installDownload")}</li>
                  <li>{t("installUpload")}</li>
                  <li>{t("installAsk")}</li>
                </ol>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                  <button
                    type="button"
                    data-want-download
                    disabled={!view.downloadEnabled}
                    onClick={install}
                    className="min-h-11 flex-1 rounded-full bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-60"
                  >
                    {status === "saving" ? t("saving") : t("download")}
                  </button>
                  <a
                    href={CLAUDE_PLUGINS_URL}
                    target="_blank"
                    rel="noopener"
                    data-want-claude
                    className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-border px-5 font-semibold"
                  >
                    {t("openClaude")}
                  </a>
                </div>
                <p role="status" aria-live="polite" data-want-note={view.note ?? undefined} className="min-h-5 text-muted-foreground">
                  {view.note === "saved" && t("saved")}
                  {view.note === "failed" && t("failed")}
                  {view.note === "saved" && skipped > 0 && <> {t("skipped", { count: skipped })}</>}
                </p>
              </>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            {view.back ? (
              <button type="button" data-want-back onClick={() => setStep((view.step - 1) as WantStep)} className="min-h-11 rounded-full px-4 text-sm font-medium text-muted-foreground hover:text-foreground">
                {t("back")}
              </button>
            ) : (
              <span />
            )}
            {view.next && (
              <button
                type="button"
                data-want-next
                disabled={!view.nextEnabled}
                onClick={() => setStep((view.step + 1) as WantStep)}
                className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {view.next === "agree" ? t("agree") : t("continue")}
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
