"use client";
import { ListEmpty } from "@/features/shell/ListEmpty";
import {
  useCallback,
  useRef,
  useState,
  useEffect,
  type ReactNode
} from "react";
import Link from "next/link";
import { ArrowLeft } from "@/icons";
import { useRouter } from "next/navigation";
import {
  onlineManager,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient
} from "@tanstack/react-query";
import { UsersRound, ChevronRight, Ellipsis, Plus } from "@/icons";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@nyaapet/ui/components";
import type { StudentClass } from "@tsz/types";
import { PageShell, PageHeader, PageNotice } from "@/features/shell/Page";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useUserStore } from "@/stores/user";
import { api } from "@/lib/request";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import {
  studentClassPath,
  studentClassesPath,
  useStudentMembership
} from "../student-membership";
import { ClassCard, ClassHeader, ClassTabs } from "./ClassLayout";
import { useCurrentSession } from "./shared";
import {
  ClassAccess,
  Load,
  loadOptions,
  useFilters,
  httpStatus,
  Problem
} from "./classroom-ui";
import { JoinClassDialog, MembershipStatus } from "./JoinClassDialog";
import { ClassTasks, ClassTaskSummary } from "./StudentTasks";
import { ClassLists, ClassReading } from "./StudentSources";
import { useRestore } from "./student-view";
import { ClassRanking } from "./StudentRanking";

function StudentPage({
  children
}: {
  children: (userId: string) => ReactNode;
}) {
  const user = useUserStore((s) => s.user);
  const t = useWebText(webClass);
  if (!user) return null;
  return (
    <PageShell size="lg">
      {user.roles.includes("student") ? (
        children(user.id)
      ) : (
        <PageNotice tone="error">{t("webClass:teacher_limit")}</PageNotice>
      )}
    </PageShell>
  );
}
export function StudentClassList() {
  return <StudentPage>{(id) => <List key={id} userId={id} />}</StudentPage>;
}
function List({ userId }: { userId: string }) {
  const t = useWebText(webClass);
  const [joinOpen, setJoinOpen] = useState(false);
  const client = useQueryClient();
  const mine = useStudentMembership(userId);
  const applications =
    mine.data?.items.filter((item) => item.status !== "approved") ?? [];
  const approved =
    mine.data?.items
      .filter((item) => item.status === "approved")
      .map((item) => item.class_id)
      .sort() ?? [];
  const q = useQuery({
    // Keep old responses scoped to the set that requested them.
    queryKey: ["class-student", userId, "joined", approved],
    enabled: mine.isSuccess && approved.length > 0,
    queryFn: ({ signal }) => api.teacherClasses.joined({ signal }),
    ...loadOptions,
    gcTime: 0
  });
  const items =
    q.data?.items.filter((room) => approved.includes(room.id)) ?? [];
  const pending =
    mine.isPending || (mine.isSuccess && approved.length > 0 && q.isPending);
  const empty =
    mine.isSuccess &&
    (!approved.length || q.isSuccess) &&
    !items.length &&
    !applications.length;
  const { remember, restore } = useFilters(userId, "student-classes");
  useRestore(items.length > 0, restore);
  const joinButton = (
    <Button
      type="button"
      size="sm"
      className="touch-target"
      onClick={() => setJoinOpen(true)}
    >
      <Plus className="size-4" aria-hidden />
      {t("webClass:join")}
    </Button>
  );
  return (
    <>
      <PageHeader
        title={t("webClass:title")}
        back={{ href: "/student/practice", label: t("webClass:my_tasks") }}
        actions={!pending && !empty && joinButton}
      />
      {!mine.isSuccess ? (
        <Load query={mine} />
      ) : approved.length > 0 && !q.isSuccess ? (
        <Load query={q} />
      ) : items.length === 0 ? (
        empty && (
          <ListEmpty
            icon={UsersRound}
            variant="page"
            heading={t("webClass:empty")}
            role="group"
            description={t("webClass:join_hint")}
          >
            <div className="mt-5">{joinButton}</div>
          </ListEmpty>
        )
      ) : (
        <>
          <h2 className="mb-3 text-lg font-semibold">
            {t("webClass:joined_classes")}
          </h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {items.map((room) => (
              <ClassCard
                key={room.id}
                room={room}
                href={studentClassPath(room.id)}
                remember={remember}
                paused={!room.active}
                subtitle={
                  room.active
                    ? [room.teacher_name, room.campus_name]
                        .filter(Boolean)
                        .join(" · ")
                    : t("webClass:paused")
                }
              >
                {room.active && (
                  <>
                    {room.code && (
                      <span>
                        {t("webClass:code")}{" "}
                        <strong className="tracking-wider">{room.code}</strong>
                      </span>
                    )}
                    <Link
                      href={studentClassPath(room.id) + "?tab=tasks"}
                      onClick={remember}
                      className="ml-auto inline-flex min-h-11 items-center gap-1 font-medium text-primary hover:underline sm:min-h-8"
                    >
                      {t("webClass:view_tasks")}
                      <ChevronRight className="size-4" aria-hidden />
                    </Link>
                  </>
                )}
              </ClassCard>
            ))}
          </ul>
        </>
      )}
      {mine.isSuccess && applications.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-semibold">
            {t("webClass:applications")}
          </h2>
          <ul className="divide-y divide-border/60 rounded-[20px] border border-border/60 bg-surface px-4 shadow-sm">
            {applications.map((item) => (
              <li
                key={item.class_id}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-4"
              >
                <div className="min-w-0 break-words">
                  <h3 className="font-semibold">{item.class_name}</h3>
                  <p className="text-sm text-foreground-muted">
                    {[item.teacher_name, item.campus_name]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-3">
                  <MembershipStatus status={item.status} summary />
                  {(item.status === "removed" ||
                    item.status === "rejected") && (
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="min-h-11 px-0"
                      onClick={() => setJoinOpen(true)}
                    >
                      {t("webClass:reapply")}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {joinOpen && (
        <JoinClassDialog
          close={() => setJoinOpen(false)}
          refresh={() =>
            void client.invalidateQueries({
              queryKey: ["class-student", userId]
            })
          }
        />
      )}
    </>
  );
}

type Props = { id: string; tab?: string; task?: string; source?: string };
export function StudentRoom(props: Props) {
  return (
    <StudentPage>
      {(userId) => (
        <Room
          key={JSON.stringify([userId, props.id, props.task, props.source])}
          userId={userId}
          {...props}
        />
      )}
    </StudentPage>
  );
}
function clearStudentRoom(
  client: QueryClient,
  userId: string,
  id: string,
  member?: string
) {
  client.removeQueries({ queryKey: ["class-student", userId, "room", id] });
  client.removeQueries({ queryKey: ["class-turn", userId], type: "inactive" });
  if (member)
    client.removeQueries({
      queryKey: ["class-view", userId],
      predicate: (q) =>
        String(q.queryKey[2]).startsWith("student-" + member + "-")
    });
}
function Room({ id, tab, task, source, userId }: Props & { userId: string }) {
  const t = useWebText(webClass);
  const router = useRouter();
  const [denied, deny] = useState<unknown>();
  const [exited, exit] = useState(false);
  const client = useQueryClient();
  const mine = useStudentMembership(userId);
  // Menu refresh can revoke access even while an older room request is in flight.
  const joined = mine.data?.items.filter((item) => item.status === "approved");
  const lost =
    mine.isSuccess &&
    mine.isFetchedAfterMount &&
    !joined?.some((c) => c.class_id === id);
  const room = useQuery({
    queryKey: ["class-student", userId, "room", id],
    queryFn: ({ signal }) => api.teacherClasses.studentClass(id, { signal }),
    ...loadOptions,
    gcTime: 0,
    enabled: !exited && !lost
  });
  const missingTab = source ? "sources" : task ? "tasks" : null;
  const { refetch } = room;
  const current = useCurrentSession(userId);
  // A missing child can mean either a removed resource or a revoked membership.
  // A manual retry after a failed check must make the same decision.
  const afterCheck = useCallback(
    (result: Awaited<ReturnType<typeof refetch>>) => {
      if (!current() || !result.isSuccess || httpStatus(denied) !== 404) return;
      if (!result.data.active) deny(undefined);
      else if (missingTab)
        router.replace(studentClassPath(id) + "?tab=" + missingTab);
    },
    [current, denied, missingTab, router, id]
  );
  useEffect(() => {
    if (httpStatus(denied) === 404) void refetch().then(afterCheck);
  }, [denied, refetch, afterCheck]);
  const member = room.data?.membership_id;
  useEffect(() => {
    if (lost) clearStudentRoom(client, userId, id, member);
  }, [lost, client, userId, id, member]);
  const back = { href: studentClassesPath, label: t("webClass:title") };
  if (exited)
    return (
      <PageNotice>
        {t("webClass:removed")}{" "}
        <Link href={back.href} className="text-primary">
          {back.label}
        </Link>
      </PageNotice>
    );
  const error = room.error ?? (room.data?.active ? denied : undefined);
  if (lost || !room.data || error)
    return (
      <>
        <PageHeader back={back} title={t("webClass:detail")} />
        {lost || [403, 404].includes(httpStatus(error)) ? (
          <PageNotice tone="error">{t("webClass:not_found")}</PageNotice>
        ) : (
          <Load
            query={{
              error: room.error,
              refetch: () => refetch().then(afterCheck)
            }}
          />
        )}
      </>
    );
  const data = room.data;
  const selected = tab === "members" || tab === "sources" ? tab : "tasks";
  const active = source ? "sources" : task ? "tasks" : selected;
  const base = studentClassPath(id);
  const context = { userId, room: data };
  return (
    <ClassAccess key={data.membership_id} value={deny}>
      {data.active && (source || task) ? (
        <>
          {source ? (
            <Link
              className="inline-flex min-h-11 items-center gap-2 text-sm text-primary"
              href={base + "?tab=sources"}
            >
              <ArrowLeft className="size-4" aria-hidden />
              {data.name} · {t("webClass:sources")}
            </Link>
          ) : (
            <PageHeader
              back={{
                href: base + "?tab=tasks",
                label: data.name + " · " + t("webClass:tasks")
              }}
              description={
                t("webClass:class_teacher") + " " + data.teacher_name
              }
              title={t("webClass:view_task")}
            />
          )}
          {source ? (
            <ClassReading {...context} sourceId={source} />
          ) : (
            <ClassTaskSummary {...context} taskId={task!} />
          )}
        </>
      ) : (
        <>
          <StudentRoomHeader
            back={back}
            room={data}
            userId={userId}
            done={() => exit(true)}
          />
          {!data.active ? (
            <PageNotice>{t("webClass:inactive")}</PageNotice>
          ) : (
            <>
              <ClassTabs
                student
                room={data}
                value={active}
                onChange={(value) => {
                  const url = new URL(window.location.href);
                  url.searchParams.set("tab", value);
                  router.replace(url.pathname + url.search + url.hash, {
                    scroll: false
                  });
                  void refetch();
                }}
              >
                {active === "sources" ? (
                  <ClassLists {...context} />
                ) : active === "members" ? (
                  <ClassRanking {...context} />
                ) : (
                  <ClassTasks {...context} />
                )}
              </ClassTabs>
            </>
          )}
        </>
      )}
    </ClassAccess>
  );
}

class OfflineLeave extends Error {}
function StudentRoomHeader({
  back,
  room,
  userId,
  done
}: {
  back: { href: string; label: string };
  room: StudentClass;
  userId: string;
  done: () => void;
}) {
  const t = useWebText(webClass);
  const locale = useWebLocale();
  const joined = room.active ? (
    <>
      <span>{t("webClass:joined_at")}</span>{" "}
      <time dateTime={room.joined_at}>
        {new Date(room.joined_at).toLocaleString(locale, {
          dateStyle: "medium",
          timeStyle: "short"
        })}
      </time>
    </>
  ) : null;
  const router = useRouter();
  const current = useCurrentSession(userId);
  const cancel = useRef<HTMLButtonElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const leaveAfterMenu = useRef(false);
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const key = ["class-student", userId];
  const leave = useMutation({
    retry: false,
    networkMode: "always",
    mutationFn: async () => {
      if (!onlineManager.isOnline()) throw new OfflineLeave();
      // A lost response may mask a successful exit. Recheck this exact membership before a retry.
      if (uncertain) {
        try {
          const check = await api.teacherClasses.studentClass(room.id);
          if (check.membership_id !== room.membership_id) return;
        } catch (e) {
          if (httpStatus(e) === 404) return;
          throw e;
        }
      }
      if (!current()) return;
      await api.teacherClasses.leave(room.id, room.membership_id);
    },
    onError: (error) => {
      if (!(error instanceof OfflineLeave)) setUncertain(true);
    },
    onSuccess: async () => {
      if (!current()) return;
      done();
      await client.cancelQueries({ queryKey: key });
      clearStudentRoom(client, userId, room.id, room.membership_id);
      await client.invalidateQueries({ queryKey: key });
      if (useUserStore.getState().user?.id !== userId) return;
      router.replace(studentClassesPath);
    }
  });
  function show(trigger: HTMLButtonElement | null) {
    opener.current = trigger;
    leave.reset();
    setOpen(true);
  }
  return (
    <>
      <ClassHeader
        back={back}
        room={room.active ? room : { ...room, code: null }}
        subtitle={
          room.active
            ? [room.teacher_name, room.campus_name].filter(Boolean).join(" · ")
            : undefined
        }
        menu={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                ref={more}
                className="size-11"
                aria-label={t("webClass:more")}
              >
                <Ellipsis aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              onCloseAutoFocus={(event) => {
                if (!leaveAfterMenu.current) return;
                leaveAfterMenu.current = false;
                event.preventDefault();
                show(more.current);
              }}
            >
              {joined && (
                <>
                  <DropdownMenuLabel className="font-normal text-foreground-muted">
                    {joined}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem
                onSelect={() => {
                  leaveAfterMenu.current = true;
                }}
                className="min-h-11 text-danger"
              >
                {t("webClass:leave")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
      {open && (
        <LibraryDialog
          initialFocusRef={cancel}
          returnFocusRef={opener}
          title={t("webClass:leave_title", { name: room.name })}
          busy={leave.isPending}
          onClose={() => setOpen(false)}
        >
          {room.code && (
            <p className="mb-3 break-words text-sm text-foreground-muted">
              {room.campus_name && <>{room.campus_name} · </>}
              {t("webClass:code")} {room.code}
            </p>
          )}
          <p className="mb-4 leading-7">{t("webClass:leave_text")}</p>
          {leave.error instanceof OfflineLeave ? (
            <p role="alert" className="text-sm text-danger">
              {t("webClass:offline_leave")}
            </p>
          ) : (
            <Problem error={leave.error} />
          )}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              ref={cancel}
              disabled={leave.isPending}
              onClick={() => setOpen(false)}
            >
              {t("webClass:cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={leave.isPending}
              onClick={() => leave.mutate()}
            >
              {t(leave.isPending ? "webClass:posting" : "webClass:leave")}
            </Button>
          </div>
        </LibraryDialog>
      )}
    </>
  );
}
