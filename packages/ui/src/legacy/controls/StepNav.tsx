import type { ReactNode } from "react";
import { CheckIcon } from "lucide-react";
import { useControlsDisabled } from "../context.js";

export function StepNav<K extends string>({
  label,
  items,
  current: active,
  completedLabel = "已完成",
  onChange,
  classNames,
  variant = "segmented"
}: {
  label: string;
  items: readonly {
    key: K;
    title: ReactNode;
    subtitle?: ReactNode;
    completed?: boolean;
    disabled?: boolean;
  }[];
  current: K;
  completedLabel?: string;
  onChange?: (key: K) => void;
  classNames?: Partial<Record<"root" | "step" | "index", string>>;
  variant?: "segmented" | "classic";
}) {
  const disabledAll = useControlsDisabled();
  return (
    <nav
      className={classNames?.root}
      data-ny-ui-steps=""
      data-variant={variant}
      aria-label={label}
    >
      {items.map((step, index) => {
        const current = active === step.key;
        const finished = step.completed && !current;
        const disabled = disabledAll || step.disabled || !onChange;
        return (
          <button
            key={step.key}
            type="button"
            disabled={disabled}
            aria-current={current ? "step" : undefined}
            className={classNames?.step}
            data-ny-ui-step=""
            onClick={() => {
              if (!current) onChange?.(step.key);
            }}
          >
            <span
              className={classNames?.index}
              data-ny-ui-index=""
              aria-hidden="true"
            >
              {finished ? <CheckIcon /> : index + 1}
            </span>
            <span>
              <strong>{step.title}</strong>
              {step.subtitle && <small>{step.subtitle}</small>}
            </span>
            {finished && (
              <span className="ny-ui-sr-only">{completedLabel}</span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
