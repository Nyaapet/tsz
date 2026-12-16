"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, VolumeX } from "lucide-react";
import type {
  CEFRLevel,
  DictionaryEntry,
  EnglishVariant,
  WordlistPos,
  WordlistText
} from "@tsz/types";
import { Button } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import { RichTextReadOnly } from "@tsz/voice-editor/reader";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { useUserStore } from "@/stores/user";
import { api } from "@/lib/request";
import { selectTexts } from "@/features/wordlist/reading";
import {
  baseForms,
  dictionaryDefinition,
  dictionarySpellings,
  POS_ABBR
} from "./reading";
import { Phonetic, TargetAudio, Texts } from "./Content";

export function DictionaryDetail({
  id,
  back = "/dictionary",
  embedded = false
}: {
  id: string;
  back?: string;
  embedded?: boolean;
}) {
  const uiText = useWebText(webDictionary);
  const userId = useUserStore((s) => s.user?.id);
  const result = useQuery({
    queryKey: ["dictionary", userId, "entry", id],
    enabled: !!userId,
    queryFn: ({ signal }) => api.dictionary.get(id, { signal }),
    staleTime: 0
  });
  const profile = useQuery({
    queryKey: ["student-home", userId, "profile"],
    enabled: !!userId,
    queryFn: ({ signal }) => api.auth.me({ signal }),
    refetchOnMount: embedded ? false : "always"
  });
  const Heading = embedded ? "h2" : "h1";
  const variant = profile.data?.learning_settings?.english_variant ?? null;
  const level = profile.data?.learning_settings?.cefr_level ?? "C2";
  const item = result.data;
  const spelling = item && dictionarySpellings(item.content, variant);
  const firstPos = item?.content.pos[0];
  const hasReading = firstPos && baseForms(firstPos, variant).length > 0;
  const missingAudio = (
    <VolumeX
      role="img"
      aria-label={uiText("webDictionary:no_published_audio_for_this_accent")}
      className="size-4 shrink-0 text-danger group-has-[[data-primary-audio]]/entry:hidden group-has-[[data-audio-warning]]/entry:hidden"
    />
  );
  return (
    <div
      className={
        embedded
          ? ""
          : "animate-in mx-auto max-w-3xl px-4 pt-2 pb-12 sm:px-6 sm:pt-6"
      }
    >
      {!embedded && (
        <Button
          asChild
          variant="ghost"
          size="compact"
          className="mb-3 -ml-2 min-h-11 gap-1 text-primary"
        >
          <Link href={back} replace>
            <ChevronLeft aria-hidden className="size-4" />
            {uiText("webDictionary:back_to_search_results")}
          </Link>
        </Button>
      )}
      <article
        className={cn(
          "group/entry min-w-0 bg-surface px-5 py-6 [overflow-wrap:anywhere] sm:p-7 lg:p-9",
          !embedded && "rounded-[20px] border border-border sm:rounded-3xl"
        )}
      >
        {(result.isPending || profile.isPending) && (
          <p role="status" className="text-sm text-foreground-muted">
            {uiText("webDictionary:loading_entry_details")}
          </p>
        )}
        {(result.isError || profile.isError) && (
          <div role="alert">
            <Heading className="text-xl font-semibold">
              {uiText("webDictionary:entry_details_unavailable")}
            </Heading>
            <p className="mt-3 text-sm text-foreground-muted">
              {uiText(
                "webDictionary:the_entry_may_have_been_withdrawn_or_the_network_is_unavailable"
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              onClick={() => {
                void result.refetch();
                if (profile.isError) void profile.refetch();
              }}
            >
              {uiText("webDictionary:retry")}
            </Button>
          </div>
        )}
        {result.isSuccess && profile.isSuccess && item && spelling && (
          <>
            <div className="flex items-center gap-3">
              <Heading
                lang="en"
                className="tsz-words min-w-0 font-bold tracking-tight"
              >
                <span className="text-4xl leading-tight sm:text-[42px]">
                  {spelling.primary}
                </span>
              </Heading>
              {!hasReading && missingAudio}
            </div>
            {spelling.alternate && (
              <p className="mt-2 text-sm text-foreground-muted">
                {uiText("webDictionary:other_spellings_v0", {
                  v0: spelling.alternate
                })}
              </p>
            )}
            {item.content.pos.map((pos) => (
              <PartOfSpeech
                key={pos.pos_id}
                item={item}
                pos={pos}
                variant={variant}
                level={level}
                spelling={spelling.primary}
                missingAudio={pos === firstPos && missingAudio}
              />
            ))}
          </>
        )}
      </article>
    </div>
  );
}

function PartOfSpeech({
  item,
  pos,
  variant,
  level,
  spelling,
  missingAudio
}: {
  item: DictionaryEntry;
  pos: WordlistPos;
  variant: EnglishVariant | null;
  level: CEFRLevel;
  spelling: string;
  missingAudio: React.ReactNode;
}) {
  const uiText = useWebText(webDictionary);
  const audioProps = {
    entryId: item.content.entry_id,
    audio: item.audio,
    variant
  };
  const label = POS_ABBR[pos.pos] ?? pos.label ?? pos.pos;
  const multiple = item.content.pos.length > 1;
  function textAudio(targetId: string, texts: WordlistText[], label: string) {
    return (
      <TargetAudio
        {...audioProps}
        targetId={targetId}
        sourceDialects={selectTexts(texts, variant).map((t) => t.dialect)}
        label={label}
      />
    );
  }
  return (
    <section className={multiple ? "mt-6 border-t border-border pt-5" : "mt-2"}>
      {multiple && (
        <h3 className="mb-2 text-lg font-semibold italic">{label}</h3>
      )}
      {baseForms(pos, variant).map((v, index) => (
        <div
          key={v.id}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground-muted"
        >
          <span>
            {v.dialect === "uk"
              ? uiText("webDictionary:british")
              : v.dialect === "us"
                ? uiText("webDictionary:american")
                : uiText("webDictionary:common")}
          </span>
          {v.spelling !== spelling && (
            <span lang="en" className="tsz-words">
              {v.spelling}
            </span>
          )}
          <TargetAudio
            {...audioProps}
            targetId={v.id}
            sourceDialects={[v.dialect]}
            label={uiText("webDictionary:play_v0_spelling", { v0: v.spelling })}
          />
          {v.pronunciations.map((p) => (
            <div
              key={p.id}
              className="flex min-w-0 flex-wrap items-center gap-x-1 text-lg leading-7 text-foreground empty:hidden"
            >
              <Phonetic pronunciation={p} />
              <TargetAudio
                {...audioProps}
                targetId={p.id}
                sourceDialects={
                  v.dialect === "common"
                    ? [
                        "common",
                        ...(variant === "BrE"
                          ? ["uk" as const]
                          : variant === "AmE"
                            ? ["us" as const]
                            : ["uk" as const, "us" as const])
                      ]
                    : [v.dialect]
                }
                label={uiText("webDictionary:play_v0_pronunciation", {
                  v0: v.spelling
                })}
              />
            </div>
          ))}
          {index === 0 && missingAudio}
        </div>
      ))}
      {pos.senses.map((sense, index) => {
        const definition = dictionaryDefinition(sense.definitions, level);
        const grammar = pos.grammar_structures.find(
          (g) => g.id === definition?.grammar_structure_id
        );
        const examples = item.examples.filter((e) => e.sense_id === sense.id);
        return (
          <div
            key={sense.id}
            className={cn(
              "mt-5",
              (!multiple || index > 0) && "border-t border-border pt-5"
            )}
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-foreground-muted empty:hidden">
              {!multiple && (
                <span className="text-base font-medium text-foreground italic">
                  {label}
                </span>
              )}
              {sense.sub_pos_label && <span>{sense.sub_pos_label}</span>}
              {definition && (
                <span className="rounded-md bg-primary-muted px-1.5 text-xs font-medium leading-5 text-primary">
                  {definition.level}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-2 text-lg leading-8 font-semibold">
              {pos.senses.length > 1 && (
                <span
                  aria-label={uiText("webDictionary:meaning_v0", {
                    v0: index + 1
                  })}
                  className="text-base text-primary"
                >
                  {index + 1}
                </span>
              )}
              {definition ? (
                <div className="flex min-w-0 flex-wrap items-center gap-x-2">
                  <Texts
                    texts={definition.texts}
                    variant={variant}
                    textRole="definition"
                  />
                  {textAudio(
                    definition.id,
                    definition.texts,
                    uiText("webDictionary:play_english_definition")
                  )}
                </div>
              ) : (
                <p className="text-sm font-normal text-foreground-muted">
                  {uiText("webDictionary:no_definitions_yet")}
                </p>
              )}
            </div>
            {grammar && (
              <div className="mt-4">
                <h4 className="mb-1 text-sm font-medium text-foreground-muted">
                  {uiText("webDictionary:grammar_structures")}
                </h4>
                <div className="flex flex-wrap items-center gap-x-2 text-base leading-7">
                  <Texts texts={grammar.variants} variant={variant} />
                  {textAudio(
                    grammar.id,
                    grammar.variants,
                    uiText("webDictionary:play_grammar_structure")
                  )}
                </div>
              </div>
            )}
            {examples.length > 0 && (
              <div className="mt-5">
                <h4 className="mb-2 text-sm font-medium text-foreground-muted">
                  {uiText("webDictionary:sentences")}
                </h4>
                <div className="space-y-4">
                  {examples.map((e) => (
                    <div
                      key={e.id}
                      className="border-l-[3px] border-primary pl-3"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 text-base leading-7 sm:text-[17px]">
                        <Texts
                          texts={e.texts}
                          variant={variant}
                          textRole="example"
                          exampleWord={spelling}
                        />
                        {textAudio(
                          e.id,
                          e.texts,
                          uiText("webDictionary:play_example")
                        )}
                      </div>
                      {e.translation.text.trim() && (
                        <div className="mt-1 text-sm leading-6 text-foreground-muted">
                          <RichTextReadOnly
                            value={e.translation}
                            textRole="example"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
