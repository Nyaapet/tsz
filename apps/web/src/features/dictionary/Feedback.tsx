"use client";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUserStore } from "@/stores/user";
import { Flag, Plus } from "@/icons";
import { HttpError } from "@tsz/api-client";
import { randomUuid } from "@tsz/shared";
import type { DictionaryFeedback } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { api } from "@/lib/request";

type Target =
  | { term: string }
  | {
      entryId: string;
      publicationId: string;
      meaningId: string;
      label: string;
      examples: { id: string; label: string }[];
      recordings: { id: string; label: string }[];
    };
const reasons = {
  missing_meaning: "webDictionary:lookup_missing_meaning",
  definition: "webDictionary:lookup_definition",
  example: "webDictionary:lookup_example",
  audio: "webDictionary:lookup_audio"
} as const;
export function Feedback({ target }: { target: Target }) {
  const t = useWebText(webDictionary);
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const userId = useUserStore((s) => s.user?.id);
  const [stale, setStale] = useState(false);
  const [targetId, setTargetId] = useState("");
  const [sent, setSent] = useState(false);
  const [reason, setReason] = useState<keyof typeof reasons>("definition");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<DictionaryFeedback | null>(null);
  const missing = "term" in target;
  const title = t(
    missing ? "webDictionary:lookup_request" : "webDictionary:lookup_feedback"
  );
  const options = missing
    ? []
    : reason === "example"
      ? target.examples
      : reason === "audio"
        ? target.recordings
        : [];
  const activeId =
    options.length === 1
      ? options[0]?.id
      : options.find((o) => o.id === targetId)?.id;
  const needsTarget = reason === "example" || reason === "audio";
  async function submit() {
    if (busy || stale || (needsTarget && !activeId)) return;
    const body: DictionaryFeedback =
      attempt.current ??
      (missing
        ? {
            category: "missing_word",
            term: target.term,
            idempotency_key: randomUuid()
          }
        : {
            category: reason,
            entry_id: target.entryId,
            publication_id: target.publicationId,
            ...(reason !== "missing_meaning"
              ? { target_id: needsTarget ? activeId : target.meaningId }
              : {}),
            idempotency_key: randomUuid()
          });
    attempt.current = body;
    setBusy(true);
    setError("");
    try {
      await api.dictionary.feedback(body);
      setSent(true);
      setOpen(false);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 0;
      if (
        !missing &&
        (status === 409 ||
          (status === 404 && e instanceof HttpError && e.code === "not_found"))
      ) {
        setStale(true);
        attempt.current = null;
        setError(t("webDictionary:lookup_select_again"));
        return;
      }
      setError(
        t(
          status === 429
            ? "webDictionary:lookup_limited"
            : status === 404
              ? "webDictionary:lookup_unavailable"
              : status === 409
                ? "webDictionary:list_stale"
                : (status === 400 || status === 422) && missing
                  ? "webDictionary:lookup_invalid"
                  : "webDictionary:lookup_retry"
        )
      );
    } finally {
      setBusy(false);
    }
  }
  if (sent)
    return (
      <span role="status" className="text-sm text-success">
        {t("webDictionary:lookup_received")}
      </span>
    );
  return (
    <>
      <Button
        variant={missing ? "outline" : "ghost"}
        size={missing ? "default" : "compact"}
        className={missing ? "" : "text-foreground-muted"}
        onClick={() => setOpen(true)}
      >
        {missing ? (
          <Plus className="size-4" aria-hidden />
        ) : (
          <Flag className="size-4" aria-hidden />
        )}
        {title}
      </Button>
      {open && (
        <LibraryDialog
          title={title}
          busy={busy}
          onClose={() => setOpen(false)}
          sheet
        >
          <p className="text-sm text-foreground-muted">
            {t(
              missing
                ? "webDictionary:lookup_report_term"
                : "webDictionary:lookup_report_entry"
            )}
          </p>
          <p className="my-3 rounded-xl bg-muted px-4 py-3 font-semibold [overflow-wrap:anywhere]">
            {missing ? target.term : target.label}
          </p>
          {!missing && (
            <fieldset disabled={busy || stale}>
              {(Object.keys(reasons) as (keyof typeof reasons)[])
                .filter(
                  (r) =>
                    (target.examples.length || r !== "example") &&
                    (target.recordings.length || r !== "audio")
                )
                .map((r) => (
                  <label key={r} className="flex min-h-11 items-center gap-3">
                    <input
                      type="radio"
                      name="issue"
                      checked={reason === r}
                      onChange={() => {
                        setReason(r);
                        setTargetId("");
                        attempt.current = null;
                        setError("");
                      }}
                    />
                    {t(reasons[r])}
                  </label>
                ))}
            </fieldset>
          )}
          {reason === "audio" && (
            <p className="text-sm text-foreground-muted">
              {t("webDictionary:lookup_audio_scope")}
            </p>
          )}
          {needsTarget && (
            <fieldset disabled={busy} className="mt-2 border-t border-border">
              <legend className="text-sm text-foreground-muted">
                {t("webDictionary:lookup_report_target")}
              </legend>
              {options.map((o) => (
                <label key={o.id} className="flex min-h-11 items-center gap-3">
                  <input
                    type="radio"
                    name="location"
                    checked={activeId === o.id}
                    onChange={() => {
                      attempt.current = null;
                      setTargetId(o.id);
                    }}
                  />
                  {o.label}
                </label>
              ))}
            </fieldset>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <Button
              disabled={busy}
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              {t("webDictionary:cancel")}
            </Button>
            {stale && !missing ? (
              <Button
                onClick={() => {
                  setOpen(false);
                  setStale(false);
                  setError("");
                  setTargetId("");
                  void client.invalidateQueries({
                    queryKey: ["dictionary", userId, "entry", target.entryId]
                  });
                }}
              >
                {t("webDictionary:lookup_refresh")}
              </Button>
            ) : (
              <Button
                disabled={busy || (needsTarget && !activeId)}
                onClick={() => void submit()}
              >
                {t(
                  busy
                    ? "webDictionary:lookup_wait"
                    : "webDictionary:lookup_confirm"
                )}
              </Button>
            )}
          </div>
        </LibraryDialog>
      )}
    </>
  );
}
