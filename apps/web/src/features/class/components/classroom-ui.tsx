"use client";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import type { ClassProgress, ClassSort, TeacherClass } from "@tsz/types";
import {
  Button,
  EmptyState,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem
} from "@tsz/ui/components";
import { PageNotice, Segmented } from "@/features/shell/Page";
import { SearchField } from "@/features/shell/SearchField";
import { LearningProgressBar } from "@/features/task/components/LearningProgressBar";
import { TaskStatusBadge } from "@/features/task/components/TaskStatusBadge";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { useSearch } from "./shared";

export const hint = "text-sm leading-6 text-foreground-muted";
const classTabStateClass =
  "rounded-2xl border border-border/60 bg-surface/70 px-4 py-6 text-center sm:px-6 sm:py-8";
export const loadOptions = {
  retry: false,
  refetchOnMount: "always",
  refetchOnWindowFocus: "always"
} as const;
export type ClassContext = { userId: string; room: TeacherClass };
export function useRefresh(userId: string) {
  const client = useQueryClient();
  return () =>
    client.invalidateQueries({ queryKey: ["teacher-classes", userId] });
}
export function httpStatus(error: unknown) {
  return error instanceof HttpError ? error.status : 0;
}
export function Problem({
  error,
  read = false,
  code = false
}: {
  error: unknown;
  read?: boolean;
  code?: boolean;
}) {
  const t = useWebText(webClass);
  const status = httpStatus(error);
  if (!error) return null;
  const message =
    status === 429
      ? t("webClass:slow")
      : code && [400, 403, 404, 422].includes(status)
        ? t("webClass:bad_code")
        : [403, 404].includes(status)
          ? t("webClass:lost")
          : status === 409
            ? t("webClass:conflict")
            : [400, 422].includes(status)
              ? t("webClass:invalid")
              : t(read ? "webClass:error" : "webClass:uncertain");
  return (
    <p role="alert" className="text-sm text-danger">
      {message}
    </p>
  );
}
// 班级级别的读取被拒绝时，同步隐藏页头和邀请入口。
export const ClassAccess = createContext<
  ((error: unknown) => void) | undefined
>(undefined);
// 权限被撤销时收起整个父视图。单条记录消失时重新核对所属列表及其权限。
export function useDrilldownAccess(
  error: unknown,
  userId: string,
  classId: string,
  close: () => void,
  taskId?: string
) {
  const deny = useContext(ClassAccess);
  const client = useQueryClient();
  useLayoutEffect(() => {
    const status = httpStatus(error);
    if (status === 403) {
      deny?.(error);
      return;
    }
    if (status !== 404) return;
    close();
    void client.resetQueries({
      queryKey: ["teacher-classes", userId],
      predicate: ({ queryKey: [, , resource, id] }) =>
        resource === "task"
          ? !!taskId && id === taskId
          : id === classId &&
            ["detail", "members", "sources"].includes(String(resource))
    });
  }, [client, deny, error, userId, classId, taskId, close]);
}

export function Load({
  classScope = false,
  query,
  waiting = false,
  compact = false,
  label
}: {
  classScope?: boolean;
  query: { error: unknown; refetch: () => Promise<unknown> };
  waiting?: boolean;
  compact?: boolean;
  label?: string;
}) {
  const t = useWebText(webClass);
  const deny = useContext(ClassAccess);
  useEffect(() => {
    if (classScope && [403, 404].includes(httpStatus(query.error)))
      deny?.(query.error);
  }, [deny, query.error, classScope]);
  if (!waiting && query.error)
    return (
      <div className="rounded-2xl bg-muted/70 p-4 text-center">
        <Problem error={query.error} read />
        <Button
          type="button"
          variant="link"
          onClick={() => void query.refetch()}
        >
          {t("webClass:retry")}
        </Button>
      </div>
    );
  if (compact)
    return (
      <div
        className={`${classTabStateClass} grid min-h-28 place-items-center text-sm text-foreground-muted`}
      >
        <span role="status">{label ?? t("webClass:loading")}</span>
      </div>
    );
  return (
    <PageNotice>
      <span role="status">{label ?? t("webClass:loading")}</span>
      <span
        aria-hidden
        className="mx-auto mt-3 block h-2 w-1/3 rounded-full bg-border motion-safe:animate-pulse"
      />
    </PageNotice>
  );
}
export function useFilters(userId: string, key: string) {
  const client = useQueryClient();
  const [cacheKey] = useState(() => ["class-view", userId, key]);
  const [saved] = useState(() =>
    client.getQueryData<{
      input: string;
      page: number;
      sort: ClassSort;
      history?: boolean;
      scroll: number;
    }>(cacheKey)
  );
  const search = useSearch(saved);
  const [sort, setSort] = useState<ClassSort>(saved?.sort ?? "progress");
  const [history, setHistory] = useState(saved?.history ?? false);
  const { input, page } = search;
  useEffect(() => {
    // 列表筛选按账号保留到会话结束，切换账号时由 Providers 清理。
    if (key === "classes" || key === "tasks" || key.startsWith("student-"))
      client.setQueryDefaults(cacheKey, { gcTime: Infinity });
  }, [client, cacheKey, key]);
  useEffect(() => {
    client.setQueryData(cacheKey, { input, page, sort, history, scroll: 0 });
  }, [client, cacheKey, input, page, sort, history]);
  const [scroll, setScroll] = useState(saved?.scroll ?? 0);
  function remember() {
    client.setQueryData(cacheKey, {
      input,
      page,
      sort,
      history,
      scroll: window.scrollY
    });
  }
  function restore() {
    if (scroll) {
      window.scrollTo(0, scroll);
      setScroll(0);
    }
  }
  function reset() {
    search.change("");
    setScroll(0);
    client.removeQueries({ queryKey: cacheKey, exact: true });
  }
  return {
    ...search,
    sort,
    setSort,
    history,
    setHistory,
    remember,
    restore,
    reset
  };
}
export type Filters = ReturnType<typeof useFilters>;
export function Search({
  filters,
  label,
  actions,
  compact = false
}: {
  filters: Filters;
  label: string;
  actions?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? "mb-3 flex flex-wrap items-center justify-between gap-2"
          : "mb-5 flex flex-wrap items-center justify-between gap-3"
      }
    >
      <SearchField
        compact={compact}
        maxLength={100}
        placeholder={label}
        aria-label={label}
        value={filters.input}
        onValueChange={filters.change}
        className={
          compact
            ? "min-w-[min(10rem,100%)] flex-1"
            : "min-w-[min(16rem,100%)] flex-1 [&_input]:text-base"
        }
      />
      {actions}
    </div>
  );
}
export function ClassEmptyState({
  title,
  children
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <EmptyState className={`${classTabStateClass} space-y-3`}>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {children}
    </EmptyState>
  );
}
export function Blank({ filters, label }: { filters: Filters; label: string }) {
  const t = useWebText(webClass);
  return (
    <EmptyState description={filters.q ? t("webClass:no_match") : label}>
      {filters.q && (
        <Button type="button" variant="link" onClick={() => filters.change("")}>
          {t("webClass:clear")}
        </Button>
      )}
    </EmptyState>
  );
}
export function Choice<T extends string>({
  label,
  value,
  choices,
  onChange
}: {
  label: string;
  value: T;
  choices: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-auto max-w-full" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-72 overflow-y-auto">
        {choices.map(([v, s]) => (
          <SelectItem key={v} value={v}>
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function ratio(n: number, d: number) {
  return d ? Math.round((n / d) * 100) + "%" : "—";
}
export function Metrics({ stats }: { stats: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-4 rounded-2xl bg-muted/60 p-4 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none">
      {stats.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-foreground-muted">{label}</dt>
          <dd className="mt-1.5 text-lg font-semibold tabular-nums">
            {value ?? "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function TaskHistorySwitch({
  history,
  onChange
}: {
  history: boolean;
  onChange: (history: boolean) => void;
}) {
  const t = useWebText(webClass);
  return (
    <Segmented
      label={t("webClass:task_period")}
      value={history}
      options={[
        { value: false, label: t("webClass:current_tasks") },
        { value: true, label: t("webClass:history_tasks") }
      ]}
      onChange={onChange}
    />
  );
}

export function TaskListDetails({ children }: { children: ReactNode }) {
  const t = useWebText(webClass);
  return (
    <details className="min-w-0 text-xs leading-5 text-foreground-muted">
      <summary className="w-fit cursor-pointer rounded-sm py-1.5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
        {t("webClass:task_information")}
      </summary>
      <div className="space-y-1 break-words pb-1 pt-0.5">{children}</div>
    </details>
  );
}
export function Progress({ p }: { p: ClassProgress }) {
  const t = useWebText(webClass);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-between gap-1 text-sm tabular-nums">
        <strong>{ratio(p.covered, p.total)}</strong>
        {p.total > 0 && (
          <span className="text-foreground-muted">
            {p.covered} / {p.total}
          </span>
        )}
      </div>
      {p.total > 0 && (
        <LearningProgressBar
          value={p.covered}
          max={p.total}
          label={t("webClass:coverage")}
        />
      )}
    </div>
  );
}
export function Totals({ p }: { p: ClassProgress }) {
  const t = useWebText(webClass);
  return (
    <Metrics
      stats={[
        [t("webClass:coverage"), ratio(p.covered, p.total)],
        [t("webClass:accuracy"), ratio(p.correct, p.graded)],
        [t("webClass:answered"), p.answered]
      ]}
    />
  );
}
export function Range({
  min,
  max
}: {
  min: number | null;
  max: number | null;
}) {
  const t = useWebText(webClass);
  return (
    <>
      {t("webClass:questions")}{" "}
      {min == null || max == null
        ? t("webClass:varies")
        : min === max
          ? min
          : min + "–" + max}
    </>
  );
}
export function TaskStatus({
  status,
  blocked,
  student = false
}: {
  status: string;
  blocked: boolean;
  student?: boolean;
}) {
  const t = useWebText(webClass);
  const labels: Record<string, string> = {
    ready: t("webClass:ready"),
    scheduled: t("webClass:scheduled"),
    completed: t("webClass:completed"),
    expired: t("webClass:expired"),
    empty: student ? t("webClass:no_goals") : t("webClass:no_participants"),
    paused: t("webClass:paused"),
    today_completed: t("webClass:done_today")
  };
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5">
      <TaskStatusBadge
        label={labels[status] ?? "—"}
        state={status === "expired" ? "invalidated" : status}
      />
      {status === "expired" && (
        <span className="text-foreground-muted">
          {t("webClass:expired_hint")}
        </span>
      )}
      {blocked && <span className="text-danger">{t("webClass:blocked")}</span>}
    </span>
  );
}
export function TaskKind({ kind }: { kind: string }) {
  const t = useWebText(webClass);
  return t(
    kind === "fixed"
      ? "webClass:fixed"
      : kind === "daily"
        ? "webClass:daily"
        : "webClass:longterm"
  );
}
