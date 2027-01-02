"use client";
import { useState } from "react";
import { useQuery, useQueries } from "@tanstack/react-query";
import type { TeacherClass, ClassMember, TaskPreviewV2 } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { SearchField } from "@/features/shell/SearchField";
import { Pager } from "@/features/shell/Page";
import {
  LibraryDialog,
  DialogScrollBody
} from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { X } from "@/icons";
import { useSearch } from "./shared";
import { Avatar } from "./ClassAvatar";
import { Load, hint, loadOptions, httpStatus } from "./classroom-ui";
import { ChooseSources, type Selection } from "./Sources";

export type Recipient = { room: TeacherClass; member?: ClassMember };
const studentLabel = (m: ClassMember) => m.student_name + " #" + m.id.slice(-6);
export const relationId = (target: Recipient) =>
  target.member?.id ?? target.room.id;
export const roomLabel = (room: TeacherClass) =>
  [room.name, room.campus_name, room.code].filter(Boolean).join(" · ");

export const recipientLabel = ({ member, room }: Recipient) =>
  [member && studentLabel(member), roomLabel(room)].filter(Boolean).join(" · ");

export function Recipients({
  userId,
  individual,
  value,
  change,
  origin,
  maxClasses
}: {
  userId: string;
  individual: boolean;
  value: Recipient[];
  change: (value: Recipient[]) => void;
  origin?: TeacherClass;
  maxClasses: number;
}) {
  const t = useWebText(webClass);
  const [open, setOpen] = useState(false);
  const [expand, setExpand] = useState(false);
  const [undo, setUndo] = useState<Recipient[]>();
  return (
    <>
      {value.length > 0 && (
        <p className={hint}>
          {t(individual ? "webClass:member_count" : "webClass:target_count", {
            n: value.length
          })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {value
          .slice(0, expand ? undefined : 3)
          .map(({ room, member }, index) => {
            const name = recipientLabel({ member, room });
            return (
              <Button
                type="button"
                key={member?.id ?? room.id}
                variant="secondary"
                size="sm"
                className="max-w-full"
                title={name}
                aria-label={t("webClass:deselect", { name })}
                onClick={() => {
                  setUndo(value);
                  change(value.filter((_, i) => i !== index));
                  document.getElementById("choose-target")?.focus();
                }}
              >
                <span className="truncate">{name}</span>
                <X className="size-4" aria-hidden />
              </Button>
            );
          })}
        {!expand && value.length > 3 && (
          <Button type="button" variant="link" onClick={() => setExpand(true)}>
            {t("webClass:expand_items", { n: value.length })}
          </Button>
        )}
        <Button
          id="choose-target"
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
        >
          {t(individual ? "webClass:pick_students" : "webClass:pick_class")}
        </Button>
      </div>
      {undo && (
        <p className={hint} role="status">
          {t("webClass:omitted")}
          <Button
            type="button"
            variant="link"
            onClick={() => {
              change(undo);
              setUndo(undefined);
            }}
          >
            {t("webClass:undo")}
          </Button>
        </p>
      )}
      {open && (
        <TargetDialog
          userId={userId}
          individual={individual}
          initial={value}
          origin={origin}
          maxClasses={maxClasses}
          close={() => setOpen(false)}
          confirm={(next) => {
            change(next);
            setUndo(undefined);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

const size = 8;
function TargetDialog({
  userId,
  individual,
  initial,
  origin,
  close,
  confirm,
  maxClasses
}: {
  userId: string;
  individual: boolean;
  initial: Recipient[];
  origin?: TeacherClass;
  close: () => void;
  confirm: (value: Recipient[]) => void;
  maxClasses: number;
}) {
  const t = useWebText(webClass);
  const [draft, set] = useState(initial);
  const [room, setRoom] = useState(
    individual ? (initial[0]?.room ?? origin) : undefined
  );
  const rooms = useSearch(),
    members = useSearch();
  const f = room ? members : rooms;
  const classes = useQuery({
    queryKey: ["teacher-classes", userId, "v2", "targets", rooms.q, rooms.page],
    queryFn: ({ signal }) =>
      api.teacherClasses.list(
        { q: rooms.q, page: rooms.page, page_size: size },
        { signal }
      ),
    enabled: !room && !rooms.waiting,
    ...loadOptions,
    gcTime: 0
  });
  const students = useQuery({
    queryKey: [
      "teacher-classes",
      userId,
      "v2",
      "recipients",
      room?.id,
      members.q,
      members.page
    ],
    queryFn: ({ signal }) =>
      api.teacherClasses.members(
        room!.id,
        { q: members.q, sort: "joined", page: members.page, page_size: size },
        { signal }
      ),
    enabled: !!room && !members.waiting,
    ...loadOptions,
    gcTime: 0
  });
  const search = t(room ? "webClass:member_query" : "webClass:search");
  const query = room ? students : classes;
  const title = t(
    individual ? "webClass:pick_students" : "webClass:pick_class"
  );
  const selected = new Set(draft.map(relationId));
  const scope = new Set(draft.map((item) => item.room.id));
  function row(item: Recipient) {
    const { room, member } = item;
    const id = relationId(item);
    const checked = selected.has(id);
    const atLimit = scope.size >= maxClasses && !scope.has(room.id);
    const roomText =
      roomLabel(room) +
      " · " +
      t("webClass:group_size", { n: room.member_count });
    if (individual && !member)
      return (
        <Button
          key={id}
          type="button"
          variant="ghost"
          disabled={atLimit}
          className="h-auto w-full justify-start whitespace-normal text-left [overflow-wrap:anywhere]"
          onClick={() => {
            members.change("");
            setRoom(room);
          }}
        >
          {roomText}
        </Button>
      );
    return (
      <label
        key={id}
        className="flex min-h-12 items-center gap-3 rounded-xl p-3 text-sm [overflow-wrap:anywhere] hover:bg-muted has-checked:bg-primary-muted has-disabled:opacity-50"
      >
        <input
          type="checkbox"
          className="size-4 shrink-0 accent-primary"
          checked={checked}
          disabled={atLimit}
          onChange={() =>
            set(
              checked
                ? draft.filter((entry) => relationId(entry) !== id)
                : [...draft, item]
            )
          }
        />
        {member ? (
          <>
            <Avatar item={member} />
            <span>
              {studentLabel(member)}
              <span className="block text-xs text-foreground-muted">
                {room.name} ·{" "}
                {member.cefr_level && member.english_variant
                  ? member.cefr_level + " · " + member.english_variant
                  : t("webClass:not_set")}
              </span>
            </span>
          </>
        ) : (
          roomText
        )}
      </label>
    );
  }
  return (
    <LibraryDialog fitKeyboard title={title} onClose={close}>
      {room && (
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 break-words">{roomLabel(room)}</span>
          <Button
            type="button"
            variant="link"
            onClick={() => setRoom(undefined)}
          >
            {t("webClass:pick_other")}
          </Button>
        </div>
      )}
      <SearchField
        aria-label={search}
        placeholder={search}
        maxLength={100}
        value={f.input}
        onValueChange={f.change}
      />
      {scope.size >= maxClasses && (
        <p className={hint}>
          {t("webClass:class_count_limit", { n: maxClasses })}
        </p>
      )}
      <DialogScrollBody className="my-3" label={title}>
        {f.waiting || !query.isSuccess ? (
          <Load query={query} waiting={f.waiting} />
        ) : (
          <>
            <div>
              {room
                ? students.data?.items.map((member) => row({ room, member }))
                : classes.data?.items.map((item) => row({ room: item }))}
            </div>
            {!query.data.items.length && (
              <p className={hint}>
                {t(room ? "webClass:no_members" : "webClass:missing")}
              </p>
            )}
            <Pager
              page={f.page}
              total={Math.ceil(query.data.total / size)}
              onChange={f.setPage}
            />
          </>
        )}
      </DialogScrollBody>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-sm">
          {draft.length}
          {!individual && " / " + maxClasses}
        </span>
        <Button type="button" variant="ghost" onClick={close}>
          {t("webClass:cancel")}
        </Button>
        <Button type="button" onClick={() => confirm(draft)}>
          {t("webClass:pick_confirm")}
        </Button>
      </div>
    </LibraryDialog>
  );
}

export function SourceLabel({ source: w }: { source: Selection }) {
  const t = useWebText(webClass);
  return (
    <span className="min-w-0 break-words text-sm" title={w.name}>
      {w.name}
      <span className="block text-xs leading-5 text-foreground-muted">
        {[
          w.author_name,
          t(w.is_private ? "webClass:private" : "webClass:public"),
          w.item_count != null
            ? t("webClass:words") + " " + w.item_count
            : null,
          w.custom_count ? t("webClass:custom") + " " + w.custom_count : null
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </span>
  );
}

// 班级来源自带可用性和自定义词数。「我创建的」只对本次已选的词表补查。
export function useSourceMetadata(userId: string, sources: Selection[]) {
  const owned = sources.filter((w) => w.available === undefined);
  const queries = useQueries({
    queries: owned.map((w) => ({
      queryKey: ["teacher-classes", userId, "v2", "owned-availability", w.id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.wordList.myAvailability(w.id, { signal }),
      ...loadOptions,
      gcTime: 0
    }))
  });
  const unavailable = new Set<string>();
  const items = sources.map((w) => {
    const q = queries[owned.indexOf(w)];
    if (!q) return w;
    if (
      [403, 404, 410].includes(httpStatus(q.error)) ||
      q.data?.available_count === 0
    )
      unavailable.add(w.id);
    return { ...w, custom_count: q.data?.custom_count };
  });
  return { items, unavailable };
}

export function AssignmentSources({
  userId,
  rooms,
  unavailable,
  previewSources,
  value,
  change,
  limit
}: {
  userId: string;
  rooms: TeacherClass[];
  unavailable: Set<string>;
  previewSources?: TaskPreviewV2["sources"];
  value: Selection[];
  change: (value: Selection[]) => void;
  limit: number;
}) {
  const t = useWebText(webClass);
  // 预览反映本次分发的版本。切换选择仍用原来源和 ID，避免把班级快照当作自建词表。
  const displayed = (item: Selection) =>
    previewSources?.find((source) => source.id === item.id) ?? item;
  const [picker, setPicker] = useState(false);
  const [preferred, choose] = useState("");
  const room = rooms.find((r) => r.id === preferred) ?? rooms[0];
  const lists = useQuery({
    queryKey: ["teacher-classes", userId, "sources", room?.id],
    queryFn: ({ signal }) => api.teacherClasses.sources(room!.id, { signal }),
    enabled: !!room,
    ...loadOptions,
    gcTime: 0
  });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">
          {t("webClass:sources")} · {value.length}/{limit}
        </h2>
        <Button
          type="button"
          variant="outline"
          id="choose-sources"
          disabled={value.length >= limit}
          onClick={() => setPicker(true)}
        >
          {t("webClass:choose")}
        </Button>
      </div>
      {value.map((w) => (
        <div
          key={w.id}
          className="flex items-center justify-between gap-2 rounded-xl bg-muted/70 px-3 py-2"
        >
          <span className="min-w-0">
            <SourceLabel source={displayed(w)} />
            {(unavailable.has(w.id) ||
              lists.data?.items.some(
                (item) => item.id === w.id && !item.available
              )) && (
              <span role="alert" className="block text-xs text-danger">
                {t("webClass:source_expired")}
              </span>
            )}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("webClass:deselect", { name: displayed(w).name })}
            onClick={() => {
              change(value.filter((item) => item.id !== w.id));
              requestAnimationFrame(() =>
                document.getElementById("choose-sources")?.focus()
              );
            }}
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>
      ))}
      {room && (
        <>
          <div className="flex max-h-32 flex-wrap gap-2 overflow-y-auto">
            {rooms.map((item) => (
              <Button
                key={item.id}
                type="button"
                size="compact"
                variant={room.id === item.id ? "secondary" : "ghost"}
                aria-pressed={item.id === room.id}
                className="max-w-full"
                title={roomLabel(item)}
                onClick={() => choose(item.id)}
              >
                <span className="truncate">{item.name}</span>
              </Button>
            ))}
          </div>
          {!lists.isSuccess ? (
            <Load query={lists} />
          ) : !lists.data.items.length ? (
            <p className={hint}>{t("webClass:no_sources")}</p>
          ) : (
            <div className="grid max-h-60 gap-2 overflow-y-auto sm:grid-cols-2">
              {lists.data.items.map((w) => {
                const checked = value.some((item) => item.id === w.id);
                return (
                  <label
                    key={w.id}
                    className="flex items-start gap-3 rounded-xl p-3 hover:bg-muted has-checked:bg-primary-muted"
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 shrink-0 accent-primary"
                      checked={checked}
                      disabled={
                        !checked && (!w.available || value.length >= limit)
                      }
                      onChange={() =>
                        change(
                          checked
                            ? value.filter((item) => item.id !== w.id)
                            : [...value, w]
                        )
                      }
                    />
                    <span className="min-w-0">
                      <SourceLabel source={displayed(w)} />
                      {!w.available && (
                        <span className="block text-xs text-danger">
                          {t("webClass:blocked")}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </>
      )}
      {picker && (
        <ChooseSources
          userId={userId}
          existing={value.map((w) => w.id)}
          limit={limit - value.length}
          close={() => setPicker(false)}
          confirm={(items) => {
            change([...value, ...items]);
            setPicker(false);
          }}
        />
      )}
    </>
  );
}
