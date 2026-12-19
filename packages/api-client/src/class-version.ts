import { HttpError } from "./http";

type Role = "teacher" | "student";
type Version = "v1" | "v2";
export type ClassVersion = (role: Role) => Promise<Version>;

export function classOptions(
  version: Version,
  options?: { signal?: AbortSignal }
) {
  return { ...options, headers: { "x-tsz-class-task-types": version } };
}

// 每个角色独立持有一个发现结果。显式刷新会立即替换旧请求，列表、详情与
// 作答共用最新版本。旧会话和已取消的请求不能把新会话降回旧协议。
type Options = { signal?: AbortSignal };
export function classDiscovery<T>(
  session: () => number,
  discover: (options?: Options) => Promise<T>,
  supportsV2: (result: T) => boolean
) {
  type Entry = {
    generation: number;
    request: Promise<T>;
    signal?: AbortSignal;
  };
  let current: Entry | undefined;

  function checkSession(generation: number) {
    if (session() !== generation)
      throw new DOMException("Session changed", "AbortError");
  }

  function start(options?: Options): Entry {
    const generation = session();
    const request = discover(options)
      .then((value) => {
        checkSession(generation);
        options?.signal?.throwIfAborted();
        return value;
      })
      .catch((error: unknown) => {
        if (
          current?.request === request &&
          !(error instanceof HttpError && error.status === 404)
        )
          current = undefined;
        checkSession(generation);
        throw error;
      });
    current = { generation, request, signal: options?.signal };
    return current;
  }
  async function version(): Promise<Version> {
    const entry = current?.generation === session() ? current : start();
    try {
      const result = await entry.request;
      checkSession(entry.generation);
      if (current && current !== entry) return version();
      return supportsV2(result) ? "v2" : "v1";
    } catch (error) {
      checkSession(entry.generation);
      // 其他页面取消了显式查询时，仍在等待的读取自行发现。
      if (current && current !== entry) return version();
      if (error instanceof HttpError && error.status === 404) return "v1";
      if (entry.signal?.aborted) return version();
      throw error;
    }
  }
  return { version, refresh: (options?: Options) => start(options).request };
}
