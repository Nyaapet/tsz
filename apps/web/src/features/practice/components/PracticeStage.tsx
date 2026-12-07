"use client";

import type { ReactNode } from "react";
import { cn } from "@tsz/ui/lib/cn";
import { Segmented } from "@/features/shell/Page";

/**
 * 统一练题专注舞台（Quizlet 方案 A 四层层次）：
 * L1 顶栏与通栏进度条 → L2 悬浮题面主卡（PracticeStagePrompt）→
 * L3 浅底作答交互舱（PracticeStageAction）→ L4 卡外次要操作带（footer）。
 */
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
    <div className={cn("mx-auto w-full max-w-[44rem] space-y-3.5", className)}>
      {header}
      <section className="overflow-hidden rounded-[24px] border border-border/80 bg-surface shadow-[0_18px_40px_-18px_rgb(15_23_42/0.14),0_2px_6px_rgb(15_23_42/0.04)] dark:border-border dark:shadow-[0_20px_48px_-16px_rgb(0_0_0/0.65),0_0_0_1px_rgb(255_255_255/0.05)]">
        {children}
      </section>
      {footer}
    </div>
  );
}

/** L2 题面内舱：承载词面、音标、词性、释义等核心阅读信息。 */
export function PracticeStagePrompt({
  children,
  className
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("bg-surface px-5 py-6 sm:px-9 sm:py-8", className)}>
      {children}
    </div>
  );
}

/** L3 作答交互舱：与 L2 靠清晰明度差与分隔线形成“上读下操”的层次分离。 */
export function PracticeStageAction({
  children,
  className
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-t border-border/80 bg-muted/75 px-5 py-5 sm:px-9 sm:py-6",
        className
      )}
    >
      {children}
    </div>
  );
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
