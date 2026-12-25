import { describe, expect, it } from "vitest";
import type { WordlistEditSnapshot, WordlistEntry } from "@tsz/types";
import { planMeaning, savedMeaning } from "./meaning";

const entry = {
  entry_id: "bank",
  publication_id: "p",
  label: "bank",
  kind: "word",
  pos: [
    {
      pos_id: "n",
      pos: "noun",
      grammar_structures: [],
      meanings: [["finance", "finance2"], ["shore"], ["reserve"], ["row"]].map(
        (ids, i) => ({
          id: String(i),
          level: "A1",
          sub_pos: "",
          definitions: ids.map((id) => ({
            id,
            level: "A1",
            definition_mode: "zh_definition",
            grammar_structure_id: null,
            texts: [
              {
                dialect: "common",
                content: { version: 2, text: id, annotations: [] }
              }
            ]
          }))
        })
      )
    }
  ]
} satisfies WordlistEntry;
function snapshot(ids?: string[]): WordlistEditSnapshot {
  return {
    wordlist: {
      id: "list",
      owner_user_id: "me",
      owner_name: "",
      revision: 8,
      name: "reading",
      item_count: 2,
      state: "draft",
      created_at: "",
      updated_at: ""
    },
    entry_ids: ["bank"],
    items: [
      {
        item_id: "custom",
        custom_word: { word: "local", definition: "自定义" },
        author_note: "keep"
      },
      {
        item_id: "bank",
        entry_id: "bank",
        author_note: "note",
        ...(ids && {
          meaning_selection: { publication_id: "p", definition_ids: ids }
        })
      }
    ]
  };
}
describe("按义入表", () => {
  it("合并时保留其他词义、顺序、自定义词与作者注，重新取回的版本和释义都匹配才成功", () => {
    const before = snapshot(["finance"]);
    const plan = planMeaning(before, entry, "shore", "me");
    expect(plan).toMatchObject({
      kind: "confirm",
      before: ["finance"],
      after: ["finance", "shore"]
    });
    if (plan.kind !== "confirm") throw Error(plan.kind);
    expect(plan.items).toEqual(snapshot(["finance", "shore"]).items);
    expect(before).toEqual(snapshot(["finance"]));
    expect(savedMeaning(before, entry, "shore")).toBe(false);
    expect(savedMeaning({ ...before, items: plan.items }, entry, "shore")).toBe(
      true
    );
    expect(
      savedMeaning(
        { ...before, items: plan.items },
        { ...entry, publication_id: "p2" },
        "shore"
      )
    ).toBe(false);
  });
  it("同一词义换等级需确认，已选不写入；原先未指定或清空的条目也需确认", () => {
    expect(
      planMeaning(snapshot(["finance"]), entry, "finance2", "me")
    ).toMatchObject({ kind: "confirm", after: ["finance2"] });
    expect(planMeaning(snapshot(["shore"]), entry, "shore", "me").kind).toBe(
      "duplicate"
    );
    for (const ids of [undefined, []])
      expect(planMeaning(snapshot(ids), entry, "shore", "me").kind).toBe(
        "confirm"
      );
  });
  it("不覆盖陈旧、满额、发布中、非本人或不完整的词表", () => {
    const before = snapshot(["finance"]);
    expect(
      planMeaning(before, { ...entry, publication_id: "next" }, "shore", "me")
        .kind
    ).toBe("stale");
    expect(
      planMeaning(snapshot(["finance", "reserve", "row"]), entry, "shore", "me")
        .kind
    ).toBe("full");
    expect(planMeaning(before, entry, "shore", "other").kind).toBe("invalid");
    expect(
      planMeaning({ ...before, items: undefined }, entry, "shore", "me").kind
    ).toBe("invalid");
    before.wordlist.state = "pending";
    expect(planMeaning(before, entry, "shore", "me").kind).toBe("invalid");
  });
  it("新词追加在末尾，同名自定义项不能被平台词替换", () => {
    const before = snapshot();
    before.items = before.items!.slice(0, 1);
    before.wordlist.item_count = 1;
    before.entry_ids = [];
    const plan = planMeaning(before, entry, "shore", "me");
    expect(plan).toMatchObject({
      kind: "append",
      items: [
        before.items[0],
        {
          entry_id: "bank",
          item_id: "bank",
          meaning_selection: { definition_ids: ["shore"] }
        }
      ]
    });
    before.items[0]!.item_id = "bank";
    expect(planMeaning(before, entry, "shore", "me").kind).toBe("invalid");
  });
});
