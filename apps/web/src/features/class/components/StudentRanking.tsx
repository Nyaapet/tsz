"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LocateFixed } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { Pager } from "@/features/shell/Page";
import { LearningProgressBar } from "@/features/task/components/LearningProgressBar";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { Avatar } from "./ClassAvatar";
import { Blank, Load, Search, Choice, hint, loadOptions } from "./classroom-ui";
import {
  studentKey,
  useStudentFilters,
  type StudentContext
} from "./student-view";

const size = 20;
type RankingSort = "progress" | "accuracy";
function percent(n: number | null) {
  return n === null ? "—" : Math.round(n) + "%";
}
export function ClassRanking(ctx: StudentContext) {
  const t = useWebText(webClass);
  const f = useStudentFilters(ctx, "members");
  const sort: RankingSort = f.sort === "accuracy" ? "accuracy" : "progress";
  const results = useRef<HTMLElement>(null);
  const [sortUpdate, setSortUpdate] = useState<{
    sort: RankingSort;
    search: string;
    height: number;
  }>();
  const search = {
    ...f,
    change(input: string) {
      setSortUpdate(undefined);
      f.change(input);
    }
  };
  const q = useQuery({
    queryKey: studentKey(ctx, "members", sort, f.q, f.page),
    queryFn: ({ signal }) =>
      api.teacherClasses.studentMembers(
        ctx.room.id,
        { sort, q: f.q, page: f.page, page_size: size },
        { signal }
      ),
    ...loadOptions,
    gcTime: 0,
    enabled: !f.waiting
  });
  const self = useRef<HTMLLIElement>(null);
  const locating = useRef(false);
  function focusSelf() {
    self.current?.focus({ preventScroll: true });
    self.current?.scrollIntoView?.({ block: "center" });
  }
  useEffect(() => {
    if (!locating.current || q.isFetching || f.waiting) return;
    locating.current = false;
    focusSelf();
  }, [q.data, q.isFetching, f.waiting]);
  const data = q.isSuccess && !f.waiting ? q.data : null;
  // Reserve the space below the controls while changing sort, including on failure.
  // This keeps Safari from clamping the scroll position when the current rows unmount.
  const sorting =
    !data &&
    !f.waiting &&
    f.page === 1 &&
    sortUpdate?.sort === sort &&
    sortUpdate.search === f.q;
  const columns = "md:grid-cols-[4rem_minmax(0,1fr)_minmax(10rem,1fr)_7rem]";
  return (
    <>
      <Search
        label={t("webClass:member_query")}
        filters={search}
        actions={
          ctx.room.task_count > 0 &&
          ctx.room.wordlist_count > 0 && (
            <Choice
              label={t("webClass:sort")}
              value={sort}
              choices={[
                ["progress", t("webClass:by_progress")],
                ["accuracy", t("webClass:by_accuracy")]
              ]}
              onChange={(value) => {
                if (value === sort) return;
                locating.current = false;
                setSortUpdate({
                  sort: value,
                  search: f.input.trim(),
                  height: results.current?.getBoundingClientRect().height ?? 0
                });
                f.setPage(1);
                f.setSort(value);
              }}
            />
          )
        }
      />
      <section
        ref={results}
        aria-label={t("webClass:member_ranking")}
        style={sorting ? { minHeight: sortUpdate.height } : undefined}
      >
        {!data ? (
          <Load
            classScope
            query={q}
            waiting={f.waiting || (sorting && q.isFetching)}
            label={sorting ? t("webClass:sorting_members") : undefined}
          />
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              {data.has_task ? (
                <>
                  <div>
                    <h2 className="text-lg font-semibold">
                      {t("webClass:fixed")}
                    </h2>
                    <p className={hint}>
                      {t(
                        sort === "progress"
                          ? "webClass:my_place"
                          : "webClass:accuracy_place"
                      )}{" "}
                      <strong className="ml-1 text-primary">
                        {data.my_rank === null
                          ? "—"
                          : t(
                              data.my_tied
                                ? "webClass:tied"
                                : "webClass:position",
                              { n: data.my_rank }
                            )}
                      </strong>
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!f.q && self.current) {
                        focusSelf();
                        return;
                      }
                      locating.current = true;
                      search.change("");
                      f.setPage(data.my_page);
                    }}
                  >
                    <LocateFixed aria-hidden className="size-4" />
                    {t("webClass:locate")}
                  </Button>
                </>
              ) : (
                <h2 className="font-semibold">{t("webClass:no_fixed")}</h2>
              )}
            </div>
            <p className="mb-4 text-xs leading-5 text-foreground-muted">
              {t("webClass:classmates")}
            </p>
            {data.items.length === 0 ? (
              <Blank filters={search} label={t("webClass:no_members")} />
            ) : (
              <section className="space-y-2">
                <div
                  aria-hidden
                  className={cn(
                    columns,
                    "hidden items-center gap-5 px-5 py-2 text-sm text-foreground-muted md:grid"
                  )}
                >
                  <span>{t("webClass:rank")}</span>
                  <span>{t("webClass:student")}</span>
                  <span>{t("webClass:long_progress")}</span>
                  <span>{t("webClass:accuracy")}</span>
                </div>
                <ul className="space-y-3">
                  {data.items.map((m) => (
                    <li
                      key={m.id}
                      tabIndex={m.is_me ? -1 : undefined}
                      ref={m.is_me ? self : undefined}
                      className={cn(
                        columns,
                        "grid scroll-mt-24 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border border-border/60 bg-surface/90 px-5 py-4 text-sm tabular-nums md:gap-5",
                        m.is_me &&
                          "border-primary bg-primary-muted/40 ring-1 ring-primary"
                      )}
                    >
                      <span className="col-start-2 row-start-1 font-semibold text-foreground-muted md:col-start-1">
                        <span className="md:sr-only">
                          {t("webClass:rank")}{" "}
                        </span>
                        {m.rank ?? "—"}
                      </span>
                      <span className="col-start-1 row-start-1 flex min-w-0 items-center gap-3 md:col-start-2">
                        <Avatar item={m} />
                        <span className="min-w-0 break-words">
                          <strong className="text-base">
                            {m.student_name}
                          </strong>
                          {m.is_me && (
                            <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                              {t("webClass:me")}
                            </span>
                          )}
                          <span className="mt-1 block text-xs text-foreground-muted">
                            {m.cefr_level ?? "—"} ·{" "}
                            {m.english_variant
                              ? t(
                                  m.english_variant === "BrE"
                                    ? "webClass:british"
                                    : "webClass:american"
                                )
                              : "—"}
                          </span>
                        </span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-full text-xs text-foreground-muted md:sr-only">
                          {t("webClass:long_progress")}
                        </span>
                        <span className="w-10 font-medium">
                          {percent(m.progress)}
                        </span>
                        {m.progress !== null && (
                          <div className="min-w-12 flex-1">
                            <LearningProgressBar
                              value={m.progress}
                              max={100}
                              label={t("webClass:long_progress")}
                            />
                          </div>
                        )}
                      </div>
                      <span className="font-medium">
                        <span className="mb-1.5 block text-xs text-foreground-muted md:sr-only">
                          {t("webClass:accuracy")}
                        </span>
                        {percent(m.accuracy)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <Pager
              total={Math.ceil(data.total / size)}
              page={f.page}
              onChange={(page) => {
                setSortUpdate(undefined);
                f.setPage(page);
              }}
            />
          </>
        )}
      </section>
    </>
  );
}
