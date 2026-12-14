"use client";
import { Input, Label } from "@tsz/ui/components";
import { useId } from "react";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";

export function campusNameTooLong(name: string) {
  return Array.from(name.trim()).length > 50;
}

export function CampusNameField({
  value,
  tooLong,
  disabled,
  onChange
}: {
  value: string;
  tooLong: boolean;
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
        aria-invalid={tooLong || undefined}
        aria-describedby={tooLong ? `${id}-length-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {tooLong && (
        <p id={`${id}-length-error`} className="text-sm text-danger">
          {t("webClass:campus_length_error")}
        </p>
      )}
    </div>
  );
}
