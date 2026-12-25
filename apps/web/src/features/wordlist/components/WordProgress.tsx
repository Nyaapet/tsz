import { BookOpen, Languages, Target, ChevronDown } from "@/icons";
import type {
  WordlistItem,
  WordlistLearningProgress,
  WordlistPracticeResult,
  WordlistProgressItem
} from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webWordProgress } from "@/i18n/messages/wordlist/progress";

function summarize(item: WordlistProgressItem) {
  const results = item.units.flatMap((unit) => unit.results);
  if (item.read_aloud) results.push(item.read_aloud);
  return {
    item,
    studied: item.units.filter((unit) => unit.results.length > 0).length,
    // Each graded multi-select is visible under every tested meaning, but counts once per word.
    answered: results.reduce(
      (sum, r) => sum + r.answered - (r.shared_attempts ?? 0),
      0
    ),
    graded: results.reduce(
      (sum, r) => sum + r.graded - (r.shared_attempts ?? 0),
      0
    ),
    correct: results.reduce(
      (sum, r) => sum + r.correct - (r.shared_correct ?? 0),
      0
    )
  };
}

export function summarizeList(data: WordlistLearningProgress) {
  const items = new Map(
    data.items.map((item) => [item.item_id, summarize(item)])
  );
  let practiced = 0,
    studied = 0,
    total = 0,
    graded = 0,
    correct = 0;
  for (const word of items.values()) {
    if (word.answered) practiced++;
    studied += word.studied;
    total += word.item.units.length;
    graded += word.graded;
    correct += word.correct;
  }
  return { items, practiced, studied, total, graded, correct };
}
type Summary = ReturnType<typeof summarizeList>;

function percent(done: number, total: number) {
  if (!total) return "—";
  const rounded = Math.round((100 * done) / total);
  if (done > 0 && !rounded) return "<1%";
  return done < total && rounded === 100 ? ">99%" : `${rounded}%`;
}

function Bar({
  done,
  total,
  success = false
}: {
  done: number;
  total: number;
  success?: boolean;
}) {
  return (
    <span
      aria-hidden
      className="block h-1.5 overflow-hidden rounded-full bg-border/60"
    >
      <span
        className={`block h-full rounded-full ${success ? "bg-success" : "bg-primary"}`}
        style={{ width: total ? `${(done / total) * 100}%` : "0%" }}
      />
    </span>
  );
}

export function ProgressSummary({
  summary: s,
  itemCount
}: {
  summary: Summary;
  itemCount: number;
}) {
  const t = useWebText(webWordProgress);
  const scope = t("webWordProgress:scope", {
    total: itemCount,
    eligible: s.items.size
  });
  if (!s.items.size)
    return (
      <section
        aria-label={t("webWordProgress:overview")}
        className="glass rounded-3xl border border-border/60 p-5 shadow-glass sm:p-8"
      >
        <p className="text-lg font-semibold tabular-nums">{scope}</p>
        <p className="mt-2 text-sm leading-6 text-foreground-muted">
          {t("webWordProgress:no_targets")}
        </p>
      </section>
    );
  const metrics = [
    {
      icon: BookOpen,
      label: t("webWordProgress:words"),
      done: s.practiced,
      total: s.items.size,
      caption: t("webWordProgress:word_count", {
        done: s.practiced,
        total: s.items.size
      })
    },
    {
      icon: Languages,
      label: t("webWordProgress:meanings"),
      done: s.studied,
      total: s.total,
      caption: s.total
        ? t("webWordProgress:meaning_count", {
            done: s.studied,
            total: s.total
          })
        : t("webWordProgress:no_meanings")
    },
    {
      icon: Target,
      label: t("webWordProgress:accuracy"),
      done: s.correct,
      total: s.graded,
      caption: s.graded
        ? t("webWordProgress:correct_count", {
            done: s.correct,
            total: s.graded
          })
        : t("webWordProgress:no_results"),
      success: true
    }
  ];
  return (
    <section
      aria-label={t("webWordProgress:overview")}
      className="glass rounded-3xl border border-border/60 px-4 pt-4 pb-1 shadow-glass sm:px-8 sm:pt-6 sm:pb-2"
    >
      {s.items.size < itemCount && (
        <p className="mb-4 text-sm text-foreground-muted">{scope}</p>
      )}
      <dl className="grid grid-cols-3 gap-3 tabular-nums sm:gap-10">
        {metrics.map((m) => (
          <div key={m.label} className="min-w-0">
            <dt className="flex items-center gap-2 text-xs font-medium sm:text-sm">
              <m.icon
                aria-hidden
                className={
                  m.success
                    ? "hidden sm:block size-4 text-success"
                    : "hidden sm:block size-4 text-primary"
                }
              />
              {m.label}
            </dt>
            <dd className="mt-1 flex flex-col gap-1.5 sm:mt-3 sm:gap-2">
              <span className="text-xl font-semibold tracking-tight sm:text-4xl">
                {percent(m.done, m.total)}
              </span>
              <span className="order-last text-xs text-foreground-muted [overflow-wrap:anywhere] sm:text-sm">
                {m.caption}
              </span>
              <div className="sm:mt-1">
                <Bar done={m.done} total={m.total} success={m.success} />
              </div>
            </dd>
          </div>
        ))}
      </dl>
      <details className="mt-3 border-t border-border/60 text-xs leading-5 sm:mt-5 text-foreground-muted">
        <summary className="cursor-pointer py-3 hover:text-primary">
          {t("webWordProgress:rules")}
        </summary>
        <p className="pb-3">{t("webWordProgress:description")}</p>
      </details>
    </section>
  );
}

function Unit({
  definition,
  results
}: {
  definition: string;
  results: WordlistPracticeResult[];
}) {
  const t = useWebText(webWordProgress);
  return (
    <li className="grid gap-2 border-t border-border/50 py-3 text-sm first:border-0 sm:grid-cols-[minmax(0,2fr)_3fr] sm:gap-6">
      <span className="break-words">{definition}</span>
      <div className="space-y-2 text-foreground-muted">
        {results.map((r) => (
          <div
            key={r.question_type}
            className="flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <span className="rounded-md bg-primary-muted px-2 py-1 text-xs font-medium text-primary">
              {t(`webWordProgress:${r.question_type}`)}
            </span>
            <span className="text-xs">
              {r.graded
                ? t("webWordProgress:correct_count", {
                    done: r.correct,
                    total: r.graded
                  })
                : t("webWordProgress:no_grade")}
            </span>
            {r.skill_status && (
              <span className="text-xs">
                {t(
                  r.skill_status === "mastered"
                    ? "webWordProgress:skill_mastered"
                    : r.skill_status === "weak"
                      ? "webWordProgress:skill_weak"
                      : "webWordProgress:skill_learning"
                )}
              </span>
            )}
            <span className="ml-auto font-semibold text-foreground">
              {percent(r.correct, r.graded)}
            </span>
          </div>
        ))}
      </div>
    </li>
  );
}

const columns =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.72fr)_1rem] items-center gap-2 px-4 sm:gap-8 sm:px-7";
export function WordProgress({
  items,
  summary,
  expanded,
  onToggleWord
}: {
  expanded: ReadonlySet<string>;
  onToggleWord: (id: string, open: boolean) => void;
  items: WordlistItem[];
  summary: Summary;
}) {
  const t = useWebText(webWordProgress);

  return (
    <section
      aria-label={t(
        summary.items.size
          ? "webWordProgress:details"
          : "webWordProgress:reading"
      )}
      className="overflow-hidden rounded-3xl border border-border/70 bg-surface shadow-glass tabular-nums"
    >
      {!!summary.items.size && (
        <div
          className={`${columns} bg-muted/60 py-2 text-xs font-medium text-foreground-muted sm:py-3 sm:text-sm`}
        >
          <span>{t("webWordProgress:word")}</span>
          <span>{t("webWordProgress:meanings")}</span>
          <span className="text-right">{t("webWordProgress:accuracy")}</span>
        </div>
      )}
      {items.map((item) => {
        const id = item.item_id ?? item.entry_id!;
        const word = summary.items.get(id);
        const label = (
          <span className="tsz-words min-w-0 [overflow-wrap:anywhere] text-base sm:text-lg font-bold">
            {item.custom_word?.word ?? item.entry?.label}
          </span>
        );
        if (!word)
          return (
            <div
              key={id}
              className={`${columns} border-t border-border/60 py-3 first:border-0 sm:py-5`}
            >
              <span className={summary.items.size ? "" : "col-span-full"}>
                {label}
              </span>
              {!!summary.items.size && (
                <span className="col-span-2 text-sm text-foreground-muted">
                  {t("webWordProgress:excluded")}
                </span>
              )}
            </div>
          );
        const {
          studied,
          answered,
          graded,
          correct,
          item: { units, read_aloud }
        } = word;
        const pending = units.filter((unit) => !unit.results.length);
        return (
          <details
            key={id}
            open={expanded.has(id)}
            onToggle={(event) => onToggleWord(id, event.currentTarget.open)}
            className="group border-t border-border/60"
          >
            <summary
              className={`${columns} cursor-pointer list-none py-2.5 text-sm sm:py-4 hover:bg-muted/40 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden`}
            >
              {label}
              <span className="space-y-1.5">
                {units.length ? (
                  <>
                    <span className="flex flex-wrap items-center justify-between gap-x-2 font-semibold">
                      {percent(studied, units.length)}
                      <span className="text-xs font-normal text-foreground-muted">
                        {studied} / {units.length}
                      </span>
                    </span>
                    <Bar done={studied} total={units.length} />
                  </>
                ) : (
                  "—"
                )}
              </span>
              <span className="text-right font-semibold">
                {percent(correct, graded)}
                <span className="mt-1 block text-xs font-normal text-foreground-muted">
                  {answered
                    ? t("webWordProgress:attempts", { count: answered })
                    : t("webWordProgress:not_started")}
                </span>
              </span>
              <ChevronDown
                aria-hidden
                className="size-4 text-foreground-muted group-open:rotate-180"
              />
            </summary>
            <ul className="mx-3 mb-3 rounded-2xl bg-muted/60 px-4 sm:mx-5">
              {units.map(
                (unit, index) =>
                  unit.results.length > 0 && <Unit key={index} {...unit} />
              )}
              {read_aloud && (
                <Unit
                  definition={t("webWordProgress:pronunciation")}
                  results={[read_aloud]}
                />
              )}
              {pending.length > 0 && (
                <li className="border-t border-border/50 py-3 first:border-0">
                  {answered > 0 && (
                    <p className="mb-1 text-xs font-medium text-foreground-muted">
                      {t("webWordProgress:not_started")}
                    </p>
                  )}
                  <ul className="list-disc space-y-1 pl-4 text-sm leading-6 marker:text-foreground-muted">
                    {pending.map((unit, index) => (
                      <li className="[overflow-wrap:anywhere]" key={index}>
                        {unit.definition}
                      </li>
                    ))}
                  </ul>
                </li>
              )}
            </ul>
          </details>
        );
      })}
    </section>
  );
}
