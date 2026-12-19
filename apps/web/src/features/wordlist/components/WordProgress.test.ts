import { expect, it } from "vitest";
import { summarizeList } from "./WordProgress";

it("多选的正解各计一个已练词义，整题只计一次作答和正确率", () => {
  const result = {
    question_type: "multi_select" as const,
    answered: 2,
    graded: 2,
    correct: 1
  };
  const shared = { ...result, shared_attempts: 2, shared_correct: 1 };
  const summary = summarizeList({
    revision: 1,
    items: [
      {
        item_id: "cricket",
        units: [
          { definition: "板球", results: [result] },
          { definition: "蟋蟀", results: [shared] }
        ]
      }
    ]
  });
  expect(summary.items.get("cricket")).toMatchObject({
    answered: 2,
    studied: 2,
    graded: 2,
    correct: 1
  });
  expect(summary).toMatchObject({
    practiced: 1,
    studied: 2,
    graded: 2,
    correct: 1
  });
});
