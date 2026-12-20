// 与服务端 chars().count() 一致，避免截断代理对。
export function limitWordlistSearch(value: string) {
  return Array.from(value).slice(0, 100).join("");
}
