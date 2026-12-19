"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@tsz/ui/components";
import { randomUuid } from "@tsz/shared";
import { useReloadProtection } from "@tsz/shared/recovery";
import type {
  TaskDraftV2,
  TaskPreviewV2,
  ClassQuestionTypeV2,
  AssignmentPublication
} from "@tsz/types";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { firstEndDate } from "@/features/task/components/PlanDateRange";
import { Pager } from "@/features/shell/Page";
import { webClass } from "@/i18n/messages/class";
import { useWebText } from "@/i18n/client";
import { api } from "@/lib/request";
import {
  SourceLabel,
  recipientLabel,
  type Recipient
} from "./AssignmentTargets";
import type { Selection } from "./Sources";
import { assignmentQuestionTypes } from "./assignment-question-types";
import {
  Load,
  Problem,
  TaskKind,
  httpStatus,
  useRefresh,
  hint
} from "./classroom-ui";
import { useCurrentSession } from "./shared";

export type ConfirmDraft = Required<Omit<TaskDraftV2, "mode">>;
type PreviewContext = { userId: string; draft: TaskDraftV2; p: TaskPreviewV2 };
export function span(min: number, max: number) {
  return min === max ? String(max) : min + "–" + max;
}

export function AssignmentSummary({
  p,
  draft,
  userId,
  remove,
  onChange
}: PreviewContext & {
  remove?: (type: ClassQuestionTypeV2) => void;
  onChange: () => void;
}) {
  const t = useWebText(webClass);
  const [roster, show] = useState<"all" | "excluded">();
  const groups = p.groups.filter((group) => group.total_questions > 0);
  const blocked = !!p.blocking_reasons.length;
  return (
    <div className="space-y-3 rounded-2xl bg-muted/70 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>{t("webClass:unique_count", { n: p.selected_count })}</span>
        <span>
          {t("webClass:participating")} {p.participating}
        </span>
        <Button
          type="button"
          size="sm"
          variant="link"
          onClick={() => show("all")}
        >
          {t("webClass:roster")}
        </Button>
        {!!p.excluded && (
          <Button
            type="button"
            size="sm"
            variant="link"
            onClick={() => show("excluded")}
          >
            {t("webClass:excluded_roster", { n: p.excluded })}
          </Button>
        )}
      </div>
      {!!p.excluded && (
        <p className={hint}>
          {t("webClass:exclude_reasons", {
            settings: p.missing_settings,
            empty: p.excluded - p.missing_settings
          })}
        </p>
      )}
      {blocked && (
        <p role="alert" className="text-danger">
          {t(
            !p.participating
              ? "webClass:no_eligible"
              : p.insufficient_days
                ? "webClass:short"
                : "webClass:not_ready"
          )}
        </p>
      )}
      {!!p.participating && (
        <p className="font-semibold">
          {t("webClass:coverage_summary", {
            n: span(p.min_questions, p.max_questions)
          })}
        </p>
      )}
      {draft.question_types.map((type) => {
        const counts = groups.map((group) => group.assigned_counts[type] ?? 0);
        const participating = groups.reduce(
          (n, g, i) => n + (counts[i] ? g.student_count : 0),
          0
        );
        const title = t(assignmentQuestionTypes[type][0]);
        const minimum = draft.minimum_counts[type] ?? 0;
        const missing = p.missing_question_types.includes(type);
        return (
          <div
            key={type}
            className="flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <strong>{title}</strong>
            {minimum > 0 && (
              <span>{t("webClass:minimum_value", { n: minimum })}</span>
            )}
            {missing ? (
              <>
                <span className="text-danger">
                  {t("webClass:missing_formats", { formats: title })}
                </span>
                {remove && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => remove(type)}
                  >
                    {t("webClass:remove_format", { name: title })}
                  </Button>
                )}
              </>
            ) : (
              groups.length > 0 && (
                <>
                  <span>
                    {t("webClass:type_coverage", {
                      n: participating,
                      total: p.participating
                    })}
                  </span>
                  <span>
                    {participating
                      ? t("webClass:coverage_summary", {
                          n: span(Math.min(...counts), Math.max(...counts))
                        })
                      : t("webClass:gap_used")}
                  </span>
                </>
              )
            )}
          </div>
        );
      })}
      <details open={blocked || undefined}>
        <summary className="cursor-pointer py-1 text-primary">
          {t("webClass:group_summary")}
        </summary>
        {p.groups.map((g) => (
          <div
            key={g.cefr_level + "-" + g.english_variant}
            className="space-y-1 border-t border-border/60 py-2"
          >
            <p className="font-medium">
              {g.cefr_level} · {g.english_variant} ·{" "}
              {t("webClass:group_size", { n: g.student_count })} ·{" "}
              {t("webClass:coverage_summary", { n: g.total_questions })}
            </p>
            <p className={hint}>
              {draft.question_types
                .map(
                  (type) =>
                    t(assignmentQuestionTypes[type][0]) +
                    " " +
                    (g.assigned_counts[type] ?? 0)
                )
                .join(" · ")}
            </p>
            {g.gaps.map((gap) => (
              <p
                key={gap.question_type}
                className={gap.required > gap.actual ? "text-danger" : hint}
              >
                {t(assignmentQuestionTypes[gap.question_type][0])} ·{" "}
                {t(
                  gap.reason.includes("audio")
                    ? "webClass:gap_audio"
                    : gap.reason === "assigned_elsewhere"
                      ? "webClass:gap_used"
                      : gap.reason === "minimum_counts"
                        ? "webClass:not_enough"
                        : "webClass:none_available"
                )}
                {gap.required > gap.actual &&
                  " · " +
                    t("webClass:gap_minimum", { n: gap.required - gap.actual })}
              </p>
            ))}
          </div>
        ))}
      </details>
      {roster && (
        <Roster
          p={p}
          draft={draft}
          userId={userId}
          excluded={roster === "excluded"}
          close={() => show(undefined)}
          onChange={onChange}
        />
      )}
    </div>
  );
}

function Roster({
  draft,
  p,
  userId,
  excluded,
  close,
  onChange
}: PreviewContext & {
  excluded: boolean;
  close: () => void;
  onChange: () => void;
}) {
  const t = useWebText(webClass);
  const [page, set] = useState(1);
  const size = 12;
  const q = useQuery({
    queryKey: [
      "class-preview",
      userId,
      "v2",
      "members",
      p.preview_revision,
      excluded,
      page
    ],
    queryFn: ({ signal }) =>
      api.teacherClasses.previewMembers(
        {
          draft,
          preview_revision: p.preview_revision,
          excluded_only: excluded,
          page,
          page_size: size
        },
        { signal }
      ),
    retry: false,
    gcTime: 0
  });
  const stale = [403, 404, 409].includes(httpStatus(q.error));
  return (
    <LibraryDialog
      title={
        excluded
          ? t("webClass:excluded_roster", { n: p.excluded })
          : t("webClass:roster")
      }
      onClose={() => {
        close();
        if (stale) onChange();
      }}
    >
      {stale ? (
        <>
          <Problem error={q.error} />
          <Button
            type="button"
            onClick={() => {
              close();
              onChange();
            }}
          >
            {t("webClass:repeat_preview")}
          </Button>
        </>
      ) : !q.isSuccess ? (
        <Load query={q} />
      ) : (
        <>
          <ul className="divide-y divide-border/60 text-sm">
            {q.data.items.map((item) => (
              <li key={item.member_ids.join()} className="break-words py-3">
                <strong>{item.student_name}</strong> ·{" "}
                {item.class_ids
                  .map(
                    (id, index) =>
                      (p.classes.find((c) => c.id === id)?.name ?? "") +
                      " #" +
                      item.member_ids[index]?.slice(-6)
                  )
                  .join(" · ")}
                <p className={hint}>
                  {[
                    item.cefr_level,
                    item.english_variant,
                    item.reason
                      ? t(
                          item.reason === "missing_settings"
                            ? "webClass:not_set"
                            : "webClass:none_available"
                        )
                      : null
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
          <Pager
            page={page}
            total={Math.ceil(q.data.total / size)}
            onChange={set}
          />
        </>
      )}
    </LibraryDialog>
  );
}

export function ConfirmAssignment({
  userId,
  classId,
  draft,
  sources,
  members,
  close,
  onPublished,
  today,
  day
}: {
  userId: string;
  classId?: string;
  draft: ConfirmDraft;
  sources: Selection[];
  members: Recipient[];
  close: () => void;
  onPublished: () => void;
  today: string;
  day: string;
}) {
  const t = useWebText(webClass);
  const router = useRouter();
  const current = useCurrentSession(userId);
  const refresh = useRefresh(userId);
  const [revision, renew] = useState(randomUuid);
  const [openedDay] = useState(today);
  const [partial, setPartial] = useState(false);
  const [confirmed, grant] = useState<string[]>([]);
  const request: TaskDraftV2 = { ...draft, mode: "confirm" };
  const q = useQuery({
    queryKey: ["class-preview", userId, "v2", "confirm", revision],
    queryFn: ({ signal }) =>
      api.teacherClasses.estimateTask(request, { signal }),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false
  });
  const publish = useMutation({
    mutationFn: (input: AssignmentPublication) =>
      api.teacherClasses.publishAssignment(input),
    onSuccess: (task) => {
      if (!current()) return;
      onPublished();
      void refresh();
      router.push(
        "/teacher/tasks/" +
          encodeURIComponent(task.id) +
          (classId && task.classes.some((c) => c.id === classId)
            ? "?class_id=" + encodeURIComponent(classId)
            : "")
      );
    }
  });
  const status = httpStatus(publish.error);
  const unknown =
    publish.isError && (!status || status >= 500 || status === 408);
  const busy = publish.isPending || publish.isSuccess;
  useReloadProtection(
    "class-assignment-publish",
    busy || unknown ? "saving" : "clean"
  );
  const p = q.data;
  const dayChanged = openedDay !== today || !!(p && day !== p.business_day);
  const stale = status === 409 || dayChanged;
  const complete =
    !stale &&
    p?.can_publish &&
    p.fingerprint &&
    (!p.excluded || partial) &&
    p.required_private_class_ids.every((id) => confirmed.includes(id));
  function recalculate() {
    if (dayChanged) {
      close();
      return;
    }
    publish.reset();
    renew(randomUuid());
    setPartial(false);
    grant([]);
  }
  return (
    <LibraryDialog
      title={t("webClass:preview")}
      onClose={close}
      busy={busy || unknown}
      className="max-w-xl"
    >
      {!p || q.isError ? (
        <Load query={q} />
      ) : (
        <div className="space-y-4 text-sm">
          <p className="break-words text-base font-semibold">
            {draft.name} · <TaskKind kind={draft.kind} />
          </p>
          <p>
            {t(
              draft.target_type === "members"
                ? "webClass:individual"
                : "webClass:whole"
            )}
          </p>
          {members.length > 0 && (
            <p className="break-words text-foreground-muted">
              {members
                .slice(0, 3)
                .map(recipientLabel)
                .join(t("webClass:format_separator"))}
              {members.length > 3 && "…"}
            </p>
          )}
          {p.classes.map((c) => (
            <p key={c.id} className="break-words">
              {c.name} ·{" "}
              {c.participating
                ? t("webClass:send_count", { n: c.participating })
                : t("webClass:not_published")}{" "}
              · {t("webClass:excluded")} {c.excluded}
            </p>
          ))}
          {sources.map((w) => (
            <div key={w.id}>
              <SourceLabel source={w} />
            </div>
          ))}
          <fieldset disabled={busy || unknown}>
            <AssignmentSummary
              draft={request}
              p={p}
              userId={userId}
              onChange={recalculate}
            />
          </fieldset>
          {draft.end_date ? (
            <p>
              {draft.start_date} – {draft.end_date} ·{" "}
              {t("webClass:daily_count")} {draft.daily_count}
              <br />
              {t("webClass:due_time", {
                date: firstEndDate(draft.end_date, 2)
              })}
            </p>
          ) : (
            <p>{t("webClass:one_round")}</p>
          )}
          <Problem error={publish.error} />
          {dayChanged && !unknown && (
            <p role="alert" className="text-danger">
              {t("webClass:day_changed")}
            </p>
          )}
          {unknown ? (
            <Button
              type="button"
              onClick={() =>
                publish.variables && publish.mutate(publish.variables)
              }
            >
              {t("webClass:retry")}
            </Button>
          ) : stale && !busy ? (
            <Button type="button" onClick={recalculate}>
              {t("webClass:repeat_preview")}
            </Button>
          ) : (
            <>
              <fieldset className="space-y-3" disabled={busy}>
                {p.excluded > 0 && (
                  <label className="flex items-start gap-2">
                    <input
                      className="mt-0.5 size-4 shrink-0 accent-primary"
                      type="checkbox"
                      checked={partial}
                      onChange={(e) => setPartial(e.target.checked)}
                    />
                    {t("webClass:partial_confirm", { n: p.participating })}
                  </label>
                )}
                {p.classes
                  .filter((c) => p.required_private_class_ids.includes(c.id))
                  .map((c) => (
                    <label
                      className="flex items-start gap-2 break-words"
                      key={c.id}
                    >
                      <input
                        className="mt-0.5 size-4 shrink-0 accent-primary"
                        type="checkbox"
                        checked={confirmed.includes(c.id)}
                        onChange={(e) =>
                          grant(
                            e.target.checked
                              ? [...confirmed, c.id]
                              : confirmed.filter((id) => id !== c.id)
                          )
                        }
                      />
                      {t("webClass:grant_confirm", {
                        name: c.name,
                        n: c.participating
                      })}
                    </label>
                  ))}
              </fieldset>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  disabled={busy}
                  variant="outline"
                  onClick={close}
                >
                  {t("webClass:change")}
                </Button>
                <Button
                  type="button"
                  disabled={busy || !complete}
                  onClick={() => {
                    if (complete && p.fingerprint)
                      publish.mutate({
                        ...draft,
                        idempotency_key: revision,
                        fingerprint: p.fingerprint,
                        confirm_partial: partial,
                        confirmed_private_class_ids: confirmed
                      });
                  }}
                >
                  {busy
                    ? t("webClass:posting")
                    : t("webClass:publish_count", { n: p.participating })}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </LibraryDialog>
  );
}
