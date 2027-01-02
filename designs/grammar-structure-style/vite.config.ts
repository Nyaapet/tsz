import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(
  new URL("../../apps/admin/package.json", import.meta.url)
);
const path = (value: string) => fileURLToPath(new URL(value, import.meta.url));
export default async () => {
  const { default: react } = await import(
    require.resolve("@vitejs/plugin-react")
  );
  return {
    root: path("./"),
    plugins: [react()],
    resolve: {
      alias: {
        "@": path("../../apps/admin/src"),
        react: path("../../apps/admin/node_modules/react"),
        "react-dom": path("../../apps/admin/node_modules/react-dom"),
        "@nyaapet/ui/admin/display":
          require.resolve("@nyaapet/ui/admin/display"),
        "@nyaapet/ui/admin/forms": require.resolve("@nyaapet/ui/admin/forms"),
        "@nyaapet/ui/admin/overlays":
          require.resolve("@nyaapet/ui/admin/overlays")
      }
    },
    server: {
      host: "127.0.0.1",
      port: 4311,
      strictPort: true,
      fs: { allow: [path("../../")] }
    }
  };
};
