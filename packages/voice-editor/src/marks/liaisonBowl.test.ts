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

it("右端横移按锚点范围缩放，重新测量新落点的字形接触高度", () => {
  const pose = prepareBowl(
    { x: 8, tipY: 22 },
    {
      x: 20,
      tipY: 15,
      travelX: 5,
      contactY: 22,
      contactAt: (x: number) => (x >= 23 ? 17 : 22)
    },
    24,
    20,
    [],
    3,
    1
  );
  const bowl = { right_tip_pct: -100, apex_pct: -7 };
  const normal = pose(bowl);
  expect(pose({ ...bowl, right_tip_x_pct: 0 })).toEqual(normal);
  const shifted = pose({ ...bowl, right_tip_x_pct: 80 });
  expect(shifted.view.right).toMatchObject({ x: 24, y: 17 });
  expect(shifted.view.left).toEqual(normal.view.left);
  expect(shifted.d).toMatch(/24 17$/);
  expect(pose({ ...bowl, right_tip_x_pct: -100 }).view.right.x).toBe(15);
});

it("横移靠近高字形时限制接触高度，极短弧不会反转", () => {
  const pose = prepareBowl(
    { x: 10, tipY: 22 },
    { x: 16, tipY: 20, travelX: 12, contactAt: () => 15 },
    24,
    14,
    [],
    3,
    1
  );
  const { view } = pose({ right_tip_x_pct: -100, right_tip_pct: -100 });
  expect(view.right.x).toBe(13);
  expect(view.right.y).toBeLessThanOrEqual(15);
  expect(view.apex.x).toBeGreaterThan(view.left.x);
  expect(view.apex.x).toBeLessThan(view.right.x);
});

it("两端按各自锚点横移，单独移动左端保留右端和弧顶设置", () => {
  const pose = prepareBowl(
    { x: 10, tipY: 20, travelX: 4, contactAt: () => 24 },
    { x: 30, tipY: 20, travelX: 8 },
    24,
    20,
    [],
    3,
    1
  );
  const saved = { left_tip_pct: -100, right_tip_x_pct: 50, apex_pct: 50 };
  const rightOnly = pose(saved);
  expect(pose({ ...saved, left_tip_x_pct: 0 })).toEqual(rightOnly);
  const both = pose({ ...saved, left_tip_x_pct: -50 });
  expect(both.view.left).toMatchObject({ x: 8, y: 24 });
  expect(both.view.right).toEqual(rightOnly.view.right);
  expect(both.view.apex.x).toBeCloseTo(24.9);
  expect(both.d).toMatch(/^M 8 24 /);
});

it("极窄连读两端同时内移至极限仍为弧顶留出空间", () => {
  const pose = prepareBowl(
    { x: 10, tipY: 20, travelX: 8 },
    { x: 20, tipY: 20, travelX: 8 },
    24,
    20,
    [],
    3,
    1
  );
  const { view } = pose({ left_tip_x_pct: 100, right_tip_x_pct: -100 });
  expect(view.left.x).toBeGreaterThan(10);
  expect(view.right.x).toBeLessThan(20);
  expect(view.right.x - view.left.x).toBeGreaterThanOrEqual(2);
  expect(view.apex.x).toBeGreaterThan(view.left.x);
  expect(view.apex.x).toBeLessThan(view.right.x);
});
