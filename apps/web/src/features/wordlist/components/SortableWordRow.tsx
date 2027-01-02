"use client";
import { useWebText } from "@/i18n/client";
import { webWordlistEditor as webWordlist } from "@/i18n/messages/wordlist/editor";

import type { CSSProperties, ReactNode } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowUp, ArrowDown, GripVertical, Trash2 } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";

export function SortableWordRow({
  id,
  index,
  total,
  editable,
  disabled,
  invalid,
  onMove,
  onRemove,
  children
}: {
  id: string;
  index: number;
  total: number;
  editable: boolean;
  disabled: boolean;
  invalid: boolean;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const uiText = useWebText(webWordlist);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id, disabled });

  return (
    <div
      ref={setNodeRef}
      id={`row-${id}`}
      tabIndex={-1}
      style={
        {
          transform: CSS.Transform.toString(transform),
          "--wordlist-sort-transition": transition
        } as CSSProperties
      }
      className={cn(
        "relative scroll-mt-64 rounded-2xl border border-border/80 bg-surface/85 shadow-[0_1px_2px_rgb(0_0_0/0.04)] outline-hidden [transition:var(--wordlist-sort-transition),border-color_150ms_ease,background-color_150ms_ease,box-shadow_150ms_ease] hover:border-border focus-within:border-primary/45 focus-within:bg-surface focus-within:shadow-glass motion-reduce:transition-none sm:scroll-mt-40",
        isDragging && "border-dashed border-primary/40 opacity-30 shadow-none",
        invalid && "border-danger/60 ring-2 ring-danger"
      )}
    >
      <div className="flex min-h-11 items-center justify-between gap-2 rounded-t-2xl border-b border-border/50 bg-muted/25 px-2.5 py-0.5 sm:min-h-12 sm:px-5 sm:py-1">
        {editable ? (
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            disabled={disabled}
            aria-label={uiText("webWordlistEditor:drag_to_reorder_entry_v0", {
              v0: index
            })}
            aria-roledescription={uiText("webWordlistEditor:sortable_entries")}
            title={uiText("webWordlistEditor:drag_to_reorder")}
            className="-ml-1.5 inline-flex h-11 min-w-11 touch-manipulation select-none items-center gap-1.5 rounded-xl px-2 text-xs font-medium tabular-nums text-foreground-muted transition-colors hover:bg-muted/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary enabled:cursor-grab enabled:active:cursor-grabbing disabled:cursor-default"
          >
            <GripVertical
              className="size-3.5 text-foreground-subtle"
              aria-hidden
            />
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted/80 px-1.5 text-xs font-medium text-foreground-muted">
              {index}
            </span>
          </button>
        ) : (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted/80 px-2 text-xs font-medium tabular-nums text-foreground-muted">
            {index}
          </span>
        )}
        <label htmlFor={`word-${id}`} className="sr-only">
          {uiText("webWordlistEditor:entry_v0", { v0: index })}
        </label>
        {editable && (
          <div className="flex shrink-0 items-center">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={uiText("webWordlistEditor:move_up")}
              title={uiText("webWordlistEditor:move_up")}
              disabled={disabled || index === 1}
              onClick={() => onMove(-1)}
            >
              <ArrowUp className="size-4" strokeWidth={1.7} aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={uiText("webWordlistEditor:move_down")}
              title={uiText("webWordlistEditor:move_down")}
              disabled={disabled || index === total}
              onClick={() => onMove(1)}
            >
              <ArrowDown className="size-4" strokeWidth={1.7} aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={uiText("webWordlistEditor:delete")}
              title={uiText("webWordlistEditor:delete_entries")}
              className="text-foreground-muted hover:bg-danger-highlight hover:text-danger"
              disabled={total === 1}
              onClick={onRemove}
            >
              <Trash2 className="size-4" strokeWidth={1.7} aria-hidden />
            </Button>
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
