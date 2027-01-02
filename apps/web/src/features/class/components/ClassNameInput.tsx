"use client";

import { useQuery } from "@tanstack/react-query";
import { Input } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { useEffect, useId, useState, type ComponentProps } from "react";
import { api } from "@/lib/request";

type Props = Pick<
  ComponentProps<typeof Input>,
  "id" | "placeholder" | "disabled" | "aria-invalid" | "aria-describedby"
> & {
  userId: string;
  kind: "class" | "school";
  schoolName?: string;
  value: string;
  onValueChange: (value: string) => void;
};

export function ClassNameInput({
  userId,
  kind,
  schoolName,
  value,
  onValueChange,
  ...inputProps
}: Props) {
  const listId = useId();
  const [editing, setEditing] = useState(false);
  const [composing, setComposing] = useState(false);
  const [active, setActive] = useState(-1);
  const [debounced, setDebounced] = useState<{
    value: string;
    schoolName?: string;
  }>();
  const q = value.trim();
  const canSuggest =
    editing &&
    !composing &&
    !inputProps.disabled &&
    !inputProps["aria-invalid"] &&
    Array.from(q.normalize("NFKC").replace(/\s/gu, "")).length >= 2;
  useEffect(() => {
    if (!canSuggest) return;
    const timer = window.setTimeout(
      () => setDebounced({ value, schoolName }),
      250
    );
    return () => window.clearTimeout(timer);
  }, [canSuggest, value, schoolName]);

  const ready = Boolean(
    canSuggest &&
    debounced?.value === value &&
    debounced.schoolName === schoolName
  );
  const { data } = useQuery({
    queryKey: [
      "teacher-classes",
      userId,
      "name-suggestions",
      kind,
      ready ? q : null,
      ready ? schoolName : undefined
    ],
    queryFn: ({ signal }) =>
      api.teacherClasses.suggestNames(
        kind === "school" ? { kind, q } : { kind, q, school_name: schoolName },
        { signal }
      ),
    enabled: ready,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false
  });
  const items = ready ? (data?.items ?? []) : [];
  const open = items.length > 0;
  const selected = items[active];
  const optionId = (index: number) => `${listId}-${index}`;

  function dismiss() {
    setEditing(false);
    setActive(-1);
    setDebounced(undefined);
  }

  function select(name: string) {
    dismiss();
    onValueChange(name);
  }

  return (
    <>
      <Input
        {...inputProps}
        className="text-base"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={selected ? optionId(active) : undefined}
        value={value}
        onFocus={() => setEditing(true)}
        onBlur={dismiss}
        onCompositionStart={() => {
          setComposing(true);
          setDebounced(undefined);
        }}
        onCompositionEnd={() => {
          setComposing(false);
          setEditing(true);
        }}
        onChange={(event) => {
          setActive(-1);
          setDebounced(undefined);
          setEditing(true);
          onValueChange(event.target.value);
        }}
        onKeyDown={(event) => {
          if (!open || composing || event.nativeEvent.isComposing) return;
          if (event.key === "Enter" && selected) {
            event.preventDefault();
            select(selected);
          } else if (event.key === "Escape") {
            event.preventDefault();
            dismiss();
          } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const next =
              event.key === "ArrowDown"
                ? (active + 1) % items.length
                : (active <= 0 ? items.length : active) - 1;
            setActive(next);
            document.getElementById(optionId(next))?.scrollIntoView?.({
              block: "nearest"
            });
          }
        }}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={`${inputProps.id}-label`}
          className="max-h-36 overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface p-1 shadow-sm"
        >
          {items.map((name, index) => (
            <li
              key={name}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              className={cn(
                "cursor-pointer break-words rounded-lg px-3 py-2 hover:bg-muted",
                index === active && "bg-muted"
              )}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => select(name)}
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
