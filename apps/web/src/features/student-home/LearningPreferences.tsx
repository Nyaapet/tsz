"use client";
import { useReloadProtection } from "@tsz/shared/recovery";
import { localText } from "@/i18n/catalog";
import { useWebText } from "@/i18n/client";
import { webStudentHomePreferences as webStudentHome } from "@/i18n/messages/student-home/preferences";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import type { EnglishVariant } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { InterfaceLanguage } from "@/i18n/InterfaceLanguage";
import { ThemeModeControl } from "@/features/theme/ThemeModeControl";
import { randomUuid } from "@tsz/shared";
import {
  applyLearningSettings,
  currentAccount,
  saveEnglishVariant
} from "@/features/auth/learning-settings";
import { profileKey } from "@/lib/user";

interface LearningPreferencesProps {
  userId: string;
  accentOnly?: boolean;
  returnTo?: "/account" | "/student/home";
}

export function LearningPreferences(props: LearningPreferencesProps) {
  return <AccountPreferences key={props.userId} {...props} />;
}

function AccountPreferences({
  userId,
  accentOnly = false,
  returnTo = "/student/home"
}: LearningPreferencesProps) {
  const uiText = useWebText(webStudentHome);
  const client = useQueryClient();
  const [draft, setDraft] = useState<EnglishVariant | null>(null);
  const key = profileKey(userId);
  const profile = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.auth.me({ signal }),
    refetchOnMount: "always",
    refetchOnWindowFocus: "always"
  });
  const scope = { id: `learning-settings/${userId}` };
  const save = useMutation({
    scope,
    mutationFn: (variant: EnglishVariant) =>
      saveEnglishVariant(client, userId, variant),
    onSuccess: () => {
      if (useUserStore.getState().user?.id === userId) setDraft(null);
    }
  });
  const [upgradeKey, setUpgradeKey] = useState<string | null>(null);
  const promote = useMutation({
    scope,
    mutationFn: async (request: string) => {
      const current = currentAccount(userId);
      if (!current()) throw new Error("session changed");
      const result = await api.auth
        .promote({
          target_level: "A1",
          idempotency_key: request
        })
        .catch(async (error: unknown) => {
          if (!current() || (error instanceof HttpError && error.status < 500))
            throw error;
          const me = await api.auth.me().catch(() => null);
          if (
            me?.user.id !== userId ||
            me.learning_settings?.cefr_level !== "A1"
          )
            throw error;
          return {
            onboarded: me.onboarded,
            learning_settings: me.learning_settings
          };
        });
      if (current()) {
        applyLearningSettings(client, userId, result);
        await client.invalidateQueries({ queryKey: key, exact: true });
      }
    },
    onSuccess: () => setUpgradeKey(null),
    onError: () => {
      if (useUserStore.getState().user?.id === userId) void profile.refetch();
    }
  });
  const settings = profile.data?.learning_settings;
  useReloadProtection(
    "learning-preferences",
    save.isPending || promote.isPending
      ? "saving"
      : draft !== null && draft !== settings?.english_variant
        ? "dirty"
        : "clean"
  );
  const variant = draft ?? settings?.english_variant;

  return (
    <div className="space-y-6">
      {!accentOnly && (
        <>
          <ThemeModeControl />
          <InterfaceLanguage />
        </>
      )}
      <div>
        {profile.isPending ? (
          <p role="status">
            {uiText("webStudentHomePreferences:loading_learning_preferences")}
          </p>
        ) : profile.isError ? (
          <div role="alert" className="space-y-3 text-sm">
            <p>
              {uiText(
                "webStudentHomePreferences:could_not_load_learning_preferences_try_again"
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void profile.refetch()}
            >
              {uiText("webStudentHomePreferences:retry")}
            </Button>
          </div>
        ) : !settings ? (
          <Button asChild variant="outline">
            <Link href={`/onboarding?redirect=${encodeURIComponent(returnTo)}`}>
              {uiText("webStudentHomePreferences:complete_learning_settings")}
            </Link>
          </Button>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (
                !save.isPending &&
                variant &&
                variant !== settings.english_variant
              )
                save.mutate(variant);
            }}
          >
            <fieldset
              disabled={save.isPending || promote.isPending}
              className="space-y-2"
            >
              <legend className="ml-4 text-sm font-medium">
                {uiText("webStudentHomePreferences:english_preference")}
              </legend>
              <div className="grid grid-cols-2 gap-1 rounded-full border border-border/60 bg-muted p-1">
                {(
                  [
                    [
                      "BrE",
                      localText(
                        webStudentHome,
                        "webStudentHomePreferences:british_english"
                      )
                    ],
                    [
                      "AmE",
                      localText(
                        webStudentHome,
                        "webStudentHomePreferences:american_english"
                      )
                    ]
                  ] as const
                ).map(([value, label]) => (
                  <label
                    key={value}
                    data-checked={variant === value}
                    className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-full text-[13px] font-medium text-foreground-muted transition-[color,background-color,box-shadow] duration-200 hover:text-foreground sm:min-h-9 data-[checked=true]:bg-surface data-[checked=true]:text-foreground data-[checked=true]:shadow-[0_2px_8px_rgb(0_0_0/0.06)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary"
                  >
                    <input
                      type="radio"
                      name="english-variant"
                      value={value}
                      checked={variant === value}
                      className="sr-only"
                      onChange={() => {
                        setDraft(value);
                        save.reset();
                      }}
                    />
                    {uiText(label)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="pl-4 text-xs text-foreground-muted">
              <p>
                {uiText("webStudentHomePreferences:current_level")}
                <span className="font-medium text-foreground">
                  {settings.cefr_level}
                </span>
              </p>
            </div>
            {save.isError && (
              <p role="alert" className="text-sm text-danger">
                {save.error instanceof HttpError &&
                save.error.code === "learning_settings_required"
                  ? uiText(
                      "webStudentHomePreferences:complete_learning_settings"
                    )
                  : uiText(
                      "webStudentHomePreferences:could_not_save_try_again"
                    )}
              </p>
            )}
            {save.isSuccess && (
              <p role="status" className="text-sm text-success">
                {uiText("webStudentHomePreferences:english_preference_saved")}
              </p>
            )}
            <div className="flex justify-end">
              <Button
                type="submit"
                variant={
                  variant === settings.english_variant ? "outline" : "default"
                }
                size="sm"
                className="min-h-11 sm:min-h-10"
                disabled={
                  save.isPending ||
                  promote.isPending ||
                  variant === settings.english_variant
                }
              >
                {save.isPending
                  ? uiText("webStudentHomePreferences:saving")
                  : uiText(
                      "webStudentHomePreferences:save_learning_preferences"
                    )}
              </Button>
            </div>
          </form>
        )}
      </div>
      {settings?.cefr_level === "Pre-A1" && (
        <div className="space-y-3 border-t border-border pt-4">
          {upgradeKey ? (
            <>
              <p className="text-sm leading-6">
                {uiText("webStudentHomePreferences:upgrade_effect")}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={promote.isPending}
                  onClick={() => {
                    setUpgradeKey(null);
                    promote.reset();
                  }}
                >
                  {uiText("webStudentHomePreferences:cancel_upgrade")}
                </Button>
                <Button
                  type="button"
                  disabled={
                    promote.isPending ||
                    save.isPending ||
                    variant !== settings.english_variant
                  }
                  onClick={() => promote.mutate(upgradeKey)}
                >
                  {uiText("webStudentHomePreferences:confirm_upgrade")}
                </Button>
              </div>
              {promote.isError && (
                <p role="alert" className="text-sm text-danger">
                  {uiText("webStudentHomePreferences:upgrade_failed")}
                </p>
              )}
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending || variant !== settings.english_variant}
              onClick={() => setUpgradeKey(randomUuid())}
            >
              {uiText("webStudentHomePreferences:upgrade")}
            </Button>
          )}
        </div>
      )}
      {promote.isSuccess && settings?.cefr_level === "A1" && (
        <Link href="/student/home" className="block text-primary">
          {uiText("webStudentHomePreferences:upgrade_done")}
        </Link>
      )}
    </div>
  );
}
