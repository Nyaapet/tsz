import { afterEach, describe, expect, it, vi } from "vitest";
import { createHttpClient } from "./http";
import { createLearningTaskEndpoints } from "./learning-tasks";

afterEach(() => vi.unstubAllGlobals());

describe("authenticated binary requests", () => {
  it("sends learning capabilities and credentials only for a scoped playback path", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(new Uint8Array([1])));
    vi.stubGlobal("fetch", fetch);
    const client = createLearningTaskEndpoints(
      createHttpClient({ baseUrl: "/api/v1", getToken: () => "student" })
    );
    const signal = new AbortController().signal;
    const url =
      "/me/learning-runs/00000000-0000-4000-8000-000000000001/questions/00000000-0000-4000-8000-000000000002/practice-audio/follow";
    expect(() =>
      client.practiceAudio("https://example.org" + url, signal)
    ).toThrow();
    await client.practiceAudio(url, signal);
    expect(fetch).toHaveBeenCalledTimes(1);
    const headers = fetch.mock.calls[0]![1].headers;
    expect(headers.get("Authorization")).toBe("Bearer student");
    expect(headers.get("X-TSZ-Learning-Capabilities")).toContain(
      "mixed-follow-along-v1"
    );
  });
  it("reads private bytes after refreshing an expired token", async () => {
    let token = "old";
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: "invalid_token" }), { status: 401 })
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array([1, 2, 3]), {
          headers: { "Content-Type": "image/png" }
        })
      );
    vi.stubGlobal("fetch", fetch);
    const http = createHttpClient({
      baseUrl: "/api",
      getToken: () => token,
      onRefresh: async () => (token = "new")
    });
    expect(typeof http.getBlob).toBe("function");
    const blob = await http.getBlob("/private-file");
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([1, 2, 3]);
    expect(blob.type).toBe("image/png");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[1]![1].headers.get("Authorization")).toBe(
      "Bearer new"
    );
  });

  it("uploads a blob without JSON encoding and returns metadata", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ id: "file-1" }), { status: 201 })
      );
    vi.stubGlobal("fetch", fetch);
    const file = new Blob([new Uint8Array([1, 2])], { type: "image/png" });
    const http = createHttpClient({ baseUrl: "/api", getToken: () => "token" });
    expect(typeof http.upload).toBe("function");
    await expect(http.upload("/files", file)).resolves.toEqual({
      id: "file-1"
    });
    expect(fetch.mock.calls[0]![1].body).toBe(file);
    expect(fetch.mock.calls[0]![1].headers.get("Content-Type")).toBe(
      "image/png"
    );
  });

  it("sends audio bytes verbatim for an authenticated replayable upload", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response('{"outcome":"confirmed"}'));
    vi.stubGlobal("fetch", fetch);
    const audio = new Blob([new Uint8Array([1, 2, 3])], { type: "audio/wav" });
    const http = createHttpClient({ baseUrl: "/api", getToken: () => "token" });
    await expect(
      http.putBlob("/attempts/attempt-1", audio, {
        headers: { "X-TSZ-Learning-Capabilities": "mixed-follow-along-v1" }
      })
    ).resolves.toEqual({ outcome: "confirmed" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("/api/attempts/attempt-1");
    expect(init.method).toBe("PUT");
    expect(init.body).toBe(audio);
    expect(init.headers.get("Content-Type")).toBe("audio/wav");
    expect(init.headers.get("X-TSZ-Learning-Capabilities")).toBe(
      "mixed-follow-along-v1"
    );
    expect(init.headers.get("Authorization")).toBe("Bearer token");
  });

  it("does not return private bytes after the account changes", async () => {
    let generation = 1;
    let resolve!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((done) => {
            resolve = done;
          })
      )
    );
    const http = createHttpClient({
      baseUrl: "/api",
      getToken: () => "token",
      getSessionGeneration: () => generation
    });
    expect(typeof http.getBlob).toBe("function");
    const pending = http.getBlob("/private-file");
    await Promise.resolve();
    generation += 1;
    resolve(new Response(new Uint8Array([1])));
    await expect(pending).rejects.toThrow("session changed");
  });
});
