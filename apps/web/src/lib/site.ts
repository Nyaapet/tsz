import { env } from "./env";

export const site = {
  name: "天生会背",
  // 规范站点地址,末尾不带斜杠。
  url: env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, ""),
  // 品牌主色(Apple 风蓝),用于 manifest theme 与动态生成的图标/OG。
  themeColor: "#0071e3"
} as const;

// This gateway grants microphone access only on practice run documents.
export function hasPracticeDocumentPolicy() {
  return new URL(site.url).hostname === "test.tianshengzhi.com";
}
