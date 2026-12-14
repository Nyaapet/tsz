import { Check, SlidersHorizontal } from "lucide-react";
import type { WordlistSort, WordlistView } from "@tsz/types";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@tsz/ui/components";
import { Segmented, buttonClass } from "@/features/shell/Page";
import { useWebText } from "@/i18n/client";
import { webWordlistDetail } from "@/i18n/messages/wordlist/detail";

type ReadingMode = WordlistView | "simple";

export function ReadingControls({
  compact,
  view,
  onViewChange,
  sort,
  onSortChange,
  levelLabel
}: {
  compact: boolean;
  view?: ReadingMode;
  onViewChange: (value: ReadingMode) => void;
  sort: WordlistSort;
  onSortChange: (value: WordlistSort) => void;
  levelLabel: string | false;
}) {
  const t = useWebText(webWordlistDetail);
  const modes = [
    { value: "simple", label: t("webWordlistDetail:compact") },
    { value: "standard", label: t("webWordlistDetail:standard") },
    { value: "full", label: t("webWordlistDetail:full") }
  ] as const;
  const labels = {
    author: t("webWordlistDetail:author_order"),
    label_asc: t("webWordlistDetail:spelling_a_z"),
    label_desc: t("webWordlistDetail:spelling_z_a")
  } satisfies Record<WordlistSort, string>;
  const sortTitle = t("webWordlistDetail:sort_v0", { v0: labels[sort] });
  const readingTitle = t("webWordlistDetail:reading_mode");
  const check = <Check className="ml-auto size-4 text-primary" aria-hidden />;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {!compact && view && (
        <Segmented
          label={readingTitle}
          value={view}
          options={modes}
          onChange={onViewChange}
        />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {compact ? (
            <Button
              size="icon"
              variant="outline"
              className="size-10"
              aria-label={
                view ? t("webWordlistDetail:reading_and_sort") : sortTitle
              }
            >
              <SlidersHorizontal className="size-4" aria-hidden />
            </Button>
          ) : (
            <button type="button" className={buttonClass}>
              {sortTitle}
            </button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="max-sm:[&_[role=menuitemradio]]:min-h-11"
        >
          {compact && view && (
            <div role="group" aria-label={readingTitle}>
              <DropdownMenuLabel className="text-xs text-foreground-muted">
                {readingTitle}
              </DropdownMenuLabel>
              {modes.map(({ value, label }) => (
                <DropdownMenuItem
                  key={value}
                  role="menuitemradio"
                  aria-checked={view === value}
                  onSelect={() => onViewChange(value)}
                >
                  {label}
                  {view === value && check}
                </DropdownMenuItem>
              ))}
              {levelLabel && (
                <p className="px-3 py-1 text-xs text-foreground-muted">
                  {levelLabel}
                </p>
              )}
              <DropdownMenuSeparator />
            </div>
          )}
          <div role="group" aria-label={sortTitle}>
            {compact && (
              <DropdownMenuLabel className="text-xs text-foreground-muted">
                {sortTitle}
              </DropdownMenuLabel>
            )}
            {(Object.keys(labels) as WordlistSort[]).map((value) => (
              <DropdownMenuItem
                key={value}
                role="menuitemradio"
                aria-checked={sort === value}
                onSelect={() => onSortChange(value)}
              >
                {labels[value]}
                {compact && sort === value && check}
              </DropdownMenuItem>
            ))}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
      {!compact && levelLabel && (
        <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium tracking-wide text-foreground-muted">
          {levelLabel}
        </span>
      )}
    </div>
  );
}
