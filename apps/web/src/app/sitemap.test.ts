import { expect, it } from "vitest";
import sitemap from "./sitemap";

it("站点地图保留公开入口，不收录需要登录的教师申请页", () => {
  const paths = sitemap().map(({ url }) => new URL(url).pathname);
  expect(paths).toContain("/");
  expect(paths).not.toContain("/apply-teacher");
});
