"use client";

import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton, UpdatingList } from "@/features/shell/Loading";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";

import { UsersRound, ChevronRight, MapPin, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  PageHeader,
  PageNotice,
  PageShell,
  Pager,
  listCardClass,
  textButtonClass
} from "@/features/shell/Page";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { SearchField } from "@/features/shell/SearchField";
import { ClassCode } from "./shared";
import { useFilters } from "./classroom-ui";
import { CreateClassDialog } from "./CreateClassDialog";

export function ClassManager() {
  const userId = useUserStore((s) => s.user?.id);
  return userId ? <ClassList key={userId} userId={userId} /> : null;
}

const PAGE_SIZE = 12;
function ClassList({ userId }: { userId: string }) {
  const t = useWebText(webClass);
  const [open, setOpen] = useState(false);
  const { input, change, q, page, setPage, waiting, remember, restore, reset } =
    useFilters(userId, "classes");
  const { data, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ["teacher-classes", userId, "list", q, page],
    queryFn: ({ signal }) =>
      api.teacherClasses.list({ q, page, page_size: PAGE_SIZE }, { signal }),
    enabled: !waiting,
    placeholderData: (data, previous) =>
      previous?.queryKey[1] === userId ? keepNonEmptyPage(data) : undefined,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    gcTime: 0,
    retry: false
  });
  useEffect(() => {
    if (data && !isPlaceholderData) restore();
  }, [data, restore, isPlaceholderData]);
  return (
    <PageShell size="lg">
      <PageHeader
        eyebrow={t("webClass:workspace")}
        title={t("webClass:title")}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="size-5" aria-hidden />
            {t("webClass:create")}
          </Button>
        }
      />
      <SearchField
        className="mb-6 [&_input]:text-base"
        value={input}
        onValueChange={change}
        maxLength={100}
        placeholder={t("webClass:search")}
        aria-label={t("webClass:search")}
      />
      {waiting && !data?.items.length ? (
        <ListSkeleton grid>{t("webClass:loading")}</ListSkeleton>
      ) : isError ? (
        <PageNotice tone="error">
          {t("webClass:error")}{" "}
          <button className={textButtonClass} onClick={() => void refetch()}>
            {t("webClass:retry")}
          </button>
        </PageNotice>
      ) : !data ? (
        <ListSkeleton grid>{t("webClass:loading")}</ListSkeleton>
      ) : (
        <UpdatingList busy={waiting || isPlaceholderData}>
          {data.items.length ? (
            <ul className="grid gap-4 md:grid-cols-2">
              {data.items.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    listCardClass,
                    " relative flex min-w-0 flex-col gap-5 focus-within:border-primary/50"
                  )}
                >
                  <div className="flex-1">
                    <h2 className="text-xl font-semibold tracking-tight">
                      <Link
                        className="flex items-center justify-between gap-3 break-words after:absolute after:inset-0 after:rounded-3xl hover:text-primary"
                        href={`/teacher/classes/${item.id}`}
                        onClick={remember}
                      >
                        <span className="min-w-0">{item.name}</span>
                        <ChevronRight
                          className="size-5 shrink-0 text-foreground-muted"
                          aria-hidden
                        />
                      </Link>
                    </h2>
                    {item.campus_name && (
                      <p className="mt-2 flex items-start gap-2 text-sm leading-6 text-foreground-muted">
                        <MapPin aria-hidden className="mt-1 size-4 shrink-0" />
                        <span className="min-w-0 break-words">
                          {item.campus_name}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-foreground-muted">
                    {t("webClass:members")} {item.member_count ?? "—"} ·{" "}
                    {t("webClass:sources")} {item.wordlist_count ?? "—"} ·{" "}
                    {t("webClass:tasks")} {item.task_count ?? "—"}
                  </div>
                  {item.pending_count > 0 && (
                    <Link
                      className="relative w-fit rounded-full bg-primary-muted px-3 py-1.5 text-sm font-medium text-primary hover:underline"
                      href={`/teacher/classes/${item.id}?applications=1`}
                      onClick={remember}
                    >
                      {t("webClass:pending_count", { n: item.pending_count })}
                    </Link>
                  )}
                  <ClassCode code={item.code} />
                </li>
              ))}
            </ul>
          ) : (
            <ListEmpty
              icon={UsersRound}
              variant="page"
              heading={q ? t("webClass:missing") : t("webClass:empty")}
            />
          )}
          <Pager
            page={page}
            total={Math.ceil(data.total / PAGE_SIZE)}
            onChange={setPage}
          />
        </UpdatingList>
      )}
      {open && (
        <CreateClassDialog
          userId={userId}
          onCreated={reset}
          onClose={() => setOpen(false)}
        />
      )}
    </PageShell>
  );
}
