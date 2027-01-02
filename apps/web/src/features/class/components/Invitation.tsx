"use client";
import { useState } from "react";
import { Button } from "@nyaapet/ui/components";
import type { TeacherClass } from "@tsz/types";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { ClassCode } from "./shared";
export function Invitation({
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
