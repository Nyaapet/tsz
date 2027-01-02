"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import type { StarterGroup, EnglishVariant } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { useWebText } from "@/i18n/client";
import { webStudentHomeDashboard as messages } from "@/i18n/messages/student-home/dashboard";
import { api } from "@/lib/request";
import { profileKey } from "@/lib/user";
import { useUserStore } from "@/stores/user";
import { localVoices } from "@/features/wordlist/playback";
import { useOpenPracticeRun } from "@/features/practice/useOpenPracticeRun";
import {
  usePlanStart,
  StartWaitCancelled
} from "@/features/task/components/usePlanStart";

export function StarterLesson({ userId }: { userId: string }) {
  const t = useWebText(messages);
  const [review, setReview] = useState(false);
  const course = useQuery({
    queryKey: ["starter-course", userId],
    queryFn: ({ signal }) => api.learningPlans.starterCourse({ signal }),
    retry: false,
    refetchOnMount: "always"
  });
  const profile = useQuery({
    queryKey: profileKey(userId),
    queryFn: ({ signal }) => api.auth.me({ signal }),
    retry: false,
    enabled: !!course.data?.total_count
  });
  const refresh = () => {
    if (profile.isError) void profile.refetch();
    void course.refetch();
  };
  if (
    course.isError ||
    course.isPaused ||
    (!!course.data?.total_count && (profile.isError || profile.isPaused))
  ) {
    if (course.error instanceof HttpError && course.error.status === 404)
      return null;
    return (
      <div
        role="alert"
        className="mx-auto mt-5 flex max-w-5xl flex-wrap items-center gap-2 px-3 sm:px-6"
      >
        {t("webStudentHomeDashboard:lesson_load_error")}
        <Button type="button" variant="outline" onClick={refresh}>
          {t("webStudentHomeDashboard:refresh_intro")}
        </Button>
      </div>
    );
  }
  const data = course.data;
  if (!data || (!data.total_count && !data.unavailable_reason)) return null;
  const next = data.next_group;
  const due = data.review_group;
  const group = (review ? due : next) ?? next ?? due;
  return (
    <section
      aria-label={t("webStudentHomeDashboard:starter")}
      className="mx-auto mt-5 max-w-5xl px-3 sm:px-6"
    >
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-primary">
            {t(
              group?.level === "A1"
                ? "webStudentHomeDashboard:bridge"
                : "webStudentHomeDashboard:starter"
            )}
          </span>
          {!!data.total_count && (
            <span className="text-foreground-muted">
              {t("webStudentHomeDashboard:lesson_count", {
                done: data.completed_count,
                total: data.total_count
              })}
            </span>
          )}
          {due && next && !next.active_run_id && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReview(!review)}
            >
              {t(
                review
                  ? "webStudentHomeDashboard:new_intro"
                  : "webStudentHomeDashboard:due_intro"
              )}
            </Button>
          )}
        </div>
        {group ? (
          <Lesson
            key={group.fingerprint}
            userId={userId}
            group={group}
            refresh={refresh}
            variant={profile.data?.learning_settings?.english_variant ?? null}
          />
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p role="status">
              {t(
                data.unavailable_reason
                  ? "webStudentHomeDashboard:try_intro"
                  : "webStudentHomeDashboard:done_intro"
              )}
            </p>
            <Button type="button" variant="outline" onClick={refresh}>
              {t("webStudentHomeDashboard:refresh_intro")}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

function Lesson({
  userId,
  group,
  refresh,
  variant
}: {
  userId: string;
  group: StarterGroup;
  refresh: () => void;
  variant: EnglishVariant | null;
}) {
  const t = useWebText(messages);
  const client = useQueryClient();
  const [playing, setPlaying] = useState<number | null>(null);
  const [noVoice, setNoVoice] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  const controller = useRef<AbortController | null>(null);
  const current = () => useUserStore.getState().user?.id === userId;
  const { start, waiting } = usePlanStart(userId, current);
  const open = useOpenPracticeRun(() => {
    setBusy(false);
    refresh();
  });
  const stop = useCallback(() => {
    if (speech.current) {
      speech.current = null;
      window.speechSynthesis?.cancel();
    }
    setPlaying(null);
  }, []);
  useEffect(() => {
    window.speechSynthesis?.getVoices();
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
      controller.current?.abort();
    };
  }, [stop]);
  function play(index = 0, all = true) {
    stop();
    const voices = localVoices(variant);
    if (!voices || !variant) {
      setNoVoice(true);
      return;
    }
    setNoVoice(false);
    function say(i: number, chinese: boolean) {
      const word = group.words[i];
      if (!word || !voices) {
        stop();
        return;
      }
      const voice = chinese ? voices.chinese : voices.english;
      if (!voice) {
        stop();
        setNoVoice(true);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(
        chinese ? word.meaning : word.spelling
      );
      speech.current = utterance;
      setPlaying(i);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.85;
      utterance.onend = () => {
        if (speech.current !== utterance) return;
        if (!chinese && voices.chinese) say(i, true);
        else if (all) say(i + 1, false);
        else stop();
      };
      utterance.onerror = () => {
        if (speech.current === utterance) {
          stop();
          setNoVoice(true);
        }
      };
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        stop();
        setNoVoice(true);
      }
    }
    say(index, false);
  }
  async function begin() {
    if (!current() || controller.current) return;
    stop();
    const abort = new AbortController();
    controller.current = abort;
    const { signal } = abort;
    setError(false);
    setBusy(true);
    try {
      const plan = await api.learningPlans.starterPractice(
        { group_id: group.id, fingerprint: group.fingerprint },
        { signal }
      );
      if (signal.aborted || !current()) return;
      const id =
        plan.active_run_id ??
        (
          await start(
            plan.task_id,
            {
              expected_revision: plan.revision,
              idempotency_key: plan.start_key,
              after_run_id: plan.after_run_id
            },
            { signal }
          )
        ).id;
      if (!current() || signal.aborted) return;
      void client.invalidateQueries({
        queryKey: ["starter-course", userId],
        refetchType: "none"
      });
      open(`/student/practice/${id}?from=starter`);
    } catch (e) {
      if (current() && !signal.aborted && !(e instanceof StartWaitCancelled)) {
        setError(true);
        refresh();
      }
    } finally {
      controller.current = null;
      if (!signal.aborted) setBusy(false);
    }
  }
  return (
    <>
      <h2 className="mt-3 text-xl font-semibold">{group.title}</h2>
      <p className="mt-1 text-sm text-foreground-muted">
        {t("webStudentHomeDashboard:read_first")}
      </p>
      <ol className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {group.words.map((word, index) => (
          <li key={word.spelling}>
            <button
              type="button"
              disabled={busy}
              aria-pressed={playing === index}
              onClick={() => play(index, false)}
              className="flex h-full min-h-20 w-full flex-col items-start justify-center gap-1 rounded-xl bg-muted px-3 py-2 text-left hover:bg-primary-muted aria-pressed:bg-primary-muted aria-pressed:ring-2 aria-pressed:ring-primary"
            >
              <span lang="en" className="font-semibold leading-tight">
                {word.spelling}
              </span>
              <span className="text-sm text-foreground-muted">
                {word.meaning}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={busy || !variant}
          onClick={() => (playing === null ? play() : stop())}
        >
          {t(
            playing === null
              ? "webStudentHomeDashboard:listen"
              : "webStudentHomeDashboard:stop_audio"
          )}
        </Button>
        <Button type="button" disabled={busy} onClick={() => void begin()}>
          {t(
            group.active_run_id
              ? "webStudentHomeDashboard:resume_intro"
              : "webStudentHomeDashboard:start_intro"
          )}
        </Button>
        {waiting}
      </div>
      {noVoice && (
        <p role="status" className="mt-2 text-sm">
          {t("webStudentHomeDashboard:no_voice")}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {t("webStudentHomeDashboard:changed_intro")}
        </p>
      )}
    </>
  );
}
