import { useControlsDisabled } from "../context.js";
import { IndexBadge } from "../controls/Actions.js";
import type { ComponentProps } from "react";
import { SortableDragHandle } from "./SortableDragHandle.js";
import {
  sortableRowClass,
  type SortableRowsController
} from "./sortableRows.js";
/** 行内及标题共用的圆形序号，index 从 0 开始。 */
export function RowIndex({ index, label }: { index: number; label?: string }) {
  return (
    <IndexBadge className="ny-ui-row-index" label={label}>
      {index + 1}
    </IndexBadge>
  );
}

export function SortableTableRow({
  sorting,
  index,
  label,
  help,
  singleItemTitle,
  className = "ny-ui-sortable-row",
  children,
  ...props
}: ComponentProps<"tr"> & {
  sorting: SortableRowsController;
  index: number;
  label: string;
  help?: string;
  singleItemTitle?: string;
}) {
  const canDrop = !useControlsDisabled() && sorting.canReorder;
  return (
    <tr
      {...props}
      role="row"
      className={sortableRowClass(className, sorting, index)}
      onDragLeave={sorting.handleDragLeave}
      onDragOver={
        canDrop ? (event) => sorting.handleDragOver(event, index) : undefined
      }
      onDrop={canDrop ? (event) => sorting.handleDrop(event, index) : undefined}
    >
      <td role="cell">
        <span className="ny-ui-sort-leading">
          <SortableDragHandle
            index={index}
            label={label}
            help={help}
            singleItemTitle={singleItemTitle}
            sorting={sorting}
            dragImageSelector="tr"
          />
          <RowIndex index={index} />
        </span>
      </td>
      {children}
    </tr>
  );
}
