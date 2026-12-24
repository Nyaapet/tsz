import type {
  WordlistContentItem,
  WordlistEditSnapshot,
  WordlistEntry,
  WordlistMeaning
} from "@tsz/types";

export function selectableDefinitions(meaning: WordlistMeaning) {
  return meaning.definitions.filter(
    (d) =>
      d.definition_mode === "zh_definition" && d.texts[0]?.content.text.trim()
  );
}
export function meaningItem(
  entry: WordlistEntry,
  definitionIds: string[]
): WordlistContentItem {
  return {
    entry_id: entry.entry_id,
    item_id: entry.entry_id,
    author_note: "",
    meaning_selection: {
      publication_id: entry.publication_id,
      definition_ids: definitionIds
    }
  };
}
export function savedMeaning(
  snapshot: WordlistEditSnapshot,
  entry: WordlistEntry,
  id: string
) {
  const choice = snapshot.items?.find(
    (item) => item.entry_id === entry.entry_id
  )?.meaning_selection;
  return (
    choice?.publication_id === entry.publication_id &&
    choice.definition_ids.includes(id)
  );
}
export type MeaningPlan =
  | { kind: "invalid" | "stale" | "full" | "duplicate" }
  | {
      kind: "append" | "confirm";
      items: WordlistContentItem[];
      before: string[];
      after: string[];
    };

export function planMeaning(
  snapshot: WordlistEditSnapshot,
  entry: WordlistEntry,
  definitionId: string,
  userId: string
): MeaningPlan {
  const { wordlist, items } = snapshot;
  if (
    !items ||
    wordlist.owner_user_id !== userId ||
    wordlist.state !== "draft" ||
    wordlist.item_count !== items.length ||
    new Set(items.map((item) => item.item_id)).size !== items.length ||
    items.some((item) =>
      item.entry_id
        ? item.entry_id !== item.item_id || item.custom_word
        : !item.custom_word || item.item_id === entry.entry_id
    )
  )
    return { kind: "invalid" };
  const choices = new Map(
    entry.pos.flatMap((pos) =>
      pos.meanings.flatMap((meaning) =>
        selectableDefinitions(meaning).map(
          (d) =>
            [
              d.id,
              { meaning: meaning.id, text: d.texts[0]!.content.text }
            ] as const
        )
      )
    )
  );
  const picked = choices.get(definitionId);
  if (!picked) return { kind: "stale" };
  const existing = items.find((item) => item.entry_id === entry.entry_id);
  const selection = existing?.meaning_selection;
  const ids = selection?.definition_ids ?? [];
  if (
    selection &&
    (selection.publication_id !== entry.publication_id ||
      ids.some((id) => !choices.has(id)))
  )
    return { kind: "stale" };
  if (ids.includes(definitionId)) return { kind: "duplicate" };
  if (!existing && items.length >= 10000) return { kind: "invalid" };
  const next = ids
    .filter((id) => choices.get(id)!.meaning !== picked.meaning)
    .concat(definitionId);
  if (next.length > 3) return { kind: "full" };
  const item = meaningItem(entry, next);
  return {
    kind: existing ? "confirm" : "append",
    before: ids.map((id) => choices.get(id)!.text),
    after: next.map((id) => choices.get(id)!.text),
    items: existing
      ? items.map((i) =>
          i === existing
            ? { ...i, meaning_selection: item.meaning_selection }
            : i
        )
      : [...items, item]
  };
}
