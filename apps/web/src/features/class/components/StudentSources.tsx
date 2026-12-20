"use client";
import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { UpdatingList } from "@/features/shell/Loading";
import { WordListDetail } from "@/features/wordlist/components/WordListDetail";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check } from "@/icons";
import type { StudentClassSource } from "@tsz/types";
import { cn } from "@tsz/ui/lib/cn";
import {
  Pager,
  listCardClass,
  panelClass,
  PageNotice
} from "@/features/shell/Page";
import { useWordlistInteractions } from "@/features/wordlist/hooks/useWordlistInteractions";
import { WordlistInteractions } from "@/features/wordlist/components/WordlistInteractions";
import { LearningProgressBar } from "@/features/task/components/LearningProgressBar";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { studentClassPath } from "../student-membership";
import { Blank, Load, Search, hint, loadOptions } from "./classroom-ui";
import {
  studentKey,
  useStudentFilters,
  useRestore,
  type StudentContext
} from "./student-view";

const size = 8;
export function ClassLists(ctx: StudentContext) {
  const t = useWebText(webClass);
  const f = useStudentFilters(ctx, "sources");
  const query = useQuery({
    queryKey: studentKey(ctx, "sources", f.q, f.page),
    queryFn: ({ signal }) =>
      api.teacherClasses.studentSources(
        ctx.room.id,
        { q: f.q, page: f.page, page_size: size },
        { signal }
      ),
    ...loadOptions,
    placeholderData: (data, prev) =>
      studentKey(ctx).every((key, index) => prev?.queryKey[index] === key)
        ? keepNonEmptyPage(data)
        : undefined,
    gcTime: 0,
    enabled: !f.waiting
  });
  const { page, setPage } = f;
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / size));
  const outOfRange =
    !query.isPlaceholderData && query.isSuccess && !f.waiting && page > pages;
  useEffect(() => {
    if (outOfRange) setPage(pages);
  }, [outOfRange, pages, setPage]);
  useRestore(
    !query.isPlaceholderData && !f.waiting && query.isSuccess && !outOfRange,
    f.restore
  );
  return (
    <>
      <Search label={t("webClass:source_query")} filters={f} />
      {outOfRange ||
      !query.isSuccess ||
      (f.waiting && !query.data.items.length) ? (
        <Load classScope waiting={f.waiting} query={query} />
      ) : (
        <UpdatingList busy={f.waiting || query.isPlaceholderData}>
          {query.data.items.length === 0 ? (
            <Blank
              filters={f}
              label={t(
                query.data.total === 0 && ctx.room.wordlist_count > 0
                  ? "webClass:unavailable_lists"
                  : "webClass:no_sources"
              )}
            />
          ) : (
            <Sources
              items={query.data.items}
              classId={ctx.room.id}
              remember={f.remember}
            />
          )}
          <Pager page={page} total={pages} onChange={setPage} />
        </UpdatingList>
      )}
    </>
  );
}

function publicInteraction(s: StudentClassSource) {
  if (!s.available || s.is_private) return null;
  const kind = s.interaction;
  return kind === "public" || kind === "platform" || kind === "own"
    ? kind
    : null;
}
function Sources({
  items,
  classId,
  remember
}: {
  items: StudentClassSource[];
  classId: string;
  remember?: () => void;
}) {
  const t = useWebText(webClass);
  const { stats, states, tips } = useWordlistInteractions(
    items.filter(publicInteraction).map((s) => s.id)
  );
  return (
    <ul className={cn("grid gap-4", remember && "md:grid-cols-2")}>
      {items.map((s) => {
        const kind = publicInteraction(s);
        const record = stats.data?.items.find((i) => i.wordlist_id === s.id);
        const state = states.data?.items.find((i) => i.wordlist_id === s.id);
        return (
          <li
            key={s.id}
            className={cn(
              remember
                ? s.available
                  ? listCardClass
                  : panelClass
                : "border-b border-border/70 pb-3",
              "relative flex min-w-0 flex-col",
              remember &&
                "rounded-2xl p-4 focus-within:ring-2 focus-within:ring-primary sm:p-5"
            )}
          >
            {!s.available ? (
              <p className={hint}>{t("webClass:unavailable")}</p>
            ) : (
              <>
                {remember && (
                  <>
                    <h2 className="min-h-14 line-clamp-2 break-words text-lg font-semibold leading-7 tracking-tight">
                      <Link
                        href={
                          studentClassPath(classId) +
                          "?tab=sources&source=" +
                          encodeURIComponent(s.id)
                        }
                        onClick={remember}
                        title={s.name}
                        className="after:absolute after:inset-0 after:rounded-2xl hover:text-primary"
                      >
                        {s.name}
                      </Link>
                    </h2>
                    <div
                      className={
                        hint +
                        " mt-2 flex flex-wrap items-center gap-2 break-words"
                      }
                    >
                      <span className="min-w-0">
                        {t("webClass:source_author", { name: s.author_name })}
                      </span>
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-xs font-medium",
                          s.is_private
                            ? "bg-foreground text-background"
                            : "bg-primary text-white"
                        )}
                      >
                        {t(
                          s.is_private ? "webClass:private" : "webClass:public"
                        )}
                      </span>
                      {s.custom_count > 0 && (
                        <span className="rounded-md bg-primary-muted px-2 py-0.5 text-xs font-medium text-primary">
                          {t("webClass:custom_tag")}
                        </span>
                      )}
                    </div>
                  </>
                )}
                <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm tabular-nums">
                  <span className="text-foreground-muted">
                    {remember && (
                      <>
                        {t("webClass:words")} {s.item_count} ·{" "}
                      </>
                    )}
                    {t("webClass:questions_total")} {s.total}
                  </span>
                  <strong>
                    {t("webClass:covered")}{" "}
                    {s.total ? s.covered + " / " + s.total : "—"}
                  </strong>
                </div>
                <div className="mt-3">
                  {s.total ? (
                    <LearningProgressBar
                      label={t("webClass:coverage")}
                      value={s.covered}
                      max={s.total}
                    />
                  ) : (
                    <p className={hint}>{t("webClass:no_goals")}</p>
                  )}
                </div>
                {kind ? (
                  <div className="relative mt-auto self-end">
                    <WordlistInteractions
                      list={{
                        id: s.id,
                        owner_name: s.author_name,
                        interaction: kind
                      }}
                      stats={record}
                      state={state}
                      tipState={tips.data?.items.find(
                        (i) => i.wordlist_id === s.id
                      )}
                      tipFailed={tips.isError}
                      failed={
                        stats.isError ||
                        states.isError ||
                        (stats.isSuccess && !record) ||
                        (states.isSuccess && !state)
                      }
                      onRetry={() => {
                        void stats.refetch();
                        void states.refetch();
                        void tips.refetch();
                      }}
                    />
                  </div>
                ) : (
                  <p className={hint + " mt-5 py-1.5"}>
                    {t("webClass:class_only")}
                  </p>
                )}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ClassReading(ctx: StudentContext & { sourceId: string }) {
  const t = useWebText(webClass);
  const [show, setShow] = useState(false);
  const q = useQuery({
    queryKey: studentKey(ctx, "source", ctx.sourceId),
    queryFn: ({ signal }) =>
      api.teacherClasses.studentReading(ctx.room.id, ctx.sourceId, { signal }),
    ...loadOptions,
    gcTime: 0
  });
  if (!q.isSuccess) return <Load query={q} classScope />;
  const { source, units } = q.data;
  if (!source.available)
    return <PageNotice>{t("webClass:unavailable")}</PageNotice>;
  return (
    <div className="space-y-5">
      <WordListDetail
        id={source.id}
        classMode={{
          role: "student",
          classId: ctx.room.id,
          source,
          overview: <Sources items={[source]} classId={ctx.room.id} />,
          renderError: (error, refetch) => (
            <Load query={{ error, refetch }} classScope />
          )
        }}
      />
      {units.length > 0 && (
        <details onToggle={(e) => setShow(e.currentTarget.open)}>
          <summary className="cursor-pointer py-3 font-medium">
            {t("webClass:reader_progress")}
          </summary>
          <ul className="glass divide-y divide-border/60 rounded-3xl px-5 sm:px-8">
            {show &&
              units.map((unit, index) => (
                <li
                  key={index}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]"
                >
                  <strong lang="en" className="tsz-words break-words text-lg">
                    {unit.word}
                  </strong>
                  <span className="col-start-1 row-start-2 break-words sm:col-start-2 sm:row-start-1">
                    {unit.definition}
                  </span>
                  <span
                    className={cn(
                      "col-start-2 row-start-1 inline-flex items-center gap-1 text-sm sm:col-start-3",
                      unit.covered ? "text-primary" : "text-foreground-muted"
                    )}
                  >
                    {unit.covered && <Check aria-hidden className="size-4" />}
                    {t(
                      unit.covered ? "webClass:covered" : "webClass:not_covered"
                    )}
                  </span>
                </li>
              ))}
          </ul>
        </details>
      )}
    </div>
  );
}
