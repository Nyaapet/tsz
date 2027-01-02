import { ButtonElement } from "../button.js";
import { useTranslation } from "../locale.js";
import {
  forwardRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode
} from "react";
import {
  CircleAlert,
  CircleCheck,
  Info,
  LoaderCircle,
  TriangleAlert,
  X
} from "lucide-react";
import { useControlSize, useControlsDisabled } from "../context.js";
import type { Size } from "./layout.js";

export interface ButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "type" | "color"
> {
  type?: "primary" | "default" | "text" | "link" | "dashed";
  htmlType?: ButtonHTMLAttributes<HTMLButtonElement>["type"];
  size?: Size;
  color?: string;
  variant?: string;
  danger?: boolean;
  loading?: boolean;
  block?: boolean;
  ghost?: boolean;
  shape?: "circle" | "round" | "default";
  classNames?: { root?: string };
  icon?: ReactNode;
  iconPlacement?: "start" | "end";
  href?: string;
  target?: string;
  rel?: string;
  referrerPolicy?: AnchorHTMLAttributes<HTMLAnchorElement>["referrerPolicy"];
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      type = "default",
      htmlType = "button",
      size,
      color,
      variant,
      danger,
      loading,
      block,
      ghost,
      icon,
      iconPlacement = "start",
      shape,
      classNames,
      href,
      disabled,
      className = "",
      children,
      ...props
    },
    ref
  ) {
    const inherited = useControlsDisabled();
    size = useControlSize(size) ?? "middle";
    const off = loading || (disabled ?? inherited);
    const glyph = loading ? (
      <LoaderCircle aria-hidden="true" className="ny-ui-spinner" />
    ) : (
      icon
    );
    const cls = [
      classNames?.root,
      shape && `ny-ui-btn-${shape}`,
      `ny-ui-btn ny-ui-btn-${type} ny-ui-btn-${size === "small" ? "sm" : size === "large" ? "lg" : "middle"}`,
      variant && `ny-ui-btn-${variant}`,
      (danger || color === "danger") && "ny-ui-btn-dangerous",
      block && "ny-ui-btn-block",
      ghost && "ny-ui-btn-ghost",
      loading && "ny-ui-btn-loading",
      !children && "ny-ui-btn-icon-only",
      className
    ]
      .filter(Boolean)
      .join(" ");
    const content = (
      <>
        {iconPlacement === "start" && glyph && (
          <span className="ny-ui-btn-icon">{glyph}</span>
        )}
        {typeof children === "string" ? <span>{children}</span> : children}
        {iconPlacement === "end" && glyph && (
          <span className="ny-ui-btn-icon">{glyph}</span>
        )}
      </>
    );
    if (href)
      return (
        <a
          {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)}
          href={off ? undefined : href}
          aria-disabled={off || undefined}
          className={cls}
          onClick={
            off
              ? (e) => e.preventDefault()
              : (props.onClick as AnchorHTMLAttributes<HTMLAnchorElement>["onClick"])
          }
        >
          {content}
        </a>
      );
    return (
      <ButtonElement
        {...props}
        ref={ref}
        type={htmlType}
        className={cls}
        disabled={disabled}
        loading={loading}
      >
        {content}
      </ButtonElement>
    );
  }
);

type Div = ComponentPropsWithRef<"div">;
export function Spin({
  children,
  size = "middle",
  description,
  className = "",
  ...props
}: Div & { size?: Size; description?: ReactNode }) {
  return (
    <div
      {...props}
      role={props.role ?? "status"}
      className={`ny-ui-spin ny-ui-spin-${size} ${className}`}
    >
      <LoaderCircle aria-hidden="true" className="ny-ui-spinner" />
      {description}
      {children}
    </div>
  );
}
export function Alert({
  title,
  description,
  action,
  showIcon,
  icon,
  type = "info",
  closable,
  onClose,
  className = "",
  ...props
}: Omit<Div, "title" | "onClose"> & {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  type?: "info" | "warning" | "success" | "error";
  showIcon?: boolean;
  icon?: ReactNode;
  closable?: boolean | { "aria-label"?: string };
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  const Icon = {
    info: Info,
    success: CircleCheck,
    warning: TriangleAlert,
    error: CircleAlert
  }[type];
  return (
    <div
      {...props}
      role={props.role ?? "alert"}
      className={`ny-ui-alert ny-ui-alert-${type} ${className}`}
    >
      {showIcon && <span className="ny-ui-alert-icon">{icon ?? <Icon />}</span>}
      <div className="ny-ui-alert-content">
        {title && <div className="ny-ui-alert-title">{title}</div>}
        {description && (
          <div className="ny-ui-alert-description">{description}</div>
        )}
      </div>
      {action && <div className="ny-ui-alert-action">{action}</div>}
      {closable && (
        <button
          type="button"
          className="ny-ui-icon-action"
          aria-label={
            typeof closable === "object"
              ? (closable["aria-label"] ?? t("actions.close"))
              : t("actions.close")
          }
          onClick={() => {
            setClosed(true);
            onClose?.();
          }}
        >
          <X />
        </button>
      )}
    </div>
  );
}
export interface AvatarProps extends ComponentPropsWithRef<"span"> {
  icon?: ReactNode;
  src?: string;
  size?: Size | number;
}
export function Avatar({
  icon,
  src,
  children,
  size = "middle",
  style,
  ...props
}: AvatarProps) {
  const width =
    typeof size === "number"
      ? size
      : { small: 24, middle: 32, large: 40 }[size];
  return (
    <span
      {...props}
      className="ny-ui-avatar"
      style={{ width, height: width, ...style }}
    >
      {src ? <img src={src} alt="" /> : (icon ?? children)}
    </span>
  );
}
export function Tag({
  color,
  variant,
  style,
  className = "",
  ...props
}: ComponentPropsWithRef<"span"> & { color?: string; variant?: string }) {
  const custom = color?.startsWith("#");
  return (
    <span
      {...props}
      data-color={color}
      data-variant={variant}
      className={`ny-ui-tag ny-ui-tag-${color ?? "default"} ${className}`}
      style={{ ...(custom ? { color, borderColor: color } : {}), ...style }}
    />
  );
}
export function Badge({
  count,
  status,
  text,
  children,
  title,
  size,
  ...props
}: Omit<ComponentPropsWithRef<"span">, "title"> & {
  count?: ReactNode;
  status?: string;
  text?: ReactNode;
  title?: string;
  size?: Size;
}) {
  if (!children && !text && !status && !count) return null;
  return (
    <span {...props} className="ny-ui-badge" data-size={size} title={title}>
      {children}
      {status && <i data-status={status} />} {text}
      {count !== undefined && count !== 0 && (
        <sup className="ny-ui-badge-count">{count}</sup>
      )}
    </span>
  );
}
export function Progress({
  percent = 0,
  showInfo = true,
  size,
  className = "",
  ...props
}: Div & {
  percent?: number;
  showInfo?: boolean;
  size?: Size | number | [number | string, number];
}) {
  return (
    <div {...props} className={`ny-ui-progress ${className}`}>
      <progress
        aria-label={props["aria-label"]}
        max={100}
        value={percent}
        style={
          Array.isArray(size)
            ? ({ height: size[1], width: size[0] } as CSSProperties)
            : undefined
        }
      />
      {showInfo && `${percent}%`}
    </div>
  );
}

type RetryAlertProps = Omit<Parameters<typeof Alert>[0], "type" | "action"> & {
  retryLabel: ReactNode;
  onRetry: NonNullable<ButtonProps["onClick"]>;
  retrySize?: ButtonProps["size"];
};

/** 显示一次失败，重试策略和异步状态由发起请求的一方管理。 */
export function RetryAlert({
  retryLabel,
  onRetry,
  retrySize,
  ...alert
}: RetryAlertProps) {
  return (
    <Alert
      {...alert}
      type="error"
      action={
        <Button size={retrySize} onClick={onRetry}>
          {retryLabel}
        </Button>
      }
    />
  );
}
