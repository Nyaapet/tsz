import { createContext, useContext, type ReactNode } from "react";

export type Locale = "zh-Hans" | "zh-Hant" | "en-US" | "en-GB";
const messages = {
  "actions.cancel": ["取消", "取消", "Cancel"],
  "actions.clear": ["清除", "清除", "Clear"],
  "actions.close": ["关闭", "關閉", "Close"],
  "actions.confirm": ["确定", "確定", "Confirm"],
  "actions.copied": ["已复制", "已複製", "Copied"],
  "actions.copy": ["复制", "複製", "Copy"],
  "actions.copyFailed": ["复制失败", "複製失敗", "Copy failed"],
  "actions.edit": ["编辑", "編輯", "Edit"],
  "actions.remove": ["移除", "移除", "Remove"],
  "controls.breadcrumb": ["面包屑", "麵包屑", "Breadcrumb"],
  "controls.closeNotification": ["关闭通知", "關閉通知", "Close notification"],
  "controls.closePreview": ["关闭预览", "關閉預覽", "Close preview"],
  "controls.collapseRow": ["收起行", "收起列", "Collapse row"],
  "controls.color": ["颜色", "顏色", "Color"],
  "controls.colorHexInvalid": [
    "请输入有效的十六进制颜色",
    "請輸入有效的十六進位顏色",
    "Enter a valid hex color"
  ],
  "controls.confirmAction": ["确认操作", "確認操作", "Confirm action"],
  "controls.date": ["选择日期", "選擇日期", "Select date"],
  "controls.dateClear": ["清除日期", "清除日期", "Clear date"],
  "controls.dateEnd": ["结束日期", "結束日期", "End date"],
  "controls.dateStart": ["开始日期", "開始日期", "Start date"],
  "controls.expandRow": ["展开行", "展開列", "Expand row"],
  "controls.flipHorizontal": ["水平翻转", "水平翻轉", "Flip horizontally"],
  "controls.flipVertical": ["垂直翻转", "垂直翻轉", "Flip vertically"],
  "controls.hidePassword": ["隐藏密码", "隱藏密碼", "Hide password"],
  "controls.showPassword": ["显示密码", "顯示密碼", "Show password"],
  "controls.imageNext": ["下一张", "下一張", "Next image"],
  "controls.imagePrevious": ["上一张", "上一張", "Previous image"],
  "controls.imagePreview": ["图片预览", "圖片預覽", "Image preview"],
  "controls.moreTabs": ["更多标签页", "更多分頁", "More tabs"],
  "controls.next": ["下一页", "下一頁", "Next page"],
  "controls.pagination": ["分页", "分頁", "Pagination"],
  "controls.perPage": ["每页条数", "每頁筆數", "Items per page"],
  "controls.previous": ["上一页", "上一頁", "Previous page"],
  "controls.required": ["请填写${label}", "請填寫${label}", "Enter ${label}"],
  "controls.rotateLeft": ["向左旋转", "向左旋轉", "Rotate left"],
  "controls.rotateRight": ["向右旋转", "向右旋轉", "Rotate right"],
  "controls.search": ["搜索", "搜尋", "Search"],
  "controls.selectPage": ["选择当前页", "選取目前頁面", "Select this page"],
  "controls.selectRow": ["选择行 {id}", "選取列 {id}", "Select row {id}"],
  "controls.whitespace": [
    "${label} 不能全为空格",
    "${label} 不能全為空格",
    "${label} cannot be blank"
  ],
  "controls.zoomIn": ["放大", "放大", "Zoom in"],
  "controls.zoomOut": ["缩小", "縮小", "Zoom out"],
  "pagination.page": ["第 {page} 页", "第 {page} 頁", "Page {page}"],
  "status.loading": ["加载中", "載入中", "Loading"],
  "status.noData": ["暂无数据", "暫無資料", "No data"]
} as const;

export type Messages = Partial<Record<keyof typeof messages, string>>;
const Language = createContext<{ locale: Locale; overrides?: Messages }>({
  locale: "zh-Hans"
});
export function LocaleProvider({
  children,
  locale,
  overrides
}: {
  children: ReactNode;
  locale: Locale;
  overrides?: Messages;
}) {
  return (
    <Language.Provider value={{ locale, overrides }}>
      {children}
    </Language.Provider>
  );
}

export function useTranslation() {
  const { locale, overrides } = useContext(Language);
  const col = locale === "zh-Hans" ? 0 : locale === "zh-Hant" ? 1 : 2;
  function t(
    key: keyof typeof messages,
    params?: { page?: number; id?: React.Key }
  ) {
    const text = overrides?.[key] ?? messages[key][col];
    return params
      ? text.replace(/\{(page|id)\}/g, (_, k: "id" | "page") =>
          String(params[k] ?? "")
        )
      : text;
  }
  return { t, locale };
}
