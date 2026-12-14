import { useState } from "react";
import { Button } from "@tsz/ui/components";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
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
    answered: results.reduce((sum, r) => sum + r.answered, 0),
    graded: results.reduce((sum, r) => sum + r.graded, 0),
    correct: results.reduce((sum, r) => sum + r.correct, 0)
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
  compact
}: {
  summary: Summary;
  compact: boolean;
}) {
  const t = useWebText(webWordProgress);
  const metrics = [
    {
      label: t("webWordProgress:words"),
      done: s.practiced,
      total: s.items.size,
      caption: t(
        compact
          ? "webWordProgress:short_word_count"
          : "webWordProgress:word_count",
        {
          done: s.practiced,
          total: s.items.size
        }
      )
    },
    {
      label: t("webWordProgress:senses"),
      done: s.studied,
      total: s.total,
      caption: t(
        compact
          ? "webWordProgress:short_sense_count"
          : "webWordProgress:sense_count",
        {
          done: s.studied,
          total: s.total
        }
      )
    },
    {
      label: t("webWordProgress:accuracy"),
      done: s.correct,
      total: s.graded,
      caption: s.graded
        ? t(
            compact
              ? "webWordProgress:short_correct_count"
              : "webWordProgress:correct_count",
            {
              done: s.correct,
              total: s.graded
            }
          )
        : t("webWordProgress:no_results"),
      success: true
    }
  ];
  return (
    <section
      aria-label={t("webWordProgress:overview")}
      className="px-4 py-4 sm:px-7 sm:py-5"
    >
      <dl className="grid grid-cols-3 gap-3 tabular-nums sm:gap-10">
        {metrics.map((m) => (
          <div key={m.label} className="min-w-0">
            <dt className="text-xs font-medium text-foreground-muted sm:text-sm">
              {m.label}
            </dt>
            <dd>
              <span className="mb-1 block text-xl font-semibold tracking-tight sm:mb-2 sm:mt-1 sm:text-3xl">
                {percent(m.done, m.total)}
              </span>
              <Bar done={m.done} total={m.total} success={m.success} />
              <span className="mt-1 block text-balance text-xs leading-5 text-foreground-muted [overflow-wrap:anywhere] sm:mt-2">
                {m.caption}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <details className="mt-1 text-xs leading-5 sm:mt-3 text-foreground-muted">
        <summary className="w-fit cursor-pointer py-1 hover:text-primary sm:py-0">
          {t("webWordProgress:rules")}
        </summary>
        <p className="mt-1">{t("webWordProgress:description")}</p>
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
        {!results.length && <span>{t("webWordProgress:not_started")}</span>}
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
const pageSize = 4;
export function ProgressPanel({
  items,
  summary,
  compact,
  loadMore,
  onFold
}: {
  items: WordlistItem[];
  summary: Summary;
  compact: boolean;
  loadMore?: () => Promise<boolean>;
  onFold: () => void;
}) {
  const t = useWebText(webWordProgress);
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState(false);
  const pages = Math.ceil(items.length / pageSize);
  const current = Math.min(page, Math.max(pages - 1, 0));
  const next = async () => {
    if (
      current + 1 < pages &&
      (!loadMore || (current + 2) * pageSize <= items.length)
    ) {
      setPage(current + 1);
      return;
    }
    if (!loadMore) return;
    setPending(true);
    try {
      if ((await loadMore()) || current + 1 < pages) setPage(current + 1);
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="glass mb-4 mt-2 overflow-hidden rounded-3xl border border-border/60">
      <ProgressSummary summary={summary} compact={compact} />
      {!!pages && (
        <>
          <h2 className="px-4 pb-2 font-semibold sm:px-7">
            {t("webWordProgress:details")}
          </h2>
          <WordProgress
            items={items.slice(current * pageSize, (current + 1) * pageSize)}
            summary={summary}
          />
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1">
        {(pages > 1 || loadMore || pending) && (
          <div className="flex items-center text-sm tabular-nums">
            <Button
              size="icon"
              className="size-11"
              variant="ghost"
              disabled={pending || !current}
              aria-label={t("webWordProgress:previous")}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <span aria-live="polite">
              {current + 1}
              {!loadMore && !pending && ` / ${pages}`}
            </span>
            <Button
              size="icon"
              className="size-11"
              variant="ghost"
              disabled={pending || (!loadMore && current + 1 >= pages)}
              aria-label={t("webWordProgress:next")}
              onClick={() => void next()}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        )}
        <Button
          variant="ghost"
          className="ml-auto min-h-11 text-primary"
          onClick={onFold}
        >
          {t("webWordProgress:fold")}
        </Button>
      </div>
    </div>
  );
}

function WordProgress({
  items,
  summary
}: {
  items: WordlistItem[];
  summary: Summary;
}) {
  const t = useWebText(webWordProgress);

  return (
    <section
      aria-label={t("webWordProgress:details")}
      className="overflow-hidden bg-surface tabular-nums"
    >
      <div
        className={`${columns} bg-muted/60 py-2 text-xs font-medium text-foreground-muted sm:py-3 sm:text-sm`}
      >
        <span>{t("webWordProgress:word")}</span>
        <span>{t("webWordProgress:senses")}</span>
        <span className="text-right">{t("webWordProgress:accuracy")}</span>
      </div>
      {items.map((item) => {
        const id = item.item_id ?? item.entry_id!;
        const word = summary.items.get(id);
        const label = (
          <span className="tsz-words min-w-0 break-words text-lg font-bold">
            {item.custom_word?.word ?? item.entry?.label}
          </span>
        );
        if (!word)
          return (
            <div
              key={id}
              className={`${columns} border-t border-border/60 py-3 sm:py-5`}
            >
              {label}
              <span className="col-span-2 text-sm text-foreground-muted">
                {t("webWordProgress:unavailable")}
              </span>
            </div>
          );
        const {
          studied,
          answered,
          graded,
          correct,
          item: { units, read_aloud }
        } = word;
        return (
          <details key={id} className="group border-t border-border/60">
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
              {units.map((unit, index) => (
                <Unit key={index} {...unit} />
              ))}
              {read_aloud && (
                <Unit
                  definition={t("webWordProgress:pronunciation")}
                  results={[read_aloud]}
                />
              )}
            </ul>
          </details>
        );
      })}
    </section>
  );
}
