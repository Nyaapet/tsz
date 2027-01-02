"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { canGoBackToResults, type ReturnPosition } from "./history";
import { ChevronLeft, VolumeX } from "@/icons";
import type {
  CEFRLevel,
  DictionaryEntry,
  EnglishVariant,
  WordlistEntry,
  WordlistText
} from "@tsz/types";
import { HttpError } from "@tsz/api-client";
import { AddMeaning } from "./AddMeaning";
import { Feedback } from "./Feedback";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { RichTextReadOnly } from "@tsz/voice-editor/reader";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { useUserStore } from "@/stores/user";
import { api } from "@/lib/request";
import { isTestSite } from "@/lib/site";
import { selectTexts } from "@/features/wordlist/reading";
import {
  baseForms,
  matchedSpelling,
  formMessage,
  surfaceKey,
  meaningExamples,
  dictionaryDefinition,
  dictionarySpellings,
  POS_ABBR
} from "./reading";
import { AudioControls, Phonetic, selectAudio, Texts } from "./Content";

// 只统计实际展示的读音和正文，未选中的方言、等级或音色不能代替当前口音。
function prepareEntry(
  item: DictionaryEntry,
  level: CEFRLevel,
  variant: EnglishVariant | null,
  query: string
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
    const variations = (pos.forms ?? []).filter((f) => f.form_type !== "base");
    const matching = variations.filter((f) =>
      f.variants.some((v) => surfaceKey(v.spelling) === surfaceKey(query))
    );
    const scope = new Set(matching.flatMap((f) => f.meaning_ids));
    const forms = [
      ...baseForms(pos, variant).map((v) => ({ ...v, type: "base" })),
      ...variations.flatMap((f) => {
        const matched = f.variants.filter(
          (v) => surfaceKey(v.spelling) === surfaceKey(query)
        );
        return selectTexts(matched.length ? matched : f.variants, variant).map(
          (v) => ({ ...v, type: f.form_type })
        );
      })
    ].map((form) => {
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
    const meanings = [...pos.meanings]
      .sort((a, b) => Number(scope.has(b.id)) - Number(scope.has(a.id)))
      .map((meaning) => {
        const chinese = meaning.definitions.filter(
          (d) =>
            d.definition_mode === "zh_definition" &&
            d.texts.some((v) => v.content.text.trim())
        );
        const definition = dictionaryDefinition(
          level === "Pre-A1" && meaning.level !== "Pre-A1"
            ? []
            : chinese.length
              ? chinese
              : meaning.definitions,
          level
        );
        const grammar = pos.grammar_structures.find(
          (g) => g.id === definition?.grammar_structure_id
        );
        const examples = meaningExamples(
          item.examples,
          meaning.id,
          variant,
          matching.length ? query : item.content.label
        );
        return {
          ...meaning,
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
    return { ...pos, forms, meanings, matched: matching.length > 0 };
  });
  parts.sort((a, b) => Number(b.matched) - Number(a.matched));
  return { parts, missingAudio };
}

export function DictionaryDetail({
  id,
  back = "/dictionary",
  query = "",
  legacy = false,
  expectedPublication,
  embedded = false
}: {
  id: string;
  back?: string;
  query?: string;
  legacy?: boolean;
  expectedPublication?: string;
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
  const [manualVariant, setVariant] = useState<EnglishVariant | null>(null);
  const variant =
    manualVariant ?? profile.data?.learning_settings?.english_variant ?? null;
  const level = profile.data?.learning_settings?.cefr_level ?? "A1";
  const item = result.data;
  const spelling = item && dictionarySpellings(item.content, variant);
  const matched = item ? matchedSpelling(item.content, query) : query;
  const entry = item && prepareEntry(item, level, variant, matched);
  const hasVariants =
    item?.content.pos.some((p) =>
      p.forms?.some((f) => f.variants.some((v) => v.dialect !== "common"))
    ) ||
    item?.audio.some((a) => a.accent_group === "us" || a.accent_group === "uk");
  const firstReading = entry?.parts.find((pos) => pos.forms.length);
  const missingAudio = entry?.missingAudio && !isTestSite() && (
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
        {(result.isError || profile.isError) && (
          <div role="alert">
            <Heading className="text-xl font-semibold">
              {uiText("webDictionary:entry_details_unavailable")}
            </Heading>
            <p className="mt-3 text-sm text-foreground-muted">
              {uiText(
                result.error instanceof HttpError && result.error.status === 404
                  ? "webDictionary:lookup_no_entry"
                  : "webDictionary:the_entry_may_have_been_withdrawn_or_the_network_is_unavailable"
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
        {result.isSuccess && profile.isSuccess && item && entry && spelling && (
          <>
            {expectedPublication &&
              expectedPublication !== item.content.publication_id && (
                <p
                  className="mb-4 rounded-xl bg-muted p-3 text-sm"
                  role="status"
                >
                  {uiText("webDictionary:lookup_version")}
                </p>
              )}
            <div className="flex flex-wrap items-center gap-3">
              <Heading
                lang="en"
                className="tsz-words min-w-0 font-bold tracking-tight"
              >
                <span className="text-4xl leading-tight sm:text-[42px]">
                  {spelling.primary}
                </span>
              </Heading>
              {!firstReading && missingAudio}
              {hasVariants && (
                <Button
                  size="compact"
                  variant="outline"
                  className="ml-auto"
                  onClick={() => setVariant(variant === "AmE" ? "BrE" : "AmE")}
                >
                  {uiText("webDictionary:lookup_variant", {
                    variant: uiText(
                      variant === "AmE"
                        ? "webDictionary:british"
                        : "webDictionary:american"
                    )
                  })}
                </Button>
              )}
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
                key={item.content.publication_id + pos.pos_id}
                entry={item.content}
                query={matched}
                legacy={legacy}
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
  legacy,
  entry,
  query,
  pos,
  variant,
  multiple,
  spelling,
  missingAudio
}: {
  legacy: boolean;
  entry: WordlistEntry;
  query: string;
  pos: ReturnType<typeof prepareEntry>["parts"][number];
  variant: EnglishVariant | null;
  multiple: boolean;
  spelling: string;
  missingAudio: React.ReactNode;
}) {
  const uiText = useWebText(webDictionary);
  const entryId = entry.entry_id;
  const label =
    POS_ABBR[pos.pos] ??
    pos.label ??
    (entry.kind === "phrase" ? uiText("webDictionary:lookup_phrase") : pos.pos);
  const key = surfaceKey(query);
  const primary = pos.forms.filter(
    (v) => v.type === "base" || surfaceKey(v.spelling) === key
  );
  const others = pos.forms.filter((v) => !primary.includes(v));
  function formLine(v: (typeof pos.forms)[number], index: number) {
    return (
      <div
        key={v.type + v.id}
        className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground-muted"
      >
        {v.type !== "base" && (
          <span className="rounded-md bg-primary-muted px-2 py-0.5 text-xs font-medium text-primary">
            {uiText(formMessage(v.type))}
          </span>
        )}
        <span>
          {v.dialect === "uk"
            ? uiText("webDictionary:british")
            : v.dialect === "us"
              ? uiText("webDictionary:american")
              : uiText("webDictionary:common")}
        </span>
        {(v.spelling !== spelling || v.type !== "base") && (
          <span lang="en" className="tsz-words">
            {v.spelling}
          </span>
        )}
        <AudioControls
          entryId={entryId}
          selection={v.selection}
          browserText={v.spelling}
          variant={variant}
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
              browserText={v.spelling}
              variant={variant}
              label={uiText("webDictionary:play_v0_pronunciation", {
                v0: v.spelling
              })}
            />
          </div>
        ))}
        {index === 0 && primary.includes(v) && missingAudio}
      </div>
    );
  }
  return (
    <section className={multiple ? "mt-6 border-t border-border pt-5" : "mt-2"}>
      {multiple && (
        <h3 className="mb-2 text-lg font-semibold italic">{label}</h3>
      )}
      {primary.map(formLine)}
      {!!others.length && (
        <details className="mt-2 text-sm text-foreground-muted">
          <summary className="cursor-pointer py-2">
            {uiText("webDictionary:lookup_forms")}
          </summary>
          <div className="space-y-2">{others.map(formLine)}</div>
        </details>
      )}
      {pos.meanings.map((meaning, index) => {
        const { definition, grammar, examples } = meaning;
        const targets = [
          ...pos.forms.flatMap((v) => [
            { label: v.spelling, selection: v.selection },
            ...v.pronunciations.map((p) => ({
              label: v.spelling + " /" + p.dict_phonetic + "/",
              selection: p.selection
            }))
          ]),
          ...[definition, grammar].flatMap((x) =>
            x
              ? [
                  {
                    label:
                      x.id === definition?.id
                        ? uiText("webDictionary:meaning")
                        : uiText("webDictionary:grammar_structures"),
                    selection: x.selection
                  }
                ]
              : []
          ),
          ...examples.map((e) => ({
            label: selectTexts(e.texts, variant)[0]?.content.text ?? spelling,
            selection: e.selection
          }))
        ];
        const recordings = new Map<string, string>();
        for (const { selection, label } of targets) {
          for (const audio of [selection.primary, ...selection.supplemental]) {
            if (audio && !recordings.has(audio.target_id))
              recordings.set(audio.target_id, label);
          }
        }
        return (
          <div
            key={meaning.id}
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
              {meaning.sub_pos_label && <span>{meaning.sub_pos_label}</span>}
              {definition && (
                <span className="rounded-md bg-primary-muted px-1.5 text-xs font-medium leading-5 text-primary">
                  {definition.level}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-2 text-lg leading-8 font-semibold">
              {pos.meanings.length > 1 && (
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
                  {uiText(
                    meaning.definitions.length
                      ? "webDictionary:no_level_definition"
                      : "webDictionary:no_definitions_yet"
                  )}
                </p>
              )}
            </div>
            {meaning.definitions.length > (definition ? 1 : 0) && (
              <details className="mt-1 text-sm">
                <summary className="cursor-pointer py-2 text-foreground-muted">
                  {uiText("webDictionary:lookup_alt")}
                </summary>
                {meaning.definitions
                  .filter((d) => d.id !== definition?.id)
                  .map((d) => (
                    <div key={d.id} className="flex items-start gap-2 py-1">
                      <span className="rounded bg-muted px-1 text-xs">
                        {d.level}
                      </span>
                      <Texts
                        texts={d.texts}
                        variant={variant}
                        textRole="definition"
                      />
                    </div>
                  ))}
              </details>
            )}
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
                          exampleWord={pos.matched ? query : spelling}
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
            <div className="mt-3 flex flex-wrap items-center gap-1">
              <AddMeaning
                entry={entry}
                meaning={meaning}
                selectedId={definition?.id}
              />
              {!legacy && (
                <Feedback
                  target={{
                    entryId,
                    publicationId: entry.publication_id,
                    meaningId: meaning.id,
                    label: [spelling, definition?.texts[0]?.content.text]
                      .filter(Boolean)
                      .join(" · "),
                    examples: examples.map((e) => ({
                      id: e.id,
                      label:
                        selectTexts(e.texts, variant)[0]?.content.text ??
                        spelling
                    })),
                    recordings: Array.from(recordings, ([id, label]) => ({
                      id,
                      label
                    }))
                  }}
                />
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
