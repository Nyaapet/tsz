import { useControlsDisabled } from "./context.js";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode
} from "react";

export interface InputProps extends ComponentPropsWithRef<"input"> {
  allowClear?: boolean;
  clearLabel?: string;
  leadingIcon?: ReactNode;
  wrapperClassName?: string;
}

export function Input({
  ref,
  disabled: disabledProp,
  allowClear = false,
  clearLabel = "清空",
  leadingIcon,
  wrapperClassName = "",
  className = "",
  onChange,
  onKeyDown,
  onCompositionStart,
  onCompositionEnd,
  ...props
}: InputProps) {
  const inherited = useControlsDisabled();
  const disabled = disabledProp ?? inherited;
  const node = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  useImperativeHandle(ref, () => node.current!, []);
  const [filled, setFilled] = useState(
    () => String(props.defaultValue ?? "").length > 0
  );
  const controlled = props.value != null;
  const clearable =
    allowClear &&
    !disabled &&
    !props.readOnly &&
    (controlled ? String(props.value).length > 0 : filled);

  useEffect(() => {
    const form = node.current?.form;
    if (!form || controlled) return;
    const reset = () =>
      queueMicrotask(() => setFilled(Boolean(node.current?.value)));
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [controlled, props.form]);

  function clear() {
    const field = node.current;
    if (!field || !clearable) return;
    // 走原生输入事件，让表单和受控输入都收到同一次清空。
    const win = field.ownerDocument.defaultView!;
    const setter = Object.getOwnPropertyDescriptor(
      win.HTMLInputElement.prototype,
      "value"
    )!.set!;
    setter.call(field, "");
    field.dispatchEvent(new win.Event("input", { bubbles: true }));
    field.focus();
  }

  return (
    <span
      className={`ny-input-wrap ${wrapperClassName}`}
      data-leading={leadingIcon != null || undefined}
      data-clear={allowClear || undefined}
    >
      {leadingIcon != null && (
        <span className="ny-leading" aria-hidden="true">
          {leadingIcon}
        </span>
      )}
      <input
        {...props}
        disabled={disabled}
        className={`ny-input ${className}`}
        ref={node}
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
            event.key !== "Escape" ||
            !clearable ||
            event.defaultPrevented ||
            event.nativeEvent.isComposing ||
            composing.current
          )
            return;
          event.preventDefault();
          event.stopPropagation();
          clear();
        }}
        onChange={(event) => {
          if (!controlled) setFilled(Boolean(event.target.value));
          onChange?.(event);
        }}
      />
      {clearable && (
        <button
          className="ny-clear"
          type="button"
          aria-label={clearLabel}
          onMouseDown={(e) => e.preventDefault()}
          onClick={clear}
        >
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
          >
            <path
              d="M4 4l8 8m0-8-8 8"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.6"
            />
          </svg>
        </button>
      )}
    </span>
  );
}
