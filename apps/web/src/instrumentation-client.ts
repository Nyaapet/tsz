import "core-js/modules/es.array.at.js";
import "core-js/modules/es.array.to-sorted.js";
import "core-js/modules/es.object.has-own.js";
import "core-js/modules/web.structured-clone.js";
import "wicg-inert";
import "./lib/abort-signal-compat";
import { restoreInitialSession } from "./lib/auth";

// 与脚本执行/水合并行恢复；旋转锁、请求去重和失败状态仍由共享内核处理。
void restoreInitialSession().catch(() => {
  // 连接错误已写入 store，SessionRestorer 保留提示和重试入口。
});

// 由 Next 派发，涵盖 Link、编程导航和浏览器前进后退。
export { startNavigation as onRouterTransitionStart } from "./lib/navigation";
