import { expect, it, vi } from "vitest";
import { createEndpoints } from "./endpoints";
import type { HttpClient } from "./http";
const day = {
  date: "2026-12-18",
  status: "in_progress",
  answered: 18,
  total: 25
};
const month = {
  month: "2026-12",
  business_day: day.date,
  first_day: day.date,
  next_day_at: "2026-12-18T20:00:00Z",
  streak: 0,
  completed_days: 0,
  days: [day]
};
it("requests current month, past month and daily detail under the authenticated user", async () => {
  const get = vi
    .fn()
    .mockResolvedValueOnce(month)
    .mockResolvedValueOnce(month)
    .mockResolvedValueOnce({ day, tasks: [] });
  const api = createEndpoints({ get } as unknown as HttpClient).checkIns;
  const opts = { signal: new AbortController().signal };
  expect(await api.month(undefined, opts)).toEqual(month);
  await api.month("2026-12", opts);
  expect(await api.day(day.date, opts)).toEqual({ day, tasks: [] });
  expect(get.mock.calls).toEqual([
    ["/me/check-ins", opts],
    ["/me/check-ins?month=2026-12", opts],
    ["/me/check-ins/2026-12-18", opts]
  ]);
});
it("rejects unknown status and nonintegral question counts", async () => {
  const get = vi
    .fn()
    .mockResolvedValueOnce({ ...month, days: [{ ...day, status: "pending" }] })
    .mockResolvedValueOnce({ day: { ...day, answered: 1.5 }, tasks: [] });
  const api = createEndpoints({ get } as unknown as HttpClient).checkIns;
  await expect(api.month()).rejects.toThrow();
  await expect(api.day(day.date)).rejects.toThrow();
});
