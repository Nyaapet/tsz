"use client";

import { api, clearSession } from "@/lib/request";
import { flushSync } from "react-dom";

export function useLogout() {
  return async function logout() {
    try {
      // 通知后端吊销 refresh token（cookie 自动携带）。
      await api.auth.logout();
    } catch {
      // 后端吊销失败不应阻断本地登出；吞掉错误保证 logout() 始终 resolve，
      // 调用方（按钮）无需各自 try/catch，也不会产生未处理的 Promise 拒绝。
    } finally {
      // 让当前账号的编辑器在整页跳转前卸载并释放离页保护。
      flushSync(clearSession);
      window.location.assign("/login");
    }
  };
}
