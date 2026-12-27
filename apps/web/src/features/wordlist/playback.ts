import type { CEFRLevel, EnglishVariant, WordlistItem } from "@tsz/types";
import { selectDefinition, selectTexts } from "./reading";

// 只取设备本地语音。浏览器的默认合成服务可能会将私密内容上传到远端。
export function localVoices(variant: EnglishVariant | null) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  const voices = window.speechSynthesis
    .getVoices()
    .filter((v) => v.localService);
  const find = (pattern: RegExp) =>
    voices.find((v) => pattern.test(v.lang.replaceAll("_", "-")));
  const english =
    find(variant === "AmE" ? /^en-US\b/i : /^en-GB\b/i) ?? find(/^en\b/i);
  const chinese = find(/^zh-(CN|Hans)\b/i) ?? find(/^(zh|cmn)\b/i);
  return english ? { english, chinese } : undefined;
}

export function spokenEntry(
  item: WordlistItem,
  level: CEFRLevel,
  variant: EnglishVariant | null
) {
  const entry = item.entry;
  const base = entry?.pos
    .flatMap((p) => p.forms ?? [])
    .find((f) => f.form_type === "base");
  const dialect = variant === "AmE" ? "us" : "uk";
  const word =
    item.custom_word?.word ??
    base?.variants.find((v) => v.dialect === dialect)?.spelling ??
    entry?.label ??
    "";
  const meanings: { text: string; meaningId?: string }[] = [];
  function add(text: string, meaningId?: string) {
    if (!/\p{Script=Han}/u.test(text)) return;
    meanings.push({ text: text.trim(), meaningId });
  }
  if (item.custom_word) add(item.custom_word.definition);
  for (const pos of entry?.pos ?? []) {
    for (const meaning of pos.meanings) {
      const definition = selectDefinition(
        meaning.definitions,
        level,
        meaning.level
      );
      if (!definition) continue;
      const blocks = selectTexts(definition.texts, variant).map((t) =>
        t.content.text.trim()
      );
      add([...new Set(blocks)].join("，"), meaning.id);
    }
  }
  return { word, meanings, id: item.item_id ?? item.entry_id };
}
