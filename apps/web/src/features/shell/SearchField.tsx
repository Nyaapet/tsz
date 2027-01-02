"use client";
import { useWebText } from "@/i18n/client";
import { webShell } from "@/i18n/messages/shell";

import { forwardRef, useRef, type InputHTMLAttributes } from "react";
import { Search, X } from "@/icons";
import { Button, Input } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";

type SearchFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange" | "defaultValue"
> & {
  value: string;
  onValueChange: (value: string) => void;
  onClear?: () => void;
  compact?: boolean;
};

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(
  function SearchField(
    {
      value,
      onValueChange,
      onClear,
      compact = false,
      className,
      disabled,
      readOnly,
      onKeyDown,
      onCompositionStart,
      onCompositionEnd,
      ...props
    },
    ref
  ) {
    const uiText = useWebText(webShell);
    const input = useRef<HTMLInputElement | null>(null);
    const composing = useRef(false);
    function clear() {
      onValueChange("");
      onClear?.();
      input.current?.focus();
    }
    return (
      <div className={cn("relative min-w-0", className)}>
        <Search
          className={cn(
            "pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-foreground-muted",
            compact ? "left-3" : "left-4"
          )}
          strokeWidth={1.8}
          aria-hidden
        />
        <Input
          {...props}
          ref={(element) => {
            input.current = element;
            if (typeof ref === "function") ref(element);
            else if (ref) ref.current = element;
          }}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={value}
          disabled={disabled}
          readOnly={readOnly}
          onChange={(event) => onValueChange(event.target.value)}
          onCompositionStart={(event) => {
            composing.current = true;
            onCompositionStart?.(event);
          }}
          onCompositionEnd={(event) => {
            composing.current = false;
            onCompositionEnd?.(event);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (
              !event.defaultPrevented &&
              event.key === "Escape" &&
              !event.nativeEvent.isComposing &&
              !composing.current &&
              !disabled &&
              !readOnly &&
              value
            ) {
              event.preventDefault();
              event.stopPropagation();
              clear();
            }
          }}
          className={cn(
            "[&::-webkit-search-cancel-button]:appearance-none",
            // iOS Safari 会在聚焦小于 16px 的输入框时放大页面。
            compact ? "min-h-10 pl-9 pr-10 text-base/5" : "min-h-12 pl-11 pr-12"
          )}
        />
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled || readOnly}
            aria-label={uiText("webShell:clear_search")}
            onClick={clear}
            className={cn(
              "absolute right-0.5 top-1/2 -translate-y-1/2",
              compact ? "touch-target size-9" : "size-11"
            )}
          >
            <X className="size-4" aria-hidden />
          </Button>
        )}
      </div>
    );
  }
);
