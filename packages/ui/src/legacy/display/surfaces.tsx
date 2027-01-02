import { useTranslation } from "../locale.js";
import {
  Children,
  isValidElement,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode
} from "react";
import { EmptyState } from "../primitives/empty-state.js";
import { Spin } from "./controls.js";
import type { Size } from "./layout.js";

type Div = ComponentPropsWithRef<"div">;
export function PageHeader({
  headingLevel = 1,
  title,
  breadcrumb,
  actions,
  children,
  className = "",
  ...props
}: Omit<ComponentPropsWithRef<"header">, "title"> & {
  title: ReactNode;
  headingLevel?: 1 | 2 | 3;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <header {...props} className={`ny-ui-page-header ${className}`}>
      {breadcrumb}
      <div className="ny-ui-page-header-main">
        <Heading className="ny-ui-page-header-title">{title}</Heading>
        {actions && <div className="ny-ui-page-header-actions">{actions}</div>}
      </div>
      {children && <div className="ny-ui-page-header-meta">{children}</div>}
    </header>
  );
}

export function Card({
  title,
  extra,
  size = "middle",
  styles,
  loading,
  children,
  className = "",
  ...props
}: Omit<Div, "title"> & {
  title?: ReactNode;
  extra?: ReactNode;
  size?: Size;
  styles?: { body?: CSSProperties; header?: CSSProperties };
  loading?: boolean;
}) {
  return (
    <div {...props} className={`ny-ui-card ny-ui-card-${size} ${className}`}>
      {(title || extra) && (
        <div className="ny-ui-card-head" style={styles?.header}>
          <div className="ny-ui-card-head-wrapper">
            <div className="ny-ui-card-head-title">{title}</div>
            {extra && <div className="ny-ui-card-extra">{extra}</div>}
          </div>
        </div>
      )}
      <div className="ny-ui-card-body" style={styles?.body}>
        {loading ? <Skeleton active /> : children}
      </div>
    </div>
  );
}
export function Empty({
  description,
  ...props
}: Div & { description?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      {...props}
      description={description === undefined ? t("status.noData") : description}
    />
  );
}
export function Skeleton({
  paragraph,
  title = true,
  active
}: {
  paragraph?: boolean | { rows?: number };
  title?: boolean;
  active?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="ny-ui-skeleton"
      role="status"
      aria-label={t("status.loading")}
      data-active={active}
    >
      {title && <i />}
      {paragraph !== false &&
        Array.from(
          { length: typeof paragraph === "object" ? (paragraph.rows ?? 3) : 3 },
          (_, i) => <i key={i} />
        )}
    </div>
  );
}
export function Result({
  status,
  title,
  subTitle,
  extra
}: {
  status?: string | number;
  title?: ReactNode;
  subTitle?: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <div className="ny-ui-result" data-status={status}>
      {title && <div className="ny-ui-result-title">{title}</div>}
      {subTitle && <div className="ny-ui-result-subtitle">{subTitle}</div>}
      {extra && <div className="ny-ui-result-extra">{extra}</div>}
    </div>
  );
}
export function Breadcrumb({
  items,
  className = "",
  "aria-label": label
}: {
  items: { title?: ReactNode; href?: string }[];
  className?: string;
  "aria-label"?: string;
}) {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={label ?? t("controls.breadcrumb")}
      className={`ny-ui-breadcrumb ${className}`}
    >
      <ol>
        {items.map(({ title, href }, i) => (
          <li key={i}>
            {i > 0 && <span aria-hidden="true"> / </span>}
            {href ? <a href={href}>{title}</a> : title}
          </li>
        ))}
      </ol>
    </nav>
  );
}
export function Divider({ style }: { style?: CSSProperties }) {
  return <hr className="ny-ui-divider" style={style} />;
}
export function Statistic({
  title,
  value,
  suffix,
  styles
}: {
  title?: ReactNode;
  value?: string | number;
  suffix?: ReactNode;
  styles?: { content?: CSSProperties };
}) {
  return (
    <div className="ny-ui-statistic">
      <div className="ny-ui-statistic-title">{title}</div>
      <div className="ny-ui-statistic-content" style={styles?.content}>
        <span className="ny-ui-statistic-content-value">
          {typeof value === "number" ? value.toLocaleString("zh-CN") : value}
        </span>
        {suffix && (
          <span className="ny-ui-statistic-content-suffix">{suffix}</span>
        )}
      </div>
    </div>
  );
}
interface DescriptionItem {
  key?: React.Key;
  label?: ReactNode;
  children?: ReactNode;
  span?: number | string;
}
function Item({ children }: DescriptionItem) {
  return <>{children}</>;
}
export function Descriptions({
  items,
  children,
  column = 3,
  size,
  bordered,
  layout,
  className = ""
}: {
  items?: DescriptionItem[];
  children?: ReactNode;
  column?: number | Record<string, number>;
  size?: Size;
  bordered?: boolean;
  layout?: string;
  className?: string;
}) {
  const entries =
    items ??
    Children.toArray(children).flatMap((c) =>
      isValidElement<DescriptionItem>(c)
        ? [{ ...c.props, key: c.key ?? undefined }]
        : []
    );
  const cols = typeof column === "number" ? column : (column.xs ?? 1);
  return (
    <dl
      className={`ny-ui-descriptions ${className}`}
      data-bordered={bordered}
      data-size={size}
      data-layout={layout}
      style={
        {
          "--ny-ui-columns": cols,
          "--ny-ui-columns-sm":
            typeof column === "object" ? column.sm : undefined,
          "--ny-ui-columns-md":
            typeof column === "object" ? column.md : undefined
        } as CSSProperties
      }
    >
      {entries.map((item, i) => (
        <div
          key={item.key ?? i}
          className="ny-ui-descriptions-item"
          style={{
            gridColumn: item.span
              ? `span ${Math.min(typeof item.span === "number" ? item.span : cols, cols)}`
              : undefined
          }}
        >
          <dt className="ny-ui-descriptions-item-label">{item.label}</dt>
          <dd className="ny-ui-descriptions-item-content">{item.children}</dd>
        </div>
      ))}
    </dl>
  );
}
Descriptions.Item = Item;
export function List<T>({
  dataSource = [],
  renderItem,
  size,
  loading
}: {
  dataSource?: T[];
  renderItem: (item: T, index: number) => ReactNode;
  size?: Size;
  loading?: boolean;
}) {
  return (
    <div className="ny-ui-list" data-size={size}>
      {loading ? (
        <Spin />
      ) : dataSource.length ? (
        <ul className="ny-ui-list-items">
          {Children.toArray(dataSource.map(renderItem))}
        </ul>
      ) : (
        <Empty />
      )}
    </div>
  );
}
List.Item = function ListItem({
  children,
  actions
}: {
  children?: ReactNode;
  actions?: ReactNode[];
}) {
  return (
    <li className="ny-ui-list-item">
      {children}
      {actions?.length ? (
        <div className="ny-ui-list-item-action">{actions}</div>
      ) : null}
    </li>
  );
};
