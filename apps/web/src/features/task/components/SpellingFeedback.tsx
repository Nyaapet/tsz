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
  function highlight(value: string, extra: boolean) {
    if (
      !diff ||
      diff.start === null ||
      diff.extra !== extra ||
      (!extra && diff.word !== value)
    )
      return value;
    return (
      <>
        {value.slice(0, diff.start)}
        <span
          className={
            extra
              ? "text-danger line-through"
              : "text-success underline decoration-2 underline-offset-4"
          }
        >
          {value.slice(diff.start, diff.end)}
        </span>
        {value.slice(diff.end)}
      </>
    );
  }
  return (
    <div className="space-y-2 text-sm wrap-anywhere">
      <p
        className={
          correct ? "font-semibold text-success" : "font-semibold text-danger"
        }
      >
        {text(
          correct
            ? "webTask:correct_2"
            : unsure
              ? "webTask:not_sure"
              : "webTask:incorrect"
        )}
      </p>
      {!unsure && (
        <p className="text-foreground-muted">
          {!correct && text("webTask:your_answer")}
          <bdi
            lang="en"
            className={
              correct
                ? "font-[family-name:var(--tsz-font-words)] text-2xl font-semibold text-foreground"
                : "font-medium text-foreground"
            }
          >
            {highlight(typed, true)}
          </bdi>
        </p>
      )}
      {accepted.length > 0 && (
        <p className="text-foreground-muted">
          {text("webTask:accepted_spellings")}
          {accepted.map((word, index) => (
            <span key={word}>
              {index > 0 && " / "}
              <bdi
                lang="en"
                className="font-[family-name:var(--tsz-font-words)] text-lg font-semibold text-foreground"
              >
                {highlight(word, false)}
              </bdi>
            </span>
          ))}
        </p>
      )}
      {diff && (
        <p className="font-medium">
          {text(diff.key, { v0: diff.v0, v1: diff.v1 })}
        </p>
      )}
      {explanation && (
        <p className="whitespace-pre-line text-foreground-muted">
          {explanation}
        </p>
      )}
    </div>
  );
}
