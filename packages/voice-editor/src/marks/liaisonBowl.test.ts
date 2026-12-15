import { expect, it } from "vitest";
import { prepareBowl } from "./liaisonBowl";

const touching = { left_tip_pct: -100, right_tip_pct: -100 };

it("locale 连读的拖动点始终是水平最高点，左右过渡圆滑，离开零位不跳变", () => {
  const pose = prepareBowl(
    { x: 0, tipY: 33.345, contactY: 36.022 },
    { x: 43.617, tipY: 41.001, contactY: 43.772 },
    28,
    26.6,
    [],
    3.78,
    1.96
  );
  const paths = [-1, 0, 1].map((apex_pct) => {
    const { d, view } = pose({ ...touching, apex_pct });
    const p = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    expect(p[0]).toBe(p[2]);
    expect(p[12]).toBe(p[10]);
    expect(p[5]).toBe(p[7]);
    expect(p[9]).toBe(p[7]);
    expect(p[7]).toBeCloseTo(view.apex.y);
    expect(p[6]).toBeCloseTo(view.apex.x);
    // 水平相切的三次贝塞尔在顶点的曲率正比于控制点高差 / 水平杆长²。
    const left = (p[3]! - p[7]!) / (p[6]! - p[4]!) ** 2;
    const right = (p[11]! - p[7]!) / (p[8]! - p[6]!) ** 2;
    expect(left).toBeGreaterThan(0);
    expect(left / right).toBeCloseTo(1, 2);
    return p;
  });
  for (const i of [0, 2]) {
    paths[i]!.forEach((v, j) =>
      expect(Math.abs(v - paths[1]![j]!)).toBeLessThan(0.3)
    );
  }
});

it("eˈɪ 的推荐弧给重音符号留白，小字号按比例缩放", () => {
  for (const scale of [1, 0.4]) {
    const pose = prepareBowl(
      { x: 0, tipY: 64.1 * scale, contactY: 69.5 * scale },
      { x: 40.7 * scale, tipY: 64.6 * scale, contactY: 69.61 * scale },
      50.4 * scale,
      47.88 * scale,
      [
        {
          left: 20.6 * scale,
          right: 23.1 * scale,
          maxY: 49.83 * scale,
          stress: true
        }
      ],
      6.804 * scale,
      3.528 * scale,
      true
    );
    const { apex } = pose(touching).view;
    const gap = 56.63 - apex.y / scale - 1.764;
    expect(gap).toBeGreaterThan(6.9);
    expect(gap).toBeLessThan(7.7);
  }
});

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

it("一侧紧靠高字形时，避让后两肩仍在顶部以相同曲率衔接", () => {
  const pose = prepareBowl(
    { x: 0, tipY: 53.3, contactY: 58.4 },
    { x: 30.7, tipY: 64.5, contactY: 69.6 },
    50.4,
    47.88,
    [{ left: 3.9, right: 14.7, maxY: 49.3 }],
    6.804,
    3.528,
    true
  );
  const { d } = pose(touching);
  const p = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
  expect((p[3]! - p[7]!) / (p[6]! - p[4]!) ** 2).toBeCloseTo(
    (p[11]! - p[7]!) / (p[8]! - p[6]!) ** 2,
    4
  );
});

it("行距不足且两端不等高时，弧顶不会降到任一端点下方", () => {
  const pose = prepareBowl(
    { x: 0, tipY: 8 },
    { x: 22, tipY: 20 },
    24,
    3,
    [],
    3,
    1.68
  );
  const { view } = pose({});
  expect(view.blocked).toBe(true);
  expect(view.apex.y).toBeLessThanOrEqual(view.left.y);
});

it("相邻短音标贴字后仍能向两个方向微调整弧", () => {
  const pose = prepareBowl(
    { x: 0, tipY: 42, contactY: 47 },
    { x: 20, tipY: 42, contactY: 47 },
    50,
    40,
    [],
    6.75,
    3.5,
    true
  );
  const initial = pose(touching).view.apex.y;
  expect(pose({ ...touching, curve_pct: -20 }).view.apex.y).toBeGreaterThan(
    initial
  );
  expect(pose({ ...touching, curve_pct: 20 }).view.apex.y).toBeLessThan(
    initial
  );
});

it.each([
  { pair: "uu", span: 17, top: 40, otherTop: 40, contactY: 50.02 },
  { pair: "do", span: 16.5, top: 37.125, otherTop: 44.78, contactY: 43.77 }
])(
  "拼写 $pair 贴字并调至最平时，弧肩仍跨过较高的竖笔",
  ({ span, top, otherTop, contactY }) => {
    // 28 px Andika Bold。u 的触点在凹槽底部，d 的触点低于右侧竖笔。
    const pose = prepareBowl(
      { x: 0, tipY: top - 3.78, contactY },
      { x: span, tipY: otherTop - 3.78, contactY },
      28,
      26.6,
      [],
      3.78,
      1.96
    );
    const { d, view } = pose({ ...touching, curve_pct: -100 });
    expect(view.left.touching && view.right.touching).toBe(true);
    const p = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    // 每半段 t=0.5 处距端点约 2.5 px，连同半个笔画也应位于竖笔上方。
    for (const i of [1, 7]) {
      const y = (p[i]! + 3 * p[i + 2]! + 3 * p[i + 4]! + p[i + 6]!) / 8;
      expect(y + 0.98).toBeLessThan(i === 1 ? top : otherTop);
    }
  }
);

it("多字符锚点横移后只避让落点前方的同组上标", () => {
  const pose = prepareBowl(
    { x: 15, tipY: 60, travelX: 12 },
    { x: 70, tipY: 60 },
    48,
    44,
    [{ left: 17, right: 22, maxY: 27, anchor: { left: 14, right: 25 } }],
    6,
    3,
    true
  );
  const normal = pose({});
  const moved = pose({ left_tip_x_pct: -80 });
  expect(moved.view.apex.y).toBeLessThanOrEqual(27);
  expect(normal.view.apex.y).toBeGreaterThan(27);
});

it("已保存的居中 ʊʊ 不再穿过凹槽两侧的笔画，校正不改保存值", () => {
  const pose = prepareBowl(
    { x: 0, tipY: 64.6, contactY: 91.36 },
    { x: 29.78, tipY: 64.6, contactY: 91.36 },
    50.4,
    47.88,
    [],
    6.804,
    3.528,
    true
  );
  const bowl = Object.freeze({ ...touching });
  const { view } = pose(bowl);
  expect(view.apex.y).toBeLessThan(69.61);
  for (const tip of [view.left, view.right]) {
    expect(tip.y).toBeLessThanOrEqual(71.41);
    expect(tip.touching).toBe(false);
  }
});

it("行距容不下主重音时分开绘制两侧，保留可选端点", () => {
  const { d, view } = prepareBowl(
    { x: 0, tipY: 64.1, contactY: 69.5 },
    { x: 40.7, tipY: 64.6, contactY: 69.61 },
    50.4,
    3,
    [{ left: 20.6, right: 23.1, maxY: 49.83, stress: true }],
    6.804,
    3.528,
    true
  )(touching);
  expect(view.blocked).toBe(true);
  const halves = d
    .split("M ")
    .filter(Boolean)
    .map((part) => part.match(/-?\d+(?:\.\d+)?/g)!.map(Number));
  expect(halves).toHaveLength(2);
  expect(halves[0]!.at(-2)!).toBeLessThanOrEqual(20.6 - 1.764);
  expect(halves[1]![0]!).toBeGreaterThanOrEqual(23.1 + 1.764);
});

it("高字形卡住下限时，仍可从推荐位置向两边调节", () => {
  const pose = prepareBowl(
    { x: 0, tipY: 53.3, contactY: 58.4 },
    { x: 30.7, tipY: 64.5, contactY: 69.6 },
    50.4,
    47.88,
    [{ left: 3.9, right: 14.7, maxY: 49.3 }],
    6.804,
    3.528,
    true
  );
  const center = pose(touching).view;
  expect(center.blocked).toBe(false);
  expect(pose({ ...touching, curve_pct: -5 }).view.apex.y).toBeGreaterThan(
    center.apex.y
  );
  expect(pose({ ...touching, curve_pct: 5 }).view.apex.y).toBeLessThan(
    center.apex.y
  );
});

it("组合音标横移到较矮的主体时用该字形上沿，避免仍悬在上标高度", () => {
  const pose = prepareBowl(
    { x: 15, tipY: 28, travelX: 12, contactAt: () => 45, tipYAt: () => 40 },
    { x: 64, tipY: 40, contactY: 45 },
    50,
    26,
    [],
    6.75,
    3.5,
    true
  );
  const { view } = pose({ ...touching, left_tip_x_pct: 80 });
  expect(view.left.y).toBe(45);
  expect(view.left.touching).toBe(true);
});
