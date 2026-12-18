"use client";

import type { SkillProgress } from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { RemedyPractice } from "./RemedyPractice";

export function SkillPractice({
  onPractising,
  runId,
  progress,
  refresh
}: {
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
        <span>
          {text("webTask:skill_independent", {
            v0: progress.independent_correct,
            v1: progress.graded_count
          })}
        </span>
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
      {progress.remedy_count > 0 && (
        <RemedyPractice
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
