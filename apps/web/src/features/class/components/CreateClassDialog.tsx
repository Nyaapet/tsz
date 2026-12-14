"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import type { Campus } from "@tsz/types";
import { Button, Input, Label } from "@tsz/ui/components";
import { Check, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pager, textButtonClass } from "@/features/shell/Page";
import {
  DialogScrollBody,
  LibraryDialog
} from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { useSearch, useCurrentSession } from "./shared";

const PAGE_SIZE = 6;
export function CreateClassDialog({
  userId,
  onCreated,
  onClose
}: {
  userId: string;
  onCreated: () => void;
  onClose: () => void;
}) {
  const t = useWebText(webClass);
  const router = useRouter();
  const current = useCurrentSession(userId);
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [selected, select] = useState<Campus>();
  const { input, q, change, page, setPage, waiting } = useSearch();
  const campuses = useQuery({
    queryKey: ["teacher-classes", userId, "campuses", q, page],
    queryFn: ({ signal }) =>
      api.teacherClasses.campuses(
        { q, page, page_size: PAGE_SIZE },
        { signal }
      ),
    enabled: !selected && !waiting,
    refetchOnMount: "always"
  });
  const create = useMutation({
    mutationFn: (campusId: string) =>
      api.teacherClasses.create({ name: name.trim(), campus_id: campusId }),
    onSuccess: (item) => {
      void client.invalidateQueries({
        queryKey: ["teacher-classes", userId, "list"]
      });
      if (!current()) return;
      onCreated();
      client.setQueryData(
        ["teacher-classes", userId, "created", item.id],
        Date.now()
      );
      router.push(`/teacher/classes/${item.id}`);
    },
    onError: (err) => {
      if (err instanceof HttpError && err.status === 409) {
        select(undefined);
        void client.invalidateQueries({
          queryKey: ["teacher-classes", userId, "campuses"]
        });
      }
    }
  });
  const busy = create.isPending || create.isSuccess;
  const conflict =
    create.error instanceof HttpError && create.error.status === 409;
  return (
    <LibraryDialog
      title={t("webClass:create")}
      fitKeyboard
      busy={busy}
      onClose={onClose}
    >
      <form
        className="flex min-h-0 flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && name.trim() && selected) create.mutate(selected.id);
        }}
      >
        <DialogScrollBody label={t("webClass:create")}>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="class-name">{t("webClass:name")}</Label>
              <span className="text-xs tabular-nums text-foreground-muted">
                {Array.from(name).length}/50
              </span>
            </div>
            <Input
              id="class-name"
              className="text-base"
              autoComplete="off"
              value={name}
              placeholder={t("webClass:example")}
              disabled={busy}
              onChange={(e) =>
                setName(Array.from(e.target.value).slice(0, 50).join(""))
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="class-campus">{t("webClass:campus")}</Label>
            <div className="relative">
              <Input
                id="class-campus"
                autoComplete="off"
                className="pr-10 text-base"
                maxLength={100}
                value={selected?.name ?? input}
                placeholder={t("webClass:campus_query")}
                disabled={busy}
                onChange={(e) => {
                  select(undefined);
                  change(e.target.value);
                  create.reset();
                }}
              />
              {selected && (
                <Check
                  aria-label={t("webClass:selected")}
                  className="absolute right-4 top-1/2 size-5 -translate-y-1/2 text-success"
                />
              )}
            </div>
            {!selected && (
              <div className="text-sm text-foreground-muted" aria-live="polite">
                {waiting || campuses.isPending ? (
                  t("webClass:loading")
                ) : campuses.isError ? (
                  <p role="alert">
                    {t("webClass:error")}{" "}
                    <button
                      type="button"
                      className={textButtonClass}
                      onClick={() => void campuses.refetch()}
                    >
                      {t("webClass:retry")}
                    </button>
                  </p>
                ) : (
                  <>
                    {campuses.data.items.length ? (
                      <ul className="max-h-48 overflow-y-auto rounded-2xl border border-border/60 p-1">
                        {campuses.data.items.map((campus) => (
                          <li key={campus.id}>
                            <button
                              type="button"
                              className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                              onClick={() => {
                                select(campus);
                                create.reset();
                              }}
                            >
                              <MapPin
                                className="size-4 shrink-0 text-foreground-muted"
                                aria-hidden
                              />
                              <span className="min-w-0 break-words">
                                {campus.name}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>
                        {q
                          ? t("webClass:campus_missing")
                          : t("webClass:campus_empty")}
                      </p>
                    )}
                    <Pager
                      page={page}
                      total={Math.ceil(campuses.data.total / PAGE_SIZE)}
                      onChange={setPage}
                    />
                  </>
                )}
              </div>
            )}
          </div>
          {create.error && (
            <p role="alert" className="text-sm text-danger">
              {conflict ? t("webClass:unavailable") : t("webClass:save_error")}
            </p>
          )}
        </DialogScrollBody>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={onClose}
          >
            {t("webClass:cancel")}
          </Button>
          <Button type="submit" disabled={!name.trim() || !selected || busy}>
            {busy ? t("webClass:creating") : t("webClass:create")}
          </Button>
        </div>
      </form>
    </LibraryDialog>
  );
}
