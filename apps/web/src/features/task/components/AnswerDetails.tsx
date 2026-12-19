import type { LearningQuestion } from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { TranslationDetails } from "./TranslationQuestion";

export function AnswerDetails({ question }: { question: LearningQuestion }) {
  const uiText = useWebText(webTask);
  const { feedback } = question;
  if (!feedback || feedback.follow_along_outcome) return null;
  if (question.translation) {
    return (
      <TranslationDetails
        question={question.translation}
        skillPractice={question.skill_kind === "translation"}
        showVerdict={false}
      />
    );
  }
  if (question.multi_select) {
    const selected = new Set(feedback.selected_option_ids);
    const correct = new Set(feedback.correct_option_ids);
    const groups = {
      selected_correctly: [] as string[],
      missed_options: [] as string[],
      extra_options: [] as string[]
    };
    for (const { option_id, definition } of question.multi_select.options) {
      if (correct.has(option_id)) {
        groups[
          selected.has(option_id) ? "selected_correctly" : "missed_options"
        ].push(definition);
      } else if (selected.has(option_id)) {
        groups.extra_options.push(definition);
      }
    }
    return (
      <div className="space-y-1 wrap-anywhere text-sm leading-6">
        {feedback.submitted_answer === "不确定" && (
          <p>{uiText("webTask:not_sure")}</p>
        )}
        {(Object.keys(groups) as (keyof typeof groups)[]).map(
          (key) =>
            groups[key].length > 0 && (
              <p key={key}>
                {uiText(`webTask:${key}`)}
                <span className="font-medium">{groups[key].join(" / ")}</span>
              </p>
            )
        )}
        {feedback.explanation && (
          <p className="whitespace-pre-line text-foreground-muted">
            {feedback.explanation}
          </p>
        )}
      </div>
    );
  }
  const submitted =
    question.meaning_choice?.options.find(
      ({ option_id }) => option_id === feedback.submitted_answer
    )?.definition ??
    question.options?.find(
      ({ option_id }) => option_id === feedback.submitted_answer
    )?.spelling ??
    feedback.submitted_answer;
  return (
    <div className="space-y-1 wrap-anywhere text-sm leading-6 text-foreground-muted">
      <p>
        {uiText("webTask:your_answer")}
        <span className="font-medium text-foreground">{submitted}</span>
      </p>
      <p>
        {uiText(
          question.options || question.meaning_choice
            ? "webTask:correct_answer"
            : "webTask:accepted_spellings"
        )}
        <span className="font-medium text-foreground">
          {feedback.accepted_answers.join(" / ")}
        </span>
      </p>
      {feedback.full_structure && (
        <p lang="en" className="font-medium text-foreground">
          {feedback.full_structure}
        </p>
      )}
      {feedback.explanation && (
        <p className="whitespace-pre-line">{feedback.explanation}</p>
      )}
    </div>
  );
}
