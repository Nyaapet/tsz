import type { PracticeTypeReadiness } from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";

export const questionLabels = {
  single_choice: "webTask:readiness_single_choice",
  multi_select: "webTask:multi_select",
  dictation: "webTask:dictation",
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

export function SkillExclusion({
  reason,
  count
}: {
  reason: string;
  count: number;
}) {
  const uiText = useWebText(webTask);
  switch (reason) {
    case "insufficient_distractors":
    case "insufficient_correct_options":
    case "overlapping_correct_options":
    case "missing_dictation_audio":
    case "missing_structure":
    case "missing_translation_example":
    case "missing_spelling_clue":
    case "target_unaligned":
    case "evidence_incomplete":
    case "preparing_distractors":
      return (
        <span>
          {uiText(`webTask:readiness_${reason}`)} · {count}
        </span>
      );
    default:
      return (
        <span>
          {uiText(
            reason === "level"
              ? "webTask:skill_level"
              : reason === "needs_context"
                ? "webTask:skill_context"
                : reason === "unselected_meaning"
                  ? "webTask:skill_unselected"
                  : "webTask:skill_shortage",
            { v0: count }
          )}
        </span>
      );
  }
}
