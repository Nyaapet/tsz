import { useControlsDisabled } from "./context.js";
import * as R from "@radix-ui/react-select";
import {
  useContext,
  useState,
  useRef,
  useImperativeHandle,
  type ComponentPropsWithRef
} from "react";
import { ThemeHost } from "./theme.js";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}
export interface SelectProps extends Omit<
  ComponentPropsWithRef<"button">,
  "type" | "value" | "defaultValue" | "onChange" | "children" | "form"
> {
  options: readonly SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  form?: string;
}
export function Select({
  options,
  value,
  defaultValue,
  onChange,
  required,
  placeholder,
  name,
  form,
  disabled,
  className = "",
  ref,
  ...trigger
}: SelectProps) {
  const inherited = useControlsDisabled();
  const host = useContext(ThemeHost);
  const button = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => button.current!, []);
  const [boundary, setBoundary] = useState<HTMLElement | null>(null);
  const [initialValue] = useState(value ?? defaultValue ?? "");
  const [localValue, setLocalValue] = useState(initialValue);
  const current = value ?? localValue;
  // 原生表单与可见标签共用匹配结果，选项失效时避免浏览器默认提交第一项。
  const selected = options.find((option) => option.value === current);
  function change(next: string) {
    // 空串是 Radix 在初次挂载尚无匹配项时记录的重置值。
    // 此时以当前选项重新匹配原始默认值，避免异步加载后重置丢失选择。
    const target = next || initialValue;
    const valid = options.some((item) => item.value === target) ? target : "";
    if (value === undefined) setLocalValue(valid);
    onChange?.(valid);
  }
  return (
    <R.Root
      value={selected?.value ?? ""}
      onValueChange={change}
      onOpenChange={(open) => {
        if (open)
          setBoundary(
            button.current?.closest<HTMLElement>('[role="dialog"],.ny-theme') ??
              null
          );
      }}
      name={name}
      form={form}
      required={required}
      disabled={disabled ?? inherited}
    >
      <R.Trigger {...trigger} ref={button} className={`ny-select ${className}`}>
        <R.Value placeholder={placeholder}>{selected?.label}</R.Value>
        <R.Icon asChild>
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
          >
            <path
              d="m4 6 4 4 4-4"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </R.Icon>
      </R.Trigger>
      <R.Portal container={boundary ?? host}>
        <R.Content
          onEscapeKeyDown={(event) => event.stopPropagation()}
          position="popper"
          sideOffset={5}
          collisionPadding={8}
          className="ny-menu"
        >
          <R.Viewport>
            {options.map((option) => (
              <R.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="ny-option"
              >
                <R.ItemText>{option.label}</R.ItemText>
                <R.ItemIndicator aria-hidden="true">✓</R.ItemIndicator>
              </R.Item>
            ))}
          </R.Viewport>
        </R.Content>
      </R.Portal>
    </R.Root>
  );
}
