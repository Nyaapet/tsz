import { expect, it } from "vitest";
import { recommendTips } from "./liaisonTips";

it("推荐落点避开凹陷，优先落在音标主体的上沿", () => {
  const left = {
    x: 10,
    travelX: 8,
    points: [
      { x: 10, y: 30 },
      { x: 5.2, y: 19 },
      { x: 3, y: 19 }
    ]
  };
  const right = { x: 42, travelX: 10, points: [{ x: 42, y: 19 }] };
  expect(recommendTips(left, right, 40, [])).toEqual({ left_tip_x_pct: -60 });
});

it("跨主重音的短弧两侧稍向外展开，落点不超出各自可用行程", () => {
  const left = {
    x: 10,
    travelX: 8,
    points: [
      { x: 10, y: 25 },
      { x: 7.6, y: 25 },
      { x: 5.2, y: 26 }
    ]
  };
  const right = {
    x: 38,
    travelX: 6,
    points: [
      { x: 38, y: 25 },
      { x: 40.4, y: 25 },
      { x: 42.8, y: 25 }
    ]
  };
  expect(
    recommendTips(left, right, 40, [
      { left: 23, right: 25, maxY: 7, stress: true }
    ])
  ).toEqual({ left_tip_x_pct: -30, right_tip_x_pct: 40 });
  expect(recommendTips(left, right, 40, [])).toEqual({});
  expect(recommendTips({ ...left, points: [] }, right, 40, [])).toEqual({});
});
