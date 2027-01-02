"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";

import { RichTextReadOnly } from "@tsz/voice-editor/reader";
import type { TextRole } from "@tsz/voice-editor/types";
import { AudioButton as SignedAudioButton } from "@/features/audio/AudioButton";
import type {
  DictionaryAudio,
  EnglishVariant,
  WordlistPronunciation,
  WordlistText
} from "@tsz/types";
import { api } from "@/lib/request";
import { phoneticDelimiters, selectTexts } from "@/features/wordlist/reading";
import { speechAccentGroup, speechRegionLabel } from "@tsz/shared";
import { emphasizeExample } from "./reading";
import { localVoices } from "@/features/wordlist/playback";
import {
  Button,
  Popover,
  PopoverAnchor,
  PopoverContent
} from "@nyaapet/ui/components";
import { Volume2 } from "@/icons";
import { isTestSite } from "@/lib/site";

export function Phonetic({
  pronunciation
}: {
  pronunciation: WordlistPronunciation;
}) {
  const { dict_phonetic: text, dict_phonetic_rich: rich } = pronunciation;
  if (!text) return null;
  const [left, right] = phoneticDelimiters(text);
  return (
    <span className="tsz-phonetics [overflow-wrap:anywhere]">
      {left}
      {rich ? <RichTextReadOnly value={rich} /> : text}
      {right}
    </span>
  );
}

export function Texts({
  texts,
  variant,
  textRole = "body",
  exampleWord
}: {
  texts: WordlistText[];
  variant: EnglishVariant | null;
  textRole?: TextRole;
  exampleWord?: string;
}) {
  return (
    <div className="space-y-1 break-words">
      {selectTexts(texts, variant).map((t, i) => (
        <RichTextReadOnly
          key={`${t.dialect}:${i}`}
          value={
            exampleWord ? emphasizeExample(t.content, exampleWord) : t.content
          }
          textRole={textRole}
        />
      ))}
    </div>
  );
}
export function AudioButton({
  entryId,
  audio,
  label
}: {
  entryId: string;
  audio: DictionaryAudio;
  label: string;
}) {
  return (
    <SignedAudioButton
      label={label}
      resourceKey={`dictionary:${entryId}:${audio.asset_id}`}
      sign={(signal) =>
        api.dictionary.audio(entryId, audio.asset_id, { signal })
      }
    />
  );
}

function BrowserSpeechButton({
  text,
  variant
}: {
  text: string;
  variant: EnglishVariant | null;
}) {
  const uiText = useWebText(webDictionary);
  const [speaking, setSpeaking] = useState(false);
  const [open, setOpen] = useState(false);
  const hintId = useId();
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceListener = useRef<(() => void) | null>(null);

  function cancelClose() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }

  function scheduleClose() {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  }

  function clearVoiceListener() {
    if (voiceTimer.current) clearTimeout(voiceTimer.current);
    voiceTimer.current = null;
    if (voiceListener.current && window.speechSynthesis) {
      window.speechSynthesis.removeEventListener(
        "voiceschanged",
        voiceListener.current
      );
    }
    voiceListener.current = null;
  }

  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      clearVoiceListener();
      if (utterance.current) {
        utterance.current.onend = null;
        utterance.current.onerror = null;
      }
    };
  }, []);

  function speak() {
    const engine = window.speechSynthesis;
    if (!engine || !window.SpeechSynthesisUtterance) return;
    clearVoiceListener();
    engine.cancel();
    setSpeaking(false);
    const start = () => {
      const voices = localVoices(variant);
      if (!voices?.english) return false;
      const next = new SpeechSynthesisUtterance(text);
      next.voice = voices.english;
      next.lang = voices.english.lang;
      next.onend = () => setSpeaking(false);
      next.onerror = () => setSpeaking(false);
      utterance.current = next;
      setSpeaking(true);
      engine.speak(next);
      return true;
    };
    if (start()) return;
    const retry = () => {
      if (start()) clearVoiceListener();
    };
    voiceListener.current = retry;
    engine.addEventListener("voiceschanged", retry);
    engine.getVoices();
    voiceTimer.current = setTimeout(clearVoiceListener, 1500);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <span
        className="inline-flex"
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
      >
        <PopoverAnchor asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={uiText("webDictionary:play_v0_with_browser_voice", {
              v0: text
            })}
            aria-describedby={open ? hintId : undefined}
            aria-pressed={speaking}
            onClick={speak}
            onMouseEnter={() => {
              cancelClose();
              setOpen(true);
            }}
            onFocus={() => {
              cancelClose();
              setOpen(true);
            }}
            onBlur={scheduleClose}
            className="text-primary"
          >
            <Volume2 aria-hidden="true" className="size-4" />
          </Button>
        </PopoverAnchor>
      </span>
      <PopoverContent
        side="top"
        align="center"
        id={hintId}
        aria-label={uiText("webDictionary:browser_voice_hint")}
        className="w-auto px-3 py-2 text-sm"
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
      >
        {uiText("webDictionary:browser_voice_hint")}
      </PopoverContent>
    </Popover>
  );
}
export function preferredAudio(
  audio: DictionaryAudio[],
  targetId: string,
  variant: EnglishVariant | null
) {
  const candidates = audio.filter((a) => a.target_id === targetId);
  const group = variant === "AmE" ? "us" : "uk";
  return candidates.find(
    (a) => (a.accent_group ?? speechAccentGroup(a.locale)) === group
  );
}

type AudioTarget = {
  audio: DictionaryAudio[];
  targetId: string;
  variant: EnglishVariant | null;
  sourceDialects?: WordlistText["dialect"][];
};

export function selectAudio({
  audio,
  targetId,
  variant,
  sourceDialects
}: AudioTarget) {
  const matching = audio.filter((item) =>
    !item.source_dialect
      ? !sourceDialects || sourceDialects.includes("common")
      : !sourceDialects || sourceDialects.includes(item.source_dialect)
  );
  const primary = preferredAudio(matching, targetId, variant);
  const supplemental = matching.filter(
    (item) =>
      item.target_id === targetId &&
      ((item.accent_group ?? speechAccentGroup(item.locale)) === "other" ||
        ((item.accent_group ?? speechAccentGroup(item.locale)) ===
          (variant === "AmE" ? "us" : "uk") &&
          item.asset_id !== primary?.asset_id))
  );
  const unconfirmed =
    !primary &&
    !supplemental.length &&
    sourceDialects &&
    !sourceDialects.includes("common") &&
    audio.some((item) => item.target_id === targetId && !item.source_dialect);
  return { primary, supplemental, unconfirmed };
}

export function TargetAudio({
  entryId,
  label,
  ...target
}: AudioTarget & { entryId: string; label: string }) {
  return (
    <AudioControls
      entryId={entryId}
      label={label}
      selection={selectAudio(target)}
    />
  );
}

export function AudioControls({
  entryId,
  label,
  selection,
  browserText,
  variant = null
}: {
  entryId: string;
  label: string;
  selection: ReturnType<typeof selectAudio>;
  browserText?: string;
  variant?: EnglishVariant | null;
}) {
  const uiText = useWebText(webDictionary);
  const locale = useWebLocale();
  const { primary, supplemental, unconfirmed } = selection;
  if (unconfirmed)
    return (
      <span className="text-xs text-foreground-muted">
        {uiText(
          "webDictionary:audio_provenance_for_this_content_is_unconfirmed_playback_is_unavailable"
        )}
      </span>
    );
  if (!primary && !supplemental.length)
    return browserText && isTestSite() ? (
      <BrowserSpeechButton text={browserText} variant={variant} />
    ) : null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {primary && (
        <AudioButton
          entryId={entryId}
          audio={primary}
          label={`${label}（${speechRegionLabel(primary.locale, locale)}）`}
        />
      )}
      {supplemental.length > 0 && (
        <details className="text-sm text-foreground-muted">
          <summary className="min-h-11 cursor-pointer content-center rounded-lg px-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
            {uiText("webDictionary:other_voice")}
          </summary>
          <div className="flex flex-wrap items-center gap-2 py-1">
            {supplemental.map((item) => (
              <div key={item.asset_id} className="flex items-center gap-1">
                <span>{speechRegionLabel(item.locale, locale)}</span>
                <AudioButton
                  entryId={entryId}
                  audio={item}
                  label={uiText("webDictionary:v0_v1_additional_voice_v2", {
                    v0: label,
                    v1: speechRegionLabel(item.locale, locale),
                    v2: supplemental.indexOf(item) + 1
                  })}
                />
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
