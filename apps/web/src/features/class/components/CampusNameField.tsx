"use client";
import { Label } from "@nyaapet/ui/components";
import { useId } from "react";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { ClassNameInput } from "./ClassNameInput";

export function campusNameTooLong(name: string) {
  return Array.from(name.trim()).length > 50;
}

export function CampusNameField({
  userId,
  value,
  tooLong,
  disabled,
  onChange
}: {
  userId: string;
  value: string;
  tooLong: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const t = useWebText(webClass);
  return (
    <div className="space-y-2">
      <Label id={`${id}-label`} htmlFor={id}>
        {t("webClass:campus_optional")}
      </Label>
      <ClassNameInput
        id={id}
        userId={userId}
        kind="school"
        value={value}
        disabled={disabled}
        aria-invalid={tooLong || undefined}
        aria-describedby={tooLong ? `${id}-length-error` : undefined}
        onValueChange={onChange}
      />
      {tooLong && (
        <p id={`${id}-length-error`} className="text-sm text-danger">
          {t("webClass:campus_length_error")}
        </p>
      )}
    </div>
  );
}
