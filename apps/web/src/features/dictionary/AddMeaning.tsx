"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { BookPlus, CheckCircle2, Plus } from "@/icons";
import { HttpError } from "@tsz/api-client";
import { randomUuid } from "@tsz/shared";
import type {
  CreateWordlist,
  Wordlist,
  WordlistEntry,
  WordlistMeaning
} from "@tsz/types";
import { Button, Input } from "@nyaapet/ui/components";
import {
  LibraryDialog,
  DialogScrollBody
} from "@/features/wordlist/components/LibraryDialog";
import { wordListKeys } from "@/features/wordlist/hooks/useWordLists";
import type { WordlistSave } from "@/features/wordlist/pending-save";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import {
  meaningItem,
  planMeaning,
  savedMeaning,
  selectableDefinitions
} from "./meaning";

type Props = {
  entry: WordlistEntry;
  meaning: WordlistMeaning;
  selectedId?: string;
};
export function AddMeaning({ entry, meaning, selectedId }: Props) {
  const t = useWebText(webDictionary);
  const userId = useUserStore((s) => s.user?.id);
  const [open, setOpen] = useState(false);
  const options = selectableDefinitions(meaning);
  if (!userId) return null;
  if (!options.length)
    return (
      <span className="text-xs text-foreground-muted">
        {t("webDictionary:add_unavailable")}
      </span>
    );
  return (
    <>
      <Button
        size="compact"
        variant="ghost"
        className="text-primary"
        onClick={() => setOpen(true)}
      >
        <BookPlus aria-hidden className="size-4" />
        {t("webDictionary:add_meaning")}
      </Button>
      {open && (
        <Picker
          key={userId + entry.publication_id + meaning.id}
          userId={userId}
          entry={entry}
          options={options}
          initial={options.find((d) => d.id === selectedId)?.id ?? ""}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

// Keep just the unresolved creation, never a copy of an existing personal list.
function creation(
  entry: WordlistEntry,
  choice: string,
  name: string,
  key: string
): CreateWordlist {
  return {
    name,
    idempotency_key: key,
    items: [{ ...meaningItem(entry, [choice]), private_note: "" }]
  };
}
function pendingCreation(
  key: string,
  entry: WordlistEntry,
  options: ReturnType<typeof selectableDefinitions>
) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    const pending = JSON.parse(raw);
    if (
      typeof pending?.name === "string" &&
      typeof pending.key === "string" &&
      options.some((d) => d.id === pending.choice)
    ) {
      return {
        choice: String(pending.choice),
        body: creation(entry, pending.choice, pending.name, pending.key)
      };
    }
  } catch {
    /* Storage failure should not prevent reading a word. */
  }
}

type Step =
  | { type: "choose" }
  | { type: "new" }
  | {
      type: "confirm";
      request: WordlistSave;
      before: string[];
      after: string[];
      name: string;
    }
  | { type: "retry"; request: WordlistSave }
  | { type: "check"; id: string }
  | { type: "done"; list: Wordlist; duplicate: boolean };
function Picker({
  userId,
  entry,
  options,
  initial,
  close
}: {
  userId: string;
  entry: WordlistEntry;
  options: ReturnType<typeof selectableDefinitions>;
  initial: string;
  close: () => void;
}) {
  const t = useWebText(webDictionary);
  const client = useQueryClient();
  const storageKey = `tsz:dictionary:create:${userId}:${entry.entry_id}:${entry.publication_id}:${options[0]!.id}`;
  const [pending] = useState(() => pendingCreation(storageKey, entry, options));
  const [step, setStep] = useState<Step>(
    pending
      ? { type: "retry", request: { kind: "create", body: pending.body } }
      : { type: "choose" }
  );
  const [name, setName] = useState("");
  const [choice, setChoice] = useState(pending?.choice ?? initial);
  const [error, setError] = useState(
    pending
      ? t("webDictionary:lookup_pending_create", { name: pending.body.name })
      : ""
  );
  function forgetCreate() {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      /* A committed write can still be verified. */
    }
  }
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const current = () => useUserStore.getState().user?.id === userId;
  const lists = useInfiniteQuery({
    queryKey: [...wordListKeys.mine(userId), "dictionary-drafts"],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      api.wordList.mine({ page: pageParam, page_size: 50 }, { signal }),
    getNextPageParam: ({ pagination: p }) =>
      p.page < p.total_pages ? p.page + 1 : undefined,
    enabled: step.type === "choose"
  });
  const drafts =
    lists.data?.pages
      .flatMap((p) => p.items)
      .filter((l) => l.owner_user_id === userId && l.state === "draft") ?? [];
  function reset() {
    setStep({ type: "choose" });
    setError("");
  }
  async function run(action: () => Promise<void>) {
    if (active.current || !current()) return;
    active.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(t("webDictionary:list_failed"));
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  async function verify(id: string) {
    if (!current()) return;
    try {
      const snapshot = await api.wordList.edit(id);
      if (!current()) return;
      if (
        snapshot.wordlist.owner_user_id !== userId ||
        snapshot.wordlist.id !== id ||
        !savedMeaning(snapshot, entry, choice)
      ) {
        forgetCreate();
        reset();
        setError(t("webDictionary:list_stale"));
        return;
      }
      forgetCreate();
      setStep({ type: "done", list: snapshot.wordlist, duplicate: false });
      void client.invalidateQueries({ queryKey: wordListKeys.all });
    } catch {
      setStep({ type: "check", id });
      setError(t("webDictionary:list_readback"));
    }
  }
  async function save(request: WordlistSave) {
    if (!current()) return;
    if (request.kind === "create") {
      try {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({
            name: request.body.name,
            key: request.body.idempotency_key,
            choice
          })
        );
      } catch {
        setError(t("webDictionary:lookup_no_storage"));
        return;
      }
    }
    try {
      const list =
        request.kind === "create"
          ? await api.wordList.create(request.body)
          : await api.wordList.update(request.id, request.body);
      await verify(list.id);
    } catch (e) {
      if (e instanceof HttpError && e.status < 500 && e.status !== 408) {
        if (request.kind === "create") forgetCreate();
        reset();
        setError(
          t(
            e.status === 409
              ? "webDictionary:list_stale"
              : e.status === 400
                ? "webDictionary:list_conflict"
                : "webDictionary:list_invalid"
          )
        );
      } else {
        setStep({ type: "retry", request });
        setError(t("webDictionary:list_unknown"));
      }
    }
  }
  async function add(id: string) {
    const [snapshot, availability, detail] = await Promise.all([
      api.wordList.edit(id),
      api.wordList.myAvailability(id),
      api.wordList.myDetail(id)
    ]);
    if (!current()) return;
    const list = snapshot.wordlist;
    if (
      detail.practice_expires_at ||
      availability.unavailable_count > 0 ||
      list.id !== id ||
      availability.revision !== list.revision
    ) {
      setError(t("webDictionary:list_invalid"));
      return;
    }
    const plan = planMeaning(snapshot, entry, choice, userId);
    if (plan.kind === "duplicate") {
      setStep({ type: "done", list, duplicate: true });
      return;
    }
    if (!("items" in plan)) {
      setError(
        t(
          plan.kind === "stale"
            ? "webDictionary:list_stale"
            : plan.kind === "full"
              ? "webDictionary:list_full"
              : "webDictionary:list_invalid"
        )
      );
      return;
    }
    const request: WordlistSave = {
      kind: "update",
      id,
      body: {
        idempotency_key: randomUuid(),
        expected_revision: list.revision,
        content: { name: list.name, items: plan.items },
        note_updates: []
      }
    };
    if (plan.kind === "confirm") {
      setStep({
        type: "confirm",
        request,
        before: plan.before,
        after: plan.after,
        name: list.name
      });
      return;
    }
    await save(request);
  }
  const selected = options.find((d) => d.id === choice);
  const title = t("webDictionary:add_meaning");
  return (
    <LibraryDialog title={title} onClose={close} busy={busy} sheet fitKeyboard>
      <DialogScrollBody label={entry.label}>
        <div className="rounded-xl bg-muted px-4 py-3">
          <b className="tsz-words text-lg" lang="en">
            {entry.label}
          </b>
          {step.type === "choose" && (!initial || options.length > 1) ? (
            <fieldset className="mt-2" disabled={busy}>
              <legend className="text-sm text-foreground-muted">
                {t("webDictionary:choose_definition")}
              </legend>
              {options.map((d) => (
                <label
                  key={d.id}
                  className="flex min-h-11 cursor-pointer items-center gap-2"
                >
                  <input
                    type="radio"
                    name="definition"
                    checked={d.id === choice}
                    onChange={() => setChoice(d.id)}
                  />
                  {d.texts[0]!.content.text}
                  <small>{d.level}</small>
                </label>
              ))}
            </fieldset>
          ) : (
            <p>{selected?.texts[0]?.content.text}</p>
          )}
        </div>
        {error && (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        {busy && <p role="status">{t("webDictionary:list_busy")}</p>}
        {step.type === "choose" && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                {t("webDictionary:choose_list")}
              </h3>
              <Button
                variant="ghost"
                size="compact"
                disabled={busy || !selected}
                onClick={() => {
                  setStep({ type: "new" });
                  setError("");
                }}
              >
                <Plus className="size-4" aria-hidden />
                {t("webDictionary:new_list")}
              </Button>
            </div>
            {lists.isPending ? (
              <p role="status">{t("webDictionary:list_busy")}</p>
            ) : (
              drafts.map((l) => (
                <Button
                  key={l.id}
                  variant="outline"
                  disabled={busy || !selected}
                  className="h-auto min-h-12 w-full justify-between whitespace-normal text-left"
                  onClick={() => void run(() => add(l.id))}
                >
                  <span className="min-w-0 break-words">{l.name}</span>
                  <span className="text-foreground-muted tabular-nums">
                    {l.item_count}
                  </span>
                </Button>
              ))
            )}
            {lists.isError ? (
              <div role="alert">
                {t("webDictionary:list_failed")}{" "}
                <Button
                  variant="link"
                  onClick={() =>
                    void (lists.isFetchNextPageError
                      ? lists.fetchNextPage()
                      : lists.refetch())
                  }
                >
                  {t("webDictionary:retry")}
                </Button>
              </div>
            ) : (
              !lists.isPending &&
              !drafts.length && <p>{t("webDictionary:no_drafts")}</p>
            )}
            {lists.hasNextPage && !lists.isFetchNextPageError && (
              <Button
                disabled={lists.isFetching || busy}
                variant="link"
                onClick={() => void lists.fetchNextPage()}
              >
                {t("webDictionary:more_lists")}
              </Button>
            )}
          </div>
        )}
        {step.type === "new" && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim() && selected)
                void run(() =>
                  save({
                    kind: "create",
                    body: creation(entry, choice, name.trim(), randomUuid())
                  })
                );
            }}
          >
            <label className="block text-sm">
              {t("webDictionary:list_name")}
              <Input
                className="mt-2"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                disabled={busy}
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={reset}
                disabled={busy}
              >
                {t("webDictionary:cancel")}
              </Button>
              <Button type="submit" disabled={!name.trim() || busy}>
                {t("webDictionary:create_and_add")}
              </Button>
            </div>
          </form>
        )}
        {step.type === "confirm" && (
          <>
            <h3 className="font-semibold">{step.name}</h3>
            <div>
              <p className="text-sm text-foreground-muted">
                {t("webDictionary:existing")}
              </p>
              {step.before.join("、") || t("webDictionary:no_selected")}
            </div>
            <div>
              <p className="text-sm text-foreground-muted">
                {t("webDictionary:will_select")}
              </p>
              <p>{step.after.join("、")}</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button disabled={busy} variant="ghost" onClick={reset}>
                {t("webDictionary:cancel")}
              </Button>
              <Button
                disabled={busy}
                onClick={() => void run(() => save(step.request))}
              >
                {t("webDictionary:confirm_add")}
              </Button>
            </div>
          </>
        )}
        {step.type === "retry" && (
          <Button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (step.request.kind === "update") {
                  const snapshot = await api.wordList.edit(step.request.id);
                  if (!current()) return;
                  if (savedMeaning(snapshot, entry, choice)) {
                    void client.invalidateQueries({
                      queryKey: wordListKeys.all
                    });
                    setStep({
                      type: "done",
                      list: snapshot.wordlist,
                      duplicate: false
                    });
                    return;
                  }
                }
                await save(step.request);
              })
            }
          >
            {t("webDictionary:retry")}
          </Button>
        )}
        {step.type === "check" && (
          <Button
            disabled={busy}
            onClick={() => void run(() => verify(step.id))}
          >
            {t("webDictionary:list_verify")}
          </Button>
        )}
        {step.type === "done" && (
          <>
            <p className="flex items-center gap-2 font-semibold" role="status">
              <CheckCircle2
                className="size-5 shrink-0 text-success"
                aria-hidden
              />
              {t(
                step.duplicate
                  ? "webDictionary:list_duplicate"
                  : "webDictionary:list_saved",
                { name: step.list.name }
              )}
            </p>
            <p className="text-sm text-foreground-muted">
              {t("webDictionary:practice_note")}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={close}>
                {t("webDictionary:continue_lookup")}
              </Button>
              <Button asChild variant="outline">
                <Link href={`/account/wordlists/${step.list.id}`}>
                  {t("webDictionary:view_list")}
                </Link>
              </Button>
              <Button asChild>
                <Link
                  href={`/student/practice/new?wordlist=${step.list.id}&source=owned`}
                >
                  {t("webDictionary:practice_list")}
                </Link>
              </Button>
            </div>
          </>
        )}
      </DialogScrollBody>
    </LibraryDialog>
  );
}
