"use client";

import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton, UpdatingList } from "@/features/shell/Loading";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@tsz/ui/components";
import { ClassCard } from "./ClassLayout";
import { Invitation } from "./Invitation";

import { UsersRound, UserPlus, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  PageHeader,
  PageNotice,
  PageShell,
  Pager,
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
  const [inviting, setInviting] = useState<string>();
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
  const invited = data?.items.find((item) => item.id === inviting);
  useEffect(() => {
    if (data && !isPlaceholderData) restore();
  }, [data, restore, isPlaceholderData]);
  return (
    <PageShell size="lg">
      <PageHeader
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
                <ClassCard
                  key={item.id}
                  room={item}
                  subtitle={item.campus_name}
                  href={`/teacher/classes/${item.id}`}
                  remember={remember}
                >
                  {item.pending_count > 0 ? (
                    <Link
                      className="flex min-h-11 w-full items-center justify-between gap-2 font-medium text-primary hover:underline sm:min-h-8"
                      href={`/teacher/classes/${item.id}?applications=1`}
                      onClick={remember}
                    >
                      <span className="flex items-center gap-2">
                        <span className="size-2 shrink-0 rounded-full bg-amber-500" />
                        {t("webClass:pending_count", { n: item.pending_count })}
                      </span>
                      <span aria-hidden>{t("webClass:review")}</span>
                    </Link>
                  ) : item.member_count === 0 ? (
                    <>
                      <span>{t("webClass:no_members")}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-11 px-1 text-primary sm:min-h-8"
                        onClick={() => setInviting(item.id)}
                      >
                        <UserPlus className="size-4" aria-hidden />
                        {t("webClass:invite")}
                      </Button>
                    </>
                  ) : (
                    <ClassCode code={item.code} />
                  )}
                </ClassCard>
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
      {invited && !isError && (
        <Invitation room={invited} close={() => setInviting(undefined)} />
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
