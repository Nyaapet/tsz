"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Label } from "@nyaapet/ui/components";
import { useReloadProtection } from "@tsz/shared/recovery";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  DialogScrollBody,
  LibraryDialog
} from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { useCurrentSession } from "./shared";
import { CampusNameField, campusNameTooLong } from "./CampusNameField";
import { ClassNameInput } from "./ClassNameInput";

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
  const [campusName, setCampusName] = useState("");
  const create = useMutation({
    mutationFn: () =>
      api.teacherClasses.create({
        name: name.trim(),
        campus_name: campusName.trim() || null
      }),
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
    }
  });
  const busy = create.isPending || create.isSuccess;
  useReloadProtection(
    "class-create",
    create.isPending
      ? "saving"
      : !create.isSuccess && (name || campusName)
        ? "dirty"
        : "clean"
  );
  const tooLong = campusNameTooLong(campusName);
  const canCreate = !busy && Boolean(name.trim()) && !tooLong;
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
          if (canCreate) create.mutate();
        }}
      >
        <DialogScrollBody label={t("webClass:create")}>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label id="class-name-label" htmlFor="class-name">
                {t("webClass:name")}
              </Label>
              <span className="text-xs tabular-nums text-foreground-muted">
                {Array.from(name).length}/50
              </span>
            </div>
            <ClassNameInput
              id="class-name"
              userId={userId}
              kind="class"
              schoolName={tooLong ? undefined : campusName.trim() || undefined}
              value={name}
              placeholder={t("webClass:example")}
              disabled={busy}
              onValueChange={(value) =>
                setName(Array.from(value).slice(0, 50).join(""))
              }
            />
          </div>
          <CampusNameField
            userId={userId}
            value={campusName}
            tooLong={tooLong}
            disabled={busy}
            onChange={setCampusName}
          />
          {create.error && (
            <p role="alert" className="text-sm text-danger">
              {t("webClass:save_error")}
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
          <Button type="submit" disabled={!canCreate}>
            {busy ? t("webClass:creating") : t("webClass:create")}
          </Button>
        </div>
      </form>
    </LibraryDialog>
  );
}
