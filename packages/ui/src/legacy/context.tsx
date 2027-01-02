import { createContext, useContext, type ReactNode } from "react";

const Disabled = createContext(false);
type ControlSize = "small" | "middle" | "large";
const ControlSize = createContext<ControlSize | undefined>(undefined);
export function useControlsDisabled() {
  return useContext(Disabled);
}
export function useControlSize(size?: ControlSize) {
  const inherited = useContext(ControlSize);
  return size ?? inherited;
}

export function ConfigProvider({
  componentDisabled,
  componentSize,
  children
}: {
  componentDisabled?: boolean;
  componentSize?: ControlSize;
  children: ReactNode;
}) {
  const inherited = useControlsDisabled();
  const size = useControlSize(componentSize);
  return (
    <Disabled.Provider value={componentDisabled ?? inherited}>
      <ControlSize.Provider value={size}>{children}</ControlSize.Provider>
    </Disabled.Provider>
  );
}

export const tokens = {
  colorPrimaryBg: "var(--ny-ui-color-primary-bg)",
  colorTextSecondary: "var(--ny-ui-color-text-secondary)",
  colorSplit: "var(--ny-ui-color-split)",
  colorBorderSecondary: "var(--ny-ui-color-border-secondary)",
  colorBgContainer: "var(--ny-ui-color-bg-container)",
  colorBgLayout: "var(--ny-ui-color-bg-layout)",
  colorFillAlter: "var(--ny-ui-color-fill-alter)",
  borderRadius: "var(--ny-ui-border-radius)",
  borderRadiusLG: "var(--ny-ui-border-radius-lg)"
};
