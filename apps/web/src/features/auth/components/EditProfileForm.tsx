"use client";
import { Camera, LoaderCircle, CircleCheck } from "@/icons";
import { ListSkeleton } from "@/features/shell/Loading";
import {
  lookupWebNotice,
  webCommon,
  localText,
  type WebNotice
} from "@/i18n/catalog";

import { displayNameError } from "@/features/auth/shared";

import { useWebText } from "@/i18n/client";
import { useReloadProtection } from "@tsz/shared/recovery";
import { webAuthProfile as webAuth } from "@/i18n/messages/auth/profile";

import { HttpError } from "@tsz/api-client";
import {
  DISPLAY_NAME_MAX,
  displayNameLength,
  normalizeDisplayName
} from "@tsz/shared";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { MeResponse, User } from "@tsz/types";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { currentAccount } from "../learning-settings";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { displayNameOf, profileKey } from "@/lib/user";
import {
  AVATAR_ACCEPT,
  isAvatarStorageUnavailable,
  uploadAvatar
} from "../avatar";
import { translateAuthError } from "../shared";
import { avatarSourceError } from "../avatar-crop";
import { AvatarCropDialog } from "./AvatarCropDialog";
import { cn } from "@nyaapet/ui/lib/cn";
import {
  PageHeader,
  PageNotice,
  PageShell,
  buttonClass,
  primaryButtonClass
} from "@/features/shell/Page";

const INPUT_CLASS =
  "min-h-12 w-full rounded-2xl border border-border bg-surface px-5 text-base text-foreground outline-hidden transition-shadow placeholder:text-foreground-subtle focus:border-primary/50 focus:ring-4 focus:ring-primary/15 aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-50";

// 昵称禁字符提示:前端预检与后端 400 兜底共用同一句(规则见 @tsz/shared 的
// hasDisplayNameForbiddenChars,与后端 validateDisplayName 对齐)。
const NICKNAME_FORBIDDEN_MSG = localText(
  webCommon,
  "webCommon:shared_your_nickname_cannot_contain_or_invisible_characters"
);

const PROFILE_ERRORS: Record<string, WebNotice> = {
  "display name cannot be empty": localText(
    webCommon,
    "webCommon:shared_use_1_50_characters_for_your_nickname"
  ),
  "display name cannot be longer than 50 characters": localText(
    webCommon,
    "webCommon:shared_your_nickname_must_not_exceed_50_characters"
  ),
  "display name contains forbidden characters": NICKNAME_FORBIDDEN_MSG,
  "display name cannot be blank": localText(
    webCommon,
    "webCommon:shared_use_1_50_characters_for_your_nickname"
  ),
  "display name cannot contain < > or invisible characters":
    NICKNAME_FORBIDDEN_MSG,
  "user not found": localText(
    webAuth,
    "webAuthProfile:account_not_found_sign_in_again"
  )
};

// 501 存储未开通的提示,「首次探测到」与「会话内已知」两条路径共用同一份。
const AVATAR_UNAVAILABLE_MSG = localText(
  webAuth,
  "webAuthProfile:avatars_are_not_available_yet"
);

// 头像上传三步流程错误(对接文档 §5;前端预检抛的文案与后端一致,共用此表)。
const AVATAR_CODE_ERRORS: Record<string, WebNotice> = {
  unsupported_avatar_content_type: localText(
    webAuth,
    "webAuthProfile:only_jpg_png_and_webp_images_are_supported"
  ),
  invalid_avatar_size: localText(
    webAuth,
    "webAuthProfile:invalid_image_size_choose_another_image_2"
  ),
  avatar_invalid_image: localText(
    webAuth,
    "webAuthProfile:the_image_is_damaged_or_too_large_choose_another_image"
  ),
  avatar_file_too_large: localText(
    webAuth,
    "webAuthProfile:the_image_must_not_exceed_5_mb"
  ),
  invalid_avatar_key: localText(
    webAuth,
    "webAuthProfile:upload_authorisation_expired_try_again"
  ),
  avatar_upload_not_completed: localText(
    webAuth,
    "webAuthProfile:upload_incomplete_try_again"
  ),
  avatar_upload_rate_limited: localText(
    webAuth,
    "webAuthProfile:too_many_uploads_try_again_later"
  ),
  avatar_storage_not_configured: AVATAR_UNAVAILABLE_MSG,
  avatar_storage_unavailable: localText(
    webAuth,
    "webAuthProfile:avatar_storage_is_unavailable_try_again_later"
  )
};

const AVATAR_ERRORS: Record<string, WebNotice> = {
  "invalid avatar size": AVATAR_CODE_ERRORS.invalid_avatar_size!,
  "unsupported avatar content type": localText(
    webAuth,
    "webAuthProfile:only_jpg_png_and_webp_images_are_supported"
  ),
  "avatar file too large": localText(
    webAuth,
    "webAuthProfile:the_image_must_not_exceed_5_mb"
  ),
  "avatar storage not configured": AVATAR_UNAVAILABLE_MSG,
  "oss upload failed": localText(
    webAuth,
    "webAuthProfile:upload_failed_try_again"
  ),
  "avatar upload not completed": localText(
    webAuth,
    "webAuthProfile:upload_incomplete_try_again"
  ),
  "invalid avatar key": localText(
    webAuth,
    "webAuthProfile:upload_authorisation_expired_try_again"
  ),
  // confirm 500:暂存仍在,重试即可(§5 最后一行)。
  "internal error": localText(
    webAuth,
    "webAuthProfile:could_not_save_try_again"
  ),
  "user not found": localText(
    webAuth,
    "webAuthProfile:account_not_found_sign_in_again"
  )
};

// 昵称上限与后端一致,单一来源在 @tsz/shared。
const NICKNAME_MAX = DISPLAY_NAME_MAX;

export function EditProfileForm() {
  const id = useUserStore((s) => s.user?.id);
  return id ? <ProfileEditor key={id} userId={id} /> : null;
}

function ProfileEditor({ userId }: { userId: string }) {
  const uiText = useWebText(webAuth);
  const router = useRouter();
  const client = useQueryClient();
  const setUser = useUserStore((s) => s.setUser);

  const profile = useQuery({
    queryKey: profileKey(userId),
    queryFn: ({ signal }) => api.auth.me({ signal }),
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    retry: false
  });
  const me = profile.data?.user.id === userId ? profile.data : null;
  // 表单字段。
  const [nameDraft, setDisplayName] = useState<string | null>(null);
  const displayName = nameDraft ?? me?.user.display_name ?? "";
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<WebNotice>("");
  const [success, setSuccess] = useState(false);

  // 头像上传。整个三步流程是一个不可重入的提交动作(uploading 期间按钮禁用)。
  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarButtonRef = useRef<HTMLButtonElement>(null);
  const [avatarSaved, setAvatarSaved] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<WebNotice>("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  // 记录「哪个 URL」加载失败(与 AccountMenu 同模式):换头像后 URL 变化,新图自动重试。
  const [avatarFailedUrl, setAvatarFailedUrl] = useState("");
  useReloadProtection(
    "profile-edit",
    saving || avatarUploading
      ? "saving"
      : avatarFile ||
          (me &&
            normalizeDisplayName(displayName) !==
              normalizeDisplayName(me.user.display_name ?? ""))
        ? "dirty"
        : "clean"
  );

  if (!me && !profile.isPending) {
    return (
      <PageShell size="sm">
        <PageNotice tone="error">
          {uiText(
            "webAuthProfile:could_not_load_your_profile_reload_and_try_again"
          )}
        </PageNotice>
      </PageShell>
    );
  }

  if (!me) {
    return (
      <PageShell size="sm">
        <ListSkeleton>{uiText("webAuthProfile:loading_2")}</ListSkeleton>
      </PageShell>
    );
  }

  const { user } = me;

  // 与 trimmedName 同口径 trim:遗留数据/其他客户端可能存入带首尾空格的
  // 昵称,原样比较会把未编辑的表单误判为「已修改」。
  const nameInitial = normalizeDisplayName(user.display_name ?? "");
  const trimmedName = normalizeDisplayName(displayName);
  const nameChanged = trimmedName !== nameInitial;
  const validationError = nameChanged ? displayNameError(displayName) : null;
  const nameMessage = validationError ?? nameError;

  const avatarInitial = Array.from(
    displayNameOf(user, uiText("webCommon:user"))
  )[0]!.toUpperCase();

  const canSubmit =
    nameChanged &&
    !validationError &&
    !saving &&
    !avatarUploading &&
    !avatarFile;

  function clearMessages() {
    setNameError("");
    setAvatarError("");
    setSuccess(false);
  }

  function commit(u: User, field: "avatar_url" | "display_name") {
    const active = useUserStore.getState().user;
    if (!active || active.id !== userId || u.id !== userId) return;
    const change = { [field]: u[field] };
    setUser({ ...active, ...change });
    void client.cancelQueries({ queryKey: profileKey(userId), exact: true });
    client.setQueryData<MeResponse>(profileKey(userId), (old) =>
      old ? { ...old, user: { ...old.user, ...change } } : undefined
    );
  }

  function handleAvatar() {
    if (avatarUploading || saving || avatarFile) return;
    // 会话内已探测到存储未开通(501)→ 直接提示,不再弹选图、不再请求。
    if (isAvatarStorageUnavailable()) {
      clearMessages();
      setAvatarError(AVATAR_UNAVAILABLE_MSG);
      return;
    }
    // 注意此处不 clearMessages:用户弹出选图框又取消是常见路径,
    // 不应清掉页面上已有的成功/错误提示;真正选了文件才清(下方)。
    fileInputRef.current?.click();
  }

  async function handleAvatarChange(file: File | undefined) {
    if (!file || avatarUploading || saving) return;
    clearMessages();
    setAvatarSaved(false);
    setAvatarUploading(true);
    const current = currentAccount(userId);
    try {
      const saved = await uploadAvatar(file);
      if (current()) {
        commit(saved, "avatar_url");
        setAvatarSaved(true);
      }
    } catch (e: unknown) {
      if (!current()) return;
      if (
        e instanceof TypeError ||
        (e instanceof HttpError && e.status >= 500) ||
        (e instanceof Error && e.name === "RequestTimeoutError")
      ) {
        await profile.refetch();
        if (!current()) return;
        const refreshed = client.getQueryData<MeResponse>(profileKey(userId));
        if (
          refreshed?.user.id === userId &&
          refreshed.user.avatar_url !== user.avatar_url
        ) {
          commit(refreshed.user, "avatar_url");
          setAvatarSaved(true);
          return;
        }
      }
      setAvatarError(
        (e instanceof HttpError && e.code
          ? lookupWebNotice(AVATAR_CODE_ERRORS, e.code)
          : undefined) ??
          translateAuthError(
            e instanceof Error ? e : "",
            AVATAR_ERRORS,
            localText(
              webAuth,
              "webAuthProfile:could_not_upload_your_avatar_try_again_later"
            )
          )
      );
    } finally {
      setAvatarUploading(false);
      window.requestAnimationFrame(() => avatarButtonRef.current?.focus());
    }
  }

  function startAvatarCrop(file: File | undefined) {
    if (!file || avatarUploading || saving || avatarFile) return;
    clearMessages();
    const error = avatarSourceError(file);
    if (error) {
      setAvatarError(error);
      return;
    }
    setAvatarSaved(false);
    setAvatarFile(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // avatarUploading 同样拦截:互斥不能只靠按钮 disabled,
    // 表单还能经 requestSubmit()/回车隐式提交触发,慢网下旧快照会盖掉新头像。
    if (saving || avatarUploading || avatarFile) return;
    clearMessages();

    if (!nameChanged) {
      setNameError(localText(webAuth, "webAuthProfile:no_changes_to_save"));
      return;
    }
    if (validationError) {
      setNameError(validationError);
      return;
    }

    setSaving(true);
    try {
      if (nameChanged) {
        try {
          const current = currentAccount(userId);
          const r = await api.auth.updateProfile(trimmedName);
          if (!current()) return;
          commit(r.user, "display_name");
          setDisplayName(null);
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : "";
          if (e instanceof HttpError && e.code === "invalid_display_name") {
            setNameError(
              lookupWebNotice(PROFILE_ERRORS, msg) ??
                localText(
                  webAuth,
                  "webAuthProfile:use_1_50_characters_and_invisible_characters_are_not_allowed"
                )
            );
          } else {
            setNameError(
              lookupWebNotice(PROFILE_ERRORS, msg) ??
                (e instanceof HttpError && e.status === 404
                  ? localText(webCommon, "webCommon:feature_unavailable")
                  : localText(
                      webAuth,
                      "webAuthProfile:could_not_save_your_nickname_try_again_later"
                    ))
            );
          }
          return;
        }
      }
      setSuccess(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell size="sm">
      <PageHeader
        back={{
          href: "/account",
          label: uiText("webAuthProfile:back_to_account")
        }}
        title={uiText("webAuthProfile:edit_profile")}
      />
      <section
        className="glass flex min-w-0 flex-col rounded-[20px] p-5 sm:rounded-3xl sm:p-7"
        aria-labelledby="basic-profile-title"
      >
        <h2 id="basic-profile-title" className="sr-only">
          {uiText("webAuthProfile:basic_profile")}
        </h2>
        {/* 选图 → 本地裁剪压缩 → OSS 直传三步流程(../avatar)。 */}
        <div className="mb-6 flex flex-col items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept={AVATAR_ACCEPT}
            className="hidden"
            aria-label={uiText("webAuthProfile:choose_an_avatar_image")}
            onChange={(e) => {
              const file = e.target.files?.[0];
              // 立即清空 value:同一张图重选(失败重试)也要触发 change。
              e.target.value = "";
              startAvatarCrop(file);
            }}
          />
          <button
            ref={avatarButtonRef}
            type="button"
            onClick={handleAvatar}
            disabled={avatarUploading || saving || !!avatarFile}
            aria-label={uiText("webAuthProfile:change_avatar")}
            aria-busy={avatarUploading}
            className="group flex flex-col items-center gap-3 rounded-xl text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-wait"
          >
            <span className="relative size-20 sm:size-24">
              <span className="block h-full w-full overflow-hidden rounded-full ring-4 ring-primary/10">
                {user.avatar_url && user.avatar_url !== avatarFailedUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatar_url}
                    alt={uiText("webAuthProfile:avatar")}
                    className="h-full w-full bg-white object-cover"
                    onError={() => setAvatarFailedUrl(user.avatar_url)}
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-primary text-3xl font-bold text-primary-foreground">
                    {avatarInitial}
                  </span>
                )}
                {avatarUploading && (
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
                    <LoaderCircle
                      className="animate-spin text-white"
                      strokeWidth={2.5}
                    />
                  </span>
                )}
              </span>
              <span className="absolute bottom-0.5 right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-surface transition-opacity group-hover:opacity-90">
                <Camera size={14} strokeWidth={2} />
              </span>
            </span>
            {uiText("webAuthProfile:change_avatar")}
          </button>
          {avatarSaved && !avatarError && (
            <p role="status" className="text-sm text-success">
              {uiText("webAuthProfile:avatar_saved")}
            </p>
          )}
          {avatarError && (
            <p className="text-sm text-danger">{uiText(avatarError)}</p>
          )}
        </div>
        <form
          aria-label={uiText("webAuthProfile:change_nickname")}
          className="flex flex-1 flex-col gap-4"
          onSubmit={handleSubmit}
        >
          {/* 昵称 */}
          <div>
            <label
              htmlFor="profile-display-name"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              {uiText("webAuthProfile:display_name")}
            </label>
            <div className="relative">
              <input
                id="profile-display-name"
                type="text"
                placeholder={uiText("webAuthProfile:enter_a_display_name")}
                value={displayName}
                disabled={saving}
                aria-invalid={Boolean(nameMessage)}
                aria-describedby={
                  nameMessage ? "profile-display-name-error" : undefined
                }
                onChange={(e) => {
                  setNameError("");
                  setSuccess(false);
                  setDisplayName(e.target.value);
                }}
                className={cn(INPUT_CLASS, "pr-16")}
              />
              <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-xs text-foreground-subtle">
                {displayNameLength(displayName)}/{NICKNAME_MAX}
              </span>
            </div>
            {nameMessage && (
              <p
                id="profile-display-name-error"
                className="mt-2 px-4 text-sm text-danger"
              >
                {uiText(nameMessage)}
              </p>
            )}
          </div>

          {nameChanged && !nameMessage && !saving && (
            <p role="status" className="text-sm text-foreground-muted">
              {uiText("webAuthProfile:name_unsaved")}
            </p>
          )}
          {success && (
            <p
              role="status"
              className="flex items-center gap-1.5 text-sm font-medium text-success"
            >
              <CircleCheck size={16} strokeWidth={2} />
              {uiText("webAuthProfile:saved")}
            </p>
          )}

          <div className="mt-auto flex gap-3 md:pt-2">
            <button
              type="button"
              onClick={() => router.back()}
              className={cn(buttonClass, "min-h-12 flex-1")}
            >
              {uiText("webAuthProfile:cancel")}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={cn(primaryButtonClass, "flex-1")}
            >
              {saving
                ? uiText("webAuthProfile:saving")
                : uiText("webAuthProfile:save")}
            </button>
          </div>
        </form>
      </section>
      {avatarFile && (
        <AvatarCropDialog
          file={avatarFile}
          onCancel={() => {
            setAvatarFile(null);
            window.requestAnimationFrame(() =>
              avatarButtonRef.current?.focus()
            );
          }}
          onConfirm={(file) => {
            setAvatarFile(null);
            void handleAvatarChange(file);
          }}
        />
      )}
    </PageShell>
  );
}
