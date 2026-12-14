import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from "react";
import type { AudioButtonHandle } from "@/features/audio/AudioButton";
import type { CEFRLevel, EnglishVariant } from "@tsz/types";
import { localVoices, spokenEntry } from "../playback";
import {
  useWordlistItems,
  WordlistContentChangedError,
  type WordlistSource
} from "./useWordlistItems";

type Session = {
  source: WordlistSource;
  voices: NonNullable<ReturnType<typeof localVoices>>;
  index: number;
  part: number;
  paused: boolean;
  failure?: boolean;
};
type Preferences = {
  level: CEFRLevel;
  variant: EnglishVariant | null;
  allowed: boolean;
  expiresAt?: string;
};

export function useWordlistPlayback(
  source: WordlistSource,
  { level, variant, allowed, expiresAt }: Preferences
) {
  const [session, setSession] = useState<Session | null>(null);
  const [missingVoice, setMissingVoice] = useState(false);
  const [follow, setFollow] = useState(false);
  const single = useRef<AudioButtonHandle | null>(null);
  function stopSingle() {
    single.current?.stop();
    single.current = null;
  }
  const rowRef = useRef<HTMLTableSectionElement>(null);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!expiresAt) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      const remaining = Date.parse(expiresAt) - Date.now();
      if (remaining > 0)
        timer = setTimeout(check, Math.min(remaining, 2147483647));
      else setExpired(true);
    };
    check();
    return () => clearTimeout(timer);
  }, [expiresAt]);
  const enabled = allowed && !expired;
  const close = useCallback(() => {
    setSession(null);
    setMissingVoice(false);
  }, []);
  const pause = useCallback(
    () => setSession((s) => (s && !s.paused ? { ...s, paused: true } : s)),
    []
  );
  if (session && (!enabled || session.source.revision !== source.revision)) {
    setSession(null);
  }
  useEffect(() => {
    // 部分浏览器首次读取会异步初始化语音列表。
    window.speechSynthesis?.getVoices();
    window.addEventListener("pagehide", pause);
    return () => window.removeEventListener("pagehide", pause);
  }, [pause]);

  // 与阅读表复用缓存。搜索和后来切换的排序不能改变正在播放的队列。
  const queue = useWordlistItems(
    session?.source ?? source,
    "",
    !!session && enabled,
    true
  );
  const entries = useMemo(
    () =>
      queue.data?.pages.flatMap((page) =>
        page.items.filter((i) => i.entry || i.custom_word)
      ) ?? [],
    [queue.data]
  );
  const index = session?.index ?? 0;
  const part = session?.part ?? 0;
  const item = entries[index];
  const current = useMemo(
    () => (item ? spokenEntry(item, level, variant) : undefined),
    [item, level, variant]
  );
  const meaning = current?.meanings[part - 1];
  const changed =
    queue.error instanceof WordlistContentChangedError ||
    (!!queue.data && queue.data.pages[0]?.revision !== source.revision);
  const failed = queue.isError || session?.failure;
  const done =
    !!session && !!queue.data && !item && !queue.hasNextPage && !failed;
  const paused = !!session?.paused;
  const waiting = !!session && !done && !item;
  const { hasNextPage, isFetching, fetchNextPage } = queue;
  useEffect(() => {
    if (waiting && !paused && hasNextPage && !isFetching && !failed && !changed)
      void fetchNextPage({ cancelRefetch: false });
  }, [
    waiting,
    paused,
    hasNextPage,
    isFetching,
    fetchNextPage,
    failed,
    changed
  ]);

  const step = useCallback((delta: number) => {
    setSession((s) =>
      s
        ? { ...s, part: 0, index: Math.max(0, s.index + delta), failure: false }
        : null
    );
  }, []);
  useLayoutEffect(() => {
    if (!session || paused || !enabled || changed || failed || !current) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const engine = window.speechSynthesis;
    const voice = meaning ? session.voices.chinese : session.voices.english;
    const phrase = new SpeechSynthesisUtterance(meaning?.text ?? current.word);
    phrase.voice = voice ?? null;
    phrase.lang = voice?.lang ?? "";
    const interrupt = () => {
      if (!stopped)
        setSession((s) =>
          s === session ? { ...s, paused: true, failure: true } : s
        );
    };
    phrase.onerror = interrupt;
    phrase.onend = () => {
      if (stopped) return;
      clearTimeout(timer);
      const nextMeaning =
        session.voices.chinese && part < current.meanings.length;
      timer = setTimeout(
        () => {
          if (!stopped)
            setSession((s) =>
              s !== session
                ? s
                : nextMeaning
                  ? { ...s, part: s.part + 1 }
                  : { ...s, index: s.index + 1, part: 0 }
            );
        },
        !part ? 800 : nextMeaning ? 450 : 1000
      );
    };
    try {
      if (!voice) interrupt();
      else {
        timer = setTimeout(
          interrupt,
          Math.max(20000, phrase.text.length * 650)
        );
        engine.speak(phrase);
      }
    } catch {
      interrupt();
    }
    return () => {
      stopped = true;
      clearTimeout(timer);
      phrase.onend = null;
      phrase.onerror = null;
      engine.cancel();
    };
  }, [session, paused, enabled, changed, failed, current, meaning, part]);

  const active = !!session;
  useEffect(() => {
    if (!active || !follow) return;
    const stopFollowing = () => setFollow(false);
    window.addEventListener("wheel", stopFollowing, { passive: true });
    window.addEventListener("touchmove", stopFollowing, { passive: true });
    return () => {
      window.removeEventListener("wheel", stopFollowing);
      window.removeEventListener("touchmove", stopFollowing);
    };
  }, [active, follow]);
  function toggle() {
    if (!enabled) return;
    stopSingle();
    if (failed && queue.isError) {
      if (queue.isFetchNextPageError) void fetchNextPage();
      else void queue.refetch();
      return;
    }
    if (!session || done) {
      const voices = localVoices(variant);
      setMissingVoice(!voices);
      if (!voices) return;
      setSession({ source, voices, index: 0, part: 0, paused: false });
      setFollow(true);
    } else setSession({ ...session, paused: !session.paused, failure: false });
  }
  return {
    session,
    enabled,
    missingVoice,
    paused,
    done,
    failed,
    changed,
    waiting,
    rowRef,
    follow,
    setFollow,
    current,
    meaning,
    close,
    toggle,
    pause,
    step,
    playSingle(handle: AudioButtonHandle) {
      pause();
      stopSingle();
      single.current = handle;
    },
    last: !queue.hasNextPage && index + 1 >= entries.length,
    empty: done && !entries.length
  };
}
