import { Ban, Check, CircleDot, Clock3 } from "lucide-react";
import { cn } from "@tsz/ui/lib/cn";

function appearanceFor(state?: string) {
  switch (state) {
    case "active":
    case "ready":
      return {
        Icon: CircleDot,
        surface: "bg-primary-muted",
        ink: "text-primary"
      };
    case "completed":
    case "today_completed":
    case "cycle_completed":
      return {
        Icon: Check,
        surface: "bg-success-highlight",
        ink: "text-success"
      };
    case "invalidated":
    case "source_blocked":
      return { Icon: Ban, surface: "bg-danger-highlight", ink: "text-danger" };
    case "expired":
    case "schedule_ended":
      return {
        Icon: Clock3,
        surface: "bg-muted",
        ink: "text-foreground-muted"
      };
  }
}

export function TaskStatusBadge({
  state,
  label
}: {
  state?: string;
  label: string;
}) {
  const appearance = appearanceFor(state);
  const Icon = appearance?.Icon;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium leading-4 text-foreground",
        appearance?.surface ?? "bg-muted"
      )}
    >
      {Icon && (
        <Icon
          aria-hidden
          className={cn("size-3.5 shrink-0", appearance?.ink)}
        />
      )}
      {label}
    </span>
  );
}
