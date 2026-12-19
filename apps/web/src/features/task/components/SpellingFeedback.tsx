import type { LearningQuestion } from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";

// Explain a single unambiguous edit, never score or normalize the answer here.
function singleEdit(typed: string, word: string) {
  if (Math.abs(typed.length - word.length) > 1) return;
  let start = 0;
  while (start < typed.length && typed[start] === word[start]) start++;
  if (typed.length !== word.length) {
    const missing = typed.length < word.length;
    const [longer, shorter] = missing ? [word, typed] : [typed, word];
    if (longer.slice(start + 1) !== shorter.slice(start)) return;
    const letter = longer[start]!;
    const repeated = start > 0 && longer[start - 1] === letter;
    return {
      word,
      start: repeated ? null : start,
      end: start + 1,
      key: missing
        ? repeated
          ? "webTask:spell_missing_one"
          : start === typed.length
            ? "webTask:spell_missing_end"
            : "webTask:spell_missing"
        : repeated
          ? "webTask:spell_extra_one"
          : "webTask:spell_extra",
      v0: letter,
      v1: "",
      extra: !missing
    } as const;
  }
  if (typed.slice(start + 1) === word.slice(start + 1)) {
    return {
      word,
      start,
      end: start + 1,
      key: "webTask:spell_replace",
      v0: typed[start]!,
      v1: word[start]!,
      extra: false
    } as const;
  }
  if (
    typed[start + 1] === word[start] &&
    word[start + 1] === typed[start] &&
    typed.slice(start + 2) === word.slice(start + 2)
  ) {
    return {
      word,
      start,
      end: start + 2,
      key: "webTask:spell_swap",
      v0: typed[start]!,
      v1: typed[start + 1]!,
      extra: false
    } as const;
  }
}

function difference(typed: string, accepted: string[]) {
  if (
    ![typed, ...accepted].every((s) => /^[A-Za-z]{1,200}$/.test(s)) ||
    accepted.some((s) => s.toLowerCase() === typed.toLowerCase())
  )
    return;
  const matches = accepted
    .map((word) => singleEdit(typed, word))
    .filter(Boolean);
  return matches.length === 1 ? matches[0] : undefined;
}

export function SpellingFeedback({
  feedback
}: {
  feedback: NonNullable<LearningQuestion["feedback"]>;
}) {
  const text = useWebText(webTask);
  const {
    is_correct: correct,
    submitted_answer: typed,
    explanation
  } = feedback;
  const unsure = typed === "不确定";
  const accepted = [...new Set(feedback.accepted_answers)].filter(
    (word) => !correct || word !== typed
  );
  const diff = !correct && !unsure ? difference(typed, accepted) : undefined;
  function explanationForEdit(edit: NonNullable<typeof diff>) {
    if (!edit.extra || edit.start === null)
      return text(edit.key, { v0: edit.v0, v1: edit.v1 });
    const [before, after] = text(edit.key, { v0: "{letter}" }).split(
      "{letter}"
    );
    return (
      <>
        {before}
        <del className="font-semibold text-danger">{edit.v0}</del>
        {after}
      </>
    );
  }
  function highlight(value: string) {
    if (!diff || diff.start === null || diff.extra || diff.word !== value)
      return value;
    return (
      <>
        {value.slice(0, diff.start)}
        <span className="text-success underline decoration-2 underline-offset-4">
          {value.slice(diff.start, diff.end)}
        </span>
        {value.slice(diff.end)}
      </>
    );
  }
  return (
    <div role="status" className="min-w-0 text-sm leading-5 wrap-anywhere">
      <span className="sr-only">
        {text(
          correct
            ? "webTask:correct_2"
            : unsure
              ? "webTask:not_sure"
              : "webTask:incorrect"
        )}
        {!unsure && (
          <>
            {text("webTask:your_answer")}
            {typed}
          </>
        )}
      </span>
      {accepted.length > 0 && (
        <p className="text-foreground-muted">
          {text(
            accepted.length === 1 && !correct
              ? "webTask:correct_answer"
              : "webTask:accepted_spellings"
          )}
          {accepted.map((word, index) => (
            <span key={word}>
              {index > 0 && " / "}
              <bdi
                lang="en"
                className="font-[family-name:var(--tsz-font-words)] text-base font-semibold text-foreground"
              >
                {highlight(word)}
              </bdi>
            </span>
          ))}
        </p>
      )}
      {diff && (
        <p className="text-foreground-muted">{explanationForEdit(diff)}</p>
      )}
      {feedback.full_structure && (
        <p lang="en" className="mt-1 text-base font-medium">
          {feedback.full_structure}
        </p>
      )}
      {explanation && (
        <p className="mt-1 whitespace-pre-line text-foreground-muted">
          {explanation}
        </p>
      )}
    </div>
  );
}
