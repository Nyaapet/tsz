"use client";
import { StudentResult } from "./AssignmentReport";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { useState } from "react";
import { Avatar } from "./ClassAvatar";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { ClassMember, ClassStudyList } from "@tsz/types";
import {
  Button,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem
} from "@tsz/ui/components";
import { Ellipsis, UserPlus } from "@/icons";
import { cn } from "@tsz/ui/lib/cn";
import { Pager } from "@/features/shell/Page";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText, useWebLocale } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { assignmentQuestionTypes } from "./assignment-question-types";
import { api } from "@/lib/request";
import {
  type ClassContext,
  useDrilldownAccess,
  type Filters,
  Progress,
  Totals,
  Search,
  ClassEmptyState,
  Choice,
  Load,
  Blank,
  Problem,
  ratio,
  hint,
  useRefresh,
  loadOptions
} from "./classroom-ui";

const size = 20;
export function Applications({
  userId,
  room,
  close
}: ClassContext & { close: () => void }) {
  const t = useWebText(webClass);
  const locale = useWebLocale();
  const [page, setPage] = useState(1);
  const refresh = useRefresh(userId);
  const list = useQuery({
    queryKey: ["teacher-classes", userId, "applications", room.id, page],
    queryFn: ({ signal }) =>
      api.teacherClasses.applications(
        room.id,
        { page, page_size: size },
        { signal }
      ),
    ...loadOptions,
    gcTime: 0
  });
  const review = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      api.teacherClasses.review(room.id, id, approve),
    onSuccess: () => {
      if (list.data?.items.length === 1 && page > 1) setPage(page - 1);
    },
    onSettled: refresh
  });
  return (
    <LibraryDialog
      title={t("webClass:applications")}
      busy={review.isPending}
      onClose={close}
    >
      <Problem error={review.error} />
      {list.isError || !list.data ? (
        <Load classScope query={list} />
      ) : (
        <>
          {!list.data.items.length && (
            <ListEmpty
              variant="compact"
              description={t("webClass:no_requests")}
            />
          )}
          <ul className="divide-y divide-border/60">
            {list.data.items.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-4">
                <Avatar item={m} />
                <div className="min-w-0 flex-1 basis-36">
                  <p className="break-words font-semibold">{m.student_name}</p>
                  <time
                    className="text-xs text-foreground-muted"
                    dateTime={m.created_at}
                  >
                    {new Date(m.created_at).toLocaleString(locale)}
                  </time>
                </div>
                <div className="ml-auto flex gap-1">
                  {[false, true].map((approve) => (
                    <Button
                      key={String(approve)}
                      type="button"
                      size="sm"
                      variant={approve ? "default" : "ghost"}
                      disabled={review.isPending}
                      onClick={() => review.mutate({ id: m.id, approve })}
                    >
                      {t(approve ? "webClass:approve" : "webClass:reject")}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <Pager
            page={page}
            total={Math.ceil(list.data.total / size)}
            onChange={setPage}
            disabled={review.isPending}
          />
        </>
      )}
    </LibraryDialog>
  );
}
export function Members({
  onInvite,
  userId,
  room,
  filters: f
}: ClassContext & { filters: Filters; onInvite: () => void }) {
  const t = useWebText(webClass);
  const [target, setTarget] = useState<ClassMember>();
  const [removed, setRemoved] = useState("");
  const refresh = useRefresh(userId);
  const query = useQuery({
    queryKey: [
      "teacher-classes",
      userId,
      "members",
      room.id,
      f.q,
      f.sort,
      f.page
    ],
    queryFn: ({ signal }) =>
      api.teacherClasses.members(
        room.id,
        { sort: f.sort, q: f.q, page: f.page, page_size: size },
        { signal }
      ),
    enabled: !f.waiting,
    ...loadOptions
  });
  const remove = useMutation({
    mutationFn: (m: ClassMember) =>
      api.teacherClasses.removeMember(room.id, m.id),
    onSuccess: (_, m) => {
      setTarget(undefined);
      setRemoved(m.student_name);
      if (query.data?.items.length === 1 && f.page > 1) f.setPage(f.page - 1);
    },
    onSettled: refresh
  });
  const controls = (
    <Choice
      label={t("webClass:sort")}
      value={f.sort}
      choices={[
        ["progress", t("webClass:by_progress")],
        ["accuracy", t("webClass:by_accuracy")],
        ["answered", t("webClass:by_answered")],
        ["joined", t("webClass:by_joined")]
      ]}
      onChange={(v) => {
        f.setPage(1);
        f.setSort(v);
      }}
    />
  );
  const { data } = query;
  const empty =
    !f.waiting &&
    (!f.q || room.member_count === 0) &&
    query.isSuccess &&
    query.data.total === 0;
  const loadingEmpty =
    query.isPending && !f.waiting && !f.q && room.member_count === 0;
  return (
    <>
      {!empty && !loadingEmpty && (
        <>
          <Search
            filters={f}
            label={t("webClass:member_query")}
            actions={controls}
          />
          {room.wordlist_count === 0 && (
            <p className={cn(hint, "mb-3")}>{t("webClass:no_sources")}</p>
          )}
          {room.missing_settings > 0 && (
            <p className={cn(hint, "mb-3")}>
              {t("webClass:missing_count", { n: room.missing_settings })}
            </p>
          )}
        </>
      )}
      {removed && (
        <p role="status" className="mb-3 text-sm text-success">
          {t("webClass:removed_member", { student: removed })}
        </p>
      )}
      {f.waiting || query.isError || !data ? (
        <Load
          classScope
          waiting={f.waiting}
          query={query}
          compact={!f.waiting}
        />
      ) : empty ? (
        <ClassEmptyState title={t("webClass:no_members")}>
          <p>{t("webClass:join_with_class_code")}</p>
          {room.member_count === 0 && (
            <Button type="button" className="mt-4 min-h-11" onClick={onInvite}>
              <UserPlus aria-hidden className="size-4" />
              {t("webClass:invite")}
            </Button>
          )}
        </ClassEmptyState>
      ) : (
        <>
          {data.items.length ? (
            <MemberRows
              items={data.items}
              refresh={() => void query.refetch()}
              userId={userId}
              remove={(m) => {
                remove.reset();
                setTarget(m);
              }}
            />
          ) : (
            <Blank filters={f} label={t("webClass:no_members")} />
          )}
          <Pager
            page={f.page}
            total={Math.ceil(data.total / size)}
            onChange={f.setPage}
          />
        </>
      )}
      {target && !query.isError && (
        <LibraryDialog
          busy={remove.isPending}
          title={t("webClass:remove")}
          onClose={() => setTarget(undefined)}
        >
          <p className="mb-4 break-words leading-7">
            {t("webClass:remove_warning", {
              student: target.student_name + " #" + target.id.slice(-6),
              name: room.name
            })}
          </p>
          <Problem error={remove.error} />
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={remove.isPending}
              onClick={() => setTarget(undefined)}
            >
              {t("webClass:cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(target)}
            >
              {t(remove.isPending ? "webClass:posting" : "webClass:remove")}
            </Button>
          </div>
        </LibraryDialog>
      )}
    </>
  );
}
const columns =
  "md:grid md:grid-cols-[minmax(10rem,1.3fr)_1fr_0.7fr_0.6fr_7rem] md:items-center md:gap-6";
export function MemberRows({
  items,
  refresh,
  userId,
  remove,
  taskId
}: {
  items: ClassMember[];
  refresh: () => void;
  userId: string;
  remove?: (member: ClassMember) => void;
  taskId?: string;
}) {
  const t = useWebText(webClass);
  const [chosen, open] = useState<ClassMember>();
  const progress = t(taskId ? "webClass:coverage" : "webClass:long_progress");
  return (
    <div className="glass rounded-3xl px-4 sm:px-6">
      <div
        className={cn(
          columns,
          "hidden border-b border-border/60 py-4 text-sm text-foreground-muted"
        )}
      >
        <span>{t("webClass:student")}</span>
        <span>{progress}</span>
        <span>{t("webClass:accuracy")}</span>
        <span>{t("webClass:answered")}</span>
      </div>
      <ul className="divide-y divide-border/60">
        {items.map((m) => {
          const p = m.progress;
          return (
            <li
              key={m.id}
              className={cn(
                columns,
                "grid grid-cols-[1.4fr_1fr_0.8fr] gap-x-4 gap-y-3 py-4 text-sm tabular-nums"
              )}
            >
              <button
                type="button"
                className="col-span-2 flex min-w-0 items-center gap-3 rounded-xl text-left hover:text-primary focus-visible:outline-2 focus-visible:outline-primary md:col-span-1"
                onClick={() => open(m)}
              >
                <Avatar item={m} />
                <span className="min-w-0 break-words">
                  <strong className="text-base">{m.student_name}</strong>{" "}
                  <span className="text-xs text-foreground-muted">
                    #{m.id.slice(-6)}
                  </span>
                  <span className="mt-0.5 block text-xs text-foreground-muted">
                    {m.cefr_level ?? "—"} ·{" "}
                    {m.english_variant
                      ? t(
                          m.english_variant === "BrE"
                            ? "webClass:british"
                            : "webClass:american"
                        )
                      : "—"}{" "}
                    {(!m.cefr_level || !m.english_variant) &&
                      t("webClass:missing_prefs")}
                  </span>
                </span>
              </button>
              <div className="col-start-1 md:col-auto">
                <span className="mb-1 block text-xs text-foreground-muted md:hidden">
                  {progress}
                </span>
                <Progress p={p} />
              </div>
              <div>
                <span className="mb-1 block text-xs text-foreground-muted md:hidden">
                  {t("webClass:accuracy")}
                </span>
                {ratio(p.correct, p.graded)}
                {p.graded > 0 && (
                  <span className="block text-xs text-foreground-muted">
                    {p.correct} / {p.graded}
                  </span>
                )}
              </div>
              <div>
                <span className="mb-1 block text-xs text-foreground-muted md:hidden">
                  {t("webClass:answered")}
                </span>
                {p.answered}
              </div>
              {m.report && <StudentResult report={m.report} />}
              {remove && (
                <div className="col-start-3 row-start-1 justify-self-end md:col-auto md:row-auto">
                  <Button
                    type="button"
                    size="compact"
                    variant="ghost"
                    className="hidden md:inline-flex"
                    onClick={() => remove(m)}
                  >
                    {t("webClass:remove")}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="md:hidden"
                        aria-label={t("webClass:more")}
                      >
                        <Ellipsis aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onSelect={() => remove(m)}>
                        {t("webClass:remove")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {chosen && (
        <Study
          userId={userId}
          member={chosen}
          refresh={refresh}
          taskId={taskId}
          close={() => open(undefined)}
        />
      )}
    </div>
  );
}
function Study({
  userId,
  refresh,
  member,
  taskId,
  close
}: {
  userId: string;
  member: ClassMember;
  refresh: () => void;
  taskId?: string;
  close: () => void;
}) {
  const t = useWebText(webClass);
  const query = useQuery({
    queryKey: [
      "teacher-classes",
      userId,
      "study",
      member.class_id,
      member.id,
      taskId
    ],
    queryFn: ({ signal }) =>
      api.teacherClasses.study(member.class_id, member.id, taskId, { signal }),
    ...loadOptions,
    gcTime: 0
  });
  useDrilldownAccess(query.error, userId, member.class_id, close, taskId);
  const { data } = query;
  return (
    <LibraryDialog
      title={
        member.student_name +
        " · " +
        t(taskId ? "webClass:coverage" : "webClass:study")
      }
      onClose={() => {
        close();
        refresh();
      }}
    >
      {query.isError || !data ? (
        <Load query={query} />
      ) : (
        <div className="space-y-4">
          <Totals p={data.member.progress} />
          {data.member.report && (
            <StudentResult report={data.member.report} detail />
          )}
          {!data.wordlists.length ? (
            <p className={hint}>{t("webClass:no_sources")}</p>
          ) : (
            <p className={hint}>{t("webClass:shared")}</p>
          )}
          {data.wordlists.map((list) => (
            <details
              className="rounded-2xl border border-border/60 p-4"
              key={list.source.id}
            >
              <summary className="cursor-pointer break-words font-medium">
                {list.source.name} · {list.progress.covered} /{" "}
                {list.progress.total}
              </summary>
              <Units list={list} />
            </details>
          ))}
        </div>
      )}
    </LibraryDialog>
  );
}
export function Units({ list }: { list: ClassStudyList }) {
  const t = useWebText(webClass);
  return (
    <div className="mt-3 space-y-4">
      <Totals p={list.progress} />
      {!list.source.available && (
        <p className={hint}>{t("webClass:blocked")}</p>
      )}
      <ul className="divide-y divide-border/60">
        {list.units.map((u, i) => (
          <li key={i} className="break-words py-3">
            <span className="tsz-words font-medium">{u.word}</span>{" "}
            {u.definition}
            <p className={hint}>
              {u.question_type === "dictation" ||
              u.question_type === "multi_select" ||
              u.question_type === "follow_along" ||
              u.question_type === "translation"
                ? t(assignmentQuestionTypes[u.question_type][0])
                : t(
                    u.question_type === "choice"
                      ? "webClass:choice"
                      : "webClass:spelling"
                  )}{" "}
              · {t("webClass:answered")} {u.answered} · {t("webClass:accuracy")}{" "}
              {ratio(u.correct, u.graded ?? u.answered)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
