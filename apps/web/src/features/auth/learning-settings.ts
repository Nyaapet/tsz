import type { QueryClient } from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import type {
  EnglishVariant,
  LearningSettingsResponse,
  MeResponse
} from "@tsz/types";
import { authRuntime } from "@/lib/auth";
import { api } from "@/lib/request";
import { profileKey } from "@/lib/user";
import { useUserStore } from "@/stores/user";
import { wordListKeys } from "@/features/wordlist/hooks/useWordLists";

export function currentAccount(userId: string) {
  const generation = authRuntime.tokens.getSessionGeneration();
  return () =>
    useUserStore.getState().user?.id === userId &&
    generation === authRuntime.tokens.getSessionGeneration();
}

export function applyLearningSettings(
  client: QueryClient,
  userId: string,
  result: LearningSettingsResponse
) {
  const key = profileKey(userId);
  void client.cancelQueries({ queryKey: key, exact: true });
  client.setQueryData<MeResponse>(key, (old) =>
    old
      ? {
          ...old,
          learning_settings: result.learning_settings,
          onboarded: result.onboarded
        }
      : undefined
  );
  for (const queryKey of [
    wordListKeys.mine(userId),
    ["starter-course", userId],
    ["free-practice", userId],
    ["learning-plans", userId],
    ["study", userId],
    ["class-student", userId],
    ["class-view", userId],
    ["learning-memory", userId],
    ["follow-along", userId, "availability"]
  ]) {
    void client.invalidateQueries({ queryKey });
  }
}

export async function saveEnglishVariant(
  client: QueryClient,
  userId: string,
  variant: EnglishVariant
) {
  const current = currentAccount(userId);
  if (!current()) throw new Error("session changed");
  let result: LearningSettingsResponse;
  try {
    result = await api.auth.updateEnglishVariant({ english_variant: variant });
  } catch (error) {
    // 网络中断可能发生在提交之后，只回读确认，不重放旧选择。
    if (!current() || (error instanceof HttpError && error.status < 500))
      throw error;
    const me = await api.auth.me().catch(() => null);
    if (
      me?.user.id !== userId ||
      me.learning_settings?.english_variant !== variant
    )
      throw error;
    result = {
      learning_settings: me.learning_settings,
      onboarded: me.onboarded
    };
  }
  if (!current()) throw new Error("session changed");
  applyLearningSettings(client, userId, result);
}
