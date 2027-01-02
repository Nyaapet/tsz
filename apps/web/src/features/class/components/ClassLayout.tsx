"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  ClipboardList,
  UsersRound
} from "@/icons";
import {
  Tabs,
  TabsList,
  TabsContent,
  TabsTrigger
} from "@nyaapet/ui/components";
import type { StudentClass } from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { ClassCode } from "./shared";

type Room = Pick<
  StudentClass,
  "id" | "name" | "code" | "member_count" | "task_count" | "wordlist_count"
>;

const colors = [
  "bg-primary-muted text-primary",
  "bg-success/10 text-success",
  "bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
  "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300"
];
function ClassMark({ room }: { room: Room }) {
  const index =
    Array.from(room.id).reduce((sum, c) => sum + c.charCodeAt(0), 0) %
    colors.length;
  return (
    <span
      aria-hidden
      className={`grid size-11 shrink-0 place-items-center rounded-2xl text-xl font-bold sm:size-12 ${colors[index]}`}
    >
      {Array.from(room.name.trim())[0]}
    </span>
  );
}
function useSections(room: Room) {
  const t = useWebText(webClass);
  return [
    {
      key: "members",
      label: t("webClass:members"),
      count: room.member_count,
      Icon: UsersRound
    },
    {
      key: "sources",
      label: t("webClass:sources"),
      count: room.wordlist_count,
      Icon: BookOpen
    },
    {
      key: "tasks",
      label: t("webClass:tasks"),
      count: room.task_count,
      Icon: ClipboardList
    }
  ];
}
export function ClassCard({
  room,
  href,
  subtitle,
  remember,
  children,
  paused = false
}: {
  room: Room;
  href: string;
  subtitle: ReactNode;
  remember?: () => void;
  children?: ReactNode;
  paused?: boolean;
}) {
  const sections = useSections(room);
  return (
    <li className="relative flex min-w-0 flex-col rounded-[20px] border border-border/60 bg-surface px-4 pb-2 pt-4 shadow-sm transition-[border-color,box-shadow] duration-150 hover:border-primary/30 hover:shadow-md focus-within:border-primary sm:px-5 sm:pb-3 sm:pt-5">
      <div className="flex flex-1 items-start gap-3">
        <ClassMark room={room} />
        <div className="min-w-0 flex-1 break-words">
          <h2 className="text-lg font-bold leading-tight sm:text-xl">
            <Link
              className="after:absolute after:inset-0 after:rounded-[20px] hover:text-primary"
              href={href}
              onClick={remember}
            >
              {room.name}
            </Link>
          </h2>
          {subtitle && (
            <p className="mt-1 text-sm text-foreground-muted">{subtitle}</p>
          )}
        </div>
        <ChevronRight
          className="mt-3 size-4 shrink-0 text-foreground-muted"
          aria-hidden
        />
      </div>
      {!paused && (
        <div className="my-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] tabular-nums text-foreground-muted sm:gap-x-5 sm:text-sm">
          {sections.map(({ Icon, key, label, count }) => (
            <span key={key} className="flex items-center gap-1.5">
              <Icon aria-hidden className="size-4" />
              {label} {count ?? "—"}
            </span>
          ))}
        </div>
      )}
      {children && (
        <div className="relative flex flex-wrap items-center justify-between gap-x-2 border-t border-border/60 text-sm text-foreground-muted sm:pt-1">
          {children}
        </div>
      )}
    </li>
  );
}
export function ClassHeader({
  room,
  back,
  subtitle,
  menu,
  invite
}: {
  room: Room;
  back: { href: string; label: string };
  subtitle?: ReactNode;
  menu: ReactNode;
  invite?: ReactNode;
}) {
  return (
    <header className="mb-3 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 sm:-mt-4">
      <Link
        href={back.href}
        className="touch-target mr-auto min-w-0 break-words row-start-1 col-start-1 inline-flex min-h-11 items-center gap-1.5 rounded-full text-sm text-foreground-muted hover:text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {back.label}
      </Link>
      {invite && (
        <div className="col-start-2 row-start-1 sm:col-start-2 sm:col-end-4 sm:row-start-2 sm:justify-self-end">
          {invite}
        </div>
      )}
      <div className="col-start-3 row-start-1">{menu}</div>
      <div className="col-start-1 col-end-4 row-start-2 mt-2 flex min-w-0 items-center gap-3 sm:col-end-2">
        <ClassMark room={room} />
        <div className="min-w-0 flex-1 break-words">
          <h1 className="text-[22px] font-bold leading-tight tracking-tight sm:text-[28px]">
            {room.name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 text-sm text-foreground-muted">
            {subtitle && <span className="min-w-0">{subtitle}</span>}
            {room.code && <ClassCode code={room.code} compact />}
          </div>
        </div>
      </div>
    </header>
  );
}
export function ClassTabs({
  room,
  student = false,
  value,
  onChange,
  children
}: {
  room: Room;
  student?: boolean;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const t = useWebText(webClass);
  const sections = useSections(room);
  if (student) sections.reverse();
  return (
    <Tabs value={value} activationMode="manual" onValueChange={onChange}>
      <TabsList
        aria-label={t("webClass:detail")}
        className="mb-4 justify-between rounded-none border-0 border-b bg-transparent p-0 sm:justify-start sm:gap-6"
      >
        {sections.map(({ key, label, count }) => (
          <TabsTrigger
            key={key}
            value={key}
            // 学生页由路由控制。上次导航未完成时，仍允许选回当前标签。
            onClick={() => {
              if (student && key === value) onChange(key);
            }}
            onKeyDown={(event) => {
              if (
                student &&
                key === value &&
                (event.key === "Enter" || event.key === " ")
              )
                onChange(key);
            }}
            className="group min-h-11 min-w-0 flex-initial flex-wrap gap-1 rounded-none border-b-[3px] border-transparent px-1 text-sm tracking-normal duration-150 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none sm:gap-2 sm:text-[15px]"
          >
            {label}{" "}
            <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums group-data-[state=active]:bg-primary-muted">
              {count ?? "—"}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      {sections.map(({ key }) => (
        <TabsContent key={key} value={key}>
          {value === key && children}
        </TabsContent>
      ))}
    </Tabs>
  );
}
