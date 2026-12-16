import { describe, expect, it } from "vitest";
import type { WordlistDefinition, WordlistEntry } from "@tsz/types";
import {
  dictionaryDefinition,
  dictionarySpellings,
  emphasizeExample
} from "./reading";
const definition = (
  level: string,
  mode = "zh_definition"
): WordlistDefinition => ({
  id: `${level}:${mode}`,
  level,
  definition_mode: mode,
  grammar_structure_id: null,
  texts: []
});
describe("词典展示选择", () => {
  it("纯文本例句只强调独立词，按码点定位，保留已有标注", () => {
    const plain = {
      version: 2 as const,
      text: "📖 stage, Age.",
      annotations: []
    };
    expect(emphasizeExample(plain, "age")).toMatchObject({
      annotations: [{ type: "emphasis", level: "core", start: 9, end: 12 }]
    });
    const annotated = {
      ...plain,
      annotations: [{ type: "bold" as const, start: 2, end: 7 }]
    };
    expect(emphasizeExample(annotated, "age")).toEqual(annotated);
    expect(emphasizeExample(plain, "tag")).toEqual(plain);
  });
  it("撇号和连字符内部的片段不算独立词，保留短语匹配", () => {
    const plain = {
      version: 2 as const,
      text: "I can't open the can.",
      annotations: []
    };
    expect(emphasizeExample(plain, "can")).toMatchObject({
      annotations: [{ start: 17, end: 20 }]
    });
    expect(
      emphasizeExample({ ...plain, text: "a dress-up game" }, "dress")
    ).toMatchObject({ annotations: [] });
    expect(
      emphasizeExample({ ...plain, text: "We work out." }, "work out")
    ).toMatchObject({ annotations: [{ start: 3, end: 11 }] });
  });
  it("等级最近，同距先较低等级，同等级中文优先", () => {
    const choices = [
      definition("C2"),
      definition("B2"),
      definition("A2", "en_definition"),
      definition("A2"),
      definition("A1")
    ];
    expect(dictionaryDefinition(choices, "B1")?.id).toBe("A2:zh_definition");
    expect(
      dictionaryDefinition(
        [...choices, definition("B1", "en_definition")],
        "B1"
      )?.id
    ).toBe("B1:en_definition");
    expect(dictionaryDefinition([definition("C1")], "A1")?.level).toBe("C1");
    expect(dictionaryDefinition([], "B1")).toBeUndefined();
  });
  it("按方言选择主拼写，其它拼写去重", () => {
    const entry = {
      label: "centre",
      pos: [
        {
          forms: [
            {
              form_type: "base",
              variants: [
                { spelling: "centre", dialect: "uk" },
                { spelling: "center", dialect: "us" }
              ]
            }
          ]
        }
      ]
    } as WordlistEntry;
    expect(dictionarySpellings(entry, "AmE")).toEqual({
      primary: "center",
      alternate: "centre"
    });
    expect(dictionarySpellings(entry, "BrE")).toEqual({
      primary: "centre",
      alternate: "center"
    });
  });
});
