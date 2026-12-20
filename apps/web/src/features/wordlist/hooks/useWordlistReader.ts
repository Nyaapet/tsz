import { useQuery } from "@tanstack/react-query";
import type { MyWordlistDetail } from "@tsz/types";
import { useTeacherIdentity } from "@/features/teacher-certification/TeacherIdentityProvider";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { wordListKeys } from "./useWordLists";

import type { ClassScope } from "./useWordlistItems";
export function useWordlistReader(
  id: string,
  mine: boolean,
  userId?: string,
  classScope?: ClassScope
) {
  const keys = classScope
    ? ["class-reading", userId, classScope.role, classScope.classId]
    : mine
      ? wordListKeys.mine(userId)
      : wordListKeys.public;
  const { identity, ready, error, verified } = useTeacherIdentity();
  const hydrated = useUserStore((s) => s.hydrated);
  const canPractice = useUserStore(
    (s) => s.user?.roles.includes("student") === true
  );
  const meta = useQuery<MyWordlistDetail>({
    queryKey: [...keys, "detail", id],
    enabled: !classScope && (!mine || !!userId),
    refetchOnMount: "always",
    queryFn: ({ signal }) =>
      mine
        ? api.wordList.myDetail(id, { signal })
        : api.wordList.get(id, { signal })
  });
  const profile = useQuery({
    queryKey: [...wordListKeys.mine(userId), "reading-settings"],
    enabled: !!userId,
    refetchOnMount: "always",
    queryFn: ({ signal }) => api.auth.me({ signal })
  });
  const canSeeProgress =
    !classScope &&
    hydrated &&
    canPractice &&
    !!userId &&
    meta.isSuccess &&
    profile.isSuccess &&
    !!profile.data.learning_settings &&
    ready &&
    identity === "student";
  return {
    keys,
    meta,
    profile,
    identity: { identity, ready, error, verified },
    hydrated,
    canSeeProgress
  };
}
