"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { randomUuid } from "@tsz/shared";
import { Button } from "@nyaapet/ui/components";
import type {
  ClassTask,
  AssignmentReport,
  MemberAssignmentReport,
  ClassTypeReport,
  ClassMinimumCounts
} from "@tsz/types";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { assignmentQuestionTypes } from "./assignment-question-types";
import {
  Metrics,
  Problem,
  useTaskStatusLabel,
  httpStatus,
  hint
} from "./classroom-ui";

function FirstAnswers({
  rows,
  minima
}: {
  rows: ClassTypeReport[];
  minima?: ClassMinimumCounts;
}) {
  const t = useWebText(webClass);
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
        <caption className="pb-3 text-left text-base font-semibold">
          {t("webClass:first_answers")}
        </caption>
        <thead>
          <tr>
            {[
              t("webClass:format"),
              t("webClass:first_total"),
              t("webClass:first_submitted"),
              t("webClass:graded"),
              t("webClass:first_correct"),
              t("webClass:ungraded"),
              t("webClass:skipped")
            ].map((label) => (
              <th
                key={label}
                scope="col"
                className="px-2 pb-2 text-xs font-medium text-foreground-muted first:text-left"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.question_type} className="border-t border-border/60">
              <th scope="row" className="px-2 py-3 text-left font-medium">
                {t(assignmentQuestionTypes[row.question_type][0])}
                {!!minima?.[row.question_type] && (
                  <span className="block text-xs text-foreground-muted">
                    {t("webClass:minimum_value", {
                      n: minima[row.question_type]!
                    })}
                  </span>
                )}
              </th>
              <td className="px-2">{row.total}</td>
              <td className="px-2">{row.answered}</td>
              <td className="px-2">{row.graded}</td>
              <td className="px-2">{row.correct}</td>
              <td className="px-2">{row.ungraded}</td>
              <td className="px-2">{row.skipped}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function StudentResult({
  report: r,
  detail = false
}: {
  report: MemberAssignmentReport;
  detail?: boolean;
}) {
  const t = useWebText(webClass);
  const status = useTaskStatusLabel(
    r.status === "ready" && !r.by_type.some((row) => row.answered > 0)
      ? "scheduled"
      : r.status,
    true
  );
  return (
    <div className="col-span-full min-w-0 space-y-3">
      <p className={hint}>
        {status}
        {r.today_total > 0 &&
          " · " +
            t("webClass:today") +
            " " +
            r.today_answered +
            " / " +
            r.today_total}
        {r.shortfall > 0 && " · " + t("webClass:gap_count", { n: r.shortfall })}
        {r.invalid_count > 0 &&
          " · " + t("webClass:unavailable_count", { n: r.invalid_count })}
      </p>
      {detail && <FirstAnswers rows={r.by_type} />}
    </div>
  );
}
export function TeacherResult({
  task,
  report: r,
  refresh
}: {
  task: ClassTask;
  report: AssignmentReport;
  refresh: () => void;
}) {
  const t = useWebText(webClass);
  const [open, set] = useState(false);
  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-border/60 bg-surface/70 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {t(
            task.target_type === "members"
              ? "webClass:individual"
              : "webClass:whole"
          )}
        </h2>
        {r.can_end && (
          <Button
            type="button"
            variant="outline"
            className="text-danger"
            onClick={() => set(true)}
          >
            {t("webClass:end_task")}
          </Button>
        )}
      </div>
      <Metrics
        stats={[
          [t("webClass:published_count"), r.published],
          [t("webClass:active_count"), r.active],
          [t("webClass:paused_count"), r.blocked_count],
          [t("webClass:partial_done"), r.partial]
        ]}
      />
      {!!task.excluded && (
        <p className={hint}>
          {t("webClass:exclude_reasons", {
            settings: r.exclusions.missing_settings ?? 0,
            empty: r.exclusions.no_questions ?? 0
          })}
        </p>
      )}
      {r.shortfall > 0 && (
        <p className={hint}>{t("webClass:gap_count", { n: r.shortfall })}</p>
      )}
      <FirstAnswers rows={r.by_type} minima={task.minimum_counts} />
      {open && r.can_end && (
        <EndDialog
          task={task}
          report={r}
          close={() => set(false)}
          refresh={refresh}
        />
      )}
    </section>
  );
}
function EndDialog({
  task,
  report,
  close,
  refresh
}: {
  task: ClassTask;
  report: AssignmentReport;
  close: () => void;
  refresh: () => void;
}) {
  const t = useWebText(webClass);
  const [snapshot] = useState(() => ({
    report,
    names: task.classes.map((c) => c.name).join(" · "),
    idempotencyKey: randomUuid()
  }));
  const r = snapshot.report;
  const end = useMutation({
    mutationFn: () =>
      api.teacherClasses.endTask(task.id, {
        expected_revision: r.revision,
        idempotency_key: snapshot.idempotencyKey
      }),
    onSuccess: () => {
      close();
      refresh();
    }
  });
  const stale = httpStatus(end.error) === 409 || r.revision !== report.revision;
  return (
    <LibraryDialog
      title={t("webClass:end_task")}
      busy={end.isPending}
      onClose={close}
    >
      <div className="space-y-3 text-sm">
        <p className="break-words">{snapshot.names}</p>
        <p>
          {t("webClass:end_impact", {
            n: r.end_affected,
            unfinished: r.end_unfinished
          })}
        </p>
        <p className={hint}>{t("webClass:end_note")}</p>
        <Problem error={end.error} />
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            type="button"
            disabled={end.isPending}
            onClick={close}
          >
            {t("webClass:cancel")}
          </Button>
          {stale ? (
            <Button
              type="button"
              onClick={() => {
                close();
                refresh();
              }}
            >
              {t("webClass:refresh")}
            </Button>
          ) : (
            <Button
              type="button"
              className="bg-danger text-white hover:bg-danger/90"
              disabled={end.isPending}
              onClick={() => end.mutate()}
            >
              {t(end.isPending ? "webClass:posting" : "webClass:end_confirm")}
            </Button>
          )}
        </div>
      </div>
    </LibraryDialog>
  );
}
