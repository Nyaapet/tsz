import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@tsz/ui/components/empty-state";

// 整页留白随视口变化；并列分区共用较短的内容区，面板内不再嵌套背景。
export function ListEmpty({
  variant = "section",
  icon: Icon,
  heading,
  description,
  children,
  role
}: {
  variant?: "page" | "section" | "compact";
  icon?: LucideIcon;
  heading?: string;
  description?: ReactNode;
  children?: ReactNode;
  role?: "status" | "group";
}) {
  const spacing = {
    page: "py-[clamp(2rem,8svh,6rem)] sm:py-[clamp(3rem,11svh,8rem)]",
    section: "rounded-2xl bg-surface/65 py-8 sm:py-10",
    compact: "py-4 sm:py-5"
  };
  return (
    <EmptyState
      role={role}
      aria-label={role === "group" ? heading : undefined}
      className={`flex w-full flex-col items-center px-5 text-center ${spacing[variant]}`}
    >
      {Icon && (
        <Icon
          aria-hidden
          strokeWidth={1.5}
          className="mb-4 size-9 text-foreground-subtle"
        />
      )}
      {heading && (
        <p className="max-w-md text-base font-semibold leading-6 text-foreground">
          {heading}
        </p>
      )}
      {description && (
        <div
          className={`max-w-sm text-pretty leading-6 ${heading ? "mt-1.5" : ""}`}
        >
          {description}
        </div>
      )}
      {children}
    </EmptyState>
  );
}
