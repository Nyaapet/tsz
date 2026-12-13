import { expect, it } from "vitest";
import { prepareBowl } from "./liaisonBowl";

it("水平调节弧顶保留端点和整弧高度，零偏移沿用原路径", () => {
  const pose = prepareBowl(
    { x: 0, tipY: 40 },
    { x: 100, tipY: 26 },
    40,
    38,
    [],
    4,
    1
  );
  const bowl = { curve_pct: 35, left_tip_pct: -50, right_tip_pct: 30 };
  const center = pose(bowl);
  expect(pose({ ...bowl, apex_pct: 0 })).toEqual(center);
  for (const apex_pct of [-100, 100]) {
    const { d, view } = pose({ ...bowl, apex_pct });
    expect(d).not.toBe(center.d);
    expect(view.left).toEqual(center.view.left);
    expect(view.right).toEqual(center.view.right);
    expect(view.apex.x).toBe(50 + apex_pct * 0.3);
    expect(view.apex.y).toBe(center.view.apex.y);
  }
});

it("高字形限制一侧行程时，末端反向拖动仍能立即移动", () => {
  const pose = prepareBowl(
    { x: 0, tipY: 35, contactY: 40 },
    { x: 100, tipY: 35, contactY: 40 },
    40,
    30,
    [{ left: 12, right: 24, maxY: 14 }],
    6,
    2
  );
  const at = (apex_pct: number) =>
    pose({ left_tip_pct: -100, right_tip_pct: -100, apex_pct }).view.apex;
  expect(at(100).x).toBeLessThan(80);
  expect(at(95).x).toBeLessThan(at(100).x);
  expect(at(50).x).toBeCloseTo((at(0).x + at(100).x) / 2);
  expect(at(-100).x).toBe(20);
  const flat = (apex_pct: number) =>
    pose({ left_tip_pct: -100, right_tip_pct: -100, curve_pct: -70, apex_pct })
      .view;
  const initial = flat(0);
  expect(initial.blocked).toBe(false);
  for (const pct of [-100, 100]) {
    const shifted = flat(pct);
    expect(shifted.apex.x).not.toBe(initial.apex.x);
    expect(shifted.apex.y).toBe(initial.apex.y);
    expect(shifted.blocked).toBe(false);
  }
});
