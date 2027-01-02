"use client";
import { CandidateText } from "./CandidateSourceLabel";
import { useWordlistKeyboard } from "./useWordlistKeyboard";
import { EmptyState } from "@nyaapet/ui/components/empty-state";
import {
  LocalWebError,
  type WebNotice,
  webErrorText,
  localText
} from "@/i18n/catalog";
import { useWebText } from "@/i18n/client";
import { webWordlistExcel as webWordlist } from "@/i18n/messages/wordlist/excel";

import { useEffect, useRef, useState } from "react";
import type {
  CustomWord,
  WordlistCandidate,
  WordlistImportMatch
} from "@tsz/types";
import { Button, Input } from "@nyaapet/ui/components";
import { useReloadProtection } from "@tsz/shared/recovery";
import { cn } from "@nyaapet/ui/lib/cn";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  Upload
} from "@/icons";
import { api } from "@/lib/request";
import { downloadExcelTemplate, readExcelFile } from "../excel-client";
import {
  validateExcelRow,
  type ExcelRow,
  type ImportField
} from "../excel-rows";

const importFieldMessages = {
  word: localText(webWordlist, "webWordlistExcel:entry_name"),
  gloss: localText(webWordlist, "webWordlistExcel:definitions"),
  note: localText(webWordlist, "webWordlistExcel:note_3")
};

type PreviewRow = ExcelRow & {
  match?: WordlistImportMatch;
  selected?: WordlistCandidate;
  custom?: boolean;
};
export type ImportedWord = {
  candidate?: WordlistCandidate;
  customWord?: CustomWord;
  authorNote: string;
};

export function ExcelImport({
  existingIds,
  remaining,
  onAppend,
  onCancel
}: {
  existingIds: Set<string>;
  remaining: number;
  onAppend: (words: ImportedWord[]) => void;
  onCancel: () => void;
}) {
  const uiText = useWebText(webWordlist);
  const keyboard = useWordlistKeyboard("editor");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [error, setError] = useState<WebNotice>("");
  const [busy, setBusy] = useState<WebNotice>("");
  useReloadProtection(
    "wordlist-import",
    rows.length || (busy && fileName) ? "dirty" : "clean"
  );
  const [page, setPage] = useState(1);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const operationError = useRef<HTMLParagraphElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (error) operationError.current?.focus();
  }, [error]);

  async function perform(
    label: WebNotice,
    task: (signal: AbortSignal) => Promise<void>
  ) {
    controller.current?.abort();
    const operation = new AbortController();
    controller.current = operation;
    setBusy(label);
    setError("");
    try {
      await task(operation.signal);
    } catch (cause) {
      if (!operation.signal.aborted)
        setError(
          webErrorText(
            cause,
            localText(
              webWordlist,
              "webWordlistExcel:operation_failed_try_again"
            )
          )
        );
    } finally {
      if (!operation.signal.aborted) setBusy("");
    }
  }

  const positions = new Map<string, number>();
  const problems = new Map<number, string[]>();
  for (const row of rows) {
    const messages = Object.entries(validateExcelRow(row)).map(
      ([field, message]) =>
        `${uiText(importFieldMessages[field as ImportField])}: ${uiText(message)}`
    );
    if (row.custom) {
      if ([...row.word].length > 50)
        messages.push(
          uiText(
            "webWordlistExcel:custom_entry_names_must_not_exceed_50_characters"
          )
        );
      if (!row.gloss.trim())
        messages.push(
          uiText("webWordlistExcel:a_custom_definition_is_required")
        );
    } else if (!row.selected)
      messages.push(
        uiText(
          row.match
            ? "webWordlistExcel:no_platform_entry_selected"
            : "webWordlistExcel:no_entry_matched"
        )
      );
    else {
      const id = row.selected.entry_id;
      if (existingIds.has(id))
        messages.push(
          uiText("webWordlistExcel:duplicates_an_existing_editor_entry")
        );
      if (positions.has(id))
        messages.push(
          uiText("webWordlistExcel:duplicates_file_row_v0", {
            v0: positions.get(id)!
          })
        );
      else positions.set(id, row.rowNumber);
    }
    if (messages.length) problems.set(row.rowNumber, messages);
  }
  const filtered = onlyProblems
    ? rows.filter((row) => problems.has(row.rowNumber))
    : rows;
  const pages = Math.max(1, Math.ceil(filtered.length / 50));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * 50, currentPage * 50);
  const unmatched = rows.filter((row) => !row.match && !row.custom);
  const invalid = rows.some(
    (row) => Object.keys(validateExcelRow(row)).length > 0
  );

  function edit(rowNumber: number, field: ImportField, value: string) {
    setRows((current) =>
      current.map((row) => {
        if (row.rowNumber !== rowNumber) return row;
        const invalidFields = { ...row.invalidFields };
        delete invalidFields[field];
        return {
          ...row,
          [field]: value,
          invalidFields,
          ...(field === "word" ? { match: undefined, selected: undefined } : {})
        };
      })
    );
  }

  async function matchRows(signal: AbortSignal) {
    for (let start = 0; start < unmatched.length; start += 100) {
      const batch = unmatched.slice(start, start + 100);
      const result = await api.wordList.matchImport(
        { words: batch.map((row) => row.word) },
        { signal }
      );
      if (signal.aborted) return;
      if (
        result.items.length !== batch.length ||
        result.items.some(
          (item) =>
            (item.status === "matched" && item.candidates.length !== 1) ||
            (item.status === "ambiguous" && item.candidates.length < 2) ||
            (item.status === "unmatched" && item.candidates.length !== 0)
        )
      )
        throw new LocalWebError(
          localText(
            webWordlist,
            "webWordlistExcel:matching_results_are_incomplete_try_again"
          )
        );
      const matches = new Map(
        batch.map((row, index) => [row.rowNumber, result.items[index]!])
      );
      setRows((current) =>
        current.map((row) => {
          const match = matches.get(row.rowNumber);
          return match
            ? {
                ...row,
                match,
                selected:
                  match.status === "matched" ? match.candidates[0] : undefined
              }
            : row;
        })
      );
      setBusy(
        localText(webWordlist, "webWordlistExcel:matching_row_v0_v1", {
          v0: Math.min(start + 100, unmatched.length),
          v1: unmatched.length
        })
      );
    }
  }

  const readyToAppend =
    !busy && rows.length > 0 && problems.size === 0 && rows.length <= remaining;

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (
      rows.length &&
      !window.confirm(
        uiText(
          "webWordlistExcel:choosing_another_file_clears_the_current_import_preview_continue"
        )
      )
    )
      return;
    setRows([]);
    setPage(1);
    setOnlyProblems(false);
    setFileName(file.name);
    void perform(
      localText(webWordlist, "webWordlistExcel:reading_file"),
      async (signal) => {
        const parsed = await readExcelFile(file, signal);
        if (!signal.aborted) setRows(parsed);
      }
    );
  }

  return (
    <section
      aria-labelledby="excel-import-title"
      className="space-y-5 pb-24 sm:space-y-6 sm:pb-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1
          id="excel-import-title"
          className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl md:text-[34px]"
        >
          {uiText("webWordlistExcel:excel_import")}
        </h1>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-10"
          onClick={onCancel}
        >
          {uiText("webWordlistExcel:cancel_import")}
        </Button>
      </div>

      <fieldset
        disabled={!!busy}
        className="glass rounded-2xl p-4 shadow-glass sm:rounded-3xl sm:p-6"
      >
        {!fileName ? (
          <div className="space-y-4">
            <label className="group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/80 bg-muted/25 px-4 py-8 text-center transition-colors hover:border-primary/50 hover:bg-muted/40 has-[:focus-visible]:border-primary has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-primary/15">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-surface text-primary shadow-glass">
                <Upload className="size-5" aria-hidden />
              </span>
              <span className="text-sm font-medium text-foreground">
                {uiText("webWordlistExcel:choose_excel_file")}
              </span>
              <span className="max-w-lg text-xs leading-5 text-foreground-muted">
                {uiText(
                  "webWordlistExcel:use_one_worksheet_with_the_headers_accepts_xls_and_xlsx_up_to_10_mb_and"
                )}
              </span>
              <input
                type="file"
                accept=".xls,.xlsx"
                aria-label={uiText("webWordlistExcel:choose_excel_file")}
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs leading-5 text-foreground-subtle">
                {uiText(
                  "webWordlistExcel:you_still_need_to_save_the_list_after_appending_cancelling_import_does_n"
                )}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10 shrink-0"
                onClick={() =>
                  void perform(
                    localText(
                      webWordlist,
                      "webWordlistExcel:generating_template"
                    ),
                    async (signal) => {
                      await downloadExcelTemplate(signal);
                    }
                  )
                }
              >
                <Download className="size-4 shrink-0" aria-hidden />
                {uiText("webWordlistExcel:download_excel_template")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-muted text-primary">
                <FileSpreadsheet className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="break-all text-sm font-medium text-foreground">
                  {uiText("webWordlistExcel:file_v0", { v0: fileName })}
                </p>
                <p className="text-xs text-foreground-muted">
                  {uiText(
                    "webWordlistExcel:you_still_need_to_save_the_list_after_appending_cancelling_import_does_n"
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary">
                <Upload className="size-4 shrink-0" aria-hidden />
                <span>{uiText("webWordlistExcel:choose_excel_file")}</span>
                <input
                  type="file"
                  accept=".xls,.xlsx"
                  className="sr-only"
                  onChange={handleFileChange}
                />
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-10"
                onClick={() =>
                  void perform(
                    localText(
                      webWordlist,
                      "webWordlistExcel:generating_template"
                    ),
                    async (signal) => {
                      await downloadExcelTemplate(signal);
                    }
                  )
                }
              >
                <Download className="size-4 shrink-0" aria-hidden />
                {uiText("webWordlistExcel:download_excel_template")}
              </Button>
            </div>
          </div>
        )}
      </fieldset>

      {error && (
        <p
          ref={operationError}
          role="alert"
          tabIndex={-1}
          className="scroll-mt-24 rounded-2xl border border-danger/30 bg-danger-muted px-4 py-3 text-sm text-danger"
        >
          {uiText(error)}
        </p>
      )}
      {busy && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-border/60 bg-muted/40 px-4 py-3 text-sm text-foreground-muted"
        >
          <Loader2
            className="size-4 shrink-0 animate-spin text-primary"
            aria-hidden
          />
          {uiText(busy)}
        </p>
      )}

      {rows.length > 0 && (
        <>
          <div className="sm:glass sm:sticky sm:top-[4.5rem] sm:z-20 sm:rounded-2xl sm:p-3.5 sm:shadow-glass">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tabular-nums",
                    problems.size > 0
                      ? "bg-danger-muted text-danger"
                      : "bg-muted text-success"
                  )}
                >
                  {problems.size === 0 && (
                    <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
                  )}
                  {uiText(
                    "webWordlistExcel:v0_rows_in_total_v1_need_attention",
                    {
                      v0: rows.length,
                      v1: problems.size
                    }
                  )}
                </span>
                <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs text-foreground-muted hover:text-foreground">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={onlyProblems}
                    onChange={(event) => {
                      setOnlyProblems(event.target.checked);
                      setPage(1);
                    }}
                  />
                  {uiText("webWordlistExcel:show_only_rows_needing_attention")}
                </label>
              </div>
              <div
                hidden={!!keyboard}
                className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-border/80 bg-surface/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 shadow-float backdrop-blur-md sm:static sm:inset-auto sm:ml-auto sm:shrink-0 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none"
              >
                <Button
                  type="button"
                  variant={unmatched.length > 0 ? "default" : "outline"}
                  size="sm"
                  className="min-h-10 shrink-0 px-3.5"
                  disabled={!!busy || invalid || unmatched.length === 0}
                  onClick={() =>
                    void perform(
                      localText(
                        webWordlist,
                        "webWordlistExcel:matching_entries"
                      ),
                      matchRows
                    )
                  }
                >
                  <Sparkles className="size-4 shrink-0" aria-hidden />
                  {uiText("webWordlistExcel:match_entries")}
                </Button>
                <Button
                  type="button"
                  variant={readyToAppend ? "default" : "outline"}
                  size="sm"
                  className="min-h-10 min-w-0 flex-1 px-4 sm:flex-initial"
                  disabled={!readyToAppend}
                  onClick={() =>
                    onAppend(
                      rows.map((row) => ({
                        ...(row.custom
                          ? {
                              customWord: {
                                word: row.word,
                                definition: row.gloss
                              }
                            }
                          : { candidate: row.selected! }),
                        authorNote: row.note
                      }))
                    )
                  }
                >
                  <span className="truncate">
                    {uiText("webWordlistExcel:confirm_append_to_word_list")}
                  </span>
                </Button>
              </div>
            </div>
          </div>
          {rows.length > remaining && (
            <p
              role="alert"
              className="rounded-2xl border border-danger/30 bg-danger-muted px-4 py-3 text-sm text-danger"
            >
              {uiText(
                "webWordlistExcel:appending_would_exceed_10_000_entries_remove_some_import_rows"
              )}
            </p>
          )}
          <fieldset disabled={!!busy} className="space-y-3 sm:space-y-4">
            {visible.map((row) => {
              const hasProblem = problems.has(row.rowNumber);
              return (
                <section
                  key={row.rowNumber}
                  aria-label={uiText("webWordlistExcel:file_row_v0", {
                    v0: row.rowNumber
                  })}
                  className={cn(
                    "rounded-2xl border bg-surface/85 shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[border-color,background-color,box-shadow] focus-within:border-primary/45 focus-within:bg-surface focus-within:shadow-glass",
                    hasProblem ? "border-danger/40" : "border-border/80"
                  )}
                >
                  <div className="flex min-h-11 items-center justify-between gap-2 rounded-t-2xl border-b border-border/50 bg-muted/25 px-3.5 py-1 sm:px-5">
                    <h2 className="inline-flex items-center gap-2 text-xs font-medium tabular-nums text-foreground-muted">
                      <span className="inline-flex h-5 items-center rounded-full bg-muted/80 px-2">
                        {uiText("webWordlistExcel:row_v0", {
                          v0: row.rowNumber
                        })}
                      </span>
                    </h2>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-9 px-2.5 text-xs text-foreground-muted hover:bg-danger-highlight hover:text-danger"
                      onClick={() => {
                        if (
                          window.confirm(
                            uiText(
                              "webWordlistExcel:delete_file_row_v0_and_its_notes",
                              {
                                v0: row.rowNumber
                              }
                            )
                          )
                        )
                          setRows((current) =>
                            current.filter(
                              (item) => item.rowNumber !== row.rowNumber
                            )
                          );
                      }}
                    >
                      <Trash2 className="size-3.5 shrink-0" aria-hidden />
                      {uiText("webWordlistExcel:delete_row")}
                    </Button>
                  </div>
                  <div className="space-y-3 p-3.5 sm:p-5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(["word", "gloss"] as const).map((field) => (
                        <label
                          key={field}
                          className="block min-w-0 text-xs font-medium text-foreground-muted"
                        >
                          <span className="text-foreground">
                            {uiText(importFieldMessages[field])}
                          </span>
                          {field === "gloss" && (
                            <span className="ml-1 font-normal text-foreground-subtle">
                              {row.custom
                                ? uiText(
                                    "webWordlistExcel:custom_definition_required_2"
                                  )
                                : uiText(
                                    "webWordlistExcel:for_verification_only"
                                  )}
                            </span>
                          )}
                          <Input
                            aria-label={uiText("webWordlistExcel:row_v0_v1", {
                              v0: row.rowNumber,
                              v1: uiText(importFieldMessages[field])
                            })}
                            className="mt-1.5 text-base font-normal sm:text-sm"
                            value={row[field]}
                            onChange={(event) =>
                              edit(row.rowNumber, field, event.target.value)
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <label className="block text-xs font-medium text-foreground">
                      {uiText(importFieldMessages.note)}
                      <textarea
                        aria-label={uiText(
                          "webWordlistExcel:notes_for_row_v0",
                          {
                            v0: row.rowNumber
                          }
                        )}
                        value={row.note}
                        className="mt-1.5 min-h-16 w-full rounded-2xl border border-border/80 bg-muted/30 px-3.5 py-2 text-base sm:text-sm font-normal leading-6 text-foreground outline-hidden transition-[border-color,background-color,box-shadow] focus:border-primary/50 focus:bg-surface focus:ring-4 focus:ring-primary/15"
                        onChange={(event) =>
                          edit(row.rowNumber, "note", event.target.value)
                        }
                      />
                    </label>
                    {row.custom ? (
                      <p className="rounded-2xl border border-border/60 bg-muted/35 px-3.5 py-2.5 text-xs text-foreground-muted">
                        {uiText(
                          "webWordlistExcel:custom_entry_eligible_for_spelling_practice"
                        )}
                      </p>
                    ) : row.selected ? (
                      <p className="flex items-start gap-2 rounded-2xl border border-border/60 bg-muted/35 px-3.5 py-2.5 text-sm text-success">
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0"
                          aria-hidden
                        />
                        <span className="min-w-0 break-words">
                          {uiText("webWordlistExcel:selected_v0", {
                            v0: row.selected.label
                          })}
                          {row.selected.glosses.join("；") ||
                            uiText("webWordlistExcel:no_definitions_yet")}
                        </span>
                      </p>
                    ) : (
                      <div className="space-y-2.5 rounded-2xl border border-border/60 bg-muted/30 p-3">
                        {row.match?.status === "ambiguous" && (
                          <p className="text-xs leading-5 text-foreground-muted">
                            {uiText(
                              "webWordlistExcel:select_an_entry_manually_or_edit_its_name_and_match_again"
                            )}
                          </p>
                        )}
                        {row.match?.status === "unmatched" && (
                          <EmptyState
                            className="text-xs leading-5 text-foreground-muted"
                            description={uiText(
                              "webWordlistExcel:no_exact_match_create_a_custom_entry_find_candidates_or_edit_the_entry_n"
                            )}
                          />
                        )}
                        {row.match && row.match.candidates.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {row.match.candidates.map((candidate) => (
                              <Button
                                key={candidate.entry_id}
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-auto min-h-11 w-full flex-col items-start gap-1 whitespace-normal rounded-xl px-3 py-2 text-left sm:min-h-10 sm:w-auto sm:flex-row sm:items-center sm:gap-2"
                                onClick={() =>
                                  setRows((current) =>
                                    current.map((item) =>
                                      item.rowNumber === row.rowNumber
                                        ? { ...item, selected: candidate }
                                        : item
                                    )
                                  )
                                }
                              >
                                <CandidateText
                                  candidate={candidate}
                                  candidates={row.match?.candidates ?? []}
                                  imported
                                />
                              </Button>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          {row.match?.status === "unmatched" && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-h-9"
                              onClick={() =>
                                setRows((current) =>
                                  current.map((item) =>
                                    item.rowNumber === row.rowNumber
                                      ? {
                                          ...item,
                                          custom: true,
                                          selected: undefined
                                        }
                                      : item
                                  )
                                )
                              }
                            >
                              {uiText("webWordlistExcel:create_custom_entry")}
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="min-h-9"
                            disabled={!!validateExcelRow(row).word}
                            onClick={() =>
                              void perform(
                                localText(
                                  webWordlist,
                                  "webWordlistExcel:finding_candidates_for_row_v0",
                                  {
                                    v0: row.rowNumber
                                  }
                                ),
                                async (signal) => {
                                  const result = await api.wordList.suggestions(
                                    { q: row.word },
                                    { signal }
                                  );
                                  if (!signal.aborted)
                                    setRows((current) =>
                                      current.map((item) =>
                                        item.rowNumber === row.rowNumber
                                          ? {
                                              ...item,
                                              match: {
                                                status: result.items.length
                                                  ? "ambiguous"
                                                  : "unmatched",
                                                candidates: result.items
                                              }
                                            }
                                          : item
                                      )
                                    );
                                }
                              )
                            }
                          >
                            <Search className="size-3.5 shrink-0" aria-hidden />
                            {uiText("webWordlistExcel:find_candidates")}
                          </Button>
                        </div>
                      </div>
                    )}
                    {hasProblem && (
                      <p className="rounded-xl bg-danger-muted px-3 py-2 text-xs text-danger">
                        {problems.get(row.rowNumber)!.join("；")}
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </fieldset>
          {pages > 1 && (
            <div className="flex items-center justify-center gap-3 text-sm">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                {uiText("webWordlistExcel:previous_page")}
              </Button>
              <span className="tabular-nums text-foreground-muted">
                {uiText("webWordlistExcel:page_v0_of_v1", {
                  v0: currentPage,
                  v1: pages
                })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= pages}
                onClick={() => setPage(currentPage + 1)}
              >
                {uiText("webWordlistExcel:next_page")}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
