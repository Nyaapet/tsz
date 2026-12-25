import { CEFR_LEVELS } from "@tsz/shared";
import type {
  CEFRLevel,
  DictionaryExample,
  EnglishVariant,
  WordlistDefinition,
  WordlistEntry,
  WordlistPos,
  WordlistText
} from "@tsz/types";
import { associationWords } from "@tsz/voice-editor/core";
import { selectTexts } from "@/features/wordlist/reading";

export function baseForms(pos: WordlistPos, variant: EnglishVariant | null) {
  return (pos.forms ?? [])
    .filter((form) => form.form_type === "base")
    .flatMap((form) => selectTexts(form.variants, variant));
}

// 只为无标注的例句增加阅读强调，保留发布内容中已有的富文本标注。
export function emphasizeExample(
  content: WordlistText["content"],
  spelling: string
): WordlistText["content"] {
  if (!spelling || content.version !== 2 || content.annotations.length)
    return content;
  const match = matchedWord(content.text, spelling);
  const length = Array.from(spelling).length;
  if (!match) return content;
  const { start } = match;
  const end = start + length;
  return {
    ...content,
    annotations: [{ type: "emphasis", level: "core", start, end }]
  };
}

function matchedWord(text: string, spelling: string) {
  const words = associationWords(text);
  const points = Array.from(text);
  const length = Array.from(spelling).length;
  const ends = new Set(words.map((word) => word.end));
  const target = spelling.toLowerCase();
  return words.find(
    ({ start }) =>
      ends.has(start + length) &&
      points
        .slice(start, start + length)
        .join("")
        .toLowerCase() === target
  );
}

export function meaningExamples(
  examples: DictionaryExample[],
  meaningId: string,
  variant: EnglishVariant | null,
  word: string
) {
  const items = examples.filter((e) => e.meaning_id === meaningId);
  if (!word || items.length < 2) return items;
  const match = items.findIndex((e) =>
    selectTexts(e.texts, variant).some((t) => matchedWord(t.content.text, word))
  );
  if (match > 0) items.unshift(...items.splice(match, 1));
  return items;
}

const LEVELS: readonly string[] = CEFR_LEVELS;
export function dictionaryDefinition(
  definitions: WordlistDefinition[],
  level: CEFRLevel
) {
  const target = LEVELS.indexOf(level);
  return definitions
    .filter(
      (d) =>
        LEVELS.includes(d.level) && (level !== "Pre-A1" || d.level === "Pre-A1")
    )
    .sort((a, b) => {
      const ai = LEVELS.indexOf(a.level),
        bi = LEVELS.indexOf(b.level);
      return (
        Math.abs(ai - target) - Math.abs(bi - target) ||
        ai - bi ||
        Number(b.definition_mode.startsWith("zh_")) -
          Number(a.definition_mode.startsWith("zh_"))
      );
    })[0];
}
export function dictionarySpellings(
  entry: WordlistEntry,
  variant: EnglishVariant | null
) {
  const bases = entry.pos
    .flatMap((p) => p.forms ?? [])
    .filter((f) => f.form_type === "base")
    .flatMap((f) => f.variants);
  const dialect = variant === "AmE" ? "us" : "uk";
  const main =
    bases.find((b) => b.dialect === dialect) ??
    bases.find((b) => b.dialect === "common") ??
    bases[0];
  const primary = main?.spelling || entry.label;
  return {
    primary,
    alternate: [...new Set(bases.map((b) => b.spelling))]
      .filter((s) => s !== primary)
      .join(" / ")
  };
}
export const POS_ABBR: Record<string, string> = {
  noun: "n.",
  verb: "v.",
  adjective: "adj.",
  adverb: "adv.",
  pronoun: "pron.",
  preposition: "prep.",
  conjunction: "conj.",
  interjection: "int.",
  determiner: "det.",
  numeral: "num."
};

export function surfaceKey(s: string) {
  return s
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[‐‑‒–—−]/g, "-")
    .toLowerCase();
}

export function formMessage(type?: string | null) {
  switch (
    type?.replace(
      /^phrase_(past_ten|past_par|third_pe|gerund|present_|plural)_.+$/,
      "$1"
    )
  ) {
    case "past_ten":
    case "past_tense":
      return "webDictionary:lookup_past";
    case "past_par":
    case "past_participle":
      return "webDictionary:lookup_past_participle";
    case "present_":
    case "present_participle":
      return "webDictionary:lookup_present_participle";
    case "gerund":
    case "verb_gerund":
      return "webDictionary:lookup_gerund";
    case "plural":
      return "webDictionary:lookup_plural";
    case "third_pe":
    case "third_person_singular":
      return "webDictionary:lookup_third";
    case "comparative":
    case "adjective_comparative":
      return "webDictionary:lookup_comparative";
    case "superlative":
    case "adjective_superlative":
      return "webDictionary:lookup_superlative";
    default:
      return "webDictionary:lookup_form";
  }
}

// Mirror the server's punctuation fallback. Keep the raw query for navigation.
export function lookupTerm(query: string) {
  const trimEnd = (value: string) => {
    const word = value
      .trim()
      .replace(/[,!?:;]+$/u, "")
      .trimEnd();
    return /^(?:[A-Za-z]\.){2,}$/u.test(word)
      ? word
      : word.replace(/\.+$/u, "").trimEnd();
  };
  const word = trimEnd(query.normalize("NFKC"));
  for (const pair of ['""', "''", "“”", "‘’", "「」", "『』"]) {
    if (
      word.length >= 2 &&
      word.startsWith(pair[0]!) &&
      word.endsWith(pair[1]!)
    )
      return trimEnd(word.slice(1, -1));
  }
  return word;
}

export function matchedSpelling(entry: WordlistEntry, query: string) {
  const spellings = [
    entry.label,
    ...entry.pos.flatMap(
      (p) => p.forms?.flatMap((f) => f.variants.map((v) => v.spelling)) ?? []
    )
  ];
  const raw = surfaceKey(query);
  const clean = surfaceKey(lookupTerm(query));
  return (
    spellings.find((v) => surfaceKey(v) === raw) ??
    spellings.find((v) => surfaceKey(v) === clean) ??
    query
  );
}
