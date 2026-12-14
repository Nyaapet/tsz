"use client";
import { Input, Label } from "@tsz/ui/components";
import { useId } from "react";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";

export function CampusNameField({
  value,
  disabled,
  onChange
}: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const t = useWebText(webClass);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t("webClass:campus_optional")}</Label>
      <Input
        id={id}
        className="text-base"
        autoComplete="off"
        value={value}
        disabled={disabled}
        onChange={(event) =>
          onChange(Array.from(event.target.value).slice(0, 50).join(""))
        }
      />
    </div>
  );
}
