"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUuid } from "@tsz/shared";
import type {
  ClassConfirmation,
  LibrarySelectionInput,
  SourceEdit,
  TeacherClass,
  Wordlist
} from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { Pager } from "@/features/shell/Page";
import { wordListKeys } from "@/features/wordlist/hooks/useWordLists";
import { SearchField } from "@/features/shell/SearchField";
import {
  DialogScrollBody,
  LibraryDialog
} from "@/features/wordlist/components/LibraryDialog";
import { localText, webErrorText } from "@/i18n/catalog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { httpStatus, Load, Problem, useRefresh, hint } from "./classroom-ui";
import { useCurrentSession, useSearch } from "./shared";

const size = 12;
type Target = Pick<TeacherClass, "id" | "name" | "code">;
type Addition = {
  input: SourceEdit & ClassConfirmation;
  count: number;
  members: number;
  privateCount: number;
};
type Row = {
  room: Target;
  addition?: Addition;
  error?: unknown;
  done?: boolean;
  authorized?: boolean;
  full?: boolean;
};

function match(room: TeacherClass, count: number) {
  const matched = room.matched_wordlist_count ?? 0;
  const add = count - matched;
  const full = room.wordlist_count + add > 100;
  return { matched, add, full, readOnly: !add || full };
}

async function prepare(room: Target, ids: string[]): Promise<Row> {
  try {
    // 班级保存接口接收完整集合。只能在最新版本的末尾追加，不能从勾选框重建已有集合。
    const current = await api.teacherClasses.sources(room.id);
    const existing = current.items.map((w) => w.id);
    const missing = ids.filter((id) => !existing.includes(id));
    if (!missing.length) return { room };
    if (existing.length + missing.length > 100) return { room, full: true };
    const input = {
      revision: current.revision,
      wordlist_ids: [...existing, ...missing],
      refresh_ids: []
    };
    const preview = await api.teacherClasses.previewSources(room.id, input);
    return {
      room,
      addition: {
        count: missing.length,
        members: preview.member_count,
        privateCount: Math.max(
          0,
          preview.private_count -
            current.items.filter((w) => w.is_private).length
        ),
        input: {
          ...input,
          fingerprint: preview.fingerprint,
          idempotency_key: randomUuid()
        }
      }
    };
  } catch (error) {
    return { room, error };
  }
}

export default function AddToClassesDialog({
  userId,
  source,
  onClose
}: {
  userId: string;
  source:
    | { name: string; input: LibrarySelectionInput }
    | { name: string; wordlist: Wordlist };
  onClose: () => void;
}) {
  const t = useWebText(webClass);
  const current = useCurrentSession(userId);
  const refresh = useRefresh(userId);
  const client = useQueryClient();
  const { input, change, q, page, setPage, waiting } = useSearch();
  const [selected, setSelected] = useState<Target[]>([]);
  const [rows, setRows] = useState<Row[]>();
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const expansion = useQuery({
    queryKey: ["class-selection", userId, source],
    queryFn: async ({ signal }) => {
      if ("wordlist" in source) return [source.wordlist];
      try {
        return (
          await api.teacherClasses.wordlistSelection(source.input, { signal })
        ).wordlists;
      } catch (error) {
        if (httpStatus(error) === 409 && !signal.aborted) {
          await client.invalidateQueries({
            queryKey: wordListKeys.mine(userId)
          });
        }
        throw error;
      }
    },
    retry: false,
    staleTime: Infinity,
    gcTime: 0
  });
  const lists = expansion.data ?? [];
  const ids = lists.map((w) => w.id);
  const classes = useQuery({
    queryKey: ["teacher-classes", userId, "matches", ids, q, page],
    queryFn: ({ signal }) =>
      api.teacherClasses.wordlistMatches(
        { wordlist_ids: ids },
        { q, page, page_size: size },
        { signal }
      ),
    enabled: !!ids.length && !waiting && !rows,
    gcTime: 0,
    retry: false
  });
  if (classes.data && !rows && selected.length) {
    const unavailable = new Set(
      classes.data.items
        .filter((room) => match(room, ids.length).readOnly)
        .map((room) => room.id)
    );
    const remaining = selected.filter((room) => !unavailable.has(room.id));
    if (remaining.length !== selected.length) setSelected(remaining);
  }
  async function preview() {
    setBusy(true);
    const next: Row[] = [];
    for (const room of selected) {
      if (!current()) return;
      next.push(await prepare(room, ids));
    }
    if (current()) {
      setRows(next);
      setBusy(false);
    }
  }
  async function save() {
    if (!rows || busy) return;
    setBusy(true);
    const next = rows.slice();
    for (const [i, row] of rows.entries()) {
      if (!current()) return;
      if (row.done || !row.addition) continue;
      try {
        await api.teacherClasses.saveSources(row.room.id, row.addition.input);
        next[i] = { room: row.room, done: true };
      } catch (error) {
        // 结果未知的请求重用原指纹与幂等键；明确拒绝后必须重新预览。
        const status = httpStatus(error);
        next[i] =
          status >= 400 && status < 500 && status !== 429
            ? { room: row.room, error }
            : { ...row, error };
      }
      if (current()) setRows([...next]);
    }
    if (current()) {
      setSubmitted(true);
      setBusy(false);
      void refresh();
    }
  }
  async function reload(row: Row) {
    setBusy(true);
    const updated = await prepare(row.room, ids);
    if (current()) {
      setRows((old) => old?.map((r) => (r === row ? updated : r)));
      setBusy(false);
    }
  }
  const pending = rows?.filter((r) => r.addition && !r.done) ?? [];
  const allowed =
    pending.length > 0 &&
    pending.every((r) => !r.addition?.privateCount || r.authorized);
  return (
    <LibraryDialog
      title={t("webClass:add_to_classes")}
      fitKeyboard
      busy={busy}
      onClose={onClose}
    >
      <p className="mb-3 break-words text-sm font-medium">
        {source.name}
        {ids.length > 0 && ` · ${t("webClass:list_count", { n: ids.length })}`}
      </p>
      {!rows && !expansion.isError && (
        <SearchField
          aria-label={t("webClass:search")}
          placeholder={t("webClass:search")}
          maxLength={100}
          value={input}
          onValueChange={change}
          disabled={busy}
          className="mb-3 [&_input]:text-base"
        />
      )}
      <DialogScrollBody label={t("webClass:targets")}>
        {rows ? (
          rows.map((row) => {
            const { room, addition } = row;
            return (
              <section
                key={room.id}
                className="space-y-2 border-b border-border/60 pb-3 text-sm"
              >
                <h3 className="font-medium">
                  {room.name} · {room.code}
                </h3>
                {row.done ? (
                  <p role="status" className="text-success">
                    {t("webClass:add_success")}
                  </p>
                ) : addition ? (
                  <>
                    <p className={hint}>
                      {t("webClass:add_impact", {
                        n: addition.count,
                        members: addition.members
                      })}
                    </p>
                    {addition.privateCount > 0 && (
                      <label className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          className="mt-0.5 size-4 shrink-0 accent-primary"
                          disabled={busy}
                          checked={!!row.authorized}
                          onChange={() =>
                            setRows(
                              rows.map((r) =>
                                r === row
                                  ? { ...r, authorized: !r.authorized }
                                  : r
                              )
                            )
                          }
                        />
                        {t("webClass:private_grant", {
                          name: room.name,
                          n: addition.privateCount
                        })}
                      </label>
                    )}
                  </>
                ) : (
                  !row.error && (
                    <p className={hint}>
                      {t(
                        row.full ? "webClass:no_capacity" : "webClass:all_added"
                      )}
                    </p>
                  )
                )}
                {!!row.error && (
                  <>
                    {httpStatus(row.error) === 422 ? (
                      <p role="alert" className="text-sm text-danger">
                        {t(
                          webErrorText(
                            row.error,
                            localText(webClass, "webClass:unshareable")
                          )
                        )}
                      </p>
                    ) : (
                      <Problem error={row.error} read={!addition} />
                    )}
                    {!addition && (
                      <Button
                        type="button"
                        variant="link"
                        disabled={busy}
                        onClick={() => void reload(row)}
                      >
                        {t("webClass:repeat_preview")}
                      </Button>
                    )}
                  </>
                )}
              </section>
            );
          })
        ) : expansion.isError ? (
          <p role="alert" className="text-sm text-danger">
            {t(
              webErrorText(
                expansion.error,
                localText(webClass, "webClass:error")
              )
            )}
          </p>
        ) : !classes.data || classes.isError || waiting ? (
          <Load query={classes} waiting={waiting} />
        ) : !classes.data.items.length ? (
          <div className={hint}>
            {t(q ? "webClass:missing" : "webClass:empty")}
            {!q && (
              <Button variant="link" asChild>
                <Link href="/teacher/classes">{t("webClass:create")}</Link>
              </Button>
            )}
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border/60 rounded-2xl border border-border/60">
              {classes.data.items.map((room) => {
                const { matched, add, full, readOnly } = match(
                  room,
                  ids.length
                );
                const checked = selected.some((c) => c.id === room.id);
                return (
                  <li key={room.id}>
                    <label className="flex min-h-11 items-center gap-3 px-3 py-2 text-sm has-[input]:cursor-pointer hover:bg-muted has-checked:bg-primary-muted">
                      {!readOnly && (
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busy}
                          className="size-5 shrink-0 accent-primary"
                          onChange={() =>
                            setSelected(
                              checked
                                ? selected.filter((c) => c.id !== room.id)
                                : [...selected, room]
                            )
                          }
                        />
                      )}
                      <span
                        className={readOnly ? "pl-8 text-foreground-muted" : ""}
                      >
                        {room.name} · {room.code}
                        <span className="block text-xs text-foreground-muted">
                          {!add
                            ? t("webClass:all_added")
                            : full
                              ? t("webClass:no_capacity")
                              : t("webClass:add_missing", { matched, add })}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <Pager
              page={page}
              total={Math.ceil(classes.data.total / size)}
              onChange={setPage}
              disabled={busy}
            />
          </>
        )}
      </DialogScrollBody>
      <div className="mt-3 flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3">
        {!rows && !expansion.isError && (
          <span className="mr-auto text-sm">
            {t("webClass:selected_classes")} {selected.length}
          </span>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onClose}
        >
          {t(submitted ? "webClass:finish_adding" : "webClass:cancel")}
        </Button>
        {!rows
          ? !expansion.isError && (
              <Button
                type="button"
                disabled={
                  !selected.length || busy || classes.isError || waiting
                }
                onClick={() => void preview()}
              >
                {t("webClass:next_step")}
              </Button>
            )
          : pending.length > 0 && (
              <Button
                type="button"
                disabled={!allowed || busy}
                onClick={() => void save()}
              >
                {t(
                  busy
                    ? "webClass:posting"
                    : pending.every((r) => r.error)
                      ? "webClass:retry"
                      : "webClass:confirm_add"
                )}
              </Button>
            )}
      </div>
    </LibraryDialog>
  );
}
