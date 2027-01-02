"use client";

import type { ReactNode } from "react";
import { cn } from "@nyaapet/ui/lib/cn";
import { Segmented } from "@/features/shell/Page";

export function PracticeStage({
  header,
  footer,
  children,
  className
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("practice-stage mx-auto w-full", className)}>
      {header}
      <section>{children}</section>
      {footer}
    </div>
  );
}

export function PracticeStagePrompt({
  children,
  className
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("practice-prompt", className)}>{children}</div>;
}

export function PracticeStageAction({
  children,
  className
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("practice-action", className)}>{children}</div>;
}

/**
 * 新版《本轮总结》概览与筛选卡：
 * 双段语义比例条（品牌蓝 = 合格/答对，语义红 = 待加强/错题）+ 可选 Segmented 筛选。
 */
export function SummaryRatioCard<T extends string>({
  passLabel,
  passCount,
  failLabel,
  failCount,
  rateLabel,
  emptyRateLabel,
  filterLabel,
  filterValue,
  filterOptions,
  onFilterChange
}: {
  passLabel: string;
  passCount: number;
  failLabel: string;
  failCount: number;
  rateLabel: string;
  emptyRateLabel?: string;
  filterLabel?: string;
  filterValue?: T;
  filterOptions?: readonly { value: T; label: string }[];
  onFilterChange?: (value: T) => void;
}) {
  const total = passCount + failCount;
  const passPct = total > 0 ? Math.round((passCount / total) * 100) : 0;
  const failPct = total > 0 ? 100 - passPct : 0;

  return (
    <section className="glass rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-medium tabular-nums">
          <span className="inline-flex items-center gap-2 text-foreground">
            <span aria-hidden className="size-2 rounded-full bg-primary" />
            {passLabel} {passCount}
          </span>
          <span className="inline-flex items-center gap-2 text-foreground">
            <span aria-hidden className="size-2 rounded-full bg-danger/80" />
            {failLabel} {failCount}
          </span>
        </div>
        <span className="font-semibold tabular-nums text-foreground-muted">
          {total === 0 && emptyRateLabel
            ? emptyRateLabel
            : `${rateLabel} ${passPct}%`}
        </span>
      </div>

      <div
        className="mt-3 flex h-3 w-full gap-1 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`${passLabel} ${passCount}，${failLabel} ${failCount}`}
      >
        {passPct > 0 && (
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${passPct}%` }}
          />
        )}
        {failPct > 0 && (
          <div
            className="h-full rounded-full bg-danger/80 transition-[width] duration-500"
            style={{ width: `${failPct}%` }}
          />
        )}
      </div>

      {filterLabel &&
        filterOptions &&
        filterValue !== undefined &&
        onFilterChange && (
          <div className="mt-4 [&>div]:w-full sm:[&>div]:w-auto">
            <p className="mb-2 text-sm text-foreground-muted">{filterLabel}</p>
            <Segmented
              label={filterLabel}
              value={filterValue}
              options={filterOptions}
              onChange={onFilterChange}
            />
          </div>
        )}
    </section>
  );
}
