"use client";
import { useReloadProtection } from "@tsz/shared/recovery";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import { CheckCircle2, Ellipsis, UserPlus } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import {
  PageHeader,
  PageNotice,
  Segmented,
  PageShell,
  textButtonClass
} from "@/features/shell/Page";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { ClassCode, useCurrentSession } from "./shared";
import { CampusNameField, campusNameTooLong } from "./CampusNameField";

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@tsz/ui/components";
import {
  DialogScrollBody,
  LibraryDialog
} from "@/features/wordlist/components/LibraryDialog";
import { Members, Applications } from "./Members";
import { Sources } from "./Sources";
import { TaskList } from "./TeacherTasks";
import { ClassAccess, useFilters, Load, loadOptions } from "./classroom-ui";
import type { TeacherClass } from "@tsz/types";

type Props = { id: string; initialTab?: string; applications?: boolean };
export function ClassDetail(props: Props) {
  const userId = useUserStore((s) => s.user?.id);
  return userId ? (
    <Detail key={userId + props.id} userId={userId} {...props} />
  ) : null;
}
function Detail({
  id,
  userId,
  initialTab,
  applications
}: Props & { userId: string }) {
  const [tab, setTab] = useState(
    initialTab === "sources" || initialTab === "tasks" ? initialTab : "members"
  );
  const [dialog, open] = useState(applications ? "applications" : "");
  const moreMenu = useRef<HTMLButtonElement>(null);
  const editAfterMenu = useRef(false);
  const members = useFilters(userId, id + "-members");
  const sources = useFilters(userId, id + "-sources");
  const tasks = useFilters(userId, id + "-tasks");
  function navigate(next: string, modal = "") {
    setTab(next);
    open(modal);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    if (modal === "applications") url.searchParams.set("applications", "1");
    else url.searchParams.delete("applications");
    window.history.replaceState(null, "", url);
  }
  const t = useWebText(webClass);
  const locale = useWebLocale();
  const client = useQueryClient();
  const [created, setCreated] = useState(
    () => !!client.getQueryData(["teacher-classes", userId, "created", id])
  );
  useEffect(() => {
    if (!created) return;
    client.removeQueries({
      queryKey: ["teacher-classes", userId, "created", id]
    });
    const timer = setTimeout(() => setCreated(false), 4000);
    return () => clearTimeout(timer);
  }, [client, created, id, userId]);
  const query = useQuery({
    queryKey: ["teacher-classes", userId, "detail", id],
    queryFn: ({ signal }) => api.teacherClasses.detail(id, { signal }),
    ...loadOptions,
    gcTime: 0
  });
  const [denied, setDenied] = useState<unknown>();
  const { data, refetch } = query;
  const error = denied ?? query.error;
  const missing =
    error instanceof HttpError && [400, 403, 404].includes(error.status);
  const createdDate = data && (
    <>
      {t("webClass:created_at")}{" "}
      <time dateTime={data.created_at}>
        {new Date(data.created_at).toLocaleDateString(locale)}
      </time>
    </>
  );
  return (
    <PageShell size="lg">
      <PageHeader
        back={{ href: "/teacher/classes", label: t("webClass:title") }}
        actions={
          data && !error ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => open("campus")}
            >
              {t("webClass:edit_campus")}
            </Button>
          ) : undefined
        }
        mobileActions={
          data && !error ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  ref={moreMenu}
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={t("webClass:more")}
                >
                  <Ellipsis aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                onCloseAutoFocus={(event) => {
                  if (!editAfterMenu.current) return;
                  editAfterMenu.current = false;
                  event.preventDefault();
                  moreMenu.current?.focus();
                  open("campus");
                }}
              >
                <DropdownMenuLabel className="font-normal text-foreground-muted">
                  {createdDate}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="min-h-11"
                  onSelect={() => {
                    editAfterMenu.current = true;
                  }}
                >
                  {t("webClass:edit_campus")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : undefined
        }
        description={
          data && !error ? (
            <>
              {data.campus_name}
              <span className="hidden sm:inline">
                {data.campus_name && " · "}
                {createdDate}
              </span>
            </>
          ) : undefined
        }
        title={data && !error ? data.name : t("webClass:detail")}
      />
      {created && (
        <p
          role="status"
          className="mb-4 flex items-center gap-2 text-sm text-success"
        >
          <CheckCircle2 className="size-4" aria-hidden />
          {t("webClass:created")}
        </p>
      )}
      {error ? (
        <PageNotice tone="error">
          {missing ? (
            <>
              {t("webClass:not_found")}{" "}
              <Button
                type="button"
                variant="link"
                onClick={() => {
                  void refetch().then(() => setDenied(undefined));
                }}
              >
                {t("webClass:retry")}
              </Button>
            </>
          ) : (
            <>
              {t("webClass:error")}{" "}
              <button
                className={textButtonClass}
                onClick={() => void refetch()}
              >
                {t("webClass:retry")}
              </button>
            </>
          )}
        </PageNotice>
      ) : !data ? (
        <Load query={query} />
      ) : (
        <ClassAccess value={setDenied}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-6">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <ClassCode code={data.code} />
              <Button
                type="button"
                size="sm"
                variant={tab === "members" ? "default" : "ghost"}
                className="min-h-11 sm:min-h-8"
                onClick={() => open("invite")}
              >
                <UserPlus aria-hidden className="size-4" />
                {t("webClass:invite")}
              </Button>
            </div>
            {data.pending_count > 0 && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => navigate(tab, "applications")}
              >
                {t("webClass:pending_count", { n: data.pending_count })}
              </Button>
            )}
          </div>
          <div className="mb-3 sm:mb-5">
            <Segmented
              label={t("webClass:detail")}
              value={tab}
              onChange={(value) => navigate(value)}
              options={[
                {
                  value: "members",
                  label:
                    t("webClass:members") + " " + (data.member_count ?? "—")
                },
                {
                  value: "sources",
                  label:
                    t("webClass:sources") + " " + (data.wordlist_count ?? "—")
                },
                {
                  value: "tasks",
                  label: t("webClass:tasks") + " " + (data.task_count ?? "—")
                }
              ]}
            />
          </div>
          {tab === "members" ? (
            <Members filters={members} room={data} userId={userId} />
          ) : tab === "sources" ? (
            <Sources filters={sources} room={data} userId={userId} />
          ) : (
            <TaskList
              filters={tasks}
              userId={userId}
              classId={id}
              classTaskCount={data.task_count}
            />
          )}
          {dialog === "campus" && (
            <EditCampus room={data} userId={userId} close={() => open("")} />
          )}
          {dialog === "invite" && (
            <Invitation room={data} close={() => open("")} />
          )}
          {dialog === "applications" && (
            <Applications
              room={data}
              userId={userId}
              close={() => navigate(tab)}
            />
          )}
        </ClassAccess>
      )}
    </PageShell>
  );
}
function EditCampus({
  room,
  userId,
  close
}: {
  room: TeacherClass;
  userId: string;
  close: () => void;
}) {
  const t = useWebText(webClass);
  const client = useQueryClient();
  const current = useCurrentSession(userId);
  const [value, setValue] = useState(room.campus_name ?? "");
  const campusName = value.trim() || null;
  const update = useMutation({
    mutationFn: (name: string | null) =>
      api.teacherClasses.updateCampus(room.id, name),
    onSuccess: (saved) => {
      if (!current()) return;
      client.setQueryData(
        ["teacher-classes", userId, "detail", room.id],
        saved
      );
      void client.invalidateQueries({ queryKey: ["teacher-classes", userId] });
      close();
    }
  });
  const busy = update.isPending;
  const unchanged = campusName === room.campus_name;
  useReloadProtection(
    "class-campus",
    update.isPending
      ? "saving"
      : !update.isSuccess && !unchanged
        ? "dirty"
        : "clean"
  );
  const tooLong = campusNameTooLong(value);
  const canSave = !busy && !unchanged && !tooLong;
  const denied =
    update.error instanceof HttpError &&
    [403, 404].includes(update.error.status);

  return (
    <LibraryDialog
      title={t("webClass:edit_campus")}
      fitKeyboard
      busy={busy}
      onClose={close}
    >
      <form
        className="flex min-h-0 flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave) update.mutate(campusName);
        }}
      >
        <DialogScrollBody label={t("webClass:edit_campus")}>
          <CampusNameField
            userId={userId}
            value={value}
            tooLong={tooLong}
            disabled={busy}
            onChange={setValue}
          />
          {update.error && (
            <p role="alert" className="text-sm text-danger">
              {t(denied ? "webClass:not_found" : "webClass:campus_save_error")}
            </p>
          )}
        </DialogScrollBody>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={close}>
            {t("webClass:cancel")}
          </Button>
          <Button type="submit" disabled={!canSave}>
            {t("webClass:save_campus")}
          </Button>
        </div>
      </form>
    </LibraryDialog>
  );
}
function Invitation({
  room,
  close
}: {
  room: TeacherClass;
  close: () => void;
}) {
  const t = useWebText(webClass);
  const [copied, set] = useState<boolean>();
  const body =
    [room.name, room.campus_name].filter(Boolean).join(" · ") +
    "\n" +
    t("webClass:invitation", { code: room.code });
  async function copy() {
    try {
      await navigator.clipboard.writeText(body);
      set(true);
    } catch {
      set(false);
    }
  }
  return (
    <LibraryDialog title={t("webClass:invite")} onClose={close}>
      <div className="space-y-4">
        <p className="select-all whitespace-pre-wrap break-words leading-7">
          {body}
        </p>
        <ClassCode code={room.code} />
        {copied === false && <p role="alert">{t("webClass:manual")}</p>}
        <Button type="button" onClick={() => void copy()}>
          {t(copied ? "webClass:copied" : "webClass:copy_invite")}
        </Button>
      </div>
    </LibraryDialog>
  );
}
