"use client";

import type { SkillProgress } from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { RemedyPractice } from "./RemedyPractice";

export function SkillPractice({
  accent = "uk",
  onPractising,
  runId,
  progress,
  refresh
}: {
  accent?: "uk" | "us";
  onPractising?: (open: boolean) => void;
  runId: string;
  progress: SkillProgress;
  refresh: () => void;
}) {
  const text = useWebText(webTask);
  return (
    <section className="space-y-3 rounded-2xl border border-border p-4">
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm tabular-nums">
        <strong>
          {text("webTask:skill_main", {
            v0: progress.main_answered,
            v1: progress.main_total
          })}
        </strong>
        {progress.graded_count > 0 && (
          <span>
            {text("webTask:skill_independent", {
              v0: progress.independent_correct,
              v1: progress.graded_count
            })}
          </span>
        )}
        {progress.ungraded_count > 0 && (
          <span>
            {text("webTask:skill_ungraded", { v0: progress.ungraded_count })}
          </span>
        )}
        <span>
          {text("webTask:skill_goals", {
            v0: progress.covered_goals,
            v1: progress.goal_count
          })}
        </span>
        {progress.remedy_count > 0 && (
          <span>
            {text("webTask:skill_fixed_count", {
              v0: progress.corrected_count,
              v1: progress.remedy_count
            })}
          </span>
        )}
      </div>
      {progress.meaning_correct !== undefined &&
        progress.independent_use !== undefined &&
        progress.assisted_use !== undefined && (
          <p className="text-sm tabular-nums text-foreground-muted">
            {text("webTask:skill_translation", {
              v0: progress.meaning_correct,
              v1: progress.independent_use,
              v2: progress.assisted_use
            })}
          </p>
        )}
      {progress.remedy_count > 0 && (
        <RemedyPractice
          accent={accent}
          onPractising={onPractising}
          runId={runId}
          refresh={refresh}
          corrected={progress.corrected_count}
          total={progress.remedy_count}
          remaining={progress.remedy_remaining}
        />
      )}
    </section>
  );
}
