"use client";

import { useCallback, useLayoutEffect, useState } from "react";
import {
  getReloadProtection,
  type ReloadProtectionState
} from "@nyaapet/tsz-frontend-core/resource-recovery";

export function useUnsavedChanges(id: string, active: boolean) {
  useReloadProtection(id, active ? "dirty" : "clean");
}

export function useReloadProtection(
  scope: string,
  state: ReloadProtectionState
) {
  const [token] = useState(() => Symbol(scope));
  useLayoutEffect(() => {
    const protection = getReloadProtection(window);
    return () => {
      protection.setState(token, "clean");
    };
  }, [token]);
  useLayoutEffect(() => {
    getReloadProtection(window).setState(token, state);
  }, [token, state]);
  return useCallback(
    () => getReloadProtection(window).setState(token, "clean"),
    [token]
  );
}
