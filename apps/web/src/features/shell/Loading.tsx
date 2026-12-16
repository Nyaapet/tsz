import type { ReactNode } from "react";

export function ListSkeleton({
  children,
  grid = false,
  rows = grid ? 4 : 3
}: {
  children: ReactNode;
  grid?: boolean;
  rows?: number;
}) {
  return (
    <div role="status" data-page-pending="" className="w-full">
      <span className="sr-only">{children}</span>
      <div
        aria-hidden
        className={grid ? "grid gap-4 md:grid-cols-2" : "space-y-3"}
      >
        {Array.from({ length: rows }, (_, i) => (
          <div
            key={i}
            className={`glass flex flex-col justify-center gap-4 rounded-3xl px-6 motion-safe:animate-pulse ${grid ? "h-40" : "h-28"}`}
          >
            <div className="h-4 w-2/5 rounded-full bg-border" />
            <div className="h-3 w-2/3 rounded-full bg-border/60" />
          </div>
        ))}
      </div>
    </div>
  );
}

// 旧列表只供定位，避免在新条件下误操作旧记录。
export function UpdatingList({
  busy,
  className = "",
  children
}: {
  busy: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      aria-busy={busy}
      data-page-pending={busy ? "" : undefined}
      inert={busy}
      className={`transition-opacity aria-busy:delay-150 aria-busy:opacity-60 motion-reduce:transition-none ${className}`}
    >
      {children}
    </div>
  );
}
