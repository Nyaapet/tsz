export type ReturnPosition = {
  entryId: string;
  query: string;
  page: number;
  pageCount: number;
  scroll: number;
  expanded?: boolean;
};

export function canGoBackToResults(
  back: string,
  entryId: string,
  position: ReturnPosition | undefined
) {
  const target = new URL(back, window.location.href);
  const query = target.searchParams.get("q");
  if (!query) return false;
  const page = Number(target.searchParams.get("page") ?? 1);
  const current = window.navigation?.currentEntry;
  if (current) {
    const url = window.navigation.entries()[current.index - 1]?.url;
    if (!url) return false;
    const previous = new URL(url);
    return (
      previous.origin === window.location.origin &&
      previous.pathname === target.pathname &&
      previous.searchParams.get("q") === query &&
      Number(previous.searchParams.get("page") ?? 1) === page
    );
  }
  // 不支持 Navigation API 时，只信任当前标签页从列表进入该词条时保存的位置。
  return (
    position?.entryId === entryId &&
    position.query === query &&
    position.page === page
  );
}

const LIMIT = 10;
const key = (userId: string) => `tsz:dictionary:history:${userId}`;
export function normalizeTerm(term: string) {
  return term.normalize("NFKC").trim().replace(/\s+/g, " ");
}
export function addHistory(history: string[], term: string) {
  const word = normalizeTerm(term);
  // Do not retain pasted sentences, URLs, contact details or unsupported scripts.
  if (
    !word ||
    Array.from(word).length > 100 ||
    word.split(" ").length > 5 ||
    !/^[\p{Script=Latin}\p{M}0-9 '’&.,/-]+$/u.test(word) ||
    !/\p{Script=Latin}/u.test(word) ||
    /\d{5,}|\.\s|[a-z]\.[a-z]{2,}$/i.test(word)
  )
    return history;
  return [
    word,
    ...history.filter((item) => item.toLowerCase() !== word.toLowerCase())
  ].slice(0, LIMIT);
}
export function parseHistory(snapshot: string): string[] {
  try {
    const data: unknown = JSON.parse(snapshot);
    if (!Array.isArray(data)) return [];
    return data
      .filter((v): v is string => typeof v === "string")
      .reverse()
      .reduce((all, value) => addHistory(all, value), [] as string[]);
  } catch {
    return [];
  }
}
export function historySnapshot(userId?: string) {
  try {
    return userId ? (localStorage.getItem(key(userId)) ?? "[]") : "[]";
  } catch {
    return "[]";
  }
}
export function readHistory(userId: string) {
  return parseHistory(historySnapshot(userId));
}
export function subscribeHistory(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("tsz-dictionary-history", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("tsz-dictionary-history", listener);
  };
}
export function writeHistory(userId: string, terms: string[]) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(terms));
    window.dispatchEvent(new Event("tsz-dictionary-history"));
  } catch {
    /* 查词不依赖本地存储可用性。 */
  }
}
