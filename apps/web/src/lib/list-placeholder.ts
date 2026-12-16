// 空集合只说明上一次查询没有结果，不能据此判断新筛选条件。
export function keepNonEmptyPage<T extends { items: readonly unknown[] }>(
  previous: T | undefined
): T | undefined {
  return previous?.items.length ? previous : undefined;
}
