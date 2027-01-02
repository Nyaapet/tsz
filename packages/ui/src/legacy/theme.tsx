import {
  createContext,
  useSyncExternalStore,
  useContext,
  useState,
  type CSSProperties,
  type ComponentPropsWithoutRef
} from "react";
import { palette } from "./color.js";

// 未使用局部主题时为 undefined；有主题但宿主还没挂载时为 null。
export const ThemeHost = createContext<HTMLDivElement | null | undefined>(
  undefined
);
const Scheme = createContext<"dark" | "light" | "system">("system");
function subscribe(listener: () => void) {
  const query = window.matchMedia?.("(prefers-color-scheme: dark)");
  query?.addEventListener("change", listener);
  return () => query?.removeEventListener("change", listener);
}
const prefersDark = () =>
  window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
const serverLight = () => false;
const noop = () => () => {};
export interface ThemeProps extends ComponentPropsWithoutRef<"div"> {
  mode?: "light" | "dark" | "system";
  accent?: string;
  radius?: number;
  density?: "compact" | "regular" | "comfortable";
  fontFamily?: string;
}
export function Theme({
  mode,
  accent,
  radius,
  density,
  fontFamily,
  style,
  className = "",
  ...props
}: ThemeProps) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const parent = useContext(Scheme);
  const pref = mode ?? parent;
  const dark = useSyncExternalStore(
    pref === "system" ? subscribe : noop,
    prefersDark,
    serverLight
  );
  const appearance = pref === "system" ? (dark ? "dark" : "light") : pref;
  const variables = {
    ...(accent && palette(accent)),
    ...(radius != null && { "--ny-radius": Math.max(0, radius) + "px" }),
    ...(fontFamily && { "--ny-font": fontFamily }),
    ...style
  } as CSSProperties;
  return (
    <Scheme.Provider value={pref}>
      <ThemeHost.Provider value={host}>
        <div
          {...props}
          ref={setHost}
          className={`ny-theme ${className}`}
          data-mode={mode}
          data-appearance={appearance}
          data-density={density}
          style={variables}
        />
      </ThemeHost.Provider>
    </Scheme.Provider>
  );
}
