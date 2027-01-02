import { Check, CircleAlert, Copy, Pencil } from "lucide-react";
import { useTranslation } from "../locale.js";
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ElementType,
  type Ref,
  type ReactNode
} from "react";

import { copyText } from "../lib/clipboard.js";
import { Input } from "../forms/Input.js";

interface TextProps extends ComponentPropsWithoutRef<"span"> {
  ref?: Ref<HTMLElement>;
  type?: "secondary" | "danger" | "success" | "warning";
  strong?: boolean;
  code?: boolean;
  ellipsis?:
    | boolean
    | {
        tooltip?: ReactNode;
        rows?: number;
        onEllipsis?: (truncated: boolean) => void;
      };
  copyable?: boolean | { text?: string; tooltips?: ReactNode | ReactNode[] };
  editable?:
    | false
    | {
        tooltip?: string;
        text?: string;
        maxLength?: number;
        onChange: (text: string) => void;
      };
}
function TextBlock({
  as: Component = "span",
  ref: forwardedRef,
  type,
  strong,
  code,
  ellipsis,
  copyable,
  editable,
  children,
  className = "",
  style,
  title,
  ...props
}: TextProps & { as?: ElementType }) {
  const ref = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  useImperativeHandle(forwardedRef, () => ref.current!, [Component]);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
      "idle"
    ),
    [editing, setEditing] = useState(false),
    [draft, setDraft] = useState("");
  const rows = typeof ellipsis === "object" ? ellipsis.rows : undefined;
  const onEllipsis =
    typeof ellipsis === "object" ? ellipsis.onEllipsis : undefined;
  const tooltip = typeof ellipsis === "object" ? ellipsis.tooltip : undefined;
  const separateActions = !!(ellipsis && (copyable || editable));
  useLayoutEffect(() => {
    const el = textRef.current ?? ref.current;
    if (!el || !onEllipsis) return;
    const measure = () =>
      onEllipsis(
        el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight
      );
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onEllipsis, children, rows, separateActions, editing]);
  const { t } = useTranslation();
  const copied = copyState === "copied";
  const tip =
    typeof copyable === "object" && Array.isArray(copyable.tooltips)
      ? copyable.tooltips[copied ? 1 : 0]
      : undefined;
  const copyLabel =
    copyState === "failed"
      ? t("actions.copyFailed")
      : typeof tip === "string"
        ? tip
        : copied
          ? t("actions.copied")
          : t("actions.copy");
  const finish = (commit: boolean) => {
    if (commit && editable) editable.onChange(draft.trim());
    setEditing(false);
  };
  let body = children;
  if (strong) body = <strong>{body}</strong>;
  if (code) body = <code>{body}</code>;
  const clamp = rows
    ? {
        display: "-webkit-box",
        WebkitLineClamp: rows,
        WebkitBoxOrient: "vertical" as const,
        whiteSpace: "normal"
      }
    : undefined;
  return (
    <Component
      {...props}
      ref={ref}
      title={title ?? (typeof tooltip === "string" ? tooltip : undefined)}
      className={`ny-ui-typography ${type ? `ny-ui-typography-${type}` : ""} ${separateActions ? "ny-ui-typography-with-actions" : ellipsis ? "ny-ui-typography-ellipsis" : ""} ${className}`}
      style={{
        ...(!separateActions && clamp),
        ...style
      }}
    >
      {editing ? (
        <Input.TextArea
          aria-label={(editable && editable.tooltip) || t("actions.edit")}
          autoFocus
          maxLength={editable ? editable.maxLength : undefined}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => finish(true)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              finish(true);
            }
            if (e.key === "Escape") {
              e.preventDefault();
              finish(false);
            }
          }}
        />
      ) : separateActions ? (
        <span ref={textRef} className="ny-ui-typography-ellipsis" style={clamp}>
          {body}
        </span>
      ) : (
        body
      )}
      {editable && !editing && (
        <button
          className="ny-ui-typography-edit ny-ui-icon-action"
          type="button"
          aria-label={editable.tooltip ?? t("actions.edit")}
          title={editable.tooltip}
          onClick={() => {
            setDraft(
              editable.text ??
                (typeof children === "string"
                  ? children
                  : (ref.current?.textContent ?? ""))
            );
            setEditing(true);
          }}
        >
          <Pencil />
        </button>
      )}
      {copyable && (
        <button
          type="button"
          className="ny-ui-typography-copy ny-ui-icon-action"
          aria-label={copyLabel}
          title={copyLabel}
          onClick={async () => {
            const value =
              typeof copyable === "object" ? copyable.text : undefined;
            const ok = await copyText(
              value ??
                textRef.current?.textContent ??
                ref.current?.textContent ??
                ""
            );
            setCopyState(ok ? "copied" : "failed");
          }}
        >
          {copied ? (
            <Check />
          ) : copyState === "failed" ? (
            <CircleAlert />
          ) : (
            <Copy />
          )}
        </button>
      )}
    </Component>
  );
}
export const Typography = {
  Text: TextBlock,
  Paragraph: (props: TextProps) => <TextBlock {...props} as="div" />,
  Link: ({ className = "", ...props }: ComponentPropsWithoutRef<"a">) => (
    <a {...props} className={`ny-ui-typography ny-ui-link ${className}`} />
  ),
  Title: ({
    level = 1,
    ...props
  }: TextProps & { level?: 1 | 2 | 3 | 4 | 5 }) => (
    <TextBlock
      {...props}
      as={`h${level}`}
      className={`ny-ui-typography-h${level} ${props.className ?? ""}`}
    />
  )
};

interface CopyableTextProps {
  /** 要展示并复制的文本；空 / 未定义时渲染占位。 */
  value?: string | null;
  /**
   * 单行截断并悬停显示全文。传数字时限制最大宽度（像素）。
   * 传 true 时跟随容器宽度。默认不截断。
   */
  ellipsis?: boolean | number;
  /** 空值占位，默认「-」。 */
  placeholder?: string;
  tooltips?: [ReactNode, ReactNode];
}

export function CopyableText({
  value,
  ellipsis,
  tooltips,
  placeholder = "-"
}: CopyableTextProps) {
  if (!value) return <>{placeholder}</>;
  const maxWidth = typeof ellipsis === "number" ? ellipsis : undefined;
  return (
    <Typography.Text
      ellipsis={ellipsis ? { tooltip: value } : undefined}
      copyable={{ text: value, tooltips }}
      style={maxWidth ? { maxWidth } : undefined}
    >
      {value}
    </Typography.Text>
  );
}
