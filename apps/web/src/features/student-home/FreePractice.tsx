"use client";

import { HttpError } from "@tsz/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  FreePractice as Practice,
  FreePracticeQuestion
} from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { partsOfSpeech } from "@/features/practice/parts-of-speech";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { localVoices } from "@/features/wordlist/playback";
import { useWebText } from "@/i18n/client";
import { webStudentHomeDashboard as messages } from "@/i18n/messages/student-home/dashboard";
import {
  ArrowRight,
  BookOpen,
  ListChecks,
  RotateCcw,
  Check,
  ChevronDown,
  Pause,
  Play,
  Volume2,
  X
} from "@/icons";
import { api } from "@/lib/request";
import styles from "./FreePractice.module.css";

type Action = (request: () => Promise<Practice>) => Promise<void>;
export function FreePractice({
  userId,
  initialTasks = false,
  fallback
}: {
  initialTasks?: boolean;
  userId: string;
  fallback: ReactNode;
}) {
  const t = useWebText(messages);
  const client = useQueryClient();
  const key = ["free-practice", userId] as const;
  const [tasks, setTasks] = useState(initialTasks);
  function switchPanel(showTasks: boolean) {
    const url = new URL(window.location.href);
    if (showTasks) url.searchParams.set("panel", "tasks");
    else url.searchParams.delete("panel");
    window.history.replaceState(null, "", url);
    setTasks(showTasks);
  }
  const [error, setError] = useState<"changed" | "failed" | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.freePractice.open(undefined, { signal }),
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: !saving
  });
  const run: Action = async (request) => {
    if (inFlight.current || query.isFetching || !alive.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryState(key)?.dataUpdateCount;
      const data = await request();
      if (!alive.current) return;
      if (client.getQueryState(key)?.dataUpdateCount === before)
        client.setQueryData(key, data);
      else await query.refetch();
    } catch (cause) {
      if (alive.current)
        setError(
          cause instanceof HttpError && cause.status === 409
            ? "changed"
            : "failed"
        );
    } finally {
      inFlight.current = false;
      if (alive.current) setSaving(false);
    }
  };
  if (query.isError || error)
    return (
      <>
        <div
          role="alert"
          className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-3 p-6"
        >
          {error === "changed"
            ? t("webStudentHomeDashboard:practice_changed")
            : t("webStudentHomeDashboard:sync_failed")}
          <Button
            variant="outline"
            disabled={query.isFetching}
            onClick={() => {
              void query.refetch().then(() => {
                if (alive.current) setError(null);
              });
            }}
          >
            {t("webStudentHomeDashboard:reload")}
          </Button>
        </div>
        {fallback}
      </>
    );
  if (!query.data)
    return (
      <div
        aria-busy="true"
        className="mx-auto mt-12 h-64 max-w-3xl animate-pulse rounded-3xl bg-surface"
      />
    );
  const state = query.data;
  if (!state.question)
    return (
      <>
        <section
          className={styles.empty}
          aria-label={t("webStudentHomeDashboard:system_list")}
        >
          <BookOpen className="size-5 shrink-0 text-primary" />
          <div className="flex-1">
            <strong>{t("webStudentHomeDashboard:system_list")}</strong>
            <p className="text-sm text-foreground-muted">
              {t("webStudentHomeDashboard:no_cards", {
                level: state.account_level
              })}
            </p>
          </div>
          <Button
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {t("webStudentHomeDashboard:check_new")}
          </Button>
        </section>
        {fallback}
      </>
    );
  if (tasks)
    return (
      <>
        <div className="mx-auto mt-4 max-w-5xl px-3 sm:px-6">
          <Button variant="outline" onClick={() => switchPanel(false)}>
            {t("webStudentHomeDashboard:back_free")}
          </Button>
        </div>
        {fallback}
      </>
    );
  return (
    <Exercise
      key={state.question.id}
      showTasks={() => switchPanel(true)}
      state={state}
      question={state.question}
      busy={saving || query.isFetching}
      run={run}
    />
  );
}

function obstructed() {
  return (
    document.hidden ||
    !!document.querySelector(
      'dialog[open], [role="dialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper]'
    )
  );
}

function Exercise({
  state,
  question: q,
  showTasks,
  busy,
  run
}: {
  state: Practice;
  question: FreePracticeQuestion;
  showTasks: () => void;
  busy: boolean;
  run: Action;
}) {
  const t = useWebText(messages);
  const follow = useWebText(webFollowAlong);
  const pos = partsOfSpeech.find((value) => value === q.pos);
  const complete = state.practiced === state.total;
  const lower =
    state.level !== state.account_level &&
    !state.lists.some((list) => list.level === state.account_level);
  const [choosing, setChoosing] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(10);
  const [noVoice, setNoVoice] = useState(false);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  const f = state.feedback;
  const correct = q.options.find((o) => o.id === f?.correct_id);
  const answer = (id: string) => {
    if (!busy && !f) void run(() => api.freePractice.answer(q.id, id));
  };
  const next = () => {
    if (!busy && f) void run(() => api.freePractice.next(q.id));
  };
  useEffect(() => {
    window.speechSynthesis?.getVoices();
    return () => {
      if (speech.current) {
        speech.current = null;
        window.speechSynthesis?.cancel();
      }
    };
  }, []);
  function listen() {
    const voice = localVoices(state.profile)?.english;
    const locale = state.profile === "AmE" ? "en-US" : "en-GB";
    if (
      !voice ||
      !voice.lang
        .replaceAll("_", "-")
        .toLowerCase()
        .startsWith(locale.toLowerCase())
    ) {
      setNoVoice(true);
      return;
    }
    if (speech.current) window.speechSynthesis.cancel();
    const sample = new SpeechSynthesisUtterance(q.sentence);
    sample.voice = voice;
    sample.lang = voice.lang;
    speech.current = sample;
    setNoVoice(false);
    sample.onend = () => {
      if (speech.current === sample) speech.current = null;
    };
    sample.onerror = () => {
      if (speech.current === sample) {
        speech.current = null;
        setNoVoice(true);
      }
    };
    try {
      window.speechSynthesis.speak(sample);
    } catch {
      speech.current = null;
      setNoVoice(true);
    }
  }
  useEffect(() => {
    if (!f || busy || paused || choosing) return;
    const timer = window.setInterval(() => {
      if (obstructed() || speech.current) return;
      if (seconds <= 1) next();
      else setSeconds(seconds - 1);
    }, 1000);
    return () => window.clearInterval(timer);
  });
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.defaultPrevented ||
        busy ||
        choosing ||
        obstructed() ||
        (e.target instanceof Element &&
          e.target.closest('input,textarea,select,[contenteditable="true"]'))
      )
        return;
      if (f) {
        if (
          (e.key === "Enter" || e.key === " ") &&
          !(e.target instanceof Element && e.target.closest("button,a"))
        ) {
          e.preventDefault();
          next();
        }
        return;
      }
      const i =
        "1234".indexOf(e.key) >= 0
          ? "1234".indexOf(e.key)
          : "abcd".indexOf(e.key.toLowerCase());
      const option = q.options[i];
      if (option && e.key.length === 1) {
        e.preventDefault();
        answer(option.id);
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  const wordAt =
    Array.from(q.sentence.matchAll(/[\p{L}'’-]+/gu)).find(
      ([token]) => token.toLowerCase() === q.word.toLowerCase()
    )?.index ?? -1;
  return (
    <main className={styles.practice}>
      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.level}
          disabled={busy}
          aria-haspopup="dialog"
          aria-label={
            t("webStudentHomeDashboard:switch_list") + " " + state.level
          }
          onClick={() => setChoosing(true)}
        >
          <BookOpen className="size-5 text-primary" />
          <span>{t("webStudentHomeDashboard:system_list")}</span>
          <b>{state.level}</b>
          <ChevronDown className="size-4" />
        </button>
        <button type="button" className={styles.tasks} onClick={showTasks}>
          <ListChecks className="size-4" />
          {t("webStudentHomeDashboard:tasks_link")}
        </button>
      </div>
      {lower && (
        <p className={styles.lower}>
          {t("webStudentHomeDashboard:lower_list", {
            account: state.account_level,
            current: state.level
          })}
        </p>
      )}
      <div className={styles.meter}>
        <span className="flex items-center gap-1.5">
          {complete && <RotateCcw className="size-3.5" />}
          {complete
            ? t("webStudentHomeDashboard:review_mode")
            : t("webStudentHomeDashboard:free")}
        </span>
        <span className="tabular-nums">
          {t("webStudentHomeDashboard:practiced", {
            done: state.practiced,
            total: state.total
          })}
        </span>
      </div>
      <div
        className="h-1 overflow-hidden rounded-full bg-primary/10"
        role="progressbar"
        aria-label={t("webStudentHomeDashboard:practiced", {
          done: state.practiced,
          total: state.total
        })}
        aria-valuenow={state.practiced}
        aria-valuemax={state.total}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: (state.practiced / state.total) * 100 + "%" }}
        />
      </div>
      <div className={styles.sheet}>
        <section className={styles.prompt} aria-live="polite">
          <h1 className={styles.word} lang="en">
            {q.word}
          </h1>
          <div className={styles.details}>
            <button
              type="button"
              className={styles.listen}
              aria-label={t("webStudentHomeDashboard:listen_sentence")}
              onClick={listen}
            >
              <Volume2 className="size-6" />
            </button>
            {q.ipa && (
              <span lang="en" className="tsz-phonetics">
                /{q.ipa.replace(/^\/|\/$/g, "")}/
              </span>
            )}
            <span className={styles.part}>
              {pos ? follow(`webFollowAlong:${pos}`) : q.pos}
            </span>
          </div>
          <p className={styles.sentence} lang="en">
            {wordAt < 0 ? (
              q.sentence
            ) : (
              <>
                {q.sentence.slice(0, wordAt)}
                <strong>
                  {q.sentence.slice(wordAt, wordAt + q.word.length)}
                </strong>
                {q.sentence.slice(wordAt + q.word.length)}
              </>
            )}
          </p>
        </section>
        {noVoice && (
          <p
            className="mb-2 text-center text-sm text-foreground-muted"
            role="status"
          >
            {t("webStudentHomeDashboard:no_speech")}
          </p>
        )}
        <div className={styles.caption} role="status">
          {f ? (
            <>
              <b className={f.correct ? styles.hit : styles.miss}>
                {f.correct
                  ? t("webStudentHomeDashboard:hit")
                  : t("webStudentHomeDashboard:miss")}
              </b>
              <span>
                {t("webStudentHomeDashboard:solution", {
                  answer: correct?.text ?? ""
                })}
              </span>
            </>
          ) : (
            t("webStudentHomeDashboard:pick_meaning")
          )}
        </div>
        <div className={styles.answers} aria-busy={busy}>
          {q.options.map((o, i) => {
            const hit = f?.correct_id === o.id;
            const wrong = !hit && f?.chosen_id === o.id;
            return (
              <button
                type="button"
                className={styles.option}
                key={o.id}
                data-verdict={hit ? "hit" : wrong ? "miss" : undefined}
                disabled={busy || !!f}
                onClick={() => answer(o.id)}
              >
                <span className={styles.number}>{i + 1}</span>
                <span lang="zh-Hans">{o.text}</span>
                {hit ? (
                  <Check className="size-5" />
                ) : wrong ? (
                  <X className="size-5" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      <div className={styles.after}>
        {f ? (
          <>
            <button
              type="button"
              className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm tabular-nums text-foreground-muted"
              aria-label={
                paused
                  ? t("webStudentHomeDashboard:resume_next")
                  : t("webStudentHomeDashboard:pause_next")
              }
              onClick={() => setPaused(!paused)}
            >
              {paused ? (
                <Play className="size-4" />
              ) : (
                <Pause className="size-4" />
              )}
              {seconds}s
            </button>
            <Button
              className="min-h-11 gap-2 rounded-full px-7"
              disabled={busy}
              onClick={next}
            >
              {t("webStudentHomeDashboard:next_word")}
              <ArrowRight className="size-4" />
            </Button>
          </>
        ) : null}
      </div>
      {choosing && (
        <LibraryDialog
          title={t("webStudentHomeDashboard:system_list")}
          onClose={() => setChoosing(false)}
          sheet
        >
          <div className="grid gap-2 overflow-y-auto px-4 pb-5">
            <p className="px-2 pb-2 text-sm text-foreground-muted">
              {t("webStudentHomeDashboard:practice_anytime")}
            </p>
            {state.lists.map((list) => (
              <button
                type="button"
                key={list.level}
                disabled={busy}
                className="flex items-center gap-4 rounded-2xl bg-background p-4 text-left hover:bg-primary/10 aria-pressed:bg-primary/10 aria-pressed:text-primary"
                aria-pressed={list.level === state.level}
                onClick={() => {
                  setChoosing(false);
                  if (list.level !== state.level)
                    void run(() => api.freePractice.open(list.level));
                }}
              >
                <b className="min-w-14">{list.level}</b>
                <span className="flex flex-1 flex-col gap-1 text-sm tabular-nums">
                  {list.level === state.account_level && (
                    <span className="font-medium">
                      {t("webStudentHomeDashboard:recommended")}
                    </span>
                  )}
                  {t("webStudentHomeDashboard:practiced", {
                    done: list.practiced,
                    total: list.total
                  })}
                </span>
                {list.level === state.level && <Check className="size-5" />}
              </button>
            ))}
          </div>
        </LibraryDialog>
      )}
    </main>
  );
}
