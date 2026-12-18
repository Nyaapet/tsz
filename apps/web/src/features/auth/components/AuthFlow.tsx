"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { safeRedirectPath } from "@tsz/shared/auth";

// 只在认证布局存活期间交接账号，不写入地址、历史记录或持久化存储。
const AccountContext = createContext({
  account: "",
  remember: (_account: string) => {}
});
export function AuthFlow({ children }: { children: ReactNode }) {
  const [account, remember] = useState("");
  return (
    <AccountContext.Provider value={{ account, remember }}>
      {children}
    </AccountContext.Provider>
  );
}
export function useAuthAccount() {
  return useContext(AccountContext);
}

export function recoveryPath(
  path: "/login" | "/forgot-password",
  redirect?: string | null,
  invite?: string | null,
  success = false
) {
  const params = new URLSearchParams();
  if (success) params.set("reset", "success");
  if (redirect) params.set("redirect", safeRedirectPath(redirect));
  if (invite) params.set("invite", invite);
  const query = params.toString();
  return query ? path + "?" + query : path;
}
