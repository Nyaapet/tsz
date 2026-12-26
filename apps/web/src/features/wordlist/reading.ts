import { cefrRank } from "@tsz/shared";
import type {
  CEFRLevel,
  WordlistDefinition,
  WordlistText,
  EnglishVariant
} from "@tsz/types";
export function selectDefinition(
  definitions: WordlistDefinition[],
  level: CEFRLevel,
  meaningLevel: string = level
) {
  if (level === "Pre-A1" && meaningLevel !== level) return;
  const ceiling = cefrRank(level);
  if (ceiling === undefined) return;
  let best = -1;
  let selected: WordlistDefinition | undefined;
  for (const definition of definitions) {
    const rank = cefrRank(definition.level);
    if (rank === undefined || rank > ceiling || rank < best) continue;
    if (
      rank > best ||
      (definition.definition_mode.startsWith("zh_") &&
        !selected?.definition_mode.startsWith("zh_"))
    ) {
      best = rank;
      selected = definition;
    }
  }
  return selected;
}
export function selectTexts<T extends Pick<WordlistText, "dialect">>(
  texts: T[],
  variant: EnglishVariant | null
) {
  if (!variant) return texts;
  const selected = texts.filter(
    (t) =>
      t.dialect === "common" || t.dialect === (variant === "BrE" ? "uk" : "us")
  );
  return selected.length ? selected : texts;
}
export {
  buttonClass,
  inputClass,
  primaryButtonClass,
  textButtonClass
} from "@/features/shell/Page";

export function phoneticDelimiters(text: string) {
  const value = text.trim();
  return (value.startsWith("/") && value.endsWith("/")) ||
    (value.startsWith("[") && value.endsWith("]"))
    ? (["", ""] as const)
    : (["/", "/"] as const);
}
