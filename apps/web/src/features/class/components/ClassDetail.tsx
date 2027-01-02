"use client";
import { useReloadProtection } from "@tsz/shared/recovery";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import { CheckCircle2, Ellipsis, UserPlus } from "@/icons";
import { useState, useEffect, useRef } from "react";
import {
  PageHeader,
  PageNotice,
  PageShell,
  textButtonClass
} from "@/features/shell/Page";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { ClassTabs, ClassHeader } from "./ClassLayout";
import { Invitation } from "./Invitation";
import { useCurrentSession } from "./shared";
import { CampusNameField, campusNameTooLong } from "./CampusNameField";

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@nyaapet/ui/components";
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
    url.searchParams.delete("source");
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
      {data && !error ? (
        <ClassHeader
          room={data}
          back={{ href: "/teacher/classes", label: t("webClass:title") }}
          subtitle={data.campus_name}
          invite={
            (tab !== "members" || data.member_count !== 0) && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 text-primary sm:min-h-10 sm:bg-primary sm:text-primary-foreground sm:hover:bg-primary/90 sm:hover:text-primary-foreground"
                onClick={() => open("invite")}
              >
                <UserPlus aria-hidden className="size-4" />
                {t("webClass:invite")}
              </Button>
            )
          }
          menu={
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
          }
        />
      ) : (
        <PageHeader
          back={{ href: "/teacher/classes", label: t("webClass:title") }}
          title={t("webClass:detail")}
        />
      )}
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
          <ClassTabs
            room={data}
            value={tab}
            onChange={(value) => navigate(value)}
          >
            {tab === "members" && data.pending_count > 0 && (
              <button
                type="button"
                className="mb-4 flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl bg-primary-muted px-4 py-2 text-left text-sm font-medium text-primary hover:underline"
                onClick={() => navigate(tab, "applications")}
              >
                {t("webClass:pending_count", { n: data.pending_count })}
                <span>{t("webClass:review")}</span>
              </button>
            )}
            {tab === "members" ? (
              <Members
                filters={members}
                room={data}
                userId={userId}
                onInvite={() => open("invite")}
              />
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
          </ClassTabs>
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
