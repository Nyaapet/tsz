import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/request";

export function notificationQuery(
  userId: string | undefined,
  page = 1,
  locale = "zh-Hans",
  unread = false
) {
  return queryOptions({
    queryKey: [
      "notifications",
      userId,
      locale,
      page,
      ...(unread ? ["unread"] : [])
    ],
    queryFn: () => api.teacherCertification.notifications(page, 20, unread),
    enabled: !!userId,
    staleTime: 60_000
  });
}

// A local PATCH and its database signal can arrive in either order. Share a
// bounded window per account, including for bursts from another device.
const pending = new WeakMap<QueryClient, Map<string, Promise<void>>>();
export function notificationsChanged(
  client: QueryClient,
  userId: string | undefined
) {
  if (!userId) return;
  const accounts = pending.get(client) ?? new Map<string, Promise<void>>();
  const existing = accounts.get(userId);
  if (existing) return existing;
  const update = new Promise<void>((resolve) => setTimeout(resolve, 150)).then(
    () => {
      accounts.delete(userId);
      return reconcileNotifications(client, userId);
    }
  );
  accounts.set(userId, update);
  pending.set(client, accounts);
  return update;
}

// TanStack joins an in-flight first load even on invalidation. Its snapshot
// can predate LISTEN, so detach that request before asking for current data.
export async function reconcileNotifications(
  client: QueryClient,
  userId: string
) {
  const queryKey = ["notifications", userId];
  await client.cancelQueries({
    queryKey,
    fetchStatus: "fetching",
    predicate: (query) => query.state.data === undefined
  });
  await client.invalidateQueries({ queryKey });
}
