import { useId, type ReactNode } from "react";
import { SlidersHorizontalIcon } from "lucide-react";
import { DisclosureButton } from "../controls/index.js";

type SearchFiltersProps = {
  actions?: ReactNode;
  children: ReactNode;
} & (
  | { layout: "wrap" }
  | {
      layout?: "advanced";
      panelId?: string;
      expanded: boolean;
      onToggle: () => void;
      advanced: ReactNode;
      expandText?: string;
      collapseText?: string;
      advancedClassName?: string;
    }
);

export function SearchFilters(props: SearchFiltersProps) {
  const generatedId = useId();
  const { children, actions } = props;
  if (props.layout === "wrap") {
    return (
      <div className="ny-ui-filter-layout">
        <div className="ny-ui-filter-fields">
          {children}
          {actions != null && (
            <div className="ny-ui-filter-actions">{actions}</div>
          )}
        </div>
      </div>
    );
  }
  const {
    panelId,
    expanded,
    onToggle,
    advanced,
    expandText = "更多筛选",
    collapseText = "收起筛选",
    advancedClassName
  } = props;
  const id = panelId ?? generatedId;
  return (
    <>
      <div className="ny-ui-search-main">
        {children}
        <div className="ny-ui-search-actions">
          {actions}
          <DisclosureButton
            icon={<SlidersHorizontalIcon />}
            className="ny-ui-search-toggle"
            controls={id}
            expanded={expanded}
            onExpandedChange={onToggle}
            expandText={expandText}
            collapseText={collapseText}
          />
        </div>
      </div>
      <div
        id={id}
        className={
          "ny-ui-search-advanced" +
          (advancedClassName ? " " + advancedClassName : "")
        }
        hidden={!expanded}
        aria-hidden={!expanded}
        inert={!expanded}
      >
        {advanced}
      </div>
    </>
  );
}

export function SelectionBar({
  variant = "edge",
  label,
  count,
  scope,
  children
}: {
  /** 贴边工具栏或内嵌在表格、抽屉中的独立选区。 */
  variant?: "edge" | "inset";
  label: string;
  count: ReactNode;
  scope?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={
        variant === "inset" ? "ny-ui-selection-inset" : "ny-ui-selection-bar"
      }
      role="group"
      aria-label={label}
    >
      <div className="ny-ui-selection-bar-count" role="status">
        <strong>{count}</strong>
        {scope != null && <span>{scope}</span>}
      </div>
      {children}
    </div>
  );
}
