import { useControlsDisabled } from "../context.js";
import { GripVerticalIcon } from "lucide-react";
import { Button } from "../display/index.js";
import { useEffect, useRef } from "react";
import type { SortableRowsController } from "./sortableRows.js";

/**
 * 拖动排序的把手，列表与标签页共用。
 *
 * `dragImageSelector` 指向要作为拖影的祖先元素：按手里那颗小图标当拖影几乎看不见，
 * 行使用原生拖影，分类标签使用不带操作按钮的浮层。
 */
export function SortableDragHandle({
  help = "拖动排序，或使用上下方向键",
  label,
  singleItemTitle,
  sorting,
  index,
  dragImageSelector
}: {
  help?: string;
  label: string;
  singleItemTitle?: string;
  sorting: SortableRowsController;
  index: number;
  dragImageSelector: string;
}) {
  const inherited = useControlsDisabled();
  const enabled = !inherited && sorting.canReorder;
  const isSortableTab = dragImageSelector === ".ny-ui-sortable-tab-handle";
  const clearPreview = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => clearPreview.current?.(), []);
  useEffect(() => {
    if (enabled) return;
    clearPreview.current?.();
    if (sorting.draggingIndex === index) sorting.handleDragEnd();
  }, [enabled, sorting, index]);
  return (
    <Button
      aria-label={label}
      className="ny-ui-sort-drag-handle"
      disabled={!enabled}
      draggable={enabled}
      htmlType="button"
      icon={<GripVerticalIcon />}
      onDragEnd={() => {
        clearPreview.current?.();
        sorting.handleDragEnd();
      }}
      onDragStart={(event) => {
        if (!enabled) {
          event.preventDefault();
          return;
        }
        sorting.handleDragStart(event, index);
        if (event.defaultPrevented) return;
        const row = event.currentTarget.closest<HTMLElement>(dragImageSelector);
        if (row && typeof event.dataTransfer.setDragImage === "function") {
          if (isSortableTab) {
            clearPreview.current?.();
            const preview = document.createElement("div");
            preview.className = "ny-ui-sortable-tab-drag-preview";
            const pill = row.querySelector("[data-tab-surface]");
            if (pill) {
              preview.classList.add("is-pill");
              const grip = event.currentTarget.querySelector("svg");
              if (grip) preview.appendChild(grip.cloneNode(true));
            }
            const label = row.querySelector(".ny-ui-sortable-tab-label");
            if (label) preview.appendChild(label.cloneNode(true));
            preview
              .querySelectorAll(".ny-ui-badge")
              .forEach((badge) => badge.remove());
            preview
              .querySelectorAll("[aria-label], [id]")
              .forEach((element) => {
                element.removeAttribute("aria-label");
                element.removeAttribute("id");
              });
            preview.inert = true;
            preview.setAttribute("aria-hidden", "true");
            document.body.appendChild(preview);
            // 对齐抓取点，避免浮层从把手跳到鼠标右下方。
            const grip =
              pill && preview.querySelector("svg")?.getBoundingClientRect();
            const dx = grip ? -(grip.left + grip.width / 2) : 12;
            const dy = pill ? -preview.offsetHeight / 2 - 5 : 12;
            const follow = (pointer: { clientX: number; clientY: number }) => {
              preview.style.transform = `translate(${pointer.clientX + dx}px, ${pointer.clientY + dy}px)`;
            };
            follow(event);
            const nativePreview = document.createElement("div");
            nativePreview.className = "ny-ui-sortable-tab-native-preview";
            nativePreview.setAttribute("aria-hidden", "true");
            document.body.appendChild(nativePreview);
            event.dataTransfer.setDragImage(nativePreview, 0, 0);
            const frame = requestAnimationFrame(() => nativePreview.remove());
            const clear = () => {
              cancelAnimationFrame(frame);
              preview.remove();
              nativePreview.remove();
              document.removeEventListener("dragover", follow);
              document.removeEventListener("drop", clear);
              document.removeEventListener("dragend", clear);
              clearPreview.current = undefined;
            };
            clearPreview.current = clear;
            document.addEventListener("dragover", follow);
            document.addEventListener("drop", clear);
            document.addEventListener("dragend", clear);
          } else {
            event.dataTransfer.setDragImage(row, 24, 24);
          }
        }
      }}
      onFocus={(event) => {
        // 防止外层标签页将焦点从把手移回 tab。
        if (isSortableTab) event.stopPropagation();
      }}
      onKeyDown={(event) => {
        if (
          isSortableTab &&
          (event.key === "ArrowUp" || event.key === "ArrowDown")
        )
          event.stopPropagation();
        if (enabled) sorting.handleKeyDown(event, index);
      }}
      size="small"
      title={inherited ? undefined : enabled ? help : singleItemTitle}
      type="text"
    />
  );
}
