import type { CheckInMonth, CheckInDetail } from "@tsz/types";
import { ClientResponseError } from "./client-response-error";
import type { HttpClient } from "./http";
import { validateRuntimeSchema } from "./runtime-schema";

function decode(root: "CheckInMonth", value: unknown): CheckInMonth;
function decode(root: "CheckInDetail", value: unknown): CheckInDetail;
function decode(root: "CheckInMonth" | "CheckInDetail", value: unknown) {
  const result = validateRuntimeSchema(root, value);
  if (!result.valid)
    throw new ClientResponseError(
      `打卡响应不符合接口契约：${result.path} (${result.reason})`
    );
  return value as CheckInMonth | CheckInDetail;
}

export function createCheckInEndpoints(http: HttpClient) {
  return {
    month: (month?: string, opts?: { signal?: AbortSignal }) => {
      const query = month ? `?${new URLSearchParams({ month })}` : "";
      return http
        .get<unknown>(`/me/check-ins${query}`, opts)
        .then((v) => decode("CheckInMonth", v));
    },
    day: (date: string, opts?: { signal?: AbortSignal }) =>
      http
        .get<unknown>(`/me/check-ins/${encodeURIComponent(date)}`, opts)
        .then((v) => decode("CheckInDetail", v))
  };
}
