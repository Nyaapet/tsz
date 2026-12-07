import type { PracticeTypeReadiness } from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";

const questionLabels = {
  single_choice: "webTask:readiness_single_choice",
  multi_select: "webTask:multi_select",
  spelling: "webTask:spelling",
  follow_along: "webTask:follow_along",
  translation: "webTask:translation"
} as const;

export function PracticeReadinessPreview({
  rows
}: {
  rows: PracticeTypeReadiness[];
}) {
  const uiText = useWebText(webTask);
  return (
    <ul
      aria-label={uiText("webTask:practice_readiness")}
      className="mt-3 divide-y divide-border/70 border-t border-border/70 text-sm"
    >
      {rows.map((row) => (
        <li key={row.question_type} className="space-y-1 py-2">
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
            <span className="font-medium">
              {uiText(questionLabels[row.question_type])}
            </span>
            <span className="tabular-nums text-foreground-muted">
              {uiText("webTask:readiness_source_and_batch", {
                v0: row.source_count,
                v1: row.first_batch_count
              })}
            </span>
          </div>
          {row.reasons.length > 0 && (
            <p className="text-xs text-foreground-muted">
              {row.reasons
                .map((reason) => uiText(`webTask:readiness_${reason}`))
                .join(" · ")}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
