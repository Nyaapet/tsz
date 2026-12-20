import { useInfiniteQuery } from "@tanstack/react-query";
import type { WordlistView, WordlistSort } from "@tsz/types";
import { api } from "@/lib/request";
import { wordListKeys } from "./useWordLists";

export class WordlistContentChangedError extends Error {}
export type ClassScope = { role: "teacher" | "student"; classId: string };
export type WordlistSource = {
  classScope?: ClassScope;
  id: string;
  mine: boolean;
  userId?: string;
  revision?: number;
  sort: WordlistSort;
  requestView: WordlistView;
};
export function useWordlistItems(
  { id, mine, userId, revision, sort, requestView, classScope }: WordlistSource,
  q: string,
  enabled: boolean,
  playback = false
) {
  const keys = classScope
    ? ["class-reading", userId, classScope.role, classScope.classId]
    : mine
      ? wordListKeys.mine(userId)
      : wordListKeys.public;
  return useInfiniteQuery({
    queryKey:
      playback && !enabled
        ? ["wordlists", "idle-player"]
        : [...keys, "items", "infinite", id, revision, q, requestView, sort],
    enabled,
    ...(classScope ? { gcTime: 0, retry: false } : {}),
    refetchOnMount: playback ? false : "always",
    ...(playback ? { staleTime: Infinity } : {}),
    initialPageParam: { page: 1, revision: null as number | null },
    queryFn: async ({ signal, pageParam }) => {
      const query = {
        page: pageParam.page,
        q,
        // 三种展示模式的词面都需要完整数据中的英美拼写。
        view: "full",
        ...(sort !== "author" ? { sort } : {})
      } as const;
      const result = classScope
        ? await api.teacherClasses.sourceItems(
            classScope.role,
            classScope.classId,
            id,
            { ...query, page_size: 30 },
            { signal }
          )
        : await (mine ? api.wordList.myItems : api.wordList.items)(id, query, {
            signal
          });
      if (pageParam.revision !== null && result.revision !== pageParam.revision)
        throw new WordlistContentChangedError();
      return result;
    },
    getNextPageParam: (lastPage) =>
      lastPage.pagination.page < lastPage.pagination.total_pages
        ? { page: lastPage.pagination.page + 1, revision: lastPage.revision }
        : undefined,
    placeholderData: (previous, previousQuery) =>
      !classScope &&
      !playback &&
      previousQuery?.queryKey.at(-2) === requestView &&
      previousQuery.queryKey.at(-4) === revision &&
      previousQuery.queryKey.at(-1) === sort
        ? previous
        : undefined
  });
}
