import { useSyncExternalStore } from "react";
import { useReloadProtection } from "@tsz/shared/recovery";

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function useAuthReloadProtection(hasInput: boolean, pending: boolean) {
  useReloadProtection(
    "auth-input",
    pending ? "saving" : hasInput ? "transient" : "clean"
  );
  return useSyncExternalStore(subscribe, clientReady, serverReady);
}
