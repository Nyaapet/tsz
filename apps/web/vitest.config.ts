import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

const uiSource = resolve(import.meta.dirname, "../../packages/ui/src");

// 应用层:jsdom + React + 原生解析 tsconfig 的 "@/*" 别名。
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: "@nyaapet/ui/styles.css",
        replacement: resolve(uiSource, "styles.css")
      },
      {
        find: "@nyaapet/ui/components/empty-state",
        replacement: resolve(uiSource, "components/ui/empty-state.tsx")
      },
      {
        find: "@nyaapet/ui/components/dropdown-menu",
        replacement: resolve(uiSource, "components/ui/dropdown-menu.tsx")
      },
      {
        find: "@nyaapet/ui/components/button",
        replacement: resolve(uiSource, "components/ui/button.tsx")
      },
      {
        find: "@nyaapet/ui/components/input",
        replacement: resolve(uiSource, "components/ui/input.tsx")
      },
      {
        find: "@nyaapet/ui/components",
        replacement: resolve(uiSource, "components/ui/index.ts")
      },
      {
        find: "@nyaapet/ui/lib/cn",
        replacement: resolve(uiSource, "lib/cn.ts")
      },
      {
        find: "@nyaapet/ui/icons",
        replacement: resolve(uiSource, "icons.tsx")
      },
      { find: "@nyaapet/ui", replacement: resolve(uiSource, "index.ts") }
    ],
    tsconfigPaths: true
  },
  test: {
    name: "web",
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"]
  }
});
