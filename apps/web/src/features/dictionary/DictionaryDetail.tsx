"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { canGoBackToResults, type ReturnPosition } from "./history";
import { ChevronLeft, VolumeX } from "lucide-react";
import type {
  CEFRLevel,
  DictionaryEntry,
  EnglishVariant,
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
import { AudioControls, Phonetic, selectAudio, Texts } from "./Content";

// 只统计实际展示的读音和正文，未选中的方言、等级或音色不能代替当前口音。
function prepareEntry(
  item: DictionaryEntry,
  level: CEFRLevel,
  variant: EnglishVariant | null
) {
  let missingAudio = true;
  function resolve(
    targetId: string,
    sourceDialects: WordlistText["dialect"][]
  ) {
    const selection = selectAudio({
      audio: item.audio,
      targetId,
      variant,
      sourceDialects
    });
    if (selection.primary || selection.unconfirmed) missingAudio = false;
    return selection;
  }
  function textAudio(id: string, texts: WordlistText[]) {
    return resolve(
      id,
      selectTexts(texts, variant).map((t) => t.dialect)
    );
  }
  const parts = item.content.pos.map((pos) => {
    const forms = baseForms(pos, variant).map((form) => {
      const dialects: WordlistText["dialect"][] = [form.dialect];
      if (form.dialect === "common") {
        if (variant !== "AmE") dialects.push("uk");
        if (variant !== "BrE") dialects.push("us");
      }
      return {
        ...form,
        selection: resolve(form.id, [form.dialect]),
        pronunciations: form.pronunciations.map((p) => ({
          ...p,
          selection: resolve(p.id, dialects)
        }))
      };
    });
    const senses = pos.senses.map((sense) => {
      const definition = dictionaryDefinition(sense.definitions, level);
      const grammar = pos.grammar_structures.find(
        (g) => g.id === definition?.grammar_structure_id
      );
      const examples = item.examples.filter((e) => e.sense_id === sense.id);
      return {
        ...sense,
        definition: definition && {
          ...definition,
          selection: textAudio(definition.id, definition.texts)
        },
        grammar: grammar && {
          ...grammar,
          selection: textAudio(grammar.id, grammar.variants)
        },
        examples: examples.map((e) => ({
          ...e,
          selection: textAudio(e.id, e.texts)
        }))
      };
    });
    return { ...pos, forms, senses };
  });
  return { parts, missingAudio };
}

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
  const router = useRouter();
  const client = useQueryClient();
  const userId = useUserStore((s) => s.user?.id);
  useEffect(() => {
    if (embedded || !userId) return;
    // 列表恢复后会消费滚动缓存；浏览器前进或刷新详情时，从该条历史记录补回。
    const key = ["dictionary", userId, "scroll"];
    const saved = window.history.state?.tszDictionaryReturn;
    const position: ReturnPosition | undefined =
      saved?.userId === userId
        ? saved.position
        : client.getQueryData<ReturnPosition>(key);
    if (position?.entryId !== id || !canGoBackToResults(back, id, position))
      return;
    if (saved?.userId === userId) {
      client.setQueryDefaults(key, { gcTime: Infinity });
      client.setQueryData(key, position);
    } else {
      window.history.replaceState(
        { ...window.history.state, tszDictionaryReturn: { userId, position } },
        ""
      );
    }
  }, [back, client, embedded, id, userId]);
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
  const entry = item && prepareEntry(item, level, variant);
  const firstReading = entry?.parts.find((pos) => pos.forms.length);
  const missingAudio = entry?.missingAudio && (
    <VolumeX
      role="img"
      aria-label={uiText("webDictionary:no_published_audio_for_this_accent")}
      className="size-4 shrink-0 text-danger"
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
          <Link
            href={back}
            replace
            onNavigate={(event) => {
              const position = client.getQueryData<ReturnPosition>([
                "dictionary",
                userId,
                "scroll"
              ]);
              if (!canGoBackToResults(back, id, position)) return;
              event.preventDefault();
              router.back();
            }}
          >
            <ChevronLeft aria-hidden className="size-4" />
            {uiText("webDictionary:back_to_search_results")}
          </Link>
        </Button>
      )}
      <article
        className={cn(
          "min-w-0 bg-surface px-5 py-6 [overflow-wrap:anywhere] sm:p-7 lg:p-9",
          !embedded && "rounded-[20px] border border-border sm:rounded-3xl"
        )}
      >
        {(result.isPending || profile.isPending) && (
          <p role="status" className="text-sm text-foreground-muted">
            {uiText("webDictionary:loading_entry_details")}
          </p>
        )}
        {(result.isError || profile.isLoadingError) && (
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
        {result.isSuccess && profile.data && entry && spelling && (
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
              {!firstReading && missingAudio}
            </div>
            {spelling.alternate && (
              <p className="mt-2 text-sm text-foreground-muted">
                {uiText("webDictionary:other_spellings_v0", {
                  v0: spelling.alternate
                })}
              </p>
            )}
            {entry.parts.map((pos) => (
              <PartOfSpeech
                key={pos.pos_id}
                entryId={id}
                multiple={entry.parts.length > 1}
                pos={pos}
                variant={variant}
                spelling={spelling.primary}
                missingAudio={pos === firstReading && missingAudio}
              />
            ))}
          </>
        )}
      </article>
    </div>
  );
}

function PartOfSpeech({
  entryId,
  pos,
  variant,
  multiple,
  spelling,
  missingAudio
}: {
  entryId: string;
  pos: ReturnType<typeof prepareEntry>["parts"][number];
  variant: EnglishVariant | null;
  multiple: boolean;
  spelling: string;
  missingAudio: React.ReactNode;
}) {
  const uiText = useWebText(webDictionary);
  const label = POS_ABBR[pos.pos] ?? pos.label ?? pos.pos;
  return (
    <section className={multiple ? "mt-6 border-t border-border pt-5" : "mt-2"}>
      {multiple && (
        <h3 className="mb-2 text-lg font-semibold italic">{label}</h3>
      )}
      {pos.forms.map((v, index) => (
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
          <AudioControls
            entryId={entryId}
            selection={v.selection}
            label={uiText("webDictionary:play_v0_spelling", { v0: v.spelling })}
          />
          {v.pronunciations.map((p) => (
            <div
              key={p.id}
              className="flex min-w-0 flex-wrap items-center gap-x-1 text-lg leading-7 text-foreground empty:hidden"
            >
              <Phonetic pronunciation={p} />
              <AudioControls
                entryId={entryId}
                selection={p.selection}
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
        const { definition, grammar, examples } = sense;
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
                  <AudioControls
                    entryId={entryId}
                    selection={definition.selection}
                    label={uiText("webDictionary:play_english_definition")}
                  />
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
                  <AudioControls
                    entryId={entryId}
                    selection={grammar.selection}
                    label={uiText("webDictionary:play_grammar_structure")}
                  />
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
                        <AudioControls
                          entryId={entryId}
                          selection={e.selection}
                          label={uiText("webDictionary:play_example")}
                        />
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
