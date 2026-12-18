import type {
  CertificationFile,
  CertificationFileKind,
  NotificationList,
  SubmitTeacherApplication,
  TeacherApplication,
  TeacherApplicationDetail,
  TeacherApplicationStatus,
  TeacherCertification,
  UserNotification
} from "@tsz/types";
import type { HttpClient } from "./http";
import { validateRuntimeSchema } from "./runtime-schema";
import { ClientResponseError } from "./client-response-error";

function decodeNotification(item: UserNotification): UserNotification {
  if (
    item.localized !== undefined &&
    !validateRuntimeSchema("LocalizedNotification", item.localized).valid
  )
    throw new ClientResponseError("通知本地化响应不符合接口契约");
  return item;
}

export function createTeacherCertificationEndpoints(http: HttpClient) {
  return {
    mine: (opts?: { signal?: AbortSignal }) =>
      http.get<TeacherCertification>("/me/teacher-certification", opts),
    submit: (input: SubmitTeacherApplication) =>
      http.post<TeacherApplication>(
        "/me/teacher-certification/applications",
        input
      ),
    detail: (id: string) =>
      http.get<TeacherApplicationDetail>(
        `/me/teacher-certification/applications/${encodeURIComponent(id)}`
      ),
    upload: (kind: CertificationFileKind, file: Blob) =>
      http.upload<CertificationFile>(
        `/me/teacher-certification/files?kind=${encodeURIComponent(kind)}`,
        file
      ),
    file: (id: string, opts?: { signal?: AbortSignal }) =>
      http.getBlob(
        `/me/teacher-certification/files/${encodeURIComponent(id)}`,
        opts
      ),
    removeFile: (id: string) =>
      http.del<void>(
        `/me/teacher-certification/files/${encodeURIComponent(id)}`
      ),
    notifications: (page = 1, pageSize = 20, unread = false) =>
      http
        .get<NotificationList>(
          `/me/notifications?page=${page}&page_size=${pageSize}${unread ? "&status=unread" : ""}`
        )
        .then((page) => ({
          ...page,
          items: page.items.map(decodeNotification)
        })),
    watchNotifications: (
      receive: (signal: "ready" | "changed") => void,
      signal: AbortSignal
    ) =>
      http.getStream(
        "/me/notifications/events",
        async (response, checkSession) => {
          if (
            !response.body ||
            response.headers.get("content-type")?.split(";")[0]?.trim() !==
              "text/event-stream"
          ) {
            await response.body?.cancel();
            throw new ClientResponseError("通知事件流格式无效");
          }
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let pending = "";
          let idle: ReturnType<typeof setTimeout> | undefined;
          try {
            for (;;) {
              // A comment arrives every 15s even when there are no changes.
              idle = setTimeout(() => {
                void reader.cancel().catch(() => {});
              }, 40_000);
              const { value, done } = await reader.read();
              clearTimeout(idle);
              if (done) return;
              checkSession();
              const frames = (pending + decoder.decode(value, { stream: true }))
                .replaceAll("\r\n", "\n")
                .split("\n\n");
              pending = frames.pop() ?? "";
              if (pending.length > 1024)
                throw new ClientResponseError("通知事件流格式无效");
              for (const frame of frames) {
                if (frame === "data: ready") receive("ready");
                if (frame === "data: changed") receive("changed");
              }
            }
          } finally {
            clearTimeout(idle);
            await reader.cancel().catch(() => {});
            reader.releaseLock();
          }
        },
        signal
      ),
    readAllNotifications: (read_before: string) =>
      http.patch<{ updated: number }>("/me/notifications/read-all", {
        read_before
      }),
    readNotification: (id: string) =>
      http
        .patch<UserNotification>(
          `/me/notifications/${encodeURIComponent(id)}/read`
        )
        .then(decodeNotification)
  };
}

export function createAdminTeacherCertificationEndpoints(http: HttpClient) {
  return {
    list: (page = 1, pageSize = 20, status?: TeacherApplicationStatus) =>
      http.get<{ items: TeacherApplication[]; total: number }>(
        `/teacher-applications?page=${page}&page_size=${pageSize}${status ? `&status=${encodeURIComponent(status)}` : ""}`
      ),
    detail: (id: string) =>
      http.get<TeacherApplicationDetail>(
        `/teacher-applications/${encodeURIComponent(id)}`
      ),
    review: (id: string, decision: "approve" | "reject", reason?: string) =>
      http.post<TeacherApplication>(
        `/teacher-applications/${encodeURIComponent(id)}/review`,
        { decision, reason }
      ),
    revoke: (userId: string, reason: string) =>
      http.del<{ teacher_verified: boolean }>(
        `/users/${encodeURIComponent(userId)}/teacher-certification`,
        { reason }
      ),
    file: (id: string, opts?: { signal?: AbortSignal }) =>
      http.getBlob(
        `/teacher-certification/files/${encodeURIComponent(id)}`,
        opts
      )
  };
}
