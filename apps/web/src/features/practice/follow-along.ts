"use client";

import { useEffect, useRef, useState } from "react";
import { HttpError } from "@tsz/api-client";
import { useQuery } from "@tanstack/react-query";
import type { FollowAlongRun } from "@tsz/types";
import { api } from "@/lib/request";

export type FollowAlongTransport = Pick<
  typeof api.followAlong,
  "audio" | "assess" | "cancel"
>;

export function followAlongStartHref(wordlistId: string, owned: boolean) {
  return `/student/follow-along/new?${new URLSearchParams({
    wordlist: wordlistId,
    source: owned ? "owned" : "public"
  })}`;
}

export function followAlongWordlistHref(wordlistId: string, owned: boolean) {
  const root = owned ? "/account/wordlists" : "/wordlists";
  return wordlistId ? `${root}/${encodeURIComponent(wordlistId)}` : root;
}

export function useFollowAlongAvailability(
  wordlistId: string,
  userId: string | undefined,
  enabled: boolean
) {
  return useQuery({
    queryKey: ["follow-along", userId, "availability", wordlistId],
    enabled,
    refetchOnMount: "always",
    retry: false,
    queryFn: ({ signal }) =>
      api.followAlong.availability(wordlistId, { signal })
  });
}

export function followAlongNeedsRefresh(error: unknown) {
  return (
    error instanceof HttpError &&
    (error.code === "learning_run_unavailable" ||
      error.code === "learning_task_conflict")
  );
}

export function useFollowAlongWrite<Operation>(
  write: (operation: Operation, signal: AbortSignal) => Promise<FollowAlongRun>,
  onSaved: (run: FollowAlongRun) => void,
  onRejected?: (error: unknown) => boolean
) {
  const pending = useRef<Operation | null>(null);
  const request = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<
    { state: "idle" | "saving" } | { state: "retry"; error: unknown }
  >({ state: "idle" });

  useEffect(() => () => request.current?.abort(), []);

  async function submit(operation?: Operation) {
    const body = pending.current ?? operation;
    if (body === undefined || request.current) return;
    pending.current = body;
    const controller = new AbortController();
    request.current = controller;
    setStatus({ state: "saving" });
    try {
      const run = await write(body, controller.signal);
      if (controller.signal.aborted) return;
      pending.current = null;
      setStatus({ state: "idle" });
      onSaved(run);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (onRejected?.(error)) {
        pending.current = null;
        setStatus({ state: "idle" });
      } else {
        setStatus({ state: "retry", error });
      }
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return { ...status, submit };
}
